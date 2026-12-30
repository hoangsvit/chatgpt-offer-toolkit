const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');

const read = file => readFileSync(file, 'utf8');

test('store flavor is a build-time opt-in, GitHub flavor stays default', () => {
  assert.match(read('utils/flavor.ts'), /WXT_STORE_BUILD === 'true'/);
  assert.match(read('scripts/store-build.mjs'), /WXT_STORE_BUILD: 'true'/);
  const pkg = JSON.parse(read('package.json'));
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(pkg.scripts['zip:store'], 'node scripts/store-build.mjs zip');
  assert.match(pkg.scripts.zip, /wxt zip -b chrome/);
  assert.match(pkg.scripts['zip:firefox'], /wxt zip -b firefox/);
  assert.ok(!/manage updates/i.test(pkg.description));
});

test('store manifest drops update-checker permissions and update_url, declares AMO data collection', () => {
  const config = read('wxt.config.ts');
  assert.match(config, /storeBuild\s*\?\s*\['activeTab', 'scripting', 'storage'\]/);
  assert.match(config, /storeBuild\s*\?\s*\['https:\/\/chatgpt\.com\/\*'\]/);
  assert.match(config, /data_collection_permissions/);
  for (const category of ['authenticationInfo', 'personallyIdentifyingInfo', 'financialAndPaymentInfo']) {
    assert.ok(config.includes(category), category);
  }
  // update_url only in the non-store branch
  const storeBranch = config.slice(config.indexOf('gecko: storeBuild'), config.indexOf(': { id:'));
  assert.ok(!storeBranch.includes('update_url'));
  assert.ok(config.includes('firefox-updates/updates.json'));
});

test('update checker runtime and UI are gated behind the GitHub flavor', () => {
  assert.match(read('entrypoints/background.ts'), /if \(!STORE_BUILD\) \{/);
  assert.match(read('entrypoints/eligibility.content.ts'), /if \(!STORE_BUILD\) void browser\.runtime\.sendMessage\(AUTO_CHECK_MESSAGE\)/);
  assert.match(read('entrypoints/popup/main.ts'), /if \(!STORE_BUILD\) \{\nconst currentVersion/);
  assert.match(read('entrypoints/popup/beui/settings-cards.tsx'), /STORE_BUILD/);
});

test('GitHub flavor suggests the store only when a listing URL is filled in', () => {
  const html = read('entrypoints/popup/index.html');
  assert.match(html, /id="store-suggestion" hidden/);
  assert.match(html, /id="update-banner-store-row" class="hint" hidden/);
  const main = read('entrypoints/popup/main.ts');
  assert.match(main, /element\('store-suggestion'\)\.hidden = !storeUrl/);
  assert.match(main, /element\('update-banner-store-row'\)\.hidden = !\(notify && storeUrl\)/);
  for (const locale of require('node:fs').readdirSync('public/_locales')) {
    const messages = JSON.parse(read(`public/_locales/${locale}/messages.json`));
    assert.ok(messages.get_automatic_updates_from_the_store?.message, locale);
    assert.ok(messages.install_from_the_store?.message, locale);
  }
});

test('store submit env example lists the shared pattern with empty values', () => {
  const example = read('.env.submit.example');
  for (const key of [
    'CHROME_EXTENSION_ID', 'CHROME_CLIENT_ID', 'CHROME_CLIENT_SECRET', 'CHROME_REFRESH_TOKEN',
    'CHROME_PUBLISHER_ID',
    'FIREFOX_EXTENSION_ID', 'FIREFOX_JWT_ISSUER', 'FIREFOX_JWT_SECRET',
  ]) assert.match(example, new RegExp('^' + key + '=', 'm'), key);
  assert.ok(!/(GOCSPX-|ghp_|1\/\/)/.test(example), 'no real secret values');
  assert.match(read('.gitignore'), /!\.env\.submit\.example/);
  assert.ok(existsSync('.github/workflows/store-submit.yml'));
  const workflow = read('.github/workflows/store-submit.yml');
  assert.ok(workflow.includes('run: node scripts/submit-store.mjs'));
  assert.ok(workflow.includes('CHROME_PUBLISHER_ID: ${{ secrets.CHROME_PUBLISHER_ID }}'));
  assert.ok(read('.github/workflows/release.yml').includes('CHROME_PUBLISHER_ID: ${{ secrets.CHROME_PUBLISHER_ID }}'));
  assert.match(workflow, /secrets\.CHROME_EXTENSION_ID/);
  assert.match(workflow, /secrets\.FIREFOX_JWT_SECRET/);
});

test('packaged summaries match the nine translated store listings', () => {
  const summaries = [...read('store/translations.md').matchAll(/\*\*Summary\*\*\n\n(.+)/g)].map(match => match[1]);
  const locales = ['vi', 'hi', 'id', 'ms', 'es', 'pt_BR', 'fr', 'ja', 'zh_CN'];
  assert.equal(summaries.length, locales.length);
  for (const [i,locale] of locales.entries()) {
    const messages = JSON.parse(read(`public/_locales/${locale}/messages.json`));
    assert.equal(messages.extension_description.message, summaries[i], locale);
    assert.ok(summaries[i].length <= 132, locale);
  }
});

test('a new release submits directly and PR validation exercises both builds', () => {
  const release = read('.github/workflows/release.yml');
  const submit = read('.github/workflows/store-submit.yml');
  const validate = read('.github/workflows/validate.yml');
  assert.match(release, /needs.release.outputs.publish == 'true' && needs.release.outputs.tag != 'v1.2.0'/);
  assert.ok(release.includes('uses: ./.github/workflows/store-submit.yml'));
  assert.match(submit, /workflow_call:/);
  assert.doesNotMatch(submit.split('- name: Submit to Chrome')[0], /secrets\./);
  assert.match(validate, /npm run zip:store[\s\S]*npm run check:manifest:store[\s\S]*npm run build:all[\s\S]*bash scripts\/package-release\.sh/);
});

test('GitHub packaging covers all browser targets and keeps stable asset names', () => {
  const {scripts} = JSON.parse(read('package.json'));
  const release = read('.github/workflows/release.yml');
  const validate = read('.github/workflows/validate.yml');
  for (const browser of ['chrome', 'edge', 'opera', 'firefox']) {
    for (const mode of ['build', 'zip']) {
      assert.ok(scripts[mode + ':all'].includes('wxt ' + mode + ' -b ' + browser + ' --mv3'));
    }
    assert.ok(validate.includes('path: .output/' + browser + '-mv3/'));
    const asset = browser === 'firefox' ? 'firefox-unsigned.zip' : browser + '.zip';
    assert.ok(release.includes('dist/' + asset));
    assert.ok(read('.github/release-notes.md').includes(asset));
  }
  assert.ok(release.includes('dist/sources.zip dist/SHA256SUMS.txt'));
});
