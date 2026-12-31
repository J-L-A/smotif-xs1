import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import electron from 'vite-plugin-electron/simple'
import pkg from './package.json' with { type: 'json' }

const isElectronBuild = process.env.BUILD_TARGET === 'electron';

// https://vite.dev/config/
export default defineConfig({
  base: isElectronBuild ? './' : '/',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    react(),
    ...(isElectronBuild ? [
      electron({
        main: {
          entry: 'electron/main.js',
        },
        // electron/preload.cjs is shipped as-is (CommonJS, see the file): not bundled
        renderer: {},
      }),
    ] : []),
  ],
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/smplr')) {
            return 'vendor-audio';
          }
          // mqtt, qrcode.react and lamejs are imported lazily: Rollup gives them
          // their own on-demand chunks, so they're deliberately not grouped here.
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
        },
      },
    },
  },
})

