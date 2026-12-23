export interface ParsedGlbAccessor {
  array: Float32Array | Uint16Array | Uint32Array | Uint8Array;
  itemSize: number;
}

export interface ParsedGlbPrimitive {
  positions: Float32Array;
  normals?: Float32Array;
  colors?: Float32Array;
  indices?: Uint16Array | Uint32Array;
  materialIndex: number;
}

export interface ParsedGlbMaterial {
  name: string;
  baseColor: [number, number, number, number];
  metallic: number;
  roughness: number;
  emissive: [number, number, number];
  emissiveStrength: number;
  alphaMode: 'OPAQUE' | 'MASK' | 'BLEND';
  doubleSided: boolean;
}

export interface ParsedGlbNode {
  name: string;
  translation?: [number, number, number];
  rotation?: [number, number, number, number];
  scale?: [number, number, number];
  meshIndex?: number;
  children: number[];
}

export interface ParsedGlb {
  materials: ParsedGlbMaterial[];
  meshes: ParsedGlbPrimitive[][];
  nodes: ParsedGlbNode[];
  sceneNodes: number[];
}

interface RawGltfJson {
  scenes?: Array<{ nodes?: number[] }>;
  scene?: number;
  nodes?: Array<{
    name?: string;
    translation?: [number, number, number];
    rotation?: [number, number, number, number];
    scale?: [number, number, number];
    mesh?: number;
    children?: number[];
  }>;
  meshes?: Array<{
    primitives: Array<{
      attributes: Record<string, number>;
      indices?: number;
      material?: number;
    }>;
  }>;
  materials?: Array<{
    name?: string;
    pbrMetallicRoughness?: {
      baseColorFactor?: [number, number, number, number];
      metallicFactor?: number;
      roughnessFactor?: number;
    };
    emissiveFactor?: [number, number, number];
    extensions?: {
      KHR_materials_emissive_strength?: { emissiveStrength?: number };
    };
    alphaMode?: 'OPAQUE' | 'MASK' | 'BLEND';
    doubleSided?: boolean;
  }>;
  accessors?: Array<{
    bufferView: number;
    byteOffset?: number;
    componentType: number;
    count: number;
    type: string;
  }>;
  bufferViews?: Array<{
    buffer: number;
    byteOffset?: number;
    byteLength: number;
    byteStride?: number;
  }>;
}

const TYPE_COMPONENTS: Record<string, number> = {
  SCALAR: 1,
  VEC2: 2,
  VEC3: 3,
  VEC4: 4,
};

function readAccessor(
  gltf: RawGltfJson,
  binData: DataView,
  accessorIdx: number,
): ParsedGlbAccessor {
  const acc = gltf.accessors?.[accessorIdx];
  if (!acc) throw new Error(`Missing glTF accessor ${accessorIdx}`);
  const view = gltf.bufferViews?.[acc.bufferView];
  if (!view) throw new Error(`Missing glTF bufferView ${acc.bufferView}`);

  const itemSize = TYPE_COMPONENTS[acc.type] ?? 1;
  const total = acc.count * itemSize;
  const start = binData.byteOffset + (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const stride = view.byteStride ?? 0;

  if (acc.componentType === 5126) {
    // FLOAT32
    const out = new Float32Array(total);
    if (!stride || stride === itemSize * 4) {
      for (let i = 0; i < total; i++) {
        out[i] = binData.getFloat32(start - binData.byteOffset + i * 4, true);
      }
    } else {
      for (let c = 0; c < acc.count; c++) {
        const base = start - binData.byteOffset + c * stride;
        for (let k = 0; k < itemSize; k++) {
          out[c * itemSize + k] = binData.getFloat32(base + k * 4, true);
        }
      }
    }
    return { array: out, itemSize };
  }

  if (acc.componentType === 5123) {
    // UNSIGNED_SHORT
    const out = new Uint16Array(total);
    for (let i = 0; i < total; i++) {
      out[i] = binData.getUint16(start - binData.byteOffset + i * 2, true);
    }
    return { array: out, itemSize };
  }

  if (acc.componentType === 5125) {
    // UNSIGNED_INT
    const out = new Uint32Array(total);
    for (let i = 0; i < total; i++) {
      out[i] = binData.getUint32(start - binData.byteOffset + i * 4, true);
    }
    return { array: out, itemSize };
  }

  // UNSIGNED_BYTE fallback
  const out = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    out[i] = binData.getUint8(start - binData.byteOffset + i);
  }
  return { array: out, itemSize };
}

/**
 * Pure zero-dependency glTF 2.0 binary (.glb) parser compatible with Sculta 3D exports.
 */
export function parseGlb(buffer: ArrayBuffer): ParsedGlb {
  const dv = new DataView(buffer);
  const magic = dv.getUint32(0, true);
  if (magic !== 0x46546c67) {
    throw new Error('Invalid GLB header magic');
  }
  const version = dv.getUint32(4, true);
  if (version !== 2) {
    throw new Error(`Unsupported glTF version ${version}`);
  }

  let offset = 12;
  let gltf: RawGltfJson | null = null;
  let binView: DataView | null = null;

  while (offset + 8 <= buffer.byteLength) {
    const chunkLen = dv.getUint32(offset, true);
    const chunkType = dv.getUint32(offset + 4, true);
    const chunkStart = offset + 8;

    if (chunkType === 0x4e4f534a) {
      // JSON chunk
      const text = new TextDecoder().decode(new Uint8Array(buffer, chunkStart, chunkLen));
      gltf = JSON.parse(text) as RawGltfJson;
    } else if (chunkType === 0x004e4942) {
      // BIN chunk
      binView = new DataView(buffer, chunkStart, chunkLen);
    }

    offset = chunkStart + chunkLen;
  }

  if (!gltf || !binView) {
    throw new Error('Incomplete GLB: missing JSON or BIN chunk');
  }

  const materials: ParsedGlbMaterial[] = (gltf.materials ?? []).map((m, idx) => {
    const pbr = m.pbrMetallicRoughness ?? {};
    return {
      name: m.name ?? `mat_${idx}`,
      baseColor: pbr.baseColorFactor ?? [1, 1, 1, 1],
      metallic: pbr.metallicFactor ?? 0,
      roughness: pbr.roughnessFactor ?? 0.6,
      emissive: m.emissiveFactor ?? [0, 0, 0],
      emissiveStrength: m.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1,
      alphaMode: m.alphaMode ?? 'OPAQUE',
      doubleSided: m.doubleSided ?? false,
    };
  });

  const meshes: ParsedGlbPrimitive[][] = (gltf.meshes ?? []).map((mesh) =>
    mesh.primitives.map((prim) => {
      const pos = readAccessor(gltf!, binView!, prim.attributes.POSITION);
      const norm =
        prim.attributes.NORMAL !== undefined
          ? readAccessor(gltf!, binView!, prim.attributes.NORMAL)
          : undefined;
      const col =
        prim.attributes.COLOR_0 !== undefined
          ? readAccessor(gltf!, binView!, prim.attributes.COLOR_0)
          : undefined;
      let indices: Uint16Array | Uint32Array | undefined;
      if (prim.indices !== undefined) {
        const idxAcc = readAccessor(gltf!, binView!, prim.indices);
        if (idxAcc.array instanceof Uint16Array || idxAcc.array instanceof Uint32Array) {
          indices = idxAcc.array;
        } else {
          indices = Uint16Array.from(idxAcc.array);
        }
      }
      return {
        positions: pos.array as Float32Array,
        normals: norm?.array as Float32Array | undefined,
        colors: col?.array as Float32Array | undefined,
        indices,
        materialIndex: prim.material ?? -1,
      };
    }),
  );

  const nodes: ParsedGlbNode[] = (gltf.nodes ?? []).map((n, idx) => ({
    name: n.name ?? `node_${idx}`,
    translation: n.translation,
    rotation: n.rotation,
    scale: n.scale,
    meshIndex: n.mesh,
    children: n.children ?? [],
  }));

  const activeScene = gltf.scenes?.[gltf.scene ?? 0];
  const sceneNodes = activeScene?.nodes ?? [];

  return { materials, meshes, nodes, sceneNodes };
}

export interface ParlourThreeApi {
  Group: new () => any;
  Mesh: new (geo: any, mat: any) => any;
  InstancedMesh: new (geo: any, mat: any, count: number) => any;
  MeshStandardMaterial: new (params: Record<string, any>) => any;
  MeshBasicMaterial: new (params: Record<string, any>) => any;
  ShaderMaterial: new (params: Record<string, any>) => any;
  BufferGeometry: new () => any;
  BufferAttribute: new (array: ArrayLike<number>, itemSize: number) => any;
  Float32BufferAttribute: new (array: ArrayLike<number>, itemSize: number) => any;
  Vector3: new (x?: number, y?: number, z?: number) => any;
  Quaternion: new (x?: number, y?: number, z?: number, w?: number) => any;
  Matrix4: new () => any;
  Color: new (r?: any, g?: number, b?: number) => any;
  PointLight: new (color?: number, intensity?: number, distance?: number, decay?: number) => any;
  HemisphereLight: new (skyColor?: number, groundColor?: number, intensity?: number) => any;
  DirectionalLight: new (color?: number, intensity?: number) => any;
  PlaneGeometry: new (w?: number, h?: number, ws?: number, hs?: number) => any;
  SphereGeometry: new (r?: number, ws?: number, hs?: number) => any;
  BoxGeometry: new (w?: number, h?: number, d?: number) => any;
  CylinderGeometry: new (rt?: number, rb?: number, h?: number, rs?: number) => any;
  ConeGeometry: new (r?: number, h?: number, rs?: number) => any;
  CanvasTexture: new (canvas: HTMLCanvasElement) => any;
  SRGBColorSpace: any;
  PointsMaterial: new (params: Record<string, any>) => any;
  Points: new (geo: any, mat: any) => any;
  AdditiveBlending: any;
  DoubleSide: any;
  MathUtils: {
    damp: (x: number, y: number, lambda: number, dt: number) => number;
    clamp: (x: number, min: number, max: number) => number;
  };
}

export interface InstancedGlbPart {
  instancedMesh: any;
  localMatrix: any;
}

export interface InstancedGlbPool {
  group: any;
  parts: InstancedGlbPart[];
  setInstanceTransform: (
    index: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    scale: number,
  ) => void;
  hideInstance: (index: number) => void;
  commit: () => void;
}

export interface BuiltGlbScene {
  root: any;
  nodesByName: Map<string, any>;
}

/**
 * Instantiates a ParsedGlb using christmas-parlour's own live Three.js classes
 * so shadows, UnrealBloomPass, DepthOfFieldPass, and Raycaster work natively.
 */
export function buildThreeFromGlb(
  parsed: ParsedGlb,
  THREE: ParlourThreeApi,
  options?: { castShadow?: boolean; receiveShadow?: boolean; emissiveScale?: number },
): BuiltGlbScene {
  const castShadow = options?.castShadow ?? true;
  const receiveShadow = options?.receiveShadow ?? true;
  const emissiveScale = options?.emissiveScale ?? 1.0;

  const builtMaterials = parsed.materials.map((m) => {
    // glTF baseColorFactor is linear RGB; Three.js Color.setRGB expects linear working space
    const col = new THREE.Color();
    col.setRGB(m.baseColor[0], m.baseColor[1], m.baseColor[2]);
    const em = new THREE.Color();
    em.setRGB(m.emissive[0], m.emissive[1], m.emissive[2]);
    const isTransparent = m.alphaMode === 'BLEND' || m.baseColor[3] < 0.99;

    return new THREE.MeshStandardMaterial({
      color: col,
      metalness: m.metallic,
      roughness: m.roughness,
      emissive: em,
      emissiveIntensity: m.emissiveStrength * emissiveScale,
      transparent: isTransparent,
      opacity: m.baseColor[3],
      side: m.doubleSided || isTransparent ? THREE.DoubleSide : 0,
      depthWrite: !isTransparent,
    });
  });

  const defaultMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });

  const builtGeos = parsed.meshes.map((prims) =>
    prims.map((p) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(p.positions, 3));
      if (p.normals) {
        geo.setAttribute('normal', new THREE.BufferAttribute(p.normals, 3));
      } else {
        geo.computeVertexNormals();
      }
      if (p.colors) {
        geo.setAttribute('color', new THREE.BufferAttribute(p.colors, 3));
      }
      if (p.indices) {
        geo.setIndex(new THREE.BufferAttribute(p.indices, 1));
      }
      return {
        geo,
        mat: p.materialIndex >= 0 ? (builtMaterials[p.materialIndex] ?? defaultMat) : defaultMat,
      };
    }),
  );

  const nodesByName = new Map<string, any>();

  const buildNode = (nodeIdx: number): any => {
    const def = parsed.nodes[nodeIdx];
    const grp = new THREE.Group();
    grp.name = def.name;
    if (def.translation) grp.position.set(def.translation[0], def.translation[1], def.translation[2]);
    if (def.rotation) grp.quaternion.set(def.rotation[0], def.rotation[1], def.rotation[2], def.rotation[3]);
    if (def.scale) grp.scale.set(def.scale[0], def.scale[1], def.scale[2]);

    if (def.meshIndex !== undefined && builtGeos[def.meshIndex]) {
      for (const part of builtGeos[def.meshIndex]) {
        const mesh = new THREE.Mesh(part.geo, part.mat);
        mesh.name = def.name;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = receiveShadow;
        grp.add(mesh);
      }
    }

    for (const childIdx of def.children) {
      grp.add(buildNode(childIdx));
    }

    if (def.name && !nodesByName.has(def.name)) {
      nodesByName.set(def.name, grp);
    }
    return grp;
  };

  const root = new THREE.Group();
  for (const rootIdx of parsed.sceneNodes) {
    root.add(buildNode(rootIdx));
  }
  return { root, nodesByName };
}

export async function loadGlbModel(
  url: string,
  THREE: ParlourThreeApi,
  options?: { castShadow?: boolean; receiveShadow?: boolean; emissiveScale?: number },
): Promise<BuiltGlbScene> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch GLB ${url}: HTTP ${res.status}`);
  }
  const buf = await res.arrayBuffer();
  const parsed = parseGlb(buf);
  return buildThreeFromGlb(parsed, THREE, options);
}

/**
 * Converts a static multi-part BuiltGlbScene (like pink_bow.glb) into an InstancedMesh pool
 * so 52+ 3D pink bows render in only a handful of GPU draw calls instead of hundreds.
 */
export function createInstancedGlbPool(
  sourceRoot: any,
  THREE: ParlourThreeApi,
  capacity: number,
): InstancedGlbPool {
  sourceRoot.updateMatrixWorld(true);
  const group = new THREE.Group();
  const parts: InstancedGlbPart[] = [];

  sourceRoot.traverse((obj: any) => {
    if (!obj.isMesh || !obj.geometry || !obj.material) return;
    const inst = new THREE.InstancedMesh(obj.geometry, obj.material, capacity);
    inst.castShadow = false;
    inst.receiveShadow = false;
    inst.frustumCulled = false;
    group.add(inst);
    parts.push({
      instancedMesh: inst,
      localMatrix: obj.matrixWorld.clone(),
    });
  });

  const dummy = new THREE.Group();
  const composed = new THREE.Matrix4();
  const zeroMat = new THREE.Matrix4();
  zeroMat.makeScale(0, 0, 0);

  for (let i = 0; i < capacity; i++) {
    for (const part of parts) {
      part.instancedMesh.setMatrixAt(i, zeroMat);
    }
  }
  for (const part of parts) {
    part.instancedMesh.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    parts,
    setInstanceTransform(index, x, y, z, rx, ry, rz, scale) {
      dummy.position.set(x, y, z);
      dummy.rotation.set(rx, ry, rz);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      for (const part of parts) {
        composed.multiplyMatrices(dummy.matrix, part.localMatrix);
        part.instancedMesh.setMatrixAt(index, composed);
      }
    },
    hideInstance(index) {
      for (const part of parts) {
        part.instancedMesh.setMatrixAt(index, zeroMat);
      }
    },
    commit() {
      for (const part of parts) {
        part.instancedMesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
