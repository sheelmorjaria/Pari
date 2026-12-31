// Cross-check with an independent two-wire interpreter. Enumerate the 18
// profiles and both comparison tasks directly, without calling Logic18.
'use strict';
const a=require('node:assert/strict');
const {Arena18:A,Cases18:C}=require(process.argv[2]||'./pari.js');
const fields=['P','Q','R'],tasks=['record','fact'],stages=['study','choose','check','repeat'];
const profiles=[];
for(const missing of ['gap','split','false'])for(const conflict of ['stop','both','split'])for(const output of ['record','decide'])
 profiles.push({id:'L'+String(profiles.length+1).padStart(2,'0'),rule:{missing,conflict,output}});
const idx=id=>profiles.findIndex(x=>x.id===id),rule=id=>profiles[idx(id)].rule;
const cost=(x,p)=>x.defer+p*x.wrong;
const dual=x=>({T:'F',F:'T',N:'N',B:'B','?':'?'}[x]);
const name=x=>x[0]?(x[1]?'B':'T'):(x[1]?'F':'N');
const neg=x=>[x[1],x[0]];
const wires=x=>[x==='B'||x==='T',x==='B'||x==='F'];
const scoreSign=(x,task)=>task==='fact'&&'NB'.includes(x)?'?':x;
const atoms=s=>fields.filter(k=>s.includes(k));
// Split on the least binding top-level connective.
const formulas=new Map();
function compile(s){
 if(formulas.has(s))return formulas.get(s);
 let code;
 for(const op of ['|','&']){
   let level=0;
   for(let i=0;i<s.length;i++){
     if(s[i]==='(')level++;
     if(s[i]===')')level--;
     if(s[i]===op&&!level){
       const l=compile(s.slice(0,i)),r=compile(s.slice(i+1));
       code=v=>{
         const [a,b]=l(v),[c,d]=r(v);
         return op==='|'?[a||c,b&&d]:[a&&c,b||d]
       };
       break
     }
   }
   if(code)break
 }
 if(!code){
   if(s[0]==='('){a.equal(s.at(-1),')');code=compile(s.slice(1,-1))}
   else if(s[0]==='!'){const f=compile(s.slice(1));code=v=>neg(f(v))}
   else {a(fields.includes(s));code=v=>wires(v[s])}
 }
 formulas.set(s,code);return code
}
function predict(policy,s,x){
 let worlds=[{}];
 for(const k of atoms(s)){
   const marker=x[k];
   if(marker==='B'&&policy.conflict==='stop')return '?';
   const split=marker==='B'&&policy.conflict==='split'||marker==='N'&&policy.missing==='split';
   const vals=split?['T','F']:[marker==='N'&&policy.missing==='false'?'F':marker];
   worlds=worlds.flatMap(w=>vals.map(v=>({...w,[k]:v})))
 }
 const results=worlds.map(compile(s));
 const signal=name([results.every(y=>y[0]),results.every(y=>y[1])]);
 return policy.output==='decide'&&'NB'.includes(signal)?'?':signal
}
let checks=0,forms=0,pairs=0,prices=0,refusals=0,choiceRows=0,proposals=0;
function datum(line){
 const [id,phase,source,expr,P,Q,R,world,record]=line.split(',');
 const formula=expr.replaceAll(' ',''),x={P,Q,R};
 const physical=Object.fromEntries(fields.map((k,i)=>[k,world[i]==='1'?'T':'F']));
 const fact=phase==='query'?'?':name(compile(formula)(physical));
 const z=Object.fromEntries(fields.map(k=>[k,dual(x[k])])),swap=formula.replace(/[&|]/g,o=>o==='&'?'|':'&');
 const predictions=profiles.map(p=>predict(p.rule,formula,x)).join('');
 const swapped=profiles.map(p=>predict(p.rule,swap,z)).join('');
 forms+=36;
 return {id,phase,source,formula,P,Q,R,world,record,fact,predictions,swapped}
}
function scores(batch,i,t){
 const xs=batch.map(r=>scoreSign(r.predictions[i],t));
 const right=xs.filter((q,k)=>q===batch[k][t]).length;
 const defer=xs.filter(q=>q==='?').length;
 return {right,wrong:batch.length-right-defer,defer}
}
const classify=(a,b)=>{
 const signs=new Set(a.map((n,j)=>Math.sign(n-b[j])));signs.delete(0);
 return !signs.size?'equal':signs.size>1?'incomparable':signs.has(-1)?'left':'right'
};
function audit(csv,lens,price,inspectPairs=false){
 const run=A.run(csv,lens,price),plan=run.plan;checks++;
 const all=csv.trim().split(/\r?\n/).slice(1).map(datum);
 const q=all.find(r=>r.phase==='query'),trace=all.filter(r=>r!==q);
 const groups=stages.map(s=>trace.filter(r=>r.phase===s)).filter(b=>b.length);
 const early=trace.filter(r=>r.phase==='study'||r.phase==='choose');
 a.deepEqual(run.trace,trace);a.deepEqual(run.reference,trace.filter(r=>r.fact!==r.record).map(r=>r.id));
 a.equal(run.complete,groups.length===4);
 const make=(batch,i)=>Object.fromEntries(tasks.map(t=>[t,scores(batch,i,t)]));
 const list=profiles.map((p,i)=>({...p,study:make(groups[0],i),choose:make(groups[1],i)}));
 a.deepEqual(plan.candidates,list);choiceRows+=list.length;
 const vec=p=>tasks.flatMap(t=>[p.choose[t].wrong,p.choose[t].defer]);
 const rows=(t,w)=>list.map(({id,choose,study})=>({id,choice:cost(choose[t],w),study:cost(study[t],w)})).sort((p,q)=>p.choice-q.choice||p.study-q.study||idx(p.id)-idx(q.id));
 const best=(t,w)=>{
   const r=rows(t,w);
   return r.filter(p=>p.choice===r[0].choice&&p.study===r[0].study).map(p=>p.id)
 };
 for(const t of tasks){
   a.deepEqual(plan.byLens[t].ranking,rows(t,price));a.deepEqual(plan.byLens[t].best,best(t,price));
   for(let w=2;w<=12;w++){
     a.deepEqual(plan.sensitivity.find(y=>y.price===w)[t],best(t,w));prices++
   }
 }
 const b=best(lens,price),chosen=b[0];
 a.deepEqual(plan.best,b);a.equal(plan.selected,chosen);
 a.deepEqual(plan.other,best(lens==='fact'?'record':'fact',price));
 for(const k of ['missing','conflict','output']){
   const z=plan.necessary[k],options=[...new Set(b.map(v=>rule(v)[k]))];
   const alt=rows(lens,price).find(p=>rule(p.id)[k]!==rule(chosen)[k]);
   a.deepEqual(z.options,options);a.equal(z.fixed,options.length===1);
   a.equal(z.alternative,alt.id);a.equal(z.penalty,alt.choice-rows(lens,price)[0].choice)
 }
 const frontier=list.filter(p=>list.every(r=>classify(vec(p),vec(r))!=='right')).map(r=>r.id);
 a.deepEqual(plan.pareto,frontier);a.equal(plan.tradeoffs.length,153);
 for(const [i,left] of list.entries()){
   const z=early.filter(r=>dual(r.predictions[i])!==r.swapped[i]);
   a.deepEqual(plan.duality[i],{id:left.id,differences:z.length,first:z[0]?.id||null});
   for(let j=i+1;j<list.length;j++){
     const right=list[j],u=vec(left),v=vec(right),relation=classify(u,v);
     const m=plan.tradeoffs.find(s=>s.left===left.id&&s.right===right.id);
     a.equal(m.relation,relation);
     if(inspectPairs){
       const f=A.compare(run,left.id,right.id),r=A.compare(run,right.id,left.id);
       a.deepEqual(f.u,u);a.deepEqual(f.v,v);a.equal(f.relation,relation);
       a.equal(r.relation,classify(v,u));a.deepEqual(f.disagreements,r.disagreements);
       a.deepEqual(f.disagreements,trace.filter(z=>z.predictions[i]!==z.predictions[j]).map(z=>z.id));pairs++
     }
   }
 }
 const responses=b.map(id=>scoreSign(q.predictions[idx(id)],lens));
 a.deepEqual(run.peers.map(t=>t.id),b);a.deepEqual(run.peers.map(t=>t.answer),responses);
 const agreed=new Set(responses).size===1;a.equal(run.agree,agreed);
 let good=groups.length===4;
 for(const [k,batch] of groups.entries()){
   const checks=b.map(id=>{
     const result=scores(batch,idx(id),lens),loss=cost(result,price);
     const pass=(batch.length-result.defer)>=Math.ceil(batch.length/3)&&loss<batch.length;
     return {id,...result,loss,pass}
   });
   const passed=k<2?null:checks.every(t=>t.pass);
   if(passed===false)good=false;
   a.deepEqual(run.panels[k],{phase:stages[k],n:batch.length,checks,passed})
 }
 a.equal(run.aggregatePassed,good);
 const needClosed=b.some(id=>rule(id).missing==='false');
 const bad=trace.flatMap(row=>atoms(row.formula).filter(k=>{
   const raw=row[k],bit=row.world[fields.indexOf(k)];
   if(raw==='T')return bit==='0';if(raw==='F'||raw==='N'&&needClosed)return bit==='1';return false
 }));
 const assumptions=lens==='record'||!bad.length;
 a.equal(run.assumptions.passed,assumptions);a.equal(run.passed,good&&assumptions);
 a.equal(run.assumptions.closed,needClosed);a.equal(run.assumptions.active,lens==='fact');
 const mismatches=[];
 for(const phase of stages){
   const loc=trace.filter(r=>r.phase===phase).flatMap(r=>atoms(r.formula).map(k=>[r.id,k,r[k],r.world[fields.indexOf(k)]]));
   const singles=loc.filter(t=>'TF'.includes(t[2])),miss=loc.filter(t=>t[2]==='N');
   const wrong=singles.filter(([id,k,s,bit])=>s!==(bit==='1'?'T':'F')),positives=miss.filter(t=>t[3]==='1');
   if(lens==='fact')for(const row of wrong.concat(needClosed?positives:[]))mismatches.push(row.join('/'));
   a.deepEqual(run.assumptions.counts[phase],{single:singles.length,wrong:wrong.length,missing:miss.length,positive:positives.length})
 }
 a.deepEqual(run.assumptions.violations.map(m=>[m.id,m.atom,m.report,m.bit].join('/')).sort(),mismatches.sort());
 a.equal(run.answer,good&&assumptions&&agreed?responses[0]:'?');
 a.equal(run.reasons.length===0,run.answer!=='?');
 const probe=plan.probe.best;
 if(probe){
   proposals++;
   const f=probe.formula;
   a(!early.some(r=>r.formula===f&&atoms(f).every(k=>r[k]===probe[k])));
   const bins={};
   for(const id of b){const ans=scoreSign(predict(rule(id),f,probe),lens);(bins[ans]??=[]).push(id)}
   a.deepEqual(probe.groups,bins);
   let separated=0;
   for(const [i,id] of b.entries())for(const other of b.slice(i+1))separated+=!Object.values(bins).some(ids=>ids.includes(id)&&ids.includes(other));
   a.equal(probe.separated,separated);a(separated>0)
 }
 return run
}
function replaceRows(csv,fn){
 const [h,...rows]=csv.trim().split('\n');return [h,...rows.map((r,i)=>fn(r.split(','),i)).filter(Boolean).map(t=>t.join(','))].join('\n')
}
const earlyOnly=csv=>replaceRows(csv,z=>['check','repeat'].includes(z[1])?null:z);
function adversary(csv){
 return replaceRows(csv,z=>{
   if(['check','repeat','query'].includes(z[1])){
     z[3]='!P';z[4]='F';z[5]='B';z[6]='N';
     if(z[1]!=='query'){z[7]='111';z[8]='N'}
   }
   return z
 })
}
for(const mode of Object.keys(C.modes)){
 const csv=C.csv(mode);
 for(const lens of tasks){
   const d=audit(csv,lens,4,true),f=A.run(earlyOnly(csv),lens,4);
   a.deepEqual(d.plan,f.plan);a(!f.complete&&!f.passed&&f.answer==='?');
   a.deepEqual(d.plan,A.run(adversary(csv),lens,4).plan);
   for(const w of [2,12])audit(csv,lens,w)
 }
}
// Target a single decision boundary at a time.
function synthetic(make,n=9,query='P,T,F,B'){
 const xs=[C.header];let id=0;
 for(const phase of stages)for(let i=0;i<n;i++)xs.push('U'+(++id)+','+phase+',S'+phase+','+make(phase,i,phase==='check'||phase==='repeat'));
 xs.push('Open,query,New,'+query+',???,?');return xs.join('\n')
}
const truth='P,T,F,B,100,T';
const tied=synthetic(()=>truth);
const q=A.run(tied,'record');a.equal(q.plan.best.length,18);a.equal(q.answer,'T');
const unsettled=synthetic(()=>truth,9,'P,N,T,B');
for(const t of tasks){
 const x=audit(unsettled,t,4);a(x.passed&&!x.agree&&x.answer==='?');
 a.deepEqual(x.plan,A.run(tied,t).plan)
}
const costEdge=synthetic((p,i,late)=>late&&i<2?'P,T,F,B,100,F':truth,8);
a.equal(audit(costEdge,'record',4).passed,false);
a.equal(audit(costEdge,'record',3).passed,true);
const checkQuorum=n=>synthetic((p,i,late)=>i<(late?n:3)?truth:'P,N,F,B,100,N');
a.equal(audit(checkQuorum(3),'fact',4).passed,true);
a.equal(audit(checkQuorum(2),'fact',4).passed,false);
const oneBad=synthetic((p,i,late)=>late?'P,N,F,B,100,N':truth);
const oneResult=audit(oneBad,'record',4);a(!oneResult.passed&&oneResult.agree);
a(oneResult.panels[2].checks.some(t=>t.pass)&&oneResult.panels[2].checks.some(t=>!t.pass));
// An aggregate tautology can hold despite an unreliable singleton.
const hiddenError=synthetic((p,i)=>p==='check'&&i===0?'P|!P,T,F,B,000,T':truth);
const alarm=audit(hiddenError,'fact',4);
a(alarm.aggregatePassed&&!alarm.assumptions.passed&&!alarm.passed);a.equal(alarm.assumptions.violations.length,1);
a.equal(audit(hiddenError,'record',4).passed,true);
const unused=synthetic(()=>truth.replace('100','111'));a.equal(audit(unused,'fact',4).passed,true);
// The closed-register hypothesis fails even though all later predictions
// for P|!P on these records are right.
const closed=synthetic((p,i,late)=>late?'P|!P,N,F,B,100,N':'P,N,F,B,000,N');
const veto=audit(closed,'fact',4);a(veto.aggregatePassed&&veto.assumptions.closed&&!veto.passed);
a.equal(veto.assumptions.violations.length,18);
const changedPrice=synthetic((p,i)=>i<6?'P,N,F,B,'+(i===0?'100,T':'000,F'):truth);
const cheap=audit(changedPrice,'fact',2),dear=audit(changedPrice,'fact',12);
a(cheap.assumptions.closed&&!dear.assumptions.closed);
a.notDeepEqual(cheap.plan.best,dear.plan.best);
// Malformed, crossed and incomplete evidence must be rejected.
const fail=f=>{a.throws(f);refusals++};
for(const s of [null,0,{},[],C.header,tied.replace('formula','unknown'),tied+'\n'+tied.split('\n')[1],
 'a'.repeat(350001),tied.replace(/Open,.+/,''),tied.replace('Schoose','Sstudy'),
 tied.replace('Open,query,New','Open,query,Schoose'),tied.replace('U1,study','U2,study'),
 tied.replace('U1,study','_bad,study'),tied.replace('U1,study','1,study'),
 tied.replace('U1,study','Z'.repeat(33)+',study'),tied.replace('U1,study','U1,done'),
 tied.replace('U1,study','U1,query'),tied.replace('???,?','001,T'),
 tied.replace('???,?','???,N'),tied.replace(',100,T',',11,T'),tied.replace(',100,T',',100,?'),
 tied.replace(',100,T',',100,N,T'),tied.replace('P,T,F,B','P,Y,F,B'),tied.replace('P,T,F,B','P,T,F,?'),
 tied.replace('P,T,F,B','!!!,T,F,B'),tied.replace('P,T,F,B','P&,T,F,B'),
 tied.replace('P,T,F,B','P'.repeat(97)+',T,F,B'),tied.replace('P,T,F,B','<script>,T,F,B'),
 synthetic(()=>truth,7),synthetic(()=>truth,257),replaceRows(tied,z=>z[1]==='check'?null:z)])fail(()=>A.run(s));
for(const w of [0,1,13,3.5,NaN,'4',null])fail(()=>A.run(tied,'record',w));
for(const t of ['E','facts',{},'__proto__'])fail(()=>A.run(tied,t,4));
for(const bad of ['L00','L19',1,null])fail(()=>A.compare(q,'L01',bad));
const okNames=tied.replace('Schoose','constructor').replace('Sstudy','toString');a(A.run(okNames).passed);
console.log('Arena18 passed. '+checks+' inquiries, '+forms+' independent formula and dual evaluations, '+choiceRows+' candidate scores, '+prices+' price rankings, '+pairs+' mirrored comparisons, '+proposals+' fresh separating probes and '+refusals+' refusals.');
