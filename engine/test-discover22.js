// Independently enumerate whole-number threshold predicates, then check all
// inclusion-minimal hitting sets and the status of each cumulative prefix.
'use strict';
const a=require('node:assert/strict'),{Discover22:D}=require(process.argv[2]||'./pari.js');
const list=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const copy=x=>JSON.parse(JSON.stringify(x)),ids=xs=>xs.map(x=>x.id);
const count={books:0,thresholds:0,subsets:0,rules:0,reasons:0,prefixes:0,losses:0,refusals:0};
const trainingStates=new Set(),checkStates=new Set(),allWidths=new Set();
const decide=(c,r)=>c.terms.map(t=>t.op==='<='?t.cut-r.levels[t.index]:r.levels[t.index]-t.cut).every(v=>v>=0);
function reference(x){
 const {features,floor}=x,early=x.records.filter(w=>w.phase==='learn'),good=early.filter(r=>r.later>=floor),bad=early.filter(r=>r.later<floor);
 const res={good:ids(good),bad:ids(bad),bounds:[],obstruction:[],candidates:[],examined:0};
 if(good.length===0||bad.length===0)return {...res,status:'one-sided'};
 // For each direction, scan all possible thresholds from tightest to
 // loosest. A bound must both retain every success and exclude a failure.
 const cuts=[];
 features.forEach((name,index)=>{
   for(const op of ['>=','<=']){
     const qualifies=(r,c)=>op==='>='?r.levels[index]>=c:r.levels[index]<=c;
     const candidates=list(101,i=>op==='>='?100-i:i).filter(c=>good.every(w=>qualifies(w,c))&&bad.some(w=>!qualifies(w,c)));
     count.thresholds+=101;
     if(!candidates.length)continue;
     const cut=candidates[0],excludes=new Set(ids(bad.filter(r=>!qualifies(r,cut))));
     cuts.push({index,name,op,cut,excludes});
     res.bounds.push({index,name,op,cut})
   }
 });
 res.obstruction=ids(bad.filter(r=>cuts.every(t=>!t.excludes.has(r.id))));
 if(res.obstruction.length)return {...res,status:'inseparable'};
 const subsets=[[]];for(const i of cuts.keys())subsets.push(...subsets.map(ss=>ss.concat(i)));
 const defeats=(ss,r)=>ss.some(i=>cuts[i].excludes.has(r.id));
 const covers=ss=>bad.every(r=>defeats(ss,r));
 const code=ss=>ss.reduce((n,t)=>n+2**t,0);
 let valid=[];
 for(const ss of subsets.slice(1)){
   count.subsets++;
   if(!covers(ss)){res.examined++;continue}
   // Every proper subset is weaker. Dropping each bound separately is
   // sufficient to detect a strict separating subset.
   const redundant=ss.some(i=>covers(ss.filter(j=>i!==j)));
   if(!redundant){valid.push(ss);res.examined++}
 }
 valid.sort((u,v)=>u.length-v.length||code(u)-code(v));
 res.candidates=valid.map((ss,i)=>{
   const terms=ss.map(j=>res.bounds[j]);
   const rule=terms.map(t=>[t.name,t.op,t.cut].join(' ')).join(' and ');
   const why=ss.map(z=>{
     const t=cuts[z];
     const boundary=ids(good.filter(r=>t.cut===r.levels[t.index]));
     const needed=ids(bad.filter(w=>ss.filter(j=>cuts[j].excludes.has(w.id)).length===1&&t.excludes.has(w.id)));
     a(boundary.length&&needed.length);count.reasons++;
     return {boundary,needed}
   });
   return {id:'P'+(i+1),terms,rule,why}
 });
 return {...res,status:'proposed'}
}
function verifyCheck(c,rows,floor){
 const correct=[],falseAdmit=[],falseReject=[];
 let successes=0;
 for(const r of rows){
   const pass=r.later>=floor,pred=decide(c,r);
   if(pass)successes++;
   if(pass===pred)correct.push(r.id);
   else if(pass)falseReject.push(r.id);
   else falseAdmit.push(r.id)
 }
 let status='supported';
 if(rows.length===0)status='untested';
 else if(correct.length<rows.length)status='refuted';
 else if(successes===0||successes===rows.length)status='one-sided';
 checkStates.add(status);
 return {n:rows.length,good:successes,bad:rows.length-successes,right:correct,misses:falseAdmit,alarms:falseReject,status}
}
function inspect(x,all=false){
 const before=copy(x),z=D.run(x);count.books++;
 const base=reference(x);trainingStates.add(base.status);
 a.deepEqual(D.parse(x),x);a.deepEqual(z.input,x);a.deepEqual(z.basis,base);a.deepEqual(D.learn(x),base);
 const learn=x.records.filter(r=>r.phase==='learn'),L=x.records.filter(r=>r.phase==='check');
 const frozen={...x,records:learn};
 a.deepEqual(D.learn(frozen),base);
 const lateIds=new Set(ids(L));
 a(base.candidates.every(c=>c.why.every(w=>w.needed.concat(w.boundary).every(id=>!lateIds.has(id)))));
 a.equal(z.candidates.length,base.candidates.length);
 for(const [i,c] of base.candidates.entries()){
   count.rules++;allWidths.add(c.terms.length);
   for(const w of x.records){
     a.equal(D.holds(c,w.levels),decide(c,w));
     if(w.phase==='learn')a.equal(decide(c,w),w.later>=x.floor);
   }
   const check=verifyCheck(c,L,x.floor);
   a.deepEqual(z.candidates[i],{...c,check});
   a.deepEqual(D.test(c,L,x.floor),check)
 }
 let previously=[],blocked=new Set();const timeline=[];
 for(let i=0;i<L.length;i++){
   count.prefixes++;
   const prefix=L.slice(0,i+1);
   const stats=base.candidates.map(c=>({id:c.id,s:verifyCheck(c,prefix,x.floor).status}));
   const supported=stats.filter(z=>z.s==='supported').map(z=>z.id),refuted=stats.filter(z=>z.s==='refuted').map(z=>z.id);
   const lost=previously.filter(id=>refuted.includes(id));count.losses+=lost.length;
   for(const k of blocked)a(refuted.includes(k)&&!supported.includes(k));
   blocked=new Set(refuted);
   timeline.push({id:L[i].id,supported,lost,refuted});previously=supported;
   if(all){
     const short=D.run({...x,records:learn.concat(prefix)});
     a.deepEqual(short.basis,base);a.deepEqual(short.timeline,timeline)
   }
 }
 a.deepEqual(z.timeline,timeline);a.deepEqual(x,before);a.equal(D.verify(z),true);
 a.equal(D.verify(JSON.parse(JSON.stringify(z))),true);return z
}
const ledger=(f,train,test=[],floor=1)=>({features:list(f,i=>'Signal'+i),target:'Score',floor,records:train.concat(test).map((r,i)=>({
 id:'Row'+i,phase:i<train.length?'learn':'check',levels:r.slice(0,-1),later:r.at(-1)
}))});
// Every binary labelling of a three by three grid, including isolated
// negatives in the interior where rectangular separation is impossible.
for(let m=0;m<512;m++){
 const rs=list(9,i=>[Math.floor(i/3),i%3,(m>>i)&1]);
 inspect(ledger(2,rs,[[1,1,rs[4][2]],[0,0,rs[0][2]],[2,1,1-rs[7][2]],[2,0,rs[6][2]]]),m%7===0)
}
// Every ordered sequence of up to four check records. An apparent rule
// may progress from untested to one-sided, to supported, to refuted.
// No clean record after a counterexample can restore a cumulative rule.
for(let n=0;n<=4;n++)for(let i=0;i<4**n;i++){
 const later=list(n,j=>[(i>>(2*j))&1,(i>>(2*j+1))&1]);
 inspect(ledger(1,[[0,0],[1,1]],later),true)
}
let seed=73;
const rnd=n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed%n};
for(let i=0;i<125;i++){
 const f=1+i%5,n=1+rnd(20),h=rnd(12),floor=rnd(101);
 const row=()=>[...list(f,()=>rnd(101)),rnd(101)];
 inspect(ledger(f,list(n,row),list(h,row),floor))
}
// A ten-term rule with one indispensable failure for each bound and
// a later refutation. Reorder and flip every late outcome independently.
const center=[50,50,50,50,50],failures=list(10,i=>[...center.map((x,j)=>j===Math.floor(i/2)?i%2?100:0:x),0]);
const widest=ledger(5,[[...center,100],...failures],[[...center,100],failures[0],[...center,99],...list(34,i=>failures[i%10])],100);
const w=inspect(widest,true);a.equal(w.basis.bounds.length,10);a.equal(w.basis.examined,1023);a.equal(w.candidates[0].terms.length,10);
a.deepEqual(w.timeline[2].lost,['P1']);a.equal(w.candidates[0].check.misses[0],'Row13');
const flipped=copy(widest);for(const r of flipped.records.filter(r=>r.phase==='check'))r.later=100-r.later;
a.deepEqual(D.learn(flipped),w.basis);a.notDeepEqual(D.run(flipped).timeline,w.timeline);
const reversed=copy(widest);reversed.records.splice(11,37,...reversed.records.slice(11).reverse());a.deepEqual(D.learn(reversed),w.basis);
const fitOnly=copy(widest);fitOnly.records.length=11;a.deepEqual(D.learn(fitOnly),w.basis);a.equal(D.run(fitOnly).candidates[0].check.status,'untested');
for(let i=1;i<=5;i++)inspect(ledger(i,[[...center.slice(0,i),100],...failures.slice(0,2*i).map(x=>[...x.slice(0,i),0])],[],100));
const names=ledger(2,[[0,1,0],[1,0,1]],[[0,0,1],[1,1,0]]);
names.features=['constructor','toString'];names.target='constructor';names.records[0].id='toString';inspect(names,true);
const same=inspect(ledger(1,[[3,0],[3,1]]));a.equal(same.basis.status,'inseparable');a.deepEqual(same.basis.obstruction,['Row0']);
a.equal(inspect(ledger(1,[[3,0],[4,0]],[],0)).basis.status,'one-sided');
const m=ledger(2,[[2,3,0],[1,4,1],[3,4,0]],[[1,4,1],[2,2,0],[1,4,0]]),v=inspect(m,true);
const deny=x=>{a.throws(()=>D.parse(x));a.throws(()=>D.run(x));a.throws(()=>D.learn(x));count.refusals++};
for(const x of [null,undefined,{},[],Object.create(m),{...m,extra:1},{...m,features:[]},{...m,features:['X','X']},{...m,features:new Array(2)},{...m,records:new Array(3)},{...m,records:[]},{...m,records:[...m.records,m.records[0]]},ledger(1,list(49,i=>[i,1])),ledger(6,[[1,2,3,4,5,6,1]])])deny(x);
const first=q=>({...m,records:[{...m.records[0],...q},...m.records.slice(1)]});
for(const n of [-1,101,1.1,'2',true,false,null,undefined,{},[],Infinity,NaN]){
 deny({...m,floor:n});deny(first({levels:[n,2]}));deny(first({later:n}))
}
for(const name of ['','<i>','Y Z','2x','a\n','a'.repeat(25),23,null,undefined]){
 deny({...m,features:[name,'Temp']});deny({...m,target:name});deny(first({id:name}))
}
for(const p of [{extra:0},{id:'Row1'},{phase:'check'},{phase:'invalid'},{levels:[]},{levels:[2]},{levels:[1,2,3]},{levels:new Array(2)}])deny(first(p));
deny({...m,records:[m.records[0],m.records[3],m.records[2]]});
for(const change of [p=>p.basis.status='other',p=>p.basis.examined++,p=>p.basis.bounds.pop(),p=>p.basis.candidates.pop(),p=>p.candidates[0].terms[0].cut++,p=>p.candidates[0].why[0].needed=[],p=>p.candidates[0].check.right=[],p=>p.candidates[0].rule+=' ',p=>p.timeline.pop(),p=>p.timeline[1].supported=[],p=>p.input.records[0].later=1,p=>p.extra=0]){
 const z=copy(v);change(z);a.equal(D.verify(z),false);count.refusals++
}
a.equal(trainingStates.size,3);a.equal(checkStates.size,4);a(count.losses>0);a(allWidths.has(10));
console.log('Discover22 passed. '+count.books+' ledgers, '+count.thresholds+' integer predicates, '+count.subsets+' bound subsets, '+count.rules+' candidate rules, '+count.reasons+' necessity witnesses, '+count.prefixes+' timeline prefixes, '+count.losses+' losses of support and '+count.refusals+' refusals.');
