import * as THREE from "three";
import { softenShadowShader } from "./shadows.ts";

export type MaterialKind =
  "plaster" | "roof" | "stone" | "leaf" | "bark" | "glass" | "metal";
interface Options {
  color?: THREE.ColorRepresentation;
  vertexColors?: boolean;
  kind?: MaterialKind;
  flatShading?: boolean;
}

const ROUGHNESS: Record<MaterialKind, number> = {
  plaster: 0.93,
  roof: 0.88,
  stone: 0.98,
  leaf: 0.86,
  bark: 1,
  glass: 0.33,
  metal: 0.55,
};

export function createMiniatureMaterial({
  color = "#ffffff",
  vertexColors = false,
  kind = "plaster",
  flatShading = false,
}: Options = {}) {
  const material = new THREE.MeshStandardMaterial({
    color,
    vertexColors,
    roughness: ROUGHNESS[kind],
    metalness: kind === "metal" ? 0.25 : 0,
    side: THREE.DoubleSide,
    flatShading,
  });
  material.shadowSide = THREE.BackSide;
  material.name = `miniature-${kind}`;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = softenShadowShader(shader.fragmentShader);
    shader.vertexShader = `varying vec3 vMiniaturePosition;\nvarying vec2 vMiniatureUv;\n${shader.vertexShader}`;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      `
      #include <worldpos_vertex>
      vec4 surfacePosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        surfacePosition = instanceMatrix * surfacePosition;
      #endif
      vMiniaturePosition = (modelMatrix * surfacePosition).xyz;
      vMiniatureUv = uv;
    `,
    );
    shader.fragmentShader = `varying vec3 vMiniaturePosition;\nvarying vec2 vMiniatureUv;\nfloat surfaceNoise(vec3 p) { return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }\n${shader.fragmentShader}`;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
      #include <color_fragment>
      float detailFade = 1.0 - smoothstep(0.12, 0.8, length(fwidth(vMiniaturePosition)));
      float grain = surfaceNoise(floor(vMiniaturePosition * ${kind === "leaf" ? "3.0" : "8.0"})) - 0.5;
      diffuseColor.rgb *= 1.0 + grain * ${kind === "glass" ? "0.01" : "0.025"} * detailFade;
      ${
        kind === "roof"
          ? `
        vec2 tiles = vMiniatureUv / vec2(0.42,0.32);
        vec2 cell = fract(tiles);
        vec2 edge = min(cell,1.0-cell);
        vec2 aa = max(fwidth(tiles),vec2(0.001));
        float seam = 1.0 - min(smoothstep(0.015,0.015+aa.x,edge.x),smoothstep(0.015,0.015+aa.y,edge.y));
        float tileFade = 1.0 - smoothstep(0.25,0.85,max(aa.x,aa.y));
        diffuseColor.rgb *= 1.0 - seam * 0.10 * tileFade;
      `
          : ""
      }
    `,
    );
  };
  material.customProgramCacheKey = () => `miniature-material-v1-${kind}`;
  return material;
}

export function materialKindForPart(name: string): MaterialKind {
  if (
    /vitral azul|rosácea azul|janela lateral|entrada envidraçada|vão superior/.test(
      name,
    )
  )
    return "glass";
  if (/mastro|corrimão da rampa|apoio do corrimão|brise|caixilho/.test(name))
    return "metal";
  if (/degrau|embasamento|plataforma|rampa|mureta|balaústre/.test(name))
    return "stone";
  return "plaster";
}
