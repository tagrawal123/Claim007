const $=id=>document.getElementById(id);
const money=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
const cell=(row,value)=>{const el=document.createElement('td');el.textContent=value;row.append(el);return el;};
const sample={memberId:'M1001',providerId:'P2001',serviceDate:'2026-12-15',cptCode:'70553',amount:500};
$('fixture').addEventListener('click',()=>Object.entries(sample).forEach(([key,value])=>{$(key).value=value;}));
async function refresh(){
  const [claims,audit]=await Promise.all([fetch('/api/claims').then(r=>r.json()),fetch('/api/audit').then(r=>r.json())]);
  const tbody=$('claim-rows');tbody.replaceChildren();
  claims.forEach(c=>{const r=document.createElement('tr');[c.id,c.memberId,c.providerId,c.serviceDate,c.cptCode,money(c.amountCents)].forEach(v=>cell(r,v));const t=cell(r,'');const b=document.createElement('span');b.className='badge '+c.status;b.textContent=c.status;t.append(b);cell(r,money(c.paymentCents));tbody.append(r);});
  $('total').textContent=claims.length;$('accepted').textContent=claims.filter(c=>c.status==='Accepted').length;$('duplicates').textContent=claims.filter(c=>c.status==='Duplicate').length;$('payments').textContent=money(claims.reduce((n,c)=>n+c.paymentCents,0));$('count').textContent=claims.length+' records';
  const log=$('audit-rows');log.replaceChildren();audit.forEach(a=>{const r=document.createElement('tr');[a.claimId,a.event,a.createdAt].forEach(v=>cell(r,v));log.append(r);});
}
$('claim-form').addEventListener('submit',async e=>{
  e.preventDefault();const btn=e.target.querySelector('[type=submit]');btn.disabled=true;
  const input=Object.fromEntries(new FormData(e.target));input.amount=Number(input.amount);
  try{const response=await fetch('/api/claims',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});const data=await response.json();if(!response.ok)throw new Error(data.error);const duplicate=data.claim.status==='Duplicate';$('message').className=duplicate?'warning':'';$('message').textContent=duplicate?'Warning: '+data.claim.id+' is a duplicate of an accepted claim. No payment was generated.':data.claim.id+' — '+data.claim.status;await refresh();}
  catch(err){$('message').className='error';$('message').textContent=err.message;}finally{btn.disabled=false;}
});
refresh().catch(()=>{$('message').textContent='Could not load the local server.';});
