'use strict';
const a=require('node:assert/strict'),{Bridge15:B}=require(process.argv[2]||'./pari.js');
const axes=['A','B','C','Area','Earlier'].map((name,i)=>({name,role:['base','context','context','space','time'][i]}));
const model=(axes,values,kind='binary',task='event')=>({task,kind,axes,values});
const copy=x=>JSON.parse(JSON.stringify(x));
const words=axes=>Array.from({length:2**axes.length},(_,i)=>i.toString(2).padStart(axes.length,'0'));
const vector=(axes,key)=>Object.fromEntries(axes.map((ax,i)=>[ax.name,Number(key[i])]));
const code=(axes,v)=>axes.map(ax=>v[ax.name]).join('');
const evalDNF=(formula,v)=>formula==='always'||formula!=='never'&&formula.split(' | ').some(part=>part.split(' & ').every(term=>{
 const negative=term[0]==='!',key=negative?term.slice(1):term;
 a(Object.hasOwn(v,key));return v[key]===Number(!negative)
}));
let memberships=0,projections=0,rejected=0;
function invalid(f){a.throws(f);rejected++}
function verify(report){
 const keys=words(report.axes);
 a.deepEqual(keys,report.rows.map(x=>x.key));
 a.equal(report.total,keys.length);
 a.equal(report.same+report.changed,keys.length);
 a.equal(report.decisionSame+report.decisionChanged,keys.length);
 for(const [which,read] of [['valid',s=>s.same],['lost',s=>!s.same],['decisionValid',s=>s.decisionSame],['decisionLost',s=>!s.decisionSame]]){
   const z=report[which];
   a.equal(z.count,report.rows.filter(read).length);a.equal(z.cubes.reduce((a,v)=>a+v.count,0),z.count);
   for(const Q of z.cubes){
     a(/^[01*]+$/.test(Q.pattern));
     a.equal(Q.pattern.length,report.axes.length);
     a.equal(Q.count,2**Q.pattern.split('*').slice(1).length);
     const re=new RegExp('^'+Q.pattern.replaceAll('*','.')+'$');
     for(const row of report.rows)a.equal(re.test(row.key),evalDNF(Q.formula,row.v))
   }
   for(const row of report.rows){
     a.equal(evalDNF(z.formula,row.v),read(row));
     a.equal(z.cubes.filter(c=>evalDNF(c.formula,row.v)).length,+read(row));memberships++
   }
 }
 a.deepEqual(report.first,report.rows.find(t=>t.from!==t.to)??null);
 a.deepEqual(report.firstDecision,report.rows.find(t=>t.fromDecision!==t.toDecision)??null)
}
// Exhaust all three-axis agreement masks, including the two constant cases.
const abc=axes.slice(0,3),baseline=model(abc,Array(8).fill('0'));
for(let i=0;i<256;i++){
 const bits=i.toString(2).padStart(8,'0').split(''),comparison=B.compare(baseline,model(abc,bits));
 a.equal(comparison.changed,bits.filter(x=>x==='1').length);a.equal(comparison.decisionChanged,comparison.changed);
 a.equal(comparison.exact,!i);a.equal(comparison.decisionExact,!i);verify(comparison)
}
const early=model([axes[0]],['0','1']),expanded=B.project(early,axes,'chance');
a.deepEqual(expanded.added,['B','C','Area','Earlier']);a.equal(expanded.mixed,0);
a(expanded.lossless&&expanded.decisionLossless);a.equal(expanded.report.valid.formula,'always');
a.deepEqual(B.project(expanded.model,early.axes,'binary').model,early);
const turned=B.project(expanded.model,axes.slice().reverse(),'chance');
a(turned.lossless);a.equal(turned.model.values.join(''),'01'.repeat(16));verify(turned.report);
const near=model([axes[0]],['1/4','3/4'],'chance');
const diff=B.compare(early,near);a.equal(diff.valid.formula,'never');a.equal(diff.decisionValid.formula,'always');
a.equal(diff.mae,'1/4');a.equal(diff.mse,'1/16');a(!diff.exact&&diff.decisionExact);
a.equal(B.project(near,early.axes,'binary').roundingMse,'1/16');
// If two source settings are lost in a coarser picture, averaging before
// the decision can yield a different conclusion than a majority of decisions.
const graded=model(axes.slice(0,3),['0','1/2','1/2','1/2','1','0','1','0'],'grade','degree');
const reduced=B.project(graded,early.axes,'binary');
a.equal(reduced.mixed,2);a.equal(reduced.rounded,2);
a.deepEqual(reduced.model.values,['0','1']);a.equal(reduced.cells[0].mean,'3/8');a.equal(reduced.cells[1].mean,'1/2');
a.equal(reduced.report.decisionChanged,5);verify(reduced.report);
const disjoint=B.project(early,[axes[3],axes[4]],'chance');a.equal(disjoint.model.values.join(','),'1/2,1/2,1/2,1/2');
a.equal(disjoint.report.mse,'1/4');a.equal(disjoint.averagingMse,'1/4');a.equal(disjoint.roundingMse,'0');
verify(disjoint.report);
const gcd=(x,y)=>y?gcd(y,x%y):x;
const rat=(n,d)=>{const k=gcd(n,d);return d===k?String(n/k):n/k+'/'+d/k};
// Independent fixed-point reference on sweeps with different task types,
// removed and added axes, different ordering and absent dimensions.
for(let seed=1;seed<=76;seed++){
 const left=axes.filter((x,j)=>(seed%31+1)&(1<<j));
 const right=axes.filter((x,j)=>((seed*7)%31+1)&(1<<j)).reverse();
 const task=seed%2?'degree':'event',kind=seed%2?'grade':'chance';
 const values=words(left).map((word,i)=>((seed+i)*(i+3)+seed*11)%61);
 const A=model(left,values.map(v=>rat(v,60)),kind,task),before=copy(A);
 for(const target of [kind,'binary']){
   const r=B.project(A,right,target),q=r.report;
   verify(q);projections++;a.deepEqual(A,before);
   a.deepEqual(r.model.axes,right);a.equal(r.model.task,task);
   const groups=words(right).map(w=>words(left).filter(v=>left.every((ax,i)=>!right.includes(ax)||w[right.indexOf(ax)]===v[i])));
   const n=groups[0].length,d=n*60;let mae=0,mse=0,mx=0;
   for(const [j,g] of groups.entries()){
     const total=g.reduce((p,w)=>p+values[parseInt(w,2)],0);
     a.deepEqual(r.cells[j].source,g);a.equal(r.cells[j].mean,rat(total,d));
     a.equal(r.model.values[j],target==='binary'?String(+(2*total>=d)):rat(total,d))
   }
   for(const row of q.rows){
     const v=vector(q.axes,row.key);
     const x=values[parseInt(code(left,v),2)]*n;
     const g=groups[parseInt(code(right,v),2)];
     const y=g.reduce((p,w)=>p+values[parseInt(w,2)],0);
     const z=target==='binary'?d*Number(2*y>=d):y;
     const delta=Math.abs(x-z);mae+=delta;mse+=delta*delta;mx=Math.max(mx,delta);
     a.equal(row.error,rat(delta,d));a.equal(row.same,x===z);a.equal(row.decisionSame,(2*x>=d)===(2*z>=d));
     a.equal(row.from,rat(x,d));a.equal(row.to,rat(z,d));a.equal(B.predict(A,v),row.from)
   }
   a.equal(q.mae,rat(mae,q.total*d));a.equal(q.mse,rat(mse,q.total*d*d));a.equal(q.maxError,rat(mx,d));
   a.deepEqual(B.project(r.model,right,target).model,r.model)
 }
}
// Large denominators arise naturally when pooling valid measured ratios.
const large=model(abc,[999983,999979,999961,999959,999953,999931,999917,999907].map(x=>'1/'+x),'chance');
const pooled=B.project(large,early.axes,'chance');a(pooled.model.values.every(v=>v.length>30));a(!pooled.lossless);
a.equal(B.project(pooled.model,large.axes,'chance').report.mse,'0');
const extremelyClose=model(early.axes,['49999999999999999999/99999999999999999999','1/2'],'chance');
a.deepEqual(B.project(extremelyClose,early.axes,'binary').model,early);
const exotic=model(['constructor','toString','always','never'].map(name=>({name,role:'context'})),['1','0'].concat(Array(14).fill('0')));
const special=B.compare(exotic,exotic);verify(special);a.equal(special.same,16);
a.equal(B.predict(exotic,vector(exotic.axes,'0000')),'1');
for(const bad of [0,1,0.2,-1,null,'00','1.0','1/1','0/1','0/0','-1/2','4/2','1/0','1/02','3/09','2/4',' 1/2','1/2 ','1/2\n','1e-5','2/'+('1'.repeat(221))]){
  invalid(()=>B.compare(early,{...near,values:['0',bad]}))
}
for(const bad of [null,[],Array(1),[...axes,axes[0]],[axes[0],axes[0]],['A'],[{name:'A!',role:'time'}],[{name:'A',role:'later'}],[{name:'A'.repeat(21),role:'time'}],[{name:'A',role:'space'}]]){
  invalid(()=>B.project(early,bad,'chance'))
}
for(const m of [null,undefined,{},[],{...near,values:['0']},{...early,values:Array(2)},{...near,kind:'grade'},{...near,kind:'binary'},{...early,task:'chance'},{...early,kind:'true'},{...early,task:'degree'}])invalid(()=>B.compare(early,m));
invalid(()=>B.compare(expanded.model,model([{name:'F',role:'base'}],['0','1'])));
invalid(()=>B.project(near,axes,'grade'));invalid(()=>B.project(graded,early.axes,'chance'));
for(const bad of [null,{},0,{A:null},{A:'1'},{A:false},{A:2},Object.create({A:1})])invalid(()=>B.predict(early,bad));
console.log('Validated 256 exact agreement masks, '+projections+' independent rational projections, '+memberships+' disjoint region memberships and '+rejected+' malformed translations.');
console.log('Axis lifting and permutation, conditional preservation, exact averaging and decision losses, half-way ties, simultaneous axis changes, large rational values and distinct event/degree meanings passed.');
