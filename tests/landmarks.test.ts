import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { resolveLandmarkPlacements } from "../src/city/landmarks/registry.ts";
import {
  createChurchModel,
  createTownHallModel,
  createChurchStaircase,
} from "../src/city/landmarks/models.ts";

const buildings = JSON.parse(
  readFileSync(
    new URL("../public/data/buildings.json", import.meta.url),
    "utf8",
  ),
);
const places = JSON.parse(
  readFileSync(
    new URL("../public/data/landmarks.json", import.meta.url),
    "utf8",
  ),
);
const placements = resolveLandmarkPlacements(buildings, places);

test("both landmarks resolve to distinct existing footprints, without hardcoding array indexes", () => {
  assert.equal(placements.length, 2);
  assert.equal(new Set(placements.map((p) => p.featureId)).size, 2);
  assert.equal(
    placements.find((p) => p.definition.kind === "matriz")?.featureId,
    232,
  );
  assert.equal(
    placements.find((p) => p.definition.kind === "prefeitura")?.featureId,
    1347,
  );
  const reverse = resolveLandmarkPlacements(
    { ...buildings, features: [...buildings.features].reverse() },
    places,
  );
  assert.deepEqual(
    reverse.map((p) => p.featureId),
    placements.map((p) => p.featureId),
  );
});

test("facades face their geographic approach and camera looks toward them", () => {
  for (const p of placements) {
    assert.ok(p.width > 10 && p.width < 30);
    assert.ok(p.depth > 15 && p.depth < 40);
    assert.ok(Math.abs(Math.hypot(...p.front) - 1) < 1e-8);
    const bearing = (p.cameraBearing * Math.PI) / 180;
    const look = [Math.sin(bearing), -Math.cos(bearing)];
    assert.ok(look[0] * p.front[0] + look[1] * p.front[1] < -0.8);
  }
  assert.ok(
    placements[0].front[1] < 0,
    "The church must face north, toward its plaza",
  );
});

function validate(group: THREE.Group) {
  let meshes = 0;
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    meshes++;
    assert.ok(o.geometry.getAttribute("position").array.every(Number.isFinite));
    const materials = Array.isArray(o.material) ? o.material : [o.material];
    materials.forEach((m) => m.dispose());
    o.geometry.dispose();
  });
  assert.ok(
    meshes > 0 && meshes < 32,
    `Details should be batched by material, got ${meshes} meshes`,
  );
}

test("detailed models produce finite, bounded geometry and preserve skyline heights", () => {
  for (const p of placements) {
    const group =
      p.definition.kind === "matriz"
        ? createChurchModel(p, 5)
        : createTownHallModel(p, 2);
    const box = new THREE.Box3().setFromObject(group);
    assert.ok(box.max.y <= p.definition.height + 0.5);
    assert.ok(box.max.y > p.definition.height - 2);
    assert.ok(box.max.x - box.min.x < p.width + 2);
    assert.ok(box.max.z - box.min.z < p.depth + 12);
    validate(group);
  }
});

test("main staircase follows its mapped path and rises with the supplied slope", () => {
  const group = createChurchStaircase(
    [
      [0, 0],
      [0, 50],
    ],
    (_, z) => 650 + z * 0.2,
  );
  const box = new THREE.Box3().setFromObject(group);
  assert.ok(box.min.y > 648 && box.max.y > 660);
  assert.ok(box.max.z - box.min.z > 49);
  validate(group);
});
