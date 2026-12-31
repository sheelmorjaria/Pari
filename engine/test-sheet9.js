// Verify each saved textual, visibly encoded and reported representation of the same model.
'use strict';
const a=require('node:assert/strict'),P=require('node:path'),fs=require('node:fs');
const {Verify:V,ProofSheet:S,Ensemble:E}=require(process.argv[2]||'./pari.js');
const models=[P.resolve(__dirname,'../validation'),P.resolve(__dirname,'tmp9/validation')].find(fs.existsSync);
const ens=[P.resolve(__dirname,'../ensembles'),P.resolve(__dirname,'tmp8/kit/ensembles')].find(fs.existsSync);
const read=p=>fs.readFileSync(p,'utf8');
let total=0,changed=0;
function sheets(d){
 for(const {agent} of d.runs)for(const mode of ['fused','icons','words']){
   const svg=S.sheet(d.packet,mode,agent);
   a.match(svg,/ data-instruction="start"/);
   a.doesNotMatch(svg,/<script|<image|<foreignObject|href=|NaN|Infinity/);
   a.deepEqual(svg,S.view(d,mode,agent,true));
   const loaded=S.read(svg);
   a.deepEqual([loaded.mode,loaded.agent,loaded.d.packet],[mode,agent,d.packet]);
   a.deepEqual(V.report(loaded.d),V.report(d));total++;
   for(const edit of [
     s=>s.replace('width="1080"','width="1081"'),
     s=>s.replace('xml:space="preserve">','xml:space="preserve">Edited'),
     s=>s.replace(/<metadata[^>]*>[^<]+<\/metadata>/,''),
     s=>s.replace('</svg>','<path d="M0 0 L10 10"/></svg>'),
     s=>s.replace(/(<metadata[^>]*>)([^<]+)/,(_,start,meta)=>{
       const p=JSON.parse(decodeURIComponent(meta));p.packet.scope[1]='Tamper';return start+encodeURIComponent(JSON.stringify(p))
     })
   ]){const bad=edit(svg);a.notEqual(bad,svg);a.throws(()=>S.read(bad));changed++}
 }
}
const status={boundary:'fail',reverse:'fail',zero:'unknown'};
const files=fs.readdirSync(models).filter(f=>f.endsWith('.pari.txt'));a.equal(files.length,13);
for(const file of files){
 const key=file.split('.')[0],base=P.join(models,key),d=V.parse(read(base+'.pari.txt'));
 a.equal(d.status,status[key]||'pass',key);
 const saved=JSON.parse(read(base+'.report.json'));
 a.equal(V.replay(saved),true);a.deepEqual(saved,V.report(d));
 a.deepEqual(S.read(read(base+'.pari.svg')).d.packet,d.packet);
 sheets(d)
}
for(const name of fs.readdirSync(ens).filter(s=>s.endsWith('.ensemble.txt'))){
 const d=V.from(E.parse(read(P.join(ens,name))));sheets(d)
}
const extra=V.local.replace('validate Plans','for Ada observe Roster Staff\nvalidate Plans').replace('eq 3/8','eq 3/4');
const local=V.parse(extra);
a.equal(local.ok,true);a.deepEqual(local.runs.map(r=>r.queries[0].p),['3/4','7/8']);
a.deepEqual(local.runs.map(r=>r.rows.length),[2,4]);
const forced=V.edit(local,{kind:'append',line:'for Bo do Staff 0'});
a.equal(forced.status,'fail');a.deepEqual(forced.runs.map(r=>r.queries[0].p),['3/4','3/4']);
a.deepEqual(forced.runs.map(r=>r.decisions[0].answer),[true,false]);
for(const s of ['for Zo do Staff 0','for Ada do Foo 1','for Ada ask Unknown Staff','for Ada cause Access Working','for Bo decide Visit Entry ge 0','for Ada decide Other Entry lt 2','for Ada sample X Bo Rate 1 1'])a.throws(()=>V.edit(local,{kind:'append',line:s}));
const expanded=V.edit(local,{kind:'check',line:'invariant Long '+Array(31).fill('Staff').join(' | ')});
sheets(expanded);
const extra2=V.parse('lab Empty\nagent Jo\ncoin Bit .25\nobserve Void Bit & !Bit\nask One Bit\nvalidate Test retained\ninvariant No Bit\njustify NoMass One');
a.equal(extra2.status,'unknown');sheets(extra2);
const rectangle=S.view(V.parse(V.edge));
a.match(rectangle,/cx="933.6"[^>]*r="7" fill="#006c57"/);
a.match(rectangle,/cx="933.6"[^>]*r="7" fill="#fffefa"/);
const edge=V.parse(V.edge),alt=V.parse(V.edge.replace('gt 6','ge 6'));
a.equal(alt.ok,false);a.equal(alt.runs[0].checks[2].status,'pass');a.equal(alt.runs[0].checks[3].status,'fail');a.deepEqual(edge.runs[0].queries.map(q=>q.p),alt.runs[0].queries.map(q=>q.p));
const x=S.sheet(edge.packet),y=S.sheet(alt.packet);
a.throws(()=>S.read(y.replace(/<metadata[^>]*>[^<]+/,x.match(/<metadata[^>]*>[^<]+/)[0])));
a.throws(()=>S.read(y.replace('cx="933.6"','cx="922"')));
console.log(files.length+' validation triples, all Ensemble imports, local observations, local interventions and separate decision policies passed.');
console.log(total+' diagram round trips and '+changed+' rejected SVG changes across instructions, packet and visible geometry.');
