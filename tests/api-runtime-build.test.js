'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = path.join(__dirname, '..', 'scripts', 'prepare-api-runtime.js');
const source = fs.readFileSync(script, 'utf8');
const validation = fs.readFileSync(path.join(path.dirname(script), 'api-production-packages.js'), 'utf8');
const root = path.dirname(path.dirname(script));
const modules = path.join(root, 'api', 'node_modules');
const find = (...parts) => path.join(modules, ...parts);
const invalidPath = path.join(root, 'node_modules', '@img', 'sharp-wasm32');
const sharpError = `npm error code ELSPROBLEMS\nnpm error invalid: @img/sharp-wasm32@0.35.5 ${invalidPath}`;
const missingError = 'npm error missing: @aws-sdk/client-textract, required by api';
const listing = [
  root, find('express', 'node_modules', 'nested'),
  find('@aws-sdk', 'client-textract'), path.join(root, 'node_modules', 'icon-gen'),
  invalidPath,
].join('\n');

function inspect({ status = 0, stderr = '', error, target = root,
  rootListing = root, rootLock = require('../package-lock.json') } = {}) {
  const calls = [];
  const fakeFs = {
    existsSync: () => true,
    lstatSync: () => ({ isSymbolicLink: () => true }),
    realpathSync: (file) => file === find('posnic') ? target : file,
    readdirSync: (dir) => dir === modules
      ? ['express', 'nested', 'icon-gen', 'posnic', '@aws-sdk', '@img']
      : dir === find('@img') ? ['sharp-wasm32'] : ['client-textract', 'dev-tool'],
    statSync: () => ({ isDirectory: () => true }),
  };
  // Run the discovery portion only, through the same entry point as packaging.
  const run = () => vm.runInNewContext(
    source.slice(0, source.indexOf("require('./build-wording-catalog');")) + '\nDEV_DROP;',
    {
      __dirname: path.dirname(script),
      process,
      require(name) {
        if (name === 'fs') return fakeFs;
        if (name === '7zip-bin') return { path7za: '/unused/7za' };
        if (name === './api-production-packages') {
          const module = { exports: {} };
          vm.runInNewContext(validation, {
            module,
            __dirname: path.dirname(script),
            require(dependency) {
              if (dependency === './run-npm') {
                return { runNpm(args, { cwd }) {
                  calls.push(cwd);
                  return cwd === root
                    ? { status: 0, stdout: rootListing }
                    : { status, stderr, error, stdout: listing };
                } };
              }

              if (dependency === 'fs') return fakeFs;
              if (dependency === '../package-lock.json') return rootLock;
              return require(dependency);
            },
          });
          return module.exports;
        }
        return require(name);
      },
    },
  );
  return { run, calls };
}

test('accepts the exact Sharp error when confined to root development dependencies', () => {
  const { run, calls } = inspect({ status: 1, stderr: sharpError + '\nnpm error Log files were not written due to the config logs-max=0' });
  assert.doesNotThrow(run);
  assert.deepEqual(calls, [path.dirname(modules), root]);
});

test('accepts the linked root Sharp error with the root security override', () => {
  const sharp = path.join(root, 'node_modules', 'sharp');
  const { run, calls } = inspect({
    status: 1,
    stderr: `npm error code ELSPROBLEMS\nnpm error invalid: sharp@0.35.5 ${sharp}`,
  });
  assert.doesNotThrow(run);
  assert.deepEqual(calls, [path.dirname(modules), root]);
});

test('rejects the same Sharp error when the installed root production tree includes it', () => {
  const { run } = inspect({ status: 1, stderr: sharpError, rootListing: invalidPath });
  assert.throws(run, /invalid: @img\/sharp-wasm32/);
});

test('rejects the same Sharp error when a production package declares it', () => {
  const rootLock = { packages: {
    ...require('../package-lock.json').packages,
    'node_modules/electron-log': { dependencies: { '@img/sharp-wasm32': '0.35.5' } },
  } };
  assert.throws(inspect({ status: 1, stderr: sharpError, rootLock }).run, /invalid: @img\/sharp-wasm32/);
});

for (const [label, stderr, diagnostic] of [
  ['mixed Sharp and missing API errors', `${sharpError}\n${missingError}`, /missing: @aws-sdk/],
  ['a missing API production dependency', `npm error code ELSPROBLEMS\n${missingError}`, /missing: @aws-sdk/],
  ['an invalid API production dependency', `npm error code ELSPROBLEMS\nnpm error invalid: express@0.0.0 ${find('express')}`, /invalid: express/],
  ['an unclassified npm error', 'npm error code ENOENT', /ENOENT/],
]) {
  test(`rejects ${label} despite a populated listing`, () => {
    assert.throws(inspect({ status: 1, stderr }).run, diagnostic);
  });
}

test('rejects an npm startup failure', () => {
  assert.throws(inspect({ status: null, error: new Error('npm could not start') }).run, /npm could not start/);
});

test('filters root and nested names out of the keep-list and retains the verified posnic link', () => {
  assert.deepEqual(Array.from(inspect().run()), ['nested', 'icon-gen', '@aws-sdk/dev-tool', '@img/sharp-wasm32']);
});

test('rejects a posnic link pointing outside the project', () => {
  assert.throws(inspect({ target: path.dirname(root) }).run, /Expected .*posnic to link to/);
});
