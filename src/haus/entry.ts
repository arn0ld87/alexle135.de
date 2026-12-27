/**
 * Small script on every room page: shows the start button and loads the 3D view on demand. After
 * the first click the view also opens again when a visitor comes back to a room in the same tab.
 */
import type { House } from './house';

const OPEN = 'haus-offen';
let house: House | null = null;
let starting = false;

const stageElement = () => document.getElementById('haus-buehne');

function hasWebGL(): boolean {
  try {
    const context = document.createElement('canvas').getContext('webgl2');
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return context !== null && typeof DecompressionStream === 'function';
  } catch {
    return false;
  }
}

const remember = (open: boolean) => {
  try {
    if (open) sessionStorage.setItem(OPEN, '1');
    else sessionStorage.removeItem(OPEN);
  } catch {
    // private windows may forbid storage; the view then simply starts closed
  }
};

const wasOpen = () => {
  try {
    return sessionStorage.getItem(OPEN) === '1';
  } catch {
    return false;
  }
};

async function start(): Promise<void> {
  const element = stageElement();
  if (!element || house || starting) return;
  starting = true;
  element.hidden = false;
  try {
    const { House: Constructor } = await import('./house');
    house = new Constructor(element, () => {
      house = null;
      remember(false);
      document.querySelector<HTMLElement>('[data-haus-start]')?.focus();
    });
    remember(true);
    Object.assign(window, { haus: house });
    await house.start();
  } catch (error) {
    house?.close();
    house = null;
    element.hidden = true;
    const note = document.querySelector('[data-haus-ohne]');
    if (note instanceof HTMLElement) {
      note.hidden = false;
      note.textContent =
        'Die 3D-Ansicht ließ sich nicht laden. Alle Inhalte stehen hier auf der Seite.';
    }
    console.error(error);
  } finally {
    starting = false;
  }
}

let supported: boolean | undefined;

document.addEventListener('astro:page-load', () => {
  const button = document.querySelector<HTMLButtonElement>('[data-haus-start]');
  if (!button) return;
  supported ??= hasWebGL();
  if (!supported) return;
  button.hidden = false;
  const note = document.querySelector('[data-haus-ohne]');
  if (note instanceof HTMLElement) note.hidden = true;
  button.onclick = () => void start();
  if (house) house.arrived();
  else if (wasOpen()) void start();
});

document.addEventListener('astro:before-swap', (event) => {
  if (!house) return;
  const stays = event.newDocument.getElementById('haus-buehne') !== null;
  // the view goes on behind the exchange, a cross-fade of the page would only make it stutter
  if (stays) {
    // the browser reports the wanted skip as a rejected promise
    event.viewTransition.ready?.catch(() => {});
    event.viewTransition.skipTransition();
  } else {
    house.leave();
    house = null;
  }
});
