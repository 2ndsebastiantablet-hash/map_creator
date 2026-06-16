import * as THREE from 'three';

const TEXTURE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'];
const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
const TEXTURE_MIMES = ['image/png', 'image/jpeg', 'image/webp', ''];
const IMAGE_MIMES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', ''];

const lowerName = (file) => String(file?.name || '').toLowerCase();
const hasExtension = (file, extensions) => extensions.some((extension) => lowerName(file).endsWith(extension));

export function validateTextureFile(file) {
  if (!file) throw new Error('Choose a texture file first.');
  if (!hasExtension(file, TEXTURE_EXTENSIONS) || !TEXTURE_MIMES.includes(file.type || '')) {
    throw new Error(`${file.name} is not a supported texture. Use png, jpg, jpeg, or webp.`);
  }
}

export function validateImageFile(file) {
  if (!file) throw new Error('Choose an image or GIF file first.');
  if (!hasExtension(file, IMAGE_EXTENSIONS) || !IMAGE_MIMES.includes(file.type || '')) {
    throw new Error(`${file.name} is not a supported image. Use png, jpg, jpeg, webp, or gif.`);
  }
}

export function loadTexture(url) {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(url, resolve, undefined, reject);
  });
}

export function loadImageElement(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Image file loading failed.'));
    image.src = url;
  });
}

export async function createTextureAsset(file, id) {
  validateTextureFile(file);
  const url = URL.createObjectURL(file);
  const warnings = [];
  if (file.size > 5 * 1024 * 1024) warnings.push('Texture is over 5 MB.');
  const texture = await loadTexture(url);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  const image = await loadImageElement(url).catch(() => null);
  if (image && (image.naturalWidth > 2048 || image.naturalHeight > 2048)) warnings.push('Texture resolution is over 2048px on one side.');
  return {
    id,
    kind: 'texture',
    name: file.name,
    mimeType: file.type,
    fileSizeBytes: file.size,
    width: image?.naturalWidth || null,
    height: image?.naturalHeight || null,
    createdAt: Date.now(),
    warnings,
    blob: file,
    runtimeUrl: url,
    texture,
    imageElement: image
  };
}

export async function createImageAsset(file, id) {
  validateImageFile(file);
  const url = URL.createObjectURL(file);
  const isGif = lowerName(file).endsWith('.gif') || file.type === 'image/gif';
  const warnings = [];
  if (file.size > 8 * 1024 * 1024) warnings.push('Image/GIF is over 8 MB.');
  if (isGif) warnings.push('GIF animation is shown as a static texture fallback.');
  const texture = await loadTexture(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  const image = await loadImageElement(url).catch(() => null);
  return {
    id,
    kind: isGif ? 'gif' : 'image',
    name: file.name,
    mimeType: file.type,
    fileSizeBytes: file.size,
    isGif,
    width: image?.naturalWidth || null,
    height: image?.naturalHeight || null,
    createdAt: Date.now(),
    warnings,
    blob: file,
    runtimeUrl: url,
    texture,
    imageElement: image
  };
}

export async function hydrateTextureAsset(asset) {
  if (!asset?.blob) return { ...asset, missingBlob: true };
  const url = URL.createObjectURL(asset.blob);
  const texture = await loadTexture(url);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return { ...asset, runtimeUrl: url, texture };
}

export async function hydrateImageAsset(asset) {
  if (!asset?.blob) return { ...asset, missingBlob: true };
  const url = URL.createObjectURL(asset.blob);
  const texture = await loadTexture(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { ...asset, runtimeUrl: url, texture };
}
