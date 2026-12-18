import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { attachRooms } from './server/rooms.js';

// Máy chủ phòng chơi chạy chung với Vite khi phát triển (đường dẫn /ws)
const roomsPlugin = () => ({
  name: 'ab-rooms',
  configureServer(server) {
    if (server.httpServer) attachRooms(server.httpServer);
  },
  configurePreviewServer(server) {
    if (server.httpServer) attachRooms(server.httpServer);
  },
});

export default defineConfig({
  plugins: [roomsPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        myde: resolve(import.meta.dirname, 'my-de.html'),
      },
    },
  },
});
