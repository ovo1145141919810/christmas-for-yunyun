import { describe, expect, it } from 'vitest';
// @ts-expect-error ESM script module without separate d.ts
import { KEEPSAKE_LETTER_TEXT, KEEPSAKE_PASSWORD, buildSealedKeepsakePayload } from '../scripts/keepsake-letter.mjs';

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function decryptWithParlourWebCrypto(
  payload: { version: number; salt: string; iv: string; ciphertext: string },
  password: string,
): Promise<{ letter: string; photo: string }> {
  const salt = fromBase64(payload.salt);
  const iv = fromBase64(payload.iv);
  const ciphertext = fromBase64(payload.ciphertext);
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const aesKey = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, ciphertext);
  return JSON.parse(new TextDecoder().decode(plainBuf)) as { letter: string; photo: string };
}

describe('Heart keepsake sealed letter payload (christmas-parlour native format)', () => {
  it('matches exact salt/iv lengths and decrypts cleanly with password 1030 via Web Crypto', async () => {
    expect(KEEPSAKE_PASSWORD).toBe('1030');
    const payload = buildSealedKeepsakePayload();
    expect(payload.version).toBe(1);
    expect(payload.salt.length).toBe(24);
    expect(payload.iv.length).toBe(16);

    const decoded = await decryptWithParlourWebCrypto(payload, '1030');
    expect(decoded.letter).toBe(KEEPSAKE_LETTER_TEXT);
    expect(decoded.letter).toContain('芸芸');
    expect(decoded.letter).not.toContain('二十岁');
    expect(decoded.letter).toContain('第一个圣诞节');
    expect(decoded.photo).toBe('');
  });

  it('rejects wrong passwords cleanly', async () => {
    const payload = buildSealedKeepsakePayload();
    await expect(decryptWithParlourWebCrypto(payload, '0000')).rejects.toThrow();
  });
});
