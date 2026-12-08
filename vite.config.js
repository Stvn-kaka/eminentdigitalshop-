import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
// Libraries go in their own files, so a site update doesn't make returning visitors re-download React, Supabase etc.
const vendor = (id) => {
  if (!id.includes('node_modules')) return
  if (/[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(id)) return 'react'
  if (id.includes('@supabase')) return 'supabase'
  if (id.includes('framer-motion') || id.includes('motion-dom') || id.includes('motion-utils')) return 'motion'
}
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { rolldownOptions: { output: { advancedChunks: { groups: [{ name: vendor }] } } } },
})
