import * as THREE from 'three';

const FORWARD = new THREE.Vector3();
const RIGHT = new THREE.Vector3();
const MOVE = new THREE.Vector3();
const CANDIDATE = new THREE.Vector3();

export class FlyCameraControls {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.enabled = true;
    this.pointerLocked = false;
    this.yaw = 0;
    this.pitch = 0;
    this.moveSpeed = 10;
    this.radius = 0.35;

    this.domElement.addEventListener('click', () => {
      if (this.enabled && document.pointerLockElement !== this.domElement) {
        this.domElement.requestPointerLock?.();
      }
    });
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.domElement;
    });
    document.addEventListener('mousemove', (event) => {
      if (!this.enabled || !this.pointerLocked) return;
      this.yaw -= event.movementX * 0.0023;
      this.pitch -= event.movementY * 0.0023;
      this.pitch = Math.max(-Math.PI / 2 + 0.02, Math.min(Math.PI / 2 - 0.02, this.pitch));
      this.applyRotation();
    });
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled && document.pointerLockElement === this.domElement) document.exitPointerLock?.();
  }

  applyRotation() {
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  reset(position = { x: 0, y: 3.2, z: 8 }) {
    this.camera.position.set(position.x, position.y, position.z);
    this.yaw = 0;
    this.pitch = 0;
    this.applyRotation();
  }

  update(delta, input, colliders = []) {
    if (!this.enabled) return;
    MOVE.set(0, 0, 0);
    this.camera.getWorldDirection(FORWARD);
    FORWARD.y = 0;
    FORWARD.normalize();
    RIGHT.crossVectors(FORWARD, this.camera.up).normalize();
    if (input.forward) MOVE.add(FORWARD);
    if (input.back) MOVE.sub(FORWARD);
    if (input.right) MOVE.add(RIGHT);
    if (input.left) MOVE.sub(RIGHT);
    if (input.up) MOVE.y += 1;
    if (input.down) MOVE.y -= 1;
    if (MOVE.lengthSq() === 0) return;
    MOVE.normalize().multiplyScalar((input.speed || this.moveSpeed) * delta);
    CANDIDATE.copy(this.camera.position).add(MOVE);
    if (!input.collision || !this.intersects(CANDIDATE, colliders)) this.camera.position.copy(CANDIDATE);
  }

  intersects(position, colliders) {
    return colliders.some((box) => (
      position.x > box.min.x - this.radius &&
      position.x < box.max.x + this.radius &&
      position.y > box.min.y - this.radius &&
      position.y < box.max.y + this.radius &&
      position.z > box.min.z - this.radius &&
      position.z < box.max.z + this.radius
    ));
  }
}
