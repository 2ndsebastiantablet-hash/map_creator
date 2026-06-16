import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const GLB_MIMES = ['model/gltf-binary', 'application/octet-stream', ''];

export function validateGlbFile(file) {
  if (!file) throw new Error('Choose a GLB file first.');
  if (!String(file.name || '').toLowerCase().endsWith('.glb') || !GLB_MIMES.includes(file.type || '')) {
    throw new Error(`${file.name} is not a supported model. Use .glb files.`);
  }
}

export function loadGlb(url) {
  return new Promise((resolve, reject) => loader.load(url, resolve, undefined, reject));
}

function analyzeModel(file, gltf) {
  const warnings = [];
  if (file.size > 25 * 1024 * 1024) warnings.push('Strong warning: model is over 25 MB.');
  else if (file.size > 10 * 1024 * 1024) warnings.push('Model is over 10 MB.');
  let meshes = 0;
  const materials = new Set();
  gltf.scene.traverse((child) => {
    if (!child.isMesh) return;
    meshes += 1;
    if (Array.isArray(child.material)) child.material.filter(Boolean).forEach((material) => materials.add(material));
    else if (child.material) materials.add(child.material);
  });
  if (meshes > 100) warnings.push('Model has many meshes.');
  if (materials.size > 20) warnings.push('Model has many materials.');
  if (gltf.animations?.length) warnings.push('Animations detected; the first animation autoplays on placed copies.');
  return warnings;
}

export async function createModelAsset(file, id) {
  validateGlbFile(file);
  const url = URL.createObjectURL(file);
  const gltf = await loadGlb(url);
  const animations = (gltf.animations || []).map((clip, index) => ({
    index,
    name: clip.name || `Animation ${index + 1}`
  }));
  return {
    id,
    kind: 'model',
    name: file.name,
    fileSizeBytes: file.size,
    mimeType: file.type,
    createdAt: Date.now(),
    animations,
    defaultAnimation: animations.length ? { selectedIndex: 0, autoplay: true, playbackSpeed: 1 } : null,
    warnings: analyzeModel(file, gltf),
    blob: file,
    runtimeUrl: url,
    gltf
  };
}

export async function hydrateModelAsset(asset) {
  if (!asset?.blob) return { ...asset, missingBlob: true };
  const url = URL.createObjectURL(asset.blob);
  const gltf = await loadGlb(url);
  return { ...asset, runtimeUrl: url, gltf };
}
