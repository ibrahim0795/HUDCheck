/* The command-line checker: node tools/check.js screenshot.png --device=steam-deck */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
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
