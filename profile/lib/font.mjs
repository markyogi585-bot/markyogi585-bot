import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fontsDir = path.resolve(__dirname, '../fonts');

let regularBuf;
let boldBuf;

async function loadFonts() {
  if (!regularBuf) {
    regularBuf = await fs.readFile(path.join(fontsDir, 'JetBrainsMono-Regular.ttf'));
  }
  if (!boldBuf) {
    boldBuf = await fs.readFile(path.join(fontsDir, 'JetBrainsMono-Bold.ttf'));
  }
}

export async function buildFontFaceCss(text, weights = [400, 700]) {
  await loadFonts();
  const uniqueChars = [...new Set((text + ' 0123456789.-').split(''))].join('');
  const rules = [];

  if (weights.includes(400)) {
    const sub = await subsetFont(regularBuf, uniqueChars, { targetFormat: 'woff2' });
    rules.push(
      `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;src:url(data:font/woff2;base64,${sub.toString('base64')}) format('woff2');}`
    );
  }
  if (weights.includes(700)) {
    const sub = await subsetFont(boldBuf, uniqueChars, { targetFormat: 'woff2' });
    rules.push(
      `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;src:url(data:font/woff2;base64,${sub.toString('base64')}) format('woff2');}`
    );
  }

  return rules.join('');
}
