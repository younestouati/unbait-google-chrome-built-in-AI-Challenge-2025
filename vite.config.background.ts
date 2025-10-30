import { defineConfig } from 'vite';
import * as path from 'path';

export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist/background',
    rollupOptions: {
      input: {
        background: path.resolve(__dirname, 'src/background-script/index.ts'),
      },
      output: {
        entryFileNames: '[name].js',
        inlineDynamicImports: true,
      }
    },
  },
  define: {
    'global.': 'globalThis.',
    'process.env': {}, // keep this for @mozilla/readability
  },
  optimizeDeps: {
    include: ['linkedom', '@mozilla/readability'],
  }
});