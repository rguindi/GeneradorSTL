import * as THREE from 'three';

/**
 * Convierte un texto en un conjunto de THREE.Shape (con sus agujeros)
 * listas para extruir. Es el corazón tipográfico de la aplicación y no
 * depende de ningún modelo concreto.
 *
 * El texto se compone glifo a glifo para poder aplicar kerning, espaciado
 * entre letras y saltos de línea. Cada glifo se analiza por separado para
 * clasificar correctamente sus contornos (letra / agujero).
 */

const CURVE_SAMPLES = 8; // muestras por curva Bézier para calcular contornos
const MIN_CONTOUR_POINTS = 3;

/**
 * @param {object} font Fuente ya parseada por opentype.js
 * @param {string} text Texto original
 * @param {object} options
 * @param {number} options.size Tamaño del texto en mm
 * @param {number} options.letterSpacing Espaciado extra en mm
 * @param {number} options.lineHeight Múltiplo del tamaño para el interlineado
 * @param {boolean} options.mirror Espeja el texto horizontalmente
 * @returns {{shapes: THREE.Shape[], width: number, height: number, lineCount: number, glyphCount: number}|null}
 */
export function createTextShapes(font, text, options = {}) {
  const size = Number(options.size) || 18;
  const letterSpacing = Number(options.letterSpacing) || 0;
  const lineHeight = Math.max(0.5, Number(options.lineHeight) || 1.05);
  const mirror = Boolean(options.mirror);

  const normalized = String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, '    ');

  const lines = normalized.split('\n');
  const glyphGroups = [];
  let glyphCount = 0;

  const scale = size / font.unitsPerEm;
  const lineStep = size * lineHeight;

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    // Los espacios finales no deben descentrar la línea.
    const line = lines[lineIndex].replace(/[ \u00a0]+$/u, '');
    const characters = Array.from(line);
    if (characters.length === 0) continue;

    const glyphs = characters.map((character) => font.charToGlyph(character));
    const advances = new Array(glyphs.length);

    let lineWidth = 0;
    for (let index = 0; index < glyphs.length; index += 1) {
      const glyph = glyphs[index];
      const advance = (glyph.advanceWidth ?? font.unitsPerEm * 0.5) * scale;
      const kerning =
        index > 0 ? getKerning(font, glyphs[index - 1], glyph) * scale : 0;

      advances[index] = advance + kerning;
      lineWidth += advances[index];
    }

    lineWidth += letterSpacing * Math.max(0, glyphs.length - 1);

    let cursorX = -lineWidth / 2;
    // opentype.js devuelve las coordenadas con el eje Y hacia abajo.
    const baseline = lineIndex * lineStep;

    for (let index = 0; index < glyphs.length; index += 1) {
      const glyph = glyphs[index];

      if (glyph?.path?.commands?.length) {
        const path = glyph.getPath(cursorX, baseline, size);
        const glyphContours = pathToContours(path);
        if (glyphContours.length) {
          // Cada glifo se clasifica por separado: así los contornos de una
          // letra script que se solapa con la siguiente no se confunden.
          glyphGroups.push(glyphContours);
          glyphCount += 1;
        }
      }

      cursorX += advances[index];
      if (index < glyphs.length - 1) cursorX += letterSpacing;
    }
  }

  if (glyphGroups.length === 0) return null;

  const rawBounds = boundsOfContours(glyphGroups.flat());

  // Pasamos de un sistema y-abajo a y-arriba y centramos la tinta del texto.
  const flippedMinY = -rawBounds.maxY;
  const flippedMaxY = -rawBounds.minY;
  const centerX = (rawBounds.minX + rawBounds.maxX) / 2;
  const centerY = (flippedMinY + flippedMaxY) / 2;

  const mapPoint = (x, y) => {
    let mappedX = x - centerX;
    const mappedY = -y - centerY;
    if (mirror) mappedX = -mappedX;
    return [mappedX, mappedY];
  };

  const shapes = glyphGroups.flatMap((group) => buildShapes(group, mapPoint));

  return {
    shapes,
    width: rawBounds.maxX - rawBounds.minX,
    height: flippedMaxY - flippedMinY,
    lineCount: lines.filter((line) => line.trim().length > 0).length,
    glyphCount,
  };
}

function getKerning(font, leftGlyph, rightGlyph) {
  if (!leftGlyph || !rightGlyph || typeof font.getKerningValue !== 'function') {
    return 0;
  }

  try {
    return font.getKerningValue(leftGlyph, rightGlyph) || 0;
  } catch {
    return 0;
  }
}

function pathToContours(path) {
  const contours = [];
  let current = null;
  let cursor = { x: 0, y: 0 };
  let start = { x: 0, y: 0 };

  for (const command of path.commands) {
    if (command.type === 'M') {
      current = { commands: [], samples: [] };
      current.commands.push({ type: 'M', x: command.x, y: command.y });
      current.samples.push([command.x, command.y]);
      cursor = { x: command.x, y: command.y };
      start = { x: command.x, y: command.y };
      contours.push(current);
      continue;
    }

    if (!current) continue;

    if (command.type === 'L') {
      current.commands.push({ type: 'L', x: command.x, y: command.y });
      current.samples.push([command.x, command.y]);
      cursor = { x: command.x, y: command.y };
    } else if (command.type === 'Q') {
      current.commands.push({
        type: 'Q',
        x1: command.x1,
        y1: command.y1,
        x: command.x,
        y: command.y,
      });
      sampleQuadratic(
        cursor.x,
        cursor.y,
        command.x1,
        command.y1,
        command.x,
        command.y,
        current.samples,
      );
      cursor = { x: command.x, y: command.y };
    } else if (command.type === 'C') {
      current.commands.push({
        type: 'C',
        x1: command.x1,
        y1: command.y1,
        x2: command.x2,
        y2: command.y2,
        x: command.x,
        y: command.y,
      });
      sampleCubic(
        cursor.x,
        cursor.y,
        command.x1,
        command.y1,
        command.x2,
        command.y2,
        command.x,
        command.y,
        current.samples,
      );
      cursor = { x: command.x, y: command.y };
    } else if (command.type === 'Z') {
      current.commands.push({ type: 'Z' });
      cursor = { x: start.x, y: start.y };
    }
  }

  return contours.filter((contour) => contour.samples.length >= MIN_CONTOUR_POINTS);
}

function sampleQuadratic(x0, y0, x1, y1, x2, y2, out) {
  for (let step = 1; step <= CURVE_SAMPLES; step += 1) {
    const t = step / CURVE_SAMPLES;
    const oneMinusT = 1 - t;
    const x =
      oneMinusT * oneMinusT * x0 + 2 * oneMinusT * t * x1 + t * t * x2;
    const y =
      oneMinusT * oneMinusT * y0 + 2 * oneMinusT * t * y1 + t * t * y2;
    out.push([x, y]);
  }
}

function sampleCubic(x0, y0, x1, y1, x2, y2, x3, y3, out) {
  for (let step = 1; step <= CURVE_SAMPLES; step += 1) {
    const t = step / CURVE_SAMPLES;
    const oneMinusT = 1 - t;
    const a = oneMinusT * oneMinusT * oneMinusT;
    const b = 3 * oneMinusT * oneMinusT * t;
    const c = 3 * oneMinusT * t * t;
    const d = t * t * t;
    out.push([
      a * x0 + b * x1 + c * x2 + d * x3,
      a * y0 + b * y1 + c * y2 + d * y3,
    ]);
  }
}

function boundsOfContours(contours) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const contour of contours) {
    for (const [x, y] of contour.samples) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }

  return { minX, minY, maxX, maxY };
}

function buildShapes(contours, mapPoint) {
  const annotated = contours.map((contour) => ({
    ...contour,
    area: Math.abs(polygonArea(contour.samples)),
    depth: 0,
    holes: [],
  }));

  // Profundidad de anidamiento: par = contorno exterior, impar = agujero.
  for (let index = 0; index < annotated.length; index += 1) {
    const contour = annotated[index];
    const probe = contour.samples[0];

    for (let otherIndex = 0; otherIndex < annotated.length; otherIndex += 1) {
      if (otherIndex === index) continue;
      if (pointInPolygon(probe, annotated[otherIndex].samples)) {
        contour.depth += 1;
      }
    }
  }

  const outers = annotated.filter((contour) => contour.depth % 2 === 0);
  const holes = annotated.filter((contour) => contour.depth % 2 === 1);

  for (const hole of holes) {
    let bestOuter = null;

    for (const outer of outers) {
      if (!pointInPolygon(hole.samples[0], outer.samples)) continue;
      if (!bestOuter || outer.area < bestOuter.area) bestOuter = outer;
    }

    if (bestOuter) {
      bestOuter.holes.push(hole);
    } else {
      // Caso defensivo: un contorno "impar" sin padre se trata como exterior.
      outers.push(hole);
    }
  }

  return outers.map((outer) => {
    const shape = new THREE.Shape();
    applyCommands(shape, outer.commands, mapPoint);

    for (const hole of outer.holes) {
      const path = new THREE.Path();
      applyCommands(path, hole.commands, mapPoint);
      shape.holes.push(path);
    }

    return shape;
  });
}

function applyCommands(path, commands, mapPoint) {
  for (const command of commands) {
    if (command.type === 'M') {
      const [x, y] = mapPoint(command.x, command.y);
      path.moveTo(x, y);
    } else if (command.type === 'L') {
      const [x, y] = mapPoint(command.x, command.y);
      path.lineTo(x, y);
    } else if (command.type === 'Q') {
      const [cx, cy] = mapPoint(command.x1, command.y1);
      const [x, y] = mapPoint(command.x, command.y);
      path.quadraticCurveTo(cx, cy, x, y);
    } else if (command.type === 'C') {
      const [c1x, c1y] = mapPoint(command.x1, command.y1);
      const [c2x, c2y] = mapPoint(command.x2, command.y2);
      const [x, y] = mapPoint(command.x, command.y);
      path.bezierCurveTo(c1x, c1y, c2x, c2y, x, y);
    } else if (command.type === 'Z') {
      path.closePath();
    }
  }
}

function polygonArea(points) {
  let area = 0;
  for (let index = 0; index < points.length; index += 1) {
    const [x1, y1] = points[index];
    const [x2, y2] = points[(index + 1) % points.length];
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

function pointInPolygon([x, y], points) {
  let inside = false;

  for (let index = 0, previous = points.length - 1; index < points.length; previous = index, index += 1) {
    const [xi, yi] = points[index];
    const [xj, yj] = points[previous];

    const intersects =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;

    if (intersects) inside = !inside;
  }

  return inside;
}
