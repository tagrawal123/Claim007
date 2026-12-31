import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from '../src/server.mjs';
const sample={memberId:'M2000',providerId:'P2001',serviceDate:'2026-12-15',cptCode:'70553',amount:500};
test('baseline API: existing claim, valid new submission, validation and audit',async()=>{
  const server=createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  try {
    const before=await fetch(base+'/api/claims').then(r=>r.json());assert.equal(before.length,1);
    const post=body=>fetch(base+'/api/claims',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const result=await post(sample);assert.equal(result.status,201);
    const {claim}=await result.json();assert.equal(claim.status,'Accepted');assert.equal(claim.paymentCents,50000);
    const invalid=await post({...sample,memberId:''});assert.equal(invalid.status,400);
    const audit=await fetch(base+'/api/audit').then(r=>r.json());assert.equal(audit.length,2);
    assert.equal(audit[0].claimId,claim.id);
  }finally{await new Promise(resolve=>server.close(resolve));}
});
