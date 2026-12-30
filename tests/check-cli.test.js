/* The command-line checker: node tools/check.js screenshot.png --device=steam-deck */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const fs = require('node:fs'), os = require('node:os'), zlib = require('node:zlib');
const { spawnSync } = require('node:child_process');
const check = path.join(__dirname, '..', 'tools', 'check.js');
const example = path.join(__dirname, 'example.png');
const run = (...args) => spawnSync(process.execPath, [check, ...args], { encoding: 'utf8' });

test('the example game fails with its planted problems listed', () => {
  const r = run(example, '--device=steam-deck');
  assert.equal(r.status, 1);
  assert.match(r.stdout, /problem: Text is too small/);
  assert.match(r.stdout, /2 problems, 2 warnings/);
});

test('--json reports findings without the internal text objects', () => {
  const r = run(example, '--device=steam-deck', '--json');
  assert.equal(r.status, 1);
  const [report] = JSON.parse(r.stdout);
  assert.equal(report.device, 'steam-deck');
  assert.equal(report.texts, 9);
  assert.deepEqual(report.findings.map((f) => `${f.check} ${f.level}`).sort(),
    ['color-blindness warning', 'contrast warning', 'text-size problem', 'text-size problem']);
  for (const f of report.findings) assert.ok(f.title && f.detail);
});

test('--help lists the devices and exits 0', () => {
  const r = run('--help');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /steam-deck/);
});

test('an unknown device, option or missing file exits 2', () => {
  assert.equal(run(example, '--device=nope').status, 2);
  assert.match(run(example, '--device=nope').stderr, /Unknown device: nope/);
  assert.equal(run(example, '--bogus').status, 2);
  const missing = run(path.join(__dirname, 'nope.png'));
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /no such file/);
  assert.equal(run().status, 2);
});

/** Writes a file that is deleted after the test, and returns its path. */
function tempFile(t, name, bytes) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hudcheck-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  fs.writeFileSync(path.join(dir, name), bytes);
  return path.join(dir, name);
}

/** A plain black PNG. The reader doesn't look at the checksums, so they stay 0. */
function blackPng(width, height) {
  const chunk = (type, data) => {
    const size = Buffer.alloc(4);
    size.writeUInt32BE(data.length);
    return Buffer.concat([size, Buffer.from(type), data, Buffer.alloc(4)]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4);
  head[8] = 8; head[9] = 2; // 8-bit RGB
  const rows = zlib.deflateSync(Buffer.alloc(height * (1 + width * 3)));
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', head), chunk('IDAT', rows), chunk('IEND', Buffer.alloc(0))]);
}

test('a JPG gets a clear message', (t) => {
  const r = run(tempFile(t, 'photo.jpg', Buffer.from('ffd8ffe000104a464946', 'hex')));
  assert.equal(r.status, 2);
  assert.match(r.stderr, /photo\.jpg: not a PNG picture/);
});

test('a tiny picture is refused, like on the page', (t) => {
  const tiny = run(tempFile(t, 'tiny.png', blackPng(319, 180)));
  assert.equal(tiny.status, 2);
  assert.match(tiny.stderr, /only 319 x 180/);
  assert.equal(run(tempFile(t, 'small.png', blackPng(320, 180))).status, 0);
});

test('one bad file does not hide the results of the others', () => {
  const r = run(path.join(__dirname, 'nope.png'), example, '--json');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /nope\.png: no such file/);
  assert.deepEqual(JSON.parse(r.stdout).map((p) => p.file), [example]);
});
