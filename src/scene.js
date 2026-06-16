import * as THREE from 'three';

const DEFAULT_SETTINGS = {
  width: 48,
  depth: 48,
  environment: 'grid',
  floorColor: '#2d3632',
  backgroundColor: '#111518',
  ambientBoost: 0.35
};

export class SceneController {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(DEFAULT_SETTINGS.backgroundColor);
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 700);
    this.camera.position.set(0, 3.2, 8);
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.clock = new THREE.Clock();
    this.worldGroup = new THREE.Group();
    this.objectGroup = new THREE.Group();
    this.helperGroup = new THREE.Group();
    this.scene.add(this.worldGroup, this.objectGroup, this.helperGroup);

    this.ambientLight = new THREE.AmbientLight(0xffffff, DEFAULT_SETTINGS.ambientBoost);
    this.scene.add(this.ambientLight);
    this.floorMesh = null;
    this.gridHelper = null;
    this.environmentMeshes = [];
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(1, rect.width || window.innerWidth);
    const height = Math.max(1, rect.height || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  clearGroup(group) {
    while (group.children.length) {
      const child = group.children[0];
      group.remove(child);
      child.traverse?.((node) => {
        node.geometry?.dispose?.();
        if (Array.isArray(node.material)) node.material.forEach((material) => material.dispose?.());
        else node.material?.dispose?.();
      });
    }
  }

  applyEnvironment(settings = {}) {
    const mapSettings = { ...DEFAULT_SETTINGS, ...settings };
    this.clearGroup(this.worldGroup);
    this.environmentMeshes = [];
    this.scene.background.set(mapSettings.backgroundColor || DEFAULT_SETTINGS.backgroundColor);
    this.ambientLight.intensity = Number(mapSettings.ambientBoost ?? DEFAULT_SETTINGS.ambientBoost);

    const width = Number(mapSettings.width || DEFAULT_SETTINGS.width);
    const depth = Number(mapSettings.depth || DEFAULT_SETTINGS.depth);
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.16, depth),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(mapSettings.floorColor || DEFAULT_SETTINGS.floorColor),
        roughness: 0.82,
        metalness: 0.04
      })
    );
    floor.name = 'Editable floor';
    floor.position.y = -0.08;
    floor.receiveShadow = true;
    floor.userData.surfaceId = 'floor';
    floor.userData.kind = 'floor';
    this.floorMesh = floor;
    this.worldGroup.add(floor);

    if (mapSettings.environment !== 'blank') {
      this.gridHelper = new THREE.GridHelper(Math.max(width, depth), Math.max(8, Math.round(Math.max(width, depth) / 2)), 0x78cfc1, 0x34413d);
      this.gridHelper.material.transparent = true;
      this.gridHelper.material.opacity = mapSettings.environment === 'grid' ? 0.62 : 0.36;
      this.worldGroup.add(this.gridHelper);
    }

    if (mapSettings.environment === 'indoor') this.addIndoorShell(width, depth);
    if (mapSettings.environment === 'outdoor') this.addOutdoorHints(width, depth);
    return this.floorMesh;
  }

  addIndoorShell(width, depth) {
    const mat = new THREE.MeshStandardMaterial({ color: 0x2d3332, roughness: 0.78, metalness: 0.06 });
    const wallSpecs = [
      [width, 3.2, 0.28, 0, 1.52, -depth / 2],
      [width, 3.2, 0.28, 0, 1.52, depth / 2],
      [0.28, 3.2, depth, -width / 2, 1.52, 0],
      [0.28, 3.2, depth, width / 2, 1.52, 0]
    ];
    wallSpecs.forEach((spec, index) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(spec[0], spec[1], spec[2]), mat.clone());
      mesh.position.set(spec[3], spec[4], spec[5]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.surfaceId = `room_wall_${index + 1}`;
      mesh.userData.kind = 'environment-wall';
      this.environmentMeshes.push(mesh);
      this.worldGroup.add(mesh);
    });
  }

  addOutdoorHints(width, depth) {
    const mat = new THREE.MeshStandardMaterial({ color: 0x1f4228, roughness: 0.92 });
    this.floorMesh.material.color.set(0x233d29);
    const borderSpecs = [
      [width, 0.18, 0.28, 0, 0.05, -depth / 2],
      [width, 0.18, 0.28, 0, 0.05, depth / 2],
      [0.28, 0.18, depth, -width / 2, 0.05, 0],
      [0.28, 0.18, depth, width / 2, 0.05, 0]
    ];
    borderSpecs.forEach((spec) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(spec[0], spec[1], spec[2]), mat.clone());
      mesh.position.set(spec[3], spec[4], spec[5]);
      mesh.receiveShadow = true;
      this.environmentMeshes.push(mesh);
      this.worldGroup.add(mesh);
    });
  }

  setFloorTexture(textureAsset, repeat = { x: 1, y: 1 }, brightness = 1) {
    if (!this.floorMesh || !textureAsset?.texture) return;
    const texture = textureAsset.texture.clone();
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat.x || 1, repeat.y || 1);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mat = this.floorMesh.material;
    mat.map = texture;
    mat.color.setScalar(Math.max(0.25, Math.min(2.5, brightness)));
    mat.needsUpdate = true;
  }

  setFloorColor(color) {
    if (this.floorMesh?.material?.color) {
      this.floorMesh.material.map = null;
      this.floorMesh.material.color.set(color);
      this.floorMesh.material.needsUpdate = true;
    }
  }

  addObject(object) {
    this.objectGroup.add(object);
  }

  removeObject(object) {
    this.objectGroup.remove(object);
  }

  clearObjects() {
    this.clearGroup(this.objectGroup);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
