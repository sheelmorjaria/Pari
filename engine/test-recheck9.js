// Negative controls mutate the result *after* the primary computation.
// An intact result must pass first. JSON replay separates retained rows
// from the population so that a stale copy cannot hide behind aliasing.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {Recheck:R,Hybrid:H,Ensemble:E,Verify:V}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x));
let rejected=0;
function mutation(build,check,edit,pattern){
  const x=build();
  check(x);
  edit(x);
  assert.throws(()=>check(x),pattern,edit.toString());
  rejected++
}

// The first formula uses forward references and a repeated parent. The
// intervention cuts a mechanism, leaving its declared parents in the graph.
const lines=[
 'cause Ship Open & Ready & Open','cause Open High | Ready',
 'coin Ready $Rate','threshold High Tide ge 6',
 'uniform Tide 0 10 m','uniform Temp -1 2 C',
 'threshold Warm Temp gt .5','threshold Same Temp gt 1/2',
 'do Open 1','observe First High','observe Second Ready'
];
const params={Rate:'2/7'},build=()=>H.run(lines,params),check=h=>R.lab(lines,h,params);
const h=build();
assert.equal(check(copy(h)),50);
assert.deepEqual(h.order,['Tide','High','Ready','Open','Ship','Temp','Warm','Same']);
assert.equal(h.evidenceMass,'4/35');
assert.equal(h.all.reduce((t,x)=>t+Number(x.units),0),70);
assert.deepEqual(h.all[0].failed,['First','Second']);
for(const edit of [
  h=>h.axes[0].cells[1]=h.axes[0].cells[0],
  h=>h.axes[0].cells[1].hi='5',
  h=>h.axes[0].cells[0].point=false,
  h=>h.axes[0].cells[2].lo='1',
  h=>h.axes[0].cells.reverse(),
  h=>h.axes[0].pin='0',
  h=>h.axes[0].hi='11',
  h=>h.axes.reverse(),
  h=>h.axes.push(h.axes[0])
])mutation(build,check,edit,/partition|axis/);
for(const edit of [
  h=>h.order.reverse(),
  h=>h.graph.reverse(),
  h=>{h.graph.reverse();h.order.reverse()},
  h=>h.graph[3].inputs.push('High'),
  h=>h.graph[3].parents.pop(),
  h=>h.graph[3].expression='Ready',
  h=>h.graph[3].pin='0',
  h=>h.graph[2].probability='3/7',
  h=>h.graph[2].parameter='Another',
  h=>h.events.reverse()
])mutation(build,check,edit,/graph|event list/);
mutation(build,check,h=>h.all[0].units='1',/Integer weight/);
mutation(build,check,h=>{for(const r of h.all)r.units=String(2n*BigInt(r.units))},/Integer weight/);
mutation(build,check,h=>h.all[0].failed.pop(),/Observation/);
mutation(build,check,h=>h.all[0].failed.reverse(),/Observation/);
mutation(build,check,h=>h.all[0].failed[0]='Other',/Observation/);
mutation(build,check,h=>h.rows[0].failed.push('Second'),/Observation/);
mutation(build,check,h=>h.all[0].values.Unknown=false,/event assignment/);
mutation(build,check,h=>h.all[0].ranges.Other='{1}',/region keys/);
mutation(build,check,h=>h.all.reverse(),/Unexpected/);
mutation(build,check,h=>{h.rows=copy(h.rows);h.rows[0].units='999'},/Retained/);
mutation(build,check,h=>h.mean.Temp='0',/Mean/);
const pinned=[...lines,'do Tide 6','do Temp 0','do Ready 1'];
const buildPin=()=>H.run(pinned,params),checkPin=h=>R.lab(pinned,h,params);
assert.equal(checkPin(buildPin()),1);
mutation(buildPin,checkPin,h=>h.axes[1].pin=null,/partition/);
mutation(buildPin,checkPin,h=>h.axes[1].cells[0].weight='0',/partition/);
for(const src of [
 ['coin constructor 0','observe Watched constructor'],
 ['coin toString 1','observe Contradiction !toString & toString'],
 ['  uniform   X -1/3  7/11 u ','threshold Y X eq 0','observe Edge Y'],
 ['uniform T 0 12 s','threshold A T gt 4','threshold B T le 5','threshold C T ne 8','coin D 3/8'],
 Array.from({length:12},(_,i)=>'coin V'+i+' 1/2')
]){
  const actual=H.run(src);assert.equal(R.lab(src,actual),actual.total)
}
let labs=0;
for(const text of [V.sample,V.edge,V.network,V.safeTie]){
  const d=V.parse(text);
  for(const agent of d.exchange.agents){
    const rate=d.exchange.rates[agent],result=H.run(d.operators,rate);
    assert.equal(R.lab(d.operators,copy(result),rate),result.total);
    labs++
  }
}
console.log('Rechecked '+labs+' lab perspectives plus interval, intervention, empty, zero-mass and 4,096-cell cases.');

// Two equal-priority reports tie. The likelihood breaks the probability
// tie but must leave both winners and their unknown consensus intact.
const relay=()=>E.parse(E.relay),d=relay();
assert.equal(R.ensemble(copy(d)),2);
assert.deepEqual(d.best,['101','110']);
assert.deepEqual(d.beliefs,{Ready:'yes',East:'unknown',West:'unknown'});
assert.deepEqual(d.rows.map(r=>r.posterior),['1/5','4/5']);
for(const edit of [d=>d.best.pop(),d=>d.best.reverse(),d=>d.best[1]=d.best[0]])
  mutation(relay,R.ensemble,edit,/Winning/);
for(const edit of [d=>d.beliefs.East='yes',d=>delete d.beliefs.West,d=>d.beliefs.Fake='no'])
  mutation(relay,R.ensemble,edit,/consensus/);
mutation(relay,R.ensemble,d=>d.rows[0].score[0]++,/score/);
mutation(relay,R.ensemble,d=>d.all[0].score[9]++,/score/);
mutation(relay,R.ensemble,d=>d.rows[0].missed=[],/score/);
mutation(relay,R.ensemble,d=>d.rows[0].likelihood[0]='0',/Likelihood/);
mutation(relay,R.ensemble,d=>d.rows[0].best=false,/Rank/);
mutation(relay,R.ensemble,d=>d.all[0].best=true,/Rejected/);
mutation(relay,R.ensemble,d=>d.all[0].prior='0',/Rejected/);
mutation(relay,R.ensemble,d=>d.all[0].rejected.pop(),/Filter/);
mutation(relay,R.ensemble,d=>d.assessments[0].status='yes',/consensus/);
mutation(relay,R.ensemble,d=>d.queries[0].belief='yes',/Question/);
mutation(relay,R.ensemble,d=>d.queries[0].posterior='0',/Question/);
mutation(relay,R.ensemble,d=>{d.rows=copy(d.rows);d.rows[0].posterior='0'},/Retained/);
mutation(relay,R.ensemble,d=>{d.rows=copy(d.rows);d.rows[1].best=false},/Retained/);
mutation(()=>E.parse(E.rain),R.ensemble,d=>d.all[0].blocked[0]='Other',/Filter/);
for(const extra of [
 'observe Impossible East & !East',
 'require None !Ready',
 'sense Lost Ready 0 0',
 'report Strong 9 East\nreport Weak 1 West',
 'query Conditional Ready given East & West'
]){
  const result=E.parse(E.relay+'\n'+extra);
  assert.equal(R.ensemble(copy(result)),result.rows.length)
}
const dir=[path.join(__dirname,'../ensembles'),path.join(__dirname,'tmp8/kit/ensembles')].find(p=>fs.existsSync(p));
assert.ok(dir,'The supplied ensemble examples must accompany this suite.');
const examples=fs.readdirSync(dir).filter(s=>s.endsWith('.ensemble.txt'));
assert.ok(examples.length>=7,'Missing ensemble examples.');
let assignments=0;
for(const file of examples){
  const model=E.parse(fs.readFileSync(path.join(dir,file),'utf8'));
  assert.equal(R.ensemble(model),model.rows.length);
  assert.equal(R.ensemble(copy(model)),model.rows.length);
  assignments+=model.all.length
}
console.log('Rechecked '+examples.length+' supplied ensembles ('+assignments+' assignments), tied, empty and zero-mass revisions.');
console.log('Rejected all '+rejected+' deliberate changes to geometry, graph, evidence, rankings and results.');
