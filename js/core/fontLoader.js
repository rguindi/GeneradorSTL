import { parse } from '../../vendor/opentype.module.js';
import { FONTS, getPreviewFamily } from '../config/fonts.js';

/**
 * Carga y cachea las fuentes con opentype.js.
 * La misma fuente se usa para generar la geometría y, a través de FontFace,
 * para previsualizar los estilos en el selector.
 */

const parsedFonts = new Map(); // id -> Promise<opentype.Font>
const previewFaces = new Map(); // id -> Promise<boolean>

export function loadFont(fontDef) {
  if (!fontDef) {
    return Promise.reject(new Error('Tipografía no válida.'));
  }

  if (!parsedFonts.has(fontDef.id)) {
    const promise = fetch(fontDef.file)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`No se pudo descargar la fuente ${fontDef.name} (${response.status}).`);
        }
        return response.arrayBuffer();
      })
      .then((buffer) => parse(buffer))
      .catch((error) => {
        parsedFonts.delete(fontDef.id);
        throw error;
      });

    parsedFonts.set(fontDef.id, promise);
  }

  return parsedFonts.get(fontDef.id);
}

/**
 * Registra cada TTF como FontFace para poder mostrar muestras reales
 * en el selector de tipografías. Si una fuente falla, se usa el fallback CSS.
 */
export function registerPreviewFonts() {
  return Promise.all(
    FONTS.map((font) => {
      if (previewFaces.has(font.id)) return previewFaces.get(font.id);

      const promise = (async () => {
        if (typeof FontFace === 'undefined' || !document.fonts) return false;

        try {
          const face = new FontFace(getPreviewFamily(font), `url("${font.file}")`);
          await face.load();
          document.fonts.add(face);
          return true;
        } catch (error) {
          console.warn(`No se pudo registrar la vista previa de ${font.name}`, error);
          return false;
        }
      })();

      previewFaces.set(font.id, promise);
      return promise;
    }),
  );
}

export function isPreviewFontReady(fontId) {
  const promise = previewFaces.get(fontId);
  return promise ? promise : Promise.resolve(false);
}
