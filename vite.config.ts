import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

function siteOrigin(): string {
  const raw =
    process.env.VITE_SITE_URL ?? process.env.URL ?? process.env.DEPLOY_PRIME_URL ?? '';
  return raw.replace(/\/$/, '');
}

export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'absolute-open-graph-urls',
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          const origin = siteOrigin();
          if (!origin) {
            return html;
          }
          const imageUrl = `${origin}/og-image.jpg`;
          return html
            .replace(
              /property="og:image" content="[^"]*"/,
              `property="og:image" content="${imageUrl}"`,
            )
            .replace(
              /name="twitter:image" content="[^"]*"/,
              `name="twitter:image" content="${imageUrl}"`,
            )
            .replace(
              /property="og:url" content="[^"]*"/,
              `property="og:url" content="${origin}/"`,
            );
        },
      },
    },
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: true,
    port: 5173,
  },
  optimizeDeps: {
    include: ['phaser'],
  },
});
