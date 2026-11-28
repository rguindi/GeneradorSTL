import * as THREE from 'three';

/**
 * Utilidades geométricas compartidas por todos los modelos.
 * Los modelos trabajan en un espacio Z-arriba (como el STL), con la base
 * apoyada en z = 0. La vista 3D se encarga de rotar el conjunto.
 */

const PLA_DENSITY_G_PER_CM3 = 1.24;

export function roundedRectShape(width, height, radius, PathClass = THREE.Shape) {
  const w = Math.max(0.001, width);
  const h = Math.max(0.001, height);
  const r = Math.max(0, Math.min(radius, w / 2 - 0.001, h / 2 - 0.001));

  const x0 = -w / 2;
  const y0 = -h / 2;
  const x1 = w / 2;
  const y1 = h / 2;

  const path = new PathClass();
  path.moveTo(x0 + r, y0);
  path.lineTo(x1 - r, y0);
  path.quadraticCurveTo(x1, y0, x1, y0 + r);
  path.lineTo(x1, y1 - r);
  path.quadraticCurveTo(x1, y1, x1 - r, y1);
  path.lineTo(x0 + r, y1);
  path.quadraticCurveTo(x0, y1, x0, y1 - r);
  path.lineTo(x0, y0 + r);
  path.quadraticCurveTo(x0, y0, x0 + r, y0);
  path.closePath();
  return path;
}

export function circleShape(radius, PathClass = THREE.Shape, cx = 0, cy = 0) {
  const path = new PathClass();
  path.absarc(cx, cy, Math.max(0.001, radius), 0, Math.PI * 2, false);
  path.closePath();
  return path;
}

export function extrudeShape(shape, depth, curveSegments = 8) {
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    curveSegments,
    bevelEnabled: false,
  });
}

/**
 * Volumen firmado (divergencia) de una geometría cerrada.
 * El signo indica la orientación de los triángulos.
 */
export function signedVolume(geometry) {
  const position = geometry?.attributes?.position;
  if (!position) return 0;

  const index = geometry.index;
  const count = index ? index.count : position.count;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cross = new THREE.Vector3();

  let volume = 0;

  for (let i = 0; i + 2 < count; i += 3) {
    const ia = index ? index.getX(i) : i;
    const ib = index ? index.getX(i + 1) : i + 1;
    const ic = index ? index.getX(i + 2) : i + 2;

    a.fromBufferAttribute(position, ia);
    b.fromBufferAttribute(position, ib);
    c.fromBufferAttribute(position, ic);

    volume += a.dot(cross.copy(b).cross(c)) / 6;
  }

  return volume;
}

/**
 * ExtrudeGeometry puede generar triángulos hacia dentro cuando la forma
 * 2D está espejada. Esta función garantiza que el volumen sea positivo.
 */
export function ensureOutwardWinding(geometry) {
  if (!geometry || signedVolume(geometry) >= 0) return geometry;

  const position = geometry.attributes.position;
  const index = geometry.index;

  if (index) {
    for (let i = 0; i + 2 < index.count; i += 3) {
      const b = index.getX(i + 1);
      index.setX(i + 1, index.getX(i + 2));
      index.setX(i + 2, b);
    }
    index.needsUpdate = true;
  } else if (position) {
    for (let i = 0; i + 2 < position.count; i += 3) {
      swapVertex(position, i + 1, i + 2);

      const normal = geometry.attributes.normal;
      if (normal) swapVertex(normal, i + 1, i + 2);

      const uv = geometry.attributes.uv;
      if (uv) swapVertex(uv, i + 1, i + 2);
    }

    position.needsUpdate = true;
    if (geometry.attributes.normal) geometry.attributes.normal.needsUpdate = true;
    if (geometry.attributes.uv) geometry.attributes.uv.needsUpdate = true;
  }

  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

function swapVertex(attribute, indexA, indexB) {
  const size = attribute.itemSize;
  for (let component = 0; component < size; component += 1) {
    const value = attribute.getComponent(indexA, component);
    attribute.setComponent(indexA, component, attribute.getComponent(indexB, component));
    attribute.setComponent(indexB, component, value);
  }
}


function countNonDegenerateTriangles(geometry) {
  const position = geometry.attributes.position;
  if (!position) return 0;

  const index = geometry.index;
  const count = index ? index.count : position.count;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  let triangles = 0;

  for (let i = 0; i + 2 < count; i += 3) {
    const ia = index ? index.getX(i) : i;
    const ib = index ? index.getX(i + 1) : i + 1;
    const ic = index ? index.getX(i + 2) : i + 2;

    a.fromBufferAttribute(position, ia);
    b.fromBufferAttribute(position, ib);
    c.fromBufferAttribute(position, ic);

    ab.subVectors(b, a);
    ac.subVectors(c, a);
    if (ab.cross(ac).lengthSq() > 1e-14) triangles += 1;
  }

  return triangles;
}

export function computeGroupStats(group) {
  group.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(group);
  const size = box.isEmpty() ? new THREE.Vector3() : box.getSize(new THREE.Vector3());

  let triangles = 0;
  let volumeMm3 = 0;

  group.traverse((object) => {
    if (!object.isMesh || !object.geometry) return;

    const geometry = object.geometry;
    const position = geometry.attributes.position;
    if (!position) return;

    triangles += countNonDegenerateTriangles(geometry);

    const determinant = Math.abs(object.matrixWorld.determinant());
    volumeMm3 += Math.abs(signedVolume(geometry)) * determinant;
  });

  const volumeCm3 = volumeMm3 / 1000;

  return {
    width: size.x,
    depth: size.y,
    height: size.z,
    triangles: Math.round(triangles),
    volume: volumeCm3,
    weight: volumeCm3 * PLA_DENSITY_G_PER_CM3,
  };
}

export function disposeGroup(group) {
  if (!group) return;

  const geometries = new Set();
  const materials = new Set();

  group.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) {
      const list = Array.isArray(object.material) ? object.material : [object.material];
      list.forEach((material) => materials.add(material));
    }
  });

  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
