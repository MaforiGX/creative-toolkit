import fs from 'node:fs';
import path from 'node:path';

/**
 * Builds a lightweight, standalone, zero-server Adobe CEP distribution folder:
 *   release/com.creativetoolkit.panel/
 * Contains ONLY CSXS/, dist/, cep/js/, cep/jsx/, and one-click installers.
 * NO node_modules, NO external server, NO npm install needed for end users!
 */
const root = process.cwd();
const outDir = path.join(root, 'release', 'com.creativetoolkit.panel');

const distDir = path.join(root, 'dist');
if (!fs.existsSync(distDir)) {
  console.error('Error: dist/ does not exist. Run "npm run build" first.');
  process.exit(1);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const copyTargets = [
  { from: 'CSXS', to: 'CSXS' },
  { from: 'dist', to: 'dist' },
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
    fs.cpSync(src, dst, { recursive: true });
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
console.log(`Packaged standalone CEP extension at: ${outDir}`);
console.log(`Total size: ${sizeMb} MB (no node_modules, no server required)`);
