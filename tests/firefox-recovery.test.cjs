const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const bytes=Buffer.from('synthetic signed archive');
const version='1.2.3';
const approved={version,channel:'unlisted',file:{status:'public',url:'https://addons.mozilla.org/api/v5/file/123/test.xpi',hash:'sha256:'+createHash('sha256').update(bytes).digest('hex')}};
const pending={...approved,file:{status:'unreviewed'}};
async function run(responses,overrides={}) {
  const {recoverSignedXpi}=await import('../scripts/recover-firefox-xpi.mjs');
  let calls=0;
  const result=await recoverSignedXpi({id:'test@example.com',version,issuer:'test',secret:'synthetic',delay:async()=>{},attempts:2,fetcher:async(url,opts)=>{
    assert.match(opts.headers.Authorization,/^JWT /);
    assert.equal(new URL(url).origin,'https://addons.mozilla.org');
    const response=responses[calls++];
    assert.ok(response,'unexpected AMO call');
    return response;
  },...overrides});
  return {result,calls};
}
const json=(body,status=200)=>new Response(JSON.stringify(body),{status});
const list=(...results)=>json({results,next:null});
test('only an authenticated full list without the version allows signing',async()=>{
  assert.deepEqual(await run([list()]),{result:null,calls:1});
  for(const code of [401,403,404,429,500])await assert.rejects(run([json({},code)]),/lookup failed/);
});
test('recover existing approved version, or poll pending version before downloading',async()=>{
  assert.deepEqual(await run([list(approved),new Response(bytes)]),{result:bytes,calls:2});
  assert.deepEqual(await run([list(pending),list(approved),new Response(bytes)]),{result:bytes,calls:3});
  await assert.rejects(run([list(pending),list(pending)]),/not approved/);
  await assert.rejects(run([list(pending),json({},404)]),/lookup failed/);
});
test('reject invalid downloads or wrong release metadata',async()=>{
  await assert.rejects(run([list(approved),new Response('wrong bytes')]),/hash mismatch/);
  await assert.rejects(run([list({...approved,channel:'listed'})]),/expected active/);
  await assert.rejects(run([list({...approved,file:{...approved.file,url:'https://example.com/xpi'}})]),/Unexpected AMO/);
});

test('follow all pages before concluding a version is absent',async()=>{
  const next='https://addons.mozilla.org/api/v5/addons/addon/test%40example.com/versions/?filter=all_with_unlisted&page=2';
  assert.deepEqual(await run([json({results:[],next}),list(approved),new Response(bytes)]),{result:bytes,calls:3});
  await assert.rejects(run([json({results:[],next:'https://example.com/versions/'})]),/pagination/);
  await assert.rejects(run([json({results:[]})]),/Invalid AMO version list/);
});

test('malformed entries cannot authorize a new AMO submission',async()=>{
  for(const entry of [null,{},[],{version:null},{version:''},{version:' '},{version:123},{version:' 1.2.3 '}]) {
    await assert.rejects(run([list(entry)]),/Invalid AMO version list entry/);
  }
  await assert.rejects(run([list(approved,{})]),/Invalid AMO version list entry/);
  await assert.rejects(run([json(null)]),/Invalid AMO version list/);
  await assert.rejects(run([json({results:[],next:''})]),/Invalid AMO version list/);
});
test('disabled AMO files fail immediately without waiting or resubmitting',async()=>{
  await assert.rejects(run([list({...approved,file:{status:'disabled'}})],{delay:async()=>assert.fail('disabled file must not be polled')}),/version file is disabled/);
});

test('the listed build cannot block signing the unlisted revision of the same release',async()=>{
  const listed={...approved,channel:'listed'};
  const revision={...approved,version:version+'.1'};
  assert.deepEqual(await run([list(listed)],{version:revision.version}),{result:null,calls:1});
  assert.deepEqual(await run([list(listed,revision),new Response(bytes)],{version:revision.version}),{result:bytes,calls:2});
});

test('native update feed uses the XPI revision, preserves the tag and rejects listed packages', {skip: process.platform === 'win32'}, t=>{
  const {mkdtempSync,writeFileSync,rmSync}=require('node:fs');
  const {execFileSync}=require('node:child_process');
  const {join}=require('node:path');
  const dir=mkdtempSync(join(require('node:os').tmpdir(),'firefox-feed-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const id='chatgpt-offer-toolkit@eplus.dev';
  const update_url='https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/download/firefox-updates/updates.json';
  function feed(build,listed=false) {
    const gecko=listed?{id}:{id,update_url};
    writeFileSync(join(dir,'manifest.json'),JSON.stringify({version:build,browser_specific_settings:{gecko}}));
    execFileSync('zip',['-q','firefox.xpi','manifest.json'],{cwd:dir});
    const result=execFileSync(process.execPath,['scripts/firefox-update-manifest.mjs','v'+version,join(dir,'firefox.xpi')],{stdio:'pipe'});
    return JSON.parse(result).addons[id].updates[0];
  }
  for (const build of [version,version+'.1']){
    const update=feed(build);
    assert.equal(update.version,build);
    assert.ok(update.update_link.endsWith('/v'+version+'/firefox.xpi'));
  }
  assert.throws(()=>feed(version,true),/does not match/);
  assert.throws(()=>feed('9.9.9.1'),/does not match/);
});
