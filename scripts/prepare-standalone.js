const fs = require('fs');
const path = require('path');

// Firebase App Hosting's Next.js adapter copies every top-level project entry
// into `.next/standalone` after `npm run build`. Since App Hosting checks out
// the full GitHub repo, that would otherwise put `.git` (and other dev-only
// folders) inside the production image, adding ~190 MB for every deploy.
//
// Creating an empty placeholder in `.next/standalone` with the same name makes
// the adapter skip that entry because it already exists in the output bundle.

const root = process.cwd();
const standalone = path.join(root, '.next', 'standalone');

if (!fs.existsSync(standalone)) {
  console.log('[prepare-standalone] .next/standalone bulunamadı; atlanıyor.');
  process.exit(0);
}

const workspaceOnlyEntries = [
  '.git',
  '.agents',
  '.idx',
  '.tools',
  '.vscode',
  '.aiexclude',
  'scratch',
];

let blocked = 0;

for (const name of workspaceOnlyEntries) {
  const source = path.join(root, name);
  if (!fs.existsSync(source)) continue;

  const target = path.join(standalone, name);
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
  }

  if (fs.statSync(source).isDirectory()) {
    fs.mkdirSync(target, { recursive: true });
  } else {
    fs.writeFileSync(target, '');
  }
  blocked += 1;
}

console.log(`[prepare-standalone] ${blocked} geliştirme klasörü/dosyası imaj dışında bırakıldı.`);
