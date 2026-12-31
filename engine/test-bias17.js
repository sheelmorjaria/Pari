// Independent paired-cost and reachability audit. This reference test
// evaluates all possible spelling mixtures by a dynamic prefix argument.
'use strict';
const assert=require('node:assert/strict');
const {Bias17:B,Frame16:F,Cases16:C,Glyph16:G,Coin16:N}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x));
const avg=z=>z.reduce((a,b)=>a+b,0)/z.length;
let paired=0,cases=0,checks=0,denials=0;
const deny=fn=>{assert.throws(fn);denials++};
const round=n=>Math.round(n*1e8)/1e8;
function cost(rule,proposal,text){
 const o=proposal.offer;
 const f=rule.feature;
 const values=f?o.r.map(x=>Math.max(0,(f.sign==='excess'?-x:f.sign==='shortfall'?x:Math.abs(x))-f.floor)):[0];
 const v=[o.e,avg(o.r.map(Math.abs)),o.s,Math.min(Buffer.byteLength(text),100),f&&f.reduce==='max'?Math.max(...values):avg(values)];
 return round(rule.weights.reduce((n,a,i)=>n+a*v[i],0)/4)
}
const order=(x,y)=>x.cost-y.cost||x.units-y.units||+x.id.substring(1)- +y.id.substring(1);
function verify(group,d){
 const p=d.pre;
 const mean=p.candidates.find(x=>x.id==='M1');
 const list=p.candidates.filter(x=>x.choose.mse<mean.choose.mse-1e-10);
 let states=[null],reversals=0,tieChanges=0;
 const expanded=[],named=[];
 for(const item of list){
   const full=G.write(item.model).text;
   const body='distance = '+N.mint(item.model).word+'\n'+full.split('\n')[1];
   assert.deepEqual(F.read(full),F.read(body));
   const make=s=>({id:item.id,cost:cost(p.priorities,item,s),units:item.complexity});
   const original=make(full),alt=make(body);
   assert.equal(original.cost,item.cost);
   for(let i=0;i<expanded.length;i++){
     const sign=Math.sign(original.cost-expanded[i].cost),other=Math.sign(alt.cost-named[i].cost);
     if(sign*other<0)reversals++;
     else if(sign!==other)tieChanges++;
     paired++
   }
   expanded.push(original);named.push(alt);
   // Each prefix state is the best retained entry at a particular score.
   // Extending by one binary choice only needs this winner.
   const next=new Map();
   for(const state of states)for(const current of [original,alt]){
     const winner=!state||order(current,state)<0?current:state;
     next.set(winner.id+':'+winner.cost,winner)
   }
   states=[...next.values()];checks++;
 }
 const winners=states[0]===null?['M1']:[...new Set(states.map(x=>x.id))];
 assert.deepEqual(new Set(group.possibleWinners),new Set(winners));
 const a=expanded.sort(order).map(x=>x.id),b=named.sort(order).map(x=>x.id);
 assert.deepEqual(a,p.eligible);
 assert.equal(group.selected,p.selected);assert.equal(group.context,d.aim.context);
 assert.equal(group.canonical,group.expanded);assert.equal(group.expanded,p.preferred);
 assert.equal(group.named,b[0]||'M1');
 assert.equal(group.expandedPassed,d.use.passed);
 assert.equal(group.switched,group.expanded!==group.named);
 assert.equal(group.rankingChanged,a.join()!==b.join());
 assert.equal(group.reversals,reversals);assert.equal(group.tieChanges,tieChanges);
 assert.equal(group.pairs,a.length*(a.length-1)/2||0);
 if(!group.weight)assert(!group.rankingChanged);
 cases++
}
const {standard:s,transfer:t}=B.sweep();
assert.deepEqual([s.n,s.reversals,s.pairs,s.switches,s.rankingChanges,s.canonicalSwitches,s.zeroWeight,s.zeroWeightChanges,s.mixedSensitive],[66,1172,53106,1,20,0,44,0,3]);
assert.deepEqual([t.n,t.reversals,t.pairs,t.switches,t.rankingChanges,t.canonicalSwitches,t.mixedSensitive],[20,2022,20394,9,20,0,19]);
assert.equal(new Set(s.rows.map(x=>x.context+'/'+x.geometry)).size,66);
assert.equal(new Set(t.rows.map(x=>x.period)).size,20);
assert(t.rows.every(x=>x.geometry==='cylinder'&&x.context==='Relay'&&x.period!==12));
for(const r of [...s.rows,...t.rows])verify(r,C.run(r.geometry,r.context,'mixed',r.period));
const raw=C.run('cylinder','Relay'),frozen=F.first(raw.input);
const z=B.audit(raw),p=B.audit(JSON.stringify(frozen));
assert.deepEqual(z,B.demo());assert.deepEqual(p.rows,z.rows);assert.deepEqual(p.ranking,z.ranking);
assert.deepEqual(p.challenge,z.challenge);assert.equal(p.named.passed,null);
assert.deepEqual(z.witness.map(x=>[x.id,x.expandedBytes,x.namedBytes]),[['M4',73,71],['M36',76,69]]);
assert.equal(z.switched,true);assert.equal(z.reversals,76);assert.equal(z.pairs,1035);
assert(z.named.passed&&z.expanded.passed);assert.deepEqual(z.expanded,z.canonical);
assert.deepEqual(z.possibleWinners,['M4','M36','M3']);
assert.deepEqual(z.ranking.expanded,z.ranking.canonical);
assert(z.named.panels.every(x=>x.mse<1e-15&&x.passed));
const q=z.challenge;
const attack=z.rows.filter(a=>a.eligible).map(a=>({id:a.id,units:a.units,cost:q.namedIds.includes(a.id)?a.namedCost:a.expandedCost})).sort(order);
assert.deepEqual([attack[0].id,attack[1].id,attack[0].cost,attack[1].cost],[q.id,q.runner,q.cost,q.runnerCost]);
const altered=copy(raw.input);
altered.measurements=F.csv(F.parse(altered.measurements).map(r=>r.phase==='repeat'?{...r,y:1-r.y}:r));
const blind=B.audit(F.run(altered));assert.deepEqual(z.rows,blind.rows);assert.deepEqual(z.ranking,blind.ranking);
assert(!blind.named.passed&&!blind.expanded.passed);
const kit=B.pack(raw);
assert.deepEqual(kit.report,z);assert.deepEqual(B.replay(JSON.stringify(kit)),kit);
for(const change of [x=>x.pre.preferred='M36',x=>x.input.preferences+='junk',x=>x.use.passed=false,x=>x.form='circle']){
  const bad=copy(raw);change(bad);deny(()=>B.audit(bad));deny(()=>B.pack(bad))
}
for(const change of [x=>x.report.switched=false,x=>x.report.possibleWinners.pop(),x=>x.report.challenge.id='M4',x=>x.report.named.panels[0].mse=1,x=>x.format='old',x=>x.report.rows[0].named='distance = 0',x=>x.input16=altered]){
 const bad=copy(kit);change(bad);deny(()=>B.replay(bad))
}
console.log('Matched representations. '+cases+' conditions, '+checks+' eligible recodings, '+paired+' pair comparisons, exact reachable winners under mixed spellings, later-panel blindness and '+denials+' refusals passed.');
