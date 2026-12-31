// Independent oracles for decisions in named contexts. Certificate tests
// enumerate all deletions, including the empty and tied-action cases.
'use strict';
const a=require('node:assert/strict'),{Scene21:C,Reason21:R}=require(process.argv[2]||'./pari.js');
const seq=n=>Array.from({length:n},(_,i)=>i),subsets=xs=>xs.reduce((q,x)=>q.concat(q.map(t=>t.concat(x))),[[]]);
const clone=x=>JSON.parse(JSON.stringify(x)),ids=xs=>xs.map(x=>x.id);
const eq=(xs,ys)=>a.deepEqual(xs.slice().sort(),ys.slice().sort());
const sum=xs=>xs.reduce((x,y)=>x+y,0),unique=xs=>[...new Set(xs)];
const minimal=(ns,p)=>p(ns)&&ns.every(n=>!p(ns.filter(x=>x!==n)));
const kinds=['choice','result','contrast','account'];
const pick=(s,w,f)=>w.bits[ids(s.features).indexOf(f)],word=(s,w,ns)=>ns.map(n=>pick(s,w,n)).join('');
const get=(s,id)=>s.worlds.find(w=>w.id===id),cost=(s,ns)=>sum(ns.map(n=>s.features.find(f=>f.id===n).cost));
const outcome=(s,w,action)=>w.results[s.actions.indexOf(action)];
const score=(s,g,w,action)=>g.scores[s.outcomes.indexOf(outcome(s,w,action))];
const pays=(s,g,w)=>s.actions.map(x=>score(s,g,w,x));
const best=(s,g,w)=>s.actions.filter(x=>s.actions.every(y=>score(s,g,w,x)>=score(s,g,w,y)));
const common=(s,g,rows)=>s.actions.filter(x=>rows.every(w=>best(s,g,w).includes(x)));
const total=(s,g,rows)=>Math.max(...s.actions.map(x=>sum(rows.map(w=>w.weight*score(s,g,w,x)))));
let pairs=0,calls=0,certs=0,definitions=0,patterns=0,events=0,collisions=0,blocks=0,purposes=0,refusals=0,examples=0;
const statuses=new Set(),verdicts=new Set();
function checkClasses(s,g,rows){
 const z=R.classes(s,rows,g);
 a.deepEqual(z.worlds,rows.map(w=>({id:w.id,results:w.results,pay:pays(s,g,w),best:best(s,g,w)})));
 a.deepEqual(z.partitions.map(p=>p.name),['Descriptions','Outcomes','Score differences','Best actions']);
 const sig=[w=>w.bits,w=>w.results,w=>pays(s,g,w).map(v=>v-score(s,g,w,s.actions[0])),w=>best(s,g,w)];
 for(const [i,p] of z.partitions.entries()){
   eq(p.groups.flatMap(x=>x.ids),ids(rows));
   for(const gr of p.groups){
     a(gr.ids.length);
     for(const id of gr.ids)a.deepEqual(gr.label,sig[i](get(s,id)))
   }
 }
 for(const [i,w] of rows.entries())for(const v of rows.slice(i+1)){
   const same=(x,y)=>x.length===y.length&&x.every((t,i)=>t===y[i]);
   const answer=[w.bits===v.bits,same(w.results,v.results),
      s.actions.every(x=>s.actions.every(y=>score(s,g,w,x)-score(s,g,w,y)===score(s,g,v,x)-score(s,g,v,y))),
      same(best(s,g,w),best(s,g,v))];
   a.deepEqual(z.partitions.map(p=>p.groups.some(gr=>gr.ids.includes(w.id)&&gr.ids.includes(v.id))),answer);
   pairs++
 }
}
function respond(s,rows,g,r){
 const focus=get(s,r.world),z=R.response(s,rows,g,r),names=ids(s.features);
 const source=w=>+pick(s,w,r.literal),trueClaim=(w,c)=>+pick(s,w,c.id)===c.bit;
 const possible=rows.filter(w=>r.claims.every(c=>trueClaim(w,c)));
 const falseClaims=r.claims.filter(c=>!trueClaim(focus,c));
 const included=rows.indexOf(focus)>=0,valid=included&&!falseClaims.length;
 const order=w=>Math.sign(score(s,g,w,r.action)-score(s,g,w,r.rival));
 const fact=w=>outcome(s,w,r.action),alt=w=>outcome(s,w,r.rival);
 const actual={choice:best(s,g,focus),result:fact(focus),contrast:order(focus),account:[fact(focus),alt(focus)]};
 function responses(ws){
   const actions=common(s,g,ws);
   const fixed=fn=>new Set(ws.map(fn)).size===1;
   return {literal:fixed(source),choice:!!actions.length,actions,result:fixed(fact),contrast:fixed(order),account:fixed(fact)&&fixed(alt)}
 }
 const now=valid?responses(possible):null,root=included?responses(rows):null;
 const status=!included?'outside':falseClaims.length?'false':root[r.kind]?'already':now[r.kind]?'answered':now.literal?'off-topic':'incomplete';
 a.equal(z.truthful,!falseClaims.length);a.equal(z.eligible,included);a.equal(z.valid,valid);a.equal(z.goal,g.id);
 a.deepEqual(z.falseClaims,falseClaims);a.deepEqual(z.channel,ids(possible));a.equal(z.literalValue,source(focus));
 a.deepEqual(z.focus,{results:focus.results,pay:pays(s,g,focus),best:actual.choice});
 a.equal(z.status,status);a.deepEqual(z.now,now);a.deepEqual(z.root,root);
 a.deepEqual(z.details.map(t=>t.test),kinds);
 for(const t of z.details){
   a.deepEqual(t.actual,actual[t.test]);a.equal(t.answered,valid?now[t.test]:null);
   const pair=valid&&possible.find(w=>!responses([focus,w])[t.test]);
   a.equal(t.witness,pair?pair.id:null)
 }
 // A key must remove every rival account. For choice it must remove
 // every world excluding at least one particular winner at the focus.
 function verifySupports(ws,allowed,got,enabled){
   if(!enabled){a.deepEqual(got,[]);return}
   const rival={result:w=>fact(w)!==fact(focus),contrast:w=>order(w)!==order(focus),account:w=>fact(w)!==fact(focus)||alt(w)!==alt(focus)};
   const exclusions=r.kind==='choice'?actual.choice.map(x=>ws.filter(w=>!best(s,g,w).includes(x))):[ws.filter(rival[r.kind])];
   const hit=ns=>exclusions.some(bad=>bad.every(w=>ns.some(n=>pick(s,w,n)!==pick(s,focus,n))));
   const all=subsets(allowed),expect=all.filter(ns=>minimal(ns,hit));
   patterns+=all.length;
   eq(got.map(x=>ids(x.facts).join(',')),expect.map(ns=>ns.join(',')));
   let prev=-1;
   for(const x of got){
     const ns=ids(x.facts);
     a.equal(x.cost,cost(s,ns));a(x.cost>=prev);prev=x.cost;
     a(x.facts.every(c=>trueClaim(focus,c)));
     const rest=ws.filter(w=>x.facts.every(c=>trueClaim(w,c)));
     a.deepEqual(x.actions,common(s,g,rest));certs++
   }
 }
 verifySupports(rows,names,z.supports,included);
 verifySupports(possible,names.filter(n=>!ids(r.claims).includes(n)),z.extra,valid);
 if(valid&&!now[r.kind]){
   const block=z.block.map(x=>get(s,x.id));
   a(block.includes(focus));a(block.every(w=>possible.includes(w)));a(!responses(block)[r.kind]);
   for(const w of block)if(w!==focus)a(responses(block.filter(t=>t!==w))[r.kind]);
   a.deepEqual(z.block,block.map(w=>({id:w.id,bits:w.bits,results:w.results,best:best(s,g,w)})));
   blocks++
 }else a.equal(z.block,null);
 calls++;statuses.add(z.status);return z
}
function infer(s,g,seen,action){
 const z=R.induction(s,g,seen,action),early=seen.map(id=>get(s,id)),late=s.worlds.filter(w=>!seen.includes(w.id));
 const label=w=>+best(s,g,w).includes(action);
 const differences=early.flatMap((w,i)=>early.slice(i+1).filter(v=>label(w)!==label(v)).map(v=>[w,v]));
 const impossible=differences.some(([w,v])=>w.bits===v.bits);
 a.equal(z.controlled,differences.length>0);a.equal(!!z.collision,impossible);
 a.equal(z.action,action);a.equal(z.goal,g.id);a.deepEqual(z.remaining,ids(late));
 a.deepEqual(z.tags,early.map(w=>({id:w.id,bits:w.bits,results:w.results,pay:pays(s,g,w),label:label(w)})));
 if(impossible){
   const [w,v]=z.collision.map(id=>get(s,id));
   a(early.includes(w)&&early.includes(v));a.equal(w.bits,v.bits);a.notEqual(label(w),label(v));collisions++
 }
 const all=subsets(ids(s.features));
 const hit=ns=>differences.length>0&&differences.every(([w,v])=>ns.some(n=>pick(s,w,n)!==pick(s,v,n)));
 const expect=all.filter(ns=>minimal(ns,hit));patterns+=all.length;
 eq(z.definitions.map(d=>d.features.join()),expect.map(ns=>ns.join()));
 let prev=-1;
 for(const d of z.definitions){
   const q=w=>word(s,w,d.features);
   a.equal(d.cost,cost(s,d.features));a(d.cost>=prev);prev=d.cost;
   eq(d.ones,unique(early.filter(label).map(q)));eq(d.zeros,unique(early.filter(w=>!label(w)).map(q)));
   const expected=late.map(w=>{
     const ref=early.find(v=>q(v)===q(w));
     return {id:w.id,bits:q(w),predicted:ref?label(ref):null,actual:label(w)}
   });
   const failure=ids(expected.filter(v=>v.predicted!==null&&v.predicted!==v.actual)),unknown=ids(expected.filter(v=>v.predicted===null));
   a.deepEqual(d.predictions,expected);a.deepEqual(d.failure,failure);a.deepEqual(d.unknown,unknown);
   a.equal(d.status,!late.length?'untested':failure.length?'refuted':unknown.length?'partial':'survived');
   verdicts.add(d.status);definitions++
 }
 // Swapping later results can change the score but never the chosen rules.
 const revised=clone(s);
 for(const w of revised.worlds)if(!seen.includes(w.id))w.results.reverse();
 const frozen=r=>r.definitions.map(({features,cost,ones,zeros,predictions})=>[features,cost,ones,zeros,predictions.map(p=>p.predicted)]);
 a.deepEqual(frozen(R.induction(revised,g,seen,action)),frozen(z));
 return z
}
function motives(s,demos){
 const result=R.purpose(s,demos);purposes++;
 const good=(g,t)=>best(s,g,get(s,t.world)).includes(t.action);
 const valid=ds=>s.goals.filter(g=>ds.every(t=>good(g,t)));
 const compatible=valid(demos);a.deepEqual(result.compatible,ids(compatible));
 a.deepEqual(result.evidence,demos.map((d,i)=>({...d,remaining:ids(valid(demos.slice(0,i+1)))})));
 const rows=s.worlds.map(w=>({id:w.id,best:s.goals.map(g=>({goal:g.id,actions:best(s,g,w)}))}));
 a.deepEqual(result.rows,rows);
 const pairs=compatible.flatMap((g,i)=>compatible.slice(i+1).map(t=>[g,t]));
 const misses=(w,x,y)=>best(s,x,w).filter(t=>!best(s,y,w).includes(t));
 const different=(w,x,y)=>misses(w,x,y).length||misses(w,y,x).length;
 const disjoint=(w,x,y)=>misses(w,x,y).length===best(s,x,w).length;
 const indistinguishable=pairs.filter(([x,y])=>s.worlds.every(w=>!different(w,x,y)));
 a.deepEqual(result.indistinguishable,indistinguishable.map(ids));
 eq(result.contexts.map(c=>c.world),ids(s.worlds));
 let rank=Infinity;
 for(const c of result.contexts){
   const w=get(s,c.world);
   a.deepEqual(c.options,rows.find(r=>r.id===w.id).best.filter(x=>ids(compatible).includes(x.goal)));
   a.deepEqual(c.forced,pairs.filter(pair=>disjoint(w,...pair)).map(ids));
   a.deepEqual(c.possible,pairs.filter(pair=>different(w,...pair)).map(ids));
   const k=c.forced.length*(pairs.length+1)+c.possible.length;a(k<=rank);rank=k
 }
 return result
}
function trace(s,g,steps){
 const z=C.trace(s,g.id,1,steps);
 const fits=es=>s.worlds.filter(w=>es.every(e=>e.kind==='goal'||(e.kind==='see'?+pick(s,w,e.feature)===e.bit:outcome(s,w,e.action)===e.outcome)));
 function check(prefix,t){
   const ws=fits(prefix),goal=s.goals.find(t=>t.id===(prefix.filter(x=>x.kind==='goal').at(-1)?.goal||g.id));
   if(!ws.length){a.equal(t,null);return null}
   a.equal(t.goal,goal.id);a.deepEqual(t.worlds,ids(ws));a.equal(t.weight,sum(ws.map(w=>w.weight)));
   const base=total(s,goal,ws),perfect=sum(ws.map(w=>w.weight*Math.max(...pays(s,goal,w))));
   a.equal(t.base,base);a.equal(t.perfect,perfect);
   const values=s.features.map(f=>{
     const groups=[0,1].map(b=>ws.filter(w=>+pick(s,w,f.id)===b));
     const gross=sum(groups.map(rs=>total(s,goal,rs)))-base,net=gross-t.weight*f.cost;
     return {id:f.id,gross,net,gain:net}
   });
   a.deepEqual(t.values,values);
   const gain=Math.max(0,...values.map(v=>v.gain));a.equal(t.gain,gain);
   a.equal(t.ask,gain?values.find(v=>v.gain===gain).id:null);
   return values
 }
 a.equal(z.history.length,steps.length);a.deepEqual(ids(z.rows),ids(fits(steps)));
 a.equal(z.goal,steps.filter(x=>x.kind==='goal').at(-1)?.goal||g.id);
 for(const [i,h] of z.history.entries()){
   a.deepEqual(h.event,steps[i]);events++;
   const before=check(steps.slice(0,i),h.before),after=check(steps.slice(0,i+1),h.after);
   a.deepEqual(h.emerged,after?ids(after.filter((v,i)=>v.gross>0&&before[i].gross===0)):[])
 }
 if(!z.rows.length){
   a(z.core.every(e=>steps.includes(e)&&e.kind!=='goal'));a.equal(fits(z.core).length,0);
   for(const [i] of z.core.entries())a(fits(z.core.filter((_,j)=>i!==j)).length)
 }else a.deepEqual(z.core,[]);
 return z
}
let seed=71;
const rnd=n=>{seed=seed*48271%2147483647;return seed%n};
const any=xs=>xs[rnd(xs.length)];
function exercise(raw,preset=false){
 const s=C.parse(raw),old=clone(s),names=ids(s.features),possible=C.events(s);
 a.deepEqual(s,raw);examples++;
 for(const g of s.goals){
   const rows=s.worlds.filter((_,i)=>i%3!==1);
   checkClasses(s,g,s.worlds);
   if(preset)checkClasses(s,g,rows);
   const frame=C.project(s,g.id,rows,2);
   const expected=rows.map(w=>({id:w.id,weight:w.weight,bits:w.bits,pay:pays(s,g,w)}));
   a.deepEqual(frame,{worlds:expected,features:s.features,actions:s.actions,depth:2});
   const reconstructed=C.parse(C.fromFrame(frame));
   a.deepEqual(C.project(reconstructed,'Imported',reconstructed.worlds,2),frame);
   for(const kind of kinds){
     const w=any(s.worlds),action=any(s.actions),rival=any(s.actions.filter(x=>x!==action));
     const literal=any(names);
     const claims=names.filter(n=>rnd(3)===0).map(id=>({id,bit:+pick(s,w,id)}));
     const r={kind,world:w.id,action,rival,literal,claims};
     respond(s,s.worlds,g,r);
     respond(s,rows,g,{...r,claims:[{id:literal,bit:+pick(s,w,literal)}]});
     if(preset){
       respond(s,s.worlds,g,{...r,claims:[]});
       respond(s,s.worlds,g,{...r,claims:[{id:literal,bit:1-(+pick(s,w,literal))}]});
       respond(s,[],g,r)
     }
   }
   infer(s,g,ids(rows),any(s.actions));
   if(preset)for(const action of s.actions){
     infer(s,g,ids(s.worlds),action);
     infer(s,g,ids(s.worlds.slice(0,2)),action);
     infer(s,g,[],action)
   }
 }
 const f=names[0],see=bit=>({kind:'see',feature:f,bit}),change={kind:'goal',goal:any(s.goals).id};
 const ex=possible.find(e=>e.kind==='experience');
 trace(s,s.goals[0],[see(0),change,see(1),ex,see(0),change]);
 if(preset){
   for(const event of possible)trace(s,s.goals[0],[event]);
   trace(s,s.goals[0],[ex,change,ex]);
 }
 trace(s,any(s.goals),seq(4).map(()=>any(possible)));
 motives(s,[]);motives(s,seq(5).map(()=>({world:any(s.worlds).id,action:any(s.actions)})));
 a.deepEqual(s,old)
}
for(const key of Object.keys(C.modes))exercise(C.example(key),true);
// Triples whose pairs all share a winner challenge pairwise certificates.
const triad=C.example('triad');
const tri=respond(triad,triad.worlds,triad.goals[0],{kind:'choice',world:'W0',literal:'Same',action:'A',rival:'B',claims:[{id:'Same',bit:0}]});
a.equal(tri.block.length,3);a.equal(tri.details[0].witness,null);a.deepEqual(tri.extra,[]);
const bridges=C.example(),responses=bridges.goals.map(g=>respond(bridges,bridges.worlds,g,
 {world:'W11',literal:'EastFast',action:'East',rival:'West',kind:'choice',claims:[{id:'EastFast',bit:1}]}));
a.deepEqual(responses.map(t=>t.status),['answered','off-topic']);
const signal=C.example('signal');
const opened=trace(signal,signal.goals[0],[{kind:'see',feature:'North',bit:1}]);
a.deepEqual(opened.history[0].emerged,['South']);
a.deepEqual(motives(bridges,[{world:'W11',action:'East'}]).compatible,['Courier','Archivist']);
a.deepEqual(motives(bridges,[{world:'W11',action:'East'},{world:'W01',action:'East'}]).compatible,['Archivist']);
a.deepEqual(motives(bridges,[{world:'W11',action:'West'}]).compatible,[]);
const duplicate=clone(bridges);duplicate.goals.push({id:'Alias',scores:bridges.goals[0].scores.map(x=>x+500)});
a.deepEqual(motives(duplicate,[]).indistinguishable,[['Courier','Alias']]);
const shift=C.example('signal');shift.worlds.push({...clone(shift.worlds[0]),id:'Wextra',results:shift.worlds[1].results});
const f1=infer(shift,shift.goals[0],['W00','W01','W10'],'Match');
a(f1.definitions.some(k=>k.unknown.length||k.failure.length));
a(infer(shift,shift.goals[0],ids(shift.worlds),'Match').collision);
function synthetic(n,k,b,c){
 const actions=seq(b).map(i=>'Act'+i),outcomes=seq(7).map(i=>'Result'+i);
 const features=seq(k).map(i=>({id:i?'F'+i:'toString',cost:rnd(6)}));
 const worlds=seq(n).map(i=>({id:'W'+i,bits:seq(k).map(()=>rnd(2)).join(''),weight:1+rnd(10),results:actions.map(()=>any(outcomes))}));
 const goals=seq(c).map(i=>({id:'Goal'+i,scores:outcomes.map(()=>rnd(9)-4)}));
 return {id:'Case',features,worlds,goals,actions,outcomes}
}
for(let i=0;i<72;i++)exercise(synthetic(1+rnd(11),1+rnd(5),2+rnd(5),1+rnd(4)));
exercise(synthetic(32,8,6,6));
const deny=f=>{a.throws(f);refusals++};
for(const patch of [{goals:[]},{features:[]},{actions:[]},{outcomes:[]},{id:'9bad'},{worlds:[]},{extra:false},
 {goals:bridges.goals.concat(bridges.goals)},{outcomes:['Foo','Foo']},{goals:[{id:'X',scores:[1,2]}]},
 {goals:[{id:'X',scores:[1,2,3,-10001]}]}])deny(()=>C.parse({...bridges,...patch}));
for(const patch of [{results:['SlowWet','Lost']},{results:['SlowWet']},{bits:'0'},{weight:-1},{name:'bad'},{id:'W01'}]){
 const s=clone(bridges);Object.assign(s.worlds[0],patch);deny(()=>C.parse(s))
}
for(const e of [null,{}, {kind:'goal',goal:'Lost'},{kind:'see',feature:'EastFast',bit:'0'},{kind:'see',feature:'Fast',bit:0},
 {kind:'experience',action:'East',outcome:'Missing'},{kind:'experience',action:'Lost',outcome:'FastDry'}])
 deny(()=>C.trace(bridges,'Courier',1,[e]));
deny(()=>C.trace(bridges,'Unknown',2,[]));deny(()=>C.trace(bridges,'Courier',1,Array(25).fill(C.events(bridges)[0])));
deny(()=>C.trace(bridges,'Courier',5,[]));deny(()=>C.example('constructor'));
eq([...statuses],['already','outside','false','answered','off-topic','incomplete']);
eq([...verdicts],['partial','survived','refuted','untested']);
console.log('Reason21 passed. '+examples+' scenes, '+pairs+' classification pairs, '+calls+' requests, '+certs+' certificates, '+blocks+' obstructions, '+patterns+' subsets, '+definitions+' frozen definitions, '+collisions+' conflicts, '+events+' context steps, '+purposes+' motive panels and '+refusals+' refusals.');
