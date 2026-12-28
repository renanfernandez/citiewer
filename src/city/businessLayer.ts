import * as THREE from "three";
import type { CityData } from "../types";

// Roof-edge highlights share the city's coordinates and elevation, rather than lying under its meshes.
export class BusinessHighlights extends THREE.Group {
  updateBuildings(
    data: CityData,
    localPoint: (p: number[]) => THREE.Vector2,
    buildingIds: number[],
    selected: number | null,
  ) {
    this.clearHighlights();
    const ids = new Set(buildingIds);
    const normal: number[] = [],
      active: number[] = [];
    for (const feature of data.buildings.features) {
      const id = Number(feature.id);
      if (!ids.has(id) && id !== selected) continue;
      const target = id === selected ? active : normal;
      const polygons =
        feature.geometry.type === "Polygon"
          ? [feature.geometry.coordinates]
          : feature.geometry.coordinates;
      for (const polygon of polygons) {
        const elevation =
          data.terrain.foundationElevation(polygon) +
          feature.properties.height +
          0.16;
        for (const ring of polygon)
          for (let i = 1; i < ring.length; i++) {
            const a = localPoint(ring[i - 1]),
              b = localPoint(ring[i]);
            target.push(a.x, elevation, a.y, b.x, elevation, b.y);
          }
      }
    }
    for (const [vertices, color, selectedLine] of [
      [normal, "#477844", false],
      [active, "#b57427", true],
    ] as const) {
      if (!vertices.length) continue;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(vertices, 3),
      );
      const line = new THREE.LineSegments(
        geometry,
        new THREE.LineBasicMaterial({
          color,
          depthTest: !selectedLine,
          depthWrite: false,
          transparent: true,
          opacity: selectedLine ? 1 : 0.9,
          toneMapped: false,
        }),
      );
      line.renderOrder = selectedLine ? 1002 : 1001;
      this.add(line);
    }
  }
  clearHighlights() {
    for (const child of this.children)
      if (child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        const materials = Array.isArray(child.material)
          ? child.material
          : [child.material];
        materials.forEach((material) => material.dispose());
      }
    this.clear();
  }
}
