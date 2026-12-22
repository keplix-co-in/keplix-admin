import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [tailwindcss(), react()],
  build: {
    rolldownOptions: {
      // same rule as the old admin: nothing but console.error reaches a production browser
      treeshake: { manualPureFunctions: ['console.log', 'console.info', 'console.debug', 'console.warn', 'console.table'] },
      output: { minify: { compress: { dropDebugger: true }, mangle: true } },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
    css: false,
    env: { VITE_API_URL: 'http://test.local', VITE_SUPABASE_URL: 'https://proj.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' },
    include: ['src/**/*.test.{js,jsx}'],
  },
})
