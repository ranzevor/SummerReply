'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const commonmark = require('../.github/scripts/vendor/commonmark-0.29.2.min.cjs');

const root = path.resolve(__dirname, '..');
const parser = new commonmark.Parser();
const renderer = new commonmark.HtmlRenderer();

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
    headless: true,
  });
  const pages = new Map(
    ['README.md', 'README.en.md'].map((name) => [
      '/' + name,
      renderer.render(parser.parse(fs.readFileSync(path.join(root, name), 'utf8'))),
    ]),
  );
  const server = http.createServer((req, res) => {
    if (req.url === '/art/title.webp') {
      res.setHeader('Content-Type', 'image/webp');
      return res.end(fs.readFileSync(path.join(root, 'art/title.webp')));
    }
    if (!pages.has(req.url)) {
      res.writeHead(404);
      return res.end();
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(
      '<!doctype html><meta name="viewport" content="width=device-width"><style>body{font:16px/1.6 system-ui;margin:12px;color:#243247} article{max-width:960px;margin:auto;overflow-wrap:anywhere} img{max-width:100%;height:auto} pre{white-space:pre-wrap}</style><article>' +
        pages.get(req.url) +
        '</article>',
    );
  });
  await new Promise((resolve, reject) =>
    server.once('error', reject).listen(0, '127.0.0.1', resolve),
  );
  try {
    const evidence = process.env.README_EVIDENCE;
    for (const name of ['README.md', 'README.en.md']) {
      for (const width of [320, 1280]) {
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        // Deliberately block badge network requests; the alt text remains usable.
        await page.route('https://img.shields.io/**', (route) => route.abort());
        await page.goto('http://127.0.0.1:' + server.address().port + '/' + name, {
          waitUntil: 'domcontentloaded',
        });
        await page.locator('img').first().waitFor();
        await page.waitForFunction(() => document.querySelector('img').naturalWidth > 0);
        const result = await page.evaluate(() => ({
          coverLoaded: document.querySelector('img').naturalWidth > 0,
          coverAlt: document.querySelector('img').alt,
          viewport: document.documentElement.clientWidth,
          contentWidth: document.documentElement.scrollWidth,
          badges: [...document.querySelectorAll('img')].slice(1).map((x) => x.alt),
        }));
        assert.equal(result.coverLoaded, true);
        assert.ok(result.coverAlt.length > 5);
        assert.ok(result.contentWidth <= result.viewport + 1, JSON.stringify(result));
        assert.deepEqual(result.badges, [
          'Software: Apache-2.0',
          'Version: v1.0.0',
          'Platform: Web',
        ]);
        if (evidence) {
          fs.mkdirSync(evidence, { recursive: true });
          await page.screenshot({
            path: path.join(evidence, name + '-' + width + '.png'),
            fullPage: true,
          });
        }
        console.log(JSON.stringify({ name, width, ...result }));
        await page.close();
      }
    }
  } finally {
    await browser.close();
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
