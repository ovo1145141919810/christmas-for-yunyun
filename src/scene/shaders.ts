import * as THREE from 'three';

export function createFireplaceShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.72 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise(p);
          p *= 2.05;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = vUv;
        float x = (uv.x - 0.5) * 2.0;
        float heightScale = mix(0.38, 1.05, uIntensity);
        float y = uv.y / max(heightScale, 0.25);

        float sway = (fbm(vec2(uv.x * 3.0, uv.y * 2.5 - uTime * 2.4)) - 0.5) * 0.42 * y;
        float n = fbm(vec2((x + sway) * 2.6, y * 3.8 - uTime * 3.6));

        float shape = 1.0 - smoothstep(0.0, 0.92, abs(x + sway) * (1.15 + y * 0.95));
        float vertical = smoothstep(0.0, 0.14, y) * (1.0 - smoothstep(0.35, 1.0, y));
        float flame = shape * vertical * (0.65 + n * 0.95);
        flame = smoothstep(0.18, 0.78, flame);

        vec3 outerCol = vec3(0.95, 0.26, 0.04);
        vec3 midCol = vec3(1.0, 0.62, 0.12);
        vec3 coreCol = vec3(1.0, 0.95, 0.72);

        float core = smoothstep(0.45, 0.95, flame * (1.0 - y * 0.55));
        vec3 color = mix(outerCol, midCol, clamp(flame * 1.15, 0.0, 1.0));
        color = mix(color, coreCol, core);

        float alpha = flame * smoothstep(0.02, 0.12, uIntensity) * 0.92;
        gl_FragColor = vec4(color * (0.9 + uIntensity * 0.6), alpha);
      }
    `,
  });
}

export function createCandleFlameShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uTilt: { value: 0 },
      uLife: { value: 1 },
      uSeed: { value: Math.random() * 10 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uTilt;
      uniform float uLife;
      uniform float uSeed;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float tip = uv.y;
        float flutter = sin(uTime * 11.0 + uSeed + tip * 4.0) * (0.014 + abs(uTilt) * 0.04);
        pos.x += (uTilt * 0.11 + flutter) * tip * tip;
        pos.z += cos(uTime * 9.5 + uSeed) * (0.01 + abs(uTilt) * 0.03) * tip * tip;
        pos *= max(uLife, 0.001);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uLife;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - vec2(0.5, 0.36);
        p.x *= 2.15 + vUv.y * 1.15;
        p.y *= 1.38;
        float d = length(p);
        float mask = smoothstep(0.52, 0.08, d) * smoothstep(0.0, 0.16, vUv.y);
        vec3 outer = vec3(1.0, 0.48, 0.08);
        vec3 mid = vec3(1.0, 0.84, 0.34);
        vec3 inner = vec3(1.0, 0.99, 0.9);
        vec3 col = mix(outer, mid, smoothstep(0.42, 0.16, d));
        col = mix(col, inner, smoothstep(0.24, 0.03, d));
        gl_FragColor = vec4(col * 1.45, mask * uLife);
      }
    `,
  });
}

export function createAuroraShaderMaterial(
  primary: [number, number, number],
  secondary: [number, number, number],
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.9 },
      uColorA: { value: new THREE.Vector3(...primary) },
      uColorB: { value: new THREE.Vector3(...secondary) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      float wave(vec2 uv, float freq, float speed, float phase) {
        return sin(uv.x * freq + uTime * speed + phase) * 0.5 + 0.5;
      }

      void main() {
        float w1 = wave(vUv, 5.2, 0.42, 0.0);
        float w2 = wave(vUv, 9.1, -0.31, 1.7);
        float ribbon1 = exp(-pow((vUv.y - (0.58 + (w1 - 0.5) * 0.24)) * 4.8, 2.0));
        float ribbon2 = exp(-pow((vUv.y - (0.42 + (w2 - 0.5) * 0.22)) * 5.2, 2.0));
        float curtains = 0.55 + 0.45 * sin(vUv.x * 24.0 + uTime * 0.9 + w1 * 3.0);
        float mask = (ribbon1 + ribbon2 * 0.8) * curtains;
        mask *= smoothstep(0.08, 0.35, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));
        vec3 col = mix(uColorA, uColorB, clamp(vUv.y * 1.15 - 0.1 + w2 * 0.25, 0.0, 1.0));
        gl_FragColor = vec4(col * 1.15, clamp(mask * uOpacity * 0.78, 0.0, 0.95));
      }
    `,
  });
}

export function createTreeLightsShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uMode: { value: 0 }, // 0: warm-gold, 1: pink-dream, 2: vintage-color
      uIntensity: { value: 1.0 },
      uPixelRatio: { value: 1.5 },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSize;
      attribute vec3 aAltColor;
      uniform float uTime;
      uniform float uMode;
      uniform float uIntensity;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float twinkle = 0.62 + 0.38 * sin(uTime * 3.1 + aPhase * 6.2831);
        float wave = 0.7 + 0.3 * sin(uTime * 2.2 - position.y * 3.4 + aPhase * 2.0);
        vTwinkle = mix(twinkle, wave, step(0.5, uMode)) * uIntensity;

        vec3 warmGold = vec3(1.0, 0.88, 0.58);
        vec3 pinkDream = mix(vec3(1.0, 0.72, 0.86), vec3(1.0, 0.92, 0.74), fract(aPhase * 3.7));
        vec3 col = warmGold;
        if (uMode > 0.5 && uMode < 1.5) {
          col = pinkDream;
        } else if (uMode >= 1.5) {
          col = aAltColor;
        }
        vColor = col;

        gl_PointSize = aSize * uPixelRatio * (180.0 / max(-mvPosition.z, 0.8)) * (0.85 + vTwinkle * 0.35);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;
        float glow = exp(-d * d * 14.0);
        float core = smoothstep(0.24, 0.02, d);
        vec3 col = vColor * (0.95 + core * 0.9);
        gl_FragColor = vec4(col * vTwinkle, (glow * 0.85 + core * 0.5) * vTwinkle);
      }
    `,
  });
}

export function createSnowPointsMaterial(pixelRatio: number, size = 18): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uPixelRatio: { value: pixelRatio },
      uSize: { value: size },
      uOpacity: { value: 0.85 },
      uColor: { value: new THREE.Color(0xf4f9ff) },
    },
    vertexShader: /* glsl */ `
      attribute float aScale;
      uniform float uPixelRatio;
      uniform float uSize;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = uSize * aScale * uPixelRatio * (10.0 / max(-mvPosition.z, 1.0));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uColor;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float alpha = smoothstep(0.5, 0.08, d) * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}
