// End-to-end semantic checks against the uncompressed 0.9 evaluator.
// These records deliberately include failed and undefined verdicts.
// Run with node test-independent11.js [./path/to/pari.js].
'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {Concept11:C,Book11:B,Glyph11:G,Mine11:M,Demo11:D,Verify:V,Ensemble:E,Syntax10:S}=require(process.argv[2]||'./pari.js');
const fixtures=(dir,ext)=>{
  const home=[path.resolve(__dirname,'..',dir),path.join(__dirname,'tmp10/kit',dir)].find(fs.existsSync);
  a(home,'No supplied '+dir+' directory.');
  return fs.readdirSync(home).filter(k=>k.endsWith(ext)).sort().map(k=>fs.readFileSync(path.join(home,k),'utf8'))
};
const clone=x=>JSON.parse(JSON.stringify(x));
const unchanged=(d,e)=>{
  a.deepEqual(d.full,e.full);
  a.deepEqual(d.tree,e.tree);a.deepEqual(d.defs,e.defs);
  a.deepEqual(V.report(d.doc),V.report(e.doc));
  a.deepEqual(d.metrics,e.metrics);
  a.deepEqual(d.proof,e.proof)
};
const checkedVerdicts=new Set();
let documents=0,expressions=0,refusals=0,explanations=0;
function reject(f){a.throws(f);refusals++}
function compare(source,d){
 const t=S.parse(source),raw=S.resolve(t),split=t.findIndex(k=>k[0]==='validate');
 a.deepEqual(t,d.full);
 a.deepEqual(V.report(raw),V.report(d.doc));
 a.equal(d.doc.status,V.parse(source).status);
 checkedVerdicts.add(d.doc.status);
 a(split>0);
 a.deepEqual(d.tree.slice(split),t.slice(split));
 a.deepEqual(S.parse(d.base),t);
 a.deepEqual(M.expand(d.tree,d.defs),t);
 // Check all rows, not just rows supporting a query or a first witness.
 for(let i=0;i<raw.runs.length;i++){
  const r=raw.runs[i],x=d.doc.runs[i];
  a.equal(x.agent,r.agent);
  a.deepEqual(x.all,r.all);a.deepEqual(x.rows,r.rows);
  a.deepEqual(x.mean,r.mean);a.deepEqual(x.events,r.events);
  a.deepEqual(x.graph,r.graph);a.deepEqual(x.checks,r.checks);
  a.deepEqual(x.queries,r.queries);a.deepEqual(x.decisions,r.decisions)
 }
 a.equal(d.proof.protected,true);
 a.equal(d.metrics.structure.saved,d.active.reduce((n,w)=>n+w.gain,0));
 a.equal(d.metrics.text.before,Buffer.byteLength(d.base));
 a.equal(d.metrics.text.after,Buffer.byteLength(d.text));
 a.deepEqual(B.read(d.text),{tree:d.tree,defs:d.defs});
 a.deepEqual(G.read(d.svg),{tree:d.tree,defs:d.defs});
 if(d.symbols){a.doesNotMatch(d.symbols,/<text|metadata|data-instruction/);a.deepEqual(G.read(d.symbols,d.key),{tree:d.tree,defs:d.defs})}
 for(const j of d.reasons){
   const def=d.defs.find(v=>v.name===j.name);a(def);
   const rawOp=x=>typeof x==='string'?0:1+x.slice(1).reduce((n,v)=>n+rawOp(v),0);
   a.equal(j.operations.before,rawOp(def.body)*j.contexts.reduce((n,c)=>n+c.reused,0));
   a.equal(j.operations.after,rawOp(def.body)*j.contexts.length);
   for(const row of j.contexts){
     const cases=raw.runs.find(r=>r.agent===row.agent).all;
     const evalOp=(expr,values)=>{
       if(typeof expr==='string'){
         const i=def.params.indexOf(expr),key=i<0?expr:row.args[i];
         a(Object.hasOwn(values,key));return values[key]
       }
       const l=evalOp(expr[1],values);
       if(expr[0]==='not')return !l;
       const r=evalOp(expr[2],values);
       return expr[0]==='and'?(l&&r):expr[0]==='or'?(l||r):(!l||r)
     };
     const yes=cases.filter(w=>evalOp(def.body,w.values)).length;
     a.equal(row.yes,yes);a.equal(row.total,cases.length);
     if(row.positive)a.equal(evalOp(def.body,row.positive.values),true);
     if(row.negative)a.equal(evalOp(def.body,row.negative.values),false);
     // Enumerate all completions of the reported explanation and every
     // strictly smaller witness-consistent set of premises independently.
     for(const [outcome,w,why] of [[true,row.positive,row.sufficientTrue],[false,row.negative,row.sufficientFalse]]){
       if(!w||row.fields.length>8){a(why==null);continue}
       if(j.contexts.indexOf(row)>=16)continue;
       a(why);
       const keys=Object.keys(why.facts);
       for(const k of keys)a.equal(why.facts[k],w.values[k]);
       const assignments=row.fields.reduce((worlds,k)=>worlds.flatMap(v=>[{...v,[k]:true},{...v,[k]:false}]),[{}]);
       const consistent=keys=>assignments.filter(v=>keys.every(k=>v[k]===w.values[k]));
       const survivors=consistent(keys);
       a(survivors.every(v=>evalOp(def.body,v)===outcome));
       a.equal(survivors.length,why.completions);a.equal(why.tested,assignments.length);
       const subsets=row.fields.reduce((sets,k)=>sets.concat(sets.map(s=>s.concat(k))),[[]]);
       for(const small of subsets.filter(s=>s.length<keys.length)){
         a(consistent(small).some(v=>evalOp(def.body,v)!==outcome),'A smaller sufficient set was missed')
       }
       explanations++
     }
     expressions+=cases.length
   }
 }
 documents++;return d
}
function allMedia(source,d){
 compare(source,d);unchanged(d,C.read(d.text));
 unchanged(d,C.fromDrawing(d.svg));
 if(d.symbols)unchanged(d,C.fromDrawing(d.symbols,d.key));
 unchanged(d,C.replay(JSON.stringify(C.audit(d))));
 a.deepEqual(C.check(d),d.proof);return d
}
const earlier=fixtures('validation','.pari.txt'),ens=fixtures('ensembles','.ensemble.txt');
a(earlier.length>=13&&ens.length>=7);
for(const text of earlier.concat(ens.map(src=>V.from(E.parse(src)).text))){
 const d=compare(text,C.analyze(text));
 for(const choice of d.candidates)compare(text,C.analyze(text,null,[choice.name]))
}
for(const src of Object.values(D))compare(src,C.analyze(src));
a(checkedVerdicts.has('fail')&&checkedVerdicts.has('pass')&&checkedVerdicts.has('unknown'));
console.log('Checked all supplied 0.9 validation and earlier Ensemble examples including optional costly folds, failed verdicts and undefined probabilities.');
const imported=V.gate.replace('query Departure Leave','query Departure Leave\n'+['Board','Pier','Port','Quay'].map(n=>'query Q'+n+' Open & !Leave').join('\n'));
const framed=allMedia(imported,C.analyze(imported));
a.equal(framed.doc.mode,'ensemble');
a.equal(framed.active[0].support,5);
a.deepEqual(framed.doc.model.packet,V.parse(imported).model.packet);
const local='lab Local\nagent Kim\nagent Ayo\ncoin A 1/2\ncoin B 1/4\ncoin C 1/2\nfor Kim observe Here A & B & !C\nfor Kim cause X A & B & !C\nfor Ayo cause X !A\nfor Ayo do C 1\nask Q X\nask Any A & B & !C\nvalidate Local\nfor Kim expect Mine Q eq 1\nfor Ayo expect Other Q eq 1/2\njustify Both Q';
const ld=allMedia(local,C.analyze(local));
a.deepEqual(ld.reasons[0].contexts.map(x=>[x.agent,x.reused,x.total,x.yes]),[['Kim',3,8,1],['Ayo',1,4,0]]);
const tautology='lab All\nagent Jo\ncoin A 0\nask One A | !A\nask Two A | !A\nask Three A | !A\nvalidate Audit\nexpect Certain One eq 1';
const all=compare(tautology,C.analyze(tautology));
a.deepEqual(all.reasons[0].contexts[0].sufficientTrue.facts,{});
a.equal(all.reasons[0].contexts[0].sufficientFalse,null);
const failed=allMedia(D.fail,C.analyze(D.fail));a.equal(failed.doc.status,'fail');
a(failed.doc.runs[0].checks.some(c=>c.status==='fail'&&c.witness));
const untested=D.access.replace('agent Ada','agent Ada\nagent Bea').replace(/\n(invariant|possible|expect|justify) /g,'\nfor Ada $1 ');
a.equal(compare(untested,C.analyze(untested)).doc.status,'untested');
const unknown=D.access.replace('ask Eligible','observe Void Badge & !Badge\nask Eligible');
a.equal(compare(unknown,C.analyze(unknown)).doc.status,'unknown');
const tied='lab Linked\nagent Kai\ncoin A 1/2\ncoin B 1/3\ncoin C 1/3\ncoin Safety 1/3\ncoin Link 1/2\n'+
 ['A','B','C'].map(x=>'cause V'+x+' ('+x+' & !Safety | '+x+') & Link').join('\n')+'\nask Query VA | VB | VC\nvalidate Plan\njustify Answer Query';
const cap=allMedia(tied,C.analyze(tied));
a(cap.active[0].params.length===1&&cap.active[0].distinct===3);
const flight=allMedia(D.routes,C.analyze(D.routes)),carry=allMedia(D.transfer,C.transfer(flight,D.transfer));
a.deepEqual(flight.defs,carry.defs);
a.deepEqual(carry.active[0].uses.map(q=>q.args),[['Reef'],['Headland'],['Cove']]);
const renamed=allMedia(D.routes,C.rename(flight,0,'Passable'));a.equal(renamed.defs[0].name,'Passable');
a.deepEqual(flight.full,renamed.full);a.deepEqual(flight.doc.runs[0].all,renamed.doc.runs[0].all);
a.equal(flight.defs[0].name,'XPeOrOvNoS');
for(const word of ['Zr1','Zr3','constructor','toString','given','for','Arg1']){
 const src=D.routes.replaceAll('North',word);
 const d=compare(src,C.analyze(src));
 a.equal(d.active[0].uses[0].args[0],word)
}
for(const word of ['Zr1','constructor','toString','valueOf'])compare(D.routes,C.rename(flight,0,word));
for(const word of ['North','Arg1','use','Bad Word','lab','R'.repeat(29),'1Zero'])reject(()=>C.rename(flight,0,word));
reject(()=>C.transfer(flight,D.transfer.replaceAll('Storm','Gale')));
reject(()=>C.transfer(flight,D.transfer.replaceAll('Permit | Override','Override | Permit')));
reject(()=>C.transfer(flight,D.transfer.replace('agent Kim','agent Kim\nagent '+flight.defs[0].name)));
console.log('Agent-local bindings, observer pins, tied argument columns, lexical placeholders, transferred names, fresh definitions and protected contracts passed.');
const access=allMedia(D.access,C.analyze(D.access)),name=access.defs[0].name;
const prepared=src=>C.read(src);
for(const head of [
 'concept Extra = Badge | Trained',
 'concept Loop = Loop | Badge',
 'concept One = Two | Badge\nconcept Two = One | Trained',
 'concept One = '+name+' | Trained',
 'concept '+name+' = Badge | Trained',
 'concept U(A,A) = A | Badge',
 'concept U(Alpha) = Trained | Badge',
 'concept U(Y) = U(Y)',
 'concept U = Badge',
 'concept X = Badge | Missing'
])reject(()=>prepared(head+'\n'+access.text));
for(const extra of [
 'invariant Preserve '+name,
 'possible Unsafe '+name,
 'equivalent Hidden '+name+' == Badge',
 'for Ada invariant Local '+name,
 'for Ada possible Local '+name
])reject(()=>prepared(access.text+'\n'+extra));
const tmp=flight.defs[0].name;
for(const call of [tmp+'()',tmp,tmp+'(North,West)',tmp+'('+tmp+'(North))',tmp+'(!North)',tmp+'(Zed)',tmp+'(North & South)'])
 reject(()=>prepared(flight.text.replace(tmp+'(North)',call)));
for(const action of [
 x=>x.definitions[0].body[1]='MadeUp',x=>x.metrics.structure.saved++,x=>x.checks.status='fail',
 x=>x.proof.cases++,x=>x.selection[0].uses[0].path[0]++,x=>x.automatic[0].name='Forged',
 x=>x.explanation[0].contexts[0].yes++,x=>x.compact=x.compact.replace('!Suspended','Suspended')
]){
 const bad=clone(C.audit(access));action(bad);reject(()=>C.replay(bad))
}
for(const action of [x=>x.tree[0][1]='Other',x=>x.svg+='<tag/>',x=>x.key.reverse(),x=>x.symbols='']){
 const bad=clone(access);action(bad);reject(()=>C.check(bad))
}
// An added field on a local threshold or decision may not disappear during normalization.
for(const field of ['for Ada decide Visit Eligible ge 1/2','for Ada threshold High Tide gt 1']){
 const x=access.text.replace('agent Ada','agent Ada\nuniform Tide 0 4 m\n'+field);
 a.equal(C.read(x).doc.status,'pass');
 for(const bad of [' Extra',' '+name,' Bad(Ada)'])reject(()=>prepared(x.replace(field,field+bad)))
}
// A manually supplied pair of definitions can hide potential uses of each
// other without containing a single embedded call. Count only the visible uses.
const partial='concept Short = A & B\nconcept Long = A & B & C & D & E\nlab Example\nagent Dana\n'+
 'ABCDE'.split('').map(x=>'coin '+x+' 1/2').join('\n')+'\nask One Short\nask Two Long\nvalidate Sample\njustify Check One';
const manual=C.read(partial);
a.deepEqual(manual.active.map(c=>c.support),[1,1]);
a.deepEqual(manual.doc.runs[0].queries.map(x=>x.p),['1/4','1/32']);
allMedia(manual.base,manual);
console.log(documents+' independent whole-model comparisons and '+expressions+' direct binding evaluations passed including all four verdicts.');
console.log(explanations+' sufficient explanations verified on every completion and compared with every smaller candidate subset.');
console.log(refusals+' unsafe rewrites, changed reports, ambiguous declarations, invalid calls or malformed lexical forms rejected.');
