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
test('dry run is the default and credentials stay out of arguments', async () => {
  for (const DRY_RUN of [undefined,'true']) {
    let calls = 0;
    await submit({env:{...settings, DRY_RUN}, request:refresh, run(args,env) {
      calls++;
      assert.equal(env.CHROME_SERVICE_ACCOUNT_ACCESS_TOKEN,'short-lived');
      assert.equal(env.CHROME_API_VERSION,'v2');
      assert.equal(env.CHROME_PUBLISHER_ID,settings.CHROME_PUBLISHER_ID);
      assert.equal(env.CHROME_REFRESH_TOKEN,undefined);
      assert.equal(env.CHROME_CLIENT_SECRET,undefined);
      assert.ok(args.includes('--dry-run'));
      assert.equal(env.DRY_RUN,'true');
      assert.ok(!args.join(' ').includes('short-lived'));
    }});
    assert.equal(calls,1);
  }
  let calls = 0;
  await assert.rejects(submit({env:{...settings,DRY_RUN:'false'}, request:refresh,
    run(){ calls++; throw Error('Access denied'); }}), /Access denied/);
  assert.equal(calls,1);
  await assert.rejects(submit({env:{...settings,STORE_TARGET:'invalid'},request:refresh}), /Invalid STORE_TARGET/);
});

function simulate(t, states, target='both') {
  const dir = mkdtempSync(join(tmpdir(),'chrome-upload-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const zip = join(dir,files[0]);
  writeFileSync(zip,'test-archive');
  const env = {...settings,DRY_RUN:'false',STORE_TARGET:target,CHROME_ZIP:'stale.zip'};
  if (target === 'chrome') {
    for (const key of Object.keys(env)) if (key.startsWith('FIREFOX_')) delete env[key];
  }
  const events = [];
  const item = 'https://chromewebstore.googleapis.com';
  const path = '/v2/publishers/publisher-test/items/'+settings.CHROME_EXTENSION_ID;
  const request = async (url,init) => {
    if (url.startsWith('https://oauth2.')) return refresh(url,init);
    assert.equal(init.headers.Authorization,'Bearer short-lived');
    assert.equal(init.redirect,'error');
    if (url === item+'/upload'+path+':upload') {
      events.push('upload');
      assert.equal(init.method,'POST');
      assert.equal(init.headers['Content-Type'],'application/zip');
      assert.equal(await init.body.text(),'test-archive');
      return Response.json({uploadState:states.shift()});
    }
    if (url === item+path+':fetchStatus') {
      events.push('status');
      assert.equal(init.method,'GET');
      assert.equal(init.body,undefined);
      const state = states.shift();
      if (state instanceof Response) return state;
      return Response.json({lastAsyncUploadState:state});
    }
    assert.equal(url,item+path+':publish');
    events.push('publish');
    assert.equal(init.method,'POST');
    assert.deepEqual(JSON.parse(init.body),{publishType:'DEFAULT_PUBLISH'});
    return Response.json({state:'PENDING_REVIEW'});
  };
  const run = (args,child) => {
    assert.equal(child.CHROME_ZIP,'');
    assert.equal(args.includes('--firefox-zip'),target==='both');
    if (child.DRY_RUN==='true') {
      assert.ok(args.includes('--dry-run') && args.includes('--chrome-zip'));
      events.push('check');
    } else {
      assert.ok(!args.includes('--dry-run') && !args.includes('--chrome-zip'));
      assert.ok(args.includes('--firefox-sources-zip'));
      assert.equal(child.CHROME_SERVICE_ACCOUNT_ACCESS_TOKEN,undefined);
      events.push('firefox');
    }
  };
  const delay = async ms => { assert.equal(ms,10000); events.push('wait'); };
  const archives = target==='chrome' ? [zip] : [zip,...files.slice(1)];
  return {events, result:submit({env,files:archives,request,run,delay})};
}

test('Chrome IN_PROGRESS polls lastAsyncUploadState until success and publishes exactly once', async t => {
  const {events,result} = simulate(t,['IN_PROGRESS','IN_PROGRESS','SUCCEEDED']);
  await result;
  assert.deepEqual(events,['check','upload','wait','status','wait','status','publish','firefox']);
});

test('Chrome-only retry needs no Firefox secrets or artifacts and skips polling on immediate success', async t => {
  const {events,result} = simulate(t,['SUCCEEDED'],'chrome');
  await result;
  assert.deepEqual(events,['check','upload','publish']);
});

test('failed, missing, unknown or timed-out upload status never triggers publish or another upload', async t => {
  for (const [states,error] of [
    [['FAILED'],/FAILED/],
    [['IN_PROGRESS','FAILED'],/FAILED/],
    [['IN_PROGRESS','NOT_FOUND'],/NOT_FOUND/],
    [['IN_PROGRESS',undefined],/missing state/],
    [['IN_PROGRESS','UPLOAD_STATE_UNSPECIFIED'],/UPLOAD_STATE_UNSPECIFIED/],
    [['IN_PROGRESS',new Response(null,{status:503})],/HTTP 503/],
    [Array(31).fill('IN_PROGRESS'),/timed out/],
  ]) {
    const {events,result} = simulate(t,states);
    await assert.rejects(result,error);
    assert.equal(events.filter(e=>e==='upload').length,1);
    assert.equal(events.includes('publish'),false);
    assert.equal(events.includes('firefox'),false);
    assert.equal(states.length,0);
  }
});

test('Firefox-only retry skips Chrome OAuth and submits only the Firefox archives', async () => {
  const env = {DRY_RUN:'false',STORE_TARGET:'firefox',CHROME_ZIP:'old-chrome.zip'};
  for(const key of Object.keys(settings)) if(key.startsWith('FIREFOX_')) env[key]=settings[key];
  const runs=[];
  await submit({env, files:files.slice(1), request:()=>assert.fail('unexpected Chrome call'),
    run(args, child) {
      assert.equal(child.CHROME_ZIP,'');
      assert.equal(child.CHROME_SERVICE_ACCOUNT_ACCESS_TOKEN,undefined);
      assert.ok(!args.includes('--chrome-zip'));
      assert.ok(args.includes('--firefox-zip') && args.includes('--firefox-sources-zip'));
      runs.push(args.includes('--dry-run'));
    }});
  assert.deepEqual(runs,[true,false]);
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
  const chrome = 'GET /v2/publishers/publisher-test/items/'+settings.CHROME_EXTENSION_ID+':fetchStatus';
  const firefox = 'GET /api/v5/addons/addon/test-addon';
  for (const [target,status,expected] of [
    ['both','200',[firefox,chrome]], ['both','403',[firefox,chrome]],
    ['chrome','200',[chrome]], ['firefox','200',[firefox]],
  ]) {
    const TRACE = join(dir,target+status+'.log');
    const env = {...settings, PATH:process.env.PATH, STATUS:status, TRACE, STORE_TARGET:target,
      CHROME_ZIP:'stale-chrome.zip', FIREFOX_ZIP:'stale-firefox.zip',
      NODE_OPTIONS:'--import='+pathToFileURL(stub).href};
    const check = submit({env, files:archives, request:refresh});
    if (status === '403') await assert.rejects(check,/Command failed/);
    else await check;
    const requests = readFileSync(TRACE,'utf8').trim().split('\n').sort();
    assert.deepEqual(requests, expected);
  }
});
