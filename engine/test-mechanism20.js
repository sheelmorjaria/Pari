// Independent Boolean truth tables and global experiment subsets.
// The planner here never uses the factorisation over input pairs.
'use strict';
const a=require('node:assert/strict'),M=require(process.argv[2]||'./pari.js').Mechanism20;
const names=['Switch','Power','Relay','Lamp'],all=['00','01','10','11'],queries=all.flatMap(ab=>[null,0,1].map(force=>({ab,force})));
const sig=q=>q.ab+String(q.force),table=m=>m.mid+m.out,clone=x=>JSON.parse(JSON.stringify(x));
const profiles=Array.from({length:4096},(_,idx)=>{const s=idx.toString(2).padStart(12,'0');return {names,mid:s.slice(0,4),out:s.slice(4)}});
const read=(model,{ab,force})=>{
 const t=parseInt(table(model),2),i=+ab[0]*2+(+ab[1]),m=force??(t>>(11-i)&1);
 return {m,y:t>>(7-2*i-m)&1}
};
const db=profiles.map(m=>queries.map(q=>read(m,q)));
const key=q=>queries.findIndex(v=>sig(v)===sig(q));
let predictions=0,flips=0,supports=0,tables=0,plans=0,probes=0,rejected=0;
const deny=f=>{a.throws(f);rejected++};
function allowedSupport(q,t,agrees){
 const result=[];
 for(const fixed of [[],[0],[1],[0,1]]){
   if(!queries.filter(v=>v.force===q.force&&fixed.every(i=>v.ab[i]===q.ab[i])).every(v=>agrees(key(v))))continue;
   const s=fixed.map(j=>'AB'[j]+'='+q.ab[j]);
   if(!result.some(p=>p.every(x=>s.includes(x))))result.push(s)
 }
 return result
}
const ordered=arr=>arr.map(JSON.stringify).sort();
for(const [id,model] of profiles.entries())for(const [i,q] of queries.entries()){
 const {ab,force}=q,p=db[id][i],r=M.explain(model,ab,force),v=all.indexOf(ab);
 a.deepEqual(M.predict(model,ab,force),p);a.equal(r.y,p.y);a.equal(r.m,p.m);predictions++;
 a.deepEqual(r.natural,db[id][v*3]);a.equal(r.effect,db[id][v*3+2].y-db[id][v*3+1].y);a.equal(r.mediated,r.effect!==0);
 a.deepEqual(r.supports,allowedSupport(q,p,j=>db[id][j].y===p.y));supports+=r.supports.length;
 for(const [j,t] of r.contrasts.entries()){
   const changed=ab.split('');changed[j]=String(1-Number(changed[j]));
   const z=db[id][key({ab:changed.join(''),force})];
   a.equal(t.direct,read(model,{ab:changed.join(''),force:p.m}).y-p.y);
   a.equal(t.total,z.y-p.y);a.equal(t.viaM+t.direct,t.total);
   if(force!==null)a.equal(t.viaM,0)
 }
 const wanted=[];
 for(const [j,w] of queries.entries()){
   if(db[id][j].y===p.y)continue;
   // Each proper subset of the three edits must preserve the result.
   const smaller=queries.some((u,k)=>k!==j&&db[id][k].y!==p.y&&
       [0,1].every(h=>u.ab[h]===w.ab[h]||u.ab[h]===ab[h])&&(u.force===w.force||u.force===force));
   if(!smaller)wanted.push(sig(w))
 }
 a.deepEqual(r.flips.map(sig).sort(),wanted.sort());flips+=wanted.length;
 for(const f of r.flips){a.equal(f.m,read(model,f).m);a.equal(f.y,1-p.y);
   a.equal(f.changes.length,Number(f.ab[0]!==ab[0])+Number(f.ab[1]!==ab[1])+Number(f.force!==force))
 }
}
const planCodes=xs=>xs.map(g=>g.reduce((s,v)=>s|(1<<key(v)),0)).sort((x,y)=>x-y);
function expectedPlans(ids,index,any){
 // Mask equality on each world pair rejects every contained experiment set.
 const maskOk=Array(4096).fill(true);
 for(const [i,u] of ids.entries())for(const v of ids.slice(i+1)){
   if(!any&&db[u][index].y===db[v][index].y)continue;
   let shared=0;
   for(let j=0;j<12;j++){
     const l=db[u][j],r=db[v][j];if(l.m===r.m&&l.y===r.y)shared|=1<<j
   }
   maskOk[shared]=false
 }
 for(let mask=4095;mask>=0;mask--)if(!maskOk[mask]){
   for(let n=mask;n;n&=n-1)maskOk[mask^(n&-n)]=false
 }
 const front=[];
 for(let m=0;m<=4095;m++)if(maskOk[m]&&!front.some(p=>(m&p)===p))front.push(m);
 return ids.length?front:[]
}
function inspect(input){
 const r=M.run(input),index=key(input.query),stored=input.cases.map(w=>[key(w),w.m,w.y]);
 const ids=[];
 for(const [i,rows] of db.entries())if(stored.every(([k,m,y])=>rows[k].m===m&&rows[k].y===y))ids.push(i);
 a.deepEqual(r.models.map(table),ids.map(k=>table(profiles[k])));tables++;
 const yes=ids.filter(k=>db[k][index].y===1).length,no=ids.length-yes;
 a.equal(r.n,ids.length);a.equal(r.yes,yes);a.equal(r.no,no);
 a.equal(r.answer,yes&&!no?1:!yes&&no?0:null);
 const certain=r.answer===null?[]:allowedSupport(input.query,r.answer,i=>ids.every(id=>db[id][i].y===r.answer));
 a.deepEqual(r.agreement.supports,certain);
 const lo=key({...input.query,force:0}),hi=lo+1;
 const effects=Array.from(new Set(ids.map(k=>db[k][hi].y-db[k][lo].y))).sort();
 a.deepEqual(r.agreement.effects,effects);
 if(ids.length<=128){
   const identify=expectedPlans(ids,index,true),settle=expectedPlans(ids,index,false);
   a.deepEqual(planCodes(r.identify),identify);a.deepEqual(planCodes(r.settle),settle);
   a.deepEqual(planCodes(r.indirect),settle.filter(m=>!(m&(1<<index))));plans+=identify.length+settle.length;
   for(const [j,q] of queries.entries()){
     let grouped=0,separated=0;
     for(const [i,u] of ids.entries())for(const v of ids.slice(i+1)){
       if(db[u][j].m===db[v][j].m&&db[u][j].y===db[v][j].y)continue;
       grouped++;if(db[u][index].y!==db[v][index].y)separated++
     }
     const x=r.probes.find(t=>sig(t)===sig(q));
     if(!grouped)a.equal(x,undefined);
     else{a.equal(x.pairs,grouped);a.equal(x.opposed,separated);a.equal(x.groups.reduce((s,v)=>s+v.n,0),ids.length);probes++}
   }
 }
 if(r.barrier){
   const {yes:u,no:v}=r.barrier;
   for(const [j,q] of queries.entries())if(j!==index)a.deepEqual(read(u,q),read(v,q));
   a.equal(read(u,input.query).y,1);a.equal(read(v,input.query).y,0)
 }
 a.equal(!!r.barrier,!!(ids.length&&!r.indirect.length));
 if(r.probe)a(r.probes.every(q=>r.probe.opposed>q.opposed||r.probe.opposed===q.opposed&&r.probe.pairs>=q.pairs));
 return r
}
for(const k in M.modes){const r=inspect(M.example(k));a(M.verify(r));a.deepEqual(M.demo(k),r)}
for(let j=0;j<128;j++){
 const picked=(j*117+327)%4096,cases=[];
 for(const [i,q] of queries.entries())if((i%3===0&&j%6!==0)||((j*947+63)&(1<<i)))cases.push({id:'I'+i,...q,...db[picked][i]});
 inspect({names,cases,query:queries[j%12]})
}
const init=M.demo('relay');a.equal(init.n,16);a.equal(init.yes,8);a.equal(init.probe.opposed,64);a.equal(init.identify[0].length,4);
let d=init;for(const [i,q] of init.identify[0].entries())d=M.observe(d,{id:'E'+i,...q,...read({mid:'0001',out:'01010101'},q)});
a.equal(d.n,1);a.equal(d.answer,0);a.equal(d.probe,null);
for(const k of ['n','answer','models','probe','probes','indirect','identify','agreement','barrier']){
 const v=clone(init);delete v[k];a(!M.verify(v));deny(()=>M.observe(v,{id:'X',ab:'11',force:0,m:0,y:1}))
}
for(const bad of [null,{},[],{...init.input,names:['X','X','Y','Z']},{...init.input,query:{ab:'11',force:2}},{...init.input,cases:[...init.input.cases,...init.input.cases]},{...init.input,extra:0},{...init.input,cases:Array(65).fill(0)}])deny(()=>M.run(bad));
for(const s of [{id:'A',ab:'10',force:0,m:1,y:0},{id:'C1',ab:'10',force:null,m:0,y:0},{id:'X',ab:'10',force:null,m:0,y:'1'}])deny(()=>M.observe(init,s));
for(const u of [null,{},[],{...profiles[0],mid:'000'},{...profiles[0],out:'00001000x'}])deny(()=>M.predict(u,'11'));
deny(()=>M.predict(profiles[1],'10',true));deny(()=>M.predict(profiles[0],'100'));deny(()=>M.demo('bogus'));
console.log('Mechanism20 passed. '+predictions+' causal readings, '+supports+' minimal supports, '+flips+' minimal flips, '+tables+' evidence tables, '+plans+' global fixed plans, '+probes+' discriminating readings and '+rejected+' refusals.');
