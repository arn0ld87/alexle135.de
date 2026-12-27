import type { Plugin } from 'vite';

/**
 * CodeMirror's style-mod writes <style> elements, which the CSP forbids. It also knows constructed style sheets,
 * which the CSP allows, but uses them in a shadow root only. This lifts that restriction.
 */
export function strictCspStyles(): Plugin {
  const condition = '!root.head && root.adoptedStyleSheets';
  return {
    name: 'codehack-strict-csp-styles',
    transform: {
      filter: { id: /style-mod\/src\/style-mod\.js/ },
      handler(code) {
        if (!code.includes(condition)) this.error('style-mod changed. Check how it adds its styles now.');
        return { code: code.replace(condition, 'root.adoptedStyleSheets'), map: null };
      },
    },
  };
}
