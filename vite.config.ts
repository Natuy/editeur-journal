import { defineConfig } from 'vitest/config';

// GitHub Pages serves the site under /<repository name>/.
export default defineConfig({
  base: '/editeur-journal/',
  test: {
    environment: 'node',
  },
});
