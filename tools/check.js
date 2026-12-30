/* Check screenshots from the command line, for example when a game is built:
 *
 *   node tools/check.js screenshot.png --device=steam-deck
 *   node tools/check.js a.png b.png --device=tv --json
 *
 * Prints the findings for each picture. Exits 1 when a problem is found
 * (with --strict, warnings fail too), 2 for a bad command line or a file
 * that cannot be checked (the other files are still listed), and 0 when
 * everything passes. Nothing to install: the checks and the PNG reader are
 * the ones the page and tests already use.
 */
'use strict';
const HC = require('../js/core/color.js');
for (const f of ['core/text-model', 'core/textfinder', 'core/analyze', 'core/measure-box', 'devices', 'tags', 'checks/text-size', 'checks/contrast', 'checks/color-blindness']) require(`../js/${f}.js`);
const readPng = require('../tests/png.js');

const usage = () => [
  'Usage: node tools/check.js <screenshot.png> [more.png ...] [--device=<id>] [--json] [--strict]',
  '',
  'Devices: ' + HC.devices.map((d) => d.id).join(', ') + ' (default: steam-deck)',
  'Exit code: 1 if a problem is found (--strict: warnings too), 2 for bad usage or a file that cannot be checked.',
].join('\n');

function main(argv) {
  const files = [];
  let deviceId = 'steam-deck', json = false, strict = false;
  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') { console.log(usage()); return 0; }
    else if (arg === '--json') json = true;
    else if (arg === '--strict') strict = true;
    else if (arg.startsWith('--device=')) deviceId = arg.slice('--device='.length);
    else if (arg.startsWith('-')) { console.error(`Unknown option: ${arg}\n\n${usage()}`); return 2; }
    else files.push(arg);
  }
  const device = HC.devices.find((d) => d.id === deviceId);
  if (!device) {
    console.error(`Unknown device: ${deviceId}\n\n${usage()}`);
    return 2;
  }
  if (!files.length) { console.error(usage()); return 2; }

  const reports = [];
  let failed = false, skipped = false;
  for (const file of files) {
    let image;
    try {
      image = readPng(file);
      // The page refuses these too: finding nothing in them would look like a pass.
      if (image.width < 320 || image.height < 180) throw new Error(`only ${image.width} x ${image.height}. Use a full screenshot of your game.`);
    } catch (e) {
      console.error(`Cannot check ${file}: ${e.code === 'ENOENT' ? 'no such file' : e.message}`);
      skipped = true;
      continue;
    }
    const { texts, findings } = HC.analyze(image, device);
    reports.push({
      file, width: image.width, height: image.height, device: device.id, texts: texts.length,
      findings: findings.map((f) => ({
        check: f.check, level: f.level, title: f.title, detail: f.detail, fix: f.fix,
        ...(f.box ? { box: f.box } : {}), ...(f.box2 ? { box2: f.box2 } : {}),
      })),
    });
    if (findings.some((f) => f.level === 'problem' || (strict && f.level === 'warning'))) failed = true;
  }

  if (!reports.length) return 2;
  if (json) {
    console.log(JSON.stringify(reports, null, 2));
  } else {
    for (const r of reports) {
      console.log(`${r.file} (${r.width}x${r.height}, on ${device.on}): ${r.texts} piece${r.texts === 1 ? '' : 's'} of text found`);
      if (!r.findings.length) console.log('  No problems found.');
      for (const f of r.findings) {
        console.log(`  ${f.level}: ${f.title}`);
        console.log(`    ${f.detail}`);
        if (f.fix) console.log(`    Fix: ${f.fix}`);
      }
    }
    const problems = reports.flatMap((r) => r.findings).filter((f) => f.level === 'problem').length;
    const warnings = reports.flatMap((r) => r.findings).filter((f) => f.level === 'warning').length;
    console.log(`${problems} problem${problems === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}`);
  }
  return skipped ? 2 : failed ? 1 : 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { main };
