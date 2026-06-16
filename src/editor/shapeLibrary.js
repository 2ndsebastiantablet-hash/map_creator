import * as THREE from 'three';
import { DEFAULT_SHAPES, SHAPE_CATEGORIES } from '../data/defaultShapes.js';

export { SHAPE_CATEGORIES };
export const SHAPE_LIBRARY = DEFAULT_SHAPES;

export function getShapeDefinition(id) {
  return SHAPE_LIBRARY.find((shape) => shape.id === id) || null;
}

function material(def) {
  return new THREE.MeshStandardMaterial({
    color: def.color,
    roughness: 0.76,
    metalness: def.category === 'Decoration' ? 0.16 : 0.08,
    emissive: def.category === 'Utility/markers' ? def.color : 0x000000,
    emissiveIntensity: def.category === 'Utility/markers' ? 0.08 : 0
  });
}

function addBox(group, mat, x, y, z, px = 0, py = 0, pz = 0, ry = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), mat.clone());
  mesh.position.set(px, py, pz);
  mesh.rotation.y = ry;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function addCylinder(group, mat, radius, height, px = 0, py = 0, pz = 0, axis = 'y') {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 18), mat.clone());
  mesh.position.set(px, py, pz);
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function makeExtrudedShape(points, depth) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], index) => {
    if (index === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
}

function makeWedgeGeometry(x, y, z) {
  const hx = x / 2;
  const hz = z / 2;
  const vertices = new Float32Array([
    -hx, 0, -hz, hx, 0, -hz, hx, 0, hz, -hx, 0, hz,
    -hx, y, hz, hx, y, hz
  ]);
  const indices = [
    0, 1, 2, 0, 2, 3,
    3, 2, 5, 3, 5, 4,
    0, 3, 4, 0, 4, 1,
    1, 4, 5, 1, 5, 2,
    0, 4, 3, 1, 5, 4
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function decorativeGeometry(kind, d) {
  if (kind === 'heart') return makeExtrudedShape([[0, 0.58], [-0.62, 0.2], [-0.5, -0.45], [0, -0.82], [0.5, -0.45], [0.62, 0.2]], d.z);
  if (kind === 'star') {
    return makeExtrudedShape(Array.from({ length: 10 }, (_, i) => {
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const radius = i % 2 ? 0.38 : 0.72;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius];
    }), d.z);
  }
  if (kind === 'arrow') return makeExtrudedShape([[-0.72, -0.24], [0.12, -0.24], [0.12, -0.48], [0.82, 0], [0.12, 0.48], [0.12, 0.24], [-0.72, 0.24]], d.z);
  if (kind === 'chevron') return makeExtrudedShape([[-0.7, -0.45], [-0.2, -0.45], [0.62, 0], [-0.2, 0.45], [-0.7, 0.45], [-0.08, 0]], d.z);
  return null;
}

function primitiveMesh(def, mat) {
  const d = def.dimensions;
  let mesh = null;
  if (def.kind === 'box') mesh = new THREE.Mesh(new THREE.BoxGeometry(d.x, d.y, d.z), mat);
  if (def.kind === 'sphere' || def.kind === 'half-sphere') mesh = new THREE.Mesh(new THREE.SphereGeometry(0.75, 18, 12), mat);
  if (def.kind === 'capsule') mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1, 8, 14), mat);
  if (def.kind === 'cylinder') mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 18), mat);
  if (def.kind === 'cylinder-x') mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 18), mat);
  if (def.kind === 'cone') mesh = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1, 18), mat);
  if (def.kind === 'pyramid') mesh = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1, 4), mat);
  if (def.kind === 'triangular-prism') mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1, 3), mat);
  if (def.kind === 'wedge') mesh = new THREE.Mesh(makeWedgeGeometry(d.x, d.y, d.z), mat);
  if (def.kind === 'torus') mesh = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.12, 10, 36), mat);
  if (def.kind === 'diamond') mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.7), mat);
  if (def.kind === 'gem' || def.kind === 'crystal') mesh = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.15, 6), mat);
  if (!mesh) {
    const extruded = decorativeGeometry(def.kind, d);
    if (extruded) {
      mesh = new THREE.Mesh(extruded, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.scale.set(d.x, d.y, 1);
      return mesh;
    }
  }
  if (!mesh) return null;
  mesh.scale.set(d.x, d.y, d.z);
  if (def.kind === 'half-sphere') mesh.scale.y *= 0.5;
  if (def.kind === 'triangular-prism') mesh.rotation.x = Math.PI / 2;
  if (def.kind === 'cylinder-x') mesh.rotation.z = Math.PI / 2;
  return mesh;
}

function compositeShape(group, def, mat) {
  const d = def.dimensions;
  if (def.kind === 'stairs') {
    for (let i = 0; i < 4; i += 1) addBox(group, mat, d.x, d.y / 4, d.z / 4, 0, i * d.y / 4, -d.z / 2 + i * d.z / 4);
  } else if (def.kind === 'corner-wall') {
    addBox(group, mat, d.x, d.y, 0.32, 0, 0, -d.z / 2);
    addBox(group, mat, 0.32, d.y, d.z, -d.x / 2, 0, 0);
  } else if (['door-frame', 'window-frame', 'archway'].includes(def.kind)) {
    addBox(group, mat, 0.28, d.y, d.z, -d.x / 2, 0, 0);
    addBox(group, mat, 0.28, d.y, d.z, d.x / 2, 0, 0);
    addBox(group, mat, d.x, 0.28, d.z, 0, d.y / 2, 0);
    if (def.kind === 'archway') addBox(group, mat, d.x * 0.72, 0.22, d.z, 0, d.y * 0.32, 0);
  } else if (['rail', 'fence', 'gate'].includes(def.kind)) {
    addBox(group, mat, d.x, 0.16, d.z, 0, d.y * 0.15, 0);
    addBox(group, mat, d.x, 0.16, d.z, 0, d.y * 0.75, 0);
    for (let i = -1; i <= 1; i += 1) addBox(group, mat, 0.16, d.y, d.z, i * d.x * 0.33, d.y * 0.36, 0);
  } else if (def.kind === 'column') {
    addBox(group, mat, d.x * 1.25, 0.22, d.z * 1.25, 0, -d.y / 2, 0);
    addBox(group, mat, d.x * 1.25, 0.22, d.z * 1.25, 0, d.y / 2, 0);
    addCylinder(group, mat, d.x * 0.45, d.y);
  } else if (def.kind === 'flag') {
    addBox(group, mat, 0.12, d.y, 0.12, -d.x / 2, 0, 0);
    addBox(group, mat, d.x, d.y * 0.55, d.z, 0, d.y * 0.2, 0);
  } else if (def.kind === 'cross') {
    addBox(group, mat, d.x * 0.35, d.y, d.z);
    addBox(group, mat, d.x, d.y * 0.35, d.z);
  } else if (def.kind === 'x-shape') {
    addBox(group, mat, d.x, d.y * 0.25, d.z, 0, 0, 0, Math.PI / 4);
    addBox(group, mat, d.x, d.y * 0.25, d.z, 0, 0, 0, -Math.PI / 4);
  } else if (def.kind === 'crescent') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.18, 10, 30, Math.PI * 1.45), mat.clone());
    ring.scale.set(d.x, d.y, d.z);
    group.add(ring);
  } else if (def.kind === 'target-ring') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.08, 10, 36), mat.clone());
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    addBox(group, mat, d.x * 0.95, 0.08, d.z * 0.12);
    addBox(group, mat, d.x * 0.12, 0.08, d.z * 0.95);
  } else if (def.kind === 'sigil-tile') {
    addBox(group, mat, d.x, d.y, d.z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 28), mat.clone());
    ring.rotation.x = Math.PI / 2;
    ring.position.y = d.y / 2 + 0.03;
    group.add(ring);
  } else if (def.kind === 'table') {
    addBox(group, mat, d.x, 0.18, d.z, 0, d.y / 2, 0);
    for (const x of [-0.42, 0.42]) for (const z of [-0.35, 0.35]) addBox(group, mat, 0.14, d.y, 0.14, x * d.x, 0, z * d.z);
  } else if (def.kind === 'console') {
    addBox(group, mat, d.x, d.y * 0.75, d.z, 0, 0, 0);
    addBox(group, mat, d.x * 0.92, d.y * 0.18, d.z * 0.8, 0, d.y * 0.48, -d.z * 0.14, -0.18);
  } else if (def.kind === 'stacked-boxes') {
    addBox(group, mat, d.x, d.y * 0.42, d.z, 0, -d.y * 0.25, 0);
    addBox(group, mat, d.x * 0.72, d.y * 0.38, d.z * 0.78, d.x * 0.12, d.y * 0.22, -d.z * 0.08);
  } else if (def.kind === 'elbow') {
    addCylinder(group, mat, d.z, d.x, -d.x * 0.24, 0, 0, 'x');
    addCylinder(group, mat, d.z, d.y, d.x * 0.24, d.y * 0.24, 0, 'y');
  } else if (def.kind === 'vent' || def.kind === 'grate') {
    addBox(group, mat, d.x, d.y, d.z);
    for (let i = -2; i <= 2; i += 1) addBox(group, mat, 0.05, d.y * 1.4, d.z * 0.9, i * d.x * 0.16, d.y * 0.12, 0);
  } else if (def.kind === 'stanchion') {
    addCylinder(group, mat, d.x * 0.22, d.y, 0, 0, 0);
    addCylinder(group, mat, d.x * 0.45, 0.08, 0, -d.y / 2, 0);
  } else if (def.kind === 'lamp') {
    addCylinder(group, mat, d.x * 0.18, d.y, 0, 0, 0);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(d.x * 0.42, 12, 8), new THREE.MeshBasicMaterial({ color: 0xf2d276 }));
    bulb.position.y = d.y * 0.42;
    group.add(bulb);
  } else if (def.kind === 'cart') {
    addBox(group, mat, d.x, d.y * 0.55, d.z, 0, 0, 0);
    addBox(group, mat, d.x * 0.9, 0.12, d.z * 0.85, 0, d.y * 0.42, 0);
    for (const x of [-0.35, 0.35]) for (const z of [-0.35, 0.35]) addCylinder(group, mat, 0.11, 0.1, x * d.x, -d.y * 0.34, z * d.z, 'x');
  } else if (def.kind === 'generator') {
    addBox(group, mat, d.x, d.y, d.z);
    addCylinder(group, mat, d.z * 0.2, d.x * 0.75, 0, d.y * 0.1, d.z * 0.52, 'x');
  } else if (def.kind === 'tree') {
    addCylinder(group, mat, d.x * 0.13, d.y * 0.7, 0, -d.y * 0.05, 0);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(d.x * 0.48, d.y * 0.62, 8), mat.clone());
    crown.position.y = d.y * 0.38;
    group.add(crown);
  } else if (def.kind === 'bench') {
    addBox(group, mat, d.x, d.y * 0.16, d.z * 0.45, 0, 0, 0);
    addBox(group, mat, d.x, d.y * 0.55, 0.12, 0, d.y * 0.25, -d.z * 0.28);
    for (const x of [-0.42, 0.42]) addBox(group, mat, 0.14, d.y * 0.6, 0.14, x * d.x, -d.y * 0.3, 0);
  } else if (['booth', 'tent'].includes(def.kind)) {
    addBox(group, mat, d.x, d.y * 0.8, d.z, 0, -d.y * 0.1, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(d.x * 0.8, d.y * 0.35, def.kind === 'tent' ? 4 : 5), mat.clone());
    roof.position.y = d.y * 0.48;
    roof.rotation.y = Math.PI / 4;
    group.add(roof);
  } else if (def.kind === 'lamp-post') {
    addCylinder(group, mat, d.x * 0.12, d.y, 0, 0, 0);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(d.x * 0.38, 12, 8), new THREE.MeshBasicMaterial({ color: 0xf2d276 }));
    bulb.position.y = d.y * 0.52;
    group.add(bulb);
  } else if (def.kind === 'turnstile') {
    addCylinder(group, mat, d.x * 0.08, d.y, 0, 0, 0);
    addBox(group, mat, d.x, 0.08, 0.1, 0, d.y * 0.1, 0);
    addBox(group, mat, 0.1, 0.08, d.z, 0, d.y * 0.1, 0);
  } else if (def.kind === 'camera-marker') {
    addBox(group, mat, d.x * 0.7, d.y * 0.45, d.z * 0.6);
    addCylinder(group, mat, d.x * 0.18, d.z * 0.4, d.x * 0.48, 0, 0, 'x');
  }
}

export function createShapeObject(shapeOrId) {
  const def = typeof shapeOrId === 'string' ? getShapeDefinition(shapeOrId) : shapeOrId;
  if (!def) return null;
  const group = new THREE.Group();
  group.name = def.name;
  group.userData.shapeId = def.id;
  group.userData.shapeName = def.name;
  const mat = material(def);
  const mesh = primitiveMesh(def, mat);
  if (mesh) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  } else {
    compositeShape(group, def, mat);
  }
  group.children.forEach((child) => {
    child.castShadow = true;
    child.receiveShadow = true;
  });
  return group;
}
