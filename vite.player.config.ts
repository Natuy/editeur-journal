import { defineConfig } from 'vite';

/**
 * Player of the web export, built apart from the editor: one script, one
 * stylesheet with the fonts inlined, so that the export can make a single
 * standalone HTML file of it (src/export/web.ts).
 */
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist/player',
    emptyOutDir: true,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { input: 'player.html' },
  },
});
