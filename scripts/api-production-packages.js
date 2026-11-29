const fs = require('fs');
const path = require('path');
const { runNpm } = require('./run-npm');

const rootDir = path.resolve(__dirname, '..');
const sourceDir = path.join(rootDir, 'api', 'node_modules');

function listProductionDependencies(cwd) {
  return runNpm(['ls', '--omit=dev', '--parseable', '--all', '--logs-max=0'], {
    cwd,
    encoding: 'utf8',
  });
}

function isRootSharpDevError(listed) {
  if (listed.status !== 1) return false;
  const diagnostics = (listed.stderr || '').trim().split(/\r?\n/)
    .map((line) => line.replace(/^npm (?:error|ERR!) /, ''))
    .filter((line) => line !== 'Log files were not written due to the config logs-max=0');
  const version = '0.35.5';
  const name = ['@img/sharp-wasm32', 'sharp'].find((candidate) =>
    diagnostics.includes(`invalid: ${candidate}@${version} ${path.join(rootDir, 'node_modules', candidate)}`));
  if (!name || diagnostics.length !== 2 || !diagnostics.includes('code ELSPROBLEMS')) return false;

  const rootPackages = require('../package-lock.json').packages;
  const apiPackages = require('../api/package-lock.json').packages;
  const entry = rootPackages[`node_modules/${name}`];
  if (entry?.version !== version || entry.dev !== true) return false;

  // The API's npm invocation can misread icon-gen's dev edge because the
  // Sharp security override applies when npm starts at the desktop root.
  if (name === 'sharp' && require('../package.json').overrides?.sharp !== '$sharp') return false;

  // Check incoming dependency edges in both lockfiles, including the linked
  // root manifest's production edges recorded in the API lockfile.
  const references = (pkg) => ['dependencies', 'optionalDependencies', 'peerDependencies']
    .some((field) => Object.entries(pkg[field] || {}).some(([dependency, spec]) =>
      dependency === name || spec.startsWith(`npm:${name}@`)));
  if (!Object.values(rootPackages).some((pkg) => pkg.dev === true && references(pkg)) ||
      Object.values(rootPackages).some((pkg) => pkg.dev !== true && references(pkg)) ||
      Object.values(apiPackages).some((pkg) => pkg.dev !== true && references(pkg))) {
    return false;
  }

  // Validate the installed root production tree independently. Here npm
  // starts at the root package and can apply --omit=dev to its own dev edges.
  const rootListing = listProductionDependencies(rootDir);
  const installedPath = path.join(rootDir, 'node_modules', name);
  return rootListing.status === 0 && !rootListing.error && !rootListing.signal &&
    rootListing.stdout?.trim() &&
    !rootListing.stdout.split(/\r?\n/).some((line) => path.normalize(line) === installedPath);
}

/*
 * Leave the development tooling behind.
 *
 * The archive used to be the whole of api/node_modules, so eslint, prettier,
 * the docs generator and everything they drag in were downloaded by every shop
 * that installed Posnic and never once used. npm knows exactly which packages
 * the application needs at runtime, so ask it rather than maintaining a list
 * by hand that would be wrong within a month.
 *
 * Only top level entries are excluded. A dev package nested inside a
 * production one is rare and small, and excluding by name recursively could
 * remove a copy something real depends on.
 */
function productionPackages() {
  const apiDir = path.dirname(sourceDir);
  const listed = listProductionDependencies(apiDir);
  // A stale install can omit a newly declared dependency while still returning
  // a partial tree. Never cache or ship that tree as a valid runtime.
  if (listed.error || listed.signal || !listed.stdout?.trim() ||
      (listed.status !== 0 && !isRootSharpDevError(listed))) {
    throw new Error('API production dependencies are incomplete. Run npm ci in api before packaging.\n' +
      `npm ls in ${apiDir} (status: ${listed.status}, signal: ${listed.signal || 'none'}).\n` +
      (listed.error?.message || listed.stderr?.trim() || 'npm ls did not return a valid dependency tree'));
  }

  // npm can report a link using its target path. Verify it independently
  // before keeping the local archive entry.
  const posnicLink = path.join(sourceDir, 'posnic');
  if (!fs.lstatSync(posnicLink, { throwIfNoEntry: false })?.isSymbolicLink() ||
      fs.realpathSync(posnicLink) !== fs.realpathSync(rootDir)) {
    throw new Error(`API production dependencies are incomplete. Expected ${posnicLink} to link to ${rootDir}. Run npm ci in api before packaging.`);
  }
  const keep = new Set(['posnic']);
  for (const line of listed.stdout.split(/\r?\n/)) {
    if (!path.isAbsolute(line)) continue;
    const relative = path.relative(sourceDir, line);
    const [first, second] = relative.split(path.sep);
    if (!first || first === '..' || path.isAbsolute(relative)) continue;
    if (first.startsWith('@')) {
      if (second) keep.add(`${first}/${second}`);
    } else {
      keep.add(first);
    }
  }

  return keep;
}

module.exports = { productionPackages };
