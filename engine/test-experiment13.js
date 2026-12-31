// Software checks for action grounding. The independent reference enumerates
// hypothetical signed switch readings and all pairs of actual episodes.
'use strict';
const a=require('node:assert/strict');
const {Experiment13:E}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x)),m=E.meta;
const setting=(ns,n)=>Object.fromEntries(ns.map((k,i)=>[k,Number(!!(n&(1<<i)))]));
const key=(ns,v)=>ns.map(k=>v[k]).join('');
let checked=0,pairs=0,plans=0,rejected=0;
function reference(meta,rows){
 const seen=E.ground(meta,rows),cs=meta.controls,adjacent=[];
 a.equal(seen.seen,new Set(rows.map(r=>key(cs,r.controls))).size);
 a.equal(seen.possible,1<<cs.length);a.equal(seen.total,meta.left.length+meta.right.length);
 a.equal(seen.complete,seen.possible===seen.seen);
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
   const u=rows[i],v=rows[j],diff=cs.filter(k=>u.controls[k]!==v.controls[k]);
   if(diff.length!==1||(!u.intervention&&!v.intervention))continue;
   const control=diff[0],off=u.controls[control]?v.id:u.id,on=u.controls[control]?u.id:v.id;
   adjacent.push({control,off,on})
 }
 const states=rows.map(r=>r.id),index=new Map(rows.map(r=>[r.id,r]));
 function edge(x){return x.control+':'+key(cs,index.get(x.off).controls)}
 a.deepEqual(seen.contrasts.map(edge).sort(),[...new Set(adjacent.map(edge))].sort());
 for(const x of seen.contrasts){
   const candidates=adjacent.filter(y=>edge(y)===edge(x));
   const step=t=>Math.max(states.indexOf(t.off),states.indexOf(t.on));
   a(candidates.some(y=>y.on===x.on&&y.off===x.off));
   a.equal(step(x),Math.min(...candidates.map(step)));pairs++
 }
 a.deepEqual(seen.channels,[...seen.left,...seen.right]);
 for(const side of ['left','right']){
   const dir=side==='left'?'l':'r';a.deepEqual(seen[side].map(d=>d.name),meta[side]);
   for(const d of seen[side]){
     const candidates=[],excluded=[];
     for(const control of cs)for(const inverted of [false,true]){
       const read=r=>inverted?1-r.controls[control]:r.controls[control];
       const formula=(inverted?'!':'')+control;
       const first=rows.find(r=>read(r)!==r[dir][d.name]);
       if(!first)candidates.push(formula);else excluded.push({id:first.id,expected:read(first),observed:first[dir][d.name],formula,control,inverted})
     }
     a.deepEqual(d.candidates.map(c=>c.formula),candidates);
     a.deepEqual(d.counterexamples,excluded);
     const control=candidates.length===1?candidates[0].replace('!',''):null;
     const edges=adjacent.filter(x=>x.control===control);
     const status=!rows.length?'unseen':!candidates.length?'refuted':!control?'ambiguous':edges.length?'grounded':'untested';
     a.equal(d.status,status);
     if(status==='grounded'){
       a.equal(d.control,control);a.equal(d.inverted,candidates[0][0]==='!');a.equal(d.formula,candidates[0]);
       a.deepEqual(d.pairs,seen.contrasts.filter(e=>e.control===control));
       const when=Math.min(...edges.map(x=>Math.max(states.indexOf(x.on),states.indexOf(x.off))));
       const age=Math.max(when,...excluded.map(e=>states.indexOf(e.id)));
       a.equal(d.origin,rows[age].id);
       for(const w of d.pairs){
         a.equal(index.get(w.off)[dir][d.name],Number(d.inverted));
         a.equal(index.get(w.on)[dir][d.name],1-Number(d.inverted))
       }
     }else{
       a.equal(d.control,null);a.equal(d.inverted,null);a.equal(d.formula,null);a.equal(d.origin,null);a.deepEqual(d.pairs,[]);
     }
     if(status==='refuted')a.equal(d.refutedAt,rows[Math.max(...excluded.map(e=>states.indexOf(e.id)))].id);
     checked++
   }
 }
 a.equal(seen.grounded,seen.channels.filter(q=>q.status==='grounded').length);
 return seen
}
function planner(meta,rows){
 const p=E.next(meta,rows),g=E.ground(meta,rows),cs=meta.controls;
 if(g.complete){a.equal(p,null);return}
 const earlier=new Set(g.contrasts.map(e=>e.control));
 const all=[];
 for(let i=0;i<2**cs.length;i++){
   const c=setting(cs,i),word=key(cs,c);if(rows.some(r=>key(cs,r.controls)===word))continue;
   const neighbours=new Set();
   for(const row of rows){
     const diff=cs.filter(k=>row.controls[k]!==c[k]);
     if(diff.length===1)neighbours.add(diff[0])
   }
   let split=0;
   for(const {candidates} of g.channels)
    for(const a of candidates)for(const b of candidates)
     if(c[a.control]===Number(a.inverted)&&c[b.control]!==Number(b.inverted))split++;
   const fresh=[...neighbours].filter(x=>!earlier.has(x)).length;
   all.push({word,fresh,split,n:neighbours.size})
 }
 all.sort((x,y)=>y.fresh-x.fresh||y.split-x.split||y.n-x.n||x.word.localeCompare(y.word));
 a.equal(key(cs,p.controls),all[0].word);a.equal(p.splits,all[0].split);
 a.equal(p.contrasts.length,all[0].n);a.equal(p.fresh.length,all[0].fresh);
 for(const {control,against} of p.contrasts){
   const v=rows.find(r=>r.id===against).controls;
   a.deepEqual(cs.filter(k=>v[k]!==p.controls[k]),[control])
 }
 plans++
}
for(const regime of [1,2,3]){
 const {meta,rows,plans}=E.demo(12,regime);
 a.deepEqual(meta,m);a.equal(rows.length,16);a.equal(plans.length,12);
 a.equal(new Set(rows.map(r=>key(m.controls,r.controls))).size,16);
 for(const [i,r] of rows.entries()){
   const {Lamp:l,Open:o,Screen:s,Bypass:b}=r.controls;
   a.deepEqual(r.l,{A:l,B:o,C:s,D:b});
   a.deepEqual(r.r,{U:regime===3?b:s,V:l?0:1,W:regime===3?s:b,Z:o});
   a.equal(r.y,Number(!!(l&&o&&(!s||(regime>1&&b)))));
   a.equal(r.intervention,i>=4)
 }
 for(let n=0;n<=12;n++){
   const prefix=rows.slice(0,n+4),g=reference(m,prefix);
   a.deepEqual(E.demo(n,regime).rows,prefix);
   a.equal(g.grounded,Math.min(8,n*4));
   a.equal(g.complete,n===12);
   if(n===12)a.equal(g.contrasts.length,32);
   if(n<12)a.deepEqual(E.next(m,prefix),plans[n]);
   const blind=prefix.map(r=>({...r,get y(){throw Error('Outcome leakage')}}));
   a.deepEqual(E.ground(m,blind),g);a.deepEqual(E.next(m,blind),E.next(m,prefix));
   planner(m,prefix)
 }
 const passive=rows.map(r=>({...r,intervention:false}));
 a.equal(reference(m,passive).grounded,0);a(E.ground(m,passive).channels.every(c=>c.status==='untested'));
 const missing=passive.map(({intervention,...r})=>r);
 a.deepEqual(E.ground(m,missing),E.ground(m,passive));
 const experimental=passive.concat({...rows[0],intervention:true,id:'Repeat'});
 a.equal(reference(m,experimental).grounded,8);
 const conflict=rows.concat({...rows[0],l:{...rows[0].l,A:1},intervention:true,id:'Changed'});
 const q=reference(m,conflict);
 a.equal(q.grounded,7);a.equal(q.left[0].refutedAt,'Changed');a.equal(q.conflicts.length,1)
}
a.deepEqual(E.demo(2).plans.map(x=>key(m.controls,x.controls)),['0001','0100']);
a.deepEqual(E.demo(12,1).plans,E.demo(12,2).plans);
a.deepEqual(E.demo(12,1).plans,E.demo(12,3).plans);
for(let size=1;size<=6;size++){
 const cs=Array.from({length:size},(_,i)=>'Action'+i);
 const meta={controls:cs,left:cs.map((_,i)=>'F'+i),right:cs.map((_,i)=>'R'+i)};
 const rows=Array.from({length:2**size},(_,i)=>{
   const controls=setting(cs,i),v=Object.values(controls);
   return {id:'E'+i,controls,intervention:i%3!==0,l:Object.fromEntries(meta.left.map((k,j)=>[k,v[j]])),
     r:Object.fromEntries(meta.right.map((k,j)=>[k,1-v[size-1-j]]))}
 });
 if(size<=3){
   for(let mask=0;mask<2**rows.length;mask++){
     const r=rows.filter((_,j)=>mask&(1<<j));reference(meta,r);planner(meta,r)
   }
 }
 const snapshot=copy(rows),active=rows.map(r=>({...r,intervention:true}));
 const report=reference(meta,active);a.equal(report.grounded,2*size);a.equal(report.contrasts.length,size*2**(size-1));
 const prefix=[];
 while(prefix.length<2**size){
   const chosen=E.next(meta,prefix),s=key(cs,chosen.controls);
   if(prefix.length<6)planner(meta,prefix);
   const matched=active.find(r=>key(cs,r.controls)===s);a(matched&&!prefix.includes(matched));prefix.push(matched)
 }
 a.equal(E.next(meta,prefix),null);a.deepEqual(rows,snapshot)
}
const noSingle={controls:['First','Second'],left:['Both'],right:['Either']};
const nonlinear=[0,1,2,3].map(i=>({id:'N'+i,controls:setting(noSingle.controls,i),l:{Both:+(i===3)},r:{Either:+(i>0)},intervention:true}));
a(reference(noSingle,nonlinear).channels.every(c=>c.status==='refuted'));
const base=E.demo(0).rows;
function reject(f){a.throws(f);rejected++}
for(const value of [-1,13,0.25,'0',NaN])reject(()=>E.demo(value));
for(const value of [0,4,2.5,'1',null])reject(()=>E.demo(0,value));
for(const controls of [null,{Lamp:1},{...base[0].controls,Open:'1'},{...base[0].controls,Other:0}]){
 reject(()=>E.observe(controls));reject(()=>E.ground(m,[{...base[0],controls}]))
}
for(const row of [{id:'P2'},{id:''},{intervention:'no'},{l:null},{r:[]},{l:{...base[0].l,B:2}}])
 reject(()=>E.next(m,[{...base[0],...row},base[1]]));
for(const meta of [null,{}, {...m,left:[]},{...m,controls:['C','C']},{...m,right:['!W']},{...m,left:'A'}])
 reject(()=>E.ground(meta,[]));
console.log(checked+' channel histories checked against signed control hypotheses, '+pairs+' isolated contrasts and '+plans+' independent planner rankings. All relay regimes, confounds, outcome isolation and six-control coverage passed.');
console.log(rejected+' malformed settings, probes or vocabularies rejected. Passive-only observations, inconsistent readings and non-literal responses cannot establish a grounding.');
