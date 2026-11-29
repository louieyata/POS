const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

function runNpm(args, options = {}) {
  const bin = path.dirname(process.execPath);
  const env = { ...(options.env || process.env) };
  const pathKey = process.platform === 'win32'
    ? Object.keys(env).find((key) => key.toLowerCase() === 'path') || 'PATH'
    : 'PATH';
  env[pathKey] = [bin, env[pathKey]].filter(Boolean).join(path.delimiter);
  const spawnOptions = { ...options, env };
  const cli = [
    env.npm_execpath,
    path.join(bin, 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    path.join(bin, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
  ].find((file) => file && path.isAbsolute(file) && /npm-cli\.js$/i.test(file) && fs.existsSync(file));
  if (cli) return spawnSync(process.execPath, [cli, ...args], spawnOptions);
  if (process.platform !== 'win32') return spawnSync('npm', args, spawnOptions);

  // Standard Windows npm.cmd launchers use npm-cli.js. Calling that file
  // directly avoids cmd.exe argument interpretation and Node's batch-file restriction.
  for (const dir of env[pathKey].split(path.delimiter)) {
    if (!path.isAbsolute(dir)) continue;
    const candidate = path.join(dir, 'node_modules', 'npm', 'bin', 'npm-cli.js');
    if (fs.existsSync(path.join(dir, 'npm.cmd')) && fs.existsSync(candidate)) {
      return spawnSync(process.execPath, [candidate, ...args], spawnOptions);
    }
  }
  return { status: null, error: new Error('npm CLI not found. Install Node.js with npm and restart VS Code, or run from npm.') };
}

module.exports = { runNpm };
