import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  server: {
    fs: { deny: ['.env', '.env.*', '**/*.{crt,pem}', '**/.git/**', '**/private/**', '**/tmp/**'] },
  },
  build: {
    target: 'chrome120',
    rollupOptions: {
      input: { index: 'index.html', background: 'src/background.ts' },
      output: { entryFileNames: '[name].js' },
    },
  },
})
