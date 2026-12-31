'use strict';
const fs=require('node:fs'),a=require('node:assert/strict'),path=require('node:path');
const engine=path.resolve(__dirname,process.argv[2]||'pari.js');
const {Purpose22:K,Cases22:C,Discover22:D,Sign22:G,Joint22:J,Forum22:F,Significance21:S}=require(engine);
const home=path.resolve(__dirname,process.argv[3]||'../purposes'),read=f=>fs.readFileSync(path.join(home,f),'utf8'),json=f=>JSON.parse(read(f));
const lines=read('decisions.csv').trimEnd().split('\n');
a.equal(lines.shift(),'id,generation,learn,check,status,licensed,location,horizon,desired,advised,plans,greedyLow,greedyHigh,guardedGreedyLow,guardedGreedyHigh,bestOverall,bestGuarded,community,sharedPurposes,forum,steps');
a.equal(lines.length,25);
const cases={},copy=x=>JSON.parse(JSON.stringify(x));
let routes=0,denied=0,agreements=0,forms=0;
const reject=f=>{a.throws(f);denied++};
const obey=(rule,levels)=>rule.terms.every(t=>t.op==='>='?levels[t.index]>=t.cut:levels[t.index]<=t.cut);
// Reconstruct each schedule's current and later service, measurements
// and admissibility using only the original transition table and a rule.
function auditPaths(d){
 const p=d.plans,env=d.input.initial.environment;
 if(!env){a.equal(p,null);a.equal(d.joint,null);return}
 const table=new Map(env.states.map(q=>[q.id,q]));
 const rule=d.review.rules.find(c=>c.id===d.examined);
 const allowed=[],short=[],guardedShort=[],visited=new Set(),offers=[];
 for(const x of p.paths){
   const totals=Array(d.discovery.input.features.length+1).fill(0),actual=[d.location],riders=[];
   let misses=0,later=null,greedy=true,allowedAll=!!rule,greedySafe=!!rule;
   a.equal(x.moves.length,d.horizon);
   const signature=x.moves.join('/');a(!visited.has(signature));visited.add(signature);
   for(const id of x.moves){
     const next=table.get(actual.at(-1)).moves,move=next.find(q=>q.id===id);a(move);
     const to=table.get(move.to);
     actual.push(to.id);riders.push(move.now);
     later=to.moves.find(q=>q.id===to.reference).now;
     misses+=Number(later<d.discovery.input.floor);
     [move.now,...move.levels].forEach((n,i)=>totals[i]+=n);
     if(next.some(q=>q.now>move.now))greedy=false;
     if(!rule||!obey(rule,move.levels))allowedAll=false;
     if(rule&&next.some(q=>obey(rule,q.levels)&&q.now>move.now))greedySafe=false
   }
   a.equal(misses,x.breaches);a.equal(x.terminal,later);a.deepEqual(totals,x.values);
   a.deepEqual(riders,x.now);a.deepEqual(actual,x.path);
   if(greedy)short.push(x);
   if(allowedAll){allowed.push(x.id);if(greedySafe)guardedShort.push(x)}
   if(!d.community.guarded||d.review.licensed.length&&allowedAll)
     offers.push({id:x.id,pay:d.community.metrics.map(k=>totals[k])});
   routes++
 }
 const count=(state,h)=>h?table.get(state).moves.reduce((n,t)=>n+count(t.to,h-1),0):1;
 a.equal(visited.size,count(d.location,d.horizon));
 a.deepEqual(allowed,p.allowed);
 function range(rows,observed){
   if(!rows.length)return a.equal(observed,null);
   const t=rows.map(x=>x.values[0]);
   a.equal(observed.n,rows.length);a.equal(observed.min,Math.min(...t));a.equal(observed.max,Math.max(...t))
 }
 range(short,p.short);range(p.paths,p.long);range(guardedShort,p.protectedShort);range(p.paths.filter(x=>allowed.includes(x.id)),p.protectedLong);
 if(!offers.length)return a.equal(d.joint,null);
 a.deepEqual(d.joint.input.plans,offers);a(J.verify(d.joint));
 // A proposed guarantee must be feasible and have no strict improvement
 // for any party that preserves the others' scores.
 const accepted=offers.filter(x=>x.pay.every((t,i)=>t>=d.community.floors[i])&&
   !offers.some(y=>y.pay.every((v,i)=>v>=x.pay[i])&&y.pay.some((v,i)=>v>x.pay[i])));
 a.deepEqual(d.joint.accepted.slice().sort(),accepted.map(p=>p.id).sort());
 a.deepEqual(d.joint.purposes.flatMap(x=>x.plans).sort(),d.joint.accepted.slice().sort());
 for(const t of d.joint.purposes){
   for(const id of t.plans)a.deepEqual(t.guarantees,offers.find(x=>x.id===id).pay);
   a.deepEqual(t.gains,t.guarantees.map((v,i)=>v-d.community.floors[i]));
   a.equal(t.strict,t.gains.every(x=>x>0));agreements++
 }
}
for(const line of lines){
 const [id]=line.split(','),d=K.replay(read(id+'.purposes.json'));
 a(!Object.hasOwn(cases,id));cases[id]=d;
 const {input,history,plans:p,objective:q,joint:j,forum:f}=d;
 a.deepEqual(input,json(id+'.input.json'));a.deepEqual(K.run(input),d);
 a.equal(line,[id,d.generation,q.learn,q.check,q.status,d.review.licensed.join(' ')||'none',d.location,d.horizon,
   q.desire.join(' '),q.advised?.join(' '),p?.paths.length,p?.short.min,p?.short.max,p?.protectedShort?.min,p?.protectedShort?.max,
   p?.long.max,p?.protectedLong?.max,j?.status,j?.purposes.length,f?.joint.status,history.length].join(','));
 a(D.verify(d.discovery));auditPaths(d);if(f)a(F.verify(f));
 for(const [i,t] of history.entries()){
   a.deepEqual(t.step,input.steps[i]);a.deepEqual(t.before,i?history[i-1].after:d.initial);
   a.equal(t.after.generation,t.before.generation+ +(t.step.type==='reopen'))
 }
 a.deepEqual(history.length?history.at(-1).after:d.initial,d.objective);
 const b=d.discovery.input,text=read(id+'.ledger.txt'),svg=read(id+'.ledger.svg');
 a.deepEqual(d.forms,{text,svg});a.deepEqual(G.write(b),d.forms);
 a.deepEqual(K.read(text),b);a.deepEqual(K.read(svg),b);
 a.deepEqual(G.readGeometry(svg.replace(/<text\b[^>]*>[^<]*<\/text>/g,''),G.key(b)),b);
 for(const str of [text,svg]){
   const fresh=K.fromSign(str);a.deepEqual(fresh.discovery,d.discovery);a.deepEqual(fresh.forms,d.forms);
   a.equal(fresh.graph,null);a.equal(fresh.review.policy,null);a.equal(fresh.history.length,0);
   a.equal(fresh.joint,null);a.equal(fresh.forum,null)
 }
 forms++
}
for(const id of Object.keys(C.modes))a.deepEqual(cases[id],K.run(K.sample(id)));
const {learn,ferry,checked,partial,surprise,reopened,revised,doubt,changed,short,withheld,restored,conflict,agreement,unguarded,
  blind,window,together,strained,closed,repaired,bridge}=cases;
const checks=json('late-checks.json');a.deepEqual(checks,C.checks());
a.deepEqual(checked,K.withChecks(learn,checks));a.deepEqual(checked.discovery,ferry.discovery);
a.deepEqual(checked.review,ferry.review);a.deepEqual(checked.forms,ferry.forms);
for(let i=0;i<=checks.length;i++){
 const d=i?K.withChecks(learn,checks.slice(0,i)):learn;
 a.deepEqual(d.discovery.basis,learn.discovery.basis);
 a.deepEqual(d.history,checked.history.slice(0,i))
}
const fatigue=cases.fatigue;
a.deepEqual(fatigue.discovery,revised.discovery);
a.deepEqual(fatigue.objective.desire,['Express']);a.deepEqual(fatigue.objective.advised,['Steady']);
a.deepEqual(fatigue.graph.states[0].moves[0].levels,[1,1,1]);
a.deepEqual([fatigue.plans.short.max,fatigue.plans.protectedShort.min],[24,30]);
a.deepEqual(ferry.stress.daily,[5]);a.deepEqual(ferry.stress.planned,[]);a.deepEqual(ferry.stress.reversals,[5]);
a.deepEqual(changed.stress.daily,[]);a.equal(blind.stress,null);
for(const d of Object.values(cases)){
 if(!d.stress)continue;
 a.equal(d.stress.id,d.examined);
 const active=d.stress.panel.find(t=>t.horizon===d.horizon).rows.find(t=>t.state===d.location);
 a.equal(active.daily.before.max,d.plans.short.max);
 a.equal(active.daily.after?.min,d.plans.protectedShort?.min);
 a.equal(active.planned.before.min,d.plans.long.max);
 a.equal(active.planned.after?.min,d.plans.protectedLong?.max)
}
a.deepEqual(learn.review.rules.map(r=>r.check.status),['untested','untested']);
a.deepEqual(partial.review.rules.map(r=>r.check.status),['one-sided','refuted']);
a.deepEqual(ferry.review.rules.map(r=>r.check.status),['supported','refuted']);
a.deepEqual(ferry.objective.policy,['Reserve >= 1']);a.deepEqual(surprise.objective.policy,[]);
a.equal(surprise.history[0].change,'suspended');a.deepEqual(surprise.review.rules[0].check.misses,['K5']);
a.deepEqual(reopened,K.step(surprise,{type:'reopen'}));a.equal(reopened.generation,2);
a.equal(reopened.objective.check,0);a.deepEqual(reopened.generations[0].evidence,surprise.discovery.input);
a.deepEqual(revised.objective.policy,['Reserve >= 1 and Crew >= 2']);
a.deepEqual(revised.discovery.basis,reopened.discovery.basis);
a.deepEqual(revised,K.withChecks(reopened,revised.discovery.input.records.filter(r=>r.phase==='check')));
a.equal(blind.review.status,'inseparable');a.equal(window.discovery.candidates[0].rule,'Reserve >= 1 and Reserve <= 2');
a.equal(together.discovery.candidates[0].rule,'Reserve >= 1 and Crew >= 1');
a.deepEqual([ferry.plans.short.min,ferry.plans.protectedShort.min,ferry.plans.long.max,ferry.plans.protectedLong.max],[24,28,34,32]);
for(const [sample,gap] of [[short,'possible loss'],[changed,'probe mismatch'],[withheld,'no mandate'],[doubt,'transfer withheld']]){
 a.equal(sample.review.status,'withheld');a.deepEqual(sample.discovery,ferry.discovery);a(sample.review.rules[0].gaps.includes(gap))
}
a.deepEqual(restored,K.step(withheld,{type:'mandate',name:'continuity',allow:true}));
a.deepEqual(restored.review,ferry.review);a.deepEqual(restored.history.map(t=>t.change),['suspended','licensed']);
a.deepEqual(strained.objective.desire,['Express']);a.deepEqual(strained.objective.advised,['Steady']);
a.equal(closed.location,'Closed');a.equal(closed.history[1].outcome.recommended,false);
a.deepEqual(repaired,K.step(closed,{type:'act',action:'Repair'}));a.equal(repaired.location,'Strained');
const driven=cases['steady-path'];a.equal(driven.history.length,5);a(driven.history.every(t=>t.outcome.recommended===true));
a.equal(driven.history.reduce((n,t)=>n+t.outcome.move.now,0),28);
a.equal(ferry.joint.status,'plural');a.equal(agreement.joint.status,'unique');a.equal(conflict.joint.status,'incompatible');
a.deepEqual(conflict.joint.conflicts[0].members,['T-Riders','F2-Cargo']);
a.equal(unguarded.review.policy,null);a.equal(unguarded.joint.input.plans.length,ferry.plans.paths.length);
const old=S.replay(read('bridge.significance.json'));
a.deepEqual(K.from21(ferry,old,'W10',[1,1]),bridge);a.equal(bridge.forum.joint.status,'incompatible');
const aligned=cases['bridge-aligned'];
a.deepEqual(aligned,K.step(bridge,{type:'forum',world:'W11',floors:[1,1]}));
a.deepEqual(aligned.forum.joint.unanimous,['East']);a.deepEqual(aligned.forum.origin,old.input);
for(const fn of [z=>z.extra=true,z=>z.format='Pari 0.21 significance',z=>z.generation--,z=>z.initial.location='Closed',
 z=>z.input.steps.pop(),z=>z.input.initial.horizon=1,z=>z.history.shift(),z=>z.history[0].before.policy=[],
 z=>z.generations[0].evidence.records.pop(),z=>z.discovery.basis.candidates=[],z=>z.discovery.timeline.pop(),
 z=>z.review.rules[0].passes=false,z=>z.review.rules[0].test.trials.pop(),z=>z.review.licensed=[],
 z=>z.graph.states.pop(),z=>z.plans.allowed.pop(),z=>z.plans.paths[0].values[0]++,z=>z.joint.accepted=[],
 z=>z.stress.daily.pop(),z=>z.stress.panel[0].rows.pop(),z=>z.forms.text+='!',z=>z.forms.svg+=' ',z=>z.objective.advised=null]){
 const z=copy(revised);fn(z);reject(()=>K.replay(z))
}
for(const fn of [x=>x.bad=true,x=>x.initial.horizon=0,x=>x.initial.horizon=6,x=>x.initial.transfer=1,x=>x.initial.continuity=0,
 x=>x.initial.community.metrics[1]=0,x=>x.initial.community.floors=[4],x=>x.initial.community.guarded='yes',
 x=>x.initial.ledger.records.reverse(),x=>x.initial.environment.states[0].moves[0].to='Missing',x=>x.initial.community=null,
 x=>x.steps=Array(33).fill({type:'horizon',days:2}),x=>x.steps=[{type:'goal',id:'ferry'}]]){
 const z=copy(ferry.input);fn(z);reject(()=>K.run(z))
}
reject(()=>K.step(ferry,{type:'act',action:'Repair'}));reject(()=>K.step(learn,{type:'reopen'}));
reject(()=>K.step(ferry,{type:'mandate',name:'missing',allow:true}));reject(()=>K.withChecks(learn,[]));
reject(()=>K.withChecks(learn,[learn.discovery.input.records[0]]));reject(()=>K.withChecks(ferry,checks));
reject(()=>K.step(ferry,{type:'forum',world:'W11',floors:[0,1]}));reject(()=>K.from21(ferry,old,'Ghost',[1,1]));
reject(()=>K.from21(ferry,old,'W10',[2]));reject(()=>K.read(' '.repeat(500001)));
reject(()=>K.read('<svg/>'));reject(()=>K.read(revised.forms.svg.replace('<svg ','<svg onload="x" ')));
reject(()=>K.fromSign(revised.forms.text+'!'));
const code=fs.readFileSync(engine,'utf8').split('module.exports=Object.freeze(')[0];
if(!process.argv[2])a(fs.readFileSync(path.join(__dirname,'..','Pari-0.22.html'),'utf8').includes(code));
console.log('Purpose bundle passed. '+lines.length+' replayed investigations, '+forms+' paired ledgers, '+routes+' independently walked schedules, '+agreements+' feasible guarantees, a 0.21 forum, frozen discovery, suspension, re-opening, action histories and '+denied+' refusals.');
