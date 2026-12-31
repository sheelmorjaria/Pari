'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {Stream13:T,Ground13:G,Relay13:R,Dialogue13:D,Ontology12:O}=require(process.argv[2]||'./pari.js');
const read=f=>fs.readFileSync(path.resolve(__dirname,process.argv[3]||'../grounding',f),'utf8');
const data={},list=JSON.parse(read('index.json'));a.equal(list.length,8);
for(const {id,suffix,...summary} of list){
 const raw=read(id+'.'+suffix),d=suffix==='relay.json'?R.replay(raw).data:G.replay(raw),t=d.current;
 a(G.verify(d));a.equal(read(id+'.csv'),d.csv);
 a.deepEqual(summary,{rows:d.rows.length,decisions:d.rounds.map(q=>q.action),grounded:t.gate.grounded,alignments:t.match.count,consistent:t.left.consistent,versions:d.book.length});
 if(d.dictionary){
  const w=O.read(d.dictionary.text);
  for(const [k,v] of Object.entries({'ontology.txt':w.text,'ontology.svg':w.svg,'symbols.svg':w.symbols}))a.equal(read(id+'.'+k),v);
  a.deepEqual(JSON.parse(read(id+'.key.json')),w.key);
 }
 data[id]=d
}
const {evolution:e,first:f}=data;
a.deepEqual(e,G.append(f,read('later.rows.csv')));
a.deepEqual(JSON.parse(read('dialogues.json')),[1,3,8,32].map(k=>D.play(e.meta,e.rounds,e.book,k)));
let r=R.start();
for(const line of read('discovery.csv').trim().split('\n').slice(1)){
 const t=r.data.current,x=r.data.rows.at(-1),c=r.data.meta.controls;
 a.equal([x.id,...c.map(k=>x.controls[k]),t.gate.grounded,t.match.count,t.left.consistent,t.left.formula,t.plan?T.word(c,t.plan.controls):'resolved'].join(','),line);
 if(t.plan)r=R.step(r,{type:'next'});
}
a(r.data.current.ready);
a.throws(()=>G.predict(f.meta,f.rows),/learning/);
a.throws(()=>G.predict(e.meta,e.rows.filter(r=>r.kind!=='test')),/one batch/);
const partial=G.run(T.write(f.meta,f.rows.slice(0,12).concat(Array(45).fill(f.rows[12]))));
a.equal(partial.current.novel,1);a.equal(partial.current.missing.length,3);
a.equal(partial.current.action,'provisional');a(!partial.current.certified);a.equal(partial.book.length,0);
a.equal(partial.dialogue.traffic,0);a.equal(partial.current.contest.items.at(-1).test.errors,0);
const header='batch,kind,control.Power,control.Dial,left.A,left.B,right.X,right.Y,outcome\n';
const rows='1,probe,0,0,0,0,0,0,0\n1,probe,0,1,0,1,0,1,0\n1,probe,1,0,1,0,1,0,1\n1,probe,1,1,1,1,1,1,1';
const bad=G.run(header+rows+'\n1,probe,0,0,0,1,0,1,0').current;
a.match(bad.reason,/E1 and E5/);a.equal(bad.certified,false);
const changed=G.run(header+rows+'\n2,probe,0,0,0,0,0,0,0\n2,probe,0,1,1,0,1,0,0\n2,probe,1,0,0,1,0,1,0\n2,probe,1,1,1,1,1,1,0').current;
a(changed.reGrounded);a.equal(changed.action,'suspend');
console.log('All eight grounding examples, exported diagrams, dialogue scores, probe sequence, test isolation, novelty and independent sensor drift checks passed.');
