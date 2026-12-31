// End-to-end checks of recursive discovery, quotient reconstruction and time-ordered learning.
// node test-ontology12.js [./path/to/pari.js]
'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {Ontology12:N,Origin12:O,Demo12:D,Meaning12:M,Evidence12:E,Glyph12:G,Syntax10:S,Verify:V,Ensemble:W,Concept11:C,Demo11:F}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x));
const fixtures=(folder,ext)=>{
 const root=[path.join(__dirname,'..',folder),path.join(__dirname,'tmp11/kit',folder)].find(fs.existsSync);
 a(root,'Supply the '+folder+' examples.');
 return fs.readdirSync(root).sort().filter(k=>k.endsWith(ext)).map(f=>fs.readFileSync(path.join(root,f),'utf8'))
};
let programs=0,restored=0,comparisons=0,refused=0;
function reject(fn){a.throws(fn);refused++}
// Independent expansion. No call to Origin12.expand, next, amend or inline.
function build(defs){
 const names=new Set(defs.map(d=>d.name)),known=new Map(),levels=new Map();
 const visit=t=>Array.isArray(t)?t.map(visit):(names.has(t)?known.get(t):t);
 for(const {name,body} of defs){
   const leaves=[body].flat(Infinity),deps=leaves.filter(x=>names.has(x));
   a(deps.every(x=>known.has(x)));
   levels.set(name,1+Math.max(0,...deps.map(x=>levels.get(x))));
   known.set(name,visit(body))
 }
 return {known,levels,visit}
}
function testTruth(x,y){
 const atoms=t=>Array.isArray(t)?t.slice(1).flatMap(atoms):[t];
 const fields=[...new Set(atoms(x).concat(atoms(y)))];
 function bit(t,mask){
   if(typeof t==='string')return !!(mask&(1<<fields.indexOf(t)));
   const v=bit(t[1],mask);
   if(t[0]==='not')return !v;
   const u=bit(t[2],mask);
   if(t[0]==='and')return v&&u;
   if(t[0]==='or')return v||u;
   a.equal(t[0],'implies');return !v||u
 }
 for(let i=0;i<2**fields.length;i++){a.equal(bit(x,i),bit(y,i));comparisons++}
}
function verify(d,source){
 const original=S.parse(source),ref=S.resolve(original),report=V.report(ref);
 const v=build(d.defs),expected=v.visit(d.tree);
 a.deepEqual(expected,original);a.deepEqual(d.full,original);
 a.equal(d.base,S.write(original));a.deepEqual(d.report,report);
 a.deepEqual(V.report(d.doc),report);
 a.equal(d.metrics.depth,Math.max(0,...v.levels.values()));
 a.equal(d.metrics.nodes,d.tree.flat(Infinity).length+d.defs.reduce((s,e)=>s+2+[e.body].flat(Infinity).length,0));
 a.equal(d.metrics.saved,original.flat(Infinity).length-d.metrics.nodes);
 a.equal(d.metrics.bytes,Buffer.byteLength(d.text));
 for(const n of d.nodes){
   a.equal(n.level,v.levels.get(n.name));a.equal(n.steps.length,n.level);
   a.deepEqual(S.expression(n.steps.at(-1)),v.known.get(n.name));
   a.deepEqual(n.raw,v.known.get(n.name))
 }
 for(const [i,h] of d.history.entries()){
   a.equal(h.index,i);a.equal(h.status,report.status);
   if(i)a(h.nodes<d.history[i-1].nodes,'Automatic discovery or structural retirement failed to reduce size')
 }
 a.deepEqual(N.restore(d.quotient),{tree:d.tree,defs:d.defs});
 const q=build(d.quotient.defs);
 for(const g of d.meaning.classes)for(const x of g.members)testTruth(v.known.get(x),q.known.get(g.name));
 a.deepEqual(G.read(d.svg),{tree:d.tree,defs:d.defs});
 a(d.symbols);a.doesNotMatch(d.symbols,/<text|metadata|data-instruction/);
 a.deepEqual(G.read(d.symbols,d.key),{tree:d.tree,defs:d.defs});
 programs++;return d
}
function replay(d){
 const a1=N.audit(d);
 a.deepEqual(N.audit(N.replay(JSON.stringify(a1))),a1);
 a.deepEqual(N.check(d),d.proof);
 for(const w of [N.read(d.text),N.fromDrawing(d.svg),N.fromDrawing(d.symbols,d.key)]){
   for(const k of ['defs','tree','text','base','meaning','full','report'])a.deepEqual(w[k],d[k]);
   restored++
 }
}
const earlier=fixtures('validation','.pari.txt'),ensembles=fixtures('ensembles','.ensemble.txt');
a(earlier.length>=13&&ensembles.length>=7);
const statuses=new Set();
for(const src of earlier.concat(ensembles.map(t=>V.from(W.parse(t)).text)))statuses.add(verify(N.analyze(src),src).doc.status);
for(const status of ['pass','fail','unknown'])a(statuses.has(status));
const changed=earlier.find(t=>t.startsWith('lab TwoPlans')).replace('ask Entry Access','ask Entry Access\nask Common Working & Staff given Working & Staff');
const scoped=verify(N.analyze(changed),changed);a.equal(scoped.nodes[0].references,3);
const framed=V.gate.replace('query Departure Leave','query Departure Leave\n'+['A','B','C'].map(n=>'query Seen'+n+' Open & !Leave').join('\n'));
const gate=verify(N.analyze(framed),framed);a.equal(gate.doc.mode,'ensemble');a(gate.defs.length);
function synthetic(seed){
 const text=['lab Sequence'+seed,'agent Kim',...['A','B','C','D','E','F','IsQ0'].map(k=>'coin '+k+' 1/2')];
 let term='A',j=0;
 for(let i=0;i<2+seed%4;i++){
   const op=['&','|','->'][(seed+i)%3];
   term='('+term+' '+op+' '+((seed>>i)&1?'!':'')+'BCDEF'[i]+')';
   for(let t=0;t<3;t++)text.push('ask Q'+(j++)+' '+term)
 }
 return text.concat('','validate Set'+seed,'possible Test A','justify Trace Q0').join('\n')
}
for(let i=0;i<12;i++){
 const src=synthetic(i),d=verify(N.analyze(src),src);
 a.equal(d.metrics.depth,2+i%4);a.equal(d.metrics.terms,d.metrics.depth);
 a(!d.defs.some(t=>t.name==='IsQ0'));
 for(let j=1;j<d.nodes.length;j++)a.deepEqual(d.nodes[j].deps,[d.nodes[j-1].name]);
 if(i===3)replay(d)
}
// At the depth limit only two truth classes survive, but every original
// spelling, including 14 aliases, must still be recoverable.
function deep(n){
 const list=Array.from({length:n},(_,i)=>'concept C'+(i+1)+' = !'+(i?'C'+i:'A'));
 return list.concat('','lab Deep','agent Lea','coin A 1/2','ask Reach C'+n,'','validate Audit','expect Rate Reach eq 1/2').join('\n')
}
const allLevels=N.read(deep(16)),allPlain=S.write(build(allLevels.defs).visit(allLevels.tree));
verify(allLevels,allPlain);a.equal(allLevels.metrics.depth,16);a.equal(allLevels.quotient.removed.length,14);
a.equal(allLevels.quotient.defs.length,2);a.equal(allLevels.quotient.patches.length,1);
const retired=verify(N.analyze(deep(16),null,16,true),allPlain);
a.equal(retired.metrics.terms,0);a.equal(retired.archive.length,16);
reject(()=>N.read(deep(17)));
for(const src of Object.values(F)){
 const flat=C.analyze(src),saved=copy(flat.defs);
 const d=verify(N.fromConcept(flat),src);
 a.deepEqual(flat.defs,saved);
 if(src===F.routes){a.equal(d.defs.length,5);replay(d)}
}
const access=verify(N.analyze(D.access),D.access),failed=verify(N.analyze(D.failing),D.failing);
a.equal(access.doc.status,'pass');a.equal(failed.doc.status,'fail');a.deepEqual(access.defs,failed.defs);
a.equal(access.metrics.depth,4);a.equal(access.metrics.terms,5);
a.deepEqual(access.history.map(m=>m.nodes),[171,158,140,131,127]);
for(let n=0;n<=4;n++){
 const p=verify(N.analyze(D.access,null,n),D.access);
 a.deepEqual(p.history,access.history.slice(0,n+1));a.equal(p.growth.more,n<4)
}
const aliases=N.read(D.aliases),plain=S.write(build(aliases.defs).visit(aliases.tree));
verify(aliases,plain);replay(aliases);
a.deepEqual(aliases.meaning.classes.map(g=>g.members),[['Cleared','Ready','Unless'],['Qualified','Admitted'],['Lenient'],['Barred']]);
a.equal(aliases.quotient.patches.length,4);
a(aliases.quotient.patches.some(p=>p.i>=0));
a.equal(aliases.quotient.removed.length,3);
a.deepEqual(aliases.quotient.defs.map(z=>z.name),['Cleared','Qualified','Lenient','Barred']);
const plan=N.analyze(D.aliases,null,16,true);verify(plan,plain);a(plan.archive.length);
const pruned=verify(N.analyze(D.access,null,16,true),D.access);
a.equal(pruned.metrics.saved,45);a.equal(pruned.archive.length,1);a.equal(pruned.metrics.depth,3);
a.deepEqual(pruned.archive[0].raw,access.nodes[0].raw);
const {csv}=E.demo(),rows=csv.split('\n'),header=rows.shift();
const batch=(lo,hi)=>rows.filter(t=>+t.split(',')[0]>=lo&&+t.split(',')[0]<=hi).join('\n');
let chain=N.assess(pruned,header+'\n'+batch(1,1));
for(const [lo,hi] of [[2,2],[3,4],[5,5],[6,7],[8,8]]){
 const old=copy(N.audit(chain)),next=N.append(chain,batch(lo,hi));
 a.deepEqual(N.audit(chain),old);a.deepEqual(next.evidence.generations.slice(0,lo-1),chain.evidence.generations);
 for(const [i,v] of chain.versions.entries())for(const k of ['binding','name','definition','from','body','defs'])a.deepEqual(next.versions[i][k],v[k]);
 chain=next
}
a.deepEqual(N.audit(chain),N.audit(N.analyze(D.access,csv,16,true)));
verify(chain,D.access);replay(chain);
a.deepEqual(chain.evidence.generations.map(g=>g.action),['adopt','retain','revise','retain','retire','wait','reinstate','retain']);
a.deepEqual(chain.versions.map(v=>[v.from,v.until]),[[1,3],[3,5],[7,null]]);
a.equal(chain.evidence.totals.errors,24);a.equal(chain.evidence.totals.baselineErrors,40);
for(const v of chain.versions){
 a.deepEqual(build(v.defs).known.get(v.name),v.body);
 a.deepEqual(G.read(G.draw([],v.defs)),{tree:[],defs:v.defs})
}
reject(()=>N.append(chain,batch(8,8)));reject(()=>N.append(chain,batch(6,7)));
reject(()=>N.append(access,batch(1,2)));reject(()=>N.append(chain,'9,1,0'));
const local=aliases.defs,remote=[{name:'Grant',body:S.expression('Valid & !Block')},{name:'Admitted',body:S.expression('Learned & Grant')},{name:'Cleared',body:S.expression('Learned & Grant')}];
const originals=copy([local,remote]),agreement=N.negotiate(local,remote,{Valid:'Badge',Block:'Banned',Learned:'Trained'});
a.deepEqual([local,remote],originals);a.equal(agreement.common.length,2);a.equal(agreement.result.conflicts.length,1);
a.deepEqual(N.agreement(JSON.stringify(agreement)),agreement);
a.deepEqual(G.read(agreement.svg),{tree:[],defs:agreement.common});
const withheld=N.negotiate(local,remote,{});a.equal(withheld.svg,null);a.deepEqual(N.agreement(withheld).common,[]);
for(const change of [x=>x.common.pop(),x=>x.result.conflicts.pop(),x=>x.svg+=' ',x=>x.map.Valid='Trained',x=>x.left.reverse()]){
 const q=copy(agreement);change(q);reject(()=>N.agreement(q))
}
for(const change of [x=>x.history.pop(),x=>x.proof.ledger=false,x=>x.quotient.patches.pop(),x=>x.quotient.removed[0].i++,
 x=>x.quotient.defs[0].name='Lost',x=>x.nodes[1].steps[0]='Lost',x=>x.checks.status='fail',x=>x.meaning.edges.pop(),x=>x.expanded+=' ',x=>x.format='other']){
 const q=copy(N.audit(aliases));change(q);reject(()=>N.replay(q))
}
for(const change of [x=>x.versions[1].body='Lost',x=>x.archive.pop(),x=>x.evidence.generations[0].errors++,x=>x.forecastVocabulary.reverse()]){
 const q=copy(N.audit(chain));change(q);reject(()=>N.replay(q))
}
for(const change of [x=>x.svg+=' ',x=>x.symbols+=' ',x=>x.key.reverse(),x=>x.defs[0].body='Changed',x=>x.tree.pop()]){
 const q={...aliases,defs:copy(aliases.defs),tree:copy(aliases.tree),key:copy(aliases.key)};change(q);reject(()=>N.check(q))
}
for(const s of ['concept First = Ready & Missing','concept Cleared = Cleared & Badge','concept Ready = Admitted','concept Ready = !Unknown','concept Ready = Cleared(X)','concept Ready(X) = X & Badge','concept Ready = Badge &','concept Ready = !Ready','concept Ready = Unless','concept Ready = !Cleared | Ready','concept Ready = Cleared & First']){
 reject(()=>N.read(D.aliases.replace('concept Ready = !Banned & Badge',s)))
}
for(const s of [D.aliases.replace('lab Distinctions','lab Distinctions Extra'),D.aliases.replace('Cleared = Badge','Badge = Badge'),
 D.aliases.replace('invariant Safe Badge','invariant Safe Cleared'),D.aliases.replace('Same First eq 3/8','Same First eq 3/8 extra'),
 D.aliases.replace('concept Ready','concept Cleared'),D.aliases.replace('concept Admitted','concept cause')])reject(()=>N.read(s));
for(const limit of [-1,17,0.5,'4',null])reject(()=>N.analyze(D.access,null,limit));
reject(()=>N.analyze(D.access,{},0));reject(()=>N.analyze(D.access,null,0,1));reject(()=>N.read(''));
console.log(programs+' full ontology checks across imported, generated and supplied models. Twelve discovered hierarchies up to five levels, a sixteen-level authored chain, '+comparisons+' independent alias checks and '+restored+' reopened texts and drawings passed.');
console.log('Ordered alias restoration, structural retirement, five appended evidence updates, archived versions, agent agreement and '+refused+' input or tamper rejections passed.');
