import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dir = 'dist/skycast/browser/';
const files = readdirSync(dir);
const read = (file) => readFileSync(dir + file, 'utf8');
const dataUrl = (file, type) =>
  'data:' + type + ';base64,' + readFileSync(dir + file).toString('base64');
const main = files.find((file) => /^main-.*\.js$/.test(file));
const styles = files.find((file) => /^styles-.*\.css$/.test(file));

let code = read(main);
for (const file of ['coast.png', 'night.png', 'skycast.svg']) {
  if (!code.includes(file)) throw new Error('Missing asset in build: ' + file);
  const url = dataUrl(file, file.endsWith('.svg') ? 'image/svg+xml' : 'image/png');
  code = code.replaceAll(file, () => url);
}

const css = read(styles).replace(
  /url\(["']?(?:\.\/)?(media\/[^"')]+\.woff2)["']?\)/g,
  (_, file) => 'url("' + dataUrl(file, 'font/woff2') + '")',
);

const licenses =
  read('../3rdpartylicenses.txt') +
  '\n' +
  readFileSync('node_modules/@fontsource-variable/dm-sans/LICENSE', 'utf8');
const head = read('index.html')
  .split('<style>')[0]
  .replace('<base href="./">', '')
  .replace('skycast.svg', () => dataUrl('skycast.svg', 'image/svg+xml'));
const html = `${head}
<style>${css}</style>
</head>
<body>
  <app-root></app-root>
  <noscript>Turn on JavaScript to see the weather in Skycast.</noscript>
  <script type="module">${code.replace(/<\/script/gi, '<\\/script')}</script>
  <!-- ${licenses.replaceAll('--', '- -')} -->
</body>
</html>`;
writeFileSync('dist/Skycast.html', html);
console.log('Portable app ready in dist/Skycast.html');
