// Check exchange with an independent closure by repeated relaxation.
// These are scripted examples. No participant or network input is used.
'use strict';
const a=require('node:assert/strict');
const {Exchange:E}=require(process.argv[2]||'./pari.js');
const copy=d=>JSON.parse(JSON.stringify(d));
const row=(d,name,p='Rate')=>d.ledger.find(r=>r.agent===name&&r.parameter===p);
const statuses=d=>d.deliveries.map(r=>r.status);
const source=['agent Noor','agent Ivo','prior Noor Rate 1 1','prior Ivo Rate 2 2','sample Dock Noor Rate 8 2'];
const route='send Noor Ivo Dock',accept='trust Ivo Noor';
const initial=E.run(source),held=E.run([...source,route]),spoken=E.run([...source,route,accept]);
a.equal(initial.rates.Noor.Rate,'3/4');a.equal(initial.rates.Ivo.Rate,'1/2');
a.deepEqual(held.rates,initial.rates);a.deepEqual(statuses(held),['held']);
a.deepEqual(statuses(spoken),['accepted']);
a.deepEqual(spoken.deliveries[0].path,['Noor','Ivo']);
a.equal(spoken.rates.Ivo.Rate,'5/7');
a.deepEqual(row(spoken,'Ivo').ids,['Dock']);
a.equal(spoken.rates.Noor.Rate,'3/4');
a.deepEqual(E.verify(copy(spoken)),{ok:true,errors:[]});
a.equal(E.verify(spoken,source).ok,false);
a.deepEqual(E.run([...source,route,accept].reverse()).rates,spoken.rates);
a.deepEqual(E.run(['agent X']).rates,{X:{}});
const repeat=E.run([...source,route,route,accept,'send Ivo Noor Dock','trust Noor Ivo']);
a.deepEqual(statuses(repeat),['accepted','duplicate','duplicate']);
a.deepEqual(repeat.rates,spoken.rates);
const blocked=E.run([...source,'agent Mei','prior Mei Rate 1 2',route,'send Ivo Mei Dock','trust Mei Ivo']);
a.deepEqual(statuses(blocked),['held','blocked']);a.equal(blocked.rates.Mei.Rate,'1/3');
const relayed=E.run([...blocked.lines,accept]);
a.equal(relayed.rates.Mei.Rate,'9/13');
a.deepEqual(relayed.deliveries[1].path,['Noor','Ivo','Mei']);
const retracted=E.run([...relayed.lines,'withdraw Dock']);
a.deepEqual(statuses(retracted),['withdrawn','withdrawn']);
a.deepEqual(retracted.rates,{Noor:{Rate:'1/2'},Ivo:{Rate:'1/2'},Mei:{Rate:'1/3'}});
a(!retracted.ledger.some(r=>r.ids.length));
const added=E.run([...relayed.lines,'sample Bell Mei Rate 1 3','send Mei Noor Bell','trust Noor Mei','sample Dry Ivo Rate 0 1','prior Ivo Air 5 2','prior Noor Air 1 2','prior Mei Air 2 6','sample Lamp Noor Air 1 0']);
a.deepEqual(added.rates,{Noor:{Rate:'5/8',Air:'1/2'},Ivo:{Rate:'2/3',Air:'5/7'},Mei:{Rate:'10/17',Air:'1/4'}});
a.deepEqual(row(added,'Noor').ids,['Dock','Bell']);a.deepEqual(row(added,'Ivo').ids,['Dock','Dry']);
const gone=E.run([...added.lines,'withdraw Dock']);
a.deepEqual(gone.rates,{Noor:{Rate:'1/3',Air:'1/2'},Ivo:{Rate:'2/5',Air:'5/7'},Mei:{Rate:'2/7',Air:'1/4'}});
const parallel=E.run([...relayed.lines,'send Noor Mei Dock','trust Mei Noor']);
a.deepEqual(statuses(parallel),['accepted','duplicate','accepted']);
a.deepEqual(parallel.deliveries[2].path,['Noor','Mei']);
a.deepEqual(parallel.rates,relayed.rates);
const cycle=E.run([...blocked.lines,'send Mei Ivo Dock','trust Ivo Mei']);
a.deepEqual(statuses(cycle),['held','blocked','blocked']);a.deepEqual(cycle.rates,blocked.rates);
const samePayload=E.run([...source,'sample Quay Noor Rate 8 2']);
a.equal(samePayload.rates.Noor.Rate,'17/22');
console.log('Independent priors, multiple parameters, held and blocked messages, repeated sends, relays, retraction and unsupported cycles passed.');

// Every directed link among three agents may be absent, held or trusted.
// Use independently labelled batches for all three origins at once.
const people=['A','B','C'],links=[];
for(const x of people)for(const y of people)if(x!==y)links.push([x,y]);
const base=people.flatMap((x,i)=>['agent '+x,'prior '+x+' Rate '+(i+1)+' '+(3-i),'sample S'+x+' '+x+' Rate '+(i+1)+' '+(i+1)]);
for(let mask=0;mask<3**6;mask++){
 const statements=base.slice(),edges=[];
 links.forEach(([x,y],i)=>{
   const t=Math.floor(mask/(3**i))%3;
   if(t>0)for(const agent of people)statements.push('send '+x+' '+y+' S'+agent);
   if(t===2){edges.push([x,y]);statements.push('trust '+y+' '+x)}
 });
 const d=E.run(statements);
 a.equal(d.audit.ok,true);
 const reachable=Object.fromEntries(people.map(x=>[x,new Set([x])]));
 for(let i=0;i<people.length;i++)for(const [x,y] of edges)for(const origin of reachable[x])reachable[y].add(origin);
 for(const [i,x] of people.entries()){
   const expected=people.filter(o=>reachable[x].has(o)),r=row(d,x);
   a.deepEqual(r.ids,expected.map(o=>'S'+o));
   const good=expected.reduce((s,v)=>s+1+people.indexOf(v),0);
   a.equal(r.successes,good);a.equal(r.failures,good);
   const [n,k]=r.mean.split('/').map(Number);
   a.equal(n*(4+2*good),k*(i+1+good));
   for(const o of people){
     const receiving=d.deliveries.filter(t=>t.to===x&&t.id==='S'+o&&t.status==='accepted');
     a.equal(receiving.length,x!==o&&reachable[x].has(o)?1:0);
   }
 }
}
console.log('All 729 three-agent route and trust networks agreed with independent reachability for 2,187 origin broadcasts.');

// A modified result should fail even when changes appear internally plausible.
const corrupt=[
 d=>d.agents.reverse(),d=>d.priors[0].alpha++,d=>d.samples[0].agent='Mei',d=>d.trust.pop(),
 d=>d.ledger[1].ids.push('Dock'),d=>d.ledger[0].successes++,d=>d.ledger[1].failures--,
 d=>d.ledger[0].mean='6/8',d=>d.rates.Noor.Rate='1/4',
 d=>{d.rates.Ivo.Rate='1/2';d.ledger[1].mean='1/2'},
 d=>d.deliveries[0].status='duplicate',d=>d.deliveries[1].path=['Noor','Mei'],
 d=>d.deliveries.push(d.deliveries[0]),d=>d.lines.push('withdraw Dock'),
 d=>d.rates.Ivo.Ghost='1/2',d=>delete d.rates.Mei,
 d=>d.ledger.pop(),d=>d.samples[0].withdrawn=true
];
for(const mutate of corrupt){const d=copy(relayed);mutate(d);const audit=E.verify(d);a(!audit.ok,String(mutate));a(audit.errors.length>0)}
for(const x of [null,[],{},0,undefined,{lines:source}])a.equal(E.verify(x).ok,false);
const bad=[
 [],'x',[null],['prior X Rate 2 1'],['agent X extra'],['agent <X>'],['agent Bad-name'],['agent X\nagent Y'],
 ['agent X','agent X'],['agent X','prior X Rate 1 0'],['agent X','prior X Rate 1/2 1'],
 ['agent X','prior Y Rate 1 1'],['agent A','agent B','prior A Rate 1 1'],
 ...['agent Noor','send Ivo Ivo Dock','send Noor Ghost Dock','send Ghost Ivo Dock','send Noor Ivo Unknown',
 'trust Ivo Ivo','trust Ivo Ghost','trust Ghost Ivo','trust Noor Ivo extra','send Noor Ivo Dock More',
 'withdraw Ghost','sample Dock Noor Rate 8 2','sample Dock Ivo Rate 1 1','sample S Noor Rate 0 0',
 'sample S Noor Rate -1 0','sample S Noor Rate 1.5 3','sample S Noor Rate 1000001 1',
 'sample S Noor Unknown 2 1','sample S Someone Rate 1 1','prior Noor Rate 3 1',
 'sample S Noor Rate 001 1','constructor X','sample S Noor Rate 0'].map(s=>[...source,s]),
 [...source,accept,accept],[...source,'withdraw Dock','withdraw Dock'],
 [...source,...Array(257).fill(route)],Array.from({length:17},(_,i)=>'agent Person'+i),
 [...source,...Array.from({length:128},(_,i)=>'sample T'+i+' Noor Rate 1 1')],
 ['agent X',...Array.from({length:17},(_,i)=>'prior X Param'+i+' 1 1')]
];
for(const doc of bad)a.throws(()=>E.run(doc),JSON.stringify(doc).slice(0,180));
const names=E.run(['agent constructor','agent hasOwnProperty','prior constructor toString 1 1','prior hasOwnProperty toString 1 1',
 'sample prototype constructor toString 1 0','trust hasOwnProperty constructor','send constructor hasOwnProperty prototype']);
a.equal(names.rates.hasOwnProperty.toString,'2/3');a(E.verify(copy(names)).ok);
const boundary=E.run(['agent X','prior X P 1000000 999999',...Array.from({length:128},(_,i)=>'sample T'+i+' X P 1000000 1000000')]);
a.equal(boundary.rates.X.P,'129000000/257999999');
a.equal(E.run([...source,accept,...Array(256).fill(route)]).rates.Ivo.Rate,'5/7');
console.log(corrupt.length+' altered ledgers and '+bad.length+' invalid programs rejected. Boundary counts, prototype-like identifiers and duplicate routes passed.');
