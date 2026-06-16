import { deleteMap, getMap, hasMap, listMaps, saveMap } from './mapStorage.js';
import { hydrateMapAssets, revokeAssetRuntime, stripMapRuntime } from './editor/assetLibrary.js';

const SIZE_PRESETS = {
  small: { width: 32, depth: 32 },
  medium: { width: 48, depth: 48 },
  large: { width: 72, depth: 72 }
};

const slugify = (value) => String(value || 'untitled_map')
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9_-]+/g, '_')
  .replace(/^_+|_+$/g, '')
  .slice(0, 64) || `map_${Date.now().toString(36)}`;

export function createDefaultMap({
  name = 'Untitled Map',
  id = '',
  size = 'medium',
  width = 48,
  depth = 48,
  environment = 'grid'
} = {}) {
  const preset = SIZE_PRESETS[size] || { width: Number(width) || 48, depth: Number(depth) || 48 };
  const now = Date.now();
  const safeId = slugify(id || name);
  return {
    schemaVersion: 1,
    id: safeId,
    name: name.trim() || safeId,
    createdAt: now,
    updatedAt: now,
    settings: {
      size,
      width: preset.width,
      depth: preset.depth,
      environment,
      floorColor: environment === 'outdoor' ? '#243d29' : '#2d3632',
      backgroundColor: '#111518',
      ambientBoost: 0.35,
      showGrid: environment !== 'blank',
      floorTextureId: '',
      floorTextureRepeat: { x: 1, y: 1 },
      floorBrightness: 1
    },
    assets: {
      textures: [],
      images: [],
      models: []
    },
    objects: [
      {
        id: `sun_${now.toString(36)}`,
        type: 'sunLight',
        name: 'Sun / Main Light',
        position: { x: 12, y: 16, z: 8 },
        rotation: { x: -0.55, y: 0.78, z: 0 },
        scale: { x: 1, y: 1, z: 1, uniform: 1 },
        color: '#fff4cc',
        intensity: 1.4,
        ambientBoost: 0.35,
        enabled: true,
        collision: { enabled: false, type: 'box', size: { x: 1, y: 1, z: 1 }, offset: { x: 0, y: 0, z: 0 } }
      }
    ],
    notes: ''
  };
}

export class MapManager {
  constructor() {
    this.currentMap = null;
  }

  async list() {
    return listMaps();
  }

  async create(options) {
    const map = createDefaultMap(options);
    if (await hasMap(map.id)) throw new Error(`A map with id "${map.id}" already exists.`);
    this.currentMap = await saveMap(map);
    return hydrateMapAssets(this.currentMap);
  }

  async open(id) {
    const map = await getMap(id);
    if (!map) throw new Error(`Map not found: ${id}`);
    if (this.currentMap) revokeAssetRuntime(this.currentMap);
    this.currentMap = await hydrateMapAssets(map);
    return this.currentMap;
  }

  async save(map) {
    const serializable = stripMapRuntime(map);
    const saved = await saveMap(serializable);
    this.currentMap = map;
    this.currentMap.createdAt = saved.createdAt;
    this.currentMap.updatedAt = saved.updatedAt;
    return this.currentMap;
  }

  async saveAs(map, { id, name }) {
    const clone = stripMapRuntime(map);
    const now = Date.now();
    clone.id = slugify(id || name || `${map.id}_copy`);
    if (await hasMap(clone.id)) throw new Error(`A map with id "${clone.id}" already exists.`);
    clone.name = name?.trim() || `${map.name} Copy`;
    clone.createdAt = now;
    clone.updatedAt = now;
    clone.objects = clone.objects.map((object) => ({ ...object, id: `${object.type || 'object'}_${Math.random().toString(36).slice(2, 8)}_${now.toString(36)}` }));
    const saved = await saveMap(clone);
    this.currentMap = await hydrateMapAssets(saved);
    return this.currentMap;
  }

  async rename(id, name) {
    const map = await getMap(id);
    if (!map) throw new Error(`Map not found: ${id}`);
    map.name = name.trim() || map.name;
    return saveMap(map);
  }

  async duplicate(id) {
    const map = await getMap(id);
    if (!map) throw new Error(`Map not found: ${id}`);
    const now = Date.now();
    const copy = {
      ...map,
      id: await this.uniqueId(`${map.id}_copy`),
      name: `${map.name} Copy`,
      createdAt: now,
      updatedAt: now,
      objects: (map.objects || []).map((object) => ({ ...object, id: `${object.type || 'object'}_${Math.random().toString(36).slice(2, 8)}_${now.toString(36)}` }))
    };
    return saveMap(copy);
  }

  async uniqueId(base) {
    let candidate = slugify(base);
    let index = 2;
    while (await hasMap(candidate)) {
      candidate = `${slugify(base)}_${index}`;
      index += 1;
    }
    return candidate;
  }

  async delete(id) {
    await deleteMap(id);
    if (this.currentMap?.id === id) this.currentMap = null;
  }
}
