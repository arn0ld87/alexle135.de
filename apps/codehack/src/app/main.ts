import { mount } from 'svelte';
import './systemwerk.css';
import './app.css';
import App from './App.svelte';
import { game } from './game.svelte.ts';
import { startPwa } from './pwa.svelte.ts';

// After C# is loaded, so the files for offline play come from the browser's cache and nothing loads twice.
void game.runner.ready.catch(() => undefined).then(startPwa);
mount(App, { target: document.getElementById('app')! });
