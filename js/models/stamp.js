import * as THREE from 'three';
import { createTextShapes } from '../core/textShapes.js';
import { UserError } from '../core/errors.js';
import {
  circleShape,
  clamp,
  computeGroupStats,
  ensureOutwardWinding,
  extrudeShape,
  roundedRectShape,
} from '../core/geometry.js';
import { MOUNT, MOUNT_HOLE_DEPTH, MOUNT_MIN_BASE } from '../config/mount.js';

const MATERIAL_COLOR = 0xdb7c34;

/**
 * Sello de estampado.
 *
 * Diseño: una placa base con un texto en relieve. El texto se espeja por
 * defecto para que, al presionarlo contra el material, se lea correctamente.
 * Opcionalmente se añade un marco perimetral.
 */
export const stampModel = {
  id: 'stamp',
  name: 'Sello de estampado',
  shortName: 'Sello',
  description: 'Placa con texto en relieve, lista para estampar.',
  icon: 'stamp',
  filePrefix: 'sello',

  controls: [
    {
      key: 'shape',
      label: 'Forma de la base',
      type: 'select',
      default: 'rounded',
      options: [
        { value: 'rounded', label: 'Rectángulo redondeado' },
        { value: 'circle', label: 'Círculo' },
      ],
    },
    {
      key: 'baseThickness',
      label: 'Grosor de la base',
      type: 'range',
      min: 2,
      max: 8,
      step: 0.5,
      default: 3,
      unit: 'mm',
      help: 'Una base más gruesa es más resistente y fácil de sujetar.',
    },
    {
      key: 'reliefHeight',
      label: 'Altura del relieve',
      type: 'range',
      min: 0.6,
      max: 4,
      step: 0.2,
      default: 1.6,
      unit: 'mm',
      help: 'Altura del texto y del marco por encima de la base.',
    },
    {
      key: 'margin',
      label: 'Margen alrededor del texto',
      type: 'range',
      min: 2,
      max: 20,
      step: 0.5,
      default: 6,
      unit: 'mm',
    },
    {
      key: 'cornerRadius',
      label: 'Radio de las esquinas',
      type: 'range',
      min: 0,
      max: 15,
      step: 0.5,
      default: 5,
      unit: 'mm',
      visibleWhen: (settings) => settings.shape !== 'circle',
    },
    {
      key: 'mirror',
      label: 'Espejar el texto',
      type: 'toggle',
      default: true,
      help: 'Actívalo para que el sello se lea bien al estampar. Desactívalo si solo quieres una placa decorativa.',
    },
    {
      key: 'frame',
      label: 'Marco perimetral',
      type: 'toggle',
      default: false,
      help: 'Añade un borde en relieve alrededor del texto.',
    },
    {
      key: 'frameWidth',
      label: 'Grosor del marco',
      type: 'range',
      min: 1.2,
      max: 4,
      step: 0.2,
      default: 2.2,
      unit: 'mm',
      visibleWhen: (settings) => Boolean(settings.frame),
    },
    {
      key: 'mount',
      label: 'Alojamiento para mango',
      type: 'toggle',
      default: false,
      help: 'Añade dos alojamientos en la cara inferior para encajar un mango. La base se engrosa automáticamente.',
    },
    {
      key: 'mountClearance',
      label: 'Holgura del alojamiento',
      type: 'range',
      min: 0.1,
      max: 0.6,
      step: 0.05,
      default: MOUNT.clearance,
      unit: 'mm',
      help: 'Espacio extra entre la espiga y el alojamiento. Con 0,3 mm encaja sin forzar; si queda muy suelto, redúcelo.',
      visibleWhen: (settings) => Boolean(settings.mount),
    },
  ],

  usesText: true,

  build({ font, text, textSize, letterSpacing, lineHeight, settings }) {
    const textData = createTextShapes(font, text, {
      size: textSize,
      letterSpacing,
      lineHeight,
      mirror: Boolean(settings.mirror),
    });

    if (!textData) {
      throw new UserError('Escribe al menos una letra visible para crear el sello.');
    }

    const mount = Boolean(settings.mount);
    const clearance = clamp(Number(settings.mountClearance) || MOUNT.clearance, 0.05, 1);
    const holeRadius = MOUNT.pegDiameter / 2 + clearance / 2;
    const mountX = [-MOUNT.spacing / 2, MOUNT.spacing / 2];

    const requestedBase = clamp(Number(settings.baseThickness) || 3, 1, 20);
    const baseThickness = mount ? Math.max(requestedBase, MOUNT_MIN_BASE) : requestedBase;
    const reliefHeight = clamp(Number(settings.reliefHeight) || 1.6, 0.4, 10);
    const margin = clamp(Number(settings.margin) || 6, 0, 50);
    const frameWidth = clamp(Number(settings.frameWidth) || 2.2, 0.8, 10);
    const shapeType = settings.shape === 'circle' ? 'circle' : 'rounded';

    // El texto se hunde ligeramente en la base para que ambas piezas
    // se fusionen al laminar (evita caras coplanares).
    const sink = Math.min(0.4, baseThickness * 0.15, reliefHeight * 0.35);
    const reliefDepth = reliefHeight + sink;

    let plateWidth;
    let plateHeight;
    let plateShape;
    let frameShape = null;

    if (shapeType === 'circle') {
      const diameter = Math.max(30, Math.hypot(textData.width, textData.height) + margin * 2);
      const radius = diameter / 2;
      plateWidth = diameter;
      plateHeight = diameter;
      plateShape = circleShape(radius);

      if (settings.frame) {
        const outerRadius = radius - 1.2;
        const innerRadius = outerRadius - frameWidth;

        if (innerRadius > 3) {
          frameShape = circleShape(outerRadius);
          frameShape.holes.push(circleShape(innerRadius, THREE.Path));
        }
      }
    } else {
      plateWidth = Math.max(24, textData.width + margin * 2);
      plateHeight = Math.max(16, textData.height + margin * 2);
      const cornerRadius = clamp(
        Number(settings.cornerRadius) || 0,
        0,
        Math.min(plateWidth, plateHeight) / 2 - 0.1,
      );

      plateShape = roundedRectShape(plateWidth, plateHeight, cornerRadius);

      if (settings.frame) {
        const inset = 1.2;
        const outerWidth = plateWidth - inset * 2;
        const outerHeight = plateHeight - inset * 2;
        const innerWidth = outerWidth - frameWidth * 2;
        const innerHeight = outerHeight - frameWidth * 2;

        if (innerWidth > 4 && innerHeight > 4) {
          const outerRadius = Math.max(0, cornerRadius - inset);
          frameShape = roundedRectShape(outerWidth, outerHeight, outerRadius);
          frameShape.holes.push(
            roundedRectShape(
              innerWidth,
              innerHeight,
              Math.max(0, outerRadius - frameWidth),
              THREE.Path,
            ),
          );
        }
      }
    }

    // Alojamientos ciegos desde la cara inferior: se perforan en la base y
    // se cierran con un tapón que deja la cara superior lisa.
    if (mount) {
      for (const x of mountX) {
        plateShape.holes.push(circleShape(holeRadius, THREE.Path, x, 0));
      }
    }

    const group = new THREE.Group();
    group.name = 'Sello de estampado';
    group.userData = {
      modelId: 'stamp',
      mirrored: Boolean(settings.mirror),
    };

    const material = new THREE.MeshStandardMaterial({
      name: 'Sello',
      color: MATERIAL_COLOR,
      roughness: 0.54,
      metalness: 0.03,
      envMapIntensity: 0.65,
    });

    const addMesh = (geometry, z) => {
      ensureOutwardWinding(geometry);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.z = z;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };

    // Base
    addMesh(extrudeShape(plateShape, baseThickness, 12), 0);

    if (mount) {
      for (const x of mountX) {
        addMesh(
          extrudeShape(
            circleShape(holeRadius + 0.05, THREE.Shape, x, 0),
            baseThickness - MOUNT_HOLE_DEPTH,
            24,
          ),
          MOUNT_HOLE_DEPTH,
        );
      }
    }

    // Texto en relieve
    const textGroup = new THREE.Group();
    textGroup.name = 'Texto';
    for (const shape of textData.shapes) {
      const geometry = extrudeShape(shape, reliefDepth, 8);
      ensureOutwardWinding(geometry);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.z = baseThickness - sink;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      textGroup.add(mesh);
    }
    group.add(textGroup);

    // Marco opcional
    if (frameShape) {
      const geometry = extrudeShape(frameShape, reliefDepth, 10);
      ensureOutwardWinding(geometry);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.z = baseThickness - sink;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    const stats = computeGroupStats(group);

    return {
      group,
      stats,
      meta: {
        shape: shapeType,
        plateWidth,
        plateHeight,
        baseThickness,
        reliefHeight,
        frame: Boolean(frameShape),
        mirrored: Boolean(settings.mirror),
        mount,
      },
    };
  },

  badge(settings) {
    const text = settings.mirror
      ? 'Texto espejado · listo para estampar'
      : 'Texto sin espejar · placa decorativa';
    return settings.mount ? `${text} · con alojamiento para mango` : text;
  },
};
