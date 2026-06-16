import { SceneController } from './scene.js';
import { FlyCameraControls } from './cameraControls.js';
import { MapManager } from './mapManager.js';
import { EditorUI } from './editor/editorUI.js';
import { EditorCore } from './editor/editorCore.js';
import { buildCodexPackage, downloadPackage } from './editor/exportPackage.js';

const mapManager = new MapManager();
let editor = null;

async function refreshMaps() {
  const maps = await mapManager.list();
  ui.renderMaps(maps);
  return maps;
}

async function openSelectedMap(id) {
  if (!id) {
    ui.toast('Create or select a map first.');
    return;
  }
  try {
    const map = await mapManager.open(id);
    await editor.openMap(map);
    await refreshMaps();
  } catch (error) {
    ui.toast(error.message);
  }
}

async function createMap(data) {
  try {
    const map = await mapManager.create(data);
    await editor.openMap(map);
    await refreshMaps();
  } catch (error) {
    ui.toast(error.message);
  }
}

async function renameMap(id) {
  if (!id) {
    ui.toast('Select a map first.');
    return;
  }
  const maps = await mapManager.list();
  const meta = maps.find((map) => map.id === id);
  const name = prompt('Rename map:', meta?.name || id);
  if (!name) return;
  try {
    await mapManager.rename(id, name);
    await refreshMaps();
    ui.toast('Map renamed.');
  } catch (error) {
    ui.toast(error.message);
  }
}

async function duplicateMap(id) {
  if (!id) {
    ui.toast('Select a map first.');
    return;
  }
  try {
    const copy = await mapManager.duplicate(id);
    await refreshMaps();
    ui.selectMapCard(copy.id);
    ui.toast('Map duplicated.');
  } catch (error) {
    ui.toast(error.message);
  }
}

async function deleteMap(id) {
  if (!id) {
    ui.toast('Select a map first.');
    return;
  }
  if (!confirm(`Delete local map "${id}"? This only affects this browser.`)) return;
  try {
    await mapManager.delete(id);
    await refreshMaps();
    ui.toast('Map deleted.');
  } catch (error) {
    ui.toast(error.message);
  }
}

async function exportMapById(id) {
  if (!id) {
    ui.toast('Select a map first.');
    return;
  }
  try {
    const map = await mapManager.open(id);
    const options = await ui.showExportDialog(map);
    if (!options) return;
    const result = await buildCodexPackage(map, options);
    downloadPackage(result);
    ui.toast(`Exported ${result.zipFileName}`);
  } catch (error) {
    ui.toast(error.message);
  }
}

async function saveCurrentMap() {
  await editor.saveMap();
  await refreshMaps();
}

const ui = new EditorUI({
  createMap,
  openSelectedMap,
  renameMap,
  duplicateMap,
  deleteMap,
  exportMapById,
  returnToMain: async () => {
    editor.returnToMain();
    await refreshMaps();
  },
  toggleMenu: (open) => editor.setMenuOpen(open),
  saveMap: saveCurrentMap,
  saveMapAs: async () => {
    await editor.saveMapAs();
    await refreshMaps();
  },
  exportCurrentMap: () => editor.exportCurrentMap(),
  importPackage: async (file) => {
    await editor.importPackage(file);
    await refreshMaps();
  },
  importTextures: (files) => editor.importTextures(files),
  importImages: (files) => editor.importImages(files),
  importModels: (files) => editor.importModels(files),
  selectTexture: (id) => editor.selectTexture(id),
  selectImage: (id) => editor.selectImage(id),
  selectModel: (id) => editor.selectModel(id),
  selectShape: (id) => editor.selectShape(id),
  selectSun: () => editor.selectSun(),
  updateSun: (settings) => editor.updateSun(settings),
  updateMapSettings: (settings) => editor.updateMapSettings(settings),
  applySelectedTexture: () => editor.applySelectedTexture(),
  duplicateObject: () => editor.duplicateObject(),
  deleteObject: () => editor.deleteObject(),
  toggleObjectCollision: () => editor.toggleObjectCollision(),
  toggleCollisionHelpers: () => editor.toggleCollisionHelpers(),
  editCollisionBox: () => editor.editCollisionBox(),
  returnObjectEditing: () => editor.returnObjectEditing(),
  resetCollisionBox: () => editor.resetCollisionBox(),
  changeBrightness: (value) => editor.changeBrightness(value)
});

const sceneController = new SceneController(ui.refs.viewport);
const cameraControls = new FlyCameraControls(sceneController.camera, sceneController.renderer.domElement);
editor = new EditorCore({ sceneController, cameraControls, ui, mapManager });

function animate() {
  const delta = Math.min(0.05, sceneController.clock.getDelta());
  editor.update(delta);
  requestAnimationFrame(animate);
}

refreshMaps().catch((error) => ui.toast(error.message));
animate();
