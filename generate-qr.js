const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const QRCode = require('D:/Downloads/node_modules/npm/node_modules/qrcode-terminal/vendor/QRCode');

const DEFAULT_URL = 'https://predator4248.github.io/pankh/';

function crc32(buf) {
  let table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = ((c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1));
    table[i] = c;
  }
  let crc = 0 ^ (-1);
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xFF];
  return (crc ^ (-1)) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const toCrc = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(toCrc), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function buildQrMatrix(url) {
  const qr = new QRCode(-1, 0); // 0 = QRErrorCorrectLevel.M (15% error correction)
  qr.addData(url);
  qr.make();
  const count = qr.getModuleCount();
  const matrix = [];
  for (let r = 0; r < count; r++) {
    const row = [];
    for (let c = 0; c < count; c++) {
      row.push(qr.isDark(r, c));
    }
    matrix.push(row);
  }
  return { matrix, count };
}

function generateSvg(url, margin = 4) {
  const { matrix, count } = buildQrMatrix(url);
  const total = count + margin * 2;
  let paths = '';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (matrix[r][c]) {
        const x = c + margin;
        const y = r + margin;
        paths += `M${x},${y}h1v1h-1z `;
      }
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="512" height="512" shape-rendering="crispEdges">
  <rect width="${total}" height="${total}" fill="#ffffff"/>
  <path d="${paths.trim()}" fill="#0f172a"/>
</svg>`;
}

function generatePng(url, scale = 20, margin = 4) {
  const { matrix, count } = buildQrMatrix(url);
  const totalModules = count + margin * 2;
  const size = totalModules * scale;
  const rowBytes = 1 + size * 3;
  const raw = Buffer.alloc(size * rowBytes);

  for (let y = 0; y < size; y++) {
    const rowOffset = y * rowBytes;
    raw[rowOffset] = 0; // Filter byte: None
    const qrY = Math.floor(y / scale) - margin;

    for (let x = 0; x < size; x++) {
      const qrX = Math.floor(x / scale) - margin;
      const isDark = (qrY >= 0 && qrY < count && qrX >= 0 && qrX < count) ? matrix[qrY][qrX] : false;
      const pixelOffset = rowOffset + 1 + x * 3;
      if (isDark) {
        raw[pixelOffset] = 15;     // #0f
        raw[pixelOffset + 1] = 23; // #17
        raw[pixelOffset + 2] = 42; // #2a
      } else {
        raw[pixelOffset] = 255;
        raw[pixelOffset + 1] = 255;
        raw[pixelOffset + 2] = 255;
      }
    }
  }

  const deflated = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflated),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function generatePosterSvg(url) {
  const { matrix, count } = buildQrMatrix(url);
  const margin = 2;
  const total = count + margin * 2;
  let paths = '';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (matrix[r][c]) {
        const x = c + margin;
        const y = r + margin;
        paths += `M${x},${y}h1v1h-1z `;
      }
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 820" width="600" height="820" font-family="'Plus Jakarta Sans', system-ui, -apple-system, sans-serif">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4f46e5" />
      <stop offset="100%" stop-color="#7c3aed" />
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="12" stdDeviation="16" flood-color="#000000" flood-opacity="0.15" />
    </filter>
  </defs>

  <!-- Background -->
  <rect width="600" height="820" fill="#f8fafc" rx="24"/>
  <rect width="600" height="230" fill="url(#bgGrad)" rx="24"/>

  <!-- Header Badge -->
  <rect x="220" y="32" width="160" height="32" rx="16" fill="rgba(255,255,255,0.2)"/>
  <text x="300" y="53" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="700" letter-spacing="1.5">OFFICIAL PORTAL</text>

  <!-- Title -->
  <text x="300" y="112" text-anchor="middle" fill="#ffffff" font-size="36" font-weight="800" letter-spacing="0.5">PANKH CLUB</text>
  <text x="300" y="145" text-anchor="middle" fill="#e0e7ff" font-size="16" font-weight="500">Event Pass Registration &amp; Check-In</text>

  <!-- Main QR Card -->
  <g transform="translate(75, 180)" filter="url(#shadow)">
    <rect width="450" height="490" fill="#ffffff" rx="24" stroke="#e2e8f0" stroke-width="1.5"/>

    <!-- Instruction -->
    <text x="225" y="44" text-anchor="middle" fill="#0f172a" font-size="20" font-weight="700">Scan to Open Website</text>
    <text x="225" y="70" text-anchor="middle" fill="#64748b" font-size="14">Point your phone camera to register instantly</text>

    <!-- QR Code Container -->
    <rect x="50" y="95" width="350" height="350" fill="#ffffff" rx="16" stroke="#f1f5f9" stroke-width="2"/>
    <svg x="65" y="110" width="320" height="320" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges">
      <path d="${paths.trim()}" fill="#0f172a"/>
    </svg>
  </g>

  <!-- Footer Link -->
  <g transform="translate(0, 715)">
    <text x="300" y="24" text-anchor="middle" fill="#4f46e5" font-size="15" font-weight="600">${url}</text>
    <text x="300" y="48" text-anchor="middle" fill="#94a3b8" font-size="13">Works directly in Safari, Chrome, Samsung Internet &amp; Lens</text>
  </g>
</svg>`;
}

// Generate files
const svg = generateSvg(DEFAULT_URL);
fs.writeFileSync(path.join(__dirname, 'pankh-qr-code.svg'), svg, 'utf8');
console.log('Saved pankh-qr-code.svg');

const png = generatePng(DEFAULT_URL, 20, 4);
fs.writeFileSync(path.join(__dirname, 'pankh-qr-code.png'), png);
console.log('Saved pankh-qr-code.png (' + png.length + ' bytes, 900x900px)');

const poster = generatePosterSvg(DEFAULT_URL);
fs.writeFileSync(path.join(__dirname, 'pankh-qr-card.svg'), poster, 'utf8');
console.log('Saved pankh-qr-card.svg');
