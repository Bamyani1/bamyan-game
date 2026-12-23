import { defineConfig } from 'vite';
export default defineConfig({ base: './', appType: 'mpa', build: { target: 'es2022', chunkSizeWarningLimit: 6000 }, server: { port: 5199, hmr: false } });
