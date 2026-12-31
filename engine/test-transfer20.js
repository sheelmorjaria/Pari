// Independent signed-coordinate transformations. Transform source and
// output tuples as words, then reconstruct truth tables in target order.
'use strict';
const a=require('node:assert/strict'),{Transfer20:T,Sign20:S}=require(process.argv[2]||'./pari.js');
const keys=Array.from({length:32},(_,i)=>i),ids=['00','01','10','11'],outputs=['0','1'];
const alt=['North','South','Link','Beacon'],names=['Switch','Power','Relay','Lamp'];
const asModel=word=>({names:names.slice(),mid:word.slice(0,4),out:word.slice(4)});
const combo=t=>t.mid+t.out;
const reverse=d=>d==='0'?'1':'0';
const mapped=(k,s)=>{
 const bits=k.toString(2).padStart(5,'0');
 if(bits[0]==='1')s=s[1]+s[0]+s.slice(2);
 return Array.from(s,(d,i)=>bits[i+1]==='1'?reverse(d):d).join('')
};
const all=Array.from({length:16},(_,i)=>i.toString(2).padStart(4,'0'));
const inverse=k=>keys.filter(r=>all.every(s=>mapped(r,mapped(k,s))===s));
const action=(m,s,force)=>{
 const i=ids.indexOf(s),chosen=force===null?m.mid[i]:String(force);
 return {m:Number(chosen),y:Number(m.out[2*i+outputs.indexOf(chosen)])}
};
function expected(m,k){
 const first=[],second=[];
 for(const [i,s] of ids.entries()){
   first.push(mapped(k,s+m.mid[i]));
   for(const [j,d] of outputs.entries())second.push(mapped(k,s+d+m.out[2*i+j]))
 }
 return {names:alt.slice(),mid:first.sort().map(s=>s.at(-1)).join(''),out:second.sort().map(s=>s.at(-1)).join('')}
}
function table(left,right,k){
 const rows=[];
 for(const ab of ids)for(const force of [null,0,1]){
   const a=action(left,ab,force),t=mapped(k,ab+(force===null?'':force));
   const target={ab:t.slice(0,2),force:force===null?null:Number(t[2])};
   const b=action(right,target.ab,target.force),recover=mapped(inv[k],target.ab+b.m+b.y);
   const recovered={m:+recover[2],y:+recover[3]};
   rows.push({ab,force,target,a,b,recovered,ok:recover===ab+a.m+a.y})
 }
 return rows
}
function matches(m,r){
 const full=[],natural=[];
 for(const k of keys){
   const z=expected(m,k);
   if(z.mid!==r.mid)continue;
   if(combo(z)===combo(r))full.push(k);
   if(ids.every((s,j)=>z.out[2*j+Number(z.mid[j])]===r.out[2*j+Number(r.mid[j])]))natural.push(k)
 }
 return {natural,full}
}
const inv=[];
let traces=0,n=0,denied=0,compared=0,nonunique=0,naive=0,unresolved=0;
for(const k of keys){
 const choice=inverse(k);a.equal(choice.length,1);inv[k]=choice[0];
 a.equal(T.invert(k),inv[k]);a.equal(T.invert(T.invert(k)),k);
 a.deepEqual(T.code(k),{swap:k>15,mask:k.toString(2).padStart(5,'0').slice(1)});
 for(const bit of all){
   const t=T.point(k,bit.slice(0,2),Number(bit[2]));
   a.equal(t.ab+t.force,mapped(k,bit).slice(0,3));
   a.deepEqual(T.point(inv[k],t.ab,t.force),{ab:bit.slice(0,2),force:+bit[2]});
   a.deepEqual(T.point(k,bit.slice(0,2)),{ab:t.ab,force:null})
 }
}
const relay={names,mid:'0001',out:'01010101'},direct={names,mid:'0001',out:'00000011'};
const hidden=T.run(relay,0,direct);
a.deepEqual(hidden.infer,{natural:[0,16],full:[0,16]});
a.deepEqual(hidden.rival,{natural:[0,16],full:[]});a.equal(hidden.naive.length,0);
for(const row of T.check(relay,direct,0))a.equal(row.ok,row.force===null||row.force===row.a.m&&row.a.m===Number(relay.mid[ids.indexOf(row.ab)]));
const models=[relay,direct,asModel('0'.repeat(12)),asModel('1'.repeat(12))];
// A singleton and its complement at every coordinate test all source
// positions. Additional irregular circuits exercise accidental symmetries.
for(let i=0;i<12;i++){
 models.push(asModel('0'.repeat(i)+'1'+'0'.repeat(11-i)),asModel('1'.repeat(i)+'0'+'1'.repeat(11-i)));
 models.push(asModel(((i*997+375)%4096).toString(2).padStart(12,'0')))
}
for(const [j,m] of models.entries())for(const k of keys){
 const before=JSON.stringify(m),expectedModel=expected(m,k),other=models[(j*13+k+1)%models.length];
 const actual=T.translate(m,k);a.deepEqual(actual,expectedModel);
 a.deepEqual(T.translate(actual,inv[k],names),m);
 const rows=table(m,actual,k);a.deepEqual(T.check(m,actual,k),rows);
 a(rows.every(row=>row.ok));traces+=rows.length;n++;
 a.deepEqual(T.check(m,other,k),table(m,other,k));traces+=rows.length;
 if((j+k)%5===0||j<2){
   const got=T.run(m,k,other);
   a.deepEqual(got.target,actual);a.deepEqual(got.rows,rows);
   a.deepEqual(got.naive,table(m,actual,0).filter(r=>!r.ok));naive+=got.naive.length;
   a.deepEqual(got.infer,matches(m,actual));a.deepEqual(got.rival,matches(m,other));
   a(got.infer.full.includes(k));a.equal(got.inverse,inv[k]);a.equal(got.swap,k>=16);a.equal(got.mask,k.toString(2).padStart(5,'0').slice(1));
   const svg=S.write(actual).svg;
   a.deepEqual(S.readGeometry(svg.replace(/<text [^>]*>[^<]*<\/text>/g,''),alt),actual);
   a.deepEqual(T.translate(S.readText(S.write(actual).text),inv[k],names),m);
   if(got.infer.full.length>1)nonunique++;
   if(!got.rival.full.length)unresolved++;compared+=2
 }
 a.equal(JSON.stringify(m),before)
}
a(nonunique&&unresolved&&naive);
const deny=f=>{a.throws(f);denied++};
for(const k of [null,false,-1,32,'0',0.5,NaN,Infinity])for(const fn of [()=>T.code(k),()=>T.invert(k),()=>T.translate(relay,k),()=>T.point(k,'11'),()=>T.run(relay,k)])deny(fn);
for(const x of ['1','111','11x',[],null,11,'0 1'])deny(()=>T.point(0,x));
for(const x of ['1',true,-1,2,0.5])deny(()=>T.point(1,'11',x));
for(const m of [{},null,{...relay,mid:'00'},{...relay,out:'1'.repeat(9)},{...relay,names:['A','B','C','A']}]){
 deny(()=>T.translate(m,0));deny(()=>T.correspondences(relay,m));deny(()=>T.check(m,relay,0))
}
for(const entry of [null,['A','B','C'],['A','A','B','C'],['A','B','C','D1']])deny(()=>T.translate(relay,0,entry));
console.log('Transfer20 passed. '+n+' recodings, '+traces+' ordinary and forced traces, '+compared+' sets of correspondences, '+nonunique+' nonunique encodings, '+naive+' failures without translation, '+denied+' refusals.');
