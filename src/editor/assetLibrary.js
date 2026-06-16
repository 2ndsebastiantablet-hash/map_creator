import { hydrateImageAsset, hydrateTextureAsset } from '../loaders/textureLoader.js';
import { hydrateModelAsset } from '../loaders/glbLoader.js';

export function stripAssetRuntime(asset) {
  if (!asset) return asset;
  const {
    runtimeUrl,
    texture,
    imageElement,
    gltf,
    ...rest
  } = asset;
  return rest;
}

export function stripObjectRuntime(object) {
  if (!object) return object;
  const {
    object3D,
    helper,
    animationMixer,
    animationAction,
    ...rest
  } = object;
  return rest;
}

export function stripMapRuntime(map) {
  return {
    ...map,
    assets: {
      textures: (map.assets?.textures || []).map(stripAssetRuntime),
      images: (map.assets?.images || []).map(stripAssetRuntime),
      models: (map.assets?.models || []).map(stripAssetRuntime)
    },
    objects: (map.objects || []).map(stripObjectRuntime)
  };
}

export function revokeAssetRuntime(map) {
  const assets = [
    ...(map?.assets?.textures || []),
    ...(map?.assets?.images || []),
    ...(map?.assets?.models || [])
  ];
  assets.forEach((asset) => {
    if (asset.runtimeUrl) URL.revokeObjectURL(asset.runtimeUrl);
  });
}

export async function hydrateMapAssets(map) {
  const textures = [];
  const images = [];
  const models = [];
  for (const asset of map.assets?.textures || []) textures.push(await hydrateTextureAsset(asset).catch(() => ({ ...asset, missingBlob: true })));
  for (const asset of map.assets?.images || []) images.push(await hydrateImageAsset(asset).catch(() => ({ ...asset, missingBlob: true })));
  for (const asset of map.assets?.models || []) models.push(await hydrateModelAsset(asset).catch(() => ({ ...asset, missingBlob: true })));
  return {
    ...map,
    assets: { textures, images, models }
  };
}

export function findAsset(map, kind, id) {
  const collection = kind === 'texture'
    ? map.assets?.textures
    : kind === 'model'
      ? map.assets?.models
      : map.assets?.images;
  return (collection || []).find((asset) => asset.id === id) || null;
}
