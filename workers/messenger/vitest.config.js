import { defineConfig } from 'vitest/config';
import { cloudflareTest } from '@cloudflare/vitest-plugin';

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.toml' },
      miniflare: {
        bindings: {
          FB_VERIFY_TOKEN: 'verify-me',
          FB_APP_SECRET: 'test-app-secret',
          FB_PAGE_ACCESS_TOKEN: 'page-token',
          GEMINI_API_KEY: 'test-key',
        },
      },
    }),
  ],
  test: {
    testTimeout: 30000,
  },
});
