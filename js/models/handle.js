import * as THREE from 'three';
import { circleShape, clamp, computeGroupStats, ensureOutwardWinding, extrudeShape } from '../core/geometry.js';
import { MOUNT } from '../config/mount.js';

const MATERIAL_COLOR = 0x8a94a6;
const LATHE_SEGMENTS = 72;
const ARC_STEPS = 12;

/**
 * Mango para sellos.
 *
 * Se genera en orientación de impresión: el cuerpo apoyado en la cama y las
 * espigas hacia arriba. Así no hay voladizos ni hacen falta soportes. Al usarlo,
 * se engancha en la cara posterior del sello (el lado de los alojamientos).
 */
export const handleModel = {
  id: 'handle',
  name: 'Mango',
  shortName: 'Mango',
  description: 'Mango con dos espigas que encajan en cualquier sello con alojamiento.',
  icon: 'handle',
  filePrefix: 'mango',
  usesText: false,

  controls: [
    {
      key: 'gripDiameter',
      label: 'Diámetro del mango',
      type: 'range',
      min: 18,
      max: 40,
      step: 1,
      default: 26,
      unit: 'mm',
    },
    {
      key: 'gripHeight',
      label: 'Altura del mango',
      type: 'range',
      min: 20,
      max: 80,
      step: 1,
      default: 35,
      unit: 'mm',
    },
  ],

  build({ settings }) {
    const radius = clamp(Number(settings.gripDiameter) || 26, 18, 40) / 2;
    const height = clamp(Number(settings.gripHeight) || 35, 20, 80);
    const pegLength = MOUNT.pegLength;
    const pegRadius = MOUNT.pegDiameter / 2;
    const sink = 0.4;
    // El redondeo va en la cara de unión (arriba al imprimir), nunca en la cama.
    const topRound = Math.min(4, radius * 0.35);

    const group = new THREE.Group();
    group.name = 'Mango';
    group.userData = { modelId: 'handle' };

    const material = new THREE.MeshStandardMaterial({
      name: 'Mango',
      color: MATERIAL_COLOR,
      roughness: 0.5,
      metalness: 0.05,
      envMapIntensity: 0.65,
    });

    const addMesh = (geometry) => {
      ensureOutwardWinding(geometry);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    };

    // Cuerpo: perfil de revolución apoyado en z = 0, con el borde de la cara
    // de unión redondeado. LatheGeometry gira alrededor de Y; lo pasamos a Z.
    const profile = [new THREE.Vector2(0, 0), new THREE.Vector2(radius, 0)];
    const arcCenterY = height - topRound;
    profile.push(new THREE.Vector2(radius, arcCenterY));
    for (let step = 1; step <= ARC_STEPS; step += 1) {
      const angle = (step / ARC_STEPS) * (Math.PI / 2);
      profile.push(
        new THREE.Vector2(
          radius - topRound + topRound * Math.cos(angle),
          arcCenterY + topRound * Math.sin(angle),
        ),
      );
    }
    profile.push(new THREE.Vector2(0, height));

    const body = new THREE.LatheGeometry(profile, LATHE_SEGMENTS);
    body.rotateX(Math.PI / 2);
    addMesh(body);

    // Espigas: salen de la cara de unión hacia arriba, sin voladizos.
    for (const x of [-MOUNT.spacing / 2, MOUNT.spacing / 2]) {
      const peg = extrudeShape(circleShape(pegRadius, THREE.Shape, x, 0), pegLength + sink, 24);
      peg.translate(0, 0, height - sink);
      addMesh(peg);
    }

    const stats = computeGroupStats(group);

    return {
      group,
      stats,
      meta: { gripDiameter: radius * 2, gripHeight: height },
    };
  },

  badge() {
    return 'Imprime con el cuerpo en la cama y las espigas hacia arriba · sin soportes';
  },
};
