// Exhaustive model intersection over independently assignable signed tokens.
// Its least member must equal the production proof closure. Separately retain
// only rows with exactly one sign per atom to test the classical interpretation.
'use strict';
const a=require('node:assert/strict');
const {Proof19:P}=require(process.argv[2]||'./pari.js');
const dup=x=>JSON.parse(JSON.stringify(x));
const powers=xs=>xs.reduce((rows,x)=>rows.concat(rows.map(r=>[...r,x])),[[]]);
const unique=xs=>new Set(xs).size===xs.length;
const sort=xs=>xs.slice().sort(),same=(xs,ys)=>a.deepEqual(sort(xs),sort(ys));
const signed=s=>[s,'!'+s],neg=s=>s.length===2?s[1]:'!'+s;
const subset=(part,all)=>part.every(x=>all.includes(x));
let count=0,assignments=0,gaps=0,independent=0,branches=0,tries=0,bad=0,own=0;
const fail=fn=>{a.throws(fn);bad++};
function checkSteps(input,proof,assumed=[],conclusion=null){
 const seen=[];
 for(const {by,literal,from} of proof){
   a(!seen.includes(literal)&&subset(from,seen));
   if(by==='fact'||by==='case'){
     a(!from.length);a((by==='fact'?input.facts:assumed).includes(literal))
   }else{
     const r=input.rules.find(x=>x.id===by);
     a.equal(r.then,literal);a.deepEqual(r.if,from)
   }
   seen.push(literal)
 }
 if(conclusion)a.equal(seen.at(-1),conclusion);
 return seen
}
const rowsCache=new Map();
function audit(input){
 const original=dup(input),d=P.run(input),{atoms,query,actual,facts,rules}=input;
 count++;a(d.checked);a.deepEqual(original,input);a.deepEqual(d.input,original);
 const signs=atoms.flatMap(signed),key=atoms.join('');
 if(!rowsCache.has(key))rowsCache.set(key,powers(signs));
 const rows=rowsCache.get(key);
 assignments+=rows.length;
 const valid=rows.filter(m=>subset(facts,m)&&rules.every(r=>!subset(r.if,m)||m.includes(r.then)));
 const classical=valid.filter(m=>atoms.every(x=>m.includes(x)!==m.includes('!'+x)));
 const bits=row=>atoms.map(x=>Number(row.includes(x))).join('');
 const entailed=(rs,s)=>rs.length>0&&rs.every(m=>m.includes(s));
 const provable=signs.filter(x=>entailed(valid,x)),forced=signs.filter(x=>entailed(classical,x));
 const alternative=neg(query);
 same(d.closure,provable);same(d.forced,forced);same(d.missed,forced.filter(x=>!provable.includes(x)));
 a.equal(d.derived,provable.includes(query));a.equal(d.refuted,provable.includes(alternative));
 a.equal(d.opposite,alternative);a.equal(d.query,query);
 same(checkSteps(input,d.steps),provable);
 if(d.derived)checkSteps(input,d.proof,[],query);else a.deepEqual(d.proof,[]);
 if(d.refuted)checkSteps(input,d.counterproof,[],alternative);else a.deepEqual(d.counterproof,[]);
 a.deepEqual(d.blocked,rules.filter(r=>!subset(r.if,provable)).map(r=>({id:r.id,then:r.then,missing:r.if.filter(s=>!provable.includes(s))})));
 same(d.models,classical.map(bits));
 const yes=classical.filter(r=>r.includes(query)).map(bits),no=classical.filter(r=>r.includes(alternative)).map(bits);
 a.equal(d.n,classical.length);a.equal(d.yes,yes.length);a.equal(d.no,no.length);
 a.equal(d.witness.yes,yes.length?sort(yes)[0]:null);a.equal(d.witness.no,no.length?sort(no)[0]:null);
 a.equal(d.actualValid,yes.includes(actual)||no.includes(actual));
 a.equal(d.actualTruth,d.actualValid?yes.includes(actual):null);
 a.equal(d.unprovableTruth,d.actualValid?yes.includes(actual)&&!d.derived:null);
 a.equal(d.entailed,classical.length?!no.length:null);
 a.equal(d.independent,classical.length?!!yes.length&&!!no.length:null);
 const goal=d.entailed?query:classical.length&&!yes.length?alternative:null;
 a.equal(d.status,!classical.length?'conflict':!d.actualValid?'invalid':d.derived?'proved':d.refuted?'denied':yes.length&&no.length?'independent':'gap');
 gaps+=Number(d.status==='gap');independent+=Number(d.status==='independent');
 const meta=d.meta;
 a.equal(meta.goal,goal);
 if(!classical.length||!goal||provable.includes(goal)){
   a.equal(meta.status,!classical.length?'conflict':!goal?'open':'base');
   a.equal(meta.depth,goal?0:null);a(!meta.split.length&&!meta.branches.length&&!meta.tried);
   return d
 }
 // A case split works iff every compatible signed-token counterexample
 // to the goal leaves both signs absent for at least one split atom.
 const candidates=atoms.filter(x=>!signed(x).some(y=>y===goal||provable.includes(y)));
 const blockers=valid.filter(m=>!m.includes(goal));
 const plans=powers(candidates).filter(q=>q.length>0).sort((x,y)=>x.length-y.length);
 const good=plans.filter(q=>blockers.every(m=>q.some(x=>!signed(x).some(y=>m.includes(y)))));
 a.equal(meta.status,good.length?'proved':'limited');
 a.equal(meta.depth,good.length?good[0].length:null);
 a.equal(meta.tried,good.length?plans.indexOf(good[0])+1:plans.length);tries+=meta.tried;
 if(!good.length){a(!meta.branches.length&&!meta.split.length);return d}
 const split=meta.split;
 a.equal(split.length,meta.depth);a(subset(split,candidates));a(unique(split));
 const signatures=[];
 for(const b of meta.branches){
   const assigned=b.assume;branches++;
   a.equal(assigned.length,split.length);a(split.every(x=>signed(x).some(s=>assigned.includes(s))));
   const signature=split.map(x=>Number(assigned.includes(x))).join('');signatures.push(signature);
   checkSteps(input,b.proof,assigned,goal);
   a.equal(b.models,classical.filter(m=>subset(assigned,m)).length);
   a(blockers.every(m=>!subset(assigned,m)))
 }
 a(unique(signatures));a.equal(signatures.length,2**split.length);
 return d
}
for(const k of Object.keys(P.modes)){
 const input=P.example(k),d=audit(input);a(P.verify(d));a.deepEqual(P.demo(k),d);
 for(const actual of d.models){
   const v=P.run({...input,actual});
   for(const field of ['closure','models','missed','meta','derived','refuted','witness','blocked'])a.deepEqual(d[field],v[field]);
   own++
 }
}
const test=P.demo();
a.deepEqual(test.models,['01','11']);a(test.unprovableTruth);a.deepEqual(test.missed,['B']);
a.equal(P.demo('deep').meta.depth,2);a.equal(P.demo('limited').meta.status,'limited');
a.equal(P.demo('independent').independent,true);a(P.demo('independent').unprovableTruth);
a.equal(P.demo('cycle').proof.length,0);a.equal(P.demo('conflict').entailed,null);
const atoms=['A','B'],lits=atoms.flatMap(signed);
const options=lits.flatMap(x=>lits.filter(y=>!signed(y.at(-1)).includes(x)).map(y=>({if:[x],then:y})));
for(const pattern of powers(options)){
 const rules=pattern.map((v,i)=>({id:'R'+(i+1),...v}));
 for(const facts of powers(lits)){
   const query=lits[(count+pattern.length)%4],actual=['11','00','01','10'][(count+facts.length)%4];
   audit({atoms,facts,actual,query,rules})
 }
}
// With incomplete branches disallowed, every branch needs an actual proof.
// A theory with contradictory derivations has no model. An unrelated
// conclusion must remain underivable even in that inconsistent theory.
const crash=audit({atoms,facts:['A','!A'],actual:'10',query:'B',rules:[]});
a(!crash.derived&&!crash.refuted&&!crash.missed.length&&crash.entailed===null);
const chain='ABCDEFGH'.split('');
const maximum=audit({atoms:chain,actual:'11111111',facts:['A'],
 rules:Array.from({length:32},(_,i)=>({id:'R'+(i+1),if:chain.slice(0,1+i%8),then:chain[(i+1)%8]})),query:'H'});
a.equal(maximum.proof.length,8);a.equal(maximum.status,'proved');
const full=audit({atoms:chain,actual:'11111111',facts:[],rules:[],query:'!H'});
a.equal(full.n,256);a.equal(full.yes,128);
const base=P.example();
for(const change of [
 {atoms:[]},{atoms:['A','A']},{atoms:['I']},{facts:['A','A']},{facts:['Z']},{query:'!!A'},{query:'C'},{query:'!'},
 {actual:'1'},{actual:11},{actual:'2x'},{rules:[{},{}]},{rules:[],'injected':true},{rules:[base.rules[0],base.rules[0]]},
 {rules:Array.from({length:33},(_,i)=>({id:'R'+(i+1),if:['A'],then:'B'}))}
])fail(()=>P.run({...base,...change}));
for(const delta of [{if:[]},{if:['A','A']},{if:['Q']},{then:'!X'},{id:'R2'},{id:'word'},{id:'fact'},{id:'case'},{id:'<svg>'},{extra:1}]){
 fail(()=>P.run({...base,rules:[{...base.rules[0],...delta}]}))
}
for(const edit of [d=>d.closure.push('B'),d=>d.steps.push({}),d=>d.meta.branches.pop(),d=>d.meta.branches[0].proof.pop(),d=>d.actualTruth=false,d=>d.entailed=false,d=>d.models.pop(),d=>d.checked=false,d=>d.input.actual='00']){
 const v=dup(test);edit(v);a(!P.verify(v));bad++
}
console.log('Proof19 passed. '+count+' inquiries, '+assignments+' token assignments, '+gaps+' valid proof gaps, '+independent+' opposing-model cases, '+tries+' candidate case splits, '+branches+' branch proofs, '+own+' actual-state isolation checks and '+bad+' refusals.');
