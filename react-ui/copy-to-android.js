/**
 * Generates a single self-contained HTML file for Android WebView.
 * All CSS, JS, and fonts are inlined — no external requests needed.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync, rmSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const distDir = join(__dirname, 'dist');
const assetsDir = join(__dirname, '..', 'app', 'src', 'main', 'assets', 'react-ui');

if (!existsSync(distDir)) {
  console.error('dist/ not found. Run `npm run build` first.');
  process.exit(1);
}

// Find the hashed JS and CSS files in dist/assets/
const assetsDist = join(distDir, 'assets');
const jsFile = readdirSync(assetsDist).find(f => f.endsWith('.js'));
const cssFile = readdirSync(assetsDist).find(f => f.endsWith('.css'));

if (!jsFile || !cssFile) {
  console.error('JS or CSS file not found in dist/assets/');
  process.exit(1);
}

// Read built files
const jsContent = readFileSync(join(assetsDist, jsFile), 'utf-8');
// Replace dvh with vh — Android WebView doesn't support dvh,
// and has no browser chrome reflow so vh is correct
const cssContent = readFileSync(join(assetsDist, cssFile), 'utf-8').replace(/dvh/g, 'vh');

// Read fonts.css and replace font URLs with base64 data URIs
const fontsCssPath = join(distDir, 'fonts', 'fonts.css');
let fontsCss = readFileSync(fontsCssPath, 'utf-8');
const fontsDir = join(distDir, 'fonts');
const fontFiles = readdirSync(fontsDir).filter(f => f.endsWith('.ttf'));

for (const fontFile of fontFiles) {
  const fontData = readFileSync(join(fontsDir, fontFile));
  const base64 = fontData.toString('base64');
  fontsCss = fontsCss.replace(`./${fontFile}`, `data:font/ttf;base64,${base64}`);
}

// Escape </script in JS to prevent premature HTML tag closing
const safeJs = jsContent.replace(/<\/script/gi, '<\\/script');

// Build self-contained HTML
const inlineHtml = `<!doctype html>
<html lang="en" data-theme="light">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
    <meta name="theme-color" content="#F2EDE3" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <script>try{var t=localStorage.getItem('reliquum-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;}catch(e){}</script>
    <title>Reliquum</title>
    <style>${fontsCss}${cssContent}</style>
  </head>
  <body>
    <div id="root"></div>
    <script>${safeJs}</script>
  </body>
</html>`;

// Clean and write
if (existsSync(assetsDir)) rmSync(assetsDir, { recursive: true, force: true });
mkdirSync(assetsDir, { recursive: true });
writeFileSync(join(assetsDir, 'index.html'), inlineHtml);

const sizeKB = (Buffer.byteLength(inlineHtml) / 1024).toFixed(0);
console.log(`Inline HTML gerado: ${sizeKB} KB -> app/src/main/assets/react-ui/index.html`);
