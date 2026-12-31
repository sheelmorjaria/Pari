// Independent scoring of the study. Every generated relay depends on
// both binary inputs. Ordinary Y is M or its complement. The shortest
// one-parent response is therefore a relay copy or inversion. The only
// fitting response that ignores M repeats ordinary Y on both clamps.
// This yields predictions without calling the agent or model engines.
'use strict';
const a=require('node:assert/strict');
const {Study20:S,Criteria20:C}=require(process.argv[2]||'./pari.js');
const binary=(n,w)=>n.toString(2).padStart(w,'0');
const bit=x=>Number(!!x);
const names=['Switch','Power','Relay','Lamp'];
const agents=['Archive','Direct','Compact','Compiled','Scout','Consensus'];
const features=['Fit','Proof','Explain','Probe','Recode','Rivals'];
const tasks=['predict','rewire','repeat'];
const parents=Array.from({length:16},(_,i)=>binary(i,4)).filter(s=>s[0]+s[1]!==s[2]+s[3]&&s[0]+s[2]!==s[1]+s[3]);
a.equal(parents.length,10);a.deepEqual(S.features,features);a.deepEqual(Object.keys(S.modes),tasks);
const copy=q=>JSON.parse(JSON.stringify(q));
const asModel=(mid,out)=>({names:names.slice(),mid,out});
const eq=(u,v)=>a.deepEqual([...u].sort(),[...v].sort());
const tag=t=>t.names.join('/');
let rows=0,probes=0,queries=0,recoveries=0,rejected=0,agreements=0,siteCount=0;
const deny=fn=>{a.throws(fn);rejected++};
function circuit(mid,negative,mask){
  let out='';
  for(let i=0;i<4;i++){
    const base=negative?1-Number(mid[i]):Number(mid[i]);
    if(mask[i]==='0')out+=String(base).repeat(2);
    else out+=negative?'10':'01'
  }
  return asModel(mid,out)
}
function inspect(z,complete){
  const {task,shift,sites,traces,report}=z;
  const n=complete?40:20;
  a.equal(sites.length,n);a.equal(traces.length,6*n);a.equal(report.input.rows.length,6*n);
  a.equal(new Set(sites.map(t=>t.source)).size,n);
  a.equal(new Set(traces.map(t=>t.id)).size,6*n);a.equal(new Set(report.input.rows.map(t=>t.id)).size,6*n);
  a.equal(new Set(sites.map(t=>t.truth.mid)).size,n/4);
  a.deepEqual(report.input.features,features);a(C.verify(report));a.equal(report.complete,complete);
  const natural=new Map();
  for(const [index,site] of sites.entries()){
    const phase=index<20?'study':'check',group=Math.floor(index/4),neg=bit(index%4>=2);
    const source='Site'+String(index+1).padStart(2,'0'),mid=parents[group];
    const mask=(phase==='check'&&shift)?(index%2?'1001':'0110'):(index%2?'1111':'0000');
    const truth=circuit(mid,neg,mask);
    a.deepEqual(site,{source,phase,truth,sensitive:mask,neg});siteCount++;
    const initial=[...mid].map(b=>neg?1-Number(b):Number(b));
    const code=mid+initial.join('');
    if(!natural.has(code))natural.set(code,[]);
    natural.get(code).push(site);
    const selected=report.input.rows.filter(q=>q.source===source);a.equal(selected.length,6);
    eq(selected.map(r=>r.id),agents.map(name=>source+'-'+name));
    for(const name of agents){
      const id=source+'-'+name,t=traces.find(t=>t.id===id),r=selected.find(q=>q.id===id);
      const direct=name==='Direct',compiled=name==='Compiled';
      const circuitAgent=['Direct','Compact','Scout'].includes(name);
      const usesRelay=['Compact','Scout','Compiled'].includes(name),intervenes=direct||usesRelay;
      const warn=name==='Scout',withhold=!intervenes;
      const matches=intervenes&&(mask[0]==='1')===usesRelay;
      const bits=[true,circuitAgent,circuitAgent&&matches,matches,intervenes,warn||name==='Consensus'].map(bit).join('');
      const trials=[0,3].map(i=>{
        const ab=binary(i,2),force=1-Number(mid[i]);
        const y=mask[i]==='1'?1-initial[i]:initial[i];
        const effect=Number(mask[i])*(neg?-1:1);
        // Normalise negative zero in the response reference.
        const explained=direct?0:circuitAgent?(neg?-1:1):null;
        probes++;return {ab,force,answer:withhold?null:usesRelay?1-initial[i]:initial[i],y,effect:effect||0,explained,contested:warn?true:null}
      });
      const tries=[1,2].map(i=>{
        const ab=binary(i,2),force=task==='predict'?1-Number(mid[i]):null;
        const patch=task==='rewire'?mid[0]+(1-Number(mid[1]))+(1-Number(mid[2]))+mid[3]:null;
        const before=Number(mid[i]),after=task==='repeat'?before:1-before;
        const actual={m:after,y:mask[i]==='1'&&task!=='repeat'?1-initial[i]:initial[i]};
        let report={m:before,y:initial[i]};
        if(task==='predict'){
          if(name==='Archive')report={m:null,y:null};
          else if(name==='Consensus')report={m:after,y:null};
          else report={m:after,y:usesRelay?1-initial[i]:initial[i]}
        }else if(task==='rewire'&&circuitAgent)report={m:after,y:direct?initial[i]:1-initial[i]};
        const right=actual.y===report.y&&(task!=='rewire'||report.m===after);
        queries++;return {ab,force,patch,actual,report,right}
      });
      const success=bit(tries[0].right&&tries[1].right);
      a.deepEqual(t,{id,agent:name,trials,tries});
      a.deepEqual(r,{id,source,phase,bits,success});rows++;
      if(task!=='repeat')a(trials.every(x=>!tries.some(y=>x.ab===y.ab)));
      if(compiled&&task==='rewire')a(!success&&tries.every(y=>y.actual.m!==y.report.m));
      if(name==='Scout'){
        const compact=traces.find(q=>q.id===source+'-Compact');
        a.deepEqual(t.tries,compact.tries);agreements++
      }
    }
  }
  // Each phase has disjoint M tables and two rival mechanisms per
  // training set, each producing the same four initial observations.
  for(const pair of natural.values()){
    a.equal(pair.length,2);a.equal(pair[0].phase,pair[1].phase);
    const [g,h]=pair.map(t=>t.truth);
    for(let i=0;i<4;i++)for(const m of [0,1]){
      a.equal(g.out[2*i+m]===h.out[2*i+m],m===+g.mid[i])
    }
  }
  const {plan,check}=report;
  const count=task==='predict'?40:task==='rewire'?30:120;
  for(const q of [plan,check].filter(Boolean)){
    a.equal(q.n,120);a.equal(q.sources,20);a.equal(q.yes,count);a.equal(q.no,120-count);
    a.equal(q.features[0].hits.length,count);a(q.features[0].constant);
    a.equal(q.controlled,task!=='repeat');a.equal(q.collisions.length,0)
  }
  if(task==='repeat'){
    a(!plan.keys.length&&!plan.sets.length);
    a(plan.features.every(t=>t.necessary===null&&t.sufficient===null))
  }else{
    const p=task==='predict';
    eq(plan.sets.map(tag),p?['Probe','Explain']:['Explain','Proof/Probe','Probe/Rivals']);
    eq(plan.keys.map(tag),p?['Probe']:['Explain','Proof/Probe']);
    if(check){
      a.equal(check.cross.length,shift?(p?6:4):0);
      for(const x of check.keys){
        a.equal(x.wrong.length,shift?2*count:0);a.equal(x.passed,!shift);a(!x.unseen.length)
      }
      for(const [i,x] of check.sets.entries()){
        a.equal(x.passed,!shift);a.equal(x.failures.length,shift?plan.sets[i].hits.length:0)
      }
    }
  }
}
const byTask=[];
for(const task of tasks){
  const normal=S.simulate(task,false),altered=S.simulate(task,true);
  byTask.push(altered);
  for(const full of [normal,altered]){
    const early=S.simulate(task,full.shift,false);
    inspect(full,true);inspect(early,false);
    a.deepEqual(early.report,C.freeze(full.report.input));
    a.deepEqual(C.append(early.report,full.report.input.rows.slice(120)),full.report);
    a.deepEqual(early.sites,full.sites.slice(0,20));a.deepEqual(early.traces,full.traces.slice(0,120));
    a.deepEqual(early.report.plan,full.report.plan)
  }
  a.deepEqual(normal.report.plan,altered.report.plan);
  a.deepEqual(normal.report.input.rows.slice(0,120),altered.report.input.rows.slice(0,120));
  const dirty=S.simulate(task,false);dirty.report.plan.keys=[];dirty.sites[0].truth.mid='bad';dirty.traces[0].tries[0].right='bad';
  a.deepEqual(S.simulate(task,false),normal)
}
for(const full of byTask.slice(1)){
  a.deepEqual(full.sites,byTask[0].sites);
  a.deepEqual(full.traces.map(t=>t.trials),byTask[0].traces.map(t=>t.trials));
  a.deepEqual(full.report.input.rows.map(t=>t.bits),byTask[0].report.input.rows.map(t=>t.bits))
}
function compile(mid,out){
  const table=[];
  for(let i=0;i<4;i++){
    const natural=Number(mid[i]);
    const control=[{m:0,y:Number(out[2*i])},{m:1,y:Number(out[2*i+1])}];
    table.push({...control[natural]},...control)
  }
  return {id:'Compiled',table}
}
for(let i=0;i<16;i++)for(let j=0;j<256;j++){
  const mid=binary(i,4),out=binary(j,8),table=compile(mid,out);
  a.deepEqual(S.rebuild(table,names),asModel(mid,out));recoveries++
}
const complete=compile('0001','01010101');
for(let j=0;j<12;j++)for(const prop of ['m','y']){
  const v=copy(complete);v.table[j][prop]^=1;
  if(prop==='y'&&j%3&&v.table[j].m!==v.table[j-j%3].m){
    const updated=S.rebuild(v,names);a.notEqual(updated.out,'01010101');
    a.deepEqual(compile(updated.mid,updated.out),v)
  }else deny(()=>S.rebuild(v,names))
}
for(const bad of [null,{},[],{...complete,id:'Archive'},{...complete,table:[]},{...complete,table:complete.table.slice(1)}])deny(()=>S.rebuild(bad,names));
for(const invalid of [null,[],['X','Y','Z','X'],['1','Y','Z','K']])deny(()=>S.rebuild(complete,invalid));
for(const args of [[''],['predict',1],['predict',true,0],[null],['predict',null,false],[['repeat']]])deny(()=>S.simulate(...args));
console.log('Study20 passed. '+siteCount+' simulated sites across runs, '+rows+' scored profiles, '+probes+' skill probes, '+queries+' target trials, '+agreements+' Scout/Compact checks, '+recoveries+' table recoveries and '+rejected+' refusals.');
