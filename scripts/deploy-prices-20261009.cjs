const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const cp = require('node:child_process');
const root = fs.realpathSync('/opt/adronlaveno/current');
if (!root.startsWith('/opt/adronlaveno/')) throw Error('Wrong target');
const bundle = JSON.parse(Buffer.from(process.argv[2], 'base64').toString());
const edits = { 'preview-172769': [45.99, 75.99], 'preview-r165171': [45.99, 76.99], 'preview-bnsht61': [49.99, 78.99], 'preview-163373': [45.99, 75.99], 'preview-teasel': [59.99, 78.99] };
const catalogPath = path.join(root, 'data/candidates/local-preview-catalog.json');
const oldCatalog = fs.readFileSync(catalogPath);
const catalog = JSON.parse(oldCatalog);
const storePath = path.join(root, 'src/stores/cart-store.ts');
if (crypto.createHash('sha256').update(fs.readFileSync(storePath)).digest('hex') !== '048cb969d0ab325b52d2d9deac5a7394b66d88a8e78ba1adff67a4593280b107') throw Error('Cart source changed; abort');
if (fs.existsSync(path.join(root, 'src/app/api/cart/reprice/route.ts'))) throw Error('Reprice route already exists');
for (const [handle, [oldPrice, newPrice]] of Object.entries(edits)) {
  const product = catalog.products.find(p => p.handle === handle);
  if (!product || product.variants.some(v => v.price !== oldPrice)) throw Error('Price conflict: ' + handle);
  for (const variant of product.variants) {
    variant.price = newPrice;
    for (const key of ['compareAtPrice', 'compare_at_price']) if (variant[key] != null && variant[key] <= newPrice) delete variant[key];
  }
  for (const key of ['compareAtPrice', 'compare_at_price']) if (product[key] != null && product[key] <= newPrice) delete product[key];
}
const backup = '/root/adronlaveno-prices-20261009-' + Date.now();
fs.mkdirSync(backup, { mode: 0o700 });
const targets = ['data/candidates/local-preview-catalog.json', ...Object.keys(bundle)];
for (const rel of targets) {
  const file = path.join(root, rel);
  if (fs.existsSync(file)) { const dest = path.join(backup, rel); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(file, dest); }
}
fs.writeFileSync(path.join(backup, 'manifest.json'), JSON.stringify({ root, targets, edits }, null, 2));
cp.execFileSync('cp', ['-a', path.join(root, '.next'), path.join(backup, '.next')]);
function writeAtomic(rel, content) {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.prices-tmp', content);
  cp.execFileSync('chown', ['adronlaveno:adronlaveno', file + '.prices-tmp']);
  fs.renameSync(file + '.prices-tmp', file);
}
try {
  writeAtomic('data/candidates/local-preview-catalog.json', JSON.stringify(catalog, null, 2) + '\n');
  for (const [rel, encoded] of Object.entries(bundle)) writeAtomic(rel, Buffer.from(encoded, 'base64'));
  console.log('BACKUP=' + backup);
  cp.execFileSync('chown', ['-R', 'adronlaveno:adronlaveno', path.join(root, '.next')]);
  cp.execFileSync('su', ['-s', '/bin/bash', 'adronlaveno', '-c', "cd '" + root + "' && npm run build"], { stdio: 'inherit' });
  cp.execFileSync('systemctl', ['restart', 'adronlaveno']);
  console.log('DEPLOY_SUCCESS');
} catch (error) {
  for (const rel of targets) { const old = path.join(backup, rel); if (fs.existsSync(old)) writeAtomic(rel, fs.readFileSync(old)); else if (fs.existsSync(path.join(root, rel))) fs.unlinkSync(path.join(root, rel)); }
  cp.execFileSync('mv', [path.join(root, '.next'), path.join(backup, 'failed-build')]);
  cp.execFileSync('cp', ['-a', path.join(backup, '.next'), path.join(root, '.next')]);
  cp.execFileSync('systemctl', ['restart', 'adronlaveno']);
  console.error('ROLLED_BACK', error.message);
  process.exit(1);
}
