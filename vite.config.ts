import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' ensures assets resolve properly on GitHub Pages regardless of repository name
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
