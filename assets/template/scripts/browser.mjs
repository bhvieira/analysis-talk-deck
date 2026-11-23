// Launch headless Chromium for export and checks. Uses $CHROMIUM if set,
// otherwise Playwright's own browser, otherwise any cached Playwright build.
import { chromium } from 'playwright-core';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

function cachedChromium() {
  const cache = join(homedir(), '.cache', 'ms-playwright');
  if (!existsSync(cache)) return undefined;
  for (const dir of readdirSync(cache).filter((d) => d.startsWith('chromium-')).sort().reverse()) {
    for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-win/chrome.exe']) {
      const path = join(cache, dir, sub);
      if (existsSync(path)) return path;
    }
  }
  return undefined;
}

export async function launch() {
  const executablePath = process.env.CHROMIUM ?? (existsSync(chromium.executablePath()) ? undefined : cachedChromium());
  // Offline by construction: the deck must not need the network.
  return chromium.launch({ executablePath, args: ['--disable-background-networking'] });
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
