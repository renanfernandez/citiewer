import maplibregl from "maplibre-gl";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { CityData, CityStats, ViewOptions } from "../types";
import { CENTER } from "../types";
import {
  resolveLandmarkPlacements,
  type LandmarkPlacement,
} from "./landmarks/registry";
import {
  createChurchModel,
  createTownHallModel,
  createChurchStaircase,
} from "./landmarks/models";
import {
  BUILDING_COLORS,
  ROOF_COLORS,
  LEAF_COLORS,
  lightingLook,
  shadowQuality,
} from "./appearance";
import { createMiniatureMaterial } from "./materials";
import { synchronizeCamera } from "./camera";
import { softenShadowShader } from "./shadows";
import { BusinessHighlights } from "./businessLayer";

const ORIGIN = maplibregl.MercatorCoordinate.fromLngLat(CENTER);
const UNIT = ORIGIN.meterInMercatorCoordinateUnits();
const PALETTE = BUILDING_COLORS;
const ROOFS = ROOF_COLORS;

export function localPoint(position: number[]): THREE.Vector2 {
  const p = maplibregl.MercatorCoordinate.fromLngLat([
    position[0],
    position[1],
  ]);
  return new THREE.Vector2((p.x - ORIGIN.x) / UNIT, (p.y - ORIGIN.y) / UNIT);
}

function paint(
  geometry: THREE.BufferGeometry,
  color: string,
  base?: number,
  height = 10,
) {
  const c = new THREE.Color(color);
  const colors = new Float32Array(geometry.getAttribute("position").count * 3);
  for (let i = 0; i < colors.length; i += 3) {
    const y = geometry.getAttribute("position").getY(i / 3);
    const contact =
      base === undefined
        ? 1
        : THREE.MathUtils.lerp(
            0.82,
            1.025,
            THREE.MathUtils.smoothstep(y - base, 0, Math.max(2, height * 0.65)),
          );
    colors[i] = c.r * contact;
    colors[i + 1] = c.g * contact;
    colors[i + 2] = c.b * contact;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function mergeMesh(
  geometries: THREE.BufferGeometry[],
  material: THREE.Material,
) {
  const merged = mergeGeometries(geometries, false);
  geometries.forEach((g) => g.dispose());
  if (!merged) return null;
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function inside(point: THREE.Vector2, polygon: THREE.Vector2[]) {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i],
      b = polygon[j];
    if (
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
    )
      result = !result;
  }
  return result;
}

function makeRoof(ring: THREE.Vector2[], base: number, color: string) {
  // Split the actual footprint at its ridge, preserving the street's building orientation.
  let longest = 0;
  const along = new THREE.Vector2(1, 0);
  for (let i = 1; i < ring.length; i++) {
    const edge = ring[i].clone().sub(ring[i - 1]);
    if (edge.lengthSq() > longest) {
      longest = edge.lengthSq();
      along.copy(edge).normalize();
    }
  }
  const normal = new THREE.Vector2(-along.y, along.x);
  const projections = ring.map((p) => p.dot(normal));
  const lo = Math.min(...projections),
    hi = Math.max(...projections);
  const mid = (lo + hi) / 2,
    half = (hi - lo) / 2;
  const rise = Math.min(2.2, half * 0.4);
  if (half < 0.3) return null;
  const elevation = (p: THREE.Vector2) =>
    base + 0.08 + rise * Math.max(0, 1 - Math.abs(p.dot(normal) - mid) / half);
  const vertices: number[] = [];
  const add = (p: THREE.Vector2, y = elevation(p)) =>
    vertices.push(p.x, y, p.y);
  for (const side of [-1, 1]) {
    const clipped: THREE.Vector2[] = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length];
      const da = (a.dot(normal) - mid) * side,
        db = (b.dot(normal) - mid) * side;
      if (da >= -0.00001) clipped.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0))
        clipped.push(a.clone().lerp(b, da / (da - db)));
    }
    if (clipped.length < 3) continue;
    const shape = clipped.map((p) => new THREE.Vector2(p.x, -p.y));
    for (const triangle of THREE.ShapeUtils.triangulateShape(shape, [])) {
      triangle.forEach((i) => add(clipped[i]));
    }
    // Close gable ends so roofs remain solid at low camera angles.
    for (let i = 0; i < clipped.length; i++) {
      const a = clipped[i],
        b = clipped[(i + 1) % clipped.length];
      if (
        Math.abs(a.dot(normal) - mid) < 0.001 &&
        Math.abs(b.dot(normal) - mid) < 0.001
      )
        continue;
      add(a, base);
      add(b, base);
      add(b);
      add(a, base);
      add(b);
      add(a);
    }
  }
  if (!vertices.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3),
  );
  const uv = [];
  for (let i = 0; i < vertices.length; i += 3) {
    const point = new THREE.Vector2(vertices[i], vertices[i + 2]);
    uv.push(point.dot(along), point.dot(normal));
  }
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return paint(geometry, color);
}

interface Route {
  points: THREE.Vector2[];
  distances: number[];
  length: number;
  speed: number;
  offset: number;
}

export class MiniatureLayer implements maplibregl.CustomLayerInterface {
  id = "santa-isabel-miniature";
  type = "custom" as const;
  renderingMode = "3d" as const;
  private map?: maplibregl.Map;
  private renderer?: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera();
  private combinedMatrix = new THREE.Matrix4();
  private city = new THREE.Group();
  private businessHighlights = new BusinessHighlights();
  private vegetation = new THREE.Group();
  private cars?: THREE.InstancedMesh;
  private routes: Route[] = [];
  private sun = new THREE.DirectionalLight("#fff3db", 2.5);
  private ambient = new THREE.HemisphereLight("#fff8ed", "#b8b59a", 2.1);
  private fill = new THREE.DirectionalLight("#d8e7f0", 0.45);
  private shadow?: THREE.Mesh;
  private frame = new THREE.Object3D();
  private clockStart = performance.now();
  private stats: CityStats = { buildings: 0, trees: 0 };
  private options: ViewOptions;
  private landmarks: LandmarkPlacement[];
  private transform = new THREE.Matrix4()
    .makeTranslation(ORIGIN.x, ORIGIN.y, ORIGIN.z)
    .scale(new THREE.Vector3(UNIT, -UNIT, UNIT))
    .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));

  constructor(
    private data: CityData,
    options: ViewOptions,
    private onReady: (stats: CityStats) => void,
  ) {
    this.options = options;
    this.landmarks = resolveLandmarkPlacements(data.buildings, data.landmarks);
  }

  private groundAt(x: number, z: number) {
    return this.data.terrain.atMercator(
      ORIGIN.x + x * UNIT,
      ORIGIN.y + z * UNIT,
    );
  }

  onAdd(
    map: maplibregl.Map,
    gl: WebGLRenderingContext | WebGL2RenderingContext,
  ) {
    this.map = map;
    this.renderer = new THREE.WebGLRenderer({
      canvas: map.getCanvas(),
      context: gl as WebGL2RenderingContext,
      antialias: true,
    });
    this.renderer.autoClear = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene.add(
      this.ambient,
      this.sun,
      this.sun.target,
      this.fill,
      this.fill.target,
      this.city,
      this.vegetation,
    );
    this.sun.castShadow = true;
    const quality = shadowQuality(
      this.renderer.capabilities.maxTextureSize,
      window.matchMedia("(max-width:760px)").matches,
    );
    this.sun.shadow.mapSize.set(quality.mapSize, quality.mapSize);
    Object.assign(this.sun.shadow.camera, {
      left: -850,
      right: 850,
      top: 850,
      bottom: -850,
      near: 1,
      far: 2600,
    });
    this.sun.shadow.bias = -0.00016;
    this.sun.shadow.normalBias = 0.32;
    this.sun.shadow.camera.updateProjectionMatrix();
    this.createBuildings();
    this.createLandmarks();
    this.city.add(this.businessHighlights);
    this.createTrees();
    this.createTraffic();
    const terrainShadow = new THREE.PlaneGeometry(1900, 1900, 190, 190);
    terrainShadow.rotateX(-Math.PI / 2);
    const groundVertices = terrainShadow.getAttribute("position");
    for (let i = 0; i < groundVertices.count; i++) {
      groundVertices.setY(
        i,
        this.groundAt(groundVertices.getX(i), groundVertices.getZ(i)) + 0.18,
      );
    }
    terrainShadow.computeVertexNormals();
    this.shadow = new THREE.Mesh(
      terrainShadow,
      new THREE.ShadowMaterial({ opacity: 0.2, depthWrite: false }),
    );
    this.shadow.receiveShadow = true;
    (this.shadow.material as THREE.ShadowMaterial).onBeforeCompile = (
      shader,
    ) => {
      shader.fragmentShader = softenShadowShader(shader.fragmentShader);
    };
    this.scene.add(this.shadow);
    this.update(this.options);
    this.onReady(this.stats);
  }

  private createBuildings() {
    const walls: THREE.BufferGeometry[] = [],
      roofs: THREE.BufferGeometry[] = [];
    for (const feature of this.data.buildings.features) {
      this.stats.buildings++;
      if (this.landmarks.some((p) => p.featureId === Number(feature.id)))
        continue;
      const polygons =
        feature.geometry.type === "Polygon"
          ? [feature.geometry.coordinates]
          : feature.geometry.coordinates;
      const { height, seed, category } = feature.properties;
      for (const polygon of polygons) {
        const ring = polygon[0].slice(0, -1).map(localPoint);
        if (ring.length < 3) continue;
        const shape = new THREE.Shape(
          ring.map((p) => new THREE.Vector2(p.x, -p.y)),
        );
        for (const hole of polygon.slice(1))
          shape.holes.push(
            new THREE.Path(
              hole.slice(0, -1).map((p) => {
                const v = localPoint(p);
                return new THREE.Vector2(v.x, -v.y);
              }),
            ),
          );
        const body = new THREE.ExtrudeGeometry(shape, {
          depth: height,
          bevelEnabled: false,
          steps: 1,
          curveSegments: 1,
        });
        body.rotateX(-Math.PI / 2);
        const foundation = this.data.terrain.foundationElevation(polygon);
        const vertices = body.getAttribute("position");
        for (let i = 0; i < vertices.count; i++) {
          const y = vertices.getY(i);
          vertices.setY(
            i,
            y > height / 2
              ? foundation + y
              : this.groundAt(vertices.getX(i), vertices.getZ(i)) - 0.5,
          );
        }
        body.computeVertexNormals();
        walls.push(
          paint(
            body,
            category === "religious"
              ? "#efe4cf"
              : PALETTE[seed % PALETTE.length],
            foundation,
            height,
          ),
        );
        const roof =
          polygon.length === 1 && ring.length < 14 && category !== "industrial"
            ? makeRoof(ring, foundation + height, ROOFS[seed % ROOFS.length])
            : null;
        if (roof) roofs.push(roof);
        else {
          const flat = new THREE.ShapeGeometry(shape).toNonIndexed();
          flat.rotateX(-Math.PI / 2);
          flat.translate(0, foundation + height + 0.04, 0);
          roofs.push(paint(flat, ROOFS[seed % ROOFS.length]));
        }
      }
    }
    for (const [index, geometries] of [walls, roofs].entries()) {
      if (!geometries.length) continue;
      const mesh = mergeMesh(
        geometries,
        createMiniatureMaterial({
          vertexColors: true,
          kind: index === 0 ? "plaster" : "roof",
        }),
      );
      if (mesh) this.city.add(mesh);
    }
  }

  private createLandmarks() {
    for (const placement of this.landmarks) {
      const center = localPoint(placement.center);
      const ground =
        this.data.terrain.foundationElevation(placement.polygon) + 0.1;
      const lowest = Math.min(
        ...placement.polygon[0].map((p) =>
          this.data.terrain.atLngLat(p[0], p[1]),
        ),
      );
      const depth = Math.max(0.8, ground - lowest + 0.5);
      const model =
        placement.definition.kind === "matriz"
          ? createChurchModel(placement, depth)
          : createTownHallModel(placement, depth);
      model.position.set(center.x, ground, center.y);
      model.rotation.y = placement.rotation;
      model.userData.featureId = placement.featureId;
      this.city.add(model);
    }
    if (this.landmarks.some((p) => p.definition.kind === "matriz")) {
      const steps = this.data.context.features.find(
        (f) => f.properties.name === "Escadaria da Igreja Matriz",
      );
      if (steps?.geometry.type === "LineString") {
        const points = steps.geometry.coordinates.map((p) => {
          const v = localPoint(p);
          return [v.x, v.y];
        });
        this.city.add(
          createChurchStaircase(points, (x, z) => this.groundAt(x, z)),
        );
      }
    }
  }

  private createTrees() {
    const positions: { x: number; z: number; size: number }[] = [];
    const rng = random(416);
    const buildingBounds = this.data.buildings.features.map((feature) => {
      const ring =
        feature.geometry.type === "Polygon"
          ? feature.geometry.coordinates[0]
          : feature.geometry.coordinates[0][0];
      const pts = ring.map(localPoint);
      return {
        minX: Math.min(...pts.map((p) => p.x)) - 2,
        maxX: Math.max(...pts.map((p) => p.x)) + 2,
        minZ: Math.min(...pts.map((p) => p.y)) - 2,
        maxZ: Math.max(...pts.map((p) => p.y)) + 2,
      };
    });
    const occupied = (p: THREE.Vector2) =>
      buildingBounds.some(
        (b) => p.x > b.minX && p.x < b.maxX && p.y > b.minZ && p.y < b.maxZ,
      );
    const roads = this.data.context.features
      .filter(
        (f) => f.properties.kind === "road" && f.geometry.type === "LineString",
      )
      .map((f) => ({
        points: (f.geometry as GeoJSON.LineString).coordinates.map(localPoint),
        width: f.properties.width,
      }));
    const nearRoad = (p: THREE.Vector2) =>
      roads.some((road) =>
        road.points.some((a, i) => {
          if (!i) return false;
          const b = road.points[i - 1],
            delta = a.clone().sub(b);
          const t = THREE.MathUtils.clamp(
            p.clone().sub(b).dot(delta) / Math.max(delta.lengthSq(), 0.01),
            0,
            1,
          );
          return (
            p.distanceTo(b.clone().addScaledVector(delta, t)) <
            road.width / 2 + 2
          );
        }),
      );
    for (const feature of this.data.context.features) {
      if (
        !["park", "wood"].includes(feature.properties.kind) ||
        feature.geometry.type !== "Polygon"
      )
        continue;
      const ring = feature.geometry.coordinates[0].map(localPoint);
      const minX = Math.max(-650, Math.min(...ring.map((p) => p.x))),
        maxX = Math.min(650, Math.max(...ring.map((p) => p.x)));
      const minZ = Math.max(-700, Math.min(...ring.map((p) => p.y))),
        maxZ = Math.min(700, Math.max(...ring.map((p) => p.y)));
      const count = Math.min(
        450,
        Math.floor(
          ((maxX - minX) * (maxZ - minZ)) /
            (feature.properties.kind === "wood" ? 140 : 240),
        ),
      );
      for (let i = 0; i < count * 3; i++) {
        const p = new THREE.Vector2(
          minX + rng() * (maxX - minX),
          minZ + rng() * (maxZ - minZ),
        );
        if (inside(p, ring) && !occupied(p) && !nearRoad(p))
          positions.push({ x: p.x, z: p.y, size: 0.8 + rng() * 0.7 });
        if (positions.length > 1200) break;
      }
    }
    // A restrained row of trees along major roads, with clearance from buildings.
    for (const road of roads.filter((r) => r.width >= 9)) {
      for (let i = 1; i < road.points.length; i++) {
        const a = road.points[i - 1],
          b = road.points[i],
          delta = b.clone().sub(a);
        const length = delta.length(),
          normal = new THREE.Vector2(-delta.y, delta.x).normalize();
        for (let d = 12; d < length; d += 32) {
          const p = a
            .clone()
            .lerp(b, d / length)
            .addScaledVector(normal, road.width / 2 + 3.6);
          if (Math.abs(p.x) < 600 && Math.abs(p.y) < 650 && !occupied(p))
            positions.push({ x: p.x, z: p.y, size: 0.8 + rng() * 0.3 });
        }
      }
    }
    const lobes = [
      new THREE.IcosahedronGeometry(2.45, 1).translate(0, 0.35, 0),
      new THREE.IcosahedronGeometry(1.8, 1).translate(-1.2, -0.45, 0.55),
      new THREE.IcosahedronGeometry(1.7, 1).translate(1, -0.3, -0.8),
    ];
    const canopy = mergeGeometries(lobes, false)!;
    lobes.forEach((g) => g.dispose());
    const leafColors = new Float32Array(
      canopy.getAttribute("position").count * 3,
    );
    for (let i = 0; i < leafColors.length; i += 3) {
      const y = canopy.getAttribute("position").getY(i / 3);
      const shade = THREE.MathUtils.lerp(
        0.65,
        1.06,
        THREE.MathUtils.smoothstep(y, -2, 2.7),
      );
      leafColors.set([shade, shade, shade], i);
    }
    canopy.setAttribute("color", new THREE.BufferAttribute(leafColors, 3));
    const crowns = new THREE.InstancedMesh(
      canopy,
      createMiniatureMaterial({
        color: "#a4b68f",
        kind: "leaf",
        vertexColors: true,
        flatShading: true,
      }),
      positions.length,
    );
    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.25, 0.4, 3.6, 5),
      createMiniatureMaterial({ color: "#806950", kind: "bark" }),
      positions.length,
    );
    positions.forEach((p, i) => {
      const ground = this.groundAt(p.x, p.z);
      this.frame.position.set(p.x, ground + 5 * p.size, p.z);
      this.frame.scale.set(
        p.size * (0.85 + rng() * 0.3),
        p.size * (1 + rng() * 0.4),
        p.size,
      );
      this.frame.rotation.set(0, rng() * Math.PI, 0);
      this.frame.updateMatrix();
      crowns.setMatrixAt(i, this.frame.matrix);
      crowns.setColorAt(
        i,
        new THREE.Color(LEAF_COLORS[Math.floor(rng() * LEAF_COLORS.length)]),
      );
      this.frame.position.y = ground + 1.8 * p.size;
      this.frame.scale.setScalar(p.size);
      this.frame.updateMatrix();
      trunks.setMatrixAt(i, this.frame.matrix);
    });
    crowns.castShadow = true;
    trunks.castShadow = true;
    this.vegetation.add(crowns, trunks);
    this.stats.trees = positions.length;
  }

  private createTraffic() {
    const rng = random(210);
    for (const feature of this.data.context.features) {
      if (
        feature.properties.kind !== "road" ||
        feature.geometry.type !== "LineString" ||
        feature.properties.width < 6
      )
        continue;
      const points = feature.geometry.coordinates.map(localPoint);
      if (points.some((p) => Math.abs(p.x) > 700 || Math.abs(p.y) > 750))
        continue;
      const distances = [0];
      for (let i = 1; i < points.length; i++)
        distances.push(distances[i - 1] + points[i].distanceTo(points[i - 1]));
      const length = distances[distances.length - 1];
      if (length > 65)
        this.routes.push({
          points,
          distances,
          length,
          speed: 4 + rng() * 3,
          offset: rng() * length,
        });
      if (this.routes.length >= 48) break;
    }
    this.cars = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.65, 1.3, 3.5),
      createMiniatureMaterial({ kind: "metal" }),
      this.routes.length,
    );
    this.routes.forEach((_, i) =>
      this.cars!.setColorAt(
        i,
        new THREE.Color(
          ["#c66c4f", "#f4e9d4", "#5d7977", "#d8b75f", "#7e8c98"][i % 5],
        ),
      ),
    );
    this.cars.castShadow = false;
    this.cars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.cars);
    this.moveTraffic(0);
  }

  private moveTraffic(seconds: number) {
    if (!this.cars) return;
    this.routes.forEach((route, i) => {
      const distance = (route.offset + seconds * route.speed) % route.length;
      let index = 1;
      while (
        index < route.distances.length - 1 &&
        route.distances[index] < distance
      )
        index++;
      const a = route.points[index - 1],
        b = route.points[index];
      const t =
        (distance - route.distances[index - 1]) /
        Math.max(0.01, route.distances[index] - route.distances[index - 1]);
      const normal = new THREE.Vector2(-(b.y - a.y), b.x - a.x)
        .normalize()
        .multiplyScalar(1.4);
      const x = THREE.MathUtils.lerp(a.x, b.x, t) + normal.x;
      const z = THREE.MathUtils.lerp(a.y, b.y, t) + normal.y;
      const direction = b.clone().sub(a).normalize();
      const slope = Math.atan2(
        this.groundAt(x + direction.x * 2, z + direction.y * 2) -
          this.groundAt(x - direction.x * 2, z - direction.y * 2),
        4,
      );
      this.frame.position.set(x, this.groundAt(x, z) + 0.85, z);
      this.frame.rotation.set(
        -slope,
        Math.atan2(b.x - a.x, b.y - a.y),
        0,
        "YXZ",
      );
      this.frame.scale.set(1, 1, 1);
      this.frame.updateMatrix();
      this.cars!.setMatrixAt(i, this.frame.matrix);
    });
    this.cars.instanceMatrix.needsUpdate = true;
  }

  private updateLighting() {
    if (!this.map || !this.renderer) return;
    const look = lightingLook(this.options.afternoon);
    // Lighting is anchored to the city, never to the navigation camera.
    const center = new THREE.Vector2(0, 0);
    const ground = this.groundAt(0, 0);
    const extent = shadowQuality(
      this.renderer.capabilities.maxTextureSize,
      false,
    ).extent;
    this.sun.position.set(
      center.x + look.sunPosition[0],
      ground + look.sunPosition[1],
      center.y + look.sunPosition[2],
    );
    this.sun.target.position.set(center.x, ground, center.y);
    Object.assign(this.sun.shadow.camera, {
      left: -extent,
      right: extent,
      top: extent,
      bottom: -extent,
    });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.radius = look.shadowRadius;
    this.sun.color.set(look.sunColor);
    this.sun.intensity = look.sunIntensity;
    this.ambient.color.set(look.skyColor);
    this.ambient.groundColor.set(look.bounceColor);
    this.ambient.intensity = look.ambientIntensity;
    this.fill.color.set(look.fillColor);
    this.fill.intensity = look.fillIntensity;
    this.fill.position.set(
      center.x - look.sunPosition[0],
      ground + 600,
      center.y - look.sunPosition[2],
    );
    this.fill.target.position.copy(this.sun.target.position);
    this.renderer.toneMappingExposure = look.exposure;
    if (this.shadow) {
      const material = this.shadow.material as THREE.ShadowMaterial;
      material.opacity = look.shadowOpacity;
      material.color.set(this.options.afternoon ? "#4c4b63" : "#3d515c");
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.map.triggerRepaint();
  }

  updateBusinesses(buildingIds: number[], selected: number | null) {
    this.businessHighlights.updateBuildings(
      this.data,
      localPoint,
      buildingIds,
      selected,
    );
    this.map?.triggerRepaint();
  }

  update(options: ViewOptions) {
    this.options = options;
    this.city.visible = options.buildings;
    this.vegetation.visible = options.trees;
    if (this.cars) this.cars.visible = options.traffic;
    this.updateLighting();
    this.map?.triggerRepaint();
  }

  render(
    _gl: WebGLRenderingContext | WebGL2RenderingContext,
    args: maplibregl.CustomRenderMethodInput,
  ) {
    if (!this.renderer) return;
    this.combinedMatrix
      .fromArray(args.defaultProjectionData.mainMatrix)
      .multiply(this.transform);
    synchronizeCamera(this.camera, args.projectionMatrix, this.combinedMatrix);
    if (this.options.traffic)
      this.moveTraffic((performance.now() - this.clockStart) / 1000);
    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);
    if (this.options.traffic && !document.hidden) this.map?.triggerRepaint();
  }

  onRemove() {
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
        object.geometry.dispose();
        (Array.isArray(object.material)
          ? object.material
          : [object.material]
        ).forEach((m) => {
          if ("map" in m && m.map instanceof THREE.Texture) m.map.dispose();
          m.dispose();
        });
        if (object instanceof THREE.InstancedMesh) object.dispose();
      }
    });
    this.sun.shadow.map?.dispose();
    this.renderer?.dispose();
    this.map = undefined;
  }
}
