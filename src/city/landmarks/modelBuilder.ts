import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  createMiniatureMaterial,
  materialKindForPart,
  type MaterialKind,
} from "../materials.ts";

export class ModelBuilder {
  private batches = new Map<string, THREE.BufferGeometry[]>();
  private group = new THREE.Group();
  readonly parts: string[] = [];

  add(
    name: string,
    geometry: THREE.BufferGeometry,
    color: string,
    position = [0, 0, 0],
    rotation = [0, 0, 0],
  ) {
    this.parts.push(name);
    const shape = geometry.index ? geometry.toNonIndexed() : geometry;
    if (shape !== geometry) geometry.dispose();
    shape.deleteAttribute("uv");
    shape.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(position[0], position[1], position[2]),
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler(rotation[0], rotation[1], rotation[2]),
        ),
        new THREE.Vector3(1, 1, 1),
      ),
    );
    const key = `${materialKindForPart(name)}|${color}`;
    const batch = this.batches.get(key) ?? [];
    batch.push(shape);
    this.batches.set(key, batch);
  }

  box(
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    rotation = [0, 0, 0],
  ) {
    this.add(name, new THREE.BoxGeometry(w, h, d), color, [x, y, z], rotation);
  }

  arch(
    name: string,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    color: string,
    yaw = 0,
  ) {
    const r = width / 2;
    const shape = new THREE.Shape()
      .moveTo(-r, 0)
      .lineTo(r, 0)
      .lineTo(r, height - r);
    shape.absarc(0, height - r, r, 0, Math.PI, false).lineTo(-r, 0);
    this.add(
      name,
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.1,
        bevelEnabled: false,
        curveSegments: 10,
      }),
      color,
      [x, y, z],
      [0, yaw, 0],
    );
  }

  roof(
    name: string,
    width: number,
    depth: number,
    eave: number,
    rise: number,
    z: number,
    color: string,
  ) {
    const shape = new THREE.Shape()
      .moveTo(-width / 2, 0)
      .lineTo(width / 2, 0)
      .lineTo(0, rise)
      .closePath();
    this.add(
      name,
      new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }),
      color,
      [0, eave, z - depth / 2],
    );
  }

  cylinder(
    name: string,
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    color: string,
  ) {
    this.add(
      name,
      new THREE.CylinderGeometry(radius, radius, height, 10),
      color,
      [x, y, z],
    );
  }

  disc(
    name: string,
    x: number,
    y: number,
    z: number,
    radius: number,
    color: string,
  ) {
    this.add(
      name,
      new THREE.CylinderGeometry(radius, radius, 0.1, 32),
      color,
      [x, y, z],
      [Math.PI / 2, 0, 0],
    );
  }

  sign(
    text: string,
    width: number,
    height: number,
    position: number[],
    background: string,
    foreground: string,
    fontSize = 45,
  ) {
    let map: THREE.CanvasTexture | undefined;
    if (typeof document !== "undefined") {
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, 1024, 256);
        ctx.fillStyle = foreground;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `500 ${fontSize}px Georgia, serif`;
        text
          .split("\n")
          .forEach((line, i, lines) =>
            ctx.fillText(
              line,
              512,
              128 + (i - (lines.length - 1) / 2) * 70,
              960,
            ),
          );
        map = new THREE.CanvasTexture(canvas);
        map.colorSpace = THREE.SRGBColorSpace;
      }
    }
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({
        ...(map ? { map } : {}),
        color: map ? "#ffffff" : background,
        side: THREE.DoubleSide,
      }),
    );
    mesh.position.set(...(position as [number, number, number]));
    mesh.name = "identificação do paço";
    this.group.add(mesh);
  }

  finish(name: string) {
    for (const [key, geometries] of this.batches) {
      const [kind, color] = key.split("|");
      const merged = mergeGeometries(geometries, false);
      geometries.forEach((g) => g.dispose());
      if (!merged) throw new Error(`Não foi possível montar ${name}`);
      const mesh = new THREE.Mesh(
        merged,
        createMiniatureMaterial({ color, kind: kind as MaterialKind }),
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = `${name} · ${color}`;
      this.group.add(mesh);
    }
    this.group.name = name;
    this.group.userData.parts = [...this.parts];
    return this.group;
  }
}
