import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseGlb } from '../src/glbLoader';

function readGlbArrayBuffer(filename: string): ArrayBuffer {
  const buf = readFileSync(resolve('public/models', filename));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

describe('Zero-dependency Sculta glTF 2.0 (.glb) parser', () => {
  it('parses cinnamoroll.glb with articulated ear pivots and materials intact', () => {
    const parsed = parseGlb(readGlbArrayBuffer('cinnamoroll.glb'));
    expect(parsed.materials.length).toBeGreaterThanOrEqual(5);
    expect(parsed.meshes.length).toBeGreaterThan(0);
    const names = parsed.nodes.map((n) => n.name);
    expect(names).toContain('ear_left');
    expect(names).toContain('ear_right');
    expect(names).toContain('head');
    expect(names).toContain('scarf');
  });

  it('parses cake.glb, gramophone.glb, pink_bow.glb, and anime_elf_boy.glb cleanly', () => {
    const cake = parseGlb(readGlbArrayBuffer('cake.glb'));
    expect(cake.nodes.map((n) => n.name)).toContain('candles');

    const gram = parseGlb(readGlbArrayBuffer('gramophone.glb'));
    const gramNames = gram.nodes.map((n) => n.name);
    expect(gramNames).toContain('vinyl');
    expect(gramNames).toContain('horn');

    const bow = parseGlb(readGlbArrayBuffer('pink_bow.glb'));
    expect(bow.meshes.length).toBeGreaterThan(0);

    const elf = parseGlb(readGlbArrayBuffer('anime_elf_boy.glb'));
    const elfNames = elf.nodes.map((n) => n.name);
    expect(elfNames).toContain('wing_left');
    expect(elfNames).toContain('wing_right');
    expect(elfNames).toContain('wand_arm');
    expect(elfNames).toContain('mouth');
  });

  it('rejects corrupt non-GLB binary buffers', () => {
    const junk = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).buffer;
    expect(() => parseGlb(junk)).toThrow('Invalid GLB header magic');
  });
});
