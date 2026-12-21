import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
const source = (path) => readFile(path, 'utf8');
const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  write: false,
  legalComments: 'none',
  target: 'es2020',
});
const css = await source('src/style.css');
const template = await source('src/page.html');
const license = await source('node_modules/three/LICENSE');
await writeFile(
  'index.html',
  template
    .replace('/*CSS*/', () => css)
    .replace('/*JS*/', () => result.outputFiles[0].text.replace(/[ \t]+$/gm, '').replace(/<\/script/gi, '<\\/script'))
    .replace('<!--LICENSE-->', () => '<!--\nThree.js\n' + license + '\n-->'),
);
