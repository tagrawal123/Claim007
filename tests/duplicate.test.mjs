import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from '../src/server.mjs';

const base={memberId:'M10001',providerId:'P20001',serviceDate:'2026-03-15',cptCode:'99213',amount:150};

// Each test gets its own server and in-memory database.
async function withApp(run) {
  const server=createServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  const get=path=>fetch(url+path).then(r=>r.json());
  const submit=async body=>{
    const r=await fetch(url+'/api/claims',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    return {status:r.status,...await r.json()};
  };
  try {await run({get,submit});}
  finally {await new Promise(resolve=>server.close(resolve));}
}

function assertOutcome(result,status,paymentCents) {
  assert.equal(result.status,201);
  assert.equal(result.claim.status,status);
  assert.equal(result.claim.paymentCents,paymentCents);
}

test('KAN-4: repeat claims are recorded as Duplicate, unpaid and audited',()=>withApp(async({get,submit})=>{
  const claim={memberId:'M1002',providerId:'P2000',serviceDate:'2027-01-06',cptCode:'70000',amount:1000};
  const original=await submit(claim);
  assertOutcome(original,'Accepted',100000);
  const second=await submit(claim);
  const third=await submit(claim);
  for (const duplicate of [second,third]) {
    assertOutcome(duplicate,'Duplicate',0);
    assert.equal(duplicate.claim.amountCents,100000);
    const records=(await get('/api/audit')).filter(a=>a.claimId===duplicate.claim.id);
    assert.equal(records.length,1);
    assert.equal(records[0].event,`Duplicate detected (matches ${original.claim.id})`);
  }
  const claims=await get('/api/claims');
  assert.equal(claims.length,4);
  assert.equal(claims.find(c=>c.id===original.claim.id).paymentCents,100000);
}));

test('a different amount, letter case or spaces around IDs does not hide a duplicate',()=>withApp(async({submit})=>{
  assertOutcome(await submit({...base,providerId:'p20001'}),'Accepted',15000);
  for (const change of [{amount:275},{memberId:' m10001 '},{providerId:' P20001 '}])
    assertOutcome(await submit({...base,...change}),'Duplicate',0);
}));

test('a difference in any matching field is not a duplicate',()=>withApp(async({get,submit})=>{
  await submit(base);
  for (const change of [{memberId:'M10002'},{providerId:'P20002'},{serviceDate:'2026-03-14'},{serviceDate:'2026-03-16'},{cptCode:'99214'}])
    assertOutcome(await submit({...base,...change}),'Accepted',15000);
  assert.ok((await get('/api/audit')).every(a=>a.event==='Accepted'));
}));

test('leading zeros in IDs are significant',()=>withApp(async({submit})=>{
  await submit({...base,memberId:'010001',providerId:'020001'});
  assertOutcome(await submit({...base,memberId:'10001',providerId:'020001'}),'Accepted',15000);
  assertOutcome(await submit({...base,memberId:'010001',providerId:'20001'}),'Accepted',15000);
}));

test('invalid input is rejected before duplicate detection and records nothing',()=>withApp(async({get,submit})=>{
  await submit(base);
  for (const change of [{amount:undefined},{amount:0},{amount:-1},{amount:10.005},{amount:1000000.01},{amount:1e-9},{amount:100.000000001},{cptCode:''}]) {
    const result=await submit({...base,...change});
    assert.equal(result.status,400);
    assert.ok(result.error);
  }
  assert.equal((await get('/api/claims')).length,2);
  assert.equal((await get('/api/audit')).length,2);
}));

test('valid two-decimal amounts are accepted',()=>withApp(async({submit})=>{
  const amounts=[[0.01,1],[0.29,29],[1.1,110],[1.15,115],[19.99,1999],[999999.99,99999999],[1000000,100000000]];
  for (const [i,[amount,cents]] of amounts.entries())
    assertOutcome(await submit({...base,memberId:'AMT'+i,amount}),'Accepted',cents);
}));

test('concurrent identical claims generate one payment',()=>withApp(async({submit})=>{
  const results=await Promise.all(Array.from({length:10},()=>submit(base)));
  assert.equal(results.filter(r=>r.claim.status==='Accepted').length,1);
  assert.equal(results.filter(r=>r.claim.status==='Duplicate').length,9);
  assert.equal(results.reduce((n,r)=>n+r.claim.paymentCents,0),15000);
}));
