'use strict';
const fs=require('node:fs'),a=require('node:assert/strict'),path=require('node:path');
const engine=path.resolve(__dirname,process.argv[2]||'pari.js');
const {Know17:K,Cases17:C,Sign17:G,Causal17:A,Bias17:B,Census17:E}=require(engine);
const root=path.resolve(__dirname,process.argv[3]||'../knowledge'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const lines=read('decisions.csv').trim().split('\n').slice(1);a.equal(lines.length,17);
const cases={};
for(const line of lines){
 const [id]=line.split(','),d=K.replay(read(id+'.knowledge.json')),{x,causal,bias}=d;cases[id]=d;
 a.equal(d.input.csv,read(id+'.reports.csv'));a.equal(x.complete,true);
 a.deepEqual(d.input.causal,JSON.parse(read(id+'.switch.json')));a(A.verify(d.causal));
 a.equal(read(id+'.rule.txt'),d.forms.text);a.equal(read(id+'.rule.svg'),d.forms.svg);
 const r=G.readGeometry(d.forms.svg);a.deepEqual(K.read(d.forms.svg),r);a.deepEqual(K.read(d.forms.text),r);a.deepEqual(r,x.plan.winner.rule);
 const trial=K.trial(d,r);a.equal(trial.value,x.proposal);a(trial.selected);
 a.equal([id,x.plan.winner.id,x.plan.peers.join(' '),...x.panels.slice(2).map(t=>t.actual.loss),x.passed,x.query.id,x.result??'withheld',causal.status,bias.switched].join(','),line)
}
const frozen=K.replay(read('frozen.knowledge.json')),late=read('later.reports.csv'),revision=read('revise.reports.csv');
a.deepEqual(K.append(frozen,late),cases.echo);a.deepEqual(frozen.x.plan,cases.echo.x.plan);a.equal(frozen.x.result,null);
a.deepEqual(K.revise(cases.shift,revision),cases.successor);a.deepEqual(K.replay(cases.successor),cases.successor);
a.deepEqual(K.append(K.freeze(cases.successor.input),K.later(cases.successor.input.csv)),cases.successor);
const short=revision.split('\n').filter((l,i)=>!i||l.includes(',choose,')).join('\n'),part=K.revise(cases.shift,short);
a.deepEqual(part,K.freeze(cases.successor.input));a(part.revision.old.complete);
a.equal(cases.successor.x.passed,false);a.equal(cases.successor.x.panels[3].actual.defer,96);
a.equal(cases.echo.x.result,1);a.equal(cases.echo.proof.hidden.total,15);a.equal(cases.echo.proof.hidden.witness.extra,2);
a.equal(cases.echo.x.by.report.no,5);a.equal(cases.echo.x.by.guarded.no,1);
a.equal(cases.echo.bias.switched,true);a.equal(cases.survey.bias.switched,false);
a.deepEqual(cases['switch-revision'].causal.history.map(t=>t.after.status),['conflict','refuted']);
a.deepEqual(C.replication(),JSON.parse(read('replications.json')));a.deepEqual(B.sweep(),JSON.parse(read('spellings.json')));
let rejected=0;
function deny(f){a.throws(f);rejected++}
for(const edit of [
 t=>t.forms.svg+='x',t=>t.x.plan.price=5,t=>t.x.plan.winner.rule.minimum=1,t=>t.x.panels.reverse(),t=>t.x.proposal=0,
 t=>t.causal.status='supported',t=>t.causal.probe.x=0,t=>t.proof.hidden.total++,t=>t.bias.expanded.id='M2',t=>t.x.result=0,
 t=>t.input.csv=t.input.csv.replace(/,query,\?,A,0,/,',query,?,A,1,'),t=>t.conclusion='true'
]){
 const b=JSON.parse(JSON.stringify(cases.echo));edit(b);deny(()=>K.replay(b))
}
const prev=cases.successor.input;
deny(()=>K.run({...prev,price:undefined}));deny(()=>K.run({...prev,price:2}));deny(()=>K.run({...prev,csv:prev.csv.replaceAll('Open,query','Wrong,query')}));
deny(()=>K.run({...prev,csv:prev.csv.replaceAll('L1,choose','C001,choose')}));deny(()=>K.run({...prev,csv:prev.csv.replaceAll('L1A','C001A')}));
deny(()=>K.run({...prev,csv:prev.csv.replaceAll('C273,study','New,study')}));
deny(()=>K.append(frozen,late.replaceAll('C177,check','C001,check')));deny(()=>K.append(frozen,late.replaceAll('C177A','C001A')));
deny(()=>K.append(cases.echo,late));deny(()=>K.revise(cases.successor,revision));deny(()=>K.revise(frozen,revision));
deny(()=>K.read('<svg/>'));deny(()=>K.read(cases.echo.forms.text+'!'));
const code=fs.readFileSync(engine,'utf8').split('module.exports=Object.freeze(')[0];
if(!process.argv[2])a(fs.readFileSync(path.join(__dirname,'..','Pari-0.22.html'),'utf8').includes(code));
console.log('Knowledge bundle passed. '+lines.length+' full audits, append and revision, loss, lineage controls, matched spellings and '+rejected+' rejected alterations or invalid requests.');
