// Independent check of observation coverage and validator provenance.
// Invert the table into rejected-case sets; a sufficient panel covers
// precisely the invalid controls left by a stated collection of waivers.
'use strict';
const a=require('node:assert/strict');
const {Audit19:A}=require(process.argv[2]||'./pari.js');
const copy=t=>JSON.parse(JSON.stringify(t));
const subsets=xs=>Array.from({length:2**xs.length},(_,i)=>xs.filter((_,j)=>i&(1<<j)));
const key=xs=>xs.slice().sort().join('+'),sorted=xs=>xs.map(key).sort();
const same=(x,y)=>a.deepEqual(x.slice().sort(),y.slice().sort());
const eq=(x,y)=>a.deepEqual(sorted(x),sorted(y));
const minimal=xs=>xs.filter(s=>!xs.some(t=>t.length<s.length&&t.every(x=>s.includes(x))));
const shortest=xs=>xs.filter(s=>!xs.some(t=>t.length<s.length));
let cases=0,panels=0,trials=0,graphs=0,refusals=0,cycles=0;
function reject(fn){a.throws(fn);refusals++}
const labels=['X','Y','Z'];
const bits=i=>i.toString(2).padStart(3,'0');
const pattern=(n,m,k,g='111')=>({
 validators:labels.map((id,i)=>({id,uses:[['A','B','C'][i]]})),selected:labels,trust:[],
 worlds:[{id:'OK',valid:1,bits:g,faults:[]},{id:'N',valid:0,bits:bits(n),faults:['A','B']},
 {id:'M',valid:0,bits:bits(m),faults:['B','C']},{id:'K',valid:0,bits:bits(k),faults:[]}]
});
function check(input,graph=false){
 const d=A.run(input),V=input.validators.map(v=>v.id),W=input.worlds,G=W.filter(t=>t.valid),B=W.filter(t=>!t.valid);
 cases++;
 // Floyd-Warshall transitive closure with no reflexive edges given.
 const names=[...new Set([...V,...input.validators.flatMap(t=>t.uses)])];
 const reach=names.map(id=>names.map(k=>input.validators.find(v=>v.id===id)?.uses.includes(k)||false));
 for(let y=0;y<names.length;y++)for(let i=0;i<names.length;i++)for(let j=0;j<names.length;j++)reach[i][j] ||= reach[i][y]&&reach[y][j];
 const allowed=d.sources.filter(k=>!input.trust.includes(k)),additions=subsets(allowed),success=[],separate=[];
 const all=subsets(V).filter(t=>t.length);
 eq(all,d.panels.map(t=>t.ids));
 a.deepEqual(d.chosen,d.panels.find(p=>key(p.ids)===key(input.selected)));
 same(d.blind,B.filter(w=>!w.bits.includes('0')).map(w=>w.id));
 for(const row of d.panels){
   panels++;
   const ids=row.ids,cols=ids.map(k=>V.indexOf(k)),rejects=new Set(cols.flatMap(i=>W.filter(w=>w.bits[i]==='0').map(w=>w.id)));
   const missed=B.filter(w=>!rejects.has(w.id)),invalid=G.filter(w=>rejects.has(w.id));
   const allowed=w=>!w.faults.some(t=>input.trust.includes(t)),active=B.filter(allowed);
   same(row.rejected,invalid.map(w=>w.id));same(row.missed,missed.map(w=>w.id));
   same(row.remaining,missed.filter(allowed).map(w=>w.id));same(row.excluded,B.filter(w=>!allowed(w)).map(w=>w.id));a.equal(row.tested,active.length);
   const valid=additions.filter(add=>{
     trials++;
     const use=active.filter(w=>w.faults.every(f=>!add.includes(f)));
     return use.length>0&&use.every(w=>rejects.has(w.id))&&!invalid.length
   });
   const yes=valid.some(t=>t.length===0);
   a.equal(row.adequate,yes);eq(row.repairs,minimal(valid));
   const seen=j=>cols.filter(i=>i===j||reach[i][j]).length;
   const common=names.filter((n,j)=>seen(j)>1);
   const roots=names.filter((n,j)=>seen(j)&&!reach[j].some(Boolean));
   const circular=names.filter((n,j)=>seen(j)&&reach[j][j]);
   const disjoint=!common.length&&!circular.length&&ids.length>1;
   same(row.shared,common);same(row.roots,roots);
   a.equal(row.independent,disjoint);a.equal(!!row.cycles.length,!!circular.length);
   for(const loop of row.cycles){
     a.equal(loop[0],loop.at(-1));a(loop.length>=2);
     a(circular.includes(loop[0]));
     for(let i=0;i<loop.length-1;i++)a(input.validators.find(v=>v.id===loop[i]).uses.includes(loop[i+1]));
     cycles++
   }
   for(const v of circular)a(row.cycles.some(t=>reach[names.indexOf(v)][names.indexOf(t[0])]&&reach[names.indexOf(t[0])][names.indexOf(v)]));
   if(yes){success.push(ids);if(disjoint)separate.push(ids)}
 }
 eq(d.minimum,shortest(success));eq(d.independent,shortest(separate));
 same(d.necessary,d.chosen.repairs.length?d.sources.filter(t=>d.chosen.repairs.every(xs=>xs.includes(t))):[]);
 if(graph){
   graphs++;
   for(const path of d.paths){
     a(input.selected.includes(path[0]));
     for(let j=1;j<path.length;j++)a(input.validators.find(t=>t.id===path[j-1]).uses.includes(path[j]))
   }
   for(const v of input.selected)for(const q of d.chosen.roots){
     if(q===v||reach[names.indexOf(v)][names.indexOf(q)])a(d.paths.some(p=>p[0]===v&&p.at(-1)===q))
   }
 }
 return d
}
const expected={joint:'adequate',shared:'unsafe',trusted:'conditional',audited:'unsafe',cycle:'circular',hidden:'unsafe',blind:'unsafe',strict:'rejects'};
a.deepEqual(Object.keys(A.modes),Object.keys(expected));
for(const k of Object.keys(expected)){
 const u=A.example(k),d=check(u,true);a.equal(d.status,expected[k]);a.deepEqual(d,A.demo(k));a(A.verify(d));
 const bad=copy(d);bad.chosen.adequate=!bad.chosen.adequate;a(!A.verify(bad));
 const wrong=copy(d);wrong.paths=[];a(!A.verify(wrong));
}
a.deepEqual(A.demo().independent,[['Shape','Meaning']]);
a.deepEqual(A.demo('hidden').hidden,['Relay']);
a.deepEqual(A.demo('shared').necessary,['Key']);a.deepEqual(A.demo('audited').necessary,['Witness']);
a.deepEqual(A.demo('cycle').cycles,[['Shape','Key','Shape']]);
for(const k of ['Shape','Meaning']){
 const d=check({...A.example(),selected:[k]});a(!d.chosen.adequate);a.equal(d.chosen.remaining.length,1)
}
for(let i=0;i<512;i++){
 const x=pattern(i>>6,(i>>3)&7,i&7);
 for(const trust of [[],['B'],['A','C']])check({...x,trust});
 check(pattern(i>>6,(i>>3)&7,i&7,bits(i%8)));
 const y=pattern(6,5,3);y.validators=labels.map((id,j)=>({id,uses:labels.filter((_,n)=>i&(1<<(3*j+n)))}));
 check(y,true)
}
const issue=pattern(7,7,0);
eq(check(issue).chosen.repairs,[['A','C'],['B']]);
const vacuous=pattern(7,7,7);vacuous.worlds.pop();vacuous.trust=['B'];
a.equal(check(vacuous).status,'vacuous');vacuous.trust=[];a.deepEqual(check(vacuous).chosen.repairs,[]);
const big={validators:Array.from({length:6},(_,i)=>({id:'V'+i,uses:['S'+i]})),selected:['V0'],trust:[],
 worlds:Array.from({length:64},(_,i)=>({id:'D'+i,bits:i.toString(2).padStart(6,'0'),valid:+(i===63),faults:i===63?[]:['S'+i%10]}))};
const maximal=A.run(big);a(A.verify(maximal));a.equal(maximal.panels.length,63);a.equal(maximal.minimum[0].length,6);
const changed=copy(maximal);changed.input.worlds[0].bits='111111';a(!A.verify(changed));
const bads=[t=>t.validators=[],t=>t.worlds=[],t=>t.selected=[],t=>t.selected=['None'],t=>t.selected=['Shape','Shape'],
 t=>t.trust=['Unknown'],t=>t.trust=['Key','Key'],t=>t.sources=[],t=>t.validators[0].id='Meaning',t=>t.validators[0].uses=['A','A'],
 t=>t.validators[1].uses=['A','B','C','D','E'],t=>t.worlds[0].faults=['Key'],t=>t.worlds[0].valid=0,t=>t.worlds[0].valid='1',
 t=>t.worlds[1].bits='111',t=>t.worlds[1].bits='A1',t=>t.worlds[1].id='Good',t=>t.worlds[1].faults=['A','A'],
 t=>t.worlds[1].faults=['Bad name'],t=>t.worlds[1].label='accepted',t=>t.validators[1].id='1',t=>t.validators[1].uses=['A'.repeat(33)]];
for(const f of bads){const t=A.example('shared');f(t);reject(()=>A.run(t))}
for(const f of [t=>t.worlds.push({...t.worlds[1],id:'D64'}),t=>t.validators[0].uses.push('Eleven'),t=>t.validators.push({id:'V6',uses:[]})]){
 const t=copy(big);f(t);reject(()=>A.run(t))
}
reject(()=>A.example('toString'));reject(()=>A.run(null));
console.log('Audit19 passed. '+cases+' tables, '+panels+' panels, '+trials+' assumption trials, '+graphs+' dependency graphs, '+cycles+' cycle witnesses and '+refusals+' refusals.')
