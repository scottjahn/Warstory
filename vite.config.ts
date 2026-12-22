import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { offlineCopy } from './pwa/offlineCopy.ts';

export default defineConfig({
  // Relative asset paths, so the build works at a domain root, under GitHub Pages' /Warstory/, or in any folder.
  base: './',
  plugins: [react(), offlineCopy()],
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    testTimeout: 60_000,
  },
});
