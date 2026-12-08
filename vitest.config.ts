import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['**/*.test.{ts,tsx}'],
    // 编辑器与预览在包内直接 import css；默认会被当作外部依赖交给 Node 加载，
    // Node 不认识 .css 扩展名，因此强制走 Vite 转换管线。
    server: {
      deps: {
        inline: ['@uiw/react-md-editor', '@uiw/react-markdown-preview'],
      },
    },
  },
})
