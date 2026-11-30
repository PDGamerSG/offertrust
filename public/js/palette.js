// The command box: Ctrl+K or Cmd+K (or "/") opens it anywhere in the workspace. Type to jump to a
// page, or paste an offer code, a link, email headers or a message to run the matching check.
import { html, icon, render, state } from './core.js';
import { commandResults } from './intents.js';

const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const shortcutLabel = mac ? '⌘K' : 'Ctrl K';

let dialog;
let input;
let list;
let items = [];
let active = 0;
let pasted = null;

function query() {
  return pasted && input.value === pasted.display ? pasted.full : input.value;
}

function draw() {
  items = commandResults(query(), state.actor);
  active = Math.min(active, Math.max(0, items.length - 1));
  render(list, items.length ? html`${items.map((item, index) => html`<li id="palette-option-${index}" role="option" class="palette-item ${item.kind}" aria-selected="${index === active ? 'true' : 'false'}" data-index="${index}">
      <span class="palette-icon">${icon(item.icon, 17)}</span>
      <span class="palette-text"><strong>${item.label}</strong>${item.hint && html`<small>${item.hint}</small>`}</span>
      <span class="palette-kind">${item.kind === 'page' ? 'Page' : item.kind === 'ask' ? 'Ask' : 'Check'}</span>
    </li>`)}` : html`<li class="palette-none" role="presentation">No page matches. Paste an offer code, a link or a message to check it.</li>`);
  input.setAttribute('aria-activedescendant', items.length ? 'palette-option-' + active : '');
  list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
}

function move(step) {
  if (!items.length) return;
  active = (active + step + items.length) % items.length;
  draw();
}

export function openPalette() {
  if (!dialog || dialog.open) return;
  input.value = '';
  pasted = null;
  active = 0;
  draw();
  dialog.showModal();
  input.focus();
}

export function initPalette(go) {
  dialog = document.querySelector('#palette');
  if (!dialog) return;
  input = dialog.querySelector('#palette-input');
  list = dialog.querySelector('#palette-list');
  dialog.querySelector('[data-palette-hint]').textContent = shortcutLabel;

  const choose = async (index) => {
    const item = items[index];
    if (!item) return;
    dialog.close();
    await go(item);
  };

  input.addEventListener('input', () => { active = 0; draw(); });
  // Keep the line breaks of pasted email headers and messages; the field itself shows one line.
  input.addEventListener('paste', (event) => {
    const text = event.clipboardData?.getData('text') ?? '';
    if (!/\n/.test(text)) return;
    event.preventDefault();
    const display = text.replace(/\s+/g, ' ').trim();
    pasted = { full: text, display };
    input.value = display;
    active = 0;
    draw();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); move(1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); move(-1); }
    else if (event.key === 'Enter') { event.preventDefault(); choose(active); }
  });
  list.addEventListener('click', (event) => {
    const option = event.target.closest('[data-index]');
    if (option) choose(Number(option.dataset.index));
  });
  list.addEventListener('mousemove', (event) => {
    const option = event.target.closest('[data-index]');
    if (option && Number(option.dataset.index) !== active) { active = Number(option.dataset.index); draw(); }
  });
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });

  document.addEventListener('keydown', (event) => {
    const typing = event.target.closest?.('input, textarea, select, [contenteditable="true"]');
    if ((event.key === 'k' || event.key === 'K') && (event.metaKey || event.ctrlKey) && !event.altKey) {
      event.preventDefault();
      if (dialog.open) dialog.close(); else openPalette();
    } else if (event.key === '/' && !typing && !dialog.open && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      openPalette();
    }
  });
}
