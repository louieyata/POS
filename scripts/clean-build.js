const fs = require('node:fs');
const path = require('node:path');

const root = fs.realpathSync(path.resolve(__dirname, '..'));
for (const relative of ['dist', 'builds/api-runtime']) {
  const target = path.join(root, relative);
  if (!fs.existsSync(target)) continue;
  if (fs.realpathSync(target) !== target) {
    throw new Error(`Refusing to clean a redirected build directory: ${relative}`);
  }
  fs.rmSync(target, { recursive: true, force: true });
  console.log(`Removed ${relative}`);
}
