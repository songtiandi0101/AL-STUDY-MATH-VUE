import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { resolve } from 'path' // 这一行必须有

export default defineConfig({
  plugins: [
    vue(),
    AutoImport({
      resolvers: [ElementPlusResolver()],
    }),
    Components({
      resolvers: [ElementPlusResolver()],
    }),
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    }
  },
  server: {
    fs: {
      allow: ['.']
    },
    // 预热所有页面组件：避免首次进入懒加载路由时才发现新的 Element Plus
    // 按需样式依赖，导致 Vite 重新预构建依赖并触发一次整页刷新
    warmup: {
      clientFiles: ['./src/**/*.vue', './src/**/*.js']
    }
  }
})
