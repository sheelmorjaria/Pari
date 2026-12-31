// Pari 0.6 catalogue audit. Only --write creates files, in the current directory.
// Each pair is solved without consulting the list of worked examples. A new
// signed link must be absent from the union of the two separately closed models.
'use strict';
const fs=require('node:fs'),a=require('node:assert/strict');
const {Pari:P,Packs:K,Equivalent:E,Mapping:M,catalogue:C,Pairs5:worked,Bridges,measurement5,
       ScaleDemo,Conflict6,Stories,stockStory6,Greenhouse,dependence6}=require('./pari.js');
const keys=m=>m.facts.map(f=>f.key).sort(), difference=(xs,ys)=>xs.filter(x=>!ys.has(x));
const status=(m,key)=>P.status(m,...key.split(' '));
const val=(m,n)=>m.values.find(v=>v.name===n).display;
const pairKey=(x,y)=>[x,y].sort().join('|');
const terms=s=>s.split(/\r\n?|\n/).map(line=>line.split('#')[0].trim().replace(/\s+/g,' ')).filter(line=>/^(type|object|relation) /.test(line));
const shared=(x,y)=>{const set=new Set(terms(y));return terms(x).filter(t=>set.has(t)).sort()};
const byID=new Map(C.map(p=>[p.id,p]));
const model=new Map(C.map(p=>[p.id,P.solve(p.source)]));
const rows=[],templates=[],actions=[],matrix=[],links=[],connections=[],evidence=[];
a.equal(C.length,17);a.equal(byID.size,C.length);

for(const p of C){
  const m=model.get(p.id),matches=E.coverage(m);
  a.deepEqual(K.identify(p.source).packs,[{id:p.id,version:'0.6'}]);
  a.equal(K.merge(p.source,p.source).source,p.source);
  for(const r of matches)templates.push({pack:p.id,rule:r.name,templates:r.templates.join(' '),pattern:r.templates.length?'template':'custom'});
  for(const mode of ['schema','vocabulary','full']){
    const re=P.solve(K.extract(m,mode));
    a.deepEqual(re.headers,m.headers);a.equal(re.rules.length,m.rules.length);a.equal(re.actions.length,m.actions.length);
    if(mode==='schema'){a.equal(re.objects.length,0);a.equal(re.tests.length,0)}
    if(mode==='full')a.deepEqual(keys(re),keys(m));
  }
  let bindings=0,active=0;
  for(const move of m.actions){
    const choices=P.matches(m,move.name);
    bindings+=choices.length;if(choices.length)active++;
    for(const b of choices){
      const after=P.transition(p.source,move.name,b);
      const ins=difference(keys(after.model),new Set(keys(m))),outs=difference(keys(m),new Set(keys(after.model)));
      a.deepEqual(keys(P.solve(after.source)),keys(after.model));
      const changes=m.values.filter(v=>!v.op&&v.display!==val(after.model,v.name))
        .map(v=>v.name+' '+v.display+' -> '+val(after.model,v.name));
      actions.push({pack:p.id,action:move.name,binding:Object.entries(b).map(([k,v])=>k+'='+v).join(' '),
        changed_inputs:changes.join(' | '),added_signed_links:ins.join(' | '),lost_signed_links:outs.join(' | ')});
    }
  }
  a(bindings>0,p.id+' has no available action');
  rows.push({pack:p.id,objects:m.objects.length,rules:m.rules.length,templates:matches.filter(x=>x.templates.length).length,
    actions:m.actions.length,available:bindings,denials:m.facts.filter(f=>f.neg&&!f.proof).length,
    conflicts:m.facts.filter(f=>!f.neg&&status(m,f.key)==='both').length,version:'0.6',types:m.types.length,
    relations:m.relations.length,values:m.values.length,tests:m.tests.length,active_actions:active,
    signed_facts:m.facts.length,direct_facts:m.facts.filter(f=>!f.proof).length,negative_facts:m.facts.filter(f=>f.neg).length});
}
a.deepEqual(templates.filter(r=>!r.templates).map(r=>[r.pack,r.rule]),[['workshop','releaseBatch']]);

// Count both signs separately. No positive or negative support can disappear
// on a pure merge. Keep a trace for every new sign, not just the chosen proof.
function auditPair(x,y){
  const id=x.id+' and '+y.id;
  const f=K.merge(x.source,y.source).model,b=K.merge(y.source,x.source).model;
  const first=keys(P.solve(x.source)),second=keys(P.solve(y.source));
  const prior=new Set([...first,...second]),final=keys(f),back=keys(b);
  a.deepEqual(final,back,id+' order');
  a.equal(f.rules.length,b.rules.length);a.equal(f.actions.length,b.actions.length);
  a.deepEqual(difference([...prior],new Set(final)),[],id+' lost signs');
  const added=difference(final,prior);
  a.deepEqual(added,difference(back,prior));
  for(const k of added)for(const trial of [f,b]){
    const fact=trial.facts.find(t=>t.key===k);
    a(fact?.proof?.keys.length,id+' unsupported difference '+k);
    a(fact.proof.keys.every(key=>trial.facts.some(t=>t.key===key)));
  }
  return {x,y,first,second,f,b,added,union:prior.size,shared:shared(x.source,y.source)};
}
const derived=new Map();
for(let i=0;i<C.length;i++)for(const other of C.slice(i+1)){
  const q=auditPair(C[i],other),neg=q.added.filter(k=>k.startsWith('! ')).length;
  if(q.added.length)derived.set(pairKey(q.x.id,q.y.id),q);
  matrix.push({pack_A:q.x.id,pack_B:q.y.id,A_then_B:'pass',B_then_A:'pass',identical_signed_evidence:'yes',
    shared_declarations:q.shared.length,union_facts:q.union,merged_facts:q.f.facts.length,new_signed_links:q.added.length,
    new_positive:q.added.length-neg,new_negative:neg,shared_terms:q.shared.join(' | ')});
}
a.equal(matrix.length,136);
a.equal(derived.size,13);
a.equal(worked.length,derived.size);
a.deepEqual(worked.map(w=>pairKey(w.a,w.b)).sort(),[...derived.keys()].sort(),'Examples must cover all and only connected standard pairs');
a.equal(new Set(worked.flatMap(w=>[w.a,w.b])).size,17);
function record(q,first,second,claim,why,mapRows=0,sourceShared=q.shared.length){
  const mode=mapRows?'mapped':'standard';
  a(q.added.includes(claim),claim+' is not a new sign');
  a(!q.first.includes(claim)&&!q.second.includes(claim));
  for(const m of [q.f,q.b])a.equal(status(m,claim),'yes');
  const proof=q.f.facts.find(f=>f.key===claim).proof;
  connections.push({first,second,claim,first_support:'absent',second_support:'absent',merged_status:'supported',
    rule:proof.rule,mode,shared_declarations:sourceShared,map_rows:mapRows,shared_after_map:q.shared.length,
    new_signed_links:q.added.length,explanation:why});
  for(const k of q.added){
    const trace=q.f.facts.find(f=>f.key===k).proof;
    links.push({pack_a:q.x.id,pack_b:q.y.id,shared_declarations:sourceShared,new_signed_link:k,
      mode,shared_after_map:q.shared.length,worked_claim:k===claim?'yes':'no',rule:trace.rule,premises:trace.keys.join(' | ')});
  }
}
for(const w of worked)record(derived.get(pairKey(w.a,w.b)),w.a,w.b,w.claim,w.why);
const standard=links.slice();
a.equal(standard.length,53);
a.equal(standard.filter(r=>r.new_signed_link.startsWith('! ')).length,21);
a.deepEqual(derived.get(pairKey('causality','festival')).added,['! Bell before Light','! Bell before Switch','! Light before Switch','Switch before Bell']);

// Comparison in the target vocabulary is essential. A renamed premise is
// still an input. Only the closure beyond the aligned union is a new sign.
a.equal(Bridges.length,3);
for(const bridge of Bridges){
  const base=byID.get(bridge.base),map=M.parse(bridge.map);
  const plain=auditPair(base,bridge);
  a.equal(plain.shared.length,0);a.equal(plain.added.length,0);
  a(!keys(plain.f).includes(bridge.claim));
  const one=new Set(terms(base.source).map(s=>s.split(' ').slice(0,2).join(' ')));
  a(terms(bridge.source).every(s=>!one.has(s.split(' ').slice(0,2).join(' '))));
  const aligned=M.align(base.source,bridge.source,map);
  const q=auditPair(base,{id:bridge.id,source:aligned.source});
  const direct=K.merge(base.source,bridge.source,{map});
  a.deepEqual(keys(q.f),keys(direct.model));
  a.equal(direct.mapping.length,map.length);
  record(q,bridge.base,bridge.id,bridge.claim,bridge.why,map.length,plain.shared.length);
}
a.equal(links.length-standard.length,6);

const merge=ordered=>ordered.reduce((source,p)=>K.merge(source,p.source).source,'');
const text=merge(C),combined=P.solve(text),reverse=P.solve(merge(C.slice().reverse()));
a.deepEqual(keys(combined),keys(reverse));
a.equal(combined.headers.length,C.length);
a.equal(combined.actions.length,reverse.actions.length);a.equal(combined.rules.length,reverse.rules.length);
const allPrior=new Set([...model.values()].flatMap(keys)),combinedKeys=keys(combined);
a.deepEqual(difference([...allPrior],new Set(combinedKeys)),[]);
const combinedNew=difference(combinedKeys,allPrior);
const distinct=[...new Set(standard.map(r=>r.new_signed_link))].sort();
a.deepEqual(combinedNew,distinct);a.equal(distinct.length,49);
for(const key of combinedKeys){
  const fact=combined.facts.find(f=>f.key===key),proof=fact.proof;
  const providers=C.filter(p=>model.get(p.id).facts.some(f=>f.key===key)).map(p=>p.id);
  evidence.push({signed_link:key,origin:proof?(proof.test?'test':'rule'):'statement',rule:proof?.rule||'',
    premises:proof?.keys.join(' | ')||'',isolated_packs:providers.join(' '),new_in_pairs:standard.filter(r=>r.new_signed_link===key).length});
}

// Check independent illustrations of the operators reported by the guide.
const time=byID.get('time').source,festival=byID.get('festival').source;
const renamed=time.replace('rule order:','rule earlier:').replace('rule reverse:','rule flip:').replaceAll('?a','?first').replaceAll('?b','?second');
a.equal(K.merge(festival,renamed).equivalent.length,2);
a.equal(K.merge(festival,renamed).model.rules.length,3);
const numbers=P.solve(measurement5.source);
a.deepEqual(['Total','Journey','Success'].map(n=>val(numbers,n)),['12','35','0.72']);
const tuned=P.solve(measurement5.source.replace('probability 0.70','probability 0.75'));
a.equal(status(tuned,'Van passes Check'),'no');a.equal(status(tuned,'Crate qualifies Check'),'unknown');
const conflict=P.solve(Conflict6.source);
a.equal(status(conflict,'Unit passes Inspection'),'both');a(conflict.warnings.length>0);
a.equal(status(P.solve(Conflict6.source.replace('Score ge Preferred ->','Score ge Preferred -> support')),'Unit passes Inspection'),'yes');
const dep=P.solve(dependence6.source);
a.deepEqual(['Low','High','Independent'].map(n=>val(dep,n)),['0.7','0.8','0.72']);
a.deepEqual(['guaranteed','impossible','underIndependence'].map(n=>status(dep,'Route '+n+' Target')),['unknown','unknown','no']);
const scenes=Stories.parse(stockStory6).scenes;
a.deepEqual(scenes.map(x=>val(x.m,'Stock')),['12','7','2']);
a.deepEqual(scenes.map(x=>status(x.m,'Store canSupply Bolts')),['yes','yes','no']);
a.deepEqual(scenes.map(x=>status(x.m,'Repair readyAt Store')),['yes','yes','unknown']);
function apply(src,name){
  const m=P.solve(src),b=P.matches(m,name);a.equal(b.length,1);
  return P.transition(src,name,b[0]).model;
}
const later=apply(time,'delay');
a.equal(val(later,'TravelTime'),'45');a.equal(status(later,'Departure withinWindow Arrival'),'no');
const revised=apply(byID.get('probability-bands').source,'revise');
a.equal(val(revised,'RainChance'),'0.35');a.equal(status(revised,'Rain meetsCutoff Likely'),'no');
const pump=Greenhouse.convert(Greenhouse.initial());
a.deepEqual([pump.model,apply(pump.source,'useOn'),apply(pump.source,'useOff')].map(m=>val(m,'chance')),['0.75','0.875','0.375']);
const freight=P.solve(ScaleDemo.source),post=apply(ScaleDemo.source,'suspend');
ScaleDemo.verify(freight);ScaleDemo.verify(post);
a.deepEqual([freight.facts.length,post.facts.length],[3906,2242]);
a.throws(()=>P.solve(ScaleDemo.source+'\nobject TooMany Stop'));

const totals={
  packs:C.length,pairs:matrix.length,directions:2*matrix.length,connections:connections.length,
  standardConnections:derived.size,mappedConnections:Bridges.length,
  standardNewSignsByPair:standard.length,standardDistinctNewSigns:distinct.length,
  standardNewPositiveByPair:standard.filter(r=>!r.new_signed_link.startsWith('! ')).length,
  standardNewNegativeByPair:standard.filter(r=>r.new_signed_link.startsWith('! ')).length,
  mappedNewSignsByPair:links.length-standard.length,individualRules:templates.length,
  templateRules:templates.filter(r=>r.templates).length,customRules:templates.filter(r=>!r.templates).length,
  activePacks:rows.filter(r=>r.available).length,availableBindings:actions.length,denyingPacks:rows.filter(r=>r.denials).length,
  disputedPacks:rows.filter(r=>r.conflicts).length,numericPacks:rows.filter(r=>r.values&&r.tests).length,
  combinedObjects:combined.objects.length,combinedRules:combined.rules.length,combinedFacts:combined.facts.length,
  combinedActions:combined.actions.length,combinedValues:combined.values.length,combinedTests:combined.tests.length,
  combinedNewSigns:combinedNew.length,freightBefore:freight.facts.length,freightAfter:post.facts.length
};
a.deepEqual([totals.combinedObjects,totals.combinedRules,totals.combinedFacts,totals.combinedActions],[68,29,178,21]);
console.log(totals);
if(process.argv.includes('--write')){
  const cell=value=>/[",\r\n]/.test(String(value))?'"'+String(value).replaceAll('"','""')+'"':String(value);
  const csv=(name,records)=>{
    const fields=Object.keys(records[0]);
    const lines=[fields.join(','),...records.map(row=>fields.map(k=>cell(row[k])).join(','))];
    fs.writeFileSync(name+'.csv',lines.join('\n')+'\n');
  };
  csv('standard-packs',rows);csv('rule-coverage',templates);csv('active-actions',actions);
  csv('merge-matrix',matrix);csv('connections',connections);csv('new-signed-links',links);csv('combined-evidence',evidence);
  fs.writeFileSync('combined.txt',text.trimEnd()+'\n');
  fs.writeFileSync('summary.json',JSON.stringify(totals,null,2)+'\n');
}
