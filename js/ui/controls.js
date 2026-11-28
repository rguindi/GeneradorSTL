/**
 * Constructores de controles a partir del esquema declarado por cada modelo.
 * Añadir un modelo nuevo no requiere tocar el HTML: basta con describir sus
 * ajustes en `controls`.
 */

export function renderControls(container, controls, values, onChange, idPrefix = 'control') {
  container.innerHTML = '';

  for (const control of controls) {
    const element = renderControl(
      control,
      values[control.key],
      (value) => onChange(control.key, value),
      idPrefix,
    );
    container.appendChild(element);
  }
}

export function renderControl(control, value, onChange, idPrefix = 'control') {
  if (control.type === 'range') {
    return renderRange(control, value, onChange, idPrefix);
  }
  if (control.type === 'toggle') {
    return renderToggle(control, value, onChange, idPrefix);
  }
  if (control.type === 'select') {
    return renderSelect(control, value, onChange, idPrefix);
  }

  const unsupported = document.createElement('div');
  unsupported.textContent = `Control no soportado: ${control.type}`;
  return unsupported;
}

function renderRange(control, value, onChange, idPrefix) {
  const id = `${idPrefix}-${control.key}`;
  const min = Number(control.min ?? 0);
  const max = Number(control.max ?? 100);
  const step = Number(control.step ?? 1);
  const current = clamp(Number(value ?? control.default ?? min), min, max);

  const wrapper = document.createElement('div');
  wrapper.className = 'control';
  wrapper.dataset.controlKey = control.key;

  const head = document.createElement('div');
  head.className = 'control__head';

  const label = document.createElement('label');
  label.className = 'control__label';
  label.htmlFor = id;
  label.textContent = control.label;

  const output = document.createElement('output');
  output.className = 'control__value';
  output.setAttribute('for', id);

  head.append(label, output);

  const input = document.createElement('input');
  input.type = 'range';
  input.id = id;
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(current);
  input.setAttribute('aria-label', control.label);

  const updateVisuals = (nextValue) => {
    const percent = ((nextValue - min) / (max - min || 1)) * 100;
    input.style.setProperty('--pct', `${Math.max(0, Math.min(100, percent))}%`);
    output.textContent = `${formatValue(nextValue, step)} ${control.unit ?? ''}`.trim();
  };

  input.addEventListener('input', () => {
    const nextValue = Number(input.value);
    updateVisuals(nextValue);
    onChange(nextValue);
  });

  updateVisuals(current);
  wrapper.append(head, input);

  if (control.help) {
    const help = document.createElement('p');
    help.className = 'control__help';
    help.textContent = control.help;
    wrapper.appendChild(help);
  }

  return wrapper;
}

function renderToggle(control, value, onChange, idPrefix) {
  const id = `${idPrefix}-${control.key}`;
  const checked = Boolean(value ?? control.default);

  const wrapper = document.createElement('label');
  wrapper.className = 'control control--toggle';
  wrapper.dataset.controlKey = control.key;
  wrapper.htmlFor = id;

  const copy = document.createElement('span');
  copy.className = 'control__copy';

  const label = document.createElement('span');
  label.className = 'control__label';
  label.textContent = control.label;
  copy.appendChild(label);

  if (control.help) {
    const help = document.createElement('span');
    help.className = 'control__help';
    help.textContent = control.help;
    copy.appendChild(help);
  }

  const switchElement = document.createElement('span');
  switchElement.className = 'switch';

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = id;
  input.checked = checked;
  input.setAttribute('aria-label', control.label);

  const track = document.createElement('span');
  track.className = 'switch__track';
  track.setAttribute('aria-hidden', 'true');

  input.addEventListener('change', () => onChange(input.checked));

  switchElement.append(input, track);
  wrapper.append(copy, switchElement);

  return wrapper;
}

function renderSelect(control, value, onChange, idPrefix) {
  const id = `${idPrefix}-${control.key}`;
  const options = Array.isArray(control.options) ? control.options : [];
  const validValues = new Set(options.map((option) => option.value));
  const current = validValues.has(value) ? value : control.default;

  const wrapper = document.createElement('div');
  wrapper.className = 'control';
  wrapper.dataset.controlKey = control.key;

  const label = document.createElement('label');
  label.className = 'control__label';
  label.htmlFor = id;
  label.textContent = control.label;

  const select = document.createElement('select');
  select.className = 'select';
  select.id = id;

  for (const option of options) {
    const optionElement = document.createElement('option');
    optionElement.value = option.value;
    optionElement.textContent = option.label;
    if (option.value === current) optionElement.selected = true;
    select.appendChild(optionElement);
  }

  select.addEventListener('change', () => onChange(select.value));

  wrapper.append(label, select);

  if (control.help) {
    const help = document.createElement('p');
    help.className = 'control__help';
    help.textContent = control.help;
    wrapper.appendChild(help);
  }

  return wrapper;
}

export function refreshControlVisibility(container, controls, values) {
  for (const control of controls) {
    const element = container.querySelector(`[data-control-key="${control.key}"]`);
    if (!element) continue;

    const visible =
      typeof control.visibleWhen === 'function' ? control.visibleWhen(values) : true;
    element.hidden = !visible;
  }
}

export function getDefaultSettings(controls) {
  const settings = {};
  for (const control of controls) {
    settings[control.key] = control.default;
  }
  return settings;
}

export function normalizeSettings(controls, values = {}) {
  const settings = getDefaultSettings(controls);

  for (const control of controls) {
    if (!(control.key in values)) continue;
    const raw = values[control.key];

    if (control.type === 'range') {
      const number = Number(raw);
      settings[control.key] = Number.isFinite(number)
        ? clamp(number, Number(control.min), Number(control.max))
        : control.default;
    } else if (control.type === 'toggle') {
      settings[control.key] = Boolean(raw);
    } else if (control.type === 'select') {
      const valid = (control.options ?? []).some((option) => option.value === raw);
      settings[control.key] = valid ? raw : control.default;
    }
  }

  return settings;
}

export function formatValue(value, step = 1) {
  const decimals = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
  const rounded = Number(Number(value).toFixed(decimals));
  return String(rounded).replace('.', ',');
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
