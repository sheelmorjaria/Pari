'use strict';
const fs=require('node:fs'),a=require('node:assert/strict'),path=require('node:path');
const engine=path.resolve(__dirname,process.argv[2]||'pari.js');
const {Foundation18:K,Grounds18:G,Boundary18:B,Seal18:S,Logic18:L}=require(engine);
const root=path.resolve(__dirname,process.argv[3]||'../foundations'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const lines=read('decisions.csv').trim().split('\n').slice(1);a.equal(lines.length,23);
const cases={};
a.deepEqual(JSON.parse(read('comparisons.json')),require(engine).Distinguish18.all());
for(const line of lines){
 const [id]=line.split(','),d=K.replay(read(id+'.foundations.json')),{x,input,forms,grounds,boundary,warrant:{report:g}}=d;cases[id]=d;
 a.equal(input.csv,read(id+'.cases.csv'));a(x.complete);
 a.deepEqual(input.grounds,JSON.parse(read(id+'.grounds.json')));a(G.verify(grounds));a(G.verify(g));
 a.deepEqual(input.boundary,JSON.parse(read(id+'.boundary.json')));a(B.verify(boundary));a(B.verify(d.based));a(B.verify(d.free));
 a.equal(read(id+'.standard.txt'),forms.text);a.equal(read(id+'.standard.svg'),forms.svg);
 const r=S.readGeometry(forms.svg);a.deepEqual(K.read(forms.svg),r);a.deepEqual(K.read(forms.text),r);a.deepEqual(r,x.plan.candidates.find(q=>q.id===x.plan.selected).rule);
 a.equal([id,x.plan.lens,x.plan.best.join(' '),x.answer,x.aggregatePassed,x.assumptions.violations.length,g.status,g.necessary.join(' '),grounds.status,boundary.status].join(','),line)
}
const f=K.replay(read('frozen.foundations.json')),tail=read('later.cases.csv'),tied=K.replay(read('tied.foundations.json')),line=read('challenge.case.csv');
const narrowed=K.replay(read('narrowed.foundations.json'));
a.deepEqual(K.append(f,tail),cases.archive);a.deepEqual(K.challenge(tied,line),narrowed);a.equal(tied.x.plan.best.length,18);a.equal(narrowed.x.plan.best.length,8);
a.equal(narrowed.history[0].probe.separated,80);a.equal(tied.x.plan.probe.pairs,153);a.equal(narrowed.x.answer,'?');
const exclusion=L.challenge(tied.x.plan.best,'fact',[{formula:'(P&Q)',P:'N',Q:'B',R:'B'}]).best;
a(!(exclusion.formula==='P&Q'&&exclusion.P==='N'&&exclusion.Q==='B'));
const {archive,truth,register,reverse,conditional,silence,observed}=cases;
a.equal(archive.input.csv,truth.input.csv);a.equal(archive.x.answer,'N');a.equal(truth.x.answer,'T');a.equal(truth.free.yes,8);
a.equal(archive.x.reference.length,170);a.deepEqual(truth.warrant.report.necessary,['FaithfulFormula','Bivalence']);
a.deepEqual(register.x.plan,reverse.x.plan);a(register.warrant.report.necessary.includes('AbsenceMeansFalse'));
a(reverse.x.aggregatePassed);a.equal(reverse.x.assumptions.violations.length,82);a.equal(reverse.x.answer,'?');a(!reverse.warrant.report.grounded);
a(!conditional.x.passed);a.deepEqual(conditional.warrant.report.necessary,['FaithfulFormula','Bivalence','QueryReportsTrusted']);
a(!silence.x.aggregatePassed);a(silence.warrant.report.grounded);a.equal(silence.x.answer,'?');
a.equal(observed.boundary.answer,1);a.equal(observed.boundary.n,2);a.equal(observed.boundary.history.length,3);
const long='('.repeat(115)+'P'+')'.repeat(115),u=K.sample('register');u.csv=u.csv.replace('NewStation,P,','NewStation,'+long+',');a.equal(K.run(u).free.yes,4);
let rejected=0;
function deny(fn){a.throws(fn);rejected++}
for(const edit of [t=>t.x.answer='T',t=>t.x.peers[0].answer='T',t=>t.warrant.issue='T',t=>t.based.yes++,t=>t.free.no++,t=>t.forms.text+='!',
 t=>t.x.panels.reverse(),t=>t.grounds.necessary=[],t=>t.boundary.witness=null,t=>t.input.price=5,t=>t.input.lens='fact',
 t=>t.forms.svg+=' ',t=>t.x.plan.tradeoffs=[],t=>t.x.trace[0].record='?',t=>t.extra=0]){
 const v=JSON.parse(JSON.stringify(archive));edit(v);deny(()=>K.replay(v))
}
deny(()=>K.append(f,tail.replace('StationD161','StationD001')));deny(()=>K.append(f,tail.replace('D161','D001')));
deny(()=>K.append(f,tail.split('\n')[0]));deny(()=>K.append(archive,tail));deny(()=>K.challenge(archive,line));
deny(()=>K.challenge(tied,line.replace('P&Q','P')));deny(()=>K.challenge(tied,line.replace('Panel1','StationD001')));
deny(()=>K.challenge(tied,line.replace('000,F','???,?')));deny(()=>K.run({...u,price:undefined}));
deny(()=>K.run({...u,questions:[],hiddenLabel:true}));deny(()=>K.read('<svg/>'));
const code=fs.readFileSync(engine,'utf8').split('module.exports=Object.freeze(')[0];
if(!process.argv[2])a(fs.readFileSync(path.join(__dirname,'..','Pari-0.22.html'),'utf8').includes(code));
console.log('Foundations bundle passed. '+lines.length+' full audits, three frozen investigations, separating case, warrants, append, proof and world checks, both readings and '+rejected+' refusals.');
