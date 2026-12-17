import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { handleApiRequest } from './server/apiHandler.mjs';

function attritionApiPlugin() {
  return {
    name: 'pulsehr-attrition-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          return next();
        }
        await handleApiRequest(req, res);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), attritionApiPlugin()],
  server: {
    watch: {
      ignored: ['**/data/**', '**/models/**'],
    },
  },
});
