import {defineConfig} from 'vitest/config';
import react from '@vitejs/plugin-react';

// base './' keeps every URL relative, so dist/ works from a file server root, a sub-path or GitHub Pages.
export default defineConfig({
  base:'./',
  plugins:[react()],
  test:{environment:'jsdom',setupFiles:['./src/test-setup.ts'],include:['src/**/*.test.{ts,tsx}']},
});
