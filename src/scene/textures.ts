import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  return [canvas, ctx];
}

export function createWoodTexture(baseHex = '#4a2d1d', grainHex = '#2e1a10'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 90; i++) {
    const y = (i / 90) * 256;
    ctx.strokeStyle = i % 2 === 0 ? grainHex : 'rgba(255, 224, 185, 0.06)';
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + Math.sin(i * 0.7) * 5, 170, y - Math.cos(i * 0.5) * 4, 256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBrickTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#2d1c15';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 4;
  const bh = 256 / rows;
  const bw = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 105 + ((r * 37 + c * 53) % 45);
      ctx.fillStyle = `rgb(${shade + 28}, ${Math.floor(shade * 0.52)}, ${Math.floor(shade * 0.34)})`;
      ctx.fillRect(c * bw + offset + 2, r * bh + 2, bw - 4, bh - 4);
      ctx.fillStyle = 'rgba(255, 210, 170, 0.08)';
      ctx.fillRect(c * bw + offset + 3, r * bh + 3, bw - 6, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPersianRugTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 320);
  ctx.fillStyle = '#6f1d24';
  ctx.fillRect(0, 0, 512, 320);

  // Outer ornamental borders
  ctx.strokeStyle = '#d7b272';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 484, 292);

  ctx.strokeStyle = '#22382f';
  ctx.lineWidth = 14;
  ctx.strokeRect(32, 32, 448, 256);

  ctx.strokeStyle = '#e7c98f';
  ctx.lineWidth = 4;
  ctx.strokeRect(46, 46, 420, 228);

  // Repeating border diamonds
  ctx.fillStyle = '#e4be7b';
  for (let x = 32; x <= 480; x += 24) {
    ctx.beginPath();
    ctx.arc(x, 32, 3.2, 0, Math.PI * 2);
    ctx.arc(x, 288, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let y = 32; y <= 288; y += 24) {
    ctx.beginPath();
    ctx.arc(32, y, 3.2, 0, Math.PI * 2);
    ctx.arc(480, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center medallion
  ctx.save();
  ctx.translate(256, 160);
  ctx.fillStyle = '#8b242c';
  ctx.beginPath();
  ctx.ellipse(0, 0, 120, 68, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e8ca8a';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#244036';
  ctx.beginPath();
  ctx.ellipse(0, 0, 74, 40, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#dfba74';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 48, Math.sin(a) * 24, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


export function createWinterDeerPaintingTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 384);

  // Twilight golden-amber winter sky
  const sky = ctx.createLinearGradient(0, 0, 0, 260);
  sky.addColorStop(0, '#3a4a58');
  sky.addColorStop(0.45, '#867872');
  sky.addColorStop(0.8, '#d4a373');
  sky.addColorStop(1, '#ecc79a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 384);

  // Soft golden sun glow behind hills
  const sun = ctx.createRadialGradient(270, 210, 12, 270, 210, 140);
  sun.addColorStop(0, 'rgba(255, 244, 210, 0.85)');
  sun.addColorStop(1, 'rgba(255, 215, 160, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 512, 384);

  // Distant snowy hills
  ctx.fillStyle = '#9aa0a8';
  ctx.beginPath();
  ctx.moveTo(0, 248);
  ctx.quadraticCurveTo(140, 200, 275, 232);
  ctx.quadraticCurveTo(400, 205, 512, 240);
  ctx.lineTo(512, 384);
  ctx.lineTo(0, 384);
  ctx.closePath();
  ctx.fill();

  // Foreground snow slope
  const snow = ctx.createLinearGradient(0, 240, 0, 384);
  snow.addColorStop(0, '#d8d2cb');
  snow.addColorStop(0.55, '#b6aa9d');
  snow.addColorStop(1, '#78685a');
  ctx.fillStyle = snow;
  ctx.beginPath();
  ctx.moveTo(0, 262);
  ctx.quadraticCurveTo(220, 240, 512, 268);
  ctx.lineTo(512, 384);
  ctx.lineTo(0, 384);
  ctx.closePath();
  ctx.fill();

  // Silhouetted winter pines
  const drawPine = (x: number, y: number, h: number, col: string) => {
    ctx.fillStyle = col;
    for (let i = 0; i < 4; i++) {
      const ty = y - i * h * 0.22;
      const w = h * (0.34 - i * 0.06);
      ctx.beginPath();
      ctx.moveTo(x, ty - h * 0.34);
      ctx.lineTo(x - w, ty);
      ctx.lineTo(x + w, ty);
      ctx.closePath();
      ctx.fill();
    }
  };
  drawPine(55, 285, 140, '#2b342d');
  drawPine(105, 278, 105, '#384339');
  drawPine(445, 282, 130, '#2a332d');
  drawPine(398, 272, 92, '#3d473d');
  drawPine(160, 262, 65, '#4b554c');

  // Graceful painted deer in center
  ctx.save();
  ctx.translate(258, 292);
  ctx.fillStyle = '#5c3c24';
  ctx.beginPath();
  ctx.ellipse(0, 0, 30, 14, -0.05, 0, Math.PI * 2);
  ctx.fill();
  // Legs
  ctx.strokeStyle = '#4e311d';
  ctx.lineWidth = 4;
  for (const lx of [-18, -8, 12, 22]) {
    ctx.beginPath();
    ctx.moveTo(lx, 8);
    ctx.lineTo(lx + (lx > 0 ? 3 : -2), 40);
    ctx.stroke();
  }
  // Neck & head
  ctx.beginPath();
  ctx.moveTo(18, -6);
  ctx.lineTo(28, -32);
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(32, -36, 11, 6.5, -0.15, 0, Math.PI * 2);
  ctx.fill();
  // Antlers
  ctx.strokeStyle = '#3c2414';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(29, -41);
  ctx.lineTo(20, -64);
  ctx.moveTo(24, -52);
  ctx.lineTo(14, -56);
  ctx.moveTo(31, -41);
  ctx.lineTo(40, -63);
  ctx.moveTo(36, -52);
  ctx.lineTo(46, -56);
  ctx.stroke();
  ctx.restore();

  // Gentle falling paint-fleck snow
  ctx.fillStyle = 'rgba(255, 248, 236, 0.55)';
  for (let i = 0; i < 75; i++) {
    const sx = (i * 73) % 512;
    const sy = (i * 47) % 360;
    ctx.beginPath();
    ctx.arc(sx, sy, 1 + (i % 2), 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


/**
 * High-resolution Sanrio-accurate Cinnamoroll face texture mapped onto the front of the head sphere.
 * Features: wide-set vertical oval sky-blue eyes, rosy pink oval blush cheeks beneath outer eye edges,
 * centered cute tiny warm-brown `ω` mouth, and NO black dog nose.
 */
export function createCinnamorollFaceTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#fffdf9';
  ctx.fillRect(0, 0, 512, 256);

  // Front of SphereGeometry maps around U = 0.5 (x = 256), V = 0.5 (y = 128)
  const cx = 256;
  const cy = 132;

  // Soft pastel-pink oval blush cheeks (slightly below and outside eyes)
  const drawCheek = (x: number, y: number) => {
    const grad = ctx.createRadialGradient(x, y, 2, x, y, 22);
    grad.addColorStop(0, 'rgba(250, 182, 204, 0.92)');
    grad.addColorStop(0.65, 'rgba(252, 198, 216, 0.65)');
    grad.addColorStop(1, 'rgba(255, 225, 235, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCheek(cx - 56, cy + 16);
  drawCheek(cx + 56, cy + 16);

  // Wide-set vertical oval sky-blue eyes (#4fb2eb)
  const drawEye = (x: number, y: number) => {
    ctx.fillStyle = '#4bb2eb';
    ctx.beginPath();
    ctx.ellipse(x, y, 9.5, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle glossy highlight dot
    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.beginPath();
    ctx.arc(x - 2.5, y - 4.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
  };
  drawEye(cx - 42, cy - 2);
  drawEye(cx + 42, cy - 2);

  // Cute tiny warm-brown `ω` mouth centered between eyes (no nose!)
  ctx.strokeStyle = '#9b7b5c';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy + 3);
  ctx.quadraticCurveTo(cx - 6, cy + 11, cx, cy + 4);
  ctx.quadraticCurveTo(cx + 6, cy + 11, cx + 12, cy + 3);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


export function createStripedScarfTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 64);
  const stripeW = 32;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#bae3f9' : '#fffdf9';
    ctx.fillRect(i * stripeW, 0, stripeW, 64);
  }
  // Soft knit ribbing
  ctx.strokeStyle = 'rgba(130, 175, 200, 0.16)';
  ctx.lineWidth = 2;
  for (let y = 6; y < 64; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createKnitStockingTexture(primary: string, accent: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 128, 256);

  ctx.fillStyle = accent;
  for (let y = 40; y < 220; y += 44) {
    for (let x = 8; x < 128; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x + 8, y);
      ctx.lineTo(x + 16, y + 10);
      ctx.lineTo(x + 8, y + 20);
      ctx.lineTo(x, y + 10);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


export function createPlaidTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#8b272c';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(28, 59, 44, 0.65)';
  for (let i = 0; i < 256; i += 48) {
    ctx.fillRect(i, 0, 18, 256);
    ctx.fillRect(0, i, 256, 18);
  }
  ctx.fillStyle = 'rgba(238, 214, 162, 0.45)';
  for (let i = 26; i < 256; i += 48) {
    ctx.fillRect(i, 0, 4, 256);
    ctx.fillRect(0, i, 256, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createClockFaceTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#f5ead3';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#6f4e2a';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#2d1e12';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(numerals[i], 128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


export function createSpriteIconTexture(symbol: string, color: string, glowColor: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.font = 'bold 74px "Segoe UI", "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 64, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftCircleTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 64);
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.18)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

