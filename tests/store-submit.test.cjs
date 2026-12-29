const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, writeFileSync, readFileSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { pathToFileURL } = require('node:url');

const settings = {
  CHROME_EXTENSION_ID: 'a'.repeat(32), CHROME_PUBLISHER_ID: 'publisher-test',
  CHROME_CLIENT_ID: 'client', CHROME_CLIENT_SECRET: 'synthetic-secret',
  CHROME_REFRESH_TOKEN: 'synthetic-refresh', FIREFOX_EXTENSION_ID: 'test-addon',
  FIREFOX_JWT_ISSUER: 'test-issuer', FIREFOX_JWT_SECRET: 'test-secret',
};
const files = ['test-chrome.zip','test-firefox.zip','test-sources.zip'];
async function submit(options) {
  const { submitStore } = await import('../scripts/submit-store.mjs');
  return submitStore({ env: settings, files, ...options });
}
const refresh = async (url, init) => {
  assert.equal(url, 'https://oauth2.googleapis.com/token');
  assert.equal(init.method, 'POST');
  assert.equal(init.body.get('grant_type'), 'refresh_token');
  assert.equal(init.body.get('refresh_token'), settings.CHROME_REFRESH_TOKEN);
  assert.equal(init.body.get('client_id'), settings.CHROME_CLIENT_ID);
  assert.equal(init.body.get('client_secret'), settings.CHROME_CLIENT_SECRET);
  return Response.json({access_token:'short-lived'});
};

test('invalid or malformed Chrome credentials stop both stores before WXT', async () => {
  for (const DRY_RUN of ['true', 'false']) {
    const opt = {env: {...settings, DRY_RUN}, run: () => assert.fail('must not submit')};
    await assert.rejects(submit({...opt, request: async () => new Response('invalid_grant', {status:400})}), /Chrome OAuth refresh failed \(HTTP 400\)/);
    await assert.rejects(submit({...opt, request: async () => Response.json({})}), /invalid Chrome access token/);
  }
});
test('missing publisher, ambiguous archives and invalid mode fail before authentication', async () => {
  const request = () => assert.fail('must not authenticate');
  await assert.rejects(submit({env:{...settings, CHROME_PUBLISHER_ID:''},request}), /CHROME_PUBLISHER_ID/);
  await assert.rejects(submit({env:{...settings, DRY_RUN:'0'},request}), /Invalid DRY_RUN/);
  await assert.rejects(submit({files:[...files, 'old-chrome.zip'],request}), /one chrome ZIP/);
});
test('only explicit live mode proceeds after a successful v2 dry run', async () => {
  for (const DRY_RUN of [undefined, 'true', 'false']) {
    const calls = [];
    await submit({env:{...settings, DRY_RUN}, request:refresh, run(args,env) {
      assert.equal(env.CHROME_SERVICE_ACCOUNT_ACCESS_TOKEN,'short-lived');
      assert.equal(env.CHROME_API_VERSION,'v2');
      assert.equal(env.CHROME_PUBLISHER_ID,settings.CHROME_PUBLISHER_ID);
      assert.equal(env.CHROME_REFRESH_TOKEN,undefined);
      assert.equal(env.CHROME_CLIENT_SECRET,undefined);
      assert.equal(args.includes('--dry-run'),env.DRY_RUN === 'true');
      assert.ok(!args.join(' ').includes('short-lived'));
      calls.push(env.DRY_RUN);
    }});
    assert.deepEqual(calls, DRY_RUN === 'false' ? ['true','false'] : ['true']);
  }
  let calls = 0;
  await assert.rejects(submit({env:{...settings,DRY_RUN:'false'}, request:refresh,
    run(){ calls++; throw Error('Access denied'); }}), /Access denied/);
  assert.equal(calls,1);
});

// Exercise the locked WXT client with synthetic credentials. A future client
// that skips fetchStatus or tries to upload during dry run must break CI.
test('WXT dry run reads both listings, rejects Chrome 403 and never uploads', async t => {
  const dir = mkdtempSync(join(tmpdir(),'store-check-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const archives = files.map(file=>join(dir,file));
  for (const file of archives) writeFileSync(file,'mock zip');
  const stub = join(dir,'requests.mjs');
  writeFileSync(stub,`
    import { appendFileSync } from 'node:fs';
    globalThis.fetch = async (input, init) => {
      const url = new URL(input);
      appendFileSync(process.env.TRACE, init.method+' '+url.pathname+'\\n');
      if (init.method !== 'GET') throw Error('Unexpected write');
      if (url.pathname.endsWith(':fetchStatus')) {
        if (init.headers.Authorization !== 'Bearer short-lived') throw Error('Invalid token');
        return Response.json({}, {status:Number(process.env.STATUS)});
      }
      return Response.json({});
    };
  `);
  for (const status of ['200','403']) {
    const TRACE = join(dir,status+'.log');
    const env = {...settings, PATH:process.env.PATH, STATUS:status, TRACE, NODE_OPTIONS:'--import='+pathToFileURL(stub).href};
    const check = submit({env, files:archives, request:refresh});
    if (status === '403') await assert.rejects(check,/Command failed/);
    else await check;
    const requests = readFileSync(TRACE,'utf8').trim().split('\n').sort();
    assert.deepEqual(requests, [
      'GET /api/v5/addons/addon/test-addon',
      'GET /v2/publishers/publisher-test/items/'+settings.CHROME_EXTENSION_ID+':fetchStatus',
    ]);
  }
});
