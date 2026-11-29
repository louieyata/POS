// Public installers obtain the signed sync component after cloud activation.
// The installed agent resolves its shared API modules through NODE_PATH.
const fs = require('node:fs');
const path = require('node:path');

const target = path.join(__dirname, '..', 'builds', 'sync-agent');
if (fs.existsSync(target) && (fs.lstatSync(target).isSymbolicLink() ||
    fs.readdirSync(target).some((entry) => entry !== '.placeholder'))) {
  throw new Error('Stale files in builds/sync-agent. Move that directory outside the POS checkout before packaging.');
}
console.log('[prepare-sync-agent] Public build: cloud activation installs the signed sync component.');
