import { defineConfig } from 'vite';
import { join } from 'node:path';

const root = join(import.meta.dirname, '../../..');
export default defineConfig({ root, resolve: { alias: { '@': join(root, 'src') } }, server: { port: 5199, strictPort: true, ...(process.env.FORM_OPEN ? { fs: { strict: false } } : {}) } });
