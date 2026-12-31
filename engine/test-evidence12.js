// Independent checks of the prequential, versioned prediction task.
// All data are synthetic. No human responses are used.
'use strict';
const a=require('node:assert/strict');
const {Evidence12:E,Syntax10:S}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x));
const demo=E.demo(),original=copy(demo),result=E.run(demo.defs,demo.csv),g=result.generations;
a.deepEqual(demo,original);
a.deepEqual(g.map(x=>x.action),['adopt','retain','revise','retain','retire','wait','reinstate','retain']);
a.deepEqual(g.map(x=>x.before),[null,'Cleared','Cleared','DayPass','DayPass',null,null,'Cleared']);
a.deepEqual(g.map(x=>x.after),['Cleared','Cleared','DayPass','DayPass',null,null,'Cleared','Cleared']);
a.deepEqual(g.map(x=>x.forecastVersion),[null,1,1,2,2,null,null,3]);
a.deepEqual(g.map(x=>x.version),[1,1,2,2,null,null,3,3]);
a.deepEqual(g.map(x=>x.gain),[0,8,0,4,-4,0,0,8]);
a.deepEqual(g.map(x=>x.errors),[8,0,4,0,4,0,8,0]);
a.deepEqual(result.totals,{n:256,errors:24,baselineErrors:40,gain:16,accuracy:232/256,baselineAccuracy:216/256});
a.equal(result.repeated,224);a.equal(result.verified,true);
a.deepEqual(result.versions.map(v=>[v.name,v.from,v.until]),[['Cleared',1,3],['DayPass',3,5],['Cleared',7,null]]);
a.deepEqual(result.states.map(z=>z.state),['candidate','active','retired','candidate','candidate']);
a.equal(result.active,'Cleared');
a.deepEqual(result.versions[0].body,result.versions[2].body);
a.notEqual(result.versions[0].body,result.versions[2].body);
a.notEqual(result.versions[0].body,demo.defs[1].body);
for(const step of g){
  const v=result.versions.filter(z=>z.from<step.generation&&(z.until===null||step.generation<=z.until));
  a.equal(v.length,step.before?1:0);
  a.equal(v[0]?.name??null,step.before);
  if(step.version!==null)a.equal(result.versions[step.version-1].name,step.after)
}
a(E.replay(demo.defs,demo.csv,result));
a(E.replay(demo.defs,demo.csv,JSON.stringify(result)));
a(!E.replay(demo.defs,demo.csv,'invalid JSON'));
for(const tamper of [
 r=>r.versions[0].body[1]='Other',r=>r.versions[1].until=3,r=>r.active='Base',
 r=>r.generations[1].errors++,r=>r.generations[1].scores[0].loss++,r=>r.generations[0].action='wait',
 r=>r.totals.n++,r=>r.policy.weights[0]++,r=>r.states.pop()
]){
  const fake=copy(result);tamper(fake);a(!E.replay(demo.defs,demo.csv,fake))
}
const lines=demo.csv.split('\n');
for(let i=1;i<=8;i++){
  const cut=E.run(demo.defs,lines.slice(0,32*i+1).join('\n'));
  a.deepEqual(cut.generations,g.slice(0,i));
  const flip=lines.map((line,j)=>j<=32*i?line:line.slice(0,-1)+(1-Number(line.at(-1)))).join('\n');
  a.deepEqual(E.run(demo.defs,flip).generations.slice(0,i),cut.generations)
}
const reversed=[lines[0]];
for(let i=0;i<8;i++)reversed.push(...lines.slice(1+i*32,33+i*32).reverse());
a.deepEqual(E.run(demo.defs,reversed.join('\n')),result);
a.deepEqual(E.run(demo.defs,demo.csv.replaceAll('\n','\r\n')+'\r\n'),result);
a.deepEqual(E.run(demo.defs.slice().reverse(),demo.csv).generations,g);

// Check the threshold at and just below exactly five percentage points.
// row[0] is a proposed Boolean decision, row[1] is its observed outcome.
const single=[{name:'Weather',body:'Rain'}];
const tag=(groups,k='Rain')=>['generation,'+k+',outcome',...groups.flatMap((rows,g)=>rows.map(([v,y])=>[g+1,v,y].join(',')))].join('\n');
const decide=rows=>E.run(single,tag([rows])).generations[0];
const rep=(n,...pattern)=>Array.from({length:n},()=>pattern);
const five=[...rep(10,1,1),...rep(9,1,0),...rep(1,0,0)];
// Swap one false positive for a false negative. Both branches now have support.
five[0]=[0,1];five[10]=[0,0];
a.equal(decide(five).action,'adopt');
a.equal(decide(five).scores[0].margin,.05);
a.equal(decide(five.concat([[0,0]])).action,'wait');
a.equal(decide([...rep(17,0,0),[1,1]]).action,'wait');
a.equal(decide([...rep(4,0,0),...rep(3,1,1)]).action,'wait');
a.equal(decide([...rep(4,0,0),...rep(4,1,1)]).action,'adopt');
const stream=E.run(single,tag([[...rep(6,1,1),...rep(2,0,0)],[...rep(20,0,0)]]));
a.equal(stream.generations[1].baseline,1);
a.equal(stream.generations[1].action,'retire');
a.equal(stream.generations[1].scores[0].support,1.5);
a(!stream.generations[1].scores[0].enough);
const missing=E.run([...single,{name:'Hidden',body:'Coast'}],tag([five]));
a.equal(missing.active,'Weather');a.deepEqual(missing.skipped,[{name:'Hidden',missing:['Coast']}]);
a.equal(missing.states[1].state,'unavailable');
a(E.run([],tag([five])).generations.every(x=>x.action==='wait'));
a.equal(E.run(single,tag([five],'Other')).active,null);
a(E.run(single,tag([five,five]).replaceAll('\n2,','\n5,')).warnings.some(v=>v.includes('Gaps')));
const twins=[{name:'Later',body:'Rain'},{name:'Early',body:'Rain'},{name:'Longer',body:['and','Rain','Rain']}];
a.equal(E.run(twins,tag([five])).active,'Early');
const inertia=[{name:'A',body:'One'},{name:'B',body:'Two'}];
const blocks=[20,1,11].flatMap((diff,i)=>Array.from({length:20},(_,j)=>{
 const y=j%2,flip=Number(j<diff);
 return [i+1,i?y^flip:y,i?y:y^flip,y].join(',')
}));
const settled=E.run(inertia,['generation,One,Two,outcome',...blocks].join('\n'));
a.deepEqual(settled.generations.map(x=>x.action),['adopt','retain','revise']);
a.equal(settled.active,'B');

// Independent truth-mask experiment. An oracle that never calls Pari's
// evaluators recomputes weighted decisions, errors and exact supports.
const formulas=['L & !L','!L & !R','!L & R','!L','L & !R','!R','(L & !R) | (!L & R)','!(L & R)',
  'L & R','(L & R) | (!L & !R)','R','L -> R','L','R -> L','L | R','L | !L'];
const defs=formulas.map((text,i)=>({name:'C'+i,body:S.expression(text)}));
const bit=(mask,j)=>(mask>>j)&1;
const size=x=>typeof x==='string'?1:1+x.slice(1).reduce((n,z)=>n+size(z),0);
let count=0,checks=0;
for(let trial=0;trial<16;trial++){
 const batches=Array.from({length:16},(_,i)=>Array.from({length:8+((i+trial)%6)*3},(_,j)=>{
   const k=(j+i)%4,m=(trial+i*7)%16;
   return {k,y:bit(m,k)^Number((j*7+i*3+trial)%19===0)}
 }));
 const csv=['generation,L,R,outcome',...batches.flatMap((arr,i)=>arr.map(({k,y})=>[i+1,k>>1,k%2,y].join(',')))].join('\n');
 const r=E.run(defs,csv);
 let current=null,baseline=0;
 for(let i=0;i<batches.length;i++){
   const x=r.generations[i],rows=batches[i];
   a.equal(x.before,current);a.equal(x.baseline,baseline);
   a.equal(x.baselineErrors,rows.filter(z=>z.y!==baseline).length);
   a.equal(x.errors,rows.filter(z=>(current?bit(+current.slice(1),z.k):baseline)!==z.y).length);
   const weighted=batches.slice(Math.max(0,i-3),i+1).reverse().flatMap((group,j)=>group.map(z=>({...z,w:4**(-j)})));
   const mass=predicate=>weighted.reduce((n,z)=>n+(predicate(z)?z.w:0),0);
   const n=mass(()=>true),y=mass(z=>z.y),constant=Math.min(y,n-y);
   baseline=Number(y*2>n);
   a.equal(x.constantLoss,constant/n);a.equal(x.effectiveRows,n);
   const ranking=defs.map(({name,body},mask)=>{
     const mistakes=mass(z=>z.y!==bit(mask,z.k)),yes=mass(z=>bit(mask,z.k));
     const score=x.scores.find(q=>q.name===name);
     a.equal(score.loss,mistakes/n);a.equal(score.yes,yes);a.equal(score.no,n-yes);
     a.equal(score.margin,(constant-mistakes)/n);
     const supported=Math.min(yes,n-yes)>=2&&n>=8;
     const good=supported&&mistakes<constant;
     const qualifies=supported&&(constant-mistakes)*20>=n;
     a.equal(score.eligible,qualifies);a.equal(score.viable,good);
     checks++;
     return {name,size:size(body),mistakes,good,qualifies}
   }).sort((u,v)=>u.mistakes-v.mistakes||u.size-v.size||(u.name<v.name?-1:1));
   const best=ranking.find(z=>z.qualifies),inc=ranking.find(z=>z.name===current);
   if(!inc?.good||(best&&(inc.mistakes-best.mistakes)*20>=n))current=best?.name??null;
   a.equal(x.after,current);count++
 }
}
let bad=0;
const invalid=(d,csv)=>{a.throws(()=>E.run(d,csv));bad++};
const ok='generation,Rain,outcome\n1,1,0';
for(const text of [
 '',null,ok.split('\n')[0],ok.replace('Rain','Rain,Rain'),ok.replace('Rain','outcome'),ok.replace('Rain','2Cold'),
 ok.replace('generation','time'),ok.replace('outcome','yield'),ok+'\n1,0',ok+'\n1,0,3',ok+'\n1,y,0',
 ok+'\n0,0,1',ok+'\n-1,0,0',ok+'\n1.5,0,0',ok+'\n4,1,1\n3,1,1',ok+'\n1,,1',ok+'\n1000000000,1,0',
 ok+'\n1,0,0'.repeat(4096),ok+'\n'.repeat(240001),ok+Array.from({length:65},(_,i)=>'\n'+(i+2)+',1,1').join('')
])invalid(single,text);
for(const invalidDefs of [
 null,[null],[...single,...single],[{name:'Rain',body:'Rain'}],[...single,{name:'Nested',body:'Weather'}],
 [{name:'1Term',body:'Rain'}],[{name:'Rule',body:['not']}],[{name:'Rule',body:['maybe','Rain']}],
 [{name:'Rule',body:['or','Rain',5]}],Array.from({length:17},(_,i)=>({name:'C'+i,body:'Rain'}))
])invalid(invalidDefs,ok);
console.log('Eight generation prefixes, delayed updates, version history, archived meanings, ties, retirement, reinstatement and changed records passed.');
console.log(count+' independent generation decisions and '+checks+' weighted truth-mask scores verified. '+bad+' invalid tables or dictionaries rejected.');

// On the complete release, rerun admission decisions one generation at a
// time with structural pruning enabled. Earlier definitions cannot depend
// on a concept that only exists in the current display dictionary.
const {Ontology12:O,Demo12:D,Glyph12:G,Origin12:R}=require(process.argv[2]||'./pari.js');
if(O&&D&&G&&R){
 let d=O.analyze(D.access,lines.slice(0,33).join('\n'),16,true);
 for(let i=1;i<8;i++){
   const prev=d,archive=z=>z.versions.map(v=>[v.name,v.definition,JSON.stringify(v.defs)]),old=archive(prev);
   d=O.append(prev,lines.slice(32*i+1,32*(i+1)+1).join('\n'));
   a.deepEqual(archive(d).slice(0,old.length),old);
   a.deepEqual(d.evidence.generations.slice(0,i),prev.evidence.generations);
   a.deepEqual(d.report,prev.report)
 }
 a.deepEqual(d.evidence.totals,result.totals);a.equal(d.versions.length,3);
 a(d.archive.length>0);
 for(const v of d.versions){
   a.deepEqual(R.lex(v.defs).expanded.at(-1).body,v.body);
   const key=G.lexicon(d.full,v.defs),back=G.read(G.draw(d.full,v.defs,key),key);
   a.deepEqual(back,{tree:d.full,defs:v.defs})
 }
 console.log('Seven appended batches preserved prior terms and scores. Three archived forecasts recovered from text-free geometry after pruning.')
}
