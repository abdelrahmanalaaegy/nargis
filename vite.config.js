import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync, cpSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const legacyFiles = [
  'backend.js','app.js','n02.js','n03.js','n04.js','n05.js','n06.js','n07.js','demo.js','n09.js',
  'n12.js','n13.js','n14.js','n15.js','n16.js','reference-ui.js','video-ui05.js','n29-roles.js',
  'startup.js','boot-mode.js','sw.js','icon.svg','manifest.webmanifest','business.webmanifest','control.webmanifest','_headers'
];

function legacyShell() {
  let outputDirectory = path.join(root, 'dist');
  return {
    name: 'nargis-safe-static-shell',
    configResolved(config) { outputDirectory = config.build.outDir; },
    closeBundle() {
      const out = outputDirectory;
      for (const file of legacyFiles) copyFileSync(path.join(root, file === 'n29-roles.js' ? 'scripts/n29-roles.js' : file), path.join(out, file));
      const ordered=legacyFiles.slice(0,legacyFiles.indexOf('startup.js'));
      const runtime=ordered.map(file=>readFileSync(path.join(root,file==='n29-roles.js'?'scripts/n29-roles.js':file),'utf8')).join('\n;\n');
      writeFileSync(path.join(out,'legacy-runtime.js'),runtime);
      for (const dir of ['assets/brand','assets/visual-lock','assets/hd']) cpSync(path.join(root, dir), path.join(out, dir), { recursive: true });
      for (const file of readdirSync(path.join(root, 'assets')).filter(x => /^editorial-(hero|merchant)-(640|960)\.webp$/.test(x)))
        copyFileSync(path.join(root, 'assets', file), path.join(out, 'assets', file));
      // Vite rewrites manifest links into build/; their relative start_url, id and icons
      // must resolve from the site root instead. Use the canonical copied manifests.
      for (const [entry, manifest] of [['index.html','manifest.webmanifest'],['business.html','business.webmanifest'],['control.html','control.webmanifest']]) {
        const file = path.join(out, entry);
        const html = readFileSync(file, 'utf8');
        const link = /<link\b[^>]*\brel="manifest"[^>]*>/g;
        if ((html.match(link) || []).length !== 1) throw new Error('Invalid manifest link: ' + entry);
        writeFileSync(file, html.replace(link, '<link rel="manifest" href="./' + manifest + '">'));
      }
      const buildDir = path.join(out, 'build');
      const buildFiles = existsSync(buildDir) ? readdirSync(buildDir).filter(x => /\.(js|css|webmanifest|svg)$/.test(x)).sort() : [];
      const shellFiles = readdirSync(out, { recursive: true }).map(String).filter(file => file !== 'sw.js' && statSync(path.join(out, file)).isFile()).sort();
      const digest = createHash('sha256');
      for (const file of shellFiles) digest.update(file).update('\0').update(readFileSync(path.join(out, file)));
      const version = digest.digest('hex').slice(0, 10);
      let sw = readFileSync(path.join(out, 'sw.js'), 'utf8');
      sw = sw.replace(/const CACHE='[^']+';/, `const CACHE='nargis-shell-react-v2-${version}';`);
      sw = sw.replace("const SHELL=['./','./index.html',", `const SHELL=['./','./index.html','./business.html','./control.html','./business.webmanifest','./control.webmanifest',${buildFiles.map(x => `'./build/${x}'`).join(',')},`);
      writeFileSync(path.join(out, 'sw.js'), sw);
    }
  };
}

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [react(), legacyShell()],
  build: {
    outDir: process.env.NARGIS_DIST_DIR || 'dist',
    emptyOutDir: true,
    assetsDir: 'build',
    rollupOptions: { input: { resident: path.join(root, 'index.html'), business: path.join(root, 'business.html'), control: path.join(root, 'control.html') } }
  },
  server: { historyApiFallback: true }
});
