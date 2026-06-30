import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// viteSingleFile inlines the JS and CSS into a single index.html, so the build
// produces one portable file you can double-click (open via file://) or host
// anywhere. base: './' keeps any remaining paths relative.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  base: './',
})
