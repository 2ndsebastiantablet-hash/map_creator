import * as THREE from 'three';

export class Selection {
  constructor(scene) {
    this.scene = scene;
    this.selectedId = null;
    this.helper = null;
  }

  select(objectData) {
    this.clear();
    if (!objectData?.object3D) return null;
    this.selectedId = objectData.id;
    this.helper = new THREE.BoxHelper(objectData.object3D, 0xe6bd58);
    this.helper.name = 'selection-helper';
    this.scene.add(this.helper);
    return objectData;
  }

  refresh(objectData) {
    if (this.helper && objectData?.object3D) this.helper.update();
  }

  clear() {
    this.selectedId = null;
    if (!this.helper) return;
    this.scene.remove(this.helper);
    this.helper.geometry?.dispose?.();
    this.helper.material?.dispose?.();
    this.helper = null;
  }
}
