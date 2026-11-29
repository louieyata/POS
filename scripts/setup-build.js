const fs = require('node:fs');
const path = require('node:path');
const { runNpm } = require('./run-npm');

const root = path.resolve(__dirname, '..');
const [minimumMajor, minimumMinor] = fs.readFileSync(path.join(root, '.nvmrc'), 'utf8').trim().split('.').map(Number);
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < minimumMajor || (major === minimumMajor && minor < minimumMinor)) {
  throw new Error('Install a supported Node.js version first (see docs/BUILD_INSTRUCTIONS.md).');
}

for (const project of ['.', 'api', 'frontend']) {
  console.log(`[setup] Installing locked dependencies in ${project}`);
  const result = runNpm(['ci', '--include=dev'], { cwd: path.join(root, project), stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
