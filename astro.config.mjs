import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://a5os.dev',
  // Keep the space between a sentence and the link after it.
  compressHTML: true,
  // The content security policy blocks data: URLs, so keep small files separate.
  vite: { build: { assetsInlineLimit: 0 } },
  devToolbar: { enabled: false },
});
