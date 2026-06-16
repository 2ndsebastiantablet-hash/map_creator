import * as THREE from 'three';
import { createImageAsset, createTextureAsset } from '../loaders/textureLoader.js';
import { createModelAsset } from '../loaders/glbLoader.js';
import { createShapeObject, getShapeDefinition } from './shapeLibrary.js';
import { Selection } from './selection.js';
import { applyTransform, MIN_SCALE, plainEuler, plainVector, updateObjectDataFromTransform } from './transforms.js';
import { collisionFromObject, collisionToBox, updateCollisionFromHelper } from './collision.js';
import { findAsset, stripObjectRuntime } from './assetLibrary.js';
import { buildCodexPackage, downloadPackage } from './exportPackage.js';
import { importPackageFile } from './importPackage.js';

const FLY_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight']);
const EDIT_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyZ', 'KeyX', 'KeyT', 'KeyG', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Delete', 'Backspace', 'Escape', 'KeyC']);

function nextId(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`;
}

function cloneMaterialValue(material) {
  return Array.isArray(material) ? material.map((item) => item.clone()) : material?.clone?.();
}

function materialArray(material) {
  return Array.isArray(material) ? material : material ? [material] : [];
}

function isTypingTarget(event) {
  const target = event.target;
  if (!(target instanceof Element)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}

function markEditable(object, id) {
  object.userData.editorObjectId = id;
  object.traverse?.((child) => {
    child.userData.editorObjectId = id;
  });
}

function cloneSceneObject(scene) {
  const clone = scene.clone(true);
  clone.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    child.material = cloneMaterialValue(child.material);
    child.castShadow = true;
    child.receiveShadow = true;
  });
  return clone;
}

function createSunObject(data) {
  const group = new THREE.Group();
  const color = new THREE.Color(data.color || '#fff4cc');
  const light = new THREE.DirectionalLight(color, data.enabled === false ? 0 : Number(data.intensity ?? 1.4));
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.camera.near = 1;
  light.shadow.camera.far = 120;
  light.shadow.camera.left = -60;
  light.shadow.camera.right = 60;
  light.shadow.camera.top = 60;
  light.shadow.camera.bottom = -60;
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 18, 12),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: data.enabled === false ? 0.35 : 1 })
  );
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.025, 8, 32),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 })
  );
  ring.rotation.x = Math.PI / 2;
  group.add(light, orb, ring);
  group.userData.sunLight = light;
  group.userData.sunOrb = orb;
  return group;
}

export class EditorCore {
  constructor({ sceneController, cameraControls, ui, mapManager }) {
    this.sceneController = sceneController;
    this.cameraControls = cameraControls;
    this.ui = ui;
    this.mapManager = mapManager;
    this.currentMap = null;
    this.keys = new Set();
    this.menuOpen = false;
    this.cameraCollisionEnabled = true;
    this.pendingPlacement = null;
    this.selectedTextureId = '';
    this.selectedObjectId = '';
    this.collisionHelpersVisible = false;
    this.collisionEditMode = false;
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.selection = new Selection(this.sceneController.scene);
    this.animationMixers = new Map();
    this.messages = ['Ready.'];
    this.isEditing = false;
    this.bindCanvas();
    this.bindKeyboard();
  }

  bindCanvas() {
    const canvas = this.sceneController.renderer.domElement;
    canvas.addEventListener('pointerdown', (event) => this.onPointerDown(event));
    canvas.addEventListener('dragover', (event) => {
      if (!this.currentMap || !this.isEditing || this.menuOpen) return;
      event.preventDefault();
    });
    canvas.addEventListener('drop', (event) => this.onDrop(event));
  }

  bindKeyboard() {
    window.addEventListener('keydown', (event) => this.onKey(event, true));
    window.addEventListener('keyup', (event) => this.onKey(event, false));
  }

  log(message) {
    if (!message) return;
    this.messages.push(message);
    this.messages = this.messages.slice(-12);
    this.ui.setDiagnostics(this.messages);
    this.ui.toast(message);
  }

  async openMap(map) {
    this.currentMap = map;
    this.isEditing = true;
    this.keys.clear();
    this.selectedObjectId = '';
    this.selection.clear();
    this.collisionEditMode = false;
    this.animationMixers.clear();
    this.sceneController.clearObjects();
    this.sceneController.applyEnvironment(map.settings);
    this.cameraControls.reset({ x: 0, y: 3.2, z: Math.max(8, (map.settings?.depth || 48) * 0.22) });
    this.ui.setMode({ inEditor: true });
    this.setMenuOpen(false);
    this.rebuildObjects();
    this.applyFloorMaterial();
    this.ui.setCurrentMap(this.currentMap);
    this.refreshUI();
    this.log(`Opened ${map.name}.`);
  }

  returnToMain() {
    this.setMenuOpen(false);
    this.keys.clear();
    this.cameraControls.setEnabled(false);
    this.ui.setMode({ inEditor: false });
    this.isEditing = false;
  }

  setMenuOpen(open = !this.menuOpen) {
    this.menuOpen = open;
    this.ui.setMenuOpen(open);
    this.cameraControls.setEnabled(!open);
    this.refreshUI();
  }

  rebuildObjects() {
    this.sceneController.clearObjects();
    this.animationMixers.clear();
    for (const objectData of this.currentMap.objects || []) {
      this.createRuntimeObject(objectData);
    }
    this.refreshCollisionHelpers();
  }

  createRuntimeObject(objectData) {
    const object = this.createObject3D(objectData);
    if (!object) {
      objectData.missingRuntimeObject = true;
      return null;
    }
    applyTransform(object, objectData);
    markEditable(object, objectData.id);
    this.sceneController.addObject(object);
    objectData.object3D = object;
    this.applyObjectMaterial(objectData);
    if (objectData.type === 'model') this.setupAnimation(objectData);
    if (objectData.type === 'sunLight') this.applySunSettings(objectData);
    this.updateObjectCollision(objectData);
    return object;
  }

  createObject3D(objectData) {
    if (objectData.type === 'shape') {
      return createShapeObject(objectData.shapeId);
    }
    if (objectData.type === 'image' || objectData.type === 'gif') {
      const asset = findAsset(this.currentMap, 'image', objectData.imageAssetId);
      if (!asset?.texture) return null;
      const texture = asset.texture.clone();
      texture.colorSpace = THREE.SRGBColorSpace;
      const aspect = asset.width && asset.height ? asset.width / asset.height : 1.4;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.max(0.6, aspect), 1),
        new THREE.MeshStandardMaterial({ map: texture, color: 0xffffff, roughness: 0.62, metalness: 0.02, transparent: true, side: THREE.DoubleSide })
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }
    if (objectData.type === 'model') {
      const asset = findAsset(this.currentMap, 'model', objectData.modelAssetId);
      return asset?.gltf?.scene ? cloneSceneObject(asset.gltf.scene) : null;
    }
    if (objectData.type === 'sunLight') return createSunObject(objectData);
    return null;
  }

  setupAnimation(objectData) {
    const asset = findAsset(this.currentMap, 'model', objectData.modelAssetId);
    if (!asset?.gltf?.animations?.length || !objectData.object3D) return;
    const animation = objectData.animation || { selectedIndex: 0, autoplay: true, playbackSpeed: 1, hasAnimations: true };
    const mixer = new THREE.AnimationMixer(objectData.object3D);
    const clip = asset.gltf.animations[animation.selectedIndex || 0] || asset.gltf.animations[0];
    const action = mixer.clipAction(clip);
    action.timeScale = animation.playbackSpeed || 1;
    if (animation.autoplay !== false) action.play();
    objectData.animation = {
      ...animation,
      hasAnimations: true,
      selectedName: clip.name || `Animation ${(animation.selectedIndex || 0) + 1}`,
      clips: asset.animations || []
    };
    this.animationMixers.set(objectData.id, mixer);
  }

  applySunSettings(objectData) {
    const light = objectData.object3D?.userData?.sunLight;
    const orb = objectData.object3D?.userData?.sunOrb;
    const color = new THREE.Color(objectData.color || '#fff4cc');
    if (light) {
      light.color.copy(color);
      light.intensity = objectData.enabled === false ? 0 : Number(objectData.intensity ?? 1.4);
    }
    if (orb?.material) {
      orb.material.color.copy(color);
      orb.material.opacity = objectData.enabled === false ? 0.35 : 1;
      orb.material.needsUpdate = true;
    }
    this.sceneController.ambientLight.intensity = Number(objectData.ambientBoost ?? this.currentMap.settings?.ambientBoost ?? 0.35);
  }

  applyObjectMaterial(objectData) {
    const object = objectData.object3D;
    if (!object) return;
    if (objectData.textureId) {
      const textureAsset = findAsset(this.currentMap, 'texture', objectData.textureId);
      if (textureAsset?.texture) {
        object.traverse((child) => {
          if (!child.isMesh || !child.material) return;
          materialArray(child.material).forEach((material) => {
            const texture = textureAsset.texture.clone();
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
            texture.repeat.set(objectData.textureRepeat?.x || 1, objectData.textureRepeat?.y || 1);
            texture.colorSpace = THREE.SRGBColorSpace;
            material.map = texture;
            material.color?.set(0xffffff);
            material.needsUpdate = true;
          });
        });
      }
    }
    this.applyBrightness(objectData, objectData.brightness ?? 1, false);
  }

  applyBrightness(objectData, brightness, refresh = true) {
    const safe = Math.max(0.25, Math.min(2.5, Number(brightness) || 1));
    objectData.brightness = safe;
    objectData.object3D?.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      materialArray(child.material).forEach((material) => {
        material.userData.originalColor ||= material.color?.clone();
        material.userData.originalEmissive ||= material.emissive?.clone();
        if (material.color && material.userData.originalColor) material.color.copy(material.userData.originalColor).multiplyScalar(safe);
        if (material.emissive && material.userData.originalEmissive) material.emissive.copy(material.userData.originalEmissive).multiplyScalar(Math.max(1, safe * 0.55));
        material.needsUpdate = true;
      });
    });
    if (refresh) this.refreshUI();
  }

  applyFloorMaterial() {
    const textureId = this.currentMap.settings?.floorTextureId;
    const textureAsset = textureId ? findAsset(this.currentMap, 'texture', textureId) : null;
    if (textureAsset) {
      this.sceneController.setFloorTexture(textureAsset, this.currentMap.settings.floorTextureRepeat, this.currentMap.settings.floorBrightness);
    } else {
      this.sceneController.setFloorColor(this.currentMap.settings?.floorColor || '#2d3632');
    }
  }

  objectById(id) {
    return (this.currentMap?.objects || []).find((object) => object.id === id) || null;
  }

  selectedObject() {
    return this.objectById(this.selectedObjectId);
  }

  raycast(event) {
    const rect = this.sceneController.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.sceneController.camera);
    const targets = [
      ...this.sceneController.objectGroup.children,
      ...(this.collisionHelpersVisible ? this.sceneController.helperGroup.children : []),
      this.sceneController.floorMesh,
      ...this.sceneController.environmentMeshes
    ].filter(Boolean);
    const hit = this.raycaster.intersectObjects(targets, true)[0];
    if (!hit) return this.fallbackPoint();
    const objectId = this.findEditableId(hit.object);
    return {
      point: hit.point,
      objectId,
      surfaceId: hit.object.userData.surfaceId || '',
      hitObject: hit.object,
      collisionHelper: Boolean(hit.object.userData.collisionHelper)
    };
  }

  fallbackPoint() {
    const direction = new THREE.Vector3();
    this.sceneController.camera.getWorldDirection(direction);
    const point = this.sceneController.camera.position.clone().add(direction.multiplyScalar(6));
    point.y = Math.max(0, point.y);
    return { point, objectId: '', hitObject: null, collisionHelper: false };
  }

  findEditableId(object) {
    let current = object;
    while (current) {
      if (current.userData.editorObjectId) return current.userData.editorObjectId;
      current = current.parent;
    }
    return '';
  }

  onPointerDown(event) {
    if (!this.currentMap || !this.isEditing || this.menuOpen) return;
    const hit = this.raycast(event);
    if (this.pendingPlacement) {
      this.placePending(hit.point);
      return;
    }
    if (this.selectedTextureId && (hit.objectId || hit.surfaceId)) {
      if (hit.objectId) this.selectObject(hit.objectId);
      else this.clearSelection();
      this.applySelectedTexture();
      return;
    }
    if (hit.objectId) {
      this.selectObject(hit.objectId);
      if (hit.collisionHelper) this.editCollisionBox();
    } else {
      this.clearSelection();
    }
  }

  onDrop(event) {
    if (!this.currentMap || !this.isEditing || this.menuOpen) return;
    event.preventDefault();
    const raw = event.dataTransfer?.getData('application/x-map-creator');
    if (!raw) return;
    const payload = JSON.parse(raw);
    if (payload.kind === 'texture') {
      this.selectedTextureId = payload.id;
      const hit = this.raycast(event);
      if (hit.objectId) {
        this.selectObject(hit.objectId);
        this.applySelectedTexture();
      }
      return;
    }
    this.pendingPlacement = payload;
    this.placePending(this.raycast(event).point);
  }

  onKey(event, pressed) {
    if (isTypingTarget(event)) return;
    if (!this.isEditing) return;
    if (event.code === 'KeyM' && pressed && !event.repeat) {
      event.preventDefault();
      this.setMenuOpen(!this.menuOpen);
      return;
    }
    if (!this.currentMap || !this.isEditing || this.menuOpen) return;
    if (event.code === 'Escape' && pressed) {
      if (document.pointerLockElement) document.exitPointerLock?.();
      else this.clearSelection();
      return;
    }
    const selected = this.selectedObject();
    if (selected && EDIT_KEYS.has(event.code)) {
      event.preventDefault();
      if (pressed) {
        if (event.ctrlKey && event.code === 'KeyC') this.duplicateObject();
        else this.handleEditKey(event.code);
      }
      return;
    }
    if (!selected && FLY_KEYS.has(event.code)) {
      event.preventDefault();
      if (pressed) this.keys.add(event.code);
      else this.keys.delete(event.code);
      return;
    }
    if (!selected && event.code === 'KeyC' && pressed && !event.repeat) {
      event.preventDefault();
      this.cameraCollisionEnabled = !this.cameraCollisionEnabled;
      this.refreshUI();
      this.log(`Editor collision ${this.cameraCollisionEnabled ? 'ON' : 'OFF'}.`);
    }
  }

  handleEditKey(code) {
    if (code === 'Delete' || code === 'Backspace') return this.deleteObject();
    if (code === 'Escape') return this.clearSelection();
    const steps = this.ui.controlSteps();
    const action = {
      KeyW: 'move-back',
      KeyA: 'move-left',
      KeyS: 'move-forward',
      KeyD: 'move-right',
      KeyQ: 'bigger',
      KeyE: 'smaller',
      KeyR: 'taller',
      KeyF: 'shorter',
      KeyZ: 'wider',
      KeyX: 'narrower',
      KeyT: 'deeper',
      KeyG: 'thinner',
      ArrowUp: 'move-up',
      ArrowDown: 'move-down',
      ArrowLeft: 'rotate-left',
      ArrowRight: 'rotate-right'
    }[code];
    if (action) this.modelAction(action, steps);
  }

  update(delta) {
    const input = {
      forward: this.keys.has('KeyW'),
      back: this.keys.has('KeyS'),
      left: this.keys.has('KeyA'),
      right: this.keys.has('KeyD'),
      up: this.keys.has('Space'),
      down: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('ControlLeft') || this.keys.has('ControlRight'),
      collision: this.cameraCollisionEnabled,
      speed: 10
    };
    this.cameraControls.update(delta, input, this.collisionBoxes());
    this.animationMixers.forEach((mixer) => mixer.update(delta));
    this.sceneController.render();
  }

  collisionBoxes() {
    return (this.currentMap?.objects || [])
      .map(collisionToBox)
      .filter(Boolean);
  }

  selectObject(id) {
    const objectData = this.objectById(id);
    if (!objectData) return;
    this.selectedObjectId = id;
    this.selection.select(objectData);
    this.collisionEditMode = false;
    this.refreshUI();
  }

  clearSelection() {
    this.selectedObjectId = '';
    this.collisionEditMode = false;
    this.selection.clear();
    this.refreshUI();
  }

  selectTexture(id) {
    this.selectedTextureId = id;
    this.pendingPlacement = null;
    this.ui.setSelectedAssets({ textureId: id });
    this.refreshUI();
    this.log('Texture selected.');
  }

  selectImage(id) {
    this.pendingPlacement = { kind: 'image', id };
    this.selectedTextureId = '';
    this.ui.setSelectedAssets({ imageId: id });
    this.log('Image/GIF selected. Click the map to place it.');
  }

  selectModel(id) {
    this.pendingPlacement = { kind: 'model', id };
    this.selectedTextureId = '';
    this.ui.setSelectedAssets({ modelId: id });
    this.log('GLB selected. Click the map to place it.');
  }

  selectShape(id) {
    this.pendingPlacement = { kind: 'shape', id };
    this.selectedTextureId = '';
    this.ui.setSelectedAssets({ shapeId: id });
    this.log('Shape selected. Click the map to place it.');
  }

  placePending(point) {
    const payload = this.pendingPlacement;
    if (!payload) return;
    if (payload.kind === 'shape') this.placeShape(point, payload.id);
    if (payload.kind === 'image') this.placeImage(point, payload.id);
    if (payload.kind === 'model') this.placeModel(point, payload.id);
  }

  placeShape(point, shapeId) {
    const shape = getShapeDefinition(shapeId);
    if (!shape) return this.log('Shape not found.');
    const objectData = {
      id: nextId('shape'),
      type: 'shape',
      shapeId,
      name: shape.name,
      shapeName: shape.name,
      category: shape.category,
      position: { x: Number(point.x.toFixed(3)), y: Number((point.y + Math.max(0.05, shape.dimensions.y / 2)).toFixed(3)), z: Number(point.z.toFixed(3)) },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1, uniform: 1 },
      brightness: 1,
      supportsTexture: shape.supportsTexture,
      collision: { enabled: shape.defaultCollision !== false, type: 'box', size: { x: 1, y: 1, z: 1 }, offset: { x: 0, y: 0, z: 0 } }
    };
    this.currentMap.objects.push(objectData);
    this.createRuntimeObject(objectData);
    this.selectObject(objectData.id);
    this.log(`Placed shape: ${shape.name}`);
  }

  placeImage(point, imageId) {
    const asset = findAsset(this.currentMap, 'image', imageId);
    if (!asset?.texture) return this.log('Image asset is missing.');
    const objectData = {
      id: nextId(asset.isGif ? 'gif' : 'image'),
      type: asset.isGif ? 'gif' : 'image',
      imageAssetId: asset.id,
      name: asset.name,
      position: { x: Number(point.x.toFixed(3)), y: Number((point.y + 1.2).toFixed(3)), z: Number(point.z.toFixed(3)) },
      rotation: { x: 0, y: Math.PI, z: 0 },
      scale: { x: 1, y: 1, z: 1, uniform: 1 },
      brightness: 1,
      supportsTexture: true,
      collision: { enabled: false, type: 'box', size: { x: 1, y: 1, z: 1 }, offset: { x: 0, y: 0, z: 0 } },
      animation: asset.isGif ? { supported: false, note: 'Static GIF texture fallback' } : null
    };
    this.currentMap.objects.push(objectData);
    this.createRuntimeObject(objectData);
    this.selectObject(objectData.id);
    this.log(`Placed ${asset.isGif ? 'GIF' : 'image'} plane: ${asset.name}`);
  }

  placeModel(point, modelId) {
    const asset = findAsset(this.currentMap, 'model', modelId);
    if (!asset?.gltf?.scene) return this.log('Model asset is missing.');
    const objectData = {
      id: nextId('model'),
      type: 'model',
      modelAssetId: asset.id,
      name: asset.name,
      position: { x: Number(point.x.toFixed(3)), y: Number(point.y.toFixed(3)), z: Number(point.z.toFixed(3)) },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1, uniform: 1 },
      brightness: 1,
      supportsTexture: false,
      collision: { enabled: true, type: 'box', size: { x: 1, y: 1, z: 1 }, offset: { x: 0, y: 0, z: 0 } },
      animation: asset.defaultAnimation ? { ...asset.defaultAnimation, clips: asset.animations, hasAnimations: true } : null
    };
    this.currentMap.objects.push(objectData);
    this.createRuntimeObject(objectData);
    this.selectObject(objectData.id);
    this.log(`Placed GLB: ${asset.name}`);
  }

  mutateSelected(mutator) {
    const objectData = this.selectedObject();
    if (!objectData) return null;
    if (this.collisionEditMode) {
      this.collisionHelpersVisible = true;
      this.refreshCollisionHelpers();
      const helper = this.sceneController.helperGroup.children.find((child) => child.userData.editorObjectId === objectData.id);
      if (!helper) return null;
      mutator(helper, objectData);
      helper.scale.set(Math.max(MIN_SCALE, helper.scale.x), Math.max(MIN_SCALE, helper.scale.y), Math.max(MIN_SCALE, helper.scale.z));
      helper.updateMatrixWorld(true);
      updateCollisionFromHelper(objectData, helper);
      this.refreshCollisionHelpers();
      this.refreshUI();
      return objectData;
    }
    if (!objectData.object3D) return null;
    mutator(objectData.object3D, objectData);
    objectData.object3D.scale.set(
      Math.max(MIN_SCALE, objectData.object3D.scale.x),
      Math.max(MIN_SCALE, objectData.object3D.scale.y),
      Math.max(MIN_SCALE, objectData.object3D.scale.z)
    );
    objectData.object3D.updateMatrixWorld(true);
    updateObjectDataFromTransform(objectData, objectData.object3D);
    this.updateObjectCollision(objectData);
    this.selection.refresh(objectData);
    this.refreshUI();
    return objectData;
  }

  modelAction(action, steps) {
    this.mutateSelected((object) => {
      if (action === 'move-left') object.position.x -= steps.move;
      if (action === 'move-right') object.position.x += steps.move;
      if (action === 'move-forward') object.position.z -= steps.move;
      if (action === 'move-back') object.position.z += steps.move;
      if (action === 'move-up') object.position.y += steps.move;
      if (action === 'move-down') object.position.y -= steps.move;
      if (action === 'rotate-left') object.rotation.y -= steps.rotate;
      if (action === 'rotate-right') object.rotation.y += steps.rotate;
      if (action === 'bigger') object.scale.multiplyScalar(1 + steps.scale);
      if (action === 'smaller') object.scale.multiplyScalar(Math.max(0.1, 1 - steps.scale));
      if (action === 'taller') object.scale.y += steps.scale;
      if (action === 'shorter') object.scale.y -= steps.scale;
      if (action === 'wider') object.scale.x += steps.scale;
      if (action === 'narrower') object.scale.x -= steps.scale;
      if (action === 'deeper') object.scale.z += steps.scale;
      if (action === 'thinner') object.scale.z -= steps.scale;
    });
  }

  updateObjectCollision(objectData) {
    if (!objectData?.object3D || objectData.type === 'sunLight') return;
    const enabled = objectData.collision?.enabled !== false;
    if (!objectData.collision?.manual) objectData.collision = collisionFromObject(objectData.object3D, enabled);
    else objectData.collision.enabled = enabled;
    this.refreshCollisionHelpers();
  }

  refreshCollisionHelpers() {
    this.sceneController.clearGroup(this.sceneController.helperGroup);
    if (!this.collisionHelpersVisible || !this.currentMap) return;
    for (const objectData of this.currentMap.objects) {
      if (!objectData.collision || !objectData.object3D) continue;
      const size = objectData.collision.size || { x: 1, y: 1, z: 1 };
      const offset = objectData.collision.offset || { x: 0, y: 0, z: 0 };
      const color = this.collisionEditMode && objectData.id === this.selectedObjectId
        ? 0xe6bd58
        : objectData.collision.enabled
          ? 0x20ff66
          : 0x8a3232;
      const helper = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.05, size.x), Math.max(0.05, size.y), Math.max(0.05, size.z)),
        new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: objectData.collision.enabled ? 0.82 : 0.48, depthTest: false })
      );
      helper.position.set(
        (objectData.position?.x || 0) + (offset.x || 0),
        (objectData.position?.y || 0) + (offset.y || 0),
        (objectData.position?.z || 0) + (offset.z || 0)
      );
      helper.userData.collisionHelper = true;
      helper.userData.editorObjectId = objectData.id;
      this.sceneController.helperGroup.add(helper);
    }
  }

  editCollisionBox() {
    const objectData = this.selectedObject();
    if (!objectData) return this.log('Select an object first.');
    objectData.collision ||= collisionFromObject(objectData.object3D, true);
    this.collisionEditMode = true;
    this.collisionHelpersVisible = true;
    this.refreshCollisionHelpers();
    this.refreshUI();
    this.log('Editing collision box.');
  }

  returnObjectEditing() {
    this.collisionEditMode = false;
    this.refreshCollisionHelpers();
    this.refreshUI();
  }

  resetCollisionBox() {
    const objectData = this.selectedObject();
    if (!objectData?.object3D) return this.log('Select an object first.');
    objectData.collision = collisionFromObject(objectData.object3D, objectData.collision?.enabled !== false);
    this.refreshCollisionHelpers();
    this.refreshUI();
    this.log('Collision box reset.');
  }

  toggleCollisionHelpers() {
    this.collisionHelpersVisible = !this.collisionHelpersVisible;
    this.refreshCollisionHelpers();
    this.log(`Collision boxes ${this.collisionHelpersVisible ? 'shown' : 'hidden'}.`);
  }

  toggleObjectCollision() {
    const objectData = this.selectedObject();
    if (!objectData) {
      this.cameraCollisionEnabled = !this.cameraCollisionEnabled;
      this.refreshUI();
      return this.log(`Editor collision ${this.cameraCollisionEnabled ? 'ON' : 'OFF'}.`);
    }
    objectData.collision ||= collisionFromObject(objectData.object3D, true);
    objectData.collision.enabled = !objectData.collision.enabled;
    this.refreshCollisionHelpers();
    this.refreshUI();
    this.log(`${objectData.name || objectData.id} collision ${objectData.collision.enabled ? 'ON' : 'OFF'}.`);
  }

  applySelectedTexture() {
    const texture = findAsset(this.currentMap, 'texture', this.selectedTextureId);
    const objectData = this.selectedObject();
    if (!texture?.texture) return this.log('Select a texture first.');
    if (!objectData) {
      this.currentMap.settings.floorTextureId = texture.id;
      this.applyFloorMaterial();
      return this.log(`Applied ${texture.name} to the floor.`);
    }
    if (objectData.supportsTexture === false) return this.log('Selected object cannot accept textures.');
    objectData.textureId = texture.id;
    objectData.textureRepeat ||= { x: 1, y: 1 };
    this.applyObjectMaterial(objectData);
    this.log(`Applied ${texture.name} to ${objectData.name || objectData.id}.`);
  }

  changeBrightness(value) {
    const objectData = this.selectedObject();
    if (!objectData) return;
    this.applyBrightness(objectData, value);
  }

  duplicateObject() {
    const objectData = this.selectedObject();
    if (!objectData) return this.log('Select an object to duplicate.');
    if (objectData.type === 'sunLight') return this.log('A map only needs one Sun/Main Light.');
    const clone = JSON.parse(JSON.stringify({
      ...stripObjectRuntime(objectData),
      id: nextId(`${objectData.type}_copy`),
      position: {
        x: (objectData.position?.x || 0) + 1,
        y: objectData.position?.y || 0,
        z: objectData.position?.z || 0
      }
    }));
    this.currentMap.objects.push(clone);
    this.createRuntimeObject(clone);
    this.selectObject(clone.id);
    this.log(`Duplicated ${objectData.name || objectData.id}.`);
  }

  deleteObject() {
    const objectData = this.selectedObject();
    if (!objectData) return this.log('Select an object to delete.');
    if (objectData.type === 'sunLight') return this.log('The Sun/Main Light stays with the map. Disable it instead.');
    this.sceneController.removeObject(objectData.object3D);
    this.animationMixers.delete(objectData.id);
    this.currentMap.objects = this.currentMap.objects.filter((object) => object.id !== objectData.id);
    this.clearSelection();
    this.refreshCollisionHelpers();
    this.log(`Deleted ${objectData.name || objectData.id}.`);
  }

  selectSun() {
    let sun = this.currentMap.objects.find((object) => object.type === 'sunLight');
    if (!sun) {
      sun = {
        id: nextId('sun'),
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
      };
      this.currentMap.objects.push(sun);
      this.createRuntimeObject(sun);
    }
    this.selectObject(sun.id);
  }

  updateSun(settings) {
    const sun = this.selectedObject()?.type === 'sunLight'
      ? this.selectedObject()
      : this.currentMap.objects.find((object) => object.type === 'sunLight');
    if (!sun) return;
    Object.assign(sun, settings);
    this.currentMap.settings.ambientBoost = settings.ambientBoost;
    this.applySunSettings(sun);
    this.refreshUI();
  }

  updateMapSettings(settings) {
    if (!this.currentMap) return;
    if (settings.name) this.currentMap.name = settings.name;
    Object.assign(this.currentMap.settings, {
      width: settings.width,
      depth: settings.depth,
      environment: settings.environment,
      floorColor: settings.floorColor
    });
    this.clearSelection();
    this.sceneController.applyEnvironment(this.currentMap.settings);
    this.rebuildObjects();
    this.applyFloorMaterial();
    this.log('Map settings updated.');
  }

  async importTextures(files) {
    for (const file of files) {
      try {
        const asset = await createTextureAsset(file, nextId('texture'));
        this.currentMap.assets.textures.push(asset);
        asset.warnings.forEach((warning) => this.log(`${asset.name}: ${warning}`));
        this.selectTexture(asset.id);
        this.log(`Imported texture: ${asset.name}`);
      } catch (error) {
        this.log(error.message);
      }
    }
    this.refreshUI();
  }

  async importImages(files) {
    for (const file of files) {
      try {
        const asset = await createImageAsset(file, nextId(file.name.toLowerCase().endsWith('.gif') ? 'gif' : 'image'));
        this.currentMap.assets.images.push(asset);
        asset.warnings.forEach((warning) => this.log(`${asset.name}: ${warning}`));
        this.selectImage(asset.id);
        this.log(`Imported image/GIF: ${asset.name}`);
      } catch (error) {
        this.log(error.message);
      }
    }
    this.refreshUI();
  }

  async importModels(files) {
    for (const file of files) {
      try {
        const asset = await createModelAsset(file, nextId('modelAsset'));
        this.currentMap.assets.models.push(asset);
        asset.warnings.forEach((warning) => this.log(`${asset.name}: ${warning}`));
        this.selectModel(asset.id);
        this.log(`Imported GLB: ${asset.name}`);
      } catch (error) {
        this.log(error.message);
      }
    }
    this.refreshUI();
  }

  async saveMap() {
    if (!this.currentMap) return;
    await this.mapManager.save(this.currentMap);
    this.ui.setCurrentMap(this.currentMap);
    this.log('Map saved locally.');
  }

  async saveMapAs() {
    if (!this.currentMap) return;
    const name = prompt('Save as map name:', `${this.currentMap.name} Copy`);
    if (!name) return;
    const id = prompt('Save as map id:', `${this.currentMap.id}_copy`);
    if (!id) return;
    const map = await this.mapManager.saveAs(this.currentMap, { id, name });
    await this.openMap(map);
    this.log('Map saved as a new local map.');
  }

  async exportCurrentMap() {
    if (!this.currentMap) return;
    const options = await this.ui.showExportDialog(this.currentMap);
    if (!options) return;
    const result = await buildCodexPackage(this.currentMap, options);
    downloadPackage(result);
    this.log(`Exported Codex Package: ${result.zipFileName}`);
  }

  async importPackage(file) {
    if (!file) return;
    try {
      const map = await importPackageFile(file);
      const exists = (await this.mapManager.list()).some((item) => item.id === map.id);
      if (exists && !confirm(`Replace existing local map "${map.id}"?`)) {
        map.id = await this.mapManager.uniqueId(map.id);
      }
      const saved = await this.mapManager.save(map);
      const hydrated = await this.mapManager.open(saved.id);
      await this.openMap(hydrated);
      this.log(`Imported package: ${file.name}`);
    } catch (error) {
      this.log(`Import failed: ${error.message}`);
    }
  }

  refreshUI() {
    this.ui.renderAssets(this.currentMap);
    this.ui.setSelectedObject(this.selectedObject(), this.collisionEditMode);
    this.ui.setHud({
      mapName: this.currentMap?.name,
      collisionEnabled: this.cameraCollisionEnabled,
      selectedName: this.selectedObject()?.name || this.selectedObject()?.id || '',
      menuOpen: this.menuOpen
    });
  }
}
