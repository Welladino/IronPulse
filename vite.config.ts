import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Fails the build if the inline theme script in index.html no longer matches the hash public/_headers allows. */
function checkThemeScriptHash(): Plugin {
  return {
    name: 'check-theme-script-hash',
    apply: 'build',
    transformIndexHtml(html) {
      const policy = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8');
      for (const [, code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
        const hash = `sha256-${createHash('sha256').update(code).digest('base64')}`;
        if (!policy.includes(`'${hash}'`)) {
          throw new Error(`An inline script in index.html isn't allowed by public/_headers. Put '${hash}' in script-src.`);
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), checkThemeScriptHash()],
  server: {
    port: 3000,
    strictPort: true,
  },
});
