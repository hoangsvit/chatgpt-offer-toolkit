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
test('only missing version allows first-time signing',async()=>{
  assert.deepEqual(await run([json({},404)]),{result:null,calls:1});
  for(const code of [401,403,429,500])await assert.rejects(run([json({},code)]),/lookup failed/);
});
test('recover existing approved version, or poll pending version before downloading',async()=>{
  assert.deepEqual(await run([json(approved),new Response(bytes)]),{result:bytes,calls:2});
  assert.deepEqual(await run([json(pending),json(approved),new Response(bytes)]),{result:bytes,calls:3});
  await assert.rejects(run([json(pending),json(pending)]),/not approved/);
  await assert.rejects(run([json(pending),json({},404)]),/lookup failed/);
});
test('reject invalid downloads or wrong release metadata',async()=>{
  await assert.rejects(run([json(approved),new Response('wrong bytes')]),/hash mismatch/);
  await assert.rejects(run([json({...approved,version:'9.9.9'})]),/expected active/);
  await assert.rejects(run([json({...approved,file:{...approved.file,url:'https://example.com/xpi'}})]),/Unexpected AMO/);
});
