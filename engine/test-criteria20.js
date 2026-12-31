// Independent finite oracle. A lookup key must hit the coordinates where
// every opposite-label pair differs. For a sufficient positive conjunction,
// at least one success must have all its features and every failure must
// lack some feature. Test each solution for minimality by deleting a member.
'use strict';
const a=require('node:assert/strict'),{Criteria20:C}=require(process.argv[2]||'./pari.js');
let tests=0,subsets=0,lookups=0,collisions=0,assertions=0,refusals=0,uncertain=0;
const deny=f=>{a.throws(f);refusals++};
const clone=x=>JSON.parse(JSON.stringify(x));
const vec=(n,w)=>n.toString(2).padStart(w,'0');
const ids=a=>a.map(t=>t.id);
const key=xs=>xs.join(',');
const eq=(observed,expected)=>a.deepEqual([...observed].sort(),[...expected].sort());
const columns=(xs,f)=>xs.map(s=>f.indexOf(s));
const all=xs=>xs.reduce((a,x)=>a.concat(a.map(q=>[...q,x])),[[]]);
const proper=(set,fn)=>fn(set)&&set.every(x=>!fn(set.filter(v=>v!==x)));
const oppose=(x,y)=>x.success!==y.success;
function inspect(input){
  const result=C.run(input),f=input.features,study=input.rows.filter(r=>r.phase==='study'),check=input.rows.filter(r=>r.phase==='check');
  const {plan}=result;
  tests++;
  a.equal(result.complete,!!check.length);a.equal(!!result.check,!!check.length);
  function panel(t,rows){
    const n=rows.length,yes=rows.reduce((s,r)=>s+r.success,0),no=n-yes;
    a.equal(t.n,n);a.equal(t.yes,yes);a.equal(t.no,no);
    a.equal(t.controlled,!!(yes&&no));a.equal(t.sources,new Set(rows.map(q=>q.source)).size);
    if(!t.controlled)uncertain++;
    for(const [j,x] of t.features.entries()){
      const a1=rows.filter(r=>r.bits[j]==='1');
      const hit=a1.filter(r=>r.success).length;
      a.equal(x.name,f[j]);a.equal(x.constant,a1.length===0||a1.length===n);
      a.equal(x.necessary,t.controlled?hit===yes:null);
      a.equal(x.sufficient,t.controlled&&a1.length?hit===a1.length:null);
      eq(x.hits,ids(rows.filter(r=>r.success&&r.bits[j]==='1')));
      eq(x.againstNeed,ids(rows.filter(r=>r.success&&r.bits[j]==='0')));
      eq(x.againstSuff,ids(rows.filter(r=>!r.success&&r.bits[j]==='1')));
      assertions+=2
    }
    const words=new Set(rows.filter(x=>rows.some(y=>x.bits===y.bits&&oppose(x,y))).map(x=>x.bits));
    eq(t.collisions.map(x=>x.bits),words);
    for(const hit of t.collisions){
      eq(hit.yes,ids(rows.filter(r=>r.success&&r.bits===hit.bits)));
      eq(hit.no,ids(rows.filter(r=>!r.success&&r.bits===hit.bits)));collisions++
    }
  }
  panel(plan,study);
  const yes=study.filter(r=>r.success),no=study.filter(r=>!r.success);
  const mask=xs=>columns(xs,f).reduce((v,i)=>v+2**(f.length-1-i),0);
  const positive=xs=>{
    const m=mask(xs);
    const occurs=t=>(parseInt(t.bits,2)&m)===m;
    return !!(plan.controlled&&yes.some(occurs)&&!no.some(occurs))
  };
  const lookup=xs=>{
    const m=mask(xs);
    return !!(plan.controlled&&yes.every(r=>no.every(q=>((parseInt(r.bits,2)^parseInt(q.bits,2))&m)!==0)))
  };
  const powers=all(f).slice(1);subsets+=powers.length;
  eq(plan.sets.map(s=>key(s.names)),powers.filter(x=>proper(x,positive)).map(key));
  eq(plan.keys.map(s=>key(s.names)),powers.filter(x=>proper(x,lookup)).map(key));
  for(const set of plan.sets){
    const m=mask(set.names);
    eq(set.hits,ids(study.filter(t=>(parseInt(t.bits,2)&m)===m)))
  }
  for(const s of plan.keys){
    const positions=columns(s.names,f),pattern=r=>[...r.bits].filter((_,i)=>positions.includes(i)).join('');
    eq(s.yes,new Set(yes.map(pattern)));eq(s.no,new Set(no.map(pattern)))
  }
  if(!check.length)return result;
  const probe=result.check;
  panel(probe,check);
  const expected=study.flatMap(x=>check.filter(y=>x.bits===y.bits&&oppose(x,y)).map(y=>[x.bits,x.id,y.id].join('.')));
  eq(probe.cross.flatMap(h=>h.study.flatMap(i=>h.check.map(j=>[h.bits,i,j].join('.')))),expected);
  a.deepEqual(probe.sets.map(s=>s.names),plan.sets.map(s=>s.names));
  a.deepEqual(probe.keys.map(s=>s.names),plan.keys.map(s=>s.names));
  for(const s of probe.sets){
    const m=mask(s.names),reported=check.filter(t=>(parseInt(t.bits,2)&m)===m);
    eq(s.hits,ids(reported.filter(r=>r.success)));eq(s.failures,ids(reported.filter(r=>!r.success)));
    a.equal(s.passed,probe.controlled&&reported.length?reported.every(r=>r.success):null);
    a.equal(s.reason,!probe.controlled?'no comparison class':!reported.length?'no supporting case':s.failures.length?'counterexample':'survived')
  }
  for(const s of probe.keys){
    const m=mask(s.names),right=[],wrong=[],unseen=[];
    for(const q of check){
      const ref=study.find(r=>((parseInt(q.bits,2)^parseInt(r.bits,2))&m)===0);
      (!ref?unseen:oppose(q,ref)?wrong:right).push(q.id);lookups++
    }
    eq(s.right,right);eq(s.wrong,wrong);eq(s.unseen,unseen);
    a.equal(s.passed,!probe.controlled?null:wrong.length?false:unseen.length?null:true);
    a.equal(s.reason,!probe.controlled?'no comparison class':wrong.length?'counterexample':unseen.length?'unseen profile':'survived')
  }
  return result
}
const make=(phase,i,bits,success)=>({id:(phase==='study'?'S':'C')+i,phase,bits,success,source:(phase==='study'?'North':'South')+(i%3)});
function experiment(mask){
  const study=[],check=[];
  for(let i=0;i<8;i++){
    study.push(make('study',i,vec(i,3),(mask>>i)&1));
    check.push(make('check',i,vec(i,3),((mask>>i)^((i===mask%8)?1:0))&1))
  }
  return {features:['Proof','Transfer','Recall'],rows:study.concat(check)}
}
for(let k=0;k<256;k++){
  const input=experiment(k);
  const full=inspect(input),frozen=C.freeze(input),tail=input.rows.slice(8);
  a.deepEqual(frozen.plan,full.plan);a.deepEqual(C.append(frozen,tail),full);
  a(C.verify(full));a(C.verify(frozen));
  const changed=clone(input);changed.rows.slice(8).forEach(r=>{r.success=1-r.success;r.bits='000'});
  a.deepEqual(C.run(changed).plan,full.plan);
  for(let i=0;i<8;i++){
    const small=clone(input);
    small.rows.splice(i,1);
    if(i%3===0)small.rows.push(make('study',10,small.rows[0].bits,1-small.rows[0].success));
    if(i===7)small.rows=small.rows.filter(t=>t.phase==='study'||t.success===1);
    inspect(small)
  }
}
for(const k of Object.keys(C.modes)){
  const d=inspect(C.example(k));a.deepEqual(d,C.demo(k));a(C.verify(d))
}
const c=C.demo('change');a.deepEqual(c.plan.sets[0].names,['Proof','Transfer']);a.deepEqual(c.check.sets[0].failures,['C1']);a.deepEqual(c.check.features[1].againstNeed,['C2']);
const noSeen=inspect({features:['Absent','Certain'],rows:[make('study',1,'01',1),make('study',2,'01',0)]});
a.equal(noSeen.plan.features[0].sufficient,null);a.equal(noSeen.plan.features[1].necessary,true);
const limits=Array.from({length:256},(_,i)=>vec(i,8));
const max={features:'ABCDEFGH'.split(''),rows:['study','check'].flatMap(phase=>limits.map((s,i)=>make(phase,i,s,+(['1','0'].includes(s[0])&&s.split('1').length>4))))};
const wide=inspect(max);a.equal(wide.plan.sets.length,70);a.equal(wide.plan.keys.length,1);
a(C.verify(wide));a.deepEqual(C.append(C.freeze(max),max.rows.slice(256)),wide);
const novel=inspect({features:['A','B'],rows:[
  make('study',1,'00',0),make('study',2,'01',1),make('study',3,'10',1),
  make('check',1,'11',0),make('check',2,'10',1)]});
a.deepEqual(novel.check.keys[0].unseen,['C1']);a.equal(novel.check.keys[0].passed,null);
const unsupported=inspect({features:['A','B'],rows:[
  make('study',1,'00',0),make('study',2,'10',1),
  make('check',1,'00',0),make('check',2,'01',1)]});
a.equal(unsupported.check.sets[0].reason,'no supporting case');
for(const edit of [
 p=>p.rows=[],p=>p.rows=p.rows.slice(5),p=>p.features=['A','B','A'],p=>p.features[0]='1A',p=>p.features.length=9,
 p=>delete p.features[1],p=>delete p.rows[1],p=>p.other='bad',p=>p.rows[0].extra='bad',
 p=>p.rows[0].bits='1110',p=>p.rows[1].id='S1',p=>p.rows[6].source=p.rows[0].source,
 p=>p.rows[0].success=true,p=>p.rows[1].bits='1?1',p=>p.rows[0].bits=111,p=>p.rows[0].source='2',
 p=>p.rows[0].success=2,p=>p.rows[2].phase='fit',p=>p.rows[0].id='a'.repeat(33)
]){
 const input=C.example('change');edit(input);deny(()=>C.run(input))
}
const f=C.freeze(c.input);
deny(()=>C.append(f,[]));deny(()=>C.append(c,c.input.rows.slice(5)));deny(()=>C.append(f,c.input.rows.slice(0,2)));deny(()=>C.append(f,[make('check',1,'10',1)]));
for(const phase of ['study','check'])deny(()=>C.run({...max,rows:Array.from({length:257},(_,i)=>make(phase,i,'11111111',0)).concat(make('study',300,'11111111',1))}));
for(const edit of [t=>t.plan.features[0].name='X',t=>t.complete=false,t=>t.check.cross=[],t=>t.plan.sets[0].hits=[],t=>t.input.rows[0].success=0,t=>t.check.keys[0].passed=true,t=>t.summary='changed']){
 const x=clone(c);edit(x);a(!C.verify(x));refusals++
}
const broken=clone(f);broken.plan.keys=[];deny(()=>C.append(broken,c.input.rows.slice(5)));
deny(()=>C.example('unknown'));deny(()=>C.example(['change']));deny(()=>C.run(null));
console.log('Criteria20 passed. '+tests+' panels, '+subsets+' subsets, '+assertions+' individual conditions, '+lookups+' lookup decisions, '+collisions+' profile collisions, '+uncertain+' missing-class controls, '+refusals+' rejections.');
