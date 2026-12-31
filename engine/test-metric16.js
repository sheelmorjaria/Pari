// Independent reference distances use nearest translated copies. The
// regression check sums over point pairs instead of subtracting means.
'use strict';
const a=require('node:assert/strict');
const {Metric16:M}=require(process.argv[2]||'./pari.js');
let fits=0,terms=0,reads=0,splits=0,rejected=0;
const near=(u,v,e=1e-10)=>a(Number.isFinite(u)&&Number.isFinite(v)&&Math.abs(u-v)<=e,u+' vs '+v);
const deny=f=>{a.throws(f);rejected++};
const group=(rows,s)=>rows.filter(r=>r.phase===s);
const families=['constant','cut','x','y','plane','taxi','circle','cylinder'];
const phases=['study','choose','check','repeat'];
const cost=[1,3,2,2,4,4,5,7];
function ref(m,r){
  const u=r.ax-r.bx,v=r.ay-r.by,t=m.period;
  const w=t?Math.abs(u-t*Math.round(u/t)):0;
  const d=[0,+(u>m.cut||u< -m.cut),Math.abs(u),Math.abs(v),Math.hypot(u,v),Math.abs(u)+Math.abs(v),w,Math.hypot(w,v)][families.indexOf(m.kind)];
  const raw=m.a+m.b*d;
  return {d,p:raw>1?1:raw<0?0:raw}
}
function score(m,rows){
  const err=rows.map(r=>Math.abs(ref(m,r).p-r.y));
  const n=rows.length,e=M.score(m,rows);
  a.equal(e.n,n);
  near(e.mse,err.reduce((s,v)=>s+v*v,0)/n);
  near(e.mae,err.reduce((s,v)=>s+v,0)/n);
  near(e.max,Math.max(...err))
}
function slope(m,rows){
  const d=rows.map(r=>ref(m,r).d);
  let sumXY=0,sumXX=0;
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
    sumXY+=(d[i]-d[j])*(rows[i].y-rows[j].y);
    sumXX+=(d[i]-d[j])**2
  }
  const b=sumXX?sumXY/sumXX:0;
  const intercept=rows.reduce((s,r,i)=>s+r.y-b*d[i],0)/rows.length;
  near(m.a,intercept,5.01e-9);near(m.b,b,m.kind==='cut'?1.01e-8:5.01e-9)
}
function audit(rows,truth,period){
  const panel=group(rows,'study'),out=M.fit(panel),best=out.candidates.slice().sort((u,v)=>u.study.mse-v.study.mse||u.complexity-v.complexity)[0];
  fits++;
  a.equal(panel.length,16);a.equal(rows.length,64);a.equal(out.skipped.length,0);
  a.equal(new Set(rows.map(r=>r.id)).size,64);a.equal(new Set(rows.map(r=>r.source)).size,64);
  a.equal(new Set(rows.map(r=>JSON.stringify([[r.ax,r.ay],[r.bx,r.by]].sort()))).size,64);
  a.equal(out.candidates.length,48);
  a.equal(best.model.kind,truth);
  a.equal(best.model.period,period);
  a.deepEqual(out,M.fit(panel.slice().reverse()));
  a.deepEqual(out,M.fit(panel.map(r=>({...r,source:'Unrelated',target:'ignore me'}))));
  a.deepEqual(JSON.parse(JSON.stringify(out)),out);
  for(const phase of phases){
    const part=group(rows,phase);
    a.equal(part.length,16);
    const width=period||18;
    a.equal(part.filter(r=>Math.abs(r.ax-r.bx)>width/2).length,8);
    if(period)a(part.some(r=>Math.abs(r.ax-r.bx)>0.9*width));
    a(M.score(best.model,part).max<6e-8)
  }
  const levels=Array.from(new Set(panel.map(r=>Math.abs(r.ax-r.bx)))).sort((u,v)=>u-v);
  a.equal(out.splits.length,levels.length-1);
  for(const [i,split] of out.splits.entries()){
    const q=split.cut;
    a(q>=levels[i]&&q<levels[i+1]);
    const lo=panel.filter(r=>Math.abs(r.ax-r.bx)<=q);
    const hi=panel.filter(r=>!lo.includes(r));
    const avg=part=>part.reduce((s,r)=>s+r.y,0)/part.length;
    const error=part=>part.reduce((s,r)=>s+(r.y-avg(part))**2,0);
    a.equal(lo.length,split.near);a.equal(hi.length,split.far);
    near(split.a,avg(lo),5.01e-9);near(split.a+split.b,avg(hi),5.01e-9);
    near(split.mse,(error(lo)+error(hi))/panel.length,1e-15);splits++
  }
  const cut=out.candidates[1];
  a.equal(cut.study.mse,Math.min(...out.splits.map(x=>x.mse)));
  for(const [index,c] of out.candidates.entries()){
    const m=c.model;
    terms++;
    a.equal(c.id,'M'+(index+1));
    a.equal(m.kind,index<6?families[index]:index<27?'circle':'cylinder');
    a.equal(m.period,index<6?null:index<27?index-2:index-23);
    a.equal(c.complexity,cost[families.indexOf(m.kind)]);
    a.equal(c.complexity,M.complexity(m));
    a.equal(M.formula(m),c.formula);a.equal(M.explain(m),c.explanation);
    a.deepEqual(M.recipe(m),c.recipe);a.deepEqual(M.score(m,panel),c.study);
    slope(m,panel);
    for(const phase of phases)score(m,group(rows,phase));
    const witness=panel.find(r=>r.id===c.witness.id);
    const expected=ref(m,witness);
    near(c.witness.d,expected.d);near(c.witness.predicted,expected.p);
    a.equal(c.witness.observed,witness.y);
    for(const r of rows){
      const {d,p}=ref(m,r);
      near(M.distance(m,r),d);near(M.predict(m,r),p);
      near(M.predict(m,{ax:r.bx,ay:r.by,bx:r.ax,by:r.ay}),p);
      reads++
    }
  }
}
a.deepEqual(M.kinds,families);
for(const k of families.slice(0,6))audit(M.sample(k),k,null);
for(const kind of ['circle','cylinder'])for(let p=4;p<=24;p++)audit(M.sample(kind,p),kind,p);
const rows=M.sample(),study=group(rows,'study'),row=study[0];
a.equal(row.ax,0.5);a.equal(row.bx,11.5);a.equal(row.y,0.84);
const get=(rows,id)=>M.fit(group(rows,'study')).candidates.find(c=>c.id===id).model;
const circle=get(rows,'M15'),cyl=get(M.sample('cylinder'),'M36');
a.deepEqual(circle,{kind:'circle',a:0.96,b:-0.12,period:12,cut:null});
a.deepEqual(M.recipe(cyl),{op:'norm',x:{op:'loop',x:{op:'gap',axis:'x'},period:12},y:{op:'gap',axis:'y'},metric:'L2'});
const many={ax:-26.5,ay:-4,bx:24.5,by:0};
a.equal(M.distance(circle,many),3);a.equal(M.distance(cyl,many),5);
for(const [ax,bx] of [[-1000,1000],[0,6],[-12,0],[4.25,-7.75],[14.1,24.6]]){
  for(const m of [circle,cyl]){
    const r={...many,ax,bx};
    near(M.distance(m,r),ref(m,r).d)
  }
}
const cut=get(M.sample('cut'),'M2');
a.equal(cut.cut,9);a.equal(M.distance(cut,{...row,ax:0,bx:9}),0);
a.equal(M.distance(cut,{...row,ax:0,bx:9.00000001}),1);
const inc=study.map((r,i)=>({...r,ax:-0.5,bx:-0.5+i*0.5,y:0.1+0.05*i}));
const rise=get(inc,'M3');
near(rise.a,0.1);near(rise.b,0.1);
a.equal(M.predict(rise,{...many,ax:1000,bx:-1000}),1);
a.equal(M.predict({...rise,b:-1},many),0);
const alias=M.sample('alias'),probe=M.sample('probe'),drift=M.sample('drift');
a.deepEqual(group(probe,'study'),group(alias,'study'));
a.deepEqual(drift.slice(0,48),rows.slice(0,48));
a(M.score(circle,group(drift,'repeat')).mse>0.18);
const x=get(alias,'M3'),y=get(alias,'M4');
for(const r of alias)near(M.predict(x,r),M.predict(y,r));
a(M.score(x,group(probe,'choose')).max<1e-7);
a(M.score(y,group(probe,'choose')).mse>0.07);
// An unmarked, held or otherwise malformed panel cannot be used for fitting.
// A getter throws if the engine so much as touches its hidden outcome.
let leaked=0;
const hidden={...row,id:'Unseen',phase:'repeat',get y(){leaked++;throw Error('leaked')}};
deny(()=>M.fit([...study,hidden]));
near(M.predict(circle,hidden),row.y);a.equal(leaked,0);
for(const phase of [null,undefined,'choose','check','repeat'])deny(()=>M.fit([{...row,phase}]));
for(const delta of [{ax:Infinity},{ay:-1000.1},{bx:'1'},{by:NaN},{y:'0.1'},{y:1.01},{y:-0.01},{id:''},{id:'hi\nthere'},{split:'check'},{stage:'repeat'}])deny(()=>M.fit([{...row,...delta}]));
for(const bad of [[],{},[row,row],null,Array(513).fill(row)])deny(()=>M.fit(bad));
for(const delta of [{kind:'ellipse'},{a:-0},{b:-0},{extra:1},{period:25},{period:3},{period:null},{period:12.001},{period:'12'},{a:NaN},{a:-100000},{b:Infinity},{b:0.123456789},{cut:0}])deny(()=>M.predict({...circle,...delta},row));
for(const bad of [-0,-1,2000,0.123456789,null,'1'])deny(()=>M.predict({...cut,cut:bad},row));
deny(()=>M.predict({...rise,kind:'constant'},row));
deny(()=>M.score(circle,[{...row,y:undefined}]));
deny(()=>M.sample('unknown'));deny(()=>M.sample('circle',3));
a.deepEqual(M.score(circle,[]),{n:0,mse:null,mae:null,max:null});
const none=M.fit(study.map(r=>({...r,ax:0,bx:0,ay:1,by:1})));
a.equal(none.candidates.length,1);a.equal(none.skipped.length,47);a.equal(none.splits.length,0);
a(none.skipped.every(t=>t.reason));
const unstable=M.fit([{...row,id:'a',ax:0,bx:0,y:0},{...row,id:'b',ax:0,bx:1e-7,y:1}]);
a(unstable.skipped.some(t=>t.id==='M3'&&/coefficient/.test(t.reason)));
const tiny=M.fit([{...row,id:'a',ax:0,bx:1e-10},{...row,id:'b',ax:0,bx:2e-10}]);
a(!tiny.candidates.some(c=>c.id==='M2'));
const full=M.fit(Array.from({length:512},(_,i)=>({...row,id:'n'+i,bx:i-256,y:i%7/7})));
a.equal(full.candidates[0].study.n,512);a(full.splits.length>200);
console.log('Metric16 passed. '+fits+' generating models, '+terms+' fitted programs, '+reads+' independent distances and predictions, '+splits+' partitions, '+rejected+' rejections.');
