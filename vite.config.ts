import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // the same build runs inside the Android app and in a subfolder of the site
  plugins: [react(), tailwindcss()],
  server: { watch: { ignored: ['**/android/**', '**/docs/**'] } },
});
