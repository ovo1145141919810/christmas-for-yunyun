import { describe, expect, it } from 'vitest';
import { decryptKeepsake, encryptKeepsake } from '../src/keepsake/crypto';

describe('keepsake PBKDF2 + AES-GCM crypto', () => {
  it('encrypts and decrypts a love letter round-trip with the right password', async () => {
    const payload = {
      title: '给 Yunyun 的圣诞情书',
      sender: '你最爱的人',
      recipient: 'Yunyun',
      letter: '圣诞快乐！粉色蝴蝶结和满屋星光都送给你。',
      createdAt: '2026/12/23',
    };

    const encrypted = await encryptKeepsake(payload, '1225', '圣诞节');
    expect(encrypted.v).toBe(1);
    expect(encrypted.cipher).not.toContain('Yunyun');

    const decrypted = await decryptKeepsake(encrypted, '1225');
    expect(decrypted).toEqual(payload);
  });

  it('rejects decryption when the password is wrong', async () => {
    const encrypted = await encryptKeepsake(
      {
        title: 'Secret',
        sender: 'Me',
        recipient: 'Yunyun',
        letter: 'Hello',
        createdAt: '2026/12/23',
      },
      'correct-pass',
    );
    await expect(decryptKeepsake(encrypted, 'wrong-pass')).rejects.toThrow();
  });
});
