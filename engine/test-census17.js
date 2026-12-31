// Independent audit using Pearson correlation of error vectors, breadth-first
// connected components and all 48 thresholds at every supported error price.
'use strict';
const assert=require('node:assert/strict');
const {Census17:E,Cases17:C}=require(process.argv[2]||'./pari.js');
const phases=['study','choose','check','repeat'],families=['report','origin','guarded'];
const copy=x=>JSON.parse(JSON.stringify(x));
let plans=0,rankings=0,edges=0,counted=0,rejected=0,decisions=0;
const deny=fn=>{assert.throws(fn);rejected++};
const read=text=>{
 const ledger=new Map();
 for(const line of text.trim().split(/\r?\n/).slice(1)){
   const [id,phase,truth,channel,vote,roots]=line.split(',');
   if(!ledger.has(id))ledger.set(id,{id,phase,truth:truth==='?'?null:Number(truth),reports:[]});
   ledger.get(id).reports.push({channel,vote:Number(vote),roots:roots.split('+').sort()});
 }
 for(const c of ledger.values())c.reports.sort((a,b)=>a.channel<b.channel?-1:a.channel>b.channel?1:0);
 return [...ledger.values()]
};
const overlap=(x,y)=>new Set([...x.roots,...y.roots]).size<x.roots.length+y.roots.length;
const list=xs=>[...new Set(xs)].sort();
function network(records){
 const channels=list(records.flatMap(c=>c.reports.map(x=>x.channel))),expected=[];
 for(const a of channels)for(const b of channels)if(a<b){
   let shared=0;
   const strata=[0,1].map(truth=>{
     const u=[],v=[],cells=[0,0,0,0];
     for(const c of records.filter(c=>c.truth===truth)){
       const pair=c.reports.filter(r=>r.channel===a||r.channel===b);
       if(pair.length!==2)continue;
       if(overlap(...pair)){shared++;continue}
       const x=Math.abs(pair[0].vote-truth),y=Math.abs(pair[1].vote-truth);
       u.push(x);v.push(y);cells[2*x+y]++
     }
     const center=z=>z.map(t=>t*z.length-z.reduce((a,b)=>a+b,0));
     const x=center(u),y=center(v),inner=(p,q)=>p.reduce((s,t,i)=>s+t*q[i],0);
     const variance=inner(x,x)*inner(y,y);
     return {truth,n:u.length,cells,phi:variance===0?null:inner(x,y)/Math.sqrt(variance)}
   });
   let flag='unflagged';
   if(strata.some(s=>s.phi===null||s.n<8))flag='unresolved';
   else if(strata.every(s=>s.phi>=0.6))flag='linked';
   else if(strata.some(s=>Math.abs(s.phi)>=0.6))flag='caution';
   expected.push({a,b,shared,strata,flag})
 }
 return {channels,edges:expected}
}
function checkGraph(study){
 const theory=network(study),got=E.graph(study);
 assert.deepEqual(got.channels,theory.channels);assert.equal(got.edges.length,theory.edges.length);
 for(const [i,t] of theory.edges.entries()){
   const r=got.edges[i];
   for(const k of ['a','b','shared','flag'])assert.equal(r[k],t[k]);
   for(const y of [0,1]){
     const u=r.strata[y],v=t.strata[y];
     for(const k of ['truth','n','cells'])assert.deepEqual(u[k],v[k]);
     if(v.phi===null)assert.equal(u.phi,null);else assert(Math.abs(u.phi-v.phi)<1e-12)
   }
   edges++
 }
 return theory
}
function grouping(rs,k,g){
 const adjacency=new Map(rs.map(x=>[x.channel,[]])),items=new Map(rs.map(x=>[x.channel,x])),link=[];
 if(k!=='report')for(const x of rs)for(const z of rs)if(x.channel<z.channel){
   const a=x.channel,b=z.channel,edge=g.edges.find(e=>a===e.a&&b===e.b);
   let why=overlap(x,z)?'shared root':k==='guarded'?(edge?edge.flag:'unseen'):'unflagged';
   if(why==='unflagged')continue;
   adjacency.get(a).push(b);adjacency.get(b).push(a);link.push({a,b,why})
 }
 const seen=new Set(),blocks=[];
 for(const start of items.keys())if(!seen.has(start)){
   const pending=[start],members=[];
   while(pending.length){
     const channel=pending.shift();if(seen.has(channel))continue;
     members.push(channel);seen.add(channel);pending.push(...adjacency.get(channel));
   }
   members.sort();
   const values=list(members.map(a=>items.get(a).vote));
   blocks.push({members,vote:values.length===1?values[0]:null})
 }
 const n=v=>blocks.filter(b=>b.vote===v).length;
 return {blocks,link,yes:n(1),no:n(0),mixed:n(null)}
}
const rulebook=Array.from({length:48},(_,i)=>({
 id:'K'+String(i+1).padStart(2,'0'),rule:{unit:families[Math.floor(i/16)],minimum:1+Math.floor(i%16/4),opposition:[null,0,1,2][i%4]}
}));
function prediction(r,b){
 const {yes,no}=b[r.unit];
 if(yes>no&&yes>=r.minimum&&(r.opposition===null||no<=r.opposition))return 1;
 if(no>yes&&no>=r.minimum&&(r.opposition===null||yes<=r.opposition))return 0;
 return null
}
function stats(data,rule,price){
 const mistakes=data.map(c=>prediction(rule,c.by));
 const defer=mistakes.filter(x=>x===null).length;
 const right=mistakes.filter((x,i)=>x===data[i].truth).length;
 const n=data.length,wrong=n-right-defer;
 return {n,right,wrong,defer,loss:wrong*price+defer}
}
function audit(text,prices){
 const records=read(text);
 assert.deepEqual(E.parse(text),records);
 const net=checkGraph(records.filter(c=>c.phase==='study'));
 for(const c of records){
   c.by={};
   for(const unit of families){
     c.by[unit]=grouping(c.reports,unit,net);
     assert.deepEqual(E.groups(c.reports,unit,net),c.by[unit]);counted++
   }
 }
 const panels=phases.map(p=>records.filter(c=>c.phase===p)),query=records.find(c=>c.phase==='query');
 const early=E.csv(records.filter(c=>!['check','repeat'].includes(c.phase)));
 for(const price of prices){
   const d=E.run(text,price);
   const ranking=rulebook.map(entry=>({...entry,study:stats(panels[0],entry.rule,price),choose:stats(panels[1],entry.rule,price)}));
   ranking.sort((a,b)=>a.choose.loss-b.choose.loss||a.study.loss-b.study.loss||Number(a.id.slice(1))-Number(b.id.slice(1)));
   const winner=ranking[0],reference=ranking.find(x=>x.rule.unit==='report');
   const tied=ranking.filter(x=>x.choose.loss===winner.choose.loss&&x.study.loss===winner.study.loss);
   assert.deepEqual(d.plan.ranking,ranking);rankings+=ranking.length;
   assert.deepEqual(d.plan.winner,winner);assert.deepEqual(d.plan.bestReport,reference);assert.deepEqual(d.plan.peers,tied.map(x=>x.id));
   assert.deepEqual(d.by,query.by);
   const expected=panels.filter(x=>x.length).map((batch,i)=>{
     const actual=stats(batch,winner.rule,price),raw=stats(batch,rulebook[0].rule,price),tuned=stats(batch,reference.rule,price);
     const ok=actual.defer<=Math.floor(actual.n*2/3)&&actual.loss<=Math.min(actual.n-1,raw.loss,tuned.loss);
     return {phase:phases[i],actual,raw,reference:tuned,passed:i<2?null:ok}
   });
   assert.deepEqual(d.panels,expected);
   const values=tied.map(t=>({id:t.id,value:prediction(t.rule,query.by)}));
   const agreement=new Set(values.map(x=>x.value)).size===1,passed=expected.length===4&&expected.every(e=>e.passed!==false);
   assert.deepEqual(d.peers,values);assert.equal(d.agreement,agreement);
   assert.equal(d.passed,passed);assert.equal(d.complete,expected.length===4);assert.equal(d.proposal,values[0].value);
   assert.equal(d.result,agreement&&passed?values[0].value:null);
   assert.equal(d.reasons.length===0,d.result!==null);
   const lookup=new Map(records.map(c=>[c.id,c]));
   assert.equal(d.trace.length,records.length-1);
   for(const t of d.trace){
     const c=lookup.get(t.id),b=c.by[winner.rule.unit];
     assert.deepEqual([t.phase,t.truth,t.raw,t.result,t.yes,t.no,t.mixed],[c.phase,c.truth,prediction(rulebook[0].rule,c.by),prediction(winner.rule,c.by),b.yes,b.no,b.mixed]);decisions++
   }
   if([2,4,20].includes(price)){
     const f=E.run(early,price);assert(!f.complete&&!f.passed);assert.equal(f.result,null);
     assert.deepEqual(f.plan,d.plan);assert.deepEqual(f.peers,d.peers);
   }
   plans++
 }
}
const allPrices=Array.from({length:19},(_,i)=>2+i);
for(const key of Object.keys(C.experiments))audit(C.csv(key),allPrices);
// Flip later votes and labels separately. Neither experiment can alter the plan.
const source=C.csv('echo'),rows=E.parse(source);
for(const mode of ['reports','label','query','order']){
 const modified=copy(rows);
 if(mode==='order'){modified.reverse();for(const c of modified)c.reports.reverse()}
 else for(const c of modified){
   if(mode==='query'&&c.phase==='query')for(const r of c.reports)r.vote^=1;
   if(!['check','repeat'].includes(c.phase))continue;
   if(mode==='reports')for(const r of c.reports)r.vote^=1;
   if(mode==='label')c.truth^=1;
 }
 const old=E.run(source),fresh=E.run(E.csv(modified));
 assert.deepEqual(fresh.plan,old.plan);
 if(mode!=='query')assert.deepEqual(fresh.peers,old.peers);
 if(mode==='order')assert.deepEqual(fresh.panels,old.panels)
}
// Exact correlation threshold, a missing stratum, constant errors, negative
// dependence and a direct copy that must not enter the error vectors.
function pattern(a,b){
 const out=[];
 for(const truth of [0,1])for(const [i,n] of (truth?b:a).entries())for(let j=0;j<n;j++){
   const id='C'+out.length;
   out.push({id,phase:'study',truth,reports:[{channel:'A',vote:truth^(i>>1),roots:[id+'x']},{channel:'B',vote:truth^(i&1),roots:[id+'y']}]})
 }
 const copyRow=copy(out[0]);copyRow.id='T';copyRow.reports.forEach(r=>r.roots=['Copy']);out.push(copyRow);
 const x=checkGraph(out).edges[0];assert.equal(x.shared,1);return x.flag
}
const zero=[2,2,2,2],strong=[4,1,1,4],inverse=[1,4,4,1];
assert.equal(pattern(strong,strong),'linked');assert.equal(pattern(inverse,inverse),'caution');
assert.equal(pattern(strong,zero),'caution');assert.equal(pattern(zero,zero),'unflagged');
assert.equal(pattern([3,0,0,4],strong),'unresolved');assert.equal(pattern([12,0,0,0],strong),'unresolved');
// Overlap is transitive. A mixed block contributes neither yes nor no.
const chain=[['A',1,['a']],['B',1,['b','a']],['C',0,['b','c']],['D',0,['d']]].map(([channel,vote,roots])=>({channel,vote,roots}));
const merged=E.groups(chain,'origin',{edges:[]});
assert.deepEqual(merged.blocks,[{members:['A','B','C'],vote:null},{members:['D'],vote:0}]);
assert.equal(E.groups(chain,'guarded',{edges:[]}).blocks.length,1);
assert.equal(E.groups(chain,'report',{edges:[]}).blocks.length,4);
// Exact coverage boundary, tie across early rules, and equality to always
// deferring. Two channels always agree in development.
function fixture(n=9,answers=9,wrong=0,split=false){
 const result=[];
 for(const phase of [...phases,'query']){
   const open=phase==='query',late=phase==='check'||phase==='repeat';
   for(let i=0;i<(open?1:n);i++){
     const id=phase+i,truth=open?null:i%2,vote=open?1:truth^Number(late&&i<wrong);
     const reports=[{channel:'A',vote,roots:['a'+id]}];
     if(!open||!split)reports.push({channel:'B',vote:vote^Number(late&&i>=answers),roots:['b'+id]});
     result.push({id,phase,truth,reports})
   }
 }
 return result
}
const trial=(...xs)=>E.run(E.csv(fixture(...xs)),4);
assert.equal(trial(9,3).result,1);assert(!trial(9,2).passed);assert(!trial(8,8,2).passed);assert(trial(8,8,1).passed);
const tied=trial(9,9,0,true);assert(tied.passed&&!tied.agreement&&tied.proposal===1&&tied.result===null);
audit(E.csv(fixture(9,9,0,true)),[2,4,20]);
const good=E.csv(fixture());
for(const mutate of [
  r=>r[1].id=r[0].id,r=>r[1].truth=2,r=>r[1].phase='training',r=>r.pop(),r=>r.push({...r.at(-1),id:'Q2',reports:[{...r.at(-1).reports[0],roots:['extra']}]}),
  r=>r.at(-1).truth=1,r=>r[0].truth=null,r=>r[0].reports[0].vote='?',r=>r[0].reports[0].roots=[],
  r=>r[0].reports[0].roots=['u','u'],r=>r[0].reports[0].roots=['a','b','c','d','e','f'],
  r=>r[0].reports[0].roots=r.at(-1).reports[0].roots,r=>r[1].reports[0].roots=r[0].reports[0].roots,
  r=>r[0].reports[1].channel='A',r=>r[0].reports[0].channel='!',r=>r[0].id='1A',r=>r[0].id='x'.repeat(33),
  r=>r.splice(0,2),r=>r.splice(18,9),r=>r.filter(x=>x.phase==='study').forEach(t=>t.truth=0),
  r=>r.slice(0,9).forEach((t,i)=>t.reports[0].channel='x'+i),
  r=>r[0].reports.push(...Array.from({length:7},(_,i)=>({channel:'X'+i,vote:0,roots:['ex'+i]})))
]){
 const r=fixture();mutate(r);deny(()=>E.run(E.csv(r)))
}
for(const bad of ['',null,'x'.repeat(750001),good+'\n\nwrong',good.replace(',vote,',',voter,'),good.replace(',A,0,',',A,0,x,')])deny(()=>E.run(bad));
for(const bad of [1,21,4.5,NaN,Infinity,'4',null])deny(()=>E.run(good,bad));
deny(()=>E.graph(rows));deny(()=>E.propose(rows,4));deny(()=>E.groups(chain,'other',{}));
// Check every claimed replication against independent late-case grouping and
// scoring, with a single early proposal and no reuse of late origin names.
const replica=C.replication(),base=E.run(source,4),fixed=read(source).filter(x=>['study','choose','query'].includes(x.phase));
const network0=network(fixed.filter(x=>x.phase==='study'));
const earlier=new Set(rows.flatMap(r=>r.reports.flatMap(t=>t.roots)));
assert.equal(replica.n,20);assert.equal(replica.rule,base.plan.winner.id);
assert.equal(replica.panels.length,replica.n);let successes=0;
for(let k=1;k<=20;k++){
 const records=read(C.csv('echo',k)),late=records.filter(r=>['check','repeat'].includes(r.phase));
 assert.deepEqual(records.filter(x=>['study','choose','query'].includes(x.phase)),fixed);
 for(const r of late){
   const roots=list(r.reports.flatMap(x=>x.roots));for(const root of roots){assert(!earlier.has(root));earlier.add(root)}
   r.by=Object.fromEntries(families.map(unit=>[unit,grouping(r.reports,unit,network0)]));
 }
 const sets=phases.slice(2).map(phase=>late.filter(x=>x.phase===phase));
 const [check,repeat]=sets.map(batch=>{
   const tested=stats(batch,base.plan.winner.rule,4),reference=stats(batch,base.plan.bestReport.rule,4);
   return tested.loss<batch.length&&tested.loss<=reference.loss&&tested.loss<=stats(batch,rulebook[0].rule,4).loss&&tested.defer<=Math.floor(batch.length*2/3)
 });
 const z=stats(late,base.plan.winner.rule,4);
 assert.deepEqual(replica.panels[k-1],{seed:12000+k,passed:check&&repeat,check,repeat,loss:z.loss,naive:stats(late,rulebook[0].rule,4).loss,
   reference:stats(late,base.plan.bestReport.rule,4).loss,wrong:z.wrong,deferred:z.defer});
 if(check&&repeat)successes++;
}
assert.equal(replica.passed,successes);
for(const bad of [0.5,-1,21,NaN,'1'])deny(()=>C.csv('echo',bad));
deny(()=>C.csv('none'));
console.log('Replication of the frozen standard. '+successes+' / '+replica.n+' panel pairs passed, with independently recounted losses, coverage and distinct late roots.');
console.log('Evidence standards passed. '+plans+' plans, '+rankings+' rule evaluations, '+edges+' pair graphs, '+counted+' grouped cases, '+decisions+' decisions and '+rejected+' refusals.');
