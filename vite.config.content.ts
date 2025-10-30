// vite.config.content.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  publicDir: false, // Disable public directory for this build
  plugins: [
    react()
  ],
  build: {
    outDir: 'dist/content',
    rollupOptions: {
      input: {
        content: path.resolve(__dirname, 'src/content-script/index.ts'),
      },
      output: {
        entryFileNames: '[name].js',
        inlineDynamicImports: true,
      },
    },
  },
});
