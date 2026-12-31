// Reuse the independently generated 0.21 single-goal decisions to check
// the joint plan matrix, then compare its optimum sets and certificates.
'use strict';
const a=require('node:assert/strict');
const {Scene21:C,Significance21:S,Joint22:J,Forum22:F}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x)),seq=n=>Array.from({length:n},(_,i)=>i);
let worlds=0,payoffs=0,panels=0,refusals=0;
const deny=fn=>{a.throws(fn);refusals++};
function check(z,id,floors=null,raw=false){
 const old=copy(z),requested=floors&&floors.slice();
 const v=F.from21(raw?JSON.stringify(z):z,id,floors),w=id===null?z.worlds[0]:id;
 a.deepEqual(old,z);a.deepEqual(requested,floors);
 a.equal(v.world,w);a.deepEqual(v.origin,old.input);a.notEqual(v.origin,z.input);a(!Object.hasOwn(v.origin,'format'));
 a(F.verify(copy(v)));a(J.verify(v.joint));panels++;
 const projections=z.agents.map(g=>g.decision.input);
 const winners=z.agents.map(g=>g.meanings.worlds.find(x=>x.id===w).best);
 const pay=projections.map(p=>p.worlds.find(r=>r.id===w).pay);
 const fs=floors||pay.map(xs=>xs.slice().sort((x,y)=>x-y)[0]);
 a.deepEqual(v.floors,fs);a.deepEqual(v.joint.input.agents,z.agents.map((t,i)=>({id:t.id,floor:fs[i]})));
 a.deepEqual(v.joint.ideals.map(t=>t.plans),winners);
 const actions=projections[0].actions;
 a.deepEqual(v.joint.input.plans,actions.map((id,j)=>({id,pay:pay.map(xs=>xs[j])})));
 a.deepEqual(v.joint.unanimous,actions.filter(id=>winners.every(g=>g.includes(id))));
 a.deepEqual(v.joint.feasible,actions.filter((id,j)=>pay.every((xs,i)=>xs[j]>=fs[i])));
 if(!floors)a.deepEqual(v.joint.accepted,v.joint.frontier);
 payoffs+=actions.length*fs.length;
 return v
}
for(const k of Object.keys(C.modes)){
 const z=S.run(S.sample(k));worlds+=z.worlds.length;
 const first=check(z,null,null,true);
 a.deepEqual(first,F.run({origin:z.input,world:null,floors:null}));
 a.deepEqual(first,F.from21(z));
 for(const w of z.worlds)check(z,w);
 check(z,z.worlds.at(-1),z.agents.map(()=>1),true)
}
const b=S.run(S.sample('bridges')),q=F.from21(b,'W10');
a.equal(q.joint.status,'plural');a.deepEqual(q.floors,[0,0]);a.deepEqual(q.joint.accepted,['East','West']);
a.deepEqual(F.from21(b,'W10',[1,1]).joint.conflicts,[{members:['Courier','Archivist'],witnesses:[{omit:'Courier',plan:'West'},{omit:'Archivist',plan:'East'}]}]);
a.deepEqual(F.from21(b,'W10',[1,0]).joint.accepted,['East']);
a.deepEqual(F.from21(b,'W10',[0,1]).joint.accepted,['West']);
a.deepEqual(F.from21(b,'W11',[1,1]).joint.unanimous,['East']);
a.deepEqual(F.from21(b,'W11',[1,1]).joint.purposes[0].gains,[11,9]);
const partial=S.use(b);a.deepEqual(partial.worlds,['W10','W11']);
a.equal(check(partial,null).world,'W10');
const only=S.step(partial,{kind:'see',feature:'EastDry',bit:1});
a.equal(only.input.report.world,'W10');a.equal(check(only,null).world,'W11');
a.equal(check(only,null).origin.steps.length,2);deny(()=>F.from21(only,'W10'));
a.equal(check(S.step(only,{kind:'goal',goal:'Archivist'}),null).joint.status,'unanimous');
const none=S.step(only,{kind:'see',feature:'EastDry',bit:0});
a.deepEqual(none.worlds,[]);deny(()=>F.from21(none));
const conditional=S.step(b,{kind:'experience',action:'East',outcome:'FastWet'});a.equal(check(conditional,null).world,'W10');
const custom=n=>{
 const s=C.example('bridges');
 s.goals=seq(n).map(i=>({id:'Goal'+i,scores:[-10000,10000-i,10000*(i%2)-1,i-4]}));
 return S.run(S.start(s))
};
for(const n of [1,6])deny(()=>F.from21(custom(n)));
for(const n of [2,3,4,5]){
 const z=custom(n);
 check(z,'W10',seq(n).map(i=>i?10000:-10000));check(z,'W11')
}
const u=C.example('bridges');
u.actions=['constructor','hasOwnProperty'];u.goals.reverse();u.worlds.reverse();
check(S.run(S.start(u)),null);
for(const w of ['Absent','',true,1,{},'constructor',['W10']])deny(()=>F.from21(b,w));
for(const v of [true,{},[],[1],[1,1,1],Array(2),[0,null],[1.1,2],[-10001,0],[0,10001],['0',1],[1,NaN]])deny(()=>F.from21(b,'W10',v));
for(const x of [null,{},q,b.input,'{','',JSON.stringify(q)])deny(()=>F.from21(x));
for(const x of [null,{},q,{origin:b.input},{origin:b.input,world:null},{origin:b,world:null,floors:null},{origin:b.input,world:'W10',floors:null,extra:1}])deny(()=>F.run(x));
for(const change of [v=>v.agents[1].decision.totals[0]++,v=>v.worlds.reverse(),v=>v.forms.svg+=' ',v=>v.input.report.claims[0].bit=0,v=>v.agents.pop()]){
 const y=copy(b);change(y);deny(()=>F.from21(y));deny(()=>F.from21(JSON.stringify(y)))
}
for(const change of [v=>v.joint.accepted.pop(),v=>v.world='W11',v=>v.joint.purposes[0].strict=true,v=>v.floors[0]=1,v=>v.invalid=true,v=>v.origin.steps.push({kind:'see',feature:'EastDry',bit:1})]){
 const y=copy(q);change(y);a(!F.verify(y));refusals++
}
a(!F.verify(null));refusals++;
console.log('Forum22 passed. '+worlds+' earlier worlds, '+panels+' conditional comparisons, '+payoffs+' independently checked action scores and '+refusals+' refusals.');
