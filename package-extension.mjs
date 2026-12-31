import fs from 'node:fs';
import path from 'node:path';

/**
 * Copies Vite's built dist/ into cep/app/ (NOT gitignored!) and packages
 * a standalone, zero-server Adobe CEP distribution folder:
 *   release/com.creativetoolkit.panel/
 * NO node_modules, NO external server, NO npm install needed for end users!
 */
const root = process.cwd();
const distDir = path.join(root, 'dist');
const cepAppDir = path.join(root, 'cep', 'app');
const outDir = path.join(root, 'release', 'com.creativetoolkit.panel');

if (!fs.existsSync(distDir)) {
  console.error('Error: dist/ does not exist. Run "npm run build" first.');
  process.exit(1);
}

// Keep cep/app/ synced with the latest production build so GitHub downloads work out-of-the-box
// Exclude chat reference uploads under assets/aistudio/ so the packaged extension stays compact
fs.rmSync(cepAppDir, { recursive: true, force: true });
fs.mkdirSync(cepAppDir, { recursive: true });
fs.cpSync(distDir, cepAppDir, {
  recursive: true,
  filter: (src) => {
    const normalized = src.replace(/\\/g, '/');
    return !normalized.includes('/assets/aistudio');
  },
});

// Package standalone release folder using cep/app (never named dist so gitignore won't strip it)
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const copyTargets = [
  { from: 'CSXS', to: 'CSXS' },
  { from: path.join('cep', 'app'), to: path.join('cep', 'app') },
  { from: path.join('cep', 'js'), to: path.join('cep', 'js') },
  { from: path.join('cep', 'jsx'), to: path.join('cep', 'jsx') },
  { from: 'install-adobe-windows.bat', to: 'install-windows.bat' },
  { from: 'install-adobe-macos.sh', to: 'install-macos.sh' },
  { from: 'README.md', to: 'README.md' },
];

for (const item of copyTargets) {
  const src = path.join(root, item.from);
  const dst = path.join(outDir, item.to);
  if (fs.existsSync(src)) {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    if (dst.endsWith('.bat')) {
      const text = fs.readFileSync(src, 'utf8').replace(/\r?\n/g, '\r\n');
      fs.writeFileSync(dst, text, 'ascii');
    } else {
      fs.cpSync(src, dst, { recursive: true });
    }
  }
}

function folderSize(dir) {
  let bytes = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) bytes += folderSize(full);
    else bytes += fs.statSync(full).size;
  }
  return bytes;
}

const sizeMb = (folderSize(outDir) / (1024 * 1024)).toFixed(2);
console.log(`Synced compiled panel to: ${cepAppDir}`);
console.log(`Packaged standalone CEP extension at: ${outDir}`);
console.log(`Total size: ${sizeMb} MB (zero dist/ gitignore issues, no node_modules, no server)`);
