/**
 * Ajustes compartidos por todos los modelos: afectan a cómo se compone
 * el texto antes de pasárselo a cada generador.
 */

export const TEXT_CONTROLS = [
  {
    key: 'textSize',
    label: 'Tamaño del texto',
    type: 'range',
    min: 5,
    max: 40,
    step: 0.5,
    default: 18,
    unit: 'mm',
    help: 'Altura de la tipografía (cuerpo de la letra).',
  },
  {
    key: 'letterSpacing',
    label: 'Espaciado entre letras',
    type: 'range',
    min: -2,
    max: 8,
    step: 0.1,
    default: 0.4,
    unit: 'mm',
  },
  {
    key: 'lineHeight',
    label: 'Interlineado',
    type: 'range',
    min: 0.75,
    max: 2,
    step: 0.05,
    default: 1.05,
    unit: '×',
    help: 'Distancia entre líneas, en múltiplos del tamaño de texto.',
  },
];
