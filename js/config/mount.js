/**
 * Sistema de encaje estándar entre sellos y mangos.
 *
 * Todos los sellos llevan dos alojamientos en la cara inferior, siempre a la
 * misma distancia entre centros, y todos los mangos llevan dos espigas con
 * esas mismas medidas. Así un mango sirve para cualquier sello.
 *
 * Dos espigas (en lugar de una) impiden que el mango gire.
 */

export const MOUNT = {
  pegDiameter: 6,
  pegLength: 5,
  spacing: 12,
  /** Holgura diametral por defecto del alojamiento (mm). Permite encajar sin forzar. */
  clearance: 0.3,
  /** Espacio libre al fondo del alojamiento, para que la espiga no toque la base. */
  holeTipGap: 0.5,
  /** Grosor mínimo de material sobre el alojamiento, para cerrar el sello. */
  floorThickness: 1.2,
};

export const MOUNT_HOLE_DEPTH = MOUNT.pegLength + MOUNT.holeTipGap;
export const MOUNT_MIN_BASE = MOUNT_HOLE_DEPTH + MOUNT.floorThickness;
