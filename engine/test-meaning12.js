'use strict';
const a=require('node:assert/strict');
const {Meaning12:M,Syntax10:S}=require(process.argv[2]||'./pari.js');
const defs=o=>Object.entries(o).map(([name,text])=>({name,body:S.expression(text)}));
const clone=x=>JSON.parse(JSON.stringify(x));
let rejects=0;
function reject(f){a.throws(f);rejects++}
a.deepEqual(M.classify([]),{inputs:[],worlds:1,classes:[],edges:[],pairs:[]});
const narrow=defs({Broad:'A | B',Narrow:'A & B',Exact:'A',Same:'!!A',Other:'!A',Rule:'A -> B',Alternate:'!A | B',All:'A | !A',Void:'B & !B'});
const u=M.classify(narrow);
a.deepEqual(u.classes.map(c=>c.members),[['Broad'],['Narrow'],['Exact','Same'],['Other'],['Rule','Alternate'],['All'],['Void']]);
a.equal(u.classes.at(-1).kind,'contradiction');a.equal(u.classes.at(-2).kind,'tautology');
a(u.edges.some(e=>e.child==='Narrow'&&e.parent==='Exact'));
a(!u.edges.some(e=>e.child==='Narrow'&&e.parent==='Broad'));
a(u.pairs.some(p=>p.a==='Other'&&p.b==='Exact')===false);
a(u.pairs.some(p=>p.a==='Exact'&&p.b==='Other'&&p.relation==='disjoint'));
const parity=defs({X:'(!A & B) | (A & !B)',Y:'!(A & B) & (A | B)',Z:'!A | !B'});
a.equal(M.classify(parity).classes.length,2);
a.deepEqual(M.classify(parity).edges,[{child:'X',parent:'Z'}]);

// A fully independent reference uses integers as subsets of the four
// assignments. The subset lattice has 16 elements and 32 cover edges.
const namesA=['A','B'],namesB=['Z','Y'];
const truthMasks=[0,1,2,3];
const bit=(m,i)=>!!(m&(1<<i));
const compose=(m,names)=>{
 const terms=truthMasks.filter(i=>bit(m,i)).map(i=>names.map((k,j)=>bit(i,j)?k:'!'+k).join(' & '));
 return S.expression(terms.join(' | ')||names[0]+' & !'+names[0])
};
const make=(prefix,names)=>Array.from({length:16},(_,i)=>({name:prefix+i,body:compose(i,names)}));
const local=make('Left',namesA),remote=make('Right',namesB);
const lattice=M.classify(local),lattice2=M.classify(local.slice().reverse());
const edges=result=>result.edges.map(e=>e.child+'>'+e.parent).sort();
const expected=local.flatMap((d,i)=>truthMasks.filter(j=>!bit(i,j)).map(j=>d.name+'>'+local[i|(1<<j)].name)).sort();
a.equal(expected.length,32);
a.deepEqual(edges(lattice),expected);a.deepEqual(edges(lattice2),expected);
a.equal(lattice.pairs.length,120);
let verified=0;
function verify(p){
 const i=Number(p.a.slice(4)),j=Number(p.b.slice(p.b.startsWith('Right')?5:4));
 const both=i&j,onlyA=i&~j,onlyB=j&~i,neither=~(i|j)&15;
 a.equal(p.relation,i===j?'equivalent':both===i?'narrower':both===j?'broader':!both?'disjoint':'overlap');
 for(const [f,k,m] of [['witnessAB','onlyA',onlyA],['witnessBA','onlyB',onlyB],['both','both',both],['neither','neither',neither]]){
   const hits=truthMasks.filter(x=>bit(m,x));
   const witness=hits.length?{A:bit(hits[0],0),B:bit(hits[0],1)}:null;
   a.deepEqual(p[f],witness);a.equal(p.counts[k],hits.length)
 }
 verified++
}
lattice.pairs.forEach(verify);
const result=M.negotiate(local,remote,{Y:'B',Z:'A'});
a.equal(result.worlds,4);a.equal(result.pairs.length,256);a.equal(result.shared.length,16);
a.equal(result.conflicts.length+result.unresolved.length,0);
a.deepEqual(result.shared.map(d=>d.right[0]),remote.map(d=>d.name));result.pairs.forEach(verify);
a.equal(verified,376);
a.deepEqual(M.replay(JSON.stringify(result)),result);
a.deepEqual(M.negotiate(remote,local,{B:'Y',A:'Z'}).shared.map(d=>d.right[0]),local.map(d=>d.name));

// The same word does not grant authority to translate a primitive.
const unmapped=M.negotiate(local,local);
a.equal(unmapped.shared.length+unmapped.conflicts.length+unmapped.pairs.length,0);
a.equal(unmapped.unresolved.length,256);
const empty=M.negotiate([],[]);a.equal(empty.worlds,1);a.equal(empty.shared.length,0);
const d=M.demo(),original=clone(d);
const trial=M.negotiate(d.left,d.right,d.map);
a.deepEqual(d,original);
a.equal(trial.verified,true);
a.deepEqual(trial.shared.map(g=>[g.name,g.left,g.right]),[['Clear',['Clear','Pass'],['Ready','Access']],['Entry',['Access'],['Entry']]]);
a.deepEqual(trial.unmapped,['Escort']);a.deepEqual(trial.unmappedLeft,['Night']);
a.deepEqual(trial.inputs,['Badge','Ban','Trained']);a.equal(trial.worlds,8);
a.equal(trial.pairs.length,9);a.equal(trial.unresolved.length,7);
a.deepEqual(trial.unresolved.at(-1).missing,['Left.Night','Right.Escort']);
a.equal(trial.conflicts.length,1);
a.deepEqual(trial.conflicts[0].witnessBA,{Badge:true,Ban:false,Trained:false});
a.equal(trial.conflicts[0].witnessAB,null);
a.deepEqual(M.replay(trial),trial);
a.equal(M.classify(trial.shared).classes.length,2);
a.equal(M.negotiate(d.left,d.right,{...d.map,Escort:'Night'}).shared.length,3);
const swapped=M.negotiate(defs({Pass:'A',Enter:'!A'}),defs({Pass:'!B',Enter:'B'}),{B:'A'});
a.equal(swapped.conflicts.length,2);
a.deepEqual(swapped.shared.map(t=>t.name),['Shared1','Shared2']);
const overlaps=M.negotiate(defs({Q:'A -> B',Other:'A | B'}),defs({A:'!X | Y',W:'Y | X'}),{X:'A',Y:'B'});
a.deepEqual(overlaps.shared.map(t=>t.name),['Q','Other']);
const builtins=M.negotiate(defs({Q:'constructor & !toString'}),defs({W:'!hasOwnProperty & valueOf'}),{valueOf:'constructor',hasOwnProperty:'toString'});
a.equal(builtins.shared.length,1);
const atoms=Array.from({length:12},(_,i)=>'V'+i);
const wide=defs({Twelve:atoms.join(' & '),Eleven:atoms.slice(0,11).join(' & ')});
const c=M.classify(wide);
a.equal(c.worlds,4096);a.equal(c.classes[0].trueCount,1);a.equal(c.classes[1].trueCount,2);
a.equal(Object.values(c.pairs[0].witnessBA).filter(Boolean).length,11);
a.equal(c.pairs[0].witnessBA.V11,false);
a.equal(M.negotiate(wide,wide,Object.fromEntries(atoms.map(x=>[x,x]))).shared.length,2);
for(const change of [
 r=>r.shared[0].body='Badge',r=>r.map.Held='Badge',r=>r.trace.pop(),r=>r.verified=false,r=>r.pairs.pop(),
 r=>r.conflicts[0].witnessBA.Trained=true,r=>r.shared[0].right.shift(),r=>r.unmapped=[],r=>r.left[0].body='Trained',
 r=>r.unresolved[0].missing=['Right.Badge'],r=>r.right[0].name='Entry',r=>r.worlds=4]){
 const x=clone(trial);change(x);reject(()=>M.replay(x))
}
for(const map of [null,[],{Card:'Ban',Held:'Ban'},{Card:'Unseen'},{Absent:'Badge'},{Card:'Clear'},{Entry:'Badge'}])reject(()=>M.negotiate(d.left,d.right,map));
const huge=defs({Limit:atoms.join(' | ')+' | Last'});
for(const source of [huge,null,{},[null],defs({L:'L | A'}),defs({L:'Q',Q:'A'}),[local[0],local[0]],Array.from({length:33},(_,i)=>({name:'A'+i,body:'V'}))])reject(()=>M.classify(source));
for(const body of [false,null,'!',[],['not','A','B'],['and','A'],['xor','A','B'],['constructor','X','Y'],{},['not',null]])reject(()=>M.classify([{name:'L',body}]));
const loop=['not'];loop.push(loop);reject(()=>M.classify([{name:'Loop',body:loop}]));
reject(()=>M.negotiate(local,huge));
console.log('All 16 two-input truth functions, 32 immediate implication edges and '+verified+' pair classifications with minimal-weight witnesses agree with independent set enumeration.');
console.log('Two local readings of aligned inputs, agreement classes, conflicting and unmapped labels, swapped names, 4096 assignments and '+rejects+' rejected inputs or altered negotiations passed.');
