import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' garante funcionamento em qualquer subcaminho do GitHub Pages
export default defineConfig({
  plugins: [react()],
  base: './'
});