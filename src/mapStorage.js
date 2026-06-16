const DB_NAME = 'mapCreatorDB';
const DB_VERSION = 1;
const MAP_STORE = 'maps';

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(MAP_STORE)) {
        const store = db.createObjectStore(MAP_STORE, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt');
        store.createIndex('name', 'name');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(mode, callback) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(MAP_STORE, mode);
    const store = transaction.objectStore(MAP_STORE);
    let result;
    transaction.oncomplete = () => {
      db.close();
      resolve(result);
    };
    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
    try {
      result = callback(store);
    } catch (error) {
      transaction.abort();
      reject(error);
    }
  });
}

export async function listMaps() {
  const maps = await withStore('readonly', (store) => requestToPromise(store.getAll()));
  return maps
    .map((map) => ({
      id: map.id,
      name: map.name,
      createdAt: map.createdAt,
      updatedAt: map.updatedAt,
      objectCount: map.objects?.length || 0,
      environment: map.settings?.environment || 'grid'
    }))
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function getMap(id) {
  if (!id) return null;
  return withStore('readonly', (store) => requestToPromise(store.get(id)));
}

export async function saveMap(map) {
  const now = Date.now();
  const next = {
    ...map,
    createdAt: map.createdAt || now,
    updatedAt: now
  };
  await withStore('readwrite', (store) => store.put(next));
  return next;
}

export async function deleteMap(id) {
  if (!id) return;
  await withStore('readwrite', (store) => store.delete(id));
}

export async function hasMap(id) {
  return Boolean(await getMap(id));
}

export async function importMap(map) {
  if (!map?.id) throw new Error('Imported map is missing an id.');
  return saveMap(map);
}
