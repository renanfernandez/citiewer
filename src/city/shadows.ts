import { ShaderChunk } from "three";

// Keep the hardware-filtered Vogel disk samples, with a stable rotation instead
// of screen-space dithering. A static miniature should not have stippled edges.
export function softenShadowShader(fragment: string): string {
  const chunk = ShaderChunk.shadowmap_pars_fragment.replaceAll(
    "float phi = interleavedGradientNoise( gl_FragCoord.xy ) * 6.28318530718;",
    "float phi = 0.61803398875;",
  );
  return fragment.replace("#include <shadowmap_pars_fragment>", chunk);
}
