import { unzipSync } from 'fflate';
import { createDefaultMap } from '../mapManager.js';

const decoder = new TextDecoder();

function extMime(path) {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.glb')) return 'model/gltf-binary';
  return 'application/octet-stream';
}

function fileName(path) {
  return path.split('/').pop() || path;
}

function assetFromEntry(asset, entries, fallbackFolder) {
  const packagePath = asset.packagePath || `${fallbackFolder}/${asset.name}`;
  const bytes = entries[packagePath];
  return {
    ...asset,
    name: asset.name || fileName(packagePath),
    blob: bytes ? new Blob([bytes], { type: asset.mimeType || extMime(packagePath) }) : undefined,
    missingPackageFile: !bytes
  };
}

export async function importPackageFile(file) {
  if (!file) throw new Error('Choose a package ZIP first.');
  const entries = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const manifestBytes = entries['manifest.json'];
  if (!manifestBytes) throw new Error('Package is missing manifest.json.');
  const manifest = JSON.parse(decoder.decode(manifestBytes).replace(/^\uFEFF/, ''));
  const map = createDefaultMap({
    id: manifest.mapId || `imported_${Date.now().toString(36)}`,
    name: manifest.displayName || manifest.mapDisplayName || manifest.mapId || 'Imported Map',
    size: 'custom',
    width: manifest.mapSettings?.width || 48,
    depth: manifest.mapSettings?.depth || 48,
    environment: manifest.mapSettings?.environment || 'grid'
  });
  map.settings = { ...map.settings, ...(manifest.mapSettings || {}) };
  const textures = manifest.assets?.textures || manifest.textures || [];
  const images = manifest.assets?.images || manifest.images || [];
  const gifs = manifest.assets?.gifs || manifest.gifs || [];
  const models = manifest.assets?.models || manifest.models || [];
  map.assets = {
    textures: textures.map((asset) => assetFromEntry(asset, entries, 'textures')),
    images: [
      ...images.map((asset) => assetFromEntry({ ...asset, isGif: false }, entries, 'images')),
      ...gifs.map((asset) => assetFromEntry({ ...asset, isGif: true }, entries, 'gifs'))
    ],
    models: models.map((asset) => assetFromEntry(asset, entries, 'models'))
  };
  map.objects = (manifest.objects || [
    ...(manifest.shapes || []),
    ...(manifest.imagePlanes || []),
    ...(manifest.modelPlacements || []),
    ...(manifest.sunLights || [])
  ]).map((object) => ({ ...object }));
  if (!map.objects.some((object) => object.type === 'sunLight') && manifest.sun) map.objects.push(manifest.sun);
  if (!map.objects.some((object) => object.type === 'sunLight')) map.objects.push(createDefaultMap({ id: 'temporary' }).objects[0]);
  map.notes = manifest.notes || `Imported from ${file.name}`;
  return map;
}
