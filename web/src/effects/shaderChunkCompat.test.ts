import { ShaderChunk } from "three";
import { describe, expect, it } from "vitest";
import { SHADER_GRADIENT_CHUNK_ALIASES, installShaderGradientCompat } from "./shaderChunkCompat";

describe("ShaderGradient compatibility with the installed three.js", () => {
  it("fills in exactly the chunks this three release no longer has", () => {
    const chunks: Record<string, string> = { colorspace_fragment: "colorspace();" };
    installShaderGradientCompat(chunks);

    expect(chunks.encodings_fragment).toBe("colorspace();");
    expect(chunks.cube_uv_reflection_fragment).toBe("");
    expect(chunks.transmissionmap_fragment).toBe("");
    expect(chunks.transmissionmap_pars_fragment).toBe("");
  });

  it("leaves a chunk alone when three still provides it", () => {
    const chunks: Record<string, string> = { colorspace_fragment: "new();", encodings_fragment: "own();" };
    installShaderGradientCompat(chunks);
    expect(chunks.encodings_fragment).toBe("own();");
  });

  it("makes every chunk ShaderGradient includes resolvable on the pinned three.js", () => {
    installShaderGradientCompat();
    const chunks = ShaderChunk as unknown as Record<string, string>;
    for (const name of Object.keys(SHADER_GRADIENT_CHUNK_ALIASES)) expect(chunks[name], name).toBeTypeOf("string");
    expect(chunks.encodings_fragment).toBe(chunks.colorspace_fragment);
  });
});
