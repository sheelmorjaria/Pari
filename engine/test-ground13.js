// Independent end-to-end checks. No browser and no participant responses.
'use strict';
const a=require('node:assert/strict');
const {Ground13:G,Relay13:R,Stream13:T,Experiment13:X,Evolve13:E,Ontology12:O,Origin12:H,Syntax10:S}=require(process.argv[2]||'./pari.js');
let rejections=0,contrasts=0,probes=0,falsifiers=0,assignments=0;
const clone=x=>JSON.parse(JSON.stringify(x));
const same=(x,y)=>a.deepEqual(x,y),reject=f=>{a.throws(f);rejections++};
function truth(expr,v){
 if(typeof expr==='string'){a(Object.hasOwn(v,expr));return v[expr]}
 const l=truth(expr[1],v);
 if(expr[0]==='not')return 1-l;
 const r=truth(expr[2],v);
 if(expr[0]==='and')return l*r;
 if(expr[0]==='or')return Math.max(l,r);
 a.fail('Unexpected operator')
}
const samples=Array.from({length:16},(_,i)=>({Lamp:i&1,Open:i>>1&1,Screen:i>>2&1,Bypass:i>>3&1}));
function actual(v,b){
 const {Lamp:p,Open:q,Screen:s,Bypass:j}=v;
 return {l:{A:p,B:q,C:s,D:j},r:{U:b===3?j:s,V:1-p,W:b===3?s:j,Z:q},y:p&&q&&(!s||b!==1&&j)?1:0}
}
const key=v=>Object.values(v).join('');
// Construct every Boolean function of at most four literal occurrences.
// Repetition and redundant terms are allowed. Count unique outcomes.
const groups=[null,new Set([0xaaaa,0x5555,0xcccc,0x3333,0xf0f0,0x0f0f,0xff00,0x00ff])];
for(let k=2;k<=4;k++){
 groups.push(new Set());
 for(let j=1;j<k;j++)for(const x of groups[j])for(const y of groups[k-j]){
   groups[k].add(x|y);groups[k].add(x&y)
 }
}
const universe=Array.from(new Set(groups.slice(1).flatMap(x=>[...x])));
a.equal(universe.length,1254);
const slot=v=>Object.values(v).reduce((s,b,i)=>s+b*2**i,0);
const agreements=(rows,k)=>universe.filter(t=>rows.every(r=>(t>>slot(r[k])&1)===r.y));
const demo=R.demo(),d=demo.data,m=d.meta,parsed=T.parse(d.csv);
same(parsed.rows,d.rows);same(T.write(m,parsed.rows),d.csv);
same(d.rounds.map(q=>q.action),['invent','revise','remap']);
same(d.rounds.map(q=>q.version),[1,2,2]);
same(d.rounds.map(q=>q.proof.reserved),[4,3,3]);same(d.rounds.map(q=>q.proof.proofs),[8,64,64]);
same(d.rounds.map(q=>q.contest.selected),['Shared','Shared','Inherited']);
same(d.rounds.map(q=>q.code.saved),[18,50,50]);
a.equal(d.book.length,2);a.equal(demo.plans.length,26);a(demo.closed);
for(const [j,q] of d.rounds.entries()){
 const b=j+1,{fit,test}=parsed.batches[j],all=fit.concat(test),lookup=id=>fit.find(r=>r.id===id);
 a.equal(new Set(all.map(r=>key(r.controls))).size,16);a.equal(all.length,16);
 a(q.ready&&q.certified&&!q.failure);same(q.fitIDs,fit.map(r=>r.id));same(q.tests,test.map(r=>r.id));
 same(q.tests.length,q.novel);same(q.left.origin,q.fitIDs);same(q.right.origin,q.fitIDs);same(q.match.ids,q.fitIDs);
 a.equal(q.held.errors,0);same(q.held.ids,q.tests);
 same(q.checks,[]);same(q.bridge.disagreements,[]);a.equal(q.match.count,1);a.equal(q.gate.grounded,8);
 for(const r of all)same({l:r.l,r:r.r,y:r.y},actual(r.controls,b));
 for(const side of ['left','right']){
   const k=side==='left'?'l':'r';
   const ok=agreements(fit,k);
   a.equal(ok.length,1);a.equal(q[side].consistent,1);
   a.equal(q[side].signature,ok[0].toString(2).padStart(16,'0').split('').reverse().join(''));
   for(const c of q.gate[side]){
     a.equal(c.status,'grounded');a.equal(c.candidates.length,1);
     a(c.pairs.length&&lookup(c.origin));a.equal(c.counterexamples.length,7);
     const links=q.bridge.links[side];
     same(links[c.name],{name:c.control,inverted:c.inverted});
     for(const p of c.pairs){
       const off=lookup(p.off),on=lookup(p.on);
       a(off&&on&&(off.kind==='probe'||on.kind==='probe'));
       same(m.controls.filter(x=>off.controls[x]!==on.controls[x]),[c.control]);
       same([off.controls[c.control],on.controls[c.control]],[0,1]);
       same([off[k][c.name],on[k][c.name]],[+c.inverted,1-c.inverted]);contrasts++
     }
     for(const u of c.counterexamples){
       const row=lookup(u.id);
       a(row);same(u.observed,row[k][c.name]);same(u.expected,row.controls[u.control]^+u.inverted);
       a.notEqual(u.expected,u.observed);falsifiers++
     }
   }
 }
 for(const t of samples){
   const {l,r,y}=actual(t,b);
   for(const [name,z] of Object.entries(q.match.map))a.equal(r[name],z.inverted?1-l[z.name]:l[z.name]);
   for(const [formula,v] of [[q.left.body,l],[q.right.body,r],[q.bridge.rightInLeft,l],[q.bridge.left,t],[q.bridge.right,t],[q.contest.chosen,t],[d.book[q.version-1].body,t]])a.equal(truth(formula,v),y);
   assignments++
 }
 for(const item of q.contest.items){
   const k=({'One sensor':'l',Left:'l',Right:'r'})[item.label]||'controls';
   for(const [block,group] of Object.entries({fit,test})){
     const bad=group.filter(r=>truth(item.body,r[k])!==r.y);
     a.equal(item[block].errors,bad.length);same(item[block].misses.map(p=>p.id),bad.map(r=>r.id));
   }
 }
 // The first plan's score does not depend on the observation about to be made.
 const before=[];
 for(const row of fit){
   if(row.intervention){
     const p=demo.plans.find(z=>z.id===row.id),ready=G.predict(m,before);
     same(p.controls,ready.plan.controls);same(p.kind,ready.plan.kind);
     a(!before.some(r=>key(r.controls)===key(row.controls)));
     if(p.kind==='separate'){
       const options=agreements(before,'l');
       const split=i=>options.reduce((s,t)=>s+(t>>i&1),0);
       const balance=i=>Math.min(split(i),options.length-split(i));
       const target=slot(row.l);
       a.equal(balance(target),Math.max(...samples.map((_,i)=>balance(i))));
       a.equal(ready.plan.yes,split(target));a.equal(ready.plan.no,options.length-split(target));
     }else{
       a.equal(p.kind,'contrast');a(ready.plan.contrasts.length>0);
       for(const contrast of ready.plan.contrasts){
         const base=before.find(r=>r.id===contrast.against);
         same(m.controls.filter(x=>row.controls[x]!==base.controls[x]),[contrast.control])
       }
     }
     probes++
   }
   before.push(row)
 }
 const declared='concept '+q.label+' = '+q.code.formula;
 const names=Array(q.code.repeats).fill(q.label);
 a.equal(Buffer.byteLength([declared,...names].join('\n')),q.code.shared);
 a.equal(Buffer.byteLength(Array(q.code.repeats).fill(q.code.formula).join('\n')),q.code.expanded);
 same(R.demo(b).data.rounds,d.rounds.slice(0,b));
}
a.equal(probes,26);a.equal(d.rounds[1].prior.errors,1);a.equal(d.rounds[1].change.relation,'broader');
same(d.rounds[1].change.added,[samples[15]]);a.equal(d.rounds[2].prior.errors,0);
a.equal(d.rounds[2].oldMap.errors,12);a.equal(d.rounds[2].oldDialect.errors,1);
a.equal(d.rounds[2].change.relation,'equivalent');
const dictionary=O.read(d.dictionary.text);a(dictionary.doc.ok);a(O.check(dictionary).ledger);
same(O.fromDrawing(dictionary.symbols,dictionary.key).defs,d.dictionary.defs);
const entries=H.lex(dictionary.defs).expanded;
for(const v of samples){
 const vals=Object.fromEntries(entries.map(e=>[e.name,truth(e.body,v)])),common=v.Lamp&&v.Open;
 a.equal(vals[d.dictionary.core.name],common);
 a.equal(vals[d.dictionary.changes[0].name],Number(slot(v)===15));
 for(const [j,t] of d.book.entries())a.equal(vals[t.name],actual(v,j+1).y)
}
const lines=d.csv.split('\n');
let replay=G.run(lines.slice(0,17).join('\n'));
for(let j=1;j<=2;j++)replay=G.append(replay,lines.slice(1+16*j,17+16*j).join('\n'));
same(replay,d);same(G.replay(JSON.stringify(d.snapshot)),d);a(G.verify(d));
same(R.replay(JSON.stringify(demo.snapshot)),demo);
const first=d.rows.slice(0,16),frozen=d.rounds[0];
const auditrows=rs=>G.run(T.write(m,rs));
for(const mutate of [r=>r.y^=1,r=>r.r.V^=1,r=>{r.l.B^=1;r.r.Z^=1}]){
 const rows=clone(first);mutate(rows[12]);const fail=auditrows(rows),q=fail.current;
 same(q.action,'quarantine');a(q.failure&&!q.certified&&q.ready);a.equal(fail.book.length,0);
 for(const name of ['left','right','gate','match','bridge'])same(q[name],frozen[name]);
 same(q.contest.chosen,frozen.contest.chosen);
 a(q.checks.length||q.contest.items.some(k=>k.label==='Shared'&&k.test.errors));
}
const labelFault=clone(d.rows);labelFault[29].y^=1;
const withheld=auditrows(labelFault);
same(withheld.rounds[0],d.rounds[0]);a.equal(withheld.rounds[1].action,'quarantine');
a.equal(withheld.rounds[2].action,'revise');same(withheld.book.map(x=>x.batch),[1,3]);
const fit=first.slice(0,12),passive=fit.map(r=>({...r,kind:'see'}));
const observer=auditrows(passive);a(!observer.current.ready);a.equal(observer.current.gate.grounded,0);
const mistaken=clone(fit[0]);mistaken.y^=1;
const decline=auditrows(fit.concat(mistaken));a.equal(decline.current.left.status,'conflict');
a.equal(decline.book.length,0);a.equal(decline.current.action,'defer');
const broken=clone(fit[0]);broken.r.U^=1;
const unreliable=auditrows(fit.concat(broken));
a.equal(unreliable.current.match.status,'conflict');a(!unreliable.current.ready);
const suspended=auditrows(first.concat([mistaken,fit[0]].map(r=>({...r,batch:2}))));
a.equal(suspended.book.length,1);a.equal(suspended.current.action,'suspend');
const restored=R.finish(R.step(demo,{type:'begin',regime:1}));a.equal(restored.data.current.action,'reinstate');a.equal(restored.data.current.version,1);
const manual=R.step(R.start(),{type:'manual',controls:samples[1]});same(manual.data.rows.at(-1).controls,samples[1]);
for(const fn of [x=>x.actions.pop(),x=>x.plans[0].reason='changed',x=>x.audit.rounds[1].version++]){const y=clone(demo.snapshot);fn(y);reject(()=>R.replay(y))}
for(const fn of [x=>x.book.pop(),x=>x.rounds[1].checks.push({}),x=>x.rounds[2].oldMap.errors=0,x=>x.rounds[1].left.formula='A',x=>x.rounds[0].proof.cases++,x=>x.dictionary.core.name='Other']){
 const y=clone(d.snapshot);fn(y);reject(()=>G.replay(y))
}
reject(()=>R.step(demo,{type:'next'}));reject(()=>R.step(demo,{type:'test'}));reject(()=>R.perform([]));reject(()=>R.start(4));
reject(()=>R.step(manual,{type:'manual',controls:{Lamp:1}}));reject(()=>G.append(d,lines.at(-1)));
for(const s of [d.csv.replace('control.Open','control.Lamp'),d.csv.replace('left.A','right.A'),d.csv.replace('left.A','left.PariAgent'),d.csv.replace(/,see,/,',x,'),d.csv.replace(/,see,/,',test,'),d.csv.replace(/,probe,/,',probe,2,'),d.csv.replace(/,see,/,',probe,-1,'),d.csv.replace('batch,kind','kind,batch')])reject(()=>G.run(s));
// New control vocabulary, simultaneous local swaps and a stable translation.
// The outcome remains Warm across both local rewiring events.
const meta={controls:['Warm','Open'],left:['A','B'],right:['X','Y']};
const rows=[1,2,3].flatMap(batch=>[0,1,2,3].map(mask=>{
 const Warm=mask%2,Open=mask>>1;
 const A=batch===1?Warm:Open,B=batch===1?Open:Warm;
 return {batch,kind:'probe',controls:{Warm,Open},l:{A,B},r:{X:A,Y:B},y:Warm}
}));
const custom=G.run(T.write(meta,rows));
same(custom.rounds.map(x=>x.action),['invent','remap','retain']);
a.equal(custom.rounds[1].oldMap.errors,0);a.equal(custom.rounds[1].oldDialect.errors,2);
a.equal(custom.rounds[1].prior.errors,0);a.equal(custom.book.length,1);
a.equal(custom.book[0].formula,'Warm');a.equal(custom.current.code.preferred,'expanded');
console.log('Three discovery rounds matched an independent 1,254-function grammar, '+probes+' active probes, '+contrasts+' isolated contrasts, '+falsifiers+' eliminated sensor hypotheses and '+assignments+' exhaustive control cases.');
console.log('Prefix isolation, held-out quarantine, contradictory observations, partial suspension, reinstatement, coordinated rewiring, role changes, archive proofs and '+rejections+' rejections passed.');
// Charge only the declarations actually sent and check each recipient's
// language against the independent control table, including retained words.
const {Dialogue13:F}=require(process.argv[2]||'./pari.js');
function verifyTraffic(n){
 const z=F.play(m,d.rounds,d.book,n),store=new Map();
 let plain=0,transmitted=0;
 for(const [j,item] of z.timeline.entries()){
   const q=d.rounds[j],word=item.word,old=store.get(word)||{};
   let literal=0,teaching=0,carried=0;
   for(const k of ['left','right']){
     const msg=item.delivery[k],get=v=>actual(v,j+1)[k==='left'?'l':'r'];
     const all=x=>samples.filter(v=>truth(x,get(v))!==actual(v,j+1).y).length;
     const stale=old[k]?all(old[k]):null;
     a.equal(msg.refresh,!old[k]||stale>0);a.equal(msg.oldTest?.errors??null,stale);
     carried+=stale||0;
     a.equal(all(msg.def.body),0);a.equal(all(S.expression(msg.formula)),0);
     same(msg.def.name,word);same(msg.declaration,'concept '+word+' = '+S.formula(msg.def.body));
     literal+=Buffer.byteLength((msg.formula+'\n').repeat(n));
     if(msg.refresh)teaching+=Buffer.byteLength(msg.declaration+'\n')
   }
   const shared=teaching+Buffer.byteLength((word+'\n').repeat(2*n));
   same([literal,shared,carried],[item.literal,item.shared,item.carryErrors]);
   same(item.sent,Math.min(literal,shared));
   plain+=literal;transmitted+=Math.min(literal,shared);
   if(shared<literal)store.set(word,{left:item.delivery.left.def.body,right:item.delivery.right.def.body})
 }
 same([plain,transmitted,plain-transmitted],[z.uncompressed,z.traffic,z.saved]);return z
}
same(verifyTraffic(8),d.dialogue);
same(d.dialogue.timeline.map(x=>x.choice),['teach','teach','repair']);
same(d.dialogue.timeline.map(x=>x.updates),[['left','right'],['left','right'],['right']]);
same(d.dialogue.timeline.map(x=>x.carryErrors),[0,0,2]);
same(verifyTraffic(1).timeline.map(x=>x.choice),['spell','spell','spell']);
for(const n of [2,3,4,7,35,1000])verifyTraffic(n);
a.equal(withheld.dialogue.timeline[1].choice,'abstain');
same(d.dialogue.saved,459);same(d.dialogue.uncompressed,744);same(d.dialogue.traffic,285);
a(custom.rounds[1].reGrounded);a(!custom.rounds[2].reGrounded);
// Stress the shared maximum without using the engine's world generator.
const long=Array.from({length:6},(_,i)=>'Sensor'+i+'x'.repeat(17));
const widest={controls:long,left:long,right:long};
const grid=Array.from({length:8},(_,i)=>Array.from({length:64},(_,mask)=>{
 const v=Object.fromEntries(long.map((k,j)=>[k,mask>>j&1]));
 const [p,q,r,s]=Object.values(v);
 const condition=[r&&s,r&&!s,!r&&s,!r&&!s,r||s,r||!s,!r||s,!r||!s][i];
 return {batch:i+1,kind:'probe',controls:v,l:v,r:v,y:+(p&&q&&condition)}
})).flat();
const full=G.run(T.write(widest,grid));same([full.rows.length,full.book.length,full.dictionary.defs.length],[512,8,16]);
a(full.rounds.every(x=>x.certified&&x.bridge.worlds===64));
a(O.read(full.dictionary.text).doc.ok);
console.log('Eight message budgets, stale sign repair, withheld dialogue and maximum 512-row, 8-batch, 6-channel, 16-term archive passed.');
