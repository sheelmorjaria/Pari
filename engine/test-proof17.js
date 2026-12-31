// Recompute support by evaluating all subsets (including the empty set).
// Independently enumerate partitions by taking the group containing the
// lowest remaining bit, then partitioning only its complement.
'use strict';
const a=require('node:assert/strict');
const {Cases17:C,Census17:E,Proof17:P}=require(process.argv[2]||'./pari.js');
const memo=new Map([[0,[[]]]]);
const bells=[1,1,2,5,15,52,203,877,4140];
function partitions(mask){
 if(memo.has(mask))return memo.get(mask);
 const pivot=mask&-mask,rest=mask^pivot,results=[];
 for(let additions=rest;;additions=(additions-1)&rest){
   const block=pivot|additions;
   for(const tail of partitions(mask^block))results.push([block,...tail]);
   if(!additions)break
 }
 memo.set(mask,results);return results
}
const setKey=xs=>xs.slice().sort().join('/');
const partitionKey=groups=>groups.map(setKey).sort().join('|');
const select=(xs,mask)=>xs.filter((x,i)=>mask&(1<<i));
const maskOf=xs=>(1<<xs.length)-1;
const vote=values=>values.includes(null)||new Set(values).size!==1?null:values[0];
function tally(votes){
 const count=x=>votes.filter(v=>v===x).length;
 return {yes:count(1),no:count(0),mixed:count(null)}
}
function response(rule,{yes,no}){
 for(const [value,forIt,against] of [[1,yes,no],[0,no,yes]]){
   if(forIt>against&&forIt>=rule.minimum&&(rule.opposition===null||against<=rule.opposition))return value
 }
 return null
}
let audits=0,worlds=0,eight=0,subsets=0,witnesses=0,questions=0;
function verifyPartition(t,blocks,rule){
 const n=blocks.length,total=maskOf(blocks),p=partitions(total);
 a.equal(p.length,bells[n]);a.equal(t.total,bells[n]);worlds+=p.length;if(n===8)eight++;
 const layers=Array.from({length:n},(_,extra)=>({extra,yes:0,no:0,withheld:0}));
 const scores=Array.from({length:total+1},(_,bits)=>vote(select(blocks,bits).map(x=>x.vote)));
 const base=response(rule,tally(blocks.map(b=>b.vote)));
 let min=Infinity,leastMixed=Infinity,found=false;
 for(const partition of p){
   const actual=tally(partition.map(mask=>scores[mask])),z=response(rule,actual);
   const extra=n-partition.length;
   if(z===1)layers[extra].yes++;else if(z===0)layers[extra].no++;else layers[extra].withheld++;
   if(z===base)continue;
   if(extra<min){min=extra;leastMixed=actual.mixed}
   else if(extra===min)leastMixed=Math.min(leastMixed,actual.mixed);
   if(t.witness&&t.witness.extra===extra&&t.witness.value===z&&t.witness.mixed===actual.mixed&&!found){
     const groups=partition.map(mask=>select(blocks,mask).flatMap(b=>b.members));
     if(partitionKey(groups)===partitionKey(t.witness.groups)){
       for(const k of ['yes','no','mixed'])a.equal(t.witness[k],actual[k]);
       found=true
     }
   }
 }
 a.equal(t.base,base);a.deepEqual(t.layers,layers);a.equal(t.robust,min===Infinity);
 if(t.robust)a.equal(t.witness,null);
 else {
   a(found,'No actual partition reproduces the witness.');a.equal(t.witness.extra,min);
   a.equal(t.witness.mixed,leastMixed);witnesses++
 }
}
// Restrict reports first, then rebuild their links. A deleted bridge can
// split a group, so slicing an existing grouping would be unsound.
function restrict(xs,unit,network){
 let bins=xs.map(x=>[x]);
 function touch(a,b){
   if(unit==='report')return false;
   if(a.roots.some(r=>b.roots.includes(r)))return true;
   if(unit==='origin')return false;
   return !network.edges.some(e=>e.flag==='unflagged'&&setKey([e.a,e.b])===setKey([a.channel,b.channel]))
 }
 outer:for(;;){
   for(let i=0;i<bins.length;i++)for(let j=0;j<i;j++){
     if(bins[i].some(x=>bins[j].some(y=>touch(x,y)))){
       bins[j]=bins[j].concat(bins[i]);bins.splice(i,1);continue outer
     }
   }
   return tally(bins.map(group=>vote(group.map(r=>r.vote))))
 }
}
function verifySupport(t,records,r,net,base){
 if(base===null){a.deepEqual(t,{minimal:[],necessary:[],sensitive:[]});return}
 const whole=maskOf(records),support=[];
 for(let mask=0;mask<=whole;mask++){
   if(response(r,restrict(select(records,mask),r.unit,net))===base)support.push(mask);
   subsets++
 }
 a(support.includes(whole));a(!support.includes(0));
 const channels=records.map(x=>x.channel);
 const all=support.filter(mask=>!support.some(sub=>sub!==mask&&(sub&mask)===sub));
 const intersection=support.reduce((x,y)=>x&y);
 a.deepEqual(t.necessary.slice().sort(),select(channels,intersection).sort());
 a.deepEqual(t.sensitive.slice().sort(),channels.filter((_,j)=>!support.includes(whole^(1<<j))).sort());
 a.deepEqual(t.minimal.map(setKey).sort(),all.map(mask=>setKey(select(channels,mask))).sort());
}
function audit(census){
 const x=P.audit(census),r=census.plan.winner.rule,net=census.plan.network,records=census.query.reports;
 const base=response(r,restrict(records,r.unit,net)),pooled=response(r,restrict(records,'guarded',net));
 a.equal(census.proposal,base);a.equal(x.pooled,pooled);a.equal(x.sameUnderGuard,base===pooled);
 verifySupport(x.support,records,r,net,base);verifyPartition(x.hidden,census.by[r.unit].blocks,r);
 const peers=census.plan.ranking.filter(z=>z.id!==census.plan.winner.id&&z.rule.unit===r.unit&&census.plan.peers.includes(z.id));
 if(!peers.length)a.equal(x.question,null);
 else{
  const options=[];
  for(let yes=0;yes<=8;yes++)for(let no=0;no<yes&&no+yes<=8;no++){
    const first=response(r,{yes,no}),second=response(peers[0].rule,{yes,no});
    if(first!==second)options.push({yes,no,a:first,b:second,left:census.plan.winner.id,right:peers[0].id})
  }
  options.sort((a,b)=>a.yes+a.no-b.yes-b.no||a.no-b.no);
  a.deepEqual(x.question,options[0]||null);if(x.question)questions++
 }
 audits++;return x
}
for(const key of Object.keys(C.experiments))for(const price of [2,4,6,20])audit(E.run(C.csv(key),price));
const source=E.run(C.csv('echo'),4);
function artificial(reports,rule,network=source.plan.network){
 const plan={winner:rule,ranking:[rule],peers:[rule.id],network};
 const query={reports},by=E.view(query,network);
 const proposal=response(rule.rule,by[rule.rule.unit]);
 return audit({plan,query,by,proposal})
}
const sample=(channel,vote,roots=[channel])=>({channel,vote,roots});
const ref=(unit,minimum=1,opposition=null)=>({id:'reference',rule:{unit,minimum,opposition}});
for(const v of [1,0]){
 const one=artificial([sample('A',v)],ref('report'));
 a.deepEqual(one.support,{minimal:[['A']],necessary:['A'],sensitive:['A']});
 a(one.hidden.robust&&one.hidden.total===1)
}
const mixed=[sample('A',1,['common']),sample('B',1),sample('C',0,['common'])];
const m=artificial(mixed,ref('origin'));
a.deepEqual(m.support.minimal,[['A'],['B']]);
a.deepEqual(m.support.necessary,[]);a.deepEqual(m.support.sensitive.slice().sort(),['A','B']);
const chain=[sample('A',1,['X']),sample('B',0,['X','Y']),sample('C',1,['Y']),sample('D',1)];
for(const r of source.plan.ranking){
 artificial(chain,r);
 artificial(mixed,r);
 const all='ABCDEFGH'.split('').map((s,i)=>sample(s,+(i>=3)));
 artificial(all,r);
 artificial(all.map((t,i)=>({...t,vote:+(i>=2)})),r);
 artificial(all.map(t=>({...t,vote:1-t.vote})),r)
}
a(eight>0);a(questions>0);
console.log('Evidence proofs. '+audits+' audits, '+subsets+' report subsets, '+worlds+' partitions, '+eight+' full 4,140-partition cases, '+witnesses+' minimal merge witnesses and '+questions+' separating tallies passed.');
