import * as THREE from "three";

// Separate the actual view and projection matrices so material reflections use
// the real camera position, while preserving the exact MapLibre projection.
export function synchronizeCamera(
  camera: THREE.PerspectiveCamera,
  projection: ArrayLike<number>,
  combined: THREE.Matrix4,
) {
  camera.matrixAutoUpdate = false;
  camera.matrixWorldAutoUpdate = false;
  camera.projectionMatrix.fromArray(projection);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.matrixWorldInverse
    .copy(camera.projectionMatrixInverse)
    .multiply(combined);
  camera.matrixWorld.copy(camera.matrixWorldInverse).invert();
  camera.position.setFromMatrixPosition(camera.matrixWorld);
}
