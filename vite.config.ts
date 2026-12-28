import { defineConfig } from 'vite';
import { packer } from './tools/pack/plugin.mjs';
export default defineConfig({ base: './', appType: 'mpa', plugins: [packer()], build: { target: 'es2022', chunkSizeWarningLimit: 6000 }, server: { port: 5199, hmr: false } });
