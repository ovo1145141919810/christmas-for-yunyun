import crypto from 'node:crypto';

export const KEEPSAKE_PASSWORD = '1030';

export const KEEPSAKE_LETTER_TEXT = `芸芸：

圣诞快乐！

这是我们一起过的第一个圣诞节。外面下着雪，屋里有暖炉、草莓蛋糕、玉桂狗，还有点一下就会散落粉色蝴蝶结的圣诞树，都想做成一份小礼物送给你。

平时和你待在一起总是很开心、很轻松，有你在身边，连冬天好像都暖和了不少。能和你一起过这个圣诞节，我真的很开心。

希望今年只是开始，以后还有很多个圣诞节、很多个普通的日子，我们都能像现在这样一起慢慢过。

祝芸芸平安顺遂，天天开心。

我们的第一个圣诞节`;

// Matches christmas-parlour's exact PBKDF2-SHA256 (310,000 iterations) + AES-256-GCM sealed payload format
export function buildSealedKeepsakePayload(
  password = KEEPSAKE_PASSWORD,
  letter = KEEPSAKE_LETTER_TEXT,
  photo = '',
) {
  // Deterministic salt & IV derived from letter+password so git builds stay reproducible
  const salt = crypto.createHash('sha256').update(`yunyun-salt:${password}`).digest().subarray(0, 16);
  const iv = crypto.createHash('sha256').update(`yunyun-iv:${password}:${letter.length}`).digest().subarray(0, 12);

  const key = crypto.pbkdf2Sync(Buffer.from(password, 'utf8'), salt, 310000, 32, 'sha256');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify({ letter, photo }), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const ciphertext = Buffer.concat([encrypted, authTag]);

  return {
    version: 1,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    ciphertext: ciphertext.toString('base64'),
  };
}
