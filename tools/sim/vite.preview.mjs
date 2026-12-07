// Builds the real client for the local preview, with `@devvit/web/client`
// swapped for tools/sim/fake-client.ts. Output: tools/sim/.out/client.
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

const root = path.resolve(import.meta.dirname, '../..');
const client = path.join(root, 'src/client');

export default defineConfig({
  root: client,
  logLevel: 'warn',
  plugins: [react(), tailwind()],
  resolve: {
    alias: { '@devvit/web/client': path.join(root, 'tools/sim/fake-client.ts') },
  },
  build: {
    outDir: path.join(root, 'tools/sim/.out/client'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        splash: path.join(client, 'splash.html'),
        game: path.join(client, 'game.html'),
      },
    },
  },
});
