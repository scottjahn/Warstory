import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { offlineCopy } from './pwa/offlineCopy.ts';
import { rulesPrint } from './pwa/rulesPrint.ts';

export default defineConfig(({ command, isSsrBuild }) => ({
  // Relative asset paths, so the build works at a domain root, under GitHub Pages' /Warstory/, or in any folder.
  base: './',
  plugins: [react(), ...(isSsrBuild ? [] : [offlineCopy()])],
  define: command === 'build' ? { __WARSTORY_RULES__: JSON.stringify(rulesPrint()) } : {},
  // The models come in a file of their own, which is only fetched when they are wanted.
  build: { copyPublicDir: !isSsrBuild, chunkSizeWarningLimit: 800 },
  // The server becomes one file with nothing to install beside it.
  ssr: isSsrBuild ? { noExternal: true } : {},
  // To play online while developing, run `npm run server` beside `npm run dev`.
  server: { proxy: { '/api': 'http://localhost:8080', '/ws': { target: 'ws://localhost:8080', ws: true } } },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setupBoard.ts'],
    testTimeout: 60_000,
  },
}));
