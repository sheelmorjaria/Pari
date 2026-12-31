// Offline tests only. Synthetic tables exercise the prediction protocol.
'use strict';
const a=require('node:assert/strict');
const {Syntax10:S,Mine11:M,Predict11:P,Demo11:D}=require(process.argv[2]||'./pari.js');
const exact=(text,id='Guard')=>({name:id,params:[],body:S.expression(text),uses:[]});
const template=(text,args)=>({name:'Shape',params:['X','Y'],body:S.expression(text),uses:args.map(v=>({args:v}))});
const guard=exact('Badge & Trained & !Suspended'),copy=o=>JSON.parse(JSON.stringify(o));
const run=(s,c=[guard])=>P.evaluate(s,c);
const near=(x,y)=>a(Math.abs(x-y)<1e-12,x+' should equal '+y);
function consistent(r){
  a(r.verified);a.equal(r.predictions.length,r.test);
  for(const k of ['baseline','augmented','tree','expanded']){
    const x=r[k],list=r.predictions.map(p=>p[k]);
    a(list.every(q=>q>0&&q<1));
    a.equal(x.leaves.reduce((n,z)=>n+z.train,0),r.train);
    a.equal(x.leaves.reduce((n,z)=>n+z.test,0),r.test);
    const [num,den='1']=x.exact.split('/');
    near(x.brier,Number(num)/Number(den));
    near(x.brier,r.predictions.reduce((n,p)=>n+(p[k]-p.actual)**2,0)/r.test);
    a.equal(x.errors,r.predictions.filter(p=>Number(p[k]>=.5)!==p.actual).length)
  }
  a.deepEqual(r.predictions.map(p=>p.augmented),r.predictions.map(p=>p.expanded));
  a.equal(r.augmented.exact,r.expanded.exact);
  if(r.status==='unavailable')a.equal(r.gain,null);
  else near(r.gain,r.baseline.brier-r.augmented.brier);
  return r
}
const original=consistent(run(P.sample)),shift=consistent(run(P.shift)),tie=consistent(run(P.tie));
a.equal(original.train,24);a.equal(original.test,8);a.equal(original.repeat,8);a(original.warnings.length);
a.equal(original.status,'improved');a.equal(original.baseline.feature,'Badge');a.equal(original.augmented.feature,'Guard');
a.equal(original.gainExact,'234027/2592100');a.equal(original.baseline.errors,1);a.equal(original.augmented.errors,0);
near(original.baseline.brier,(4*(1/14)**2+3*(2/7)**2+(5/7)**2)/8);
near(original.augmented.brier,(7*(1/23)**2+1/25)/8);
a.equal(shift.status,'worse');a.equal(shift.gainExact,'-118449/1296050');
a.equal(shift.augmented.errors,3);a.equal(shift.baseline.errors,4);
a.equal(tie.status,'tie');a.equal(tie.gain,0);a.equal(tie.augmented.feature,'Badge');
const frozen=r=>['baseline','augmented','tree','expanded'].map(k=>[r[k].feature,r[k].trainExact,r[k].leaves.map(({test,...rest})=>rest)]);
a.deepEqual(frozen(original),frozen(shift));
const flipped=P.sample.split('\n').map(l=>l.startsWith('test,')?l.slice(0,-1)+(l.endsWith('1')?'0':'1'):l).join('\n');
a.deepEqual(frozen(original),frozen(run(flipped)));
a.deepEqual(frozen(original),frozen(run(P.sample+'\ntest,1,1,0,0')));
a.deepEqual(frozen(original),frozen(run(P.sample.replaceAll(/test,.*$/gm,'test,0,0,0,1'))));
a.deepEqual(run('\uFEFF'+P.sample.replaceAll('\n','\r\n')+'\n'),original);
a(P.replay(P.sample,[guard],JSON.stringify(original)));
for(const change of [x=>x.status='worse',x=>x.augmented.feature='Fake',x=>x.predictions[0].baseline=1,x=>x.tree.errors+=1,x=>x.verified=false,x=>x.candidates.length=0]){
  const x=copy(original);change(x);a(!P.replay(P.sample,[guard],x))
}
a(!P.replay(P.shift,[guard],original));
a(!P.replay(P.sample,[guard],'{'));
console.log('Training-only feature selection, calibration, exact scores, data shift, ties and forecast replay checks passed.');
// Independent oracle. Enumerate every prediction of every primitive two-level
// tree on two inputs, every possible Boolean target, and a shifted test set.
const X=[[0,0],[0,1],[1,0],[1,1]];
const A=x=>x[0],B=x=>x[1],both=x=>x[0]&&x[1],always=()=>0;
const mse=(p,y)=>p.reduce((s,t,i)=>s+(t-y[i])**2,0)/y.length;
function score(y,leaf){
 const inputs=Array.from({length:3},()=>X).flat(),ys=[...y,...y,...y];
 const p=X.map(x=>{
   const ids=inputs.map((z,i)=>leaf(x)===leaf(z)?i:-1).filter(i=>i>=0);
   return (ids.reduce((s,i)=>s+ys[i],0)+1)/(ids.length+2)
 });
 return mse(p,y)
}
for(let mask=0;mask<16;mask++){
  const y=X.map((_,i)=>(mask>>i)&1),data=['split,A,B,outcome'];
  for(const group of ['train','train','train','test'])for(const [i,x] of X.entries())data.push([group,...x,group==='train'?y[i]:1-y[i]].join(','));
  const q=consistent(run(data.join('\n'),[exact('A & B')]));
  const raw=[always,A,B],best=fs=>Math.min(...fs.map(f=>score(y,f)));
  near(q.baseline.trainBrier,best(raw));near(q.augmented.trainBrier,best([...raw,both]));
  const trees=raw.slice();
  for(const root of [A,B])for(const left of raw)for(const right of raw)trees.push(x=>root(x)*2+(root(x)?right:left)(x));
  near(q.tree.trainBrier,best(trees));
  const reference=template('X & Y',[['A','B'],['A','B'],['Missing','B']]);
  const m=consistent(run(data.join('\n'),[reference]));
  a.equal(m.candidates[0].bindings,1);a(m.candidates[0].reason);a.equal(m.augmented.exact,q.augmented.exact);
  const law=template('X -> (Y | !X)',[['A','B'],['B','A']]);
  const j=consistent(run(data.join('\n'),[law]));
  a.equal(j.candidates[0].bindings,2)
}
console.log('All 16 two-input training targets agree with an exhaustive reference learner. Template bindings and expansion agree.');
const cases=M.discover(S.parse(D.access));
for(const [id,status] of [['sample','improved'],['shift','worse'],['tie','tie']])a.equal(consistent(run(P[id],cases)).status,status);
for(const [id,n] of [['routes',128],['transfer',32],['short',4]]){
 const defs=M.discover(S.parse(D[id])),q=consistent(run(P[id],defs));
 a.equal(q.test,n);a.equal(q.status,'improved');a.equal(q.repeat,id==='short'?4:0);
 if(id!=='short')a(q.augmented.feature.endsWith(id==='routes'?'(North)':'(Reef)'));
 else a(defs[0].gain<=0);
 a(q.augmented.brier<q.tree.brier)
}
for(const empty of [[],[exact('Other & Trained')],[template('X | Y',[])]]){
  const r=consistent(run(P.sample,empty));a.equal(r.status,'unavailable');a.equal(r.gain,null);a(r.warnings.length);a.equal(r.baseline.exact,r.augmented.exact)
}
const header='split,A,B,outcome\ntrain,1,1,1\ntest,0,0,0';
const small=consistent(run(header,[exact('A & B')]));
a.equal(small.augmented.feature,'Prior only');near(small.predictions[0].baseline,2/3);
a.throws(()=>run(header,[exact('A & B'),exact('B & A')]));
a.throws(()=>run(header,[template('X | Y',[['A']])]));
a.throws(()=>run(header,[{...guard,body:['X']}]));
a.throws(()=>run(header,[{...guard,params:['Unused']}]));
a.throws(()=>run(header,Array.from({length:65},(_,i)=>exact('A & B','F'+i))));
const many=Array.from({length:17},(_,i)=>'X'+i),long=[['split',...many,'outcome'].join(','),...['train','test'].map(g=>[g,...many.map(()=>0),0].join(','))].join('\n');
const capped=run(long,[template('X & Y',many.map(k=>[k,'X0']))]).candidates[0];
a.equal(capped.bindings,16);a.match(capped.reason,/16/);
const special=header.replaceAll('A','constructor').replaceAll('B','toString');
consistent(run(special,[exact('constructor & !toString')]));
const upper=['split,A,outcome',...Array(2047).fill('train,1,1'),'test,1,0'].join('\n');
a.equal(run(upper,[]).train,2047);
const bad=['',null,upper+'\ntest,1,1',header.replaceAll('test','train'),header.replaceAll('train','test'),header.replace('split','Train'),header.replace('outcome','target'),header.replace('A,B','A,A'),header.replace('A','split'),header.replace('A','outcome'),header.replace('A','_Z'),header.replace('A','A'.repeat(29)),header.replace('A','"A"'),header.replace('train','valid'),header+'\n\n',header.replace('1,1,1','true,1,1'),header.replace('0,0,0','0,,0'),header.replace('0,0,0','0,0,2'),header.replace('0,0,0','0,0,1,0'),header.replace('0,0,0','0,1'),header.replace('1,1,1','1,1,.5'),'q'.repeat(160001)];
for(const csv of bad)a.throws(()=>run(csv));
console.log('Integrated reference, shifted, tie, transfer, unavailable and low-support cases passed. Rejected '+bad.length+' invalid tables.');
