'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');
const { chromium, firefox, webkit } = require('playwright');

const arg = (name, fallback) =>
  process.argv[process.argv.indexOf('--' + name) + 1] && process.argv.includes('--' + name)
    ? process.argv[process.argv.indexOf('--' + name) + 1]
    : fallback;
const root = fs.realpathSync(arg('root', process.cwd()));
const zip = fs.realpathSync(arg('zip', path.join(root, '..', 'SummerReply-v1.0.0.zip')));
const engine = arg('engine', 'chromium');
const browserType = { chromium, firefox, webkit }[engine];
if (!browserType) throw new Error('Unknown browser engine: ' + engine);
const chrome = engine === 'chromium' ? arg('chrome', process.env.CHROME) : undefined;
const reportPath = arg('report', '');
const releaseName = 'SummerReply-v1.0.0.zip';
const storageKey = 'summer-reply-fm973-v2-auto';
const contentTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.zip', 'application/zip'],
  ['.webp', 'image/webp'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.mp3', 'audio/mpeg'],
  ['.wav', 'audio/wav'],
  ['.ttf', 'font/ttf'],
  ['.md', 'text/plain; charset=utf-8'],
  ['.txt', 'text/plain; charset=utf-8'],
]);
function digest(file) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    fs.createReadStream(file)
      .on('data', (data) => h.update(data))
      .on('error', reject)
      .on('end', () => resolve(h.digest('hex')));
  });
}
const zipChecks = String.raw`
import hashlib, json, pathlib, sys, zipfile
if sys.flags.optimize:
    raise RuntimeError("Release verification requires assertions enabled")
with zipfile.ZipFile(sys.argv[1]) as z:
    assert z.testzip() is None
    manifest = json.loads(z.read('SummerReply/FILE-MANIFEST.json'))
    expected = {'SummerReply/FILE-MANIFEST.json'}
    for item in manifest['files']:
        name = 'SummerReply/' + item['path']
        expected.add(name)
        b = z.read(name)
        assert len(b) == item['bytes'], item['path']
        assert hashlib.sha256(b).hexdigest() == item['sha256'], item['path']
    assert set(z.namelist()) == expected
    assert len(z.namelist()) == len(expected)
    required = {'SummerReply/index.html', 'SummerReply/src/game/game.js', 'SummerReply/src/game/save-store.js'}
    assert required <= expected
    for name in required:
        b = pathlib.Path(sys.argv[2], name.removeprefix('SummerReply/')).read_bytes()
        assert z.read(name) == b, name
    print(json.dumps(dict(archiveFiles=len(expected), manifestEntries=len(manifest['files']), rootEntriesMatch=sorted(required))))
`;

let archiveMode = 'present';
const requestLog = [];
const downloadRequests = [];
const server = http.createServer(async (req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  const method = req.method;
  let status = 200;
  let contentType;
  let file;
  let responseBody;
  if (!['GET', 'HEAD'].includes(method)) {
    status = 405;
  } else if (pathname === '/' + releaseName) {
    if (archiveMode === 'present') file = zip;
    if (archiveMode === 'missing') status = 404;
    if (archiveMode === 'fallback-html') {
      contentType = 'text/html; charset=utf-8';
      responseBody = Buffer.from('<!doctype html><title>Static host fallback</title>');
    }
  } else {
    try {
      const real = await fsp.realpath(
        path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname)),
      );
      if (
        ![root, root + path.sep].some((prefix) =>
          prefix === root ? real === root : real.startsWith(prefix),
        )
      )
        throw new Error('Outside root');
      file = real;
    } catch {
      status = 404;
    }
  }
  let stat;
  if (file) {
    try {
      stat = await fsp.stat(file);
      if (!stat.isFile()) throw new Error('Not a file');
    } catch {
      status = 404;
      file = undefined;
      stat = undefined;
    }
  }
  const row = { mode: archiveMode, method, pathname, status };
  if (file) {
    contentType =
      pathname === '/' + releaseName
        ? 'application/zip'
        : contentTypes.get(path.extname(file)) || 'application/octet-stream';
    row.contentType = contentType;
    row.bytes = stat.size;
  }
  if (!file && !responseBody) {
    contentType = 'text/plain; charset=utf-8';
    responseBody = Buffer.from(status === 404 ? 'Not found' : 'Method not allowed');
  }
  if (responseBody) {
    row.contentType = contentType;
    row.bytes = responseBody.length;
  }
  requestLog.push(row);
  if (pathname === '/' + releaseName) downloadRequests.push(row);
  res.writeHead(status, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    'Content-Length': row.bytes,
  });
  if (method === 'HEAD') res.end();
  else if (responseBody) res.end(responseBody);
  else {
    const stream = fs.createReadStream(file);
    res.once('close', () => stream.destroy());
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  }
});

const output = {
  suite: 'Summer Reply HTTP browser smoke test',
  runningUnder: { node: process.version, playwright: require('playwright/package.json').version },
  timestampUtc: new Date().toISOString(),
  fixtures: {
    displayName: '验收玩家',
    data: 'Fresh browser profiles; a fictional player name is the only synthetic game data. No save is injected.',
    reducedMotion: 'reduce',
    externalNetwork:
      'External DNS disabled in Chromium; the log checks that the app initiated no external requests.',
  },
  tests: [],
};
async function html(page, base) {
  const response = await page.goto(base, { waitUntil: 'domcontentloaded' });
  try {
    await page.locator('#homeMenu button[data-do="new"]').waitFor({ timeout: 12000 });
  } catch (error) {
    output.bootDiagnostics =
      '\nBoot ' +
      JSON.stringify(
        await page.evaluate(() => ({
          title: document.title,
          body: document.body?.innerText?.slice(0, 750),
          scripts: [...document.scripts].map((x) => x.src),
          readyState: document.readyState,
          homeMenu: document.getElementById('homeMenu')?.innerHTML,
        })),
      ) +
      ' status=' +
      response?.status();
    throw error;
  }
}
async function creditsHead(page, base) {
  return Promise.all([
    page.waitForResponse(
      (res) => res.url() === base + releaseName && res.request().method() === 'HEAD',
    ),
    page.locator('#creditsBtn button[data-do="credits"]').click(),
  ]).then(([res]) => res);
}
async function actualSave(page) {
  return page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key));
    return {
      state: saved?.s,
      historyLength: saved?.p?.length,
      words: document.getElementById('words').textContent,
      speaker: document.getElementById('speaker').textContent,
      badge: document.getElementById('autoSaveBadge')?.dataset?.state,
    };
  }, storageKey);
}
function browserConfig(label) {
  return label === 'mobile-portrait-simulation'
    ? {
        viewport: { width: 393, height: 852 },
        deviceScaleFactor: 1,
        ...(engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}),
      }
    : { viewport: { width: 1280, height: 900 } };
}
async function playTest(browser, base, label, errors, unknown) {
  const context = await browser.newContext({ reducedMotion: 'reduce', ...browserConfig(label) });
  await restrict(context, base, unknown);
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  console.error('Browser autosave:', label);
  recordErrors(page, errors, label);
  try {
    await html(page, base);
    assert.equal(await page.locator('#homeMenu button[data-do="continue"]').isEnabled(), false);
    const startButton = page.locator('#homeMenu button[data-do="new"]');
    const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
    assert.ok(!/maximum-scale\s*=\s*1(?:,|$)/i.test(viewport));
    if (label === 'desktop') {
      await startButton.focus();
      await startButton.press('Enter');
    } else {
      await startButton.click();
    }
    await page.locator('#playerName').fill(output.fixtures.displayName);
    await page.locator('#overlay button[data-do="begin"]').click();
    await page.locator('#autoSaveBadge[data-state="saved"]').waitFor();
    const initial = await actualSave(page);
    assert.equal(initial.state.node, 'intro');
    assert.equal(initial.state.i, 0);
    const pathTaken = [{ node: initial.state.node, i: initial.state.i, words: initial.words }];
    for (let i = 1; i <= 4; i++) {
      await page.locator('#words').click();
      await page.waitForFunction(
        ({ key, i }) => JSON.parse(localStorage.getItem(key))?.s?.i === i,
        { key: storageKey, i },
        { timeout: 12000 },
      );
      const s = await actualSave(page);
      assert.ok(s.words && s.words !== pathTaken[pathTaken.length - 1].words);
      pathTaken.push({ node: s.state.node, i: s.state.i, words: s.words });
    }
    const before = await actualSave(page);
    assert.equal(before.badge, 'saved');
    await page.reload({ waitUntil: 'domcontentloaded' });
    const continueButton = page.locator('#homeMenu button[data-do="continue"]');
    await continueButton.waitFor();
    await page.waitForFunction(
      () =>
        !document.querySelector('button[data-do="continue"]')?.disabled &&
        !!document.querySelector('button[data-do="continue"]'),
      undefined,
      { timeout: 12000 },
    );
    assert.equal(await continueButton.isEnabled(), true);
    await continueButton.click();
    await page.locator('#autoSaveBadge[data-state="saved"]').waitFor();
    const resumed = await actualSave(page);
    assert.deepEqual(resumed, before);
    assert.equal(resumed.state.name, output.fixtures.displayName);
    if (label === 'desktop') {
      await page.keyboard.press('s');
      const modal = page.locator('#overlay');
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        modal.locator('button[data-do="exportSave"]').click(),
      ]);
      const exported = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
      assert.equal(exported.format, 'summer-reply-save-v1');
      assert.deepEqual(exported.progress.s, before.state);
      const invalid = JSON.parse(JSON.stringify(exported));
      invalid.progress.s.tune = 'not-a-number';
      let chooserPromise = page.waitForEvent('filechooser');
      await modal.locator('button[data-do="importSave"]').click();
      let chooser = await chooserPromise;
      await chooser.setFiles({
        name: 'invalid.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(invalid)),
      });
      await page.locator('#notice').getByText('备份格式不正确或存档无法读取').waitFor();
      const afterInvalid = await actualSave(page);
      assert.deepEqual(afterInvalid.state, before.state);
      const invalidGraph = JSON.parse(JSON.stringify(exported));
      Object.assign(invalidGraph.progress.s, {
        node: 'mix',
        i: 0,
        r: 0,
        met: [0],
        heart: { 0: 1 },
        ending: 'love',
      });
      chooserPromise = page.waitForEvent('filechooser');
      await modal.locator('button[data-do="importSave"]').click();
      chooser = await chooserPromise;
      await chooser.setFiles({
        name: 'invalid-graph.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(invalidGraph)),
      });
      await page.locator('#notice').getByText('备份格式不正确或存档无法读取').waitFor();
      assert.deepEqual((await actualSave(page)).state, before.state);
      chooserPromise = page.waitForEvent('filechooser');
      await modal.locator('button[data-do="importSave"]').click();
      chooser = await chooserPromise;
      await chooser.setFiles({
        name: 'valid.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(exported)),
      });
      await modal.locator('button[data-do="importConfirm"]').click();
      await page.locator('#autoSaveBadge[data-state="saved"]').waitFor();
      assert.deepEqual((await actualSave(page)).state, before.state);
      output.tests.push({ test: 'save-export-import-and-invalid-preserves-progress', pass: true });
    }
    output.tests.push({
      test: 'autosave-reload-same-line',
      viewport: label,
      pass: true,
      pathTaken,
      before,
      resumed,
    });
  } finally {
    await context.close();
  }
}
async function restrict(context, base, attempts) {
  await context.route(/^https?:/, async (route) => {
    if (route.request().url().startsWith(base)) return route.continue();
    return route.abort();
  });
  context.on('request', (request) => {
    const url = request.url();
    if (url.startsWith(base) || ['data:', 'blob:'].some((prefix) => url.startsWith(prefix))) return;
    attempts.push({ method: request.method(), url });
  });
}
function recordErrors(page, out, test) {
  page.on('pageerror', (error) => out.push({ test, name: error.name, message: error.message }));
}
async function main() {
  const errors = [],
    unknown = [];
  let browser;
  try {
    await new Promise((resolve, reject) =>
      server.once('error', reject).listen(0, '127.0.0.1', resolve),
    );
    const base = 'http://127.0.0.1:' + server.address().port + '/';
    output.runningUnder.origin = base;
    output.runningUnder.platform = process.platform + ' ' + process.arch;
    output.inputs = {
      archiveProvidedAs: path.basename(zip),
      servedAs: releaseName,
      archiveBytes: fs.statSync(zip).size,
      archiveSha256: await digest(zip),
      gameJsSha256: await digest(path.join(root, 'src/game/game.js')),
    };
    browser = await browserType.launch({
      headless: true,
      executablePath: chrome,
      ...(engine === 'chromium'
        ? {
            args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
          }
        : {}),
    });
    output.runningUnder.browser = engine;
    output.runningUnder.browserVersion = browser.version();
    if (chrome)
      output.runningUnder.executableVersion = execFileSync(chrome, ['--version'], {
        encoding: 'utf8',
      }).trim();
    for (const testMode of ['present', 'missing', 'fallback-html']) {
      archiveMode = testMode;
      console.error('Browser ZIP:', testMode);
      const context = await browser.newContext({ acceptDownloads: true });
      await restrict(context, base, unknown);
      const page = await context.newPage();
      page.setDefaultTimeout(12000);
      recordErrors(page, errors, testMode);
      try {
        await html(page, base);
        const probe = await creditsHead(page, base);
        const link = page.locator('[data-offline-release] a[download]');
        let result = {
          test: 'offline-download-' + testMode,
          headStatus: probe.status(),
          mime: probe.headers()['content-type'],
        };
        if (testMode === 'present') {
          assert.equal(probe.status(), 200);
          assert.equal(result.mime, 'application/zip');
          await link.waitFor({ state: 'visible' });
          assert.equal((await link.textContent()).trim(), '下载离线版');
          console.error('Browser ZIP link visible; downloading');
          assert.equal(await link.getAttribute('href'), releaseName);
          const [file] = await Promise.all([page.waitForEvent('download'), link.click()]);
          assert.equal(file.suggestedFilename(), releaseName);
          assert.equal(await file.failure(), null);
          const downloaded = await file.path();
          const bytes = fs.statSync(downloaded).size;
          const sha256 = await digest(downloaded);
          assert.equal(bytes, output.inputs.archiveBytes);
          assert.equal(sha256, output.inputs.archiveSha256);
          const validation = JSON.parse(
            execFileSync(
              process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),
              ['-B', '-c', zipChecks, downloaded, root],
              {
                encoding: 'utf8',
              },
            ),
          );
          result = {
            ...result,
            linkVisible: true,
            downloadedFilename: file.suggestedFilename(),
            bytes,
            sha256,
            ...validation,
          };
        } else {
          assert.equal(probe.status(), testMode === 'missing' ? 404 : 200);
          if (testMode === 'fallback-html') assert.match(result.mime, /^text\/html\b/);
          await page.waitForTimeout(120);
          assert.equal(await link.count(), 0);
          assert.equal(await page.locator('[data-offline-release]').isVisible(), false);
          assert.equal(
            downloadRequests.filter((item) => item.mode === testMode && item.method === 'GET')
              .length,
            0,
          );
          result.linkVisible = false;
        }
        output.tests.push({ ...result, pass: true });
      } finally {
        await context.close();
      }
    }
    archiveMode = 'present';
    await playTest(browser, base, 'desktop', errors, unknown);
    await playTest(browser, base, 'mobile-portrait-simulation', errors, unknown);
    console.error('Browser fresh ZIP: local file launch');
    const extracted = await fsp.mkdtemp(path.join(os.tmpdir(), 'summer-reply-'));
    try {
      execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), [
        '-B',
        '-c',
        'import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])',
        zip,
        extracted,
      ]);
      const localRoot = path.join(extracted, 'SummerReply');
      const context = await browser.newContext({ reducedMotion: 'reduce' });
      await restrict(context, pathToFileURL(localRoot + path.sep).href, unknown);
      const page = await context.newPage();
      recordErrors(page, errors, 'fresh-zip-file');
      try {
        await html(page, pathToFileURL(path.join(localRoot, 'index.html')).href);
        await page.locator('#homeMenu button[data-do="new"]').click();
        await page.locator('#playerName').fill(output.fixtures.displayName);
        await page.locator('#overlay button[data-do="begin"]').click();
        await page.locator('#words').waitFor({ state: 'visible' });
        assert.ok((await page.locator('#words').textContent()).trim());
        output.tests.push({ test: 'fresh-zip-file-launch', pass: true });
      } finally {
        await context.close();
      }
    } finally {
      await fsp.rm(extracted, { force: true, recursive: true });
    }
    assert.deepEqual(errors, [], 'Uncaught browser errors');
    assert.deepEqual(unknown, [], 'Unexpected external requests');
    const unexpected = requestLog.filter(
      (r) =>
        r.status >= 400 &&
        !(r.mode === 'missing' && r.pathname === '/' + releaseName && r.status === 404),
    );
    assert.deepEqual(unexpected, [], 'Unexpected HTTP failures');
    output.pass = true;
  } catch (error) {
    output.pass = false;
    output.failure = error.stack;
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
    output.browserErrors = errors;
    output.externalRequests = unknown;
    output.downloadRequests = downloadRequests;
    output.httpRequests = requestLog;
    output.otherFailures = requestLog.filter(
      (r) => r.pathname !== '/' + releaseName && r.status >= 400,
    );
    const content = JSON.stringify(output, null, 2) + '\n';
    if (reportPath) fs.writeFileSync(reportPath, content);
    process.stdout.write(content);
  }
}
main();
