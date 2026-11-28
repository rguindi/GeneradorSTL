import { stampModel } from './stamp.js';
import { handleModel } from './handle.js';

/**
 * Registro de generadores disponibles.
 *
 * Contrato de un modelo:
 * {
 *   id: string,
 *   name: string,
 *   shortName: string,
 *   description: string,
 *   icon: string,
 *   filePrefix: string,
 *   controls: Control[],
 *   build(context): { group: THREE.Group, stats: object, meta?: object },
 *   badge?(settings): string|null,
 *   usesText?: boolean   // false oculta los controles de texto y tipografía
 * }
 *
 * El contexto de build incluye:
 *   font, text, textSize, letterSpacing, lineHeight, settings
 * (font y text son null cuando usesText es false)
 *
 * El grupo devuelto debe estar en espacio Z-arriba, con la base en z = 0.
 */
export const MODELS = [stampModel, handleModel];

/** Modelos previstos para futuras versiones (se muestran deshabilitados). */
export const UPCOMING_MODELS = [
  {
    id: 'keychain',
    name: 'Llavero',
    description: 'Placa con texto y anilla de sujeción.',
    icon: 'keychain',
  },
  {
    id: 'bookmark',
    name: 'Marcapáginas',
    description: 'Tira fina con texto en relieve.',
    icon: 'bookmark',
  },
];

export function getModelById(id) {
  return MODELS.find((model) => model.id === id) ?? MODELS[0];
}
