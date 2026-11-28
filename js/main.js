import { DEFAULT_FONT_ID, FONTS, getFontById, getPreviewFamily } from './config/fonts.js';
import { TEXT_CONTROLS } from './config/textControls.js';
import { MODELS, UPCOMING_MODELS, getModelById } from './models/index.js';
import { loadFont, registerPreviewFonts } from './core/fontLoader.js';
import { disposeGroup } from './core/geometry.js';
import { downloadSTL, makeStlFilename } from './core/stl.js';
import { UserError } from './core/errors.js';
import { Viewer } from './ui/viewer.js';
import { icon } from './ui/icons.js';
import { toast } from './ui/toast.js';
import {
  getDefaultSettings,
  normalizeSettings,
  refreshControlVisibility,
  renderControls,
} from './ui/controls.js';

const STORAGE_KEY = 'trazo3d.state.v1';
const DEFAULT_TEXT = 'HOLA';
const MAX_TEXT_LENGTH = 48;

const $ = (id) => document.getElementById(id);

const dom = {
  textSection: $('text-section'),
  fontSection: $('font-section'),
  textInput: $('text-input'),
  charCount: $('char-count'),
  presets: $('presets'),
  textControls: $('text-controls'),
  fontGrid: $('font-grid'),
  fontCount: $('font-count'),
  modelGrid: $('model-grid'),
  modelDescription: $('model-description'),
  settingsContainer: $('model-settings'),
  settingsHint: $('settings-hint'),
  resetSettings: $('reset-settings'),
  viewport: $('viewport'),
  stage: $('stage'),
  stageEmpty: $('stage-empty'),
  emptyTitle: $('empty-title'),
  emptyText: $('empty-text'),
  stageLoading: $('stage-loading'),
  stats: $('stats'),
  statSize: $('stat-size'),
  statTriangles: $('stat-triangles'),
  statVolume: $('stat-volume'),
  statWeight: $('stat-weight'),
  modelBadge: $('model-badge'),
  download: $('download-btn'),
  downloadLabel: $('download-label'),
  viewReset: $('view-reset'),
  viewTop: $('view-top'),
  viewRotate: $('view-rotate'),
  viewWireframe: $('view-wireframe'),
  viewGrid: $('view-grid'),
  helpButton: $('help-btn'),
  helpDialog: $('help-dialog'),
  helpClose: $('help-close'),
};

let state = loadState();
let viewer = null;
let currentModelGroup = null;
let currentStats = null;
let currentMeta = null;
let generationToken = 0;
let debounceTimer = null;
let saveTimer = null;

init();

function init() {
  if (window.location.protocol === 'file:') {
    showFatal(
      'Abre la app con un servidor local',
      'Los módulos y las tipografías necesitan servirse por HTTP. Ejecuta «python3 -m http.server 8000» en la carpeta del proyecto y visita http://localhost:8000',
    );
    return;
  }

  buildFontGrid();
  buildModelGrid();
  renderTextControls();
  renderModelSettings();
  syncTextInput();
  bindEvents();

  try {
    viewer = new Viewer(dom.viewport);
  } catch (error) {
    console.error(error);
    showFatal(
      'No se pudo iniciar la vista 3D',
      'Tu navegador no ha podido crear un contexto WebGL. Prueba con Chrome, Edge o Firefox actualizados y comprueba que la aceleración gráfica está activada.',
    );
    return;
  }

  viewer.onAutoRotateChange = (enabled) => {
    state.view.autoRotate = enabled;
    updateViewButtons();
  };
  viewer.setGridVisible(state.view.grid);
  viewer.setAutoRotate(state.view.autoRotate);
  updateViewButtons();

  registerPreviewFonts().catch((error) => {
    console.warn('No se pudieron registrar todas las vistas previas de fuentes.', error);
  });

  generateNow();
}

/* -------------------------------------------------------------------------- */
/* Estado                                                                      */
/* -------------------------------------------------------------------------- */

function createDefaultState() {
  const settings = {};
  for (const model of MODELS) {
    settings[model.id] = getDefaultSettings(model.controls);
  }

  return {
    text: DEFAULT_TEXT,
    fontId: DEFAULT_FONT_ID,
    modelId: MODELS[0].id,
    textSize: 18,
    letterSpacing: 0.4,
    lineHeight: 1.05,
    settings,
    view: {
      autoRotate: false,
      wireframe: false,
      grid: true,
    },
  };
}

function loadState() {
  const defaults = createDefaultState();
  let saved = {};

  try {
    saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    saved = {};
  }

  const state = {
    ...defaults,
    text:
      typeof saved.text === 'string'
        ? saved.text.slice(0, MAX_TEXT_LENGTH)
        : defaults.text,
    fontId: FONTS.some((font) => font.id === saved.fontId)
      ? saved.fontId
      : defaults.fontId,
    modelId: MODELS.some((model) => model.id === saved.modelId)
      ? saved.modelId
      : defaults.modelId,
    textSize: clampNumber(saved.textSize, 5, 40, defaults.textSize),
    letterSpacing: clampNumber(saved.letterSpacing, -2, 8, defaults.letterSpacing),
    lineHeight: clampNumber(saved.lineHeight, 0.75, 2, defaults.lineHeight),
    settings: {},
    view: {
      autoRotate: false,
      wireframe: Boolean(saved.view?.wireframe),
      grid: saved.view?.grid !== false,
    },
  };

  for (const model of MODELS) {
    state.settings[model.id] = normalizeSettings(
      model.controls,
      saved.settings?.[model.id] ?? {},
    );
  }

  return state;
}

function saveStateSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveState, 350);
}

function saveState() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // localStorage puede estar deshabilitado; la app sigue funcionando.
  }
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

/* -------------------------------------------------------------------------- */
/* Construcción de la interfaz                                                 */
/* -------------------------------------------------------------------------- */

function buildFontGrid() {
  dom.fontGrid.innerHTML = '';

  for (const font of FONTS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'font-card';
    button.dataset.fontId = font.id;
    button.style.setProperty(
      '--font-preview',
      `"${getPreviewFamily(font)}", ${font.fallback}`,
    );
    button.title = `${font.name} · ${font.style}`;
    button.setAttribute('aria-pressed', String(font.id === state.fontId));
    button.innerHTML = `
      <span class="font-card__sample">Aa</span>
      <span class="font-card__name">${font.name}</span>
      <span class="font-card__check">${icon('check', 13)}</span>
    `;

    button.addEventListener('click', () => selectFont(font.id));
    dom.fontGrid.appendChild(button);
  }

  dom.fontCount.textContent = `${FONTS.length} estilos`;
  updateActiveFont();
}

function buildModelGrid() {
  dom.modelGrid.innerHTML = '';

  for (const model of MODELS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'model-card';
    button.dataset.modelId = model.id;
    button.title = model.description;
    button.setAttribute('aria-pressed', String(model.id === state.modelId));
    button.innerHTML = `
      <span class="model-card__icon">${icon(model.icon, 23)}</span>
      <span class="model-card__name">${model.shortName}</span>
    `;

    button.addEventListener('click', () => selectModel(model.id));
    dom.modelGrid.appendChild(button);
  }

  for (const model of UPCOMING_MODELS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'model-card';
    button.disabled = true;
    button.title = `${model.description} Próximamente.`;
    button.innerHTML = `
      <span class="model-card__icon">${icon(model.icon, 23)}</span>
      <span class="model-card__name">${model.name}</span>
      <span class="model-card__note">Pronto</span>
    `;
    dom.modelGrid.appendChild(button);
  }

  updateActiveModel();
}

function renderTextControls() {
  renderControls(
    dom.textControls,
    TEXT_CONTROLS,
    {
      textSize: state.textSize,
      letterSpacing: state.letterSpacing,
      lineHeight: state.lineHeight,
    },
    (key, value) => {
      state[key] = value;
      scheduleGenerate();
      saveStateSoon();
    },
    'text',
  );
}

function renderModelSettings() {
  const model = getModelById(state.modelId);
  const settings = state.settings[model.id];

  dom.settingsHint.textContent = model.shortName;
  const usesText = model.usesText !== false;
  dom.textSection.hidden = !usesText;
  dom.fontSection.hidden = !usesText;
  renderControls(
    dom.settingsContainer,
    model.controls,
    settings,
    (key, value) => {
      settings[key] = value;
      refreshControlVisibility(dom.settingsContainer, model.controls, settings);
      scheduleGenerate();
      saveStateSoon();
    },
    `model-${model.id}`,
  );

  refreshControlVisibility(dom.settingsContainer, model.controls, settings);
}

function syncTextInput() {
  dom.textInput.value = state.text;
  updateCharCount();
  autoResizeTextarea();
}

function updateCharCount() {
  dom.charCount.textContent = `${state.text.length} / ${MAX_TEXT_LENGTH}`;
}

function autoResizeTextarea() {
  dom.textInput.style.height = 'auto';
  dom.textInput.style.height = `${Math.min(Math.max(dom.textInput.scrollHeight, 58), 112)}px`;
}

function updateActiveFont() {
  for (const button of dom.fontGrid.querySelectorAll('[data-font-id]')) {
    const active = button.dataset.fontId === state.fontId;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }
}

function updateActiveModel() {
  for (const button of dom.modelGrid.querySelectorAll('[data-model-id]')) {
    const active = button.dataset.modelId === state.modelId;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }

  const model = getModelById(state.modelId);
  dom.modelDescription.textContent = model.description;
}

function updateViewButtons() {
  setToggleButton(dom.viewRotate, state.view.autoRotate);
  setToggleButton(dom.viewWireframe, state.view.wireframe);
  setToggleButton(dom.viewGrid, state.view.grid);
}

function setToggleButton(button, active) {
  button.classList.toggle('is-active', Boolean(active));
  button.setAttribute('aria-pressed', String(Boolean(active)));
}

/* -------------------------------------------------------------------------- */
/* Interacción                                                                 */
/* -------------------------------------------------------------------------- */

function bindEvents() {
  dom.textInput.addEventListener('input', () => {
    state.text = dom.textInput.value;
    updateCharCount();
    autoResizeTextarea();
    scheduleGenerate(220);
    saveStateSoon();
  });

  dom.presets.addEventListener('click', (event) => {
    const preset = event.target.closest('[data-text]');
    if (!preset) return;

    state.text = preset.dataset.text.slice(0, MAX_TEXT_LENGTH);
    dom.textInput.value = state.text;
    updateCharCount();
    autoResizeTextarea();
    scheduleGenerate(0);
    saveStateSoon();
  });

  dom.resetSettings.addEventListener('click', resetSettings);

  dom.viewReset.addEventListener('click', () => viewer?.resetView());
  dom.viewTop.addEventListener('click', () => viewer?.topView());

  dom.viewRotate.addEventListener('click', () => {
    state.view.autoRotate = !state.view.autoRotate;
    viewer?.setAutoRotate(state.view.autoRotate);
    updateViewButtons();
    saveStateSoon();
  });

  dom.viewWireframe.addEventListener('click', () => {
    state.view.wireframe = !state.view.wireframe;
    viewer?.setWireframe(state.view.wireframe);
    updateViewButtons();
    saveStateSoon();
  });

  dom.viewGrid.addEventListener('click', () => {
    state.view.grid = !state.view.grid;
    viewer?.setGridVisible(state.view.grid);
    updateViewButtons();
    saveStateSoon();
  });

  dom.download.addEventListener('click', handleDownload);
  dom.helpButton.addEventListener('click', () => dom.helpDialog?.showModal());
  dom.helpClose.addEventListener('click', () => dom.helpDialog?.close());

  dom.helpDialog?.addEventListener('click', (event) => {
    if (event.target === dom.helpDialog) dom.helpDialog.close();
  });

  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      clearTimeout(debounceTimer);
      debounceTimer = null;
      generateNow();
    }
  });
}

function selectFont(fontId) {
  if (state.fontId === fontId) return;
  state.fontId = fontId;
  updateActiveFont();
  scheduleGenerate(0);
  saveStateSoon();
}

function selectModel(modelId) {
  if (state.modelId === modelId) return;
  state.modelId = modelId;
  updateActiveModel();
  renderModelSettings();
  scheduleGenerate(0);
  saveStateSoon();
}

function resetSettings() {
  const model = getModelById(state.modelId);
  state.settings[model.id] = getDefaultSettings(model.controls);
  renderModelSettings();
  scheduleGenerate(0);
  saveStateSoon();
  toast('Ajustes del modelo restablecidos.', 'info', 2400);
}

/* -------------------------------------------------------------------------- */
/* Generación                                                                  */
/* -------------------------------------------------------------------------- */

function scheduleGenerate(delay = 180) {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    generateNow();
  }, delay);
}

async function generateNow() {
  if (!viewer) return;

  const token = ++generationToken;
  const model = getModelById(state.modelId);
  const usesText = model.usesText !== false;
  const text = state.text.trim();

  if (usesText && !text) {
    viewer.clearModel();
    currentModelGroup = null;
    currentStats = null;
    currentMeta = null;
    setEmptyState(
      true,
      'Tu sello aparecerá aquí',
      'Escribe un texto y elige una tipografía para empezar.',
    );
    dom.stats.hidden = true;
    dom.modelBadge.hidden = true;
    dom.download.disabled = true;
    setLoading(false);
    return;
  }

  setLoading(true);

  try {
    let font = null;
    if (usesText) {
      try {
        font = await loadFont(getFontById(state.fontId));
      } catch (error) {
        console.error(error);

        if (state.fontId !== DEFAULT_FONT_ID) {
          toast('No se pudo cargar esa tipografía. Se usará Anton.', 'error');
          state.fontId = DEFAULT_FONT_ID;
          updateActiveFont();
          font = await loadFont(getFontById(DEFAULT_FONT_ID));
        } else {
          throw error;
        }
      }
    }

    if (token !== generationToken) return;

    const settings = state.settings[model.id];

    const result = model.build({
      font,
      text: usesText ? state.text : '',
      textSize: state.textSize,
      letterSpacing: state.letterSpacing,
      lineHeight: state.lineHeight,
      settings,
    });

    if (token !== generationToken) {
      disposeGroup(result.group);
      return;
    }

    currentModelGroup = result.group;
    currentStats = result.stats;
    currentMeta = result.meta ?? null;

    viewer.setModel(result.group);
    viewer.setWireframe(state.view.wireframe);
    updateStats(result.stats);
    updateModelBadge(model, settings);
    setEmptyState(false);
    dom.download.disabled = false;
  } catch (error) {
    if (token !== generationToken) return;
    console.error(error);

    if (error instanceof UserError || error?.isUserFacing) {
      viewer.clearModel();
      currentModelGroup = null;
      currentStats = null;
      currentMeta = null;
      setEmptyState(true, 'No se pudo crear el modelo', error.message);
      dom.stats.hidden = true;
      dom.modelBadge.hidden = true;
      dom.download.disabled = true;
    } else {
      toast(`No se pudo generar el modelo: ${error.message}`, 'error', 6000);
    }
  } finally {
    if (token === generationToken) setLoading(false);
  }
}

function updateStats(stats) {
  dom.stats.hidden = false;
  dom.statSize.textContent = `${formatNumber(stats.width, 1)} × ${formatNumber(stats.depth, 1)} × ${formatNumber(stats.height, 1)} mm`;
  dom.statTriangles.textContent = formatInteger(stats.triangles);
  dom.statVolume.textContent = `${formatNumber(stats.volume, 1)} cm³`;
  dom.statWeight.textContent = `${formatNumber(stats.weight, 1)} g`;
}

function updateModelBadge(model, settings) {
  const label = typeof model.badge === 'function' ? model.badge(settings) : null;

  if (!label) {
    dom.modelBadge.hidden = true;
    return;
  }

  dom.modelBadge.hidden = false;
  dom.modelBadge.innerHTML = `${icon('eye', 14)}<span>${label}</span>`;
}

async function handleDownload() {
  if (!viewer) return;

  dom.download.disabled = true;
  dom.downloadLabel.textContent = 'Preparando…';

  try {
    clearTimeout(debounceTimer);
    debounceTimer = null;

    await generateNow();

    if (!currentModelGroup) {
      toast('Todavía no hay un modelo válido para descargar.', 'error');
      return;
    }

    const model = getModelById(state.modelId);
    const filename = makeStlFilename(
      model.filePrefix,
      model.usesText === false ? '' : state.text,
    );
    downloadSTL(currentModelGroup, filename);
    toast(`STL descargado: ${filename}`, 'success', 4200);
  } catch (error) {
    console.error(error);
    toast(`No se pudo descargar el STL: ${error.message}`, 'error', 6000);
  } finally {
    dom.downloadLabel.textContent = 'Descargar STL';
    dom.download.disabled = !currentModelGroup;
  }
}

/* -------------------------------------------------------------------------- */
/* Estados de la vista                                                         */
/* -------------------------------------------------------------------------- */

function setLoading(loading) {
  dom.stageLoading.hidden = !loading;
  dom.stage.classList.toggle('is-loading', Boolean(loading));
}

function setEmptyState(show, title, message) {
  dom.stageEmpty.classList.toggle('is-hidden', !show);
  dom.stageEmpty.setAttribute('aria-hidden', String(!show));

  if (title) dom.emptyTitle.textContent = title;
  if (message) dom.emptyText.textContent = message;
}

function showFatal(title, message) {
  dom.stats.hidden = true;
  dom.modelBadge.hidden = true;
  dom.stageLoading.hidden = true;
  dom.download.disabled = true;
  setEmptyState(true, title, message);
  dom.stage.classList.add('is-fatal');
}

/* -------------------------------------------------------------------------- */
/* Formato                                                                     */
/* -------------------------------------------------------------------------- */

function formatNumber(value, decimals = 1) {
  const factor = 10 ** decimals;
  const rounded = Math.round(Number(value) * factor) / factor;
  return String(rounded).replace('.', ',');
}

function formatInteger(value) {
  return String(Math.round(Number(value))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
