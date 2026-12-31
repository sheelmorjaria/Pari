'use strict';
const fs=require('node:fs'),a=require('node:assert/strict'),path=require('node:path');
const engine=path.resolve(__dirname,process.argv[2]||'pari.js');
const {Significance21:K,Scene21:S,Sign21:G,Value21:V,Understand20:U}=require(engine);
const root=path.resolve(__dirname,process.argv[3]||'../significance'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),json=f=>JSON.parse(read(f));
const lines=read('decisions.csv').trim().split('\n');
a.equal(lines.shift(),'id,scene,goal,depth,worlds,weight,bestBefore,base,perfect,ask,gain,request,report,compatibleGoals,steps');
a.equal(lines.length,22);
const cases={},active=d=>d.agents.find(t=>t.id===d.goal),decision=d=>active(d).decision;
let forms=0,transfers=0,traversed=0,refusals=0;
const copy=d=>JSON.parse(JSON.stringify(d));
const deny=f=>{a.throws(f);refusals++};
// Walk each path by hand, charging the stated cost exactly once per
// reached world. This checks the policy against outcome names and the
// objective in the original scene without consulting projected payoffs.
function checkPlan(d,t){
 const s=d.input.scene,g=s.goals.find(g=>g.id===t.id),v=t.decision,totals=s.actions.map(()=>0);
 const worlds=s.worlds.filter(w=>d.worlds.includes(w.id));
 let value=0,perfect=0;
 for(const w of worlds){
   const pay=w.results.map(x=>g.scores[s.outcomes.indexOf(x)]),used=new Set();
   perfect+=Math.max(...pay)*w.weight;pay.forEach((u,i)=>totals[i]+=u*w.weight);
   let p=v.policy,cost=0;
   while(p.ask!==null){
     const i=s.features.findIndex(f=>f.id===p.ask);
     a(i>=0);a(!used.has(i));used.add(i);cost+=s.features[i].cost;
     p=p.children[+w.bits[i]]
   }
   a(used.size<=d.input.depth);a(p.best.length>0);
   const action=s.actions.indexOf(p.best[0]);a(action>=0);value+=(pay[action]-cost)*w.weight;traversed++
 }
 a.deepEqual(totals,v.totals);a.equal(Math.max(...totals),v.base);a.equal(perfect,v.perfect);
 a.equal(value,v.value);a.equal(value-v.base,v.gain);a(V.verify(v))
}
for(const line of lines){
 const [id]=line.split(','),d=K.replay(read(id+'.significance.json')),{input,goal,forms:f,worlds,history,purpose}=d;
 a(!Object.hasOwn(cases,id));cases[id]=d;
 const {decision:v,reply:r}=active(d);
 a.deepEqual(input,json(id+'.input.json'));a.deepEqual(K.run(input),d);
 a.equal([id,input.scene.id,goal,input.depth,worlds.length,v?.weight??0,v?.best.join(' ')??'none',v?.base??'',v?.perfect??'',v?.policy.ask??'none',v?.gain??'',input.report.kind,r.status,purpose.compatible.join(' ')||'none',history.length].join(','),line);
 for(const t of d.agents)if(worlds.length)checkPlan(d,t);else a.equal(t.decision,null);
 if(input.origin){
   const u=U.replay(read(id+'.understanding.json'));
   a.deepEqual(u.input,input.origin);a.deepEqual(K.from20(u).input.scene,input.scene);
   a.equal(u.fit.n,v.weight);a.equal(u.fit.yes,input.scene.worlds.reduce((n,w)=>n+(w.results[1]==='Right'?w.weight:0),0));transfers++
 }
 if(!worlds.length){a.equal(f,null);a(!fs.existsSync(path.join(root,id+'.frame.txt')));a(!fs.existsSync(path.join(root,id+'.frame.svg')));continue}
 const text=read(id+'.frame.txt'),svg=read(id+'.frame.svg');
 a.deepEqual(f,{text,svg});a.deepEqual(G.write(v.input),f);
 a.deepEqual(K.read(text),v.input);a.deepEqual(K.read(svg),v.input);
 a.deepEqual(G.readGeometry(svg.replace(/<text\b[^>]*>[^<]*<\/text>/g,''),G.key(v.input)),v.input);
 for(const z of [text,svg]){
   const fresh=K.fromSign(z);a.deepEqual(decision(fresh),v);a.deepEqual(fresh.forms,f);
   a.equal(fresh.agents.length,1);a.equal(fresh.goal,'Imported');a.equal(fresh.history.length,0)
 }
 forms++
}
a.equal(forms,21);a.equal(transfers,3);
// Three files supplement the 22 base investigations. Check each against
// the third traveller's decision, including all 75 priorities and limits.
a.equal(fs.readdirSync(root).length,22*2+21*2+3+1+3);
{
 const trade=json('tradeoff.input.json'),sample=K.run(trade);
 a.equal(sample.goal,'Traveller');a.equal(active(sample).reply.status,'off-topic');
 a.equal(decision(sample).gain,14);a.equal(decision(sample).weight,4);
 a.equal(decision(sample).policy.ask,'EastFast');
 const rows=read('priorities.csv').trim().split('\n');
 a.equal(rows.shift(),'speed,dry,limit,choiceInW10,EastFastGross,EastDryGross,SplitGross,EastFastNet,EastDryNet,firstQuestion,gain,claimSufficient');
 a.equal(rows.length,75);
 a(read('priorities.js').includes('tradeoff.input.json'));
 for(const [i,line] of rows.entries()){
   const u=copy(trade),speed=Math.floor(i/3),dry=24-speed;
   u.depth=i%3;u.scene.goals[2].scores=[24,speed,dry,0];
   const z=K.run(u),d=decision(z),ask=id=>d.questions.find(t=>t.id===id),fast=ask('EastFast'),cover=ask('EastDry'),split=ask('Split');
   a.equal(line,[speed,dry,u.depth,active(z).reply.focus.best.join('+'),fast.gross/d.weight,cover.gross/d.weight,split.gross/d.weight,fast.net/d.weight,cover.net/d.weight,d.policy.ask||'stop',d.gain/d.weight,active(z).reply.now.choice].join(','))
 }
}
for(const id of Object.keys(S.modes))a.deepEqual(K.run(K.sample(id)),cases[id]);
const {bridges:b,archivist:h,conditioned:x,experience:e,conflict,account,repaired,identified,unexplained,cost,proxy,
       signal,triad,collision,opaque,orchard,harvest,relay,caution}=cases;
a.deepEqual(h,K.step(b,{kind:'goal',goal:'Archivist'}));a.deepEqual(b.input.scene,h.input.scene);
a.deepEqual(b.worlds,h.worlds);a.deepEqual(b.links[0].disagree,['W01','W10']);
a.equal(decision(b).policy.ask,'EastFast');a.equal(decision(h).policy.ask,'EastDry');
a.equal(active(b).reply.status,'answered');a.equal(active(h).reply.status,'off-topic');
a(active(h).reply.truthful);a(active(h).reply.now.literal);a(!active(h).reply.now.choice);
a.deepEqual(active(h).reply.extra[0].facts,[{id:'Split',bit:1}]);
a.deepEqual(x,K.use(h));a.deepEqual(x.worlds,['W10','W11']);a.equal(decision(x).policy.ask,'Split');
a.equal(decision(h).questions.find(t=>t.id==='Split').gross,0);
a.equal(decision(x).questions.find(t=>t.id==='Split').gross,10);
a.equal(decision(x).gain,8);a.deepEqual(e,K.use(h,'extra'));a.deepEqual(e.worlds,['W10']);a.deepEqual(decision(e).best,['West']);
a.deepEqual(e.history.map(t=>t.emerged),[['EastDry'],['Split'],[]]);
a.deepEqual(e.history.map(t=>t.after.worlds.length),[4,2,1]);a.deepEqual(conflict.worlds,[]);
a.equal(conflict.core.length,3);a.deepEqual(K.edit(conflict,{steps:conflict.core}).worlds,[]);
for(const event of conflict.core)a(K.edit(conflict,{steps:conflict.core.filter(t=>t!==event)}).worlds.length>0);
a(active(account).reply.now.choice);a(!active(account).reply.now.account);a.deepEqual(repaired,K.use(account,'extra'));
a.deepEqual(active(repaired).reply.focus.results,['FastWet','SlowDry']);a.equal(active(repaired).reply.status,'already');
a.equal(active(cases['false-claim']).reply.status,'false');a.equal(active(cases['false-claim']).reply.valid,false);
a.deepEqual(b.purpose.compatible,['Courier','Archivist']);a.deepEqual(identified.purpose.compatible,['Courier']);a.deepEqual(unexplained.purpose.compatible,[]);
a.deepEqual(active(b).learning.definitions.map(t=>t.status),['survived','refuted']);
a.deepEqual(active(h).learning.definitions.map(t=>t.status),['refuted','survived']);
a.deepEqual(active(collision).learning.collision,['W00','W01']);a(!active(collision).learning.definitions.length);
a.equal(decision(cost).gain,0);a.equal(decision(cost).policy.ask,null);a.equal(decision(cost).questions[0].gross,24);
a.equal(decision(proxy).questions.find(t=>t.id==='EastDry').gross,96);
a.deepEqual(cases['one-question'],K.edit(signal,{depth:1}));a.equal(decision(cases['one-question']).gain,0);
a.equal(decision(signal).gain,12);a(decision(signal).questions.every(t=>t.gross===0&&t.net<0&&t.gain>0));
a.equal(decision(triad).witness.worlds.length,3);a.equal(active(triad).reply.block.length,3);
a.deepEqual(decision(opaque).sets,[]);a.deepEqual(active(opaque).reply.supports,[]);
a.equal(decision(orchard).policy.ask,'Wind');a.deepEqual(decision(orchard).policy.children.map(t=>t.ask),['Rain',null]);
a.deepEqual(harvest,K.step(orchard,{kind:'experience',action:'Harvest',outcome:'Sale'}));a.equal(harvest.worlds.length,4);
a.deepEqual(decision(caution).best,['Defer']);a.deepEqual(decision(relay).best,['SayZero','SayOne']);
a.deepEqual(relay,K.from20(read('relay.understanding.json')));a.equal(decision(relay).weight,16);
const measure=U.observe(U.run(relay.input.origin),{id:'Trial1',ab:'11',force:0,m:0,y:0});
a.deepEqual(K.from20(measure),cases['relay-measured']);a.equal(decision(cases['relay-measured']).weight,8);
a.deepEqual(decision(cases['relay-measured']).best,['SayZero']);a.equal(decision(cases['relay-measured']).gain,0);
for(const mutate of [z=>z.extra=true,z=>z.format='Pari 0.20 understanding',z=>z.worlds.pop(),z=>z.goal='Courier',z=>z.history.pop(),
 z=>z.history[1].before.weight++,z=>z.history[1].emerged=[],z=>z.input.steps[2].bit=0,z=>z.input.scene.goals[1].scores[0]++,
 z=>z.agents.pop(),z=>z.agents[1].decision.base++,z=>z.agents[1].decision.policy.ask='Split',
 z=>z.agents[0].reply.status='false',z=>z.agents[0].meanings.worlds[0].best=[],z=>z.agents[0].learning.definitions.pop(),
 z=>z.purpose.compatible=[],z=>z.links=[],z=>z.forms.svg+=' ',z=>z.forms.text+='!']){
 const t=copy(e);mutate(t);deny(()=>K.replay(t))
}
for(const mutate of [t=>t.depth=5,t=>t.depth=-1,t=>t.steps=Array(25).fill(h.history[0].event),t=>t.start='Unknown',
 t=>t.scene.worlds=Array(33).fill(t.scene.worlds[0]).map((w,i)=>({...w,id:'W'+i})),t=>t.demos=Array(33).fill(t.demos[0]),
 t=>t.scene.features.push(...Array(6).fill({id:'Unused',cost:1})),t=>t.demos[0].world='Missing',t=>t.steps=[{kind:'see',feature:'EastDry',bit:2}],
 t=>t.steps=[{kind:'experience',action:'East',outcome:'Impossible'}],t=>t.report.claims.push(t.report.claims[0]),
 t=>t.report.rival=t.report.action,t=>t.seen.push(t.seen[0]),t=>t.report.kind='bogus',t=>t.origin=relay.input.origin]){
 const input=copy(b.input);mutate(input);deny(()=>K.run(input))
}
deny(()=>K.edit(b,{depth:1,steps:[]}));deny(()=>K.use(cases['false-claim']));deny(()=>K.use(h,'extra',2));deny(()=>K.use(harvest));
deny(()=>K.read(' '.repeat(500001)));deny(()=>K.read('<svg/>'));deny(()=>K.read(b.forms.svg.replace('<svg ','<svg onload="x" ')));
deny(()=>K.fromSign(b.forms.text+'!'));deny(()=>K.from20(U.run(U.sample('conflict'))));
const code=fs.readFileSync(engine,'utf8').split('module.exports=Object.freeze(')[0];
if(!process.argv[2])a(fs.readFileSync(path.join(__dirname,'..','Pari-0.22.html'),'utf8').includes(code));
console.log('Significance bundle passed. '+lines.length+' replayed investigations, '+forms+' reversible frame pairs, '+transfers+' earlier audits, '+traversed+' checked policy paths, goal changes, message relevance, counterexamples, evidence updates and '+refusals+' refusals.');
