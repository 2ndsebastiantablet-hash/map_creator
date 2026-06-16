import * as THREE from 'three';
import { plainVector } from './transforms.js';

export function collisionFromObject(object, enabled = true) {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  return {
    enabled,
    type: 'box',
    size: plainVector(size),
    offset: plainVector(center.clone().sub(object.position)),
    min: plainVector(box.min),
    max: plainVector(box.max)
  };
}

export function collisionToBox(objectData) {
  const collision = objectData?.collision;
  if (!collision?.enabled || !collision.min || !collision.max) return null;
  return new THREE.Box3(
    new THREE.Vector3(collision.min.x, collision.min.y, collision.min.z),
    new THREE.Vector3(collision.max.x, collision.max.y, collision.max.z)
  );
}

export function updateCollisionFromHelper(objectData, helper) {
  const baseSize = objectData.collision?.size || { x: 1, y: 1, z: 1 };
  const size = {
    x: Number(Math.max(0.05, helper.scale.x * baseSize.x).toFixed(3)),
    y: Number(Math.max(0.05, helper.scale.y * baseSize.y).toFixed(3)),
    z: Number(Math.max(0.05, helper.scale.z * baseSize.z).toFixed(3))
  };
  const half = new THREE.Vector3(size.x / 2, size.y / 2, size.z / 2);
  const center = helper.position.clone();
  const objectPosition = objectData.object3D?.position || new THREE.Vector3(objectData.position?.x || 0, objectData.position?.y || 0, objectData.position?.z || 0);
  objectData.collision = {
    ...(objectData.collision || {}),
    enabled: objectData.collision?.enabled !== false,
    type: 'box',
    manual: true,
    size,
    offset: plainVector(center.clone().sub(objectPosition)),
    min: plainVector(center.clone().sub(half)),
    max: plainVector(center.clone().add(half))
  };
}
