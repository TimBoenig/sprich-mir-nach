/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  base: './',
  resolve: {
    alias: [
      { find: /^@core$/, replacement: fileURLToPath(new URL('./src/core/index.ts', import.meta.url)) },
      { find: /^@core\//, replacement: fileURLToPath(new URL('./src/core/', import.meta.url)) },
      { find: /^@\//, replacement: fileURLToPath(new URL('./src/', import.meta.url)) },
    ],
  },
  server: { host: true, port: 5173 },
  build: { target: 'es2022', sourcemap: true, chunkSizeWarningLimit: 2000 },
  // Der erste Test je Datei baut das ganze Studio: hier 5 s, auf langsamen GitHub-Rechnern schon über 20 s
  test: { environment: 'jsdom', pool: 'vmThreads', include: ['tests/**/*.test.{ts,mjs}'], setupFiles: ['tests/setup.ts'], testTimeout: 60000 },
});
