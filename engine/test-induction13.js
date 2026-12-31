'use strict';
// Independent enumeration using arrays of bits. No access to the learner's
// list of programs, ordering, or integer truth-table encoding.
const a=require('node:assert/strict');
const {Induction13:I,Syntax10:S,Origin12:O,Glyph12:G}=require(process.argv[2]||'./pari.js');
const fields=n=>'ABCDEF'.slice(0,n).split('');
const states=f=>Array.from({length:2**f.length},(_,m)=>Object.fromEntries(f.map((x,j)=>[x,Math.floor(m/2**j)%2])));
const signature=(ast,domain)=>domain.map(v=>I.predict(ast,v)).join('');
function enumerate(f){
 const domain=states(f),seen=new Map(),layers=[[],[]];
 for(const k of f)for(const sign of [false,true]){
   const column=domain.map(v=>sign?1-v[k]:v[k]);
   layers[1].push(column);seen.set(column.join(''),1)
 }
 for(let n=2;n<=4;n++){
   const layer=[];
   for(let j=1;j<n;j++)for(const x of layers[j])for(const y of layers[n-j])for(const op of [Math.max,Math.min]){
     const col=x.map((z,i)=>op(z,y[i])),s=col.join('');
     if(!seen.has(s)){seen.set(s,n);layer.push(col)}
   }
   layers.push(layer)
 }
 return {domain,seen}
}
const obs=(domain,col)=>domain.flatMap((v,i)=>col[i]==='?'?[]:[{id:'o'+(i+1),v,y:Number(col[i])}]);
const copy=x=>JSON.parse(JSON.stringify(x));
let comparisons=0,abstained=0,witnesses=0,probes=0,rejected=0;
function compare(f,pattern,basis){
 const {domain,seen}=basis,rows=obs(domain,pattern),d=I.learn(f,rows);
 const errors=t=>[...pattern].reduce((n,x,i)=>n+Number(x!=='?'&&x!==t[i]),0);
 const fits=[...seen.keys()].filter(x=>!errors(x));
 a.deepEqual(d.origin,rows.map(r=>r.id));a.equal(d.rows,rows.length);
 a.equal(d.positives,rows.filter(r=>r.y).length);a.equal(d.negatives,d.rows-d.positives);
 a.equal(d.worlds,domain.length);a.equal(d.guesses,seen.size);a.equal(d.consistent,fits.length);
 a.equal(d.verified,true);a.equal(d.conflicts.length,0);
 const size=Math.min(...fits.map(k=>seen.get(k)));
 a.equal(d.shortest,fits.filter(k=>seen.get(k)===size).length);
 if(fits.length>1){
   const votes=domain.map((v,i)=>{const yes=fits.filter(t=>t[i]==='1').length,no=fits.length-yes;return {i,yes,no,cut:Math.min(yes,no),cost:Object.values(v).reduce((x,y)=>x+y,0)}});
   const best=votes.sort((a,b)=>b.cut-a.cut||a.cost-b.cost||a.i-b.i)[0];
   a.deepEqual(d.probe,{v:domain[best.i],yes:best.yes,no:best.no});probes++
 }else a.equal(d.probe,null);
 if(!fits.length){
   a.equal(d.status,'unexplained');a.equal(d.body,null);
   const best=Math.min(...Array.from(seen.keys(),errors));
   a.equal(d.closest.errors,best);a.equal(errors(signature(d.closest.body,domain)),best);
   a.deepEqual(d.closest.missed,rows.filter(x=>I.predict(d.closest.body,x.v)!==x.y).map(x=>x.id));abstained++
 }else if(!pattern.includes('0')||!pattern.includes('1')){
   a.equal(d.status,'insufficient');a.equal(d.name,null);a.equal(d.body,null);abstained++
 }else{
   a.equal(d.status,fits.length===1?'unique':'ambiguous');a(!f.includes(d.name));
   a.equal(d.leaves,size);a.equal(seen.get(d.signature),size);
   a.equal(signature(d.body,domain),d.signature);a(fits.includes(d.signature));
   a.deepEqual(d.body,S.expression(d.formula));
   const seenRivals=new Set([d.signature]);
   a.equal(d.rivals.length,Math.min(fits.length-1,4));
   for(const x of d.rivals){
     const s=signature(x.body,domain);a.equal(x.signature,s);a(!seenRivals.has(s));a(fits.includes(s));seenRivals.add(s);
     const dist=domain.map((v,i)=>s[i]===d.signature[i]?null:{i,v,cost:Object.values(v).reduce((a,b)=>a+b,0)}).filter(Boolean).sort((a,b)=>a.cost-b.cost||a.i-b.i)[0];
     a.equal(pattern[dist.i],'?');
     a.deepEqual(x.witness,{v:dist.v,chosen:Number(d.signature[dist.i]),rival:Number(s[dist.i])});witnesses++
   }
 }
 const reversed=I.learn(f,rows.slice().reverse());
 if(reversed.closest)reversed.closest.missed.reverse();
 for(const k of ['signature','formula','body','name','status','probe','rivals','closest'])a.deepEqual(reversed[k],d[k]);
 comparisons++
}
for(let n=1;n<=4;n++){
 const f=fields(n),basis=enumerate(f);
 a.equal(basis.seen.size,[0,4,16,126,1254][n]);
 // All incomplete and complete binary tables at 1–2 inputs.
 if(n<=2){
   for(let j=0;j<3**basis.domain.length;j++){
     const p=j.toString(3).padStart(basis.domain.length,'0').replace(/2/g,'?');
     compare(f,p,basis)
   }
 }
 // Every three-input function, including functions outside our language.
 if(n===3)for(let j=0;j<256;j++)compare(f,j.toString(2).padStart(8,'0'),basis);
 if(n===4)for(const t of ['??000?1??00??1??','0??????????????1','1000000010000001','0000000000000000','1001011001101001'])compare(f,t,basis)
}
const f=fields(4),domain=states(f);
const rows=fn=>domain.map((v,i)=>({id:'sensor'+i,v:{...v},y:Number(fn(v))}));
const before=rows(v=>v.A&&v.B&&!v.C),after=rows(v=>v.A&&v.B&&(!v.C||v.D));
const b=I.learn(f,before),g=I.learn(f,after);
a.equal(b.formula,'A & B & !C');a.equal(g.formula,'A & B & (!C | D)');
a.notEqual(b.name,g.name);a.deepEqual(b.used,['A','B','C']);a.deepEqual(g.used,f);
a(I.replay(f,after,JSON.stringify(g)));a(!I.replay(f,before,g));
const mixed=before.concat(after.map(x=>({...x,id:'new'+x.id}))),conflict=I.learn(f,mixed);
a.equal(conflict.status,'conflict');a.equal(conflict.conflicts.length,1);
a.deepEqual(conflict.conflicts[0],{v:{A:1,B:1,C:1,D:1},zero:['sensor15'],one:['newsensor15']});
a.equal(conflict.closest.errors,1);a.equal(conflict.consistent,0);a.equal(conflict.probe,null);
a.equal(conflict.name,null);a.equal(conflict.formula,null);a.equal(conflict.body,null);
const extra=after.map(x=>({...x,id:'more'+x.id})),weighted=I.learn(f,mixed.concat(extra));
a.equal(weighted.closest.formula,g.formula);a.deepEqual(weighted.closest.missed,['sensor15']);
for(const fn of [v=>v.A!==v.B,v=>!(v.A||v.B||v.C||v.D),v=>v.A===v.D,v=>v.B&&!v.D||v.A&&v.C]){
 const d=I.learn(f,rows(fn));a.equal(d.status,'unique');a.equal(d.consistent,1);
 const declarations=[{name:d.name,body:d.body}];
 a.deepEqual(O.lex(declarations).expanded,declarations);
 const key=G.lexicon([],declarations);
 a.deepEqual(G.read(G.draw([],declarations,key),key),{tree:[],defs:declarations})
}
// Six inputs hit the highest bit of a 64-assignment signature.
for(const n of [5,6]){
 const f=fields(n),domain=states(f),rows=domain.map((v,j)=>({id:'k'+j,v,y:v[f.at(-1)]}));
 const d=I.learn(f,rows);a.equal(d.status,'unique');a.equal(d.guesses,n===5?5152:14404);
 a.equal(d.formula,f.at(-1));a.equal(d.signature,'0'.repeat(2**(n-1))+'1'.repeat(2**(n-1)))
}
// Changing a returned report must not poison any past or future table.
for(const edit of [z=>z.origin.pop(),z=>z.body[0]='or',z=>z.fields.reverse(),z=>z.signature='0',z=>z.guesses++,z=>z.name='Wrong']){
 const z=copy(g);edit(z);a.equal(I.replay(f,after,z),false);a.deepEqual(I.learn(f,after),g)
}
const alter=copy(after);I.learn(f,alter).body[1][1]='X';a.deepEqual(I.learn(f,after),g);
const caseSensitive=I.learn(['A','a','SeenA'],states(['A','a','SeenA']).map((v,i)=>({v,y:v.A,id:String(i)})));
a.equal(caseSensitive.formula,'A');a.notEqual(caseSensitive.name,'SeenA');
function reject(fn){a.throws(fn);rejected++}
for(const bad of [[],['1'],['A','A'],['x-y'],['Q'.repeat(29)],'fields',null,['a',4],Array(2),'ABCDEFG'.split('')])reject(()=>I.learn(bad,[]));
for(const bad of [null,{},[undefined],Array(4097),[before[0],before[0]]])reject(()=>I.learn(f,bad));
for(const edit of [z=>z.id='',z=>z.id=null,z=>z.id=' '.repeat(3),z=>z.id='u'.repeat(161),z=>z.v=null,z=>delete z.v.B,z=>z.v.y=1,z=>z.v.A='1',z=>z.v.D=false,z=>z.y=0.5,z=>z.y=2]){
 const z=copy(before[1]);edit(z);reject(()=>I.learn(f,[z]))
}
for(const t of ['B',['or','A','Z'],['not','A','A'],['not'],null,{name:'A'},['x','A','A']])reject(()=>I.predict(t,{A:1}));
a.equal(I.replay(f,before,'{'),false);
console.log(comparisons+' truth-table checks against independent enumeration. '+witnesses+' minimal separating witnesses, '+probes+' best probes, '+abstained+' abstentions and '+rejected+' invalid inputs checked.');
console.log('Conflicts, repeats, majority diagnosis, exact XOR, changed mechanisms, immutable replay, 64 assignments and generated concept signs verified.');
