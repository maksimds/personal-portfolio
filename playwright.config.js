// Browser checks for the site: `npm run test:browser`. They run on your Mac only, not on GitHub, where
// they took minutes and sometimes failed on timing alone.
// The tests themselves are in tests/.
const { defineConfig } = require('@playwright/test');

const PORT = 4173;

module.exports = defineConfig({
  testDir: 'tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },           // a busy machine can draw the animations slowly; a real failure still fails
  reporter: 'list',

  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    // Your own Google Chrome, so there's nothing to download
    channel: 'chrome',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },

  // Serves the built site (dist/, from `npm run build`) the way GitHub Pages does: the files as they are.
  webServer: {
    command: `python3 -m http.server ${PORT} --bind 127.0.0.1 --directory dist`,
    url: `http://127.0.0.1:${PORT}/index.html`,
    reuseExistingServer: true,
    stderr: 'ignore',                    // the server logs every request; keep the output to the results
  },

  // Every check runs on a desktop screen. The phone, whose layout is the one that differs, repeats
  // only the checks tagged @phone (the main animation check in tests/animations.spec.js).
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', grep: /@phone/, use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});
