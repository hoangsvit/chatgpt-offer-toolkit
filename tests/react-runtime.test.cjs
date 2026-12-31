const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');

const pkg = require('../package.json');
const lock = require('../package-lock.json');

test('React and its DOM renderer use an identical pinned and resolved runtime', () => {
  const expected = pkg.dependencies.react;
  assert.match(expected, /^\d+\.\d+\.\d+$/, 'Pin the exact React runtime version');
  assert.equal(pkg.dependencies['react-dom'], expected, 'Update React and React DOM together');
  for (const name of ['react', 'react-dom']) {
    assert.equal(lock.packages[''].dependencies[name], expected, `${name} root lock pin`);
    assert.equal(lock.packages[`node_modules/${name}`].version, expected, `${name} locked runtime`);
    assert.equal(require(`${name}/package.json`).version, expected, `${name} installed runtime`);
  }
  // Check the copy React DOM itself resolves, including any nested peer copy.
  const fromRenderer = createRequire(require.resolve('react-dom/client'));
  assert.equal(fromRenderer('react').version, expected);
  assert.doesNotThrow(() => require('react-dom/client'), 'The popup renderer must initialize');
});

test('dependency-only PRs request the existing popup smoke job', () => {
  const workflow = readFileSync('.github/workflows/validate.yml', 'utf8');
  const paths = workflow.match(/git diff --quiet HEAD\^1 HEAD -- ([^;]+);/);
  assert.ok(paths, 'Find the popup change detector');
  const watched = paths[1].split(/\s+/);
  for (const path of ['entrypoints/popup', 'package.json', 'package-lock.json']) {
    assert.ok(watched.includes(path), `${path} must trigger popup smoke`);
  }
  assert.match(workflow, /if: needs\.ci\.outputs\.popup == 'true'/);
});
