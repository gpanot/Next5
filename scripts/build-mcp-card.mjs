// Builds the home video card (src/mcpCard) into one HTML page, saved as a string the MCP server sends to chat apps.
// Run `npm run build:mcp-card` after a change in src/mcpCard. A test fails when the saved page is out of date.

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const OUT = `${root}src/server/mcp/videoCardHtml.generated.ts`;

export async function buildCardFile() {
  const [js, css] = await Promise.all(['main.ts', 'card.css'].map(async (file) => {
    const result = await build({
      entryPoints: [`${root}src/mcpCard/${file}`], bundle: true, minify: true, write: false, format: 'esm',
      target: ['es2022', 'chrome123', 'safari17.5', 'firefox120'], legalComments: 'none', absWorkingDir: root, logLevel: 'warning',
    });
    return result.outputFiles[0].text.trim();
  }));
  const html = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
    + `<meta name="color-scheme" content="light dark"><title>Next5 home video</title><style>${css}</style></head>`
    + `<body><main id="card" aria-live="polite"></main><script type="module">${js.replaceAll('</script', '<\\/script')}</script></body></html>`;
  return `// Built from src/mcpCard by \`npm run build:mcp-card\`. Do not edit.\nexport const VIDEO_CARD_HTML: string = ${JSON.stringify(html)};\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const next = await buildCardFile();
  if ((await readFile(OUT, 'utf8').catch(() => '')) !== next) await writeFile(OUT, next);
  console.log(`Card built: ${Math.round(next.length / 1024)} KB`);
}
