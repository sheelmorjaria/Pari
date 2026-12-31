'use strict';
const a=require('node:assert/strict');
const {Alignment13:A,Syntax10:S}=require(process.argv[2]||'./pari.js');
let rejects=0;
function reject(f){a.throws(f);rejects++}
const cp=x=>JSON.parse(JSON.stringify(x));
const pair=(id,l,r)=>({id:String(id),l,r});
const left=['A','B','C'],right=['U','V','W'];
const bitrow=(names,mask)=>Object.fromEntries(names.map((n,i)=>[n,Number(!!(mask&2**i))]));
const vector=(names,assignment)=>names.reduce((x,k,i)=>x+(2**i)*assignment[k],0);
const generated=i=>{const {A:x,B:y,C:z}=bitrow(left,i);return pair(i,{A:x,B:y,C:z},{U:y,V:1-z,W:x})};
const correct={U:{name:'B',inverted:false},V:{name:'C',inverted:true},W:{name:'A',inverted:false}};
const series=[0,7,1,3,2,6,5,4].map(generated);
const prefix=series.slice(0,4),hold=series.slice(4);
const intact=cp(series);
const history=[0,1,2,3,4].map(k=>A.infer(left,right,prefix.slice(0,k)));
a.deepEqual(history.map(x=>x.count),[48,6,6,2,1]);
a.deepEqual(history.map(x=>x.status),['insufficient','insufficient','ambiguous','ambiguous','aligned']);
a.deepEqual(history[3].map,{W:correct.W});
a.deepEqual(history[3].unresolved,['U','V']);
a.equal(A.check(history[3].map,prefix).complete,false);a.equal(A.check({},prefix).ok,false);
a.deepEqual(history[4].map,correct);
a.deepEqual(history[4].forced,correct);
a.deepEqual(history[4].examples,[correct]);
a.deepEqual(history[4].details.map(x=>[x.zero,x.one]),[['0','7'],['7','0'],['0','7']]);
a.equal(A.suggest(history[4]),null);
a(A.holdout(history[4],hold).ok);a(A.holdout(history[4],hold).complete);
a.equal(A.holdout(history[4],hold).comparisons,12);
a.deepEqual(A.replay(history[4],prefix),history[4]);
a.deepEqual(A.infer(left,right,prefix.slice().reverse()).map,correct);
const wrong=cp(hold);wrong[1].r.V=1-wrong[1].r.V;
const failure=A.holdout(history[4],wrong);
a.equal(failure.ok,false);a.equal(failure.complete,true);
a.equal(failure.errors,1);
a.deepEqual(failure.witness,{id:'6',right:'V',left:'C',inverted:true,expected:0,actual:1});
const conflict=A.infer(left,right,prefix.concat(wrong));
a.equal(conflict.status,'conflict');a.deepEqual(conflict.map,{});a.equal(conflict.count,0);a.equal(conflict.minimumErrors,1);
a.equal(conflict.closestCount,1);a.deepEqual(conflict.closest,correct);a.deepEqual(conflict.witness,failure.witness);a.equal(A.suggest(conflict),null);
a.deepEqual(intact,series);
const formula=S.expression('U & !V -> (W | V)');
const translated=A.translate(formula,correct);
a.equal(S.formula(translated),'B & !!C -> A | !C');
function raw(t,m){
 if(typeof t==='string')return !!m[t];
 const x=raw(t[1],m);
 if(t[0]==='not')return !x;
 const y=raw(t[2],m);
 return {and:x&&y,or:x||y,implies:!x||y}[t[0]]
}
for(const t of series){
 a.deepEqual(A.apply(correct,t.l),t.r);
 a.equal(raw(translated,t.l),raw(formula,t.r));
}
const sole=A.infer(['X'],['X'],[pair(1,{X:0},{X:1}),pair(2,{X:0},{X:1})]);
a.equal(sole.status,'insufficient');a.equal(sole.count,1);a.deepEqual(sole.forced,{X:{name:'X',inverted:true}});
a.deepEqual(sole.map,{});a.deepEqual(A.suggest(sole),{X:1});
const paradox=A.infer(['X'],['X'],[pair(1,{X:0},{X:1}),pair(2,{X:0},{X:0})]);
a.equal(paradox.count,0);a.equal(paradox.minimumErrors,1);a.equal(paradox.closestCount,2);
a.equal(A.infer(['constructor'],['toString'],[pair('x',{constructor:0},{toString:1}),pair('y',{constructor:1},{toString:0})]).status,'aligned');

// Independent oracle on three variables. For every permutation and flip
// mask, build the eight-output lookup table and count bit differences.
const perms=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
const alternatives=perms.flatMap(perm=>Array.from({length:8},(_,flip)=>{
 const table=Array.from({length:8},(_,i)=>perm.reduce((z,j,k)=>z^(i>>j&1)<<k,flip));
 const one=Object.fromEntries(right.map((k,j)=>[k,{name:left[perm[j]],inverted:!!(flip&2**j)}]));
 return {table,one}
}));
let checks=0,probeChecks=0,pairs=0;
const count=[0,1,1,2,1,2,2,3];
function prove(ts){
 const record=A.infer(left,right,ts);checks++;
 const errors=alternatives.map(model=>ts.reduce((s,t)=>s+count[vector(right,t.r)^model.table[vector(left,t.l)]],0));
 const min=Math.min(...errors);
 const possible=alternatives.filter((_,i)=>errors[i]===0);
 a.equal(record.minimumErrors,min);
 a.equal(record.closestCount,errors.filter(x=>x===min).length);
 a.equal(record.count,possible.length);a.equal(record.hypotheses,48);
 a.equal(A.check(record.closest,ts).errors,min);
 for(const k of right){
  const ys=new Set(possible.map(m=>JSON.stringify(m.one[k])));
  const full=new Set(ts.map(t=>t.r[k])).size===2;
  a.deepEqual(new Set(record.possible[k].map(x=>JSON.stringify(x))),ys);
  a.equal(Object.hasOwn(record.forced,k),ys.size===1);
  a.equal(Object.hasOwn(record.map,k),ys.size===1&&full);
  pairs++
 }
 const suggestion=A.suggest(record);
 if(!suggestion){a(['aligned','conflict'].includes(record.status));return}
 const scores=Array.from({length:8},(_,i)=>{
   let score=0;
   for(const x of possible)for(const y of possible)score+=Number(x.table[i]===y.table[i]);
   return score
 });
 a.equal(scores[vector(left,suggestion)],Math.min(...scores));probeChecks++;
}
for(let subset=0;subset<256;subset++)prove(series.filter((_,j)=>subset&2**j));
for(let q=0;q<48;q++){
 const t=[0,2,3,5,7].map(i=>pair(i,bitrow(left,i),bitrow(right,alternatives[q].table[i])));
 prove(t);
 for(const k of right){
   const u=cp(t);u[q%u.length].r[k]^=1;prove(u)
 }
}
const six=['A','B','C','D','E','F'],foreign=['P','Q','R','S','T','U'];
const root=A.infer(six,foreign,[]);a.equal(root.count,46080);
const wide=Array.from({length:4096},(_,i)=>pair(i,bitrow(six,i),bitrow(foreign,i^21)));
const large=A.infer(six,foreign,wide);
a.equal(large.count,1);a.equal(large.status,'aligned');a.equal(A.check(large.map,wide).comparisons,24576);
for(const bad of [[],['0future'],['A','B','C','D','E','F','G'],['X','X'],[1],['A='],['X'.repeat(29)]])reject(()=>A.infer(bad,bad,[]));
reject(()=>A.infer(['A'],['U','V'],[]));reject(()=>A.infer(six,foreign,wide.concat(wide[0])));
for(const bad of [null,{},[null],[{id:'1'}],[series[0],series[0]], [pair('x',{A:0,B:1,C:0},{V:1,W:0})], [pair('q',{A:0,B:0,C:1},{U:2,V:1,W:1})], [pair(1,{A:0,B:1,C:false},{U:0,V:1,W:0})]])reject(()=>A.infer(left,right,bad));
for(const bad of [null,[],{'U':false},{U:{name:'B',inverted:1}}, {U:correct.U,V:correct.U},{U:{name:'B'}}])reject(()=>A.apply(bad,prefix[0].l));
reject(()=>A.translate(formula,history[3].map));reject(()=>A.translate(['xor','U','V'],correct));
reject(()=>A.apply(correct,{A:0,B:0}));reject(()=>A.holdout(history[4],prefix));
for(const alter of [x=>x.count++,x=>x.map.W.inverted=true,x=>x.details.pop(),x=>x.status='conflict',x=>x.ids=[]]){
 const fake=cp(history[4]);alter(fake);reject(()=>A.replay(fake,prefix))
}
console.log(checks+' signed correspondence problems checked independently. '+pairs+' possible or forced columns, '+probeChecks+' discriminating assignments and all 46,080 six-input signed bijections verified.');
console.log('Partial and inverted agreements, split local labels, unobserved values, held-out failures, closest ties, direct formula translation, replay and '+rejects+' rejections passed.');
