import { icon } from './icons.js';

const ICONS = {
  success: 'check',
  error: 'warning',
  info: 'info',
};

export function toast(message, type = 'info', duration = 3800) {
  const stack = document.getElementById('toast-stack');
  if (!stack) return;

  const element = document.createElement('div');
  element.className = `toast toast--${type}`;
  element.setAttribute('role', 'status');

  const iconElement = document.createElement('span');
  iconElement.className = 'toast__icon';
  iconElement.innerHTML = icon(ICONS[type] ?? 'info', 17);

  const text = document.createElement('span');
  text.className = 'toast__text';
  text.textContent = message;

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'toast__close';
  close.setAttribute('aria-label', 'Cerrar aviso');
  close.innerHTML = icon('close', 14);

  element.append(iconElement, text, close);
  stack.appendChild(element);

  let removed = false;
  const remove = () => {
    if (removed) return;
    removed = true;
    element.classList.add('is-leaving');
    setTimeout(() => element.remove(), 220);
  };

  close.addEventListener('click', remove);

  let remaining = duration;
  let startedAt = Date.now();
  let timer = setTimeout(remove, remaining);

  element.addEventListener('mouseenter', () => {
    clearTimeout(timer);
    remaining -= Date.now() - startedAt;
  });

  element.addEventListener('mouseleave', () => {
    startedAt = Date.now();
    timer = setTimeout(remove, Math.max(900, remaining));
  });
}
