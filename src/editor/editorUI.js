import { SHAPE_CATEGORIES, SHAPE_LIBRARY } from './shapeLibrary.js';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[char]);

const formatDate = (timestamp) => timestamp ? new Date(timestamp).toLocaleString() : 'never';
const assetLabel = (asset) => asset.missingBlob || asset.missingPackageFile ? 'missing file' : (asset.warnings?.[0] || asset.kind || 'asset');

export class EditorUI {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.selectedMapId = '';
    this.selectedTextureId = '';
    this.selectedImageId = '';
    this.selectedModelId = '';
    this.selectedShapeId = '';
    this.refs = this.collectRefs();
    this.bind();
    this.populateShapeCategories();
  }

  collectRefs() {
    const q = (id) => document.getElementById(id);
    return {
      mainMenu: q('main-menu'),
      editorScreen: q('editor-screen'),
      viewport: q('viewport'),
      mapList: q('map-list'),
      mapCount: q('saved-map-count'),
      editorMenu: q('editor-menu'),
      toast: q('toast'),
      hudMode: q('hud-mode'),
      hudCollision: q('hud-collision'),
      hudSelection: q('hud-selection'),
      hudMap: q('hud-map'),
      newMapDialog: q('new-map-dialog'),
      newMapForm: q('new-map-form'),
      exportDialog: q('export-dialog'),
      exportForm: q('export-form'),
      controlsDialog: q('controls-dialog'),
      mainImportFile: q('main-import-package-file'),
      editorImportFile: q('editor-import-package-file'),
      textureFile: q('texture-file-input'),
      imageFile: q('image-file-input'),
      modelFile: q('model-file-input'),
      textureList: q('texture-list'),
      imageList: q('image-list'),
      modelList: q('model-list'),
      shapeSearch: q('shape-search-input'),
      shapeCategory: q('shape-category-input'),
      shapeList: q('shape-list'),
      selectedDetails: q('selected-details'),
      diagnostics: q('diagnostics'),
      mapName: q('map-name-input'),
      mapId: q('map-id-input'),
      mapWidth: q('map-width-input'),
      mapDepth: q('map-depth-input'),
      mapEnvironment: q('map-environment-input'),
      floorColor: q('floor-color-input'),
      sunColor: q('sun-color-input'),
      sunIntensity: q('sun-intensity-input'),
      ambientBoost: q('ambient-boost-input'),
      sunEnabled: q('sun-enabled-input'),
      objectBrightness: q('object-brightness-input'),
      moveStep: q('move-step-input'),
      scaleStep: q('scale-step-input'),
      rotateStep: q('rotate-step-input')
    };
  }

  bind() {
    const on = (id, type, handler) => document.getElementById(id).addEventListener(type, handler);
    on('new-map-button', 'click', () => this.showNewMapDialog());
    on('load-map-button', 'click', () => this.callbacks.openSelectedMap?.(this.selectedMapId));
    on('start-editing-button', 'click', () => this.callbacks.openSelectedMap?.(this.selectedMapId));
    on('delete-selected-button', 'click', () => this.callbacks.deleteMap?.(this.selectedMapId));
    on('export-selected-button', 'click', () => this.callbacks.exportMapById?.(this.selectedMapId));
    on('controls-button', 'click', () => this.refs.controlsDialog.showModal());
    on('import-package-button', 'click', () => this.refs.mainImportFile.click());
    on('close-editor-menu-button', 'click', () => this.callbacks.toggleMenu?.(false));
    on('save-map-button', 'click', () => this.callbacks.saveMap?.());
    on('save-as-button', 'click', () => this.callbacks.saveMapAs?.());
    on('return-main-button', 'click', () => this.callbacks.returnToMain?.());
    on('export-package-button', 'click', () => this.callbacks.exportCurrentMap?.());
    on('select-sun-button', 'click', () => this.callbacks.selectSun?.());
    on('apply-texture-button', 'click', () => this.callbacks.applySelectedTexture?.());
    on('duplicate-object-button', 'click', () => this.callbacks.duplicateObject?.());
    on('delete-object-button', 'click', () => this.callbacks.deleteObject?.());
    on('toggle-object-collision-button', 'click', () => this.callbacks.toggleObjectCollision?.());
    on('show-collision-button', 'click', () => this.callbacks.toggleCollisionHelpers?.());
    on('edit-collision-button', 'click', () => this.callbacks.editCollisionBox?.());
    on('object-edit-button', 'click', () => this.callbacks.returnObjectEditing?.());
    on('reset-collision-button', 'click', () => this.callbacks.resetCollisionBox?.());

    this.refs.newMapForm.addEventListener('submit', (event) => {
      if (event.submitter?.value === 'cancel') return;
      event.preventDefault();
      const data = this.readNewMapForm();
      this.refs.newMapDialog.close();
      this.callbacks.createMap?.(data);
    });

    this.refs.exportForm.addEventListener('submit', (event) => {
      if (event.submitter?.value === 'cancel') return;
      event.preventDefault();
      const options = {
        packageType: document.getElementById('export-package-type').value,
        targetGameName: document.getElementById('export-target-game').value.trim(),
        mapId: document.getElementById('export-map-id').value.trim(),
        displayName: document.getElementById('export-display-name').value.trim()
      };
      const resolve = this.pendingExportResolve;
      this.pendingExportResolve = null;
      this.refs.exportDialog.close();
      resolve?.(options);
    });

    this.refs.mapList.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const card = target?.closest('[data-map-id]');
      if (!card) return;
      const id = card.dataset.mapId;
      const action = target.closest('[data-action]')?.dataset.action || 'select';
      this.selectMapCard(id);
      if (action === 'open') this.callbacks.openSelectedMap?.(id);
      if (action === 'rename') this.callbacks.renameMap?.(id);
      if (action === 'duplicate') this.callbacks.duplicateMap?.(id);
      if (action === 'delete') this.callbacks.deleteMap?.(id);
      if (action === 'export') this.callbacks.exportMapById?.(id);
    });
    this.refs.editorMenu.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('#return-main-button')) this.callbacks.returnToMain?.();
    });

    const importHandler = async (input) => {
      await this.callbacks.importPackage?.(input.files?.[0]);
      input.value = '';
    };
    this.refs.mainImportFile.addEventListener('change', () => importHandler(this.refs.mainImportFile));
    this.refs.editorImportFile.addEventListener('change', () => importHandler(this.refs.editorImportFile));
    this.refs.textureFile.addEventListener('change', async () => {
      await this.callbacks.importTextures?.([...this.refs.textureFile.files]);
      this.refs.textureFile.value = '';
    });
    this.refs.imageFile.addEventListener('change', async () => {
      await this.callbacks.importImages?.([...this.refs.imageFile.files]);
      this.refs.imageFile.value = '';
    });
    this.refs.modelFile.addEventListener('change', async () => {
      await this.callbacks.importModels?.([...this.refs.modelFile.files]);
      this.refs.modelFile.value = '';
    });

    this.refs.textureList.addEventListener('click', (event) => {
      const id = event.target.closest('[data-texture-id]')?.dataset.textureId;
      if (id) this.callbacks.selectTexture?.(id);
    });
    this.refs.imageList.addEventListener('click', (event) => {
      const id = event.target.closest('[data-image-id]')?.dataset.imageId;
      if (id) this.callbacks.selectImage?.(id);
    });
    this.refs.modelList.addEventListener('click', (event) => {
      const id = event.target.closest('[data-model-id]')?.dataset.modelId;
      if (id) this.callbacks.selectModel?.(id);
    });
    this.refs.shapeList.addEventListener('click', (event) => {
      const id = event.target.closest('[data-shape-id]')?.dataset.shapeId;
      if (id) this.callbacks.selectShape?.(id);
    });

    ['dragstart'].forEach((eventName) => {
      [this.refs.textureList, this.refs.imageList, this.refs.modelList, this.refs.shapeList].forEach((list) => {
        list.addEventListener(eventName, (event) => this.handleDragStart(event));
      });
    });

    this.refs.shapeSearch.addEventListener('input', () => this.renderShapes());
    this.refs.shapeCategory.addEventListener('change', () => this.renderShapes());

    ['map-name-input', 'map-width-input', 'map-depth-input', 'map-environment-input', 'floor-color-input'].forEach((id) => {
      on(id, 'change', () => this.callbacks.updateMapSettings?.(this.readMapSettings()));
    });
    ['sun-color-input', 'sun-intensity-input', 'ambient-boost-input', 'sun-enabled-input'].forEach((id) => {
      on(id, 'change', () => this.callbacks.updateSun?.(this.readSunSettings()));
    });
    this.refs.objectBrightness.addEventListener('input', () => this.callbacks.changeBrightness?.(Number(this.refs.objectBrightness.value)));
  }

  handleDragStart(event) {
    const target = event.target instanceof Element ? event.target : null;
    const payload = target?.closest('[data-texture-id]')
      ? { kind: 'texture', id: target.closest('[data-texture-id]').dataset.textureId }
      : target?.closest('[data-image-id]')
        ? { kind: 'image', id: target.closest('[data-image-id]').dataset.imageId }
        : target?.closest('[data-model-id]')
          ? { kind: 'model', id: target.closest('[data-model-id]').dataset.modelId }
          : target?.closest('[data-shape-id]')
            ? { kind: 'shape', id: target.closest('[data-shape-id]').dataset.shapeId }
            : null;
    if (!payload) return;
    event.dataTransfer?.setData('application/x-map-creator', JSON.stringify(payload));
    event.dataTransfer?.setData('text/plain', `${payload.kind}:${payload.id}`);
  }

  readNewMapForm() {
    return {
      name: document.getElementById('new-map-name').value.trim(),
      id: document.getElementById('new-map-id').value.trim(),
      size: document.getElementById('new-map-size').value,
      width: Number(document.getElementById('new-map-width').value || 48),
      depth: Number(document.getElementById('new-map-depth').value || 48),
      environment: document.getElementById('new-map-environment').value
    };
  }

  readMapSettings() {
    return {
      name: this.refs.mapName.value.trim(),
      id: this.refs.mapId.value.trim(),
      width: Number(this.refs.mapWidth.value || 48),
      depth: Number(this.refs.mapDepth.value || 48),
      environment: this.refs.mapEnvironment.value,
      floorColor: this.refs.floorColor.value
    };
  }

  readSunSettings() {
    return {
      color: this.refs.sunColor.value,
      intensity: Number(this.refs.sunIntensity.value || 1.4),
      ambientBoost: Number(this.refs.ambientBoost.value || 0.35),
      enabled: this.refs.sunEnabled.checked
    };
  }

  controlSteps() {
    return {
      move: Number(this.refs.moveStep.value || 0.5),
      scale: Number(this.refs.scaleStep.value || 0.1),
      rotate: Number(this.refs.rotateStep.value || 15) * Math.PI / 180
    };
  }

  showNewMapDialog() {
    this.refs.newMapDialog.showModal();
    document.getElementById('new-map-name').select();
  }

  async showExportDialog(map) {
    document.getElementById('export-map-id').value = map?.id || '';
    document.getElementById('export-display-name').value = map?.name || '';
    this.refs.exportDialog.showModal();
    return new Promise((resolve) => {
      this.pendingExportResolve = resolve;
      this.refs.exportDialog.addEventListener('close', () => {
        if (this.pendingExportResolve) {
          this.pendingExportResolve(null);
          this.pendingExportResolve = null;
        }
      }, { once: true });
    });
  }

  setMode({ inEditor }) {
    this.refs.mainMenu.classList.toggle('hidden', inEditor);
    this.refs.editorScreen.classList.toggle('hidden', !inEditor);
  }

  setMenuOpen(open) {
    this.refs.editorMenu.classList.toggle('hidden', !open);
  }

  selectMapCard(id) {
    this.selectedMapId = id;
    this.refs.mapList.querySelectorAll('.map-card').forEach((card) => {
      card.classList.toggle('selected', card.dataset.mapId === id);
    });
  }

  renderMaps(maps) {
    this.refs.mapCount.textContent = `${maps.length} map${maps.length === 1 ? '' : 's'}`;
    if (!maps.length) {
      this.refs.mapList.innerHTML = '<div class="map-card"><h3>No saved maps yet</h3><div class="map-meta">Create a new map to begin.</div></div>';
      this.selectedMapId = '';
      return;
    }
    if (!this.selectedMapId || !maps.some((map) => map.id === this.selectedMapId)) this.selectedMapId = maps[0].id;
    this.refs.mapList.innerHTML = maps.map((map) => `
      <article class="map-card ${map.id === this.selectedMapId ? 'selected' : ''}" data-map-id="${escapeHtml(map.id)}">
        <h3>${escapeHtml(map.name)}</h3>
        <div class="map-meta">
          <span>ID: ${escapeHtml(map.id)}</span>
          <span>Created: ${escapeHtml(formatDate(map.createdAt))}</span>
          <span>Last edited: ${escapeHtml(formatDate(map.updatedAt))}</span>
          <span>Objects: ${map.objectCount ?? 0}</span>
        </div>
        <div class="card-actions">
          <button data-action="open" class="primary">Open/Edit</button>
          <button data-action="rename">Rename</button>
          <button data-action="duplicate">Duplicate</button>
          <button data-action="delete" class="danger">Delete</button>
          <button data-action="export">Export</button>
        </div>
      </article>
    `).join('');
  }

  populateShapeCategories() {
    this.refs.shapeCategory.innerHTML = ['All', ...SHAPE_CATEGORIES]
      .map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`)
      .join('');
    this.renderShapes();
  }

  renderShapes() {
    const query = this.refs.shapeSearch.value.trim().toLowerCase();
    const category = this.refs.shapeCategory.value;
    const shapes = SHAPE_LIBRARY.filter((shape) => {
      const categoryMatch = category === 'All' || shape.category === category;
      const queryMatch = !query || `${shape.name} ${shape.id} ${shape.category}`.toLowerCase().includes(query);
      return categoryMatch && queryMatch;
    });
    this.refs.shapeList.innerHTML = shapes.map((shape) => `
      <button class="shape-item ${shape.id === this.selectedShapeId ? 'selected' : ''}" draggable="true" data-shape-id="${escapeHtml(shape.id)}">
        <span class="shape-name">${escapeHtml(shape.name)}</span>
        <span class="shape-kind">${escapeHtml(shape.category)} / ${shape.defaultCollision ? 'collision ON' : 'collision OFF'}</span>
      </button>
    `).join('');
  }

  renderAssets(map) {
    const textures = map?.assets?.textures || [];
    const images = map?.assets?.images || [];
    const models = map?.assets?.models || [];
    this.refs.textureList.innerHTML = textures.length ? textures.map((asset) => `
      <button class="asset-item ${asset.id === this.selectedTextureId ? 'selected' : ''}" draggable="true" data-texture-id="${escapeHtml(asset.id)}">
        <img class="thumb" alt="" src="${escapeHtml(asset.runtimeUrl || '')}">
        <span><span class="asset-name">${escapeHtml(asset.name)}</span><br><span class="asset-kind">${escapeHtml(assetLabel(asset))}</span></span>
      </button>
    `).join('') : '<div class="asset-kind">No textures.</div>';
    this.refs.imageList.innerHTML = images.length ? images.map((asset) => `
      <button class="asset-item ${asset.id === this.selectedImageId ? 'selected' : ''}" draggable="true" data-image-id="${escapeHtml(asset.id)}">
        <img class="thumb" alt="" src="${escapeHtml(asset.runtimeUrl || '')}">
        <span><span class="asset-name">${escapeHtml(asset.name)}</span><br><span class="asset-kind">${escapeHtml(assetLabel(asset))}</span></span>
      </button>
    `).join('') : '<div class="asset-kind">No images.</div>';
    this.refs.modelList.innerHTML = models.length ? models.map((asset) => `
      <button class="asset-item ${asset.id === this.selectedModelId ? 'selected' : ''}" draggable="true" data-model-id="${escapeHtml(asset.id)}">
        <span class="thumb asset-kind">GLB</span>
        <span><span class="asset-name">${escapeHtml(asset.name)}</span><br><span class="asset-kind">${asset.animations?.length ? `${asset.animations.length} animation(s)` : escapeHtml(assetLabel(asset))}</span></span>
      </button>
    `).join('') : '<div class="asset-kind">No models.</div>';
  }

  setCurrentMap(map) {
    this.refs.mapName.value = map?.name || '';
    this.refs.mapId.value = map?.id || '';
    this.refs.mapWidth.value = map?.settings?.width || 48;
    this.refs.mapDepth.value = map?.settings?.depth || 48;
    this.refs.mapEnvironment.value = map?.settings?.environment || 'grid';
    this.refs.floorColor.value = map?.settings?.floorColor || '#2d3632';
    const sun = map?.objects?.find((object) => object.type === 'sunLight');
    if (sun) {
      this.refs.sunColor.value = sun.color || '#fff4cc';
      this.refs.sunIntensity.value = sun.intensity ?? 1.4;
      this.refs.ambientBoost.value = sun.ambientBoost ?? map.settings?.ambientBoost ?? 0.35;
      this.refs.sunEnabled.checked = sun.enabled !== false;
    }
    this.renderAssets(map);
    this.renderShapes();
  }

  setSelectedAssets({ textureId = '', imageId = '', modelId = '', shapeId = '' }) {
    this.selectedTextureId = textureId;
    this.selectedImageId = imageId;
    this.selectedModelId = modelId;
    this.selectedShapeId = shapeId;
    this.renderShapes();
  }

  setSelectedObject(object, editingCollision = false) {
    if (!object) {
      this.refs.selectedDetails.textContent = 'None';
      this.refs.objectBrightness.value = 1;
      return;
    }
    this.refs.selectedDetails.textContent = [
      `${object.name || object.shapeName || object.id}`,
      `ID: ${object.id}`,
      `Type: ${object.type}`,
      `Collision: ${object.collision?.enabled ? 'ON' : 'OFF'}`,
      `Editing: ${editingCollision ? 'Collision Box' : 'Visual Object'}`
    ].join('\n');
    this.refs.objectBrightness.value = object.brightness ?? 1;
  }

  setHud({ mapName, collisionEnabled, selectedName, menuOpen }) {
    this.refs.hudMode.textContent = menuOpen ? 'Menu Open' : 'Editing Mode';
    this.refs.hudCollision.textContent = `Collision ${collisionEnabled ? 'ON' : 'OFF'}`;
    this.refs.hudSelection.textContent = `Selected: ${selectedName || 'none'}`;
    this.refs.hudMap.textContent = `Map: ${mapName || 'none'}`;
  }

  setDiagnostics(lines) {
    this.refs.diagnostics.textContent = Array.isArray(lines) ? lines.join('\n') : String(lines || 'Ready');
  }

  toast(message) {
    if (!message) return;
    this.refs.toast.textContent = message;
    this.refs.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.refs.toast.classList.add('hidden'), 4500);
  }
}
