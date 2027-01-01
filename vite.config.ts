import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Writes the service worker with the exact files of this build, so one visit is enough to play offline. */
const offline = (): Plugin => ({
  name: 'offline',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = [...Object.keys(bundle), ...readdirSync('public')].filter((f) => !f.endsWith('.html') && !/(cyrillic|greek|vietnamese|extra-wght)/.test(f) && !f.endsWith('.woff')).map((f) => `./${f}`);
    const source = readFileSync('src/pwa/sw.js', 'utf8').replace("'__FILES__'", JSON.stringify(files)).replace('__VERSION__', createHash('sha1').update(files.join()).digest('hex').slice(0, 8));
    this.emitFile({ type: 'asset', fileName: 'sw.js', source });
  },
});
export default defineConfig({
  base: './',
  plugins: [react(), offline()],
  build: { target: 'es2022', chunkSizeWarningLimit: 900, rolldownOptions: { input: ['index.html', 'pocket.html'] } },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 300_000, hookTimeout: 180_000 },
});
