'use strict';
const a=require('node:assert/strict'),fs=require('fs'),path=require('path');
const {Ontology12:O,Origin12:R,Demo12:D,Evidence12:E,Glyph12:G,Meaning12:M,Syntax10:S}=require('./pari.js');
const read=s=>fs.readFileSync(path.join(__dirname,'..','ontology',s),'utf8'),load=s=>JSON.parse(read(s));
const list=load('index.json'),models={};
a.equal(list.length,7);
for(const {id,metrics,history,review} of list){
 const d=O.replay(read(id+'.ontology.json'));models[id]=d;
 a.deepEqual(d.metrics,metrics);a.deepEqual(d.history,history);a.deepEqual(d.review,review);
 const earlier=d.history;
 for(const r of earlier){
  const costs=review.measures;
  const dominated=earlier.some(x=>costs.every(k=>x[k]<=r[k])&&costs.some(k=>x[k]<r[k]));
  a.equal(review.frontier.includes(r.index),!dominated)
 }
 for(const [key,ext] of Object.entries({text:'ontology.txt',svg:'ontology.svg',base:'expanded.txt',symbols:'symbols.svg'}))a.equal(read(id+'.'+ext),d[key]);
 if(d.csv)a.equal(read(id+'.csv'),d.csv);
 a.deepEqual(d.key,load(id+'.key.json'));
 for(const x of [O.fromDrawing(d.svg),O.fromDrawing(d.symbols,d.key),O.read(d.text)]){
  a.equal(x.base,d.base);a.equal(x.text,d.text);a.deepEqual(x.report,d.report)
 }
 const fake=load(id+'.ontology.json');fake.review.frontier.push(888);a.throws(()=>O.replay(fake))
}
const {admissions:f,pruned:p,aliases:w,partial,failed}=models;
a.deepEqual(f.history.map(x=>x.errors),[40,40,32,24,24]);
a.deepEqual(f.history.map(x=>x.nodes),[171,158,140,131,127]);
a.deepEqual(p.review.frontier,[5]);a.equal(p.metrics.errors,24);a.equal(p.metrics.nodes,126);
a.equal(p.metrics.bytes,777);a.equal(p.metrics.marks,247);a.equal(f.review.earliestBest,3);
a.equal(w.quotient.removed.length,3);a.equal(failed.doc.status,'fail');
a.equal(f.proof.comparisons,160);a.equal(f.evidence.repeated,224);
a.deepEqual(f.evidence.generations.map(x=>x.action),['adopt','retain','revise','retain','retire','wait','reinstate','retain']);
for(const u of f.versions){
 const geo=G.read(read(u.name+'.definitions.svg'));
 a.deepEqual(geo,{tree:[],defs:u.defs});
 a.equal(read(u.name+'.definitions.txt'),u.defs.map(R.declare).join('\n'));
 a.deepEqual(u.body,R.lex(u.defs).expanded.at(-1).body)
}
const z=O.agreement(read('agents.agreement.json'));
a.equal(z.svg,read('agreed.definitions.svg'));a.equal(read('agreed.definitions.txt'),z.common.map(R.declare).join('\n'));
a.equal(z.result.shared.length,2);a.equal(z.result.unresolved.length,7);
a.deepEqual(z.result.conflicts[0].witnessBA,{Badge:true,Ban:false,Trained:false});
const g=O.append(partial,read('later-3-8.rows.csv'));
a.deepEqual(g.evidence.generations.slice(0,2),partial.evidence.generations);
a.deepEqual(g.evidence,O.analyze(D.access,E.demo().csv,2).evidence);
a.equal(O.read(read('workshop.ontology.txt')).doc.status,'pass');
const html=fs.readFileSync(path.join(__dirname,'..','Pari-0.22.html'),'utf8');
a(html.includes(fs.readFileSync(path.join(__dirname,'pari.js'),'utf8').split('module.exports=Object.freeze(')[0]));
console.log('Seven ontology archives, 14 geometric documents, three forecast dictionaries, two-agent agreement, historical replay, efficiency trade-offs and embedded engine identity passed.');
