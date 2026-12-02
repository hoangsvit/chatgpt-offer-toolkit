import { createHmac, createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const origin = 'https://addons.mozilla.org';
const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
function authorization(issuer, secret) {
  const now = Math.floor(Date.now() / 1000);
  const payload = b64({alg:'HS256',typ:'JWT'}) + '.' + b64({iss:issuer,jti:randomUUID(),iat:now,exp:now+60});
  return 'JWT ' + payload + '.' + createHmac('sha256', secret).update(payload).digest('base64url');
}

// Enumerate the authenticated developer's full version list. A detail 404
// can hide an existing unlisted submission, so it never authorizes signing.
export async function recoverSignedXpi({id, version, issuer, secret, fetcher=fetch, delay=sleep, attempts=30}) {
  if (!id || !version || !issuer || !secret) throw Error('Missing AMO recovery configuration');
  const endpoint = origin + '/api/v5/addons/addon/' + encodeURIComponent(id) + '/versions/';
  const request = (url, redirect='error') => fetcher(url, {
    headers:{Authorization:authorization(issuer,secret)},redirect,signal:AbortSignal.timeout(30_000)
  });
  async function lookup() {
    let page = new URL(endpoint);
    page.searchParams.set('filter','all_with_unlisted');
    page.searchParams.set('page_size','50');
    const visited = new Set();
    while (page) {
      if (page.origin !== origin || page.pathname !== new URL(endpoint).pathname ||
          page.searchParams.get('filter') !== 'all_with_unlisted' || visited.has(page.href) || visited.size >= 200) {
        throw Error('Unexpected AMO pagination');
      }
      visited.add(page.href);
      const response = await request(page.href);
      if (!response.ok) throw Error('AMO version lookup failed: HTTP '+response.status);
      const body = await response.json();
      if (!body || typeof body !== 'object' || !Array.isArray(body.results) || !Object.hasOwn(body,'next') ||
          !(body.next === null || (typeof body.next === 'string' && body.next.trim()))) throw Error('Invalid AMO version list');
      for (const item of body.results) {
        if (!item || typeof item !== 'object' || Array.isArray(item) ||
            typeof item.version !== 'string' || !item.version.trim() || item.version !== item.version.trim()) {
          throw Error('Invalid AMO version list entry');
        }
      }
      const found = body.results.find(item => item.version === version);
      if (found) return found;
      page = body.next === null ? null : new URL(body.next, page);
    }
    return null;
  }
  for (let attempt=0; attempt<attempts; attempt++) {
    const data = await lookup();
    if (!data && attempt === 0) return null;
    if (!data) throw Error('Existing AMO version disappeared during recovery');
    if (data.version !== version || data.channel !== 'unlisted' || data.is_disabled === true || !data.file) throw Error('AMO version is not the expected active unlisted release');
    const file = data.file;
    if (file.status === 'public') {
      const url = new URL(file.url);
      if (url.origin !== origin || url.username || url.password) throw Error('Unexpected AMO download URL');
      const match = /^sha256:([a-f0-9]{64})$/i.exec(file.hash ?? '');
      if (!match) throw Error('AMO did not provide a SHA-256 hash');
      // fetch strips Authorization on a cross-origin redirect.
      const download = await request(url.href, 'follow');
      if (!download.ok) throw Error('AMO XPI download failed: HTTP '+download.status);
      const bytes = Buffer.from(await download.arrayBuffer());
      if (createHash('sha256').update(bytes).digest('hex') !== match[1].toLowerCase()) throw Error('AMO XPI hash mismatch');
      return bytes;
    }
    if (file.status === 'disabled') throw Error('AMO version file is disabled; resolve its status on AMO or release a new version.');
    if (file.status !== 'unreviewed') throw Error('Unexpected AMO version status');
    if (attempt+1<attempts) await delay(30_000);
  }
  throw Error('Existing AMO version is not approved yet; resume the workflow after approval. No duplicate submission was made.');
}

async function main() {
  const [manifestPath, output] = process.argv.slice(2);
  const manifest = JSON.parse(await readFile(manifestPath,'utf8'));
  const id = manifest.browser_specific_settings?.gecko?.id ?? manifest.applications?.gecko?.id;
  const bytes = await recoverSignedXpi({id,version:manifest.version,issuer:process.env.WEB_EXT_API_KEY,secret:process.env.WEB_EXT_API_SECRET});
  if (!bytes) { console.log('No existing AMO version; proceed with initial signing.'); return; }
  await writeFile(output,bytes,{flag:'wx'});
  const recovered = JSON.parse(execFileSync('unzip',['-p',output,'manifest.json'],{encoding:'utf8'}));
  const recoveredId = recovered.browser_specific_settings?.gecko?.id ?? recovered.applications?.gecko?.id;
  if (recovered.version !== manifest.version || recoveredId !== id) throw Error('Recovered XPI manifest mismatch');
  const names = execFileSync('unzip',['-Z1',output],{encoding:'utf8'}).split(/\r?\n/);
  if (!names.some(name => /^META-INF\/.*\.(rsa|ec|p7s)$/i.test(name))) throw Error('Recovered archive lacks Mozilla signature files');
  console.log('Recovered the approved AMO XPI.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
