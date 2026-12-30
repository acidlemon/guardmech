import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  // GUARDMECH_MOUNT_PATH is prepended to this at startup by backend/run_guardmech.sh.
  base: '/guardmech/admin/',
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // backend/guardmech.go serves only js/ and css/. Any other path returns index.html.
        entryFileNames: 'js/[name].[hash].js',
        chunkFileNames: 'js/[name].[hash].js',
        assetFileNames: 'css/[name].[hash][extname]',
      },
    },
  },
  server: {
    // Reached through nginx in docker-compose.yml. To use a hostname other than localhost,
    // set __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS.
    host: true,
    port: 5001,
    strictPort: true,
    proxy: {
      '/guardmech/api': 'http://127.0.0.1:2989',
    },
  },
})
