// Renders the synthetic marketing screens at 2x density (1200x600 CSS -> 2400x1200 PNG).
// Usage: node tools/screens-v3/render.mjs  (needs playwright + a Chromium build)
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '../../assets/product-screenshots');
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const p = await b.newPage({ viewport: { width: 1200, height: 600 }, deviceScaleFactor: 2 });
for (const [hash, file] of [['dashboard', 'dashboard-demo-v3.png'], ['solicitacoes', 'solicitacoes-demo-v3.png'], ['analise', 'analise-ia-demo-v3.png']]) {
  await p.goto('file://' + path.join(here, 'screens.html') + '?s=' + hash);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
  await p.screenshot({ path: path.join(out, file) });
  console.log(file);
}
await b.close();
