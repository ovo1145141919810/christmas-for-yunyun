import crypto from 'node:crypto';

export const KEEPSAKE_PASSWORD = '1030';

export const KEEPSAKE_LETTER_TEXT = `亲爱的芸芸：

圣诞快乐呀！

这是我和二十岁的你一起度过的第一个圣诞节。窗外的雪悄悄落下来，壁炉里的木柴滋滋作响，这间小小的圣诞小屋里，藏着我想悄悄送给你的所有心意——满树落下的粉色蝴蝶结、甜甜的草莓许愿蛋糕、摇着大耳朵的玉桂狗，还有窗外漫天流动的极光。

二十岁的你，像冬天里最温柔的一束光，爱笑、明朗、带着一点点小女孩的可爱和浪漫，把原本普通的日子都照得亮晶晶的。谢谢你出现在我的生活里，让我觉得，原来和喜欢的人一起等雪、听圣诞歌、许下心愿，就是世上最幸福的事。

今年是我们的第一个圣诞节，但我好贪心呀——我还想陪你过二十一岁、二十二岁，过往后的每一个平安夜、每一个春夏秋冬。往后的日子里，无论窗外风雪多大，我都会一直牵着你的手，陪你把每一次吹灭蜡烛许下的愿望，都一点点变成现实。

二十岁的芸芸，要永远开心，永远做被偏爱的小女孩。

永远想陪在你身边的我
写于我们的第一个圣诞节`;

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
