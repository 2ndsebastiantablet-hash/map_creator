import { strToU8, zipSync } from 'fflate';
import { stripAssetRuntime, stripObjectRuntime } from './assetLibrary.js';

const sanitizeFileName = (name) => String(name || 'asset').replace(/[^a-z0-9._-]/gi, '_');

function zipName(mapId) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `map_creator_package_${mapId}_${timestamp}.zip`;
}

function packagePrompt({ zipFileName, targetGameName }) {
  return `Import this Map Maker package into the target game repo and create/update the map.

Package file:
${zipFileName}

Target game/repo note:
${targetGameName || 'Future game repo'}

Codex tasks:
1. Unzip the package and inspect manifest.json.
2. Copy textures, images, GIFs, and GLB models into the target repo using paths that fit that game.
3. Create or update the target map using the manifest objects, transforms, material edits, sun/main light, and collision boxes.
4. Preserve object ids where practical so future update packages can patch the same map.
5. Do not add gameplay systems unless the target game explicitly needs them.
6. Test the imported map locally, then commit and report the exact commit hash.`;
}

function serializableManifest(map, options = {}) {
  const objects = (map.objects || []).map(stripObjectRuntime);
  const textures = (map.assets?.textures || []).map(stripAssetRuntime);
  const images = (map.assets?.images || []).filter((asset) => !asset.isGif).map(stripAssetRuntime);
  const gifs = (map.assets?.images || []).filter((asset) => asset.isGif).map(stripAssetRuntime);
  const models = (map.assets?.models || []).map(stripAssetRuntime);
  const sunLights = objects.filter((object) => object.type === 'sunLight');
  const shapePlacements = objects.filter((object) => object.type === 'shape');
  const imagePlanes = objects.filter((object) => object.type === 'image' || object.type === 'gif');
  const modelPlacements = objects.filter((object) => object.type === 'model');
  return {
    packageType: options.packageType || 'newMap',
    creator: 'Map Creator',
    schemaVersion: 1,
    mapId: options.mapId || map.id,
    displayName: options.displayName || map.name,
    targetGameName: options.targetGameName || '',
    exportedAt: new Date().toISOString(),
    mapSettings: map.settings || {},
    sun: sunLights[0] || null,
    sunLights,
    objects,
    shapes: shapePlacements,
    imagePlanes,
    modelPlacements,
    textures,
    images,
    gifs,
    models,
    materialEdits: objects
      .filter((object) => object.textureId || object.brightness !== undefined)
      .map((object) => ({
        objectId: object.id,
        textureId: object.textureId || '',
        textureRepeat: object.textureRepeat || { x: 1, y: 1 },
        brightness: object.brightness ?? 1
      })),
    collision: objects
      .filter((object) => object.collision)
      .map((object) => ({ objectId: object.id, collision: object.collision })),
    animations: modelPlacements
      .filter((object) => object.animation)
      .map((object) => ({ objectId: object.id, animation: object.animation })),
    notes: map.notes || '',
    instructions: 'Engine-neutral Map Creator package. Import assets, instantiate objects, then apply transforms, materials, light settings, and simple box collision.'
  };
}

async function addAssetFiles(files, manifestAssets, liveAssets, folder) {
  for (const manifestAsset of manifestAssets) {
    const liveAsset = liveAssets.find((asset) => asset.id === manifestAsset.id);
    if (!liveAsset?.blob) {
      manifestAsset.missingPackageFile = true;
      continue;
    }
    const fileName = sanitizeFileName(liveAsset.name || manifestAsset.name);
    manifestAsset.packagePath = `${folder}/${fileName}`;
    files[manifestAsset.packagePath] = new Uint8Array(await liveAsset.blob.arrayBuffer());
  }
  if (!manifestAssets.length) files[`${folder}/.keep`] = strToU8('');
}

export async function buildCodexPackage(map, options = {}) {
  if (!map?.id) throw new Error('No map is loaded.');
  const zipFileName = zipName(options.mapId || map.id);
  const manifest = serializableManifest(map, options);
  const files = {
    'codex_import_prompt.txt': strToU8(packagePrompt({ zipFileName, targetGameName: options.targetGameName }))
  };
  await addAssetFiles(files, manifest.textures, map.assets?.textures || [], 'textures');
  await addAssetFiles(files, manifest.images, map.assets?.images || [], 'images');
  await addAssetFiles(files, manifest.gifs, map.assets?.images || [], 'gifs');
  await addAssetFiles(files, manifest.models, map.assets?.models || [], 'models');
  manifest.assets = {
    textures: manifest.textures,
    images: manifest.images,
    gifs: manifest.gifs,
    models: manifest.models
  };
  files['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));
  const bytes = zipSync(files, { level: 6 });
  return { zipFileName, bytes, manifest };
}

export function downloadPackage({ zipFileName, bytes }) {
  const blob = new Blob([bytes], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = zipFileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
