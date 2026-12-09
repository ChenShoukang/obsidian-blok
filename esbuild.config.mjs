import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const isProd = process.argv.includes('production');

const banner = `/*
  blok — Obsidian Plugin
  Modern ASCII Personal Life & Knowledge Workbench
  MIT License
*/`;

const buildOptions = {
  banner: { js: banner },
  entryPoints: ['src/obsidian/main.ts'],
  bundle: true,
  external: [
    'obsidian',
    'electron',
    '@codemirror/autocomplete',
    '@codemirror/collab',
    '@codemirror/commands',
    '@codemirror/language',
    '@codemirror/lint',
    '@codemirror/search',
    '@codemirror/state',
    '@codemirror/view',
    '@lezer/common',
    '@lezer/highlight',
    '@lezer/lr',
  ],
  format: 'cjs',
  target: 'es2020',
  logLevel: 'info',
  sourcemap: isProd ? false : 'inline',
  treeShaking: true,
  minify: isProd,
  outfile: 'main.js',
};

function syncReleaseFiles() {
  // Copy scoped plugin CSS to Obsidian's expected root `styles.css`
  fs.copyFileSync(path.resolve('src/styles/mono-os.css'), path.resolve('styles.css'));

  // Prepare clean `release/mono-os/` folder ready to copy into `.obsidian/plugins/`
  const releaseDir = path.resolve('release/blok');
  fs.mkdirSync(releaseDir, { recursive: true });
  for (const file of ['main.js', 'manifest.json', 'styles.css']) {
    fs.copyFileSync(path.resolve(file), path.join(releaseDir, file));
  }
  console.log('✓ Synced styles.css and release/blok/{main.js, manifest.json, styles.css}');
}

async function run() {
  if (isProd) {
    await esbuild.build(buildOptions);
    syncReleaseFiles();
  } else {
    const ctx = await esbuild.context(buildOptions);
    await ctx.watch();
    syncReleaseFiles();
    console.log('Watching Obsidian plugin build...');
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
