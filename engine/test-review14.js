'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {Review14:R,Policy14:P,Evidence14:E,Stream13:T,Cases14:C,Ontology12:O}=require(process.argv[2]||'./pari.js');
const root=path.resolve(__dirname,process.argv[3]||'../review'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const copy=x=>JSON.parse(JSON.stringify(x)),expected={odd:'adopt',hidden:'withheld',wind:'adopt',twins:'withheld',split:'adopt',cut:'adopt',move:'quarantine',copy:'withheld',late:'quarantine',plain:'retain',beyond:'withheld'};
let refusals=0,scores=0,mutants=0;
function reject(fn){a.throws(fn);refusals++}
const summaries=read('decisions.csv').trim().split('\n').slice(1);a.equal(summaries.length,11);
for(const [id,want] of Object.entries(expected)){
 const d=C.run(id),t=d.verdict,s=d.discovery,p=s.proposal;
 a.equal(t.state,want);a.equal(t.certified,['adopt','retain'].includes(want));
 a.equal(d.csv,read(id+'.csv'));a.deepEqual(R.replay(read(id+'.review.json')),d);a(R.verify(d));
 const summary=[id,...['study','check','repeat'].map(k=>d.rows.filter(r=>r.phase===k).length),s.diagnosis,t.state,s.feature.trials.length+s.logic.search.length,t.report?.misses.length??''].join(',');
 a(summaries.includes(summary));a.deepEqual(E.parse(d.csv).study,d.study);
 for(let j=0;j<2;j++){
   const prefix=C.run(id,j);
   a.deepEqual(prefix.discovery,s);a.deepEqual(prefix.policy,d.policy);
   a(!prefix.verdict.certified);reject(()=>R.publish(prefix))
 }
 if(!t.certified)reject(()=>R.publish(d));
 else{
   const def=R.publish(d);a.deepEqual(def.audit,d.snapshot);
   a.equal(read(id+'.ontology.txt'),p.proof.dict.text);
   const g=O.fromDrawing(read(id+'.ontology.svg'));a.equal(g.text,read(id+'.ontology.txt'));
   if(p.proof.bound||p.proof.sign)for(const ext of ['txt','svg'])a(R.compare(d,read(id+'.extension.'+ext)).same)
 }
 if(!p)continue;
 for(const [j,r] of d.rows.entries()){
   let y;
   if(['odd','copy','late'].includes(id))y=(r.v.Pump+r.v.Heat+r.v.Drain)%2;
   if(['wind','split'].includes(id))y=Number(r.v.Heat&&r.v.Dry||r.extra.Wind);
   if(['cut','move'].includes(id))y=Number(r.raw.Heat>=30&&r.v.Dry);
   if(id==='plain')y=r.v.Heat;
   a.equal(t.readings[j].predicted,y);scores++
 }
 if(id==='odd'||id==='cut'){
   for(const [i,r] of d.rows.entries()){
     if(r.phase==='study')continue;
     const rows=copy(d.rows);rows[i].y^=1;
     const fail=R.run(E.write(d.meta,rows),d.origin);a.deepEqual(fail.discovery,d.discovery);
     a.equal(fail.verdict.state,'quarantine');a.equal(fail.verdict.report.misses[0].id,r.id);mutants++
   }
 }
}
const old=R.fromGround(read('earlier.grounding.json')),odd=C.run('odd'),untried=C.run('odd',0);
a.deepEqual(untried,old);a.deepEqual(R.replay(read('odd-study.review.json')),old);
a.equal(old.prior.formerTests.length,9);a.equal(old.prior.failures.length,7);a.equal(old.prior.action,'quarantine');
a.equal(old.discovery.feature.base.closest.errors,6);a.equal(odd.verdict.redundant[0].field,'Vent');
a.equal(odd.verdict.redundant[0].pairs.length,8);a.equal(odd.discovery.proposal.op.table,'0110');
const one=R.append(old,read('later-check.rows.csv')),two=R.append(one,read('later-repeat.rows.csv'));
a.deepEqual(two,odd);a.equal(one.verdict.state,'provisional');a.equal(one.verdict.missing.length,16);
const alias=R.compare(odd,read('other-table.extension.txt'));a(!alias.same&&!alias.operation&&alias.equivalent);
const diff=R.compare(odd,read('odd.extension.txt').replace('11=0','11=1'));a(!diff.equivalent);a.equal(diff.misses.length,6);
const cut=C.run('cut');a.equal(cut.discovery.proposal.cut,30);a.equal(cut.discovery.proposal.lower,20);
reject(()=>R.compare(cut,'threshold Other >= 30'));a(!R.compare(cut,'threshold Heat >= 31').same);
const gap=R.run(cut.csv.replaceAll(',29,',',28,'));a(gap.verdict.report.pass);a.equal(gap.verdict.state,'provisional');a.equal(gap.verdict.boundary.length,4);
const v=C.run('twins').discovery.feature.separate;const splitter=C.run('split');
a.deepEqual(v,splitter.discovery.previous.proposed);a(splitter.discovery.previous.matched);a.equal(splitter.discovery.previous.id,'E9');
a.equal(C.run('move').verdict.report.misses[0].id,'E24');
a.equal(C.run('late').verdict.report.misses[0].id,'E40');
a.equal(C.run('copy').verdict.report.misses.length,0);
for(const mutate of [
 t=>t.origin.snapshot.rounds[0].action='invent',t=>t.csv=t.csv.replace('E1,study,Earlier,0','E1,study,Earlier,1'),
 t=>t.prior.formerTests.pop(),t=>t.discovery.proposal.op.table='1001',
 t=>t.discovery.proposal.proof.sign.svg+=' ',t=>t.verdict.state='withheld',t=>t.policy.rule.pop(),
 t=>t.policy.calibration.pop(),t=>t.log.pop(),t=>t.verdict.readings[0].predicted=1
]){
 const z=copy(odd.snapshot);mutate(z);reject(()=>R.replay(z))
}
const z=copy(odd);z.discovery.proposal.formula='Fake';reject(()=>R.publish(z));
reject(()=>R.append(old,'New,study,External,0,0,0,0,0'));
reject(()=>R.append(odd,'New,check,External,0,0,0,0,0'));
for(const b of ['','x',cut.csv.replace('Heat,field.Dry','Heat,field.Heat'),cut.csv.replace('field.Heat','field.constructor'),cut.csv.replace('study','check'),cut.csv.replace('E2,','E1,'),cut.csv.replace('raw.Heat','raw.V'),cut.csv.replace('10,0','-0,0'),cut.csv.replace('10,0','NaN,0'),cut.csv.replace('Heat','<img>')])reject(()=>R.run(b));
const q=P.develop();a.deepEqual(q,JSON.parse(read('guard-history.json')));
a.deepEqual([q.calibration.length,q.audit.length,q.selection.variants,q.selection.ties,q.selection.before.missed,q.selection.best.missed,q.original.missed,q.refined.missed,q.refined.blocked],[20,36,64,1,16,0,32,0,0]);
for(const h of q.calibration.concat(q.audit))a.equal(h.truth,h.oracle.length===0);
const offered=q.labels.map(x=>x.key),valid=[];
for(let i=0;i<64;i++){
 const rule=offered.filter((k,j)=>(i>>j)&1);
 const ok=q.calibration.every(c=>c.truth===(c.report.base&&rule.every(k=>c.report.signals[k])));
 if(ok)valid.push(rule)
}
a.deepEqual(valid.sort((a,b)=>a.length-b.length)[0],['check','repeat','sources']);
for(const t of q.selection.changes){
 const c=q.calibration[t.witness];a(!c.truth&&c.report.base);a(!c.report.signals[t.key]);
 a(q.rule.filter(k=>k!==t.key).every(k=>c.report.signals[k]))
}
a.deepEqual(P.fit(q.calibration.slice().reverse()).best.rule,q.rule);
reject(()=>P.apply({...q,rule:[]},16,old.verdict.readings));
const b=copy(odd.verdict.readings);b[0].predicted^=1;b[0].y^=1;reject(()=>P.apply(q,16,b));
reject(()=>P.apply(q,16,b.map(t=>({...t,key:'invalid'}))));
const meta={fields:['A','B','C','D'].map(k=>k.repeat(24)),categories:[],probes:[]};
const full=['study','check','repeat'].flatMap((phase,j)=>T.all(meta.fields).map((v,i)=>({id:'Q'+j+'X'+i,v,y:Object.values(v).reduce((a,b)=>a^b),source:'Group'+j,phase})));
a(R.run(E.write(meta,full)).verdict.certified);
console.log('Eleven language reviews, '+scores+' independent predictions, '+mutants+' altered later outcomes, signed extensions, dictionary forms, prior audits and '+refusals+' refusal checks passed.');
console.log('All 64 guard sets checked. 16 missed faults fell to zero in 20 calibration histories, 32 to zero in 36 transfer histories. No good history blocked.');
