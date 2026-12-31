// An independent review gate. Compare policy envelopes by backwards
// induction over local best moves, without calling the path planner.
'use strict';
const a=require('node:assert/strict');
const {Purpose22:P,Cases22:C,Significance21:S}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x)),seq=n=>Array.from({length:n},(_,i)=>i),ids=xs=>xs.map(x=>x.id);
const winner=xs=>xs.filter(t=>!xs.some(u=>u.now>t.now));
const permits=(terms,level)=>terms.every(t=>t.op==='>='?level[t.index]-t.cut>=0:t.cut-level[t.index]>=0);
let cases=0,clauses=0,tables=0,checkedStarts=0,refusals=0,histories=0,decisions=0,imports=0;
const statuses=new Set(),seenGaps=new Set(),changes=new Set();
const deny=f=>{a.throws(f);refusals++};
const act=action=>({type:'act',action}),mandate=(name,allow)=>({type:'mandate',name,allow});
const horizon=days=>({type:'horizon',days}),reopen={type:'reopen'};
const check=(id,levels,later)=>({id,levels,later,phase:'check'});
function back(m,filter,h,floor){
 const env=new Map(m.states.map(s=>[s.id,s]));
 const reference=u=>{const s=env.get(u.to);return s.moves.find(x=>x.id===s.reference).now};
 const best=new Map(m.states.map(s=>[s.id,winner(s.moves.filter(filter))]));
 let result=new Map(m.states.map(s=>[s.id,[0,0,0,0]]));
 for(let i=0;i<h;i++){
   const next=new Map();
   for(const s of m.states){
     const vals=[];
     for(const u of best.get(s.id)){
       const prev=result.get(u.to);if(!prev)continue;
       const loss=Number(reference(u)<floor);
       vals.push([prev[0]+u.now,prev[1]+u.now,prev[2]+loss,prev[3]+loss])
     }
     if(vals.length)next.set(s.id,[0,1,2,3].map(j=>(j%2?Math.max:Math.min)(...vals.map(x=>x[j]))))
   }
   result=next
 }
 return {best,result,reference}
}
// Construct trajectories by iterative forward expansion. Compare both
// policy classes and check that no loss is hidden by switching baselines.
let stressPanels=0,comparisons=0;
function stress(env,b,c,actual){
 if(!env||!c){a.equal(actual,null);return}
 a.equal(actual.id,c.id);
 const states=new Map(env.states.map(s=>[s.id,s]));
 const permission=u=>permits(c.terms,u.levels);
 function estimates(all,plans){
   if(!all.length)return null;
   const max=all.reduce((v,p)=>Math.max(v,p.score),-Infinity);
   const used=plans?all.filter(p=>p.score===max):all;
   return {min:Math.min(...used.map(p=>p.score)),max,least:Math.min(...used.map(p=>p.lost)),most:Math.max(...used.map(p=>p.lost)),plans:ids(used)}
 }
 function examine(pairs,left,right,plans){
   const before=estimates(left,plans),after=estimates(right,plans);
   comparisons++;
   a.deepEqual(pairs.before,before);a.deepEqual(pairs.after,after);
   if(!after){a(!pairs.preserved);a(!pairs.improved);return}
   a.equal(pairs.preserved,before.max<=after.min&&before.least>=after.most);
   a.equal(pairs.improved,before.max<after.min||before.least>after.most);
   if(plans&&after.max===before.max){
     a(after.plans.every(id=>before.plans.includes(id)));
     a(after.most<=before.most&&after.least>=before.least)
   }
   if(plans)a(after.max<=before.max)
 }
 const early=[],late=[];
 for(const state of env.states){
   let ps=[{at:state.id,score:0,lost:0,here:true,safe:true,fast:true}];
   for(let i=0;i<5;i++){
     ps=ps.flatMap(p=>{
       const ms=states.get(p.at).moves,eligible=ms.filter(permission);
       return ms.map(u=>{
         const z=states.get(u.to),v=z.moves.find(t=>t.id===z.reference);
         return {at:u.to,score:p.score+u.now,lost:p.lost+Number(v.now<b.floor),here:p.here&&winner(ms).includes(u),
           safe:p.safe&&permission(u),fast:p.fast&&winner(eligible).includes(u)}
       })
     });
     ps.forEach((p,j)=>p.id='R'+String(j+1).padStart(3,'0'));
     const row=actual.panel[i].rows.find(t=>t.state===state.id);
     examine(row.daily,ps.filter(p=>p.here),ps.filter(p=>p.fast),false);
     examine(row.planned,ps,ps.filter(p=>p.safe),true)
   }
 }
 a.equal(actual.panel.length,5);
 for(const [i,p] of actual.panel.entries()){
   a.equal(p.horizon,i+1);stressPanels++;
   for(const k of ['daily','planned']){
     const pass=p.rows.every(t=>t[k].preserved)&&p.rows.some(t=>t[k].improved);
     a.equal(p[k],pass);if(pass)(k==='daily'?early:late).push(i+1)
   }
 }
 a.deepEqual(actual.daily,early);a.deepEqual(actual.planned,late);
 a.deepEqual(actual.reversals,seq(5).map(n=>n+1).filter(n=>early.includes(n)!==late.includes(n)))
}
function inspect(input){
 const raw=copy(input),d=P.run(input);cases++;
 a.deepEqual(input,raw);a.deepEqual(d.input,raw);a.deepEqual(P.replay(JSON.stringify(d)),d);
 const v=d.objective,m=raw.initial.environment;
 let b=copy(raw.initial.ledger),day=raw.initial.horizon,here=m?.start??null,ct=raw.initial.continuity,tf=raw.initial.transfer,generation=1,cm=raw.initial.community,previous=d.initial;
 for(const [i,e] of raw.steps.entries()){
   const item=d.history[i];histories++;changes.add(item.change);
   a.deepEqual(item.step,e);a.deepEqual(item.before,previous);
   if(e.type==='append')b.records.push(e.record);
   if(e.type==='reopen'){
     const entry=d.generations[generation-1];
     a.equal(entry.generation,generation);a.deepEqual(entry.evidence,b);a.deepEqual(entry.policy,previous.policy);
     generation++;b.records=b.records.map(t=>({...t,phase:'learn'}))
   }
   if(e.type==='mandate'){if(e.name==='continuity')ct=e.allow;else tf=e.allow}
   if(e.type==='horizon')day=e.days;
   if(e.type==='terms')cm=e.community;
   if(e.type==='act'){
     const s=m.states.find(w=>w.id===here),u=s.moves.find(t=>t.id===e.action),x=item.outcome;decisions++;
     a.equal(x.move.from,here);a.equal(x.move.to,u.to);a.equal(x.move.now,u.now);
     a.equal(x.chosenByDesire,winner(s.moves).includes(u));
     a.equal(x.recommended,previous.advised===null?null:previous.advised.includes(e.action));
     a.equal(x.permitted,previous.policy.length?x.move.meets:null);
     here=u.to
   }else a.equal(item.outcome,null);
   const z=item.after;
   a.equal(z.location,here);a.equal(z.generation,generation);a.equal(z.horizon,day);
   a.equal(z.learn,b.records.filter(t=>t.phase==='learn').length);a.equal(z.check,b.records.length-z.learn);
   const change=JSON.stringify(previous.policy)===JSON.stringify(z.policy)?'unchanged':!z.policy.length?'suspended':!previous.policy.length?'licensed':'revised';
   a.equal(item.change,change);previous=z
 }
 a.deepEqual(previous,v);a.deepEqual(d.discovery.input,b);a.equal(d.generation,generation);
 a.equal(d.location,here);a.equal(d.horizon,day);a.equal(d.continuity,ct);a.equal(d.transfer,tf);a.deepEqual(d.community,cm);
 a.deepEqual(P.read(d.forms.text),b);a.deepEqual(P.read(d.forms.svg),b);
 const base=m?back(m,()=>true,day,b.floor):null,passing=[];
 const tests=b.records.filter(r=>r.phase==='check');
 for(const c of d.review.rules){
   const allow=x=>permits(c.terms,x.levels),success=x=>x.later>=b.floor;
   const bad=tests.filter(t=>success(t)!==allow(t));
   const label=bad.length?'refuted':!tests.length?'untested':tests.every(success)||!tests.some(success)?'one-sided':'supported';
   clauses++;statuses.add(label);a.equal(c.check.status,label);
   const gaps=label==='supported'?[]:[label];
   if(!m){gaps.push('no model');a.equal(c.test,null)}
   else{
     const guard=back(m,allow,day,b.floor);tables++;
     let correct=true,open=true,loss=false,gain=false;
     for(const s of m.states){
       if(!s.moves.some(allow))open=false;
       if(s.moves.some(u=>allow(u)!==(base.reference(u)>=b.floor)))correct=false;
       const regular=base.result.get(s.id),restricted=guard.result.get(s.id),trial=c.test.trials.find(t=>t.state===s.id);checkedStarts++;
       a.deepEqual(trial.old,regular.slice(0,2));a.deepEqual(trial.oldBreaks,regular.slice(2));
       a.deepEqual(trial.next,restricted?restricted.slice(0,2):null);a.deepEqual(trial.nextBreaks,restricted?restricted.slice(2):null);
       if(!restricted||restricted[0]<regular[1]||restricted[3]>regular[2])loss=true;
       if(restricted&&(restricted[0]>regular[1]||restricted[3]<regular[2]))gain=true
     }
     if(!correct)gaps.push('probe mismatch');
     if(!open)gaps.push('stranded');
     if(loss)gaps.push('possible loss');
     if(!gain)gaps.push('no improvement');
     a.equal(c.test.noLoss,!loss);a.equal(c.test.gain,gain)
   }
   if(!ct)gaps.push('no mandate');
   if(!tf)gaps.push('transfer withheld');
   gaps.forEach(g=>seenGaps.add(g));
   a.deepEqual(c.gaps.slice().sort(),gaps.slice().sort());a.equal(c.passes,!gaps.length);
   if(!gaps.length)passing.push(c)
 }
 a.deepEqual(d.review.licensed,ids(passing));a.deepEqual(v.policy,passing.map(c=>c.rule));
 a.deepEqual(d.review.policy,passing[0]||null);
 a.equal(v.status,passing.length?'conditional':d.review.rules.length?'withheld':d.discovery.basis.status);
 a.deepEqual(v.desire,m?ids(base.best.get(here)):[]);
 if(passing.length){
   // Every passing rule predicts exactly the same verdict on these moves.
   const allowed=m.states.find(t=>t.id===here).moves.filter(u=>base.reference(u)>=b.floor);
   a.deepEqual(v.advised,ids(winner(allowed)))
 }else a.equal(v.advised,null);
 if(!m){a.equal(d.plans,null);a.equal(d.graph,null)}
 if(!cm||cm.guarded&&!passing.length)a.equal(d.joint,null);
 else{
   const options=d.plans.paths.filter(x=>!cm.guarded||x.breaches===0),joint=d.joint;
   a.deepEqual(joint.input.plans,options.map(p=>({id:p.id,pay:cm.metrics.map(i=>p.values[i])})));
   const fits=options.filter(p=>cm.metrics.every((i,j)=>p.values[i]>=cm.floors[j]));
   a.deepEqual(joint.feasible,ids(fits))
 }
 const basis=passing[0]||d.review.rules.find(t=>t.check.status==='supported')||d.review.rules[0];
 a.equal(d.examined,basis?.id||null);
 stress(m,b,basis,d.stress);
 return d
}
const env=P.sample(),opening=inspect(env);a.deepEqual(opening.objective.policy,['Reserve >= 1']);
const q=opening.review.rules[0];
for(const k of Object.keys(C.modes))inspect(P.sample(k));
// Independently vary both permissions, all starting states, both scopes
// and the horizon. No empirical change can supply a missing permission.
for(const continuity of [false,true])for(const transfer of [false,true])for(const days of [1,2,3,4,5])for(const state of env.initial.environment.states)for(const guarded of [false,true]){
 const x=copy(env),v=x.initial;Object.assign(v,{continuity,transfer,horizon:days});v.environment.start=state.id;v.community.guarded=guarded;
 const y=inspect(x);
 a.equal(!!y.review.policy,continuity&&transfer&&days===5);
 a.deepEqual(y.discovery,opening.discovery);
 if(days===5)a.deepEqual(y.review.rules[0].test,q.test);
 if(days===3){const t=y.review.rules[0].test.trials;a(t.find(s=>s.state==='Ready').preserved);a(!t.find(s=>s.state==='Strained').preserved)}
}
// Switch one permission at a time, preserving the measured and inferred facts.
const reverse=copy(env);
reverse.steps=[act('Express'),mandate('transfer',false),act('Steady'),mandate('continuity',false),mandate('transfer',true),mandate('continuity',true),act('Express'),act('Repair'),horizon(1),horizon(5)];
const switched=inspect(reverse);
a.deepEqual(switched.history.map(h=>h.change),['unchanged','suspended','unchanged','unchanged','unchanged','licensed','unchanged','unchanged','suspended','licensed']);
a.deepEqual(switched.history[0].after.desire,['Express']);a.deepEqual(switched.history[0].after.advised,['Steady']);
a.equal(switched.history[2].outcome.permitted,null);a.equal(switched.history[6].outcome.permitted,false);a.equal(switched.history[6].outcome.chosenByDesire,true);
a.deepEqual(switched.discovery,opening.discovery);
const term={metrics:[3,1,0],floors:[25,1,0],guarded:false};
const revisedTerms=inspect({...env,steps:[{type:'terms',community:term}]});a.deepEqual(revisedTerms.review,opening.review);
// Tied skill and feature certificates must both survive until new evidence
// separates them. Reopening preserves the archived generation and resets checks.
const clone=copy(env),e=clone.initial;
e.ledger.features.push('Buffer');
for(const v of e.ledger.records)v.levels.push(v.levels[0]);
for(const s of e.environment.states)for(const u of s.moves)u.levels.push(u.levels[0]);
const repeated=inspect(clone);
a.deepEqual(repeated.objective.policy,['Reserve >= 1','Buffer >= 1']);
clone.steps.push({type:'append',record:check('New',[1,0,0,0],5)});
const separated=inspect(clone);a.equal(separated.history[0].change,'revised');
a.deepEqual(separated.objective.policy,['Reserve >= 1']);a.deepEqual(separated.discovery.basis,repeated.discovery.basis);
const learned=inspect(P.sample('learn')),append=P.withChecks(learned,C.checks());
a.deepEqual(append.discovery,opening.discovery);a.deepEqual(append.discovery.basis,learned.discovery.basis);
const update=P.sample('revised'),final=inspect(update);
a.deepEqual(final.objective.policy,['Reserve >= 1 and Crew >= 2']);
a.deepEqual(final.discovery.timeline.at(-1).supported,['P1']);
const withdrawn=inspect({...update,steps:update.steps.slice(0,1)});
a.deepEqual(withdrawn.discovery.basis,opening.discovery.basis);
a.deepEqual(withdrawn.discovery.timeline.at(-1).lost,['P1']);
const reopened=P.step(withdrawn,reopen);a.equal(reopened.objective.check,0);a.equal(reopened.review.policy,null);
a.deepEqual(reopened.generations,final.generations);
const twice=inspect({...update,steps:update.steps.concat([reopen])});a.equal(twice.generation,3);a.equal(twice.objective.check,0);
for(const text of [final.forms.svg,final.forms.text]){
 const evidence=P.fromSign(text);a.deepEqual(evidence.discovery,final.discovery);a.equal(evidence.review.policy,null);a.equal(evidence.location,null)
}
// Change a table cell or the probe. Perfect check results need independent
// live compatibility, a non-stranding policy and gain at the chosen horizon.
for(const destination of ['Ready','Strained','Closed'])for(const state of [0,1])for(const score of [0,5,8,12,100]){
 const x=copy(env),u=x.initial.environment.states[state].moves[0];u.to=destination;u.now=score;
 const z=inspect(x);a.deepEqual(z.discovery,opening.discovery)
}
const anchor=copy(env);anchor.initial.environment.states[0].reference='Service';
a(inspect(anchor).review.rules[0].gaps.includes('probe mismatch'));
const flat=copy(env);flat.initial.environment.states=[{id:'Ready',reference:'Slow',moves:[{id:'Slow',to:'Ready',now:6,levels:[1,1,2]}]}];
a.deepEqual(inspect(flat).review.rules[0].gaps,['no improvement']);
const names=copy(env);names.initial.ledger.target='constructor';names.initial.ledger.features[0]='constructor';names.initial.ledger.features[1]='X'.repeat(24);
inspect(names);
// Agent-specific floor assumptions change only their conditional forum.
const scene=S.run(S.sample()),paired=P.from21(opening,scene,'W10',[1,1]);
a.equal(paired.forum.joint.status,'incompatible');a.deepEqual(paired.review,opening.review);
const trip=inspect({...paired.input,steps:[act('Express'),{type:'forum',world:'W11',floors:[1,1]}]});
a.equal(trip.forum.joint.status,'unanimous');
const replace=P.from21(trip,JSON.stringify(scene),'W01',null);
a.deepEqual(replace.input.steps,[act('Express')]);a.equal(replace.forum.world,'W01');a.equal(replace.forum.joint.status,'plural');
imports+=3;
// Bounds, invalid operations and tamper checks.
const limit=copy(env);limit.steps=Array.from({length:32},(_,i)=>horizon(1+i%5));const last=inspect(limit);deny(()=>P.step(last,horizon(1)));
const full=copy(env);for(let j=8;j<48;j++)full.initial.ledger.records.push(check('Kx'+j,[2,3,4],6));const fullAudit=inspect(full);deny(()=>P.step(fullAudit,reopen));
deny(()=>P.withChecks(fullAudit,[check('Extra',[0,0,0],0)]));
for(const f of [v=>v.initial.transfer=0,v=>v.initial.continuity='true',v=>v.steps=null,v=>v.steps=Array(1),v=>v.initial.horizon=6,v=>v.initial.forum={},v=>v.initial.environment=null,v=>v.initial.community=null,v=>v.initial.ledger.floor=-1,v=>v.bad=0,v=>v.initial.community.metrics=[0,0,1],v=>v.initial.community.metrics=[1,2,4],v=>v.initial.community.metrics=[4],v=>v.initial.community.metrics=Array(3),v=>v.initial.community.floors=[],v=>v.initial.community.floors[0]=0.1,v=>v.initial.community.guarded=0]){
 const v=copy(env);f(v);deny(()=>P.run(v))
}
for(const bad of [null,{},horizon(0),horizon('1'),horizon(6),act('Repair'),mandate('x',false),mandate('transfer',1),{type:'reopen',x:1},{type:'terms',community:{}},{type:'forum',world:'W10',floors:null},{type:'append',record:env.initial.ledger.records[0]}])deny(()=>P.step(opening,bad));
deny(()=>P.step(learned,reopen));deny(()=>P.step(P.run(P.sample('window')),act('x')));deny(()=>P.withChecks(opening,[]));
deny(()=>P.withChecks(opening,[env.initial.ledger.records[4]]));deny(()=>P.read('a'.repeat(500001)));
for(const f of [q=>q.format='',q=>q.input.steps.pop(),q=>q.stress.panel[0].rows[0].daily.before.min++,q=>q.history[0].after.policy=[],q=>q.horizon=4,q=>q.review.licensed=[],q=>q.graph.states[0].moves[0].later++,q=>q.objective.advised=null,q=>q.review.rules[0].test.noLoss=false,q=>q.plans.paths.pop(),q=>q.joint.feasible.pop(),q=>q.forms.text+=' ',q=>q.review.policy.rule='x',q=>q.location='Closed']){
 const v=copy(switched);f(v);deny(()=>P.replay(v))
}
const archived=copy(final);archived.generations[0].evidence.records[0].later++;deny(()=>P.replay(archived));
for(const v of ['','{}',null,undefined,[],{},opening.input])deny(()=>P.replay(v));
a.deepEqual(statuses,new Set(['supported','untested','one-sided','refuted']));
a.deepEqual(changes,new Set(['unchanged','suspended','licensed','revised']));
for(const label of ['no mandate','transfer withheld','possible loss','probe mismatch','stranded','no improvement','no model'])a(seenGaps.has(label));
console.log('Purpose22 passed. '+cases+' integrated investigations, '+clauses+' candidate reviews, '+tables+' transfer checks, '+checkedStarts+' start tests, '+stressPanels+' stress horizons, '+comparisons+' policy comparisons, '+histories+' history steps, '+decisions+' actions, '+imports+' forum transfers and '+refusals+' refusals.');
