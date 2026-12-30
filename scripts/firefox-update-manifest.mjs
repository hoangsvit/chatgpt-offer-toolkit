import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [tag, file] = process.argv.slice(2);
if (!/^v\d+\.\d+\.\d+$/.test(tag) || !file) throw new Error('Expected release tag and signed XPI path');
// The signed archive is authoritative, including when resuming an older tag.
const manifest = JSON.parse(execFileSync('unzip', ['-p', file, 'manifest.json'], {encoding:'utf8'}));
const gecko = manifest.browser_specific_settings?.gecko;
const version = manifest.version;
if (gecko?.id !== 'chatgpt-offer-toolkit@eplus.dev' ||
    gecko.update_url !== 'https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/download/firefox-updates/updates.json' ||
    ![tag.slice(1), tag.slice(1) + '.1'].includes(version)) {
  throw Error('Signed Firefox package does not match the self-distributed release');
}
const hash = createHash('sha256').update(readFileSync(file)).digest('hex');
console.log(JSON.stringify({addons:{[gecko.id]:{updates:[{version,update_link:'https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/download/'+tag+'/firefox.xpi',update_hash:'sha256:'+hash}]}}},null,2));
