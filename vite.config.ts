import { defineConfig } from 'vite';
import { packer } from './tools/pack/plugin.mjs';
import { NAME } from './src/ui/brand/name';
export default defineConfig({ base: './', appType: 'mpa', plugins: [{ name: 'name', transformIndexHtml: (h) => h.replace('%NAME%', NAME) }, packer()], build: { target: 'es2022', chunkSizeWarningLimit: 6000 }, server: { port: 5199, hmr: false } });
