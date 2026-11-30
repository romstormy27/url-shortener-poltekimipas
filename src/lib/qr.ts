import path from 'path';
import fs from 'fs/promises';
import QRCode from 'qrcode';
import sharp from 'sharp';

const LOGO_PATH = path.join(process.cwd(), 'public', 'logo-poltekimipas.png');

export function buildShortUrl(slug: string): string {
  const domain = process.env.PUBLIC_SHORT_DOMAIN || 's.poltekimipas.ac.id';
  if (domain.startsWith('http://') || domain.startsWith('https://')) {
    return `${domain.replace(/\/$/, '')}/${slug}`;
  }
  return `https://${domain}/${slug}`;
}

export async function generateQrPng1024(shortUrl: string): Promise<Buffer> {
  const size = 1024;
  const qrBuffer = await QRCode.toBuffer(shortUrl, {
    type: 'png',
    errorCorrectionLevel: 'H',
    margin: 2,
    width: size,
    color: {
      dark: '#0E2A5C',
      light: '#FFFFFF',
    },
  });

  const badgeSize = 236;
  const logoSize = 196;
  const badgeRadius = 32;

  const badgeSvg = Buffer.from(
    `<svg width="${badgeSize}" height="${badgeSize}" viewBox="0 0 ${badgeSize} ${badgeSize}" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="${badgeSize - 4}" height="${badgeSize - 4}" rx="${badgeRadius}" fill="#FFFFFF" stroke="#0E2A5C" stroke-width="4"/>
    </svg>`
  );

  const logoResized = await sharp(LOGO_PATH)
    .resize(logoSize, logoSize, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .png()
    .toBuffer();

  const badgeOffset = Math.round((size - badgeSize) / 2);
  const logoOffset = Math.round((size - logoSize) / 2);

  return sharp(qrBuffer)
    .composite([
      { input: badgeSvg, top: badgeOffset, left: badgeOffset },
      { input: logoResized, top: logoOffset, left: logoOffset },
    ])
    .png()
    .toBuffer();
}

export async function generateQrSvgWithLogo(shortUrl: string): Promise<string> {
  const rawSvg = await QRCode.toString(shortUrl, {
    type: 'svg',
    errorCorrectionLevel: 'H',
    margin: 2,
    width: 1024,
    color: {
      dark: '#0E2A5C',
      light: '#FFFFFF',
    },
  });

  const logoBytes = await fs.readFile(LOGO_PATH);
  const logoDataUri = `data:image/png;base64,${logoBytes.toString('base64')}`;

  // Extract viewBox dimensions from qrcode's SVG so the centered shield scales cleanly at any size.
  const viewBoxMatch = rawSvg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
  const vbSize = viewBoxMatch ? Number(viewBoxMatch[1]) : 45;
  const badgeSize = Number((vbSize * 0.23).toFixed(2));
  const logoSize = Number((vbSize * 0.19).toFixed(2));
  const badgePos = Number(((vbSize - badgeSize) / 2).toFixed(2));
  const logoPos = Number(((vbSize - logoSize) / 2).toFixed(2));
  const radius = Number((badgeSize * 0.14).toFixed(2));
  const strokeW = Number((vbSize * 0.004).toFixed(3));

  const overlay = `<g aria-label="Logo Politeknik Imipas Indonesia">
    <rect x="${badgePos}" y="${badgePos}" width="${badgeSize}" height="${badgeSize}" rx="${radius}" fill="#FFFFFF" stroke="#0E2A5C" stroke-width="${strokeW}"/>
    <image href="${logoDataUri}" x="${logoPos}" y="${logoPos}" width="${logoSize}" height="${logoSize}" preserveAspectRatio="xMidYMid meet"/>
  </g></svg>`;

  return rawSvg.replace('</svg>', overlay);
}
