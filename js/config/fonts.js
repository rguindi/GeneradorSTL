/**
 * Catálogo de tipografías incluidas en la aplicación.
 *
 * Todas las fuentes son OFL y se sirven localmente desde /assets/fonts,
 * por lo que la app funciona sin conexión y sin depender de CDNs.
 *
 * Para añadir una fuente:
 *   1. Copia el .ttf en assets/fonts
 *   2. Añade una entrada aquí con un id único
 *   3. Añade su licencia a assets/fonts/LICENSES.md
 */

export const FONTS = [
  {
    id: 'anton',
    name: 'Anton',
    file: 'assets/fonts/Anton-Regular.ttf',
    style: 'Impacto',
    fallback: 'Impact, Haettenschweiler, sans-serif',
  },
  {
    id: 'bebas-neue',
    name: 'Bebas Neue',
    file: 'assets/fonts/BebasNeue-Regular.ttf',
    style: 'Condensada',
    fallback: 'Oswald, Impact, sans-serif',
  },
  {
    id: 'oswald',
    name: 'Oswald',
    file: 'assets/fonts/Oswald-SemiBold.ttf',
    style: 'Condensada',
    fallback: 'Arial Narrow, sans-serif',
  },
  {
    id: 'montserrat',
    name: 'Montserrat',
    file: 'assets/fonts/Montserrat-ExtraBold.ttf',
    style: 'Geométrica',
    fallback: 'Arial, sans-serif',
  },
  {
    id: 'playfair-display',
    name: 'Playfair',
    file: 'assets/fonts/PlayfairDisplay-Bold.ttf',
    style: 'Serif elegante',
    fallback: 'Georgia, serif',
  },
  {
    id: 'cinzel',
    name: 'Cinzel',
    file: 'assets/fonts/Cinzel-Bold.ttf',
    style: 'Clásica',
    fallback: 'Times New Roman, serif',
  },
  {
    id: 'lobster',
    name: 'Lobster',
    file: 'assets/fonts/Lobster-Regular.ttf',
    style: 'Script',
    fallback: 'cursive',
  },
  {
    id: 'pacifico',
    name: 'Pacifico',
    file: 'assets/fonts/Pacifico-Regular.ttf',
    style: 'Script',
    fallback: 'cursive',
  },
  {
    id: 'great-vibes',
    name: 'Great Vibes',
    file: 'assets/fonts/GreatVibes-Regular.ttf',
    style: 'Caligráfica',
    fallback: 'cursive',
  },
  {
    id: 'press-start-2p',
    name: 'Press Start',
    file: 'assets/fonts/PressStart2P-Regular.ttf',
    style: 'Píxel',
    fallback: 'monospace',
  },
];

export const DEFAULT_FONT_ID = 'anton';

export function getFontById(id) {
  return FONTS.find((font) => font.id === id) ?? FONTS[0];
}

export function getPreviewFamily(font) {
  return `trazo-preview-${font.id}`;
}
