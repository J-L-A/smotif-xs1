import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import electron from 'vite-plugin-electron/simple'

const isElectronBuild = process.env.BUILD_TARGET === 'electron';

// https://vite.dev/config/
export default defineConfig({
  base: isElectronBuild ? './' : '/',
  plugins: [
    react(),
    ...(isElectronBuild ? [
      electron({
        main: {
          entry: 'electron/main.js',
        },
        preload: {
          input: import.meta.dirname + '/electron/preload.js',
        },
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
          if (id.includes('node_modules/smplr') || id.includes('node_modules/@breezystack/lamejs')) {
            return 'vendor-audio';
          }
          if (id.includes('node_modules/mqtt') || id.includes('node_modules/peerjs') || id.includes('node_modules/qrcode.react')) {
            return 'vendor-net';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
        },
      },
    },
  },
})

