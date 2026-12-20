import { ShaderChunk } from "three";

/**
 * @shadergradient/react 2.4.20 ships shaders written for three r15x. They `#include` chunks that later three
 * releases renamed or folded into other chunks, so on three 0.187 the program fails to compile and the canvas stays
 * blank ("Can not resolve #include <encodings_fragment>"). Map each missing chunk before the first render:
 *
 * - `encodings_fragment` was renamed to `colorspace_fragment` in r154.
 * - `cube_uv_reflection_fragment`, `transmissionmap_fragment` and `transmissionmap_pars_fragment` only feed
 *   environment-map and transmission code. The hero uses the "3d" light type (no environment map) and no
 *   transmission, so an empty chunk is enough.
 *
 * A chunk is only added when it is absent, so a three release that has it keeps its own.
 */
export const SHADER_GRADIENT_CHUNK_ALIASES: Readonly<Record<string, string>> = {
  encodings_fragment: "colorspace_fragment",
  cube_uv_reflection_fragment: "",
  transmissionmap_fragment: "",
  transmissionmap_pars_fragment: "",
};

export function installShaderGradientCompat(chunks: Record<string, string> = ShaderChunk as unknown as Record<string, string>): void {
  for (const [missing, replacement] of Object.entries(SHADER_GRADIENT_CHUNK_ALIASES)) {
    if (missing in chunks) continue;
    chunks[missing] = replacement ? chunks[replacement] ?? "" : "";
  }
}
