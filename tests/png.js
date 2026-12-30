/* A small PNG reader (8-bit RGB/RGBA, not interlaced) so the tests need no packages. */
'use strict';
const zlib = require('node:zlib');
const fs = require('node:fs');

module.exports = function readPng(file) {
  const b = fs.readFileSync(file);
  if (b.toString('latin1', 0, 8) !== '\x89PNG\r\n\x1a\n') throw new Error('not a PNG picture. Save the screenshot as PNG.');
  let p = 8, width = 0, height = 0, ch = 0;
  const parts = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      width = d.readUInt32BE(0); height = d.readUInt32BE(4);
      ch = { 2: 3, 6: 4 }[d[9]];
      if (d[8] !== 8 || !ch || d[12] !== 0) throw new Error('Unsupported PNG: ' + file);
    } else if (type === 'IDAT') parts.push(d);
    p += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(parts));
  const stride = width * ch, out = new Uint8ClampedArray(width * height * 4);
  let prev = new Uint8Array(stride), cur = new Uint8Array(stride);
  for (let y = 0, i = 0; y < height; y++) {
    const f = raw[i++];
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? cur[x - ch] : 0, up = prev[x], c = x >= ch ? prev[x - ch] : 0;
      let pred = 0;
      if (f === 1) pred = a;
      else if (f === 2) pred = up;
      else if (f === 3) pred = (a + up) >> 1;
      else if (f === 4) {
        const q = a + up - c, pa = Math.abs(q - a), pb = Math.abs(q - up), pc = Math.abs(q - c);
        pred = pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
      }
      cur[x] = raw[i++] + pred;
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4, s = x * ch;
      out[o] = cur[s]; out[o + 1] = cur[s + 1]; out[o + 2] = cur[s + 2]; out[o + 3] = ch === 4 ? cur[s + 3] : 255;
    }
    [prev, cur] = [cur, prev];
  }
  return { width, height, data: out };
};
