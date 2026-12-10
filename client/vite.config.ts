import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // same-origin /api keeps the refresh cookie SameSite=Strict-friendly in dev
  server: { proxy: { '/api': 'http://localhost:4000' } },
});
