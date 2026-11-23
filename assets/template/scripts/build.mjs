// Bundle src/ and inline everything (fonts, CSS, data, code) into
// dist/presentation.html, which then needs no server or network.
//   node scripts/build.mjs          build once
//   node scripts/build.mjs --serve  rebuild on every change under src/ or data/
import { build, context } from 'esbuild';
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist', 'presentation.html');

const FONTS = [
  ['Inter-Regular.woff2', 400, 'normal'],
  ['Inter-SemiBold.woff2', 600, 'normal'],
  ['Inter-Italic.woff2', 400, 'italic'],
];

function fontFaces() {
  return FONTS.map(([file, weight, style]) => {
    const data = readFileSync(join(root, 'node_modules', 'inter-ui', 'web', file)).toString('base64');
    return `@font-face{font-family:"Inter";font-weight:${weight};font-style:${style};font-display:block;src:url(data:font/woff2;base64,${data}) format("woff2");}`;
  }).join('\n');
}

// Logos: every image in assets/logos/, keyed by file name, as data URIs
// (`import logos from 'virtual:logos'`). A missing logo should fall back to a name.
const LOGOS = join(root, 'assets', 'logos');
const MIME = { '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const logos = {
  name: 'logos',
  setup(b) {
    b.onResolve({ filter: /^virtual:logos$/ }, () => ({ path: 'logos', namespace: 'logos' }));
    b.onLoad({ filter: /.*/, namespace: 'logos' }, () => {
      const found = {};
      for (const file of existsSync(LOGOS) ? readdirSync(LOGOS) : []) {
        const mime = MIME[extname(file).toLowerCase()];
        if (mime) found[basename(file, extname(file))] = `data:${mime};base64,${readFileSync(join(LOGOS, file)).toString('base64')}`;
      }
      return { contents: `export default ${JSON.stringify(found)};`, loader: 'js', watchDirs: [LOGOS] };
    });
  },
};

const options = {
  entryPoints: [join(root, 'src', 'main.js')],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  write: false,
  outdir: join(root, 'build'),
  loader: { '.json': 'json' },
  plugins: [logos],
  legalComments: 'inline',
  logLevel: 'warning',
};

function assemble(result) {
  const js = result.outputFiles.find((f) => f.path.endsWith('.js')).text;
  const css = result.outputFiles.find((f) => f.path.endsWith('.css')).text;
  const shell = readFileSync(join(root, 'index.html'), 'utf8');
  const html = shell
    .replace('/*@DECK_CSS@*/', () => `${fontFaces()}\n${css}`)
    .replace('/*@DECK_JS@*/', () => js.replace(/<\/script/gi, '<\\/script'));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  console.log(`wrote ${out} (${(html.length / 1024).toFixed(0)} kB)`);
}

if (process.argv.includes('--serve')) {
  const ctx = await context({
    ...options,
    plugins: [logos, { name: 'assemble', setup: (b) => b.onEnd((r) => r.errors.length || assemble(r)) }],
  });
  await ctx.watch();
  console.log('watching src/ and data/; reload dist/presentation.html after each rebuild');
} else {
  assemble(await build(options));
}
