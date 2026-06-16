export const MIN_SCALE = 0.05;

export function plainVector(vector) {
  return {
    x: Number((vector.x || 0).toFixed(3)),
    y: Number((vector.y || 0).toFixed(3)),
    z: Number((vector.z || 0).toFixed(3))
  };
}

export function plainEuler(euler) {
  return {
    x: Number((euler.x || 0).toFixed(3)),
    y: Number((euler.y || 0).toFixed(3)),
    z: Number((euler.z || 0).toFixed(3))
  };
}

export function applyTransform(object, data) {
  object.position.set(data.position?.x || 0, data.position?.y || 0, data.position?.z || 0);
  object.rotation.set(data.rotation?.x || 0, data.rotation?.y || 0, data.rotation?.z || 0);
  object.scale.set(
    Math.max(MIN_SCALE, data.scale?.x || 1),
    Math.max(MIN_SCALE, data.scale?.y || 1),
    Math.max(MIN_SCALE, data.scale?.z || 1)
  );
  object.updateMatrixWorld(true);
}

export function updateObjectDataFromTransform(data, object) {
  data.position = plainVector(object.position);
  data.rotation = plainEuler(object.rotation);
  data.scale = {
    x: Number(object.scale.x.toFixed(3)),
    y: Number(object.scale.y.toFixed(3)),
    z: Number(object.scale.z.toFixed(3)),
    uniform: Number(((object.scale.x + object.scale.y + object.scale.z) / 3).toFixed(3))
  };
}
