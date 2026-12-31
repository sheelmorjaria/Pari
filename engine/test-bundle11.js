'use strict';
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict');
const {Concept11:C,Demo11:D,Predict11:P,Glyph11:G,Mine11:M,Syntax10:S}=require('./pari.js');
const load=f=>fs.readFileSync(path.join(__dirname,'../concepts',f),'utf8');
const index=JSON.parse(load('index.json')),seen=new Set(),all={};
a.equal(index.length,11);
for(const {id,source,counts,score,status,terms} of index){
  a(!seen.has(id));seen.add(id);
  const read=k=>load(id+'.'+k);
  const audit=JSON.parse(read('audit.json')),d=all[id]=C.replay(audit);
  a.deepEqual(d.metrics,counts);a.deepEqual(d.defs.map(c=>c.name),terms);
  a.equal(d.base,read('expanded.txt'));a.equal(d.text,read('concepts.txt'));a.equal(d.svg,read('concepts.svg'));a.equal(d.symbols,read('symbols.svg'));
  a.deepEqual(d.key,JSON.parse(read('key.json')));
  a.doesNotMatch(d.symbols,/<text|metadata|instruction|<title|\sid=|data-/);
  for(const x of [C.fromDrawing(d.svg),C.fromDrawing(d.symbols,d.key),C.read(d.text)]){
    a.deepEqual(x.full,d.full);a.deepEqual(x.tree,d.tree);a.deepEqual(x.defs,d.defs);
    a.equal(x.text,d.text);a.equal(x.doc.status,d.doc.status)
  }
  a.equal(Buffer.byteLength(d.text),counts.text.after);
  a.equal(Buffer.byteLength(d.base),counts.text.before);
  a.equal(Buffer.byteLength(d.svg),counts.svgBytes.after);
  a.equal(Buffer.byteLength(G.draw(d.full,[])),counts.svgBytes.before);
  if(score){
    a.equal(read('csv'),d.csv);
    const p=d.prediction;
    a.deepEqual(score,[p.train,p.test,p.baseline.brier,p.tree.brier,p.augmented.brier,p.expanded.brier]);a.equal(p.status,status);
    a(p.verified);a.equal(p.augmented.exact,p.expanded.exact)
  }else{a.equal(d.csv,null);a.equal(status,'none')}
  if(source==='automatic')a.deepEqual(C.audit(C.analyze(d.base,d.csv)),audit);
  const extra=JSON.parse(JSON.stringify(audit));
  extra.metrics.text.after++;a.throws(()=>C.replay(extra));
}
const {access,signals,islands,failed,manual,short,tie,shift,renamed}=all;
a.deepEqual(C.audit(C.transfer(signals,D.transfer,P.transfer)),C.audit(islands));
a.deepEqual(C.audit(C.rename(access,0,'Cleared')),C.audit(renamed));
a.deepEqual(C.audit(C.analyze(D.short,P.short,[M.discover(S.parse(D.short))[0].name])),C.audit(manual));
a.deepEqual(C.audit(C.analyze(D.access,P.sample)),C.audit(access));
a.deepEqual(access.defs,shift.defs);a.deepEqual(access.defs,tie.defs);
a.deepEqual([access,shift,tie].map(d=>d.prediction.status),['improved','worse','tie']);
a.deepEqual([short.defs.length,manual.metrics.structure.saved,manual.prediction.status],[0,-1,'improved']);
a.equal(failed.doc.status,'fail');a.equal(access.doc.status,'pass');
a.equal(access.reasons[0].contexts[0].yes,4);a.equal(access.proof.cases,32);
a.equal(islands.metrics.text.saved,-7);a.equal(islands.metrics.graphic.saved,-6);
a.equal(signals.prediction.repeat+islands.prediction.repeat,0);
const embedded=fs.readFileSync(path.join(__dirname,'../Pari-0.22.html'),'utf8');
a(embedded.includes(fs.readFileSync(path.join(__dirname,'pari.js'),'utf8').split('module.exports=Object.freeze(')[0]));
console.log('11 concept records replayed from disk. Checked 22 drawings, forecast comparisons, saved costs, transfer, negative controls, 11 changed audits and workbench engine identity.');
