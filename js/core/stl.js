import * as THREE from 'three';

/**
 * Exportador STL binario.
 *
 * - Unidades: milímetros.
 * - Eje Z hacia arriba (convención habitual en impresión 3D).
 * - Escribe una malla combinada con todos los meshes del grupo.
 */

export function createBinarySTL(root) {
  if (!root) throw new Error('No hay ningún modelo para exportar.');

  root.updateMatrixWorld(true);

  // Exportamos en el espacio local del modelo, no en el de la escena:
  // el visor rota el grupo para mostrarlo con Y arriba.
  const rootInverse = root.matrixWorld.clone().invert();
  const triangles = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const matrix = new THREE.Matrix4();

  root.traverse((object) => {
    if (!object.isMesh || !object.geometry) return;

    const geometry = object.geometry;
    const position = geometry.attributes.position;
    if (!position) return;

    const index = geometry.index;
    const count = index ? index.count : position.count;
    matrix.multiplyMatrices(rootInverse, object.matrixWorld);
    const flipWinding = matrix.determinant() < 0;

    for (let i = 0; i + 2 < count; i += 3) {
      const ia = index ? index.getX(i) : i;
      const ib = index ? index.getX(i + 1) : i + 1;
      const ic = index ? index.getX(i + 2) : i + 2;

      a.fromBufferAttribute(position, ia).applyMatrix4(matrix);
      b.fromBufferAttribute(position, ib).applyMatrix4(matrix);
      c.fromBufferAttribute(position, ic).applyMatrix4(matrix);

      ab.subVectors(b, a);
      ac.subVectors(c, a);
      normal.crossVectors(ab, ac);

      if (normal.lengthSq() < 1e-14) continue; // triángulo degenerado
      normal.normalize();

      if (flipWinding) {
        triangles.push(
          -normal.x,
          -normal.y,
          -normal.z,
          a.x,
          a.y,
          a.z,
          c.x,
          c.y,
          c.z,
          b.x,
          b.y,
          b.z,
        );
      } else {
        triangles.push(
          normal.x,
          normal.y,
          normal.z,
          a.x,
          a.y,
          a.z,
          b.x,
          b.y,
          b.z,
          c.x,
          c.y,
          c.z,
        );
      }
    }
  });

  const triangleCount = triangles.length / 12;
  if (triangleCount === 0) {
    throw new Error('El modelo no contiene triángulos exportables.');
  }

  const buffer = new ArrayBuffer(84 + triangleCount * 50);
  const view = new DataView(buffer);
  const header = 'Trazo3D - STL binario - unidades: mm - Z arriba';
  const headerLength = Math.min(header.length, 80);

  for (let i = 0; i < headerLength; i += 1) {
    view.setUint8(i, header.charCodeAt(i));
  }

  view.setUint32(80, triangleCount, true);

  let offset = 84;
  for (let i = 0; i < triangles.length; i += 12) {
    for (let component = 0; component < 12; component += 1) {
      view.setFloat32(offset, triangles[i + component], true);
      offset += 4;
    }
    view.setUint16(offset, 0, true);
    offset += 2;
  }

  return buffer;
}

export function downloadSTL(root, filename) {
  const buffer = createBinarySTL(root);
  const blob = new Blob([buffer], { type: 'model/stl' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function makeStlFilename(prefix, text) {
  const slug = String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);

  const date = new Date().toISOString().slice(0, 10);
  const base = slug ? `${prefix || 'modelo'}-${slug}` : prefix || 'modelo';
  return `${base}-${date}.stl`;
}
