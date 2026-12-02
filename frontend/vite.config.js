import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

const demo = process.env.VITE_DEMO === 'true';
export default defineConfig({
  plugins: [react(), ...(demo ? [viteSingleFile()] : [])],
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000' }, fs: { allow: ['..'] } },
});
