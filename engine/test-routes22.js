// Independent path oracle. Enumerate words of move positions, then replay
// them in the original environment. Recompute each destination's probe
// directly and distinguish the probe from a subsequent actual choice.
'use strict';
const a=require('node:assert/strict'),{Routes22:R,Discover22:D}=require(process.argv[2]||'./pari.js');
const seq=n=>Array.from({length:n},(_,i)=>i),copy=x=>JSON.parse(JSON.stringify(x));
const ids=xs=>xs.map(v=>v.id),sum=xs=>xs.reduce((s,v)=>s+v,0),best=xs=>Math.max(...xs.map(v=>v.now));
const lookup=(env,id)=>env.states.find(s=>s.id===id);
function later(env,move){
 const s=lookup(env,move.to);
 return s.moves.filter(m=>m.id===s.reference)[0].now
}
const pass=(m,c)=>!c||!c.terms.some(t=>t.op==='<='?m.levels[t.index]>t.cut:m.levels[t.index]<t.cut);
let models=0,words=0,probes=0,ties=0,cuts=0,branchTests=0,dead=0,summaries=0,refusals=0,trials=0;
const categories=new Set();
const deny=f=>{a.throws(f);refusals++};
const alphabet=[1,2,3].map(r=>{
 const w=[ [[]] ];
 for(let n=1;n<=5;n++)w.push(w[n-1].flatMap(t=>seq(r).map(j=>t.concat(j))));
 return w
});
function allPaths(m,from,h,book,c){
 const r=Math.max(...m.states.map(s=>s.moves.length)),rows=[];
 for(const word of alphabet[r-1][h]){
   let s=lookup(m,from),plain=true,protectedOnly=true,admit=true;
   const path=[from],steps=[],forecasts=[];
   for(const j of word){
     const u=s.moves[j];if(!u)break;
     const permitted=s.moves.filter(x=>pass(x,c));
     if(u.now<best(s.moves))plain=false;
     if(!pass(u,c))admit=false;
     if(!pass(u,c)||u.now<best(permitted))protectedOnly=false;
     steps.push(u);path.push(u.to);forecasts.push(later(m,u));s=lookup(m,u.to)
   }
   if(steps.length!==h)continue;
   words++;
   const id='R'+String(rows.length+1).padStart(3,'0');
   const now=steps.map(x=>x.now),values=[sum(now),...book.features.map((f,k)=>sum(steps.map(x=>x.levels[k])))];
   const breaches=forecasts.filter(v=>v<book.floor).length;
   rows.push({plan:{id,moves:ids(steps),path,now,values,breaches,terminal:forecasts[h-1]},plain,protectedOnly,admit})
 }
 return rows
}
function summary(rs){
 summaries++;
 if(!rs.length)return null;
 const ps=rs.map(r=>r.plan),totals=ps.map(p=>p.values[0]).sort((x,y)=>x-y);
 const breaks=ps.map(p=>p.breaches).sort((x,y)=>x-y);
 const choose=v=>ids(ps.filter(p=>sum(p.now)===v));
 return {n:totals.length,min:totals[0],max:totals.at(-1),least:breaks[0],most:breaks.at(-1),best:choose(totals.at(-1)),worst:choose(totals[0])}
}
function inspect(m,b,c,h,full=false){
 const input=copy(m),book=copy(b),guard=copy(c),g=R.graph(m,b);models++;
 a.deepEqual(R.parse(m,b),m);a.equal(g.start,m.start);a.deepEqual(g.features,b.features);
 a.equal(g.target,b.target);a.equal(g.floor,b.floor);a.deepEqual(ids(g.states),ids(m.states));
 const errors=[],blocks=[],differences=[],ranges=[];
 for(const s of m.states){
   const list=R.moves(g,s.id);a.deepEqual(ids(list),ids(s.moves));
   for(const u of s.moves){
     const predicted=pass(u,c),forecast=later(m,u),meets=forecast>=b.floor;
     const v=list.find(t=>t.id===u.id);
     a.deepEqual(v,{...u,from:s.id,reference:lookup(m,u.to).reference,later:forecast,meets});probes++;
     if(c&&predicted!==meets)errors.push({state:s.id,move:u.id,predicted,later:forecast});
     if(c&&!predicted)cuts++
   }
   const ok=s.moves.filter(u=>pass(u,c)),choice=ms=>ids(ms.filter(u=>u.now===best(ms)));
   if(!ok.length)blocks.push(s.id);
   const desire=choice(s.moves),revised=choice(ok);
   if(desire.length>1||revised.length>1)ties++;
   if(desire.some(x=>!revised.includes(x)))differences.push({id:s.id,desire,revised});
   const roots=allPaths(m,s.id,h,b,c),paths=roots.map(x=>x.plan);
   const plain=roots.filter(x=>x.plain),safe=roots.filter(x=>x.admit),protectedOnly=roots.filter(x=>x.protectedOnly);
   const refs=R.plans(g,s.id,h);
   a.deepEqual(refs,paths);
   a.deepEqual(ids(R.qualify(g,refs,null,true)),ids(plain.map(t=>t.plan)));
   a.deepEqual(ids(R.qualify(g,refs,c,false)),ids(safe.map(t=>t.plan)));
   a.deepEqual(ids(R.qualify(g,refs,c,true)),ids(protectedOnly.map(t=>t.plan)));
   a.deepEqual(R.summary(refs),summary(roots));
   if(full){
     const panel=R.panel(g,s.id,h,c);
     a.deepEqual(panel.paths,paths);a.deepEqual(panel.immediate,desire);
     a.deepEqual(panel.revised,c?revised:null);
     a.deepEqual(panel.allowed,c?ids(safe.map(x=>x.plan)):[]);
     const hs=seq(5).map(t=>{
       const ps=t+1===h?roots:allPaths(m,s.id,t+1,b,c);
       branchTests++;
       return {turns:t+1,from:s.id,short:summary(ps.filter(x=>x.plain)),long:summary(ps),
         protectedShort:c?summary(ps.filter(x=>x.protectedOnly)):null,protectedLong:c?summary(ps.filter(x=>x.admit)):null}
     });
     a.deepEqual(panel.horizons,hs);
     for(const k of ['from','short','long','protectedShort','protectedLong'])a.deepEqual(panel[k],hs[h-1][k])
   }
   if(!c)continue;
   const old=summary(plain),revisedPlans=summary(protectedOnly);
   if(!revisedPlans)dead++;
   const range=xs=>xs?[xs.min,xs.max]:null,loss=xs=>xs?[xs.least,xs.most]:null;
   // Universal comparisons over the full cross product of tied policies.
   const all=(fn)=>protectedOnly.length>0&&protectedOnly.every(y=>plain.every(x=>fn(y.plan,x.plan)));
   const scoreBetter=all((y,x)=>sum(y.now)>sum(x.now)),fewerBreaks=all((y,x)=>y.breaches<x.breaches);
   const preserved=all((y,x)=>sum(y.now)>=sum(x.now)&&y.breaches<=x.breaches);
   const improved=scoreBetter||fewerBreaks;
   if(!preserved&&improved)categories.add('crossed');
   ranges.push({state:s.id,old:range(old),next:range(revisedPlans),oldBreaks:loss(old),nextBreaks:loss(revisedPlans),preserved,improved})
 }
 if(c){
   const expected={errors,blocks,differences,trials:ranges,noLoss:ranges.every(x=>x.preserved),gain:ranges.some(x=>x.improved)};
   const report=R.investigate(g,c,h);a.deepEqual(report,expected);trials+=ranges.length;
   categories.add(report.noLoss?'kept':'loss');
   if(report.gain&&report.noLoss)categories.add('strict');
   if(report.errors.length)categories.add('mistake');
   if(report.blocks.length)categories.add('blocked')
 }
 a.deepEqual(m,input);a.deepEqual(b,book);a.deepEqual(c,guard)
}
const lower={features:['Stock'],target:'Open',floor:50,records:[
 {id:'L',phase:'learn',levels:[49],later:49},
 {id:'H',phase:'learn',levels:[50],later:50}]};
const c=D.run(lower).candidates[0];a.equal(c.terms.length,1);a.equal(c.terms[0].cut,50);a.equal(c.terms[0].op,'>=');
const bit=(n,k)=>(n>>k)&1;
// All 4096 systems with 2 states, 2 named moves per state, binary edges,
// current scores and measurements on either side of inclusive thresholds.
for(let n=0;n<4096;n++){
 const states=['Left','Right'].map((id,i)=>({id,reference:i?'Wait':'Go',moves:['Go','Wait'].map((name,j)=>{
   const k=i*2+j;
   return {id:name,to:bit(n,k)?'Right':'Left',now:49+bit(n,4+k),levels:[49+bit(n,8+k)]}
 })}));
 inspect({id:'Binary',states,start:'Left'},lower,c,1+(n%3),n%127===0)
}
// The reference move can differ from both the next actual move and the
// optimal move at the destination. The last destination is probed too.
const service={id:'Service',start:'Full',states:[
 {id:'Full',reference:'Slow',moves:[{id:'Fast',to:'Empty',now:9,levels:[0]},{id:'Slow',to:'Full',now:6,levels:[100]}]},
 {id:'Empty',reference:'Repair',moves:[{id:'Start',to:'Full',now:3,levels:[99]},{id:'Repair',to:'Full',now:0,levels:[99]}]}
]};
const low={...lower,floor:6},g=R.graph(service,low);
const trial=R.panel(g,'Full',2,c);
a.equal(trial.paths[0].breaches,1);a.equal(trial.paths[0].terminal,6);a.deepEqual(trial.paths[0].now,[9,3]);
a.equal(R.plans(g,'Full',1)[0].terminal,0);
for(const bound of [0,1,6,7,100])for(const turns of seq(5))inspect(service,{...low,floor:bound},c,turns+1,true);
inspect(service,low,null,5,true);
// Improvement in all starting states needs the right horizon. Repair
// consumes a full turn. The two-turn comparison fails from Empty even
// though the three-turn comparison succeeds from both starting states.
const restored=copy(service);
restored.states[0].moves[0].now=8;restored.states[1].moves[0].now=0;
const rebound=R.graph(restored,low);
for(const h of [2,3])inspect(restored,low,c,h,true);
a(!R.investigate(rebound,c,2).noLoss);
a(R.investigate(rebound,c,3).noLoss&&R.investigate(rebound,c,3).gain);

// A locally admitted move can force the next state into a dead end.
// R.panel.revised reports the local choice, while the complete guarded
// horizon correctly withholds a policy if that choice cannot continue.
const deadEnd=copy(service);deadEnd.states[0].moves[0].levels=[100];
deadEnd.states[1].moves.forEach(x=>x.levels=[0]);
inspect(deadEnd,low,c,2,true);
const fail=R.panel(R.graph(deadEnd,low),'Full',2,c);
a.deepEqual(fail.revised,['Fast']);a.equal(fail.protectedShort,null);a(fail.protectedLong);
const multi={features:['A','B','C','D','E'],target:'Outcome',floor:50,records:[
 {id:'Pass',phase:'learn',levels:[5,50,1,2,3],later:50},
 {id:'Small',phase:'learn',levels:[4,50,1,2,3],later:49},
 {id:'Large',phase:'learn',levels:[5,51,1,2,3],later:49}]};
const cm=D.run(multi).candidates[0];a.deepEqual(cm.terms.map(t=>t.op),['>=','<=']);
const large={id:'constructor',start:'S0',states:seq(8).map(i=>({id:'S'+i,reference:'Stop',moves:['Stop','Go','valueOf'].map((id,j)=>({id,to:'S'+((i+2*j+1)%8),now:[i%2?100:0,50,50][j],levels:[i%2?5:4,[50,51,49][j],100,0,99]}))}))};
inspect(large,multi,cm,5,true);
const m=R.panel(R.graph(large,multi),'S0',5,cm);a.equal(m.paths.length,243);a.equal(m.paths.at(-1).id,'R243');
const varied=copy(large);varied.states.forEach((s,i)=>s.moves.length=i%3+1);inspect(varied,multi,cm,5,true);
a.equal(R.parse(null,lower),null);a.equal(R.summary([]),null);deny(()=>R.graph(null,lower));
for(const h of [0,6,1.5,-1,null,NaN,'2',true]){
 deny(()=>R.plans(g,'Full',h));deny(()=>R.investigate(g,c,h));deny(()=>R.panel(g,'Full',h))
}
for(const id of ['Missing',null,'constructor']){deny(()=>R.moves(g,id));deny(()=>R.plans(g,id,2))}
for(const f of [x=>x.id='',x=>x.states=[],x=>x.states=Array(2),x=>x.states=Array(9).fill(x.states[0]),x=>x.start='X',x=>x.states[1].id='Full',x=>x.extra=1,x=>x.states[0].reference='Missing',x=>x.states[0].moves=[],x=>x.states[0].moves=Array(1),x=>x.states[0].moves.push(...x.states[0].moves),x=>x.states[0].moves[1].id='Fast',x=>x.states[0].moves[0].to='Missing',x=>x.states[0].moves[0].more=3]){
 const x=copy(service);f(x);deny(()=>R.graph(x,low))
}
for(const n of [null,Infinity,NaN,-1,101,2.25,'1',true]){
 const x=copy(service);x.states[1].moves[0].now=n;deny(()=>R.graph(x,low));
 const y=copy(service);y.states[0].moves[1].levels=[n];deny(()=>R.graph(y,low))
}
for(const v of [[],[2,3],Array(1),null,'']){const x=copy(service);x.states[0].moves[0].levels=v;deny(()=>R.graph(x,low))}
a(cuts&&dead&&ties&&['kept','loss','strict','mistake','blocked','crossed'].every(x=>categories.has(x)));
console.log('Routes22 passed. '+models+' systems, '+words+' trajectories, '+probes+' destination probes, '+summaries+' score checks, '+ties+' local ties, '+dead+' unavailable guarded policies, '+trials+' start comparisons, '+branchTests+' horizons, '+refusals+' refusals.');
