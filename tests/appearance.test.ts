import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { synchronizeCamera } from "../src/city/camera.ts";
import { lightingLook, shadowQuality } from "../src/city/appearance.ts";
import {
  createMiniatureMaterial,
  materialKindForPart,
} from "../src/city/materials.ts";
import { surfaceGrain } from "../src/city/mapAppearance.ts";
import { softenShadowShader } from "../src/city/shadows.ts";

test("physical camera preserves the exact map projection at different view scales", () => {
  for (const scale of [0.08, 1, 8]) {
    const original = new THREE.PerspectiveCamera(40, 1.6, 0.1, 4000);
    original.position.set(350, 1000, 450);
    original.lookAt(0, 650, 0);
    original.updateMatrixWorld();
    const view = original.matrixWorldInverse
      .clone()
      .premultiply(new THREE.Matrix4().makeScale(scale, scale, scale));
    const combined = new THREE.Matrix4().multiplyMatrices(
      original.projectionMatrix,
      view,
    );
    const actual = new THREE.PerspectiveCamera();
    synchronizeCamera(actual, original.projectionMatrix.elements, combined);
    const rebuilt = actual.projectionMatrix
      .clone()
      .multiply(actual.matrixWorldInverse);
    for (const point of [
      [0, 650, 0],
      [100, 680, -40],
      [-180, 710, 230],
    ]) {
      const a = new THREE.Vector3(...point).applyMatrix4(combined),
        b = new THREE.Vector3(...point).applyMatrix4(rebuilt);
      assert.ok(a.distanceTo(b) < 1e-8);
    }
    assert.ok(actual.position.distanceTo(original.position) < 1e-7);
  }
});

test("shadow coverage stays fixed for desktop and mobile without exceeding the GPU limit", () => {
  assert.equal(
    shadowQuality(8192, false).extent,
    shadowQuality(8192, true).extent,
  );
  assert.equal(shadowQuality(8192, false).mapSize, 4096);
  assert.equal(shadowQuality(8192, true).mapSize, 2048);
  assert.equal(shadowQuality(1024, false).mapSize, 1024);
});

test("morning and afternoon keep buildings and map surfaces in distinct coherent looks", () => {
  const morning = lightingLook(false),
    afternoon = lightingLook(true);
  assert.ok(afternoon.sunPosition[1] < morning.sunPosition[1]);
  assert.notEqual(morning.sunColor, afternoon.sunColor);
  assert.notEqual(morning.map.road, afternoon.map.road);
  assert.notEqual(morning.map.park, afternoon.map.park);
  for (const look of [morning, afternoon]) {
    const azimuth =
      ((Math.atan2(look.sunPosition[0], -look.sunPosition[2]) * 180) / Math.PI +
        360) %
      360;
    assert.ok(
      Math.abs(azimuth - look.hillshadeDirection) < 0.1,
      "Terrain and objects must share the light direction",
    );
    assert.ok(look.exposure > 0 && look.exposure < 2);
    assert.ok(look.shadowOpacity > 0 && look.shadowOpacity < 0.5);
    Object.values(look.map).forEach((color) =>
      assert.match(color, /^#[a-f0-9]{6}$/i),
    );
  }
});

test("surface textures are deterministic opaque tiles; blending is controlled by map layer opacity", () => {
  const a = surfaceGrain(),
    b = surfaceGrain(),
    grass = surfaceGrain(true);
  assert.deepEqual(a.data, b.data);
  assert.notDeepEqual(a.data, grass.data);
  assert.equal(a.data.length, a.width * a.height * 4);
  const pixels = new Set();
  for (let i = 0; i < a.data.length; i += 4) {
    assert.equal(a.data[i + 3], 255);
    pixels.add(a.data[i]);
  }
  assert.ok(pixels.size > 20);
});

test("architectural materials remain matte while glass and metal have restrained highlights", () => {
  const wall = createMiniatureMaterial(),
    glass = createMiniatureMaterial({ kind: "glass" }),
    metal = createMiniatureMaterial({ kind: "metal" });
  assert.ok(wall.roughness > 0.85 && wall.metalness === 0);
  assert.ok(glass.roughness < wall.roughness);
  assert.ok(metal.metalness > 0 && metal.metalness < 0.5);
  assert.notEqual(wall.customProgramCacheKey(), glass.customProgramCacheKey());
  assert.equal(materialKindForPart("vitral azul"), "glass");
  assert.equal(materialKindForPart("degrau da entrada"), "stone");
  [wall, glass, metal].forEach((m) => m.dispose());
});

test("soft shadows keep PCF filtering but remove screen-space stipple from their edges", () => {
  const fragment = softenShadowShader("#include <shadowmap_pars_fragment>");
  assert.ok(fragment.includes("float phi = 0.61803398875;"));
  assert.ok(fragment.includes("vogelDiskSample"));
  assert.ok(!fragment.includes("interleavedGradientNoise( gl_FragCoord.xy )"));
});
