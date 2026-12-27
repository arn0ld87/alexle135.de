import type { Plugin } from 'vite';
import { loadContent } from './load.ts';

/** Offers the validated tasks as "virtual:content". Solutions stay out of the bundle. */
export function content(): Plugin {
  const id = 'virtual:content';
  return {
    name: 'codehack-content',
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(loaded) {
      if (loaded !== `\0${id}`) return undefined;
      const { tracks, dailies } = loadContent();
      return `export const tracks = ${JSON.stringify(tracks)};\nexport const dailies = ${JSON.stringify(dailies)};`;
    },
    configureServer(server) {
      server.watcher.add('content').on('all', (_event, file) => {
        if (!file.includes('content/')) return;
        const module = server.moduleGraph.getModuleById(`\0${id}`);
        if (module) server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: 'full-reload' });
      });
    },
  };
}
