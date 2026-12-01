import { defineConfig } from 'vite';
export default defineConfig({
  server: {
    host: '127.0.0.1',
    proxy: { '/api': { target: 'http://127.0.0.1:5080', changeOrigin: true } },
  },
  build: { outDir: '../src/Perene.Api/wwwroot', emptyOutDir: true },
});
('S');
