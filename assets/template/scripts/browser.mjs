// Launch headless Chromium for export and checks. Uses $CHROMIUM if set,
// otherwise Playwright's own browser (`npx playwright-core install chromium`),
// otherwise the newest other Chromium in Playwright's cache, so an offline
// machine with an older Playwright download still works.
import { chromium } from 'playwright-core';
import { existsSync, readdirSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Playwright's browser cache on each operating system.
function playwrightCache() {
  if (process.env.PLAYWRIGHT_BROWSERS_PATH) return process.env.PLAYWRIGHT_BROWSERS_PATH;
  if (platform() === 'darwin') return join(homedir(), 'Library', 'Caches', 'ms-playwright');
  if (platform() === 'win32') return join(process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'), 'ms-playwright');
  return join(process.env.XDG_CACHE_HOME ?? join(homedir(), '.cache'), 'ms-playwright');
}

// The executable inside a chromium-NNNN folder: Chrome for Testing layouts
// first, then the older Chromium ones.
const CFT_MAC = 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const EXECUTABLES = [
  'chrome-linux64/chrome',
  'chrome-linux-arm64/chrome',
  'chrome-linux/chrome',
  `chrome-mac-arm64/${CFT_MAC}`,
  `chrome-mac-x64/${CFT_MAC}`,
  'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
  'chrome-win64/chrome.exe',
  'chrome-win/chrome.exe',
];

function cachedChromium() {
  const cache = playwrightCache();
  if (!existsSync(cache)) return undefined;
  const builds = readdirSync(cache)
    .filter((d) => /^chromium-\d+$/.test(d))
    .sort((a, b) => Number(b.slice(9)) - Number(a.slice(9)));
  for (const dir of builds) {
    for (const sub of EXECUTABLES) {
      const path = join(cache, dir, sub);
      if (existsSync(path)) return path;
    }
  }
  return undefined;
}

export async function launch() {
  const executablePath = process.env.CHROMIUM ?? (existsSync(chromium.executablePath()) ? undefined : cachedChromium());
  try {
    // Offline by construction: the deck must not need the network.
    return await chromium.launch({ executablePath, args: ['--disable-background-networking'] });
  } catch (error) {
    if (executablePath || !/Executable doesn't exist/.test(error.message)) throw error;
    console.error('No Chromium found for Playwright. Run `npx playwright-core install chromium` in the deck folder,\nor set CHROMIUM to the path of a Chrome or Chromium executable.');
    process.exit(1);
  }
}

export const deckUrl = (file, query = '', hash = '') => `${pathToFileURL(file).href}${query}${hash}`;

// Block every non-file request so a stray remote dependency fails loudly.
export async function offlinePage(browser, viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, offline: true });
  const page = await context.newPage();
  const remote = [];
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('file:') || url.startsWith('data:') || url.startsWith('about:')) return route.continue();
    remote.push(url);
    return route.abort();
  });
  page.remoteRequests = remote;
  return page;
}
