import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
const browser = process.argv[2];
assert.ok(['chrome', 'edge', 'opera', 'firefox'].includes(browser));
// Flavor: 'github' (default, self-distributed) or 'store' (listed builds,
// no update checker permissions / update_url, AMO data collection declared).
const flavor = process.argv[3] ?? 'github';
assert.ok(['github', 'store'].includes(flavor));
const store = flavor === 'store';
if (store) assert.ok(['chrome', 'firefox'].includes(browser));
const directory = '.output/' + browser + '-mv3/';
const manifest = JSON.parse(readFileSync(directory + 'manifest.json', 'utf8'));
assert.equal(manifest.manifest_version, 3);
const {version} = JSON.parse(readFileSync('package.json', 'utf8'));
assert.equal(manifest.version, browser === 'firefox' && !store ? version + '.1' : version);
assert.deepEqual([...manifest.permissions].sort(), store ? ['activeTab','scripting','storage'] : ['activeTab','alarms','scripting','storage']);
assert.ok((manifest.host_permissions ?? []).every(p => ['https://chatgpt.com/*','https://api.github.com/*'].includes(p)));
assert.equal(manifest.content_scripts?.length, 1, 'Only eligibility content script should remain');
assert.ok(manifest.content_scripts[0].js?.some(file => /eligibility/.test(file)));
assert.ok(!existsSync(directory + 'content-scripts/promotion.js'), 'Promotion overlay must not be packaged');
for (const script of manifest.content_scripts) {
  assert.deepEqual(script.matches, ['https://chatgpt.com/*']);
  for (const file of script.js ?? []) assert.ok(existsSync(directory + file));
}
assert.equal(typeof manifest.description, 'string');
assert.equal(manifest.default_locale, 'en');
assert.equal(manifest.description, '__MSG_extension_description__');
const readMessages = locale => JSON.parse(readFileSync(directory + '_locales/' + locale + '/messages.json', 'utf8'));
const defaultMessages = readMessages('en');
assert.ok(defaultMessages.extension_description.message.includes('ePlus.DEV'));
assert.ok(!/manage updates/i.test(defaultMessages.extension_description.message));
const languages = readdirSync(directory + '_locales');
for (const language of ['en','es','fr','hi','id','ja','ms','pt_BR','vi','zh_CN']) assert.ok(languages.includes(language));
for (const language of languages) {
  const messages = readMessages(language);
  assert.deepEqual(Object.keys(messages).sort(), Object.keys(defaultMessages).sort(), 'Missing translations in ' + language);
  assert.match(messages.extension_description.message, /Plus.*Business/);
  assert.ok(Object.values(messages).every(({message}) => typeof message === 'string' && message.trim()));
  assert.ok(messages.extension_description.message.length <= 132);
}
assert.equal(readFileSync(directory + 'fonts/AlloVariable.woff2').subarray(0, 4).toString(), 'wOF2');
assert.ok(existsSync(directory + 'fonts/Allo-OFL.txt'));
for (const size of [16,32,48,96,128]) {
  const path = manifest.icons?.[String(size)];
  assert.ok(path, 'Missing extension icon '+size);
  const png = readFileSync(directory+path);
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16),size);
  assert.equal(png.readUInt32BE(20),size);
}
for (const size of [16,32,48]) assert.ok(existsSync(directory+manifest.action?.default_icon?.[String(size)]));
assert.ok(manifest.action?.default_popup);
assert.ok(existsSync(directory + manifest.action.default_popup));
if (store) {
  assert.deepEqual(manifest.host_permissions, ['https://chatgpt.com/*']);
} else {
  assert.ok(manifest.host_permissions.includes('https://api.github.com/*'));
}
assert.ok(manifest.background?.service_worker || manifest.background?.scripts?.length);
if (browser !== 'firefox') {
  assert.ok(manifest.background.service_worker);
  assert.equal(manifest.browser_specific_settings, undefined);
} else {
  const gecko = manifest.browser_specific_settings?.gecko;
  assert.equal(gecko?.id, 'chatgpt-offer-toolkit@eplus.dev');
  assert.equal(gecko.strict_min_version, store ? '140.0' : '128.0');
  if (store) {
    assert.equal(gecko.update_url, undefined, 'Listed AMO builds must not carry update_url');
    assert.deepEqual(
      [...(gecko.data_collection_permissions?.required ?? [])].sort(),
      ['authenticationInfo', 'financialAndPaymentInfo', 'personallyIdentifyingInfo'],
    );
  } else {
    assert.equal(gecko.update_url,'https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/download/firefox-updates/updates.json');
  }
}
console.log(browser + ' ' + flavor + ' manifest validated');
