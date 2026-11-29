import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, Plugin} from 'vite';

function unwrapCssLayers(css: string): string {
  // Remove bare cascade order declarations like `@layer components;`
  let output = '';
  let i = 0;

  while (i < css.length) {
    if (css.startsWith('@layer', i)) {
      const prevChar = i > 0 ? css[i - 1] : '';
      if (prevChar && /[a-zA-Z0-9_-]/.test(prevChar)) {
        output += css[i];
        i += 1;
        continue;
      }

      const braceIdx = css.indexOf('{', i);
      const semiIdx = css.indexOf(';', i);

      // Bare `@layer a, b;` statement
      if (semiIdx !== -1 && (braceIdx === -1 || semiIdx < braceIdx)) {
        i = semiIdx + 1;
        continue;
      }

      // `@layer name { ... }` block -> unwrap contents preserving cascade order
      if (braceIdx !== -1) {
        let depth = 1;
        let j = braceIdx + 1;
        let inString: string | null = null;
        while (j < css.length && depth > 0) {
          const ch = css[j];
          if (inString) {
            if (ch === '\\') {
              j += 2;
              continue;
            }
            if (ch === inString) {
              inString = null;
            }
          } else {
            if (ch === '\\') {
              j += 2;
              continue;
            }
            if (ch === '"' || ch === "'") {
              inString = ch;
            } else if (ch === '{') {
              depth += 1;
            } else if (ch === '}') {
              depth -= 1;
            }
          }
          j += 1;
        }
        if (depth === 0) {
          output += unwrapCssLayers(css.slice(braceIdx + 1, j - 1));
          i = j;
          continue;
        }
      }
    }

    output += css[i];
    i += 1;
  }

  return output;
}

function androidWebViewCssCompatPlugin(): Plugin {
  return {
    name: 'android-webview-css-compat',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      for (const asset of Object.values(bundle)) {
        if (asset.type === 'asset' && asset.fileName.endsWith('.css') && typeof asset.source === 'string') {
          asset.source = unwrapCssLayers(asset.source);
        }
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), androidWebViewCssCompatPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname || '.', '.'),
      },
    },
    build: {
      target: ['es2020', 'chrome80'],
      cssTarget: ['chrome80'],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
