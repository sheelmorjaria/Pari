// Reconstruct the finite search with pairwise comparisons, independent of
// the module's tuple maps. Exercise communication without passing the ledger.
'use strict';
const a=require('node:assert/strict'),{Roles16:R}=require(process.argv[2]||'./pari.js');
const clone=x=>JSON.parse(JSON.stringify(x));
const stages=['study','choose','check','repeat'];
const columns=['source','target','level','time','id'];
const questions={
 stations:['source'],strength:['source','level'],link:['source','target','level'],
 timeline:['source','target','time','level'],count:['source','target'],activity:['source']
};
const A=['sender','receiver','strength','tick','receipt'];
const B=['from','to','reading','when','occurrence'];
const fields=m=>columns.filter((_,j)=>m&(1<<j));
const masks=Array.from({length:31},(_,i)=>i+1).sort((x,y)=>fields(x).length-fields(y).length||x-y);
const equivalent=(x,y,ks)=>ks.every(k=>x[k]===y[k]);
const unique=(rs,ks)=>rs.filter((r,i)=>rs.findIndex(s=>equivalent(r,s,ks))===i);
function sufficient(rows,ks,g){
 if(!questions[g].every(k=>ks.includes(k)))return false;
 return !['count','activity'].includes(g)||unique(rows,ks).length===rows.length
}
const sorted=xs=>xs.slice().sort((x,y)=>JSON.stringify(x).localeCompare(JSON.stringify(y)));
function truth(rows,g){
 const ks=questions[g];
 return sorted(unique(rows,ks).map(r=>[
   ...ks.map(k=>r[k]),...(['count','activity'].includes(g)?[rows.filter(s=>equivalent(r,s,ks)).length]:[])
 ]))
}
let trials=0,checks=0,pairs=0,refusals=0;
function reject(fn){a.throws(fn);refusals++}
function inspect(report){
 const {rows,goals,agents,agreement}=report;
 a(R.verify(clone(report)));
 a.deepEqual(R.run(rows.slice().reverse(),goals),report);
 const batches=stages.map(p=>rows.filter(r=>r.phase===p));
 a.equal(report.study.candidates,31);
 for(const [i,ag] of agents.entries()){
  a.equal(ag.name,i?'B':'A');
  a.equal(ag.goal,goals[i]);
  a.equal(ag.trials.length,31);
  const valid=[];
  for(const [j,m] of masks.entries()){
   const ks=fields(m),candidate=ag.trials[j];
   const study=sufficient(batches[0],ks,ag.goal),choose=sufficient(batches[1],ks,ag.goal);
   a.deepEqual(candidate.fields,ks);
   a.equal(candidate.study,study);a.equal(candidate.choose,choose);
   if(study&&choose)valid.push(ks);
   trials++
  }
  a.deepEqual(ag.fields,valid[0]);a.deepEqual(ag.ties,valid.filter(x=>x.length===valid[0].length));
  const terms=ag.fields.map(k=>(i?B:A)[columns.indexOf(k)]);
  a.deepEqual(ag.terms,i?terms.reverse():terms);
  for(const [j,rs] of batches.slice(2).entries()){
   const c=ag.checks[j];
   a.equal(c.phase,stages[j+2]);a.deepEqual(sorted(c.expected),truth(rs,ag.goal));
   a.deepEqual(sorted(c.actual),truth(unique(rs,ag.fields),ag.goal));
   a.equal(c.ok,sufficient(rs,ag.fields,ag.goal));
   if(!c.ok){
    const {first,second}=c.witness;
    a(equivalent(first,second,ag.fields));a.notEqual(first.id,second.id)
   }else a.equal(c.witness,null);
   const recipient=agreement.checks[j].recipients[i];
   a(recipient.reproduced);a.deepEqual(recipient.local,R.encode(rs,ag.name,ag.fields));
   a.deepEqual(recipient.actual,c.actual);a.equal(recipient.ok,c.ok);
   checks++
  }
  const other=agents[1-i],t=report.translations[i];
  const missing=other.fields.filter(k=>!ag.fields.includes(k));
  a.deepEqual(t.missing,missing);
  if(missing.length){
   a.equal(t.status,'abstain');
   const {field,first,second}=t.witness;
   a(missing.includes(field));a.notEqual(first[field],second[field]);
   a.deepEqual(R.encode([first],ag.name,ag.fields),R.encode([second],ag.name,ag.fields));
   a.notDeepEqual(R.encode([first],other.name,other.fields),R.encode([second],other.name,other.fields));
   if(t.witness.kind==='observed')a(rows.some(r=>r.id===second.id&&equivalent(r,second,columns)))
  }else a.equal(t.witness,null);
 }
 a.deepEqual(agreement.fields,columns.filter(k=>agents.some(p=>p.fields.includes(k))));
 a(agreement.reproduced);
 a.equal(agreement.passed,agents.every(ag=>ag.checks.every(c=>c.ok)));
 a.equal(report.status,agreement.passed?'pass':'abstain')
}
const modes=['object','attribute','relation','event','mixed','property','aligned','time','drift'];
for(const mode of modes)inspect(R.demo(mode));
for(const [i,category] of ['object','property','relation','event'].entries()){
 const report=R.demo(modes[i]);
 a.deepEqual(report.goals,['activity','stations']);a.equal(report.agents[0].category,category);
 a.equal(report.status,'pass')
}
const mixed=R.demo();
a.deepEqual(mixed.agents.map(x=>x.category),['relation','event']);
a.deepEqual(mixed.agreement.fields,['source','target','level','id']);
a.deepEqual(mixed.translations.map(t=>t.witness.kind),['observed','constructed']);
a.deepEqual(mixed.translations.map(t=>t.status),['abstain','abstain']);
const aligned=R.demo('aligned');
a.deepEqual(aligned.translations.map(t=>t.status),['exact','exact']);
a.notDeepEqual(aligned.agents[0].terms,aligned.agents[1].terms);
const drift=R.demo('drift');
a.equal(drift.status,'abstain');a(drift.agreement.reproduced);a(!drift.agreement.passed);
a.deepEqual(drift.agents[1].checks.map(c=>c.ok),[false,false]);
a.equal(drift.agents[1].checks[0].witness.field,'id');
// Vary only the later windows. No retroactive fitting is allowed.
const trimmed=drift.rows.filter(r=>['study','choose'].includes(r.phase)||r.level===.5||r.level===.75);
const noRepeats=unique(trimmed,['phase','source','target']);
const clean=R.run(noRepeats,drift.goals);
a.equal(clean.status,'pass');
for(const i of [0,1]){
 a.deepEqual(clean.agents[i].trials,drift.agents[i].trials);
 a.deepEqual(clean.agents[i].fields,drift.agents[i].fields)
}
// Force a real selection change on choose alone by injecting duplicate receipts.
const amended=clone(clean.rows);
amended.push({...amended.find(r=>r.phase==='choose'),id:'Again'});
const amendedReport=R.run(amended,drift.goals);inspect(amendedReport);
a.deepEqual(amendedReport.agents[1].fields,['source','target','id']);
const cases=mixed.rows.filter(r=>r.phase==='repeat');
for(const g of Object.keys(questions))for(const h of Object.keys(questions))
 inspect(R.run(mixed.rows,[g,h]));
// Exhaustively compare directed translations on this check window.
for(const i of masks){
 const from=fields(i),packet=R.encode(cases,'A',from);
 a.deepEqual(Object.keys(packet).sort(),['agent','facts','terms']);
 a.equal(packet.facts.length,unique(cases,from).length);
 for(const j of masks){
  const to=fields(j),x=R.translate(clone(packet),'B',to);
  const status=(j&i)!==j?'abstain':i===j?'exact':'projection';
  a.equal(x.status,status);
  a.deepEqual(x.common,(i&j)?R.encode(cases,'shared',fields(i&j)):null);
  if(status==='abstain')a.equal(x.packet,null);
  else{
   a.deepEqual(x.packet,R.encode(cases,'B',to));
   const inverse=R.translate(x.packet,'A',from);
   if(status==='exact')a.deepEqual(inverse.packet,packet);
   else a.equal(inverse.packet,null)
  }
  pairs++
 }
}
const packet=R.encode(cases,'A',columns);
a.equal(R.answer(R.encode(cases,'A',['source']),'link'),null);
const timeline=R.answer(packet,'timeline');a(timeline.every((v,i)=>!i||timeline[i-1][2]<=v[2]));
for(const mutate of [
 d=>d.agents[0].fields.push('id'),d=>d.agents[1].checks[0].actual.pop(),
 d=>d.translations[0].status='exact',d=>d.agreement.checks[1].sent.facts.pop(),
 d=>d.study.candidates=30,d=>d.rows[0].level=.7,d=>d.status='abstain',d=>d.rows=[]
]){
 const bad=clone(mixed);mutate(bad);a(!R.verify(bad))
}
for(const patch of [{level:NaN},{level:-.01},{level:'1'},{level:1.1},{time:1.1},{time:-1},{time:Infinity},{id:''},{phase:'learn'},{source:'<tag>'},{target:null},{extra:0}]){
 reject(()=>R.run([{...mixed.rows[0],...patch},...mixed.rows.slice(1)],mixed.goals))
}
for(const rows of [[],mixed.rows.slice(1,4),[...mixed.rows,mixed.rows[0]],Array(513).fill(mixed.rows[0])])reject(()=>R.run(rows,mixed.goals));
for(const goals of [['activity'],['link','unknown'],['toString','count'],['__proto__','count'],Array(2)])reject(()=>R.run(mixed.rows,goals));
reject(()=>R.example('unknown'));reject(()=>R.encode(mixed.rows,'A',columns));reject(()=>R.encode(cases,'C',columns));
for(const ks of [[],['id','id'],['phase'],['bogus']])reject(()=>R.encode(cases,'A',ks));
for(const mutate of [
 d=>d.sideChannel=1,d=>d.agent='constructor',d=>d.facts.reverse(),d=>d.facts.push(d.facts[0]),
 d=>d.facts[0][4]=d.facts[1][4],d=>d.terms[0]='origin',d=>d.terms.reverse(),d=>d.facts[0].pop()
]){
 const bad=clone(packet);mutate(bad);reject(()=>R.translate(bad,'B',columns))
}
console.log('Receipt categories and negotiation. '+trials+' candidate audits, '+checks+' held-out answers, '+pairs+' directed schema pairs, '+refusals+' malformed input refusals, controls, failure witnesses and replay passed.');
