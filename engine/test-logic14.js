'use strict';
// Independent truth columns use plain strings in the documented assignment
// order. This verifier has no access to the generator or its numerical cache.
const a=require('node:assert/strict');
const {Logic14:L, Syntax10:S, Sign14:D}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x));
const inputs=n=>'ABCDE'.slice(0,n).split('');
const domain=fields=>Array.from({length:2**fields.length},(_,i)=>Object.fromEntries(fields.map((k,j)=>[k,Math.floor(i/2**j)%2])));
const data=(fields,f)=>domain(fields).map((v,i)=>({id:'T'+i,v,y:Number(f(v,i))}));
const parity=fields=>v=>fields.filter(k=>v[k]).length%2;
const tables=Array.from({length:16},(_,i)=>i.toString(2).padStart(4,'0'));
const native=['0001','0111'];
const operators=tables.filter(t=>!(t.slice(0,2)===t.slice(2)||t[0]===t[1]&&t[2]===t[3])&&!native.includes(t));
a.deepEqual(L.tables,operators);a.equal(new Set(tables.map(L.name)).size,16);
a.equal(L.name('0110'),'Xor');a.equal(L.name('1001'),'Xnor');
function oracle(fields,op){
 const space=domain(fields),seen=new Map(),layers=[[],[]];
 for(const k of fields)for(const n of [false,true]){
   const col=space.map(v=>n?1-v[k]:v[k]).join('');
   layers[1].push(col);seen.set(col,1)
 }
 for(let m=2;m<=4;m++){
   const layer=[];
   for(let j=1;j<m;j++)for(const x of layers[j])for(const y of layers[m-j])
     for(const t of (op?native.concat(op):native)){
       let s='';for(let i=0;i<x.length;i++)s+=t[2*Number(x[i])+Number(y[i])];
       if(!seen.has(s)){layer.push(s);seen.set(s,m)}
     }
   layers.push(layer)
 }
 return seen
}
let tested=0,comparisons=0,bad=0,cases={};
const reject=f=>{a.throws(f);bad++};
function run(ast,table,v){
 if(typeof ast==='string')return v[ast];
 const x=run(ast[1],table,v);
 if(ast[0]==='not')return 1-x;
 const y=run(ast[2],table,v);
 if(ast[0]==='op')return Number(table[2*x+y]);
 if(ast[0]==='and')return Math.min(x,y);
 a.equal(ast[0],'or');return Math.max(x,y)
}
const leaves=t=>typeof t==='string'?1:t.slice(1).reduce((n,p)=>n+leaves(p),0);
const uses=t=>typeof t==='string'?0:t.slice(1).reduce((n,p)=>n+uses(p),Number(t[0]==='op'));
function verify(p,rows){
 a.equal(p.name,L.name(p.table));a.equal(p.leaves,leaves(p.body));a.equal(p.expandedLeaves,leaves(p.expanded));
 a.equal(p.uses,uses(p.body));a(p.uses>0&&p.leaves<=4&&p.expandedLeaves>4);
 a.deepEqual(p.body,L.read(p.formula,p.table));
 a.deepEqual(p.expanded,S.expression(p.expandedFormula));
 a.equal(uses(p.expanded),0);
 for(const {v,y} of rows){
   a.equal(run(p.body,p.table,v),y);a.equal(run(p.expanded,null,v),y);comparisons++
 }
}
// Verify every newly expressible four-input function with both candidate
// gate declarations. Round-trip the visible marks independently of the words.
let pictures=0;
function inspectSign(f,p){
 const d=D.write(f,p),b=D.readSVG(d.svg),c=D.readText(d.text);
 a.deepEqual(b,c);a.deepEqual(b.body,p.body);a.equal(b.table,p.table);
 a.equal(d.text.split('rule ')[1],p.formula);pictures++
}
function suite(n,tests){
 const f=inputs(n),plain=oracle(f),withNew=operators.map(t=>[t,oracle(f,t)]);
 const performed=new Set();
 const perform=pattern=>{
   if(performed.has(pattern))return;
   performed.add(pattern);
   tested++;
   const rows=data(f,(v,j)=>pattern[j]),x=L.learn(f,rows);
   cases[x.status]=(cases[x.status]||0)+1;
   const matches=withNew.filter(([t,pool])=>pool.has(pattern));
   a.equal(x.base.guesses,plain.size);
   a.equal(x.status,plain.has(pattern)?'adequate':matches.length?'propose':'unsupported');
   if(x.status==='adequate'){a.equal(x.proposal,null);a.equal(x.search.length,0);return}
   a.deepEqual(x.search,withNew.map(([table,pool])=>({table,name:L.name(table),considered:pool.size,consistent:Number(pool.has(pattern))})));
   a.equal(x.checks,rows.length*matches.length);
   if(!matches.length){a.equal(x.proposal,null);return}
   const fits=[x.proposal,...x.alternatives];
   a.deepEqual(fits.map(g=>g.table).sort(),matches.map(e=>e[0]));
   a.equal(x.proposal.leaves,Math.min(...matches.map(pair=>pair[1].get(pattern))));
   for(const h of fits){
     a.equal(h.signature,pattern);
     a.equal(h.leaves,matches.find(pair=>pair[0]===h.table)[1].get(pattern));verify(h,rows);inspectSign(f,h)
   }
 };
 if(tests)for(const p of tests)perform(p);
 else for(let i=0;i<2**(2**n);i++)perform(i.toString(2).padStart(2**n,'0'));
 if(n===3||n===4){
   const reachable=new Set(withNew.flatMap(([t,pool])=>Array.from(pool.keys())));
   a.deepEqual([plain.size,reachable.size],n===3?[126,232]:[1254,3000]);
   for(const signature of reachable)if(!plain.has(signature))perform(signature)
 }
}
suite(1);suite(2);suite(3);
suite(4,['0110100101101001','0110100110010110','1001011001101001','0000000001110101','0011000110010110','0000000000000000']);
const controls=['Pump','Heat','Drain','Vent'],rows=data(controls,parity(controls.slice(0,3)));
const q=L.learn(controls,rows);
a.equal(q.proposal.table,'0110');a.equal(q.proposal.formula,'Xor(Pump, Xor(Heat, Drain))');
a.equal(q.proposal.expandedLeaves,10);a.equal(q.proposal.uses,2);a.equal(q.checks,32);
a.deepEqual(q.alternatives.map(x=>x.table),['1001']);
a.equal(q.base.closest.errors,6);a.equal(q.base.consistent,0);
a(L.replay(controls,rows,JSON.stringify(q)));
for(const edit of [v=>v.proposal.table='0101',v=>v.alternatives.pop(),v=>v.search.pop(),v=>v.base.origin.pop(),v=>v.proposal.body[1]='Vent',v=>v.proposal.expandedLeaves++]){
 const changed=copy(q);edit(changed);a(!L.replay(controls,rows,changed))
}
const swapped=L.learn(controls,rows.slice().reverse());
a.deepEqual(swapped.proposal,q.proposal);a.deepEqual(swapped.alternatives,q.alternatives);
const short=L.learn(controls,rows.slice(1));
a.equal(short.status,'incomplete');a.deepEqual(short.missing,[rows[0].v]);a.equal(short.proposal,null);
const conflict=L.learn(controls,[rows[0],{...rows[0],id:'other',y:1}]);
a.equal(conflict.status,'conflict');a.equal(conflict.base.conflicts.length,1);a.equal(conflict.proposal,null);
const repeated=L.learn(controls,rows.concat({...rows[0],id:'repeat'}));a.deepEqual(repeated.proposal,q.proposal);
const wide=inputs(5),impossible=L.learn(wide,data(wide,parity(wide)));
a.equal(impossible.status,'unsupported');a.equal(impossible.proposal,null);
const mixed=data(wide,v=>v.E&&((v.C+v.D+v.B)%2));
const found=L.learn(wide,mixed);a.equal(found.status,'propose');verify(found.proposal,mixed);a.equal(found.proposal.signature.at(-1),'1');
const named=['Xor','constructor','toString','hasOwnProperty','x'.repeat(28)];
const labels=data(named,parity(named.slice(0,4)));
const unusual=L.learn(named,labels);
a.equal(unusual.status,'propose');verify(unusual.proposal,labels);
for(const table of operators){
 const h=['op','A','B'],expanded=L.expand(h,table);
 for(const {A,B} of domain(['A','B'])){
   const v={A,B},expected=Number(table[2*A+B]);a.equal(L.predict(h,table,v),expected);a.equal(run(expanded,null,v),expected)
 }
 const t=['and',['op','A','B'],['op',['not','Xor'],['not','C']]];
 a.deepEqual(L.read(L.print(t,table),table),t);
}
for(const r of [{kind:'test'},{phase:'check'},{phase:'repeat'},{phase:'test'},{kind:'repeat'},{split:'audit'},{stage:'held'},{y:-1},{id:''},{v:{}}])reject(()=>L.learn(controls,[{...rows[0],...r}]));
for(const f of [[],['A','A'],['a','b','c','d','e','f'],[null],{},'BCD'])reject(()=>L.learn(f,[]));
for(const t of ['Xor(A, B) C','Xor(A, B','Xor(A B)','Xor(A, B, C)','!Xor(A,B)','Xor(A, !(!C))','Xor(A, Xor(A, Xor(A, Xor(A, B))))','(A & B)','Xor(a,,b)'])reject(()=>L.read(t,'0110'));
for(const t of ['bad','101','0011','0001','1111',110,null,[]])reject(()=>L.expand(['op','A','B'],t));
for(const b of [['op','A'],['not',['op','A','B']],['bad','a','b'],['op','A',null],'A',{}])reject(()=>L.predict(b,'0110',{A:1,B:0}));
reject(()=>L.predict(['op','A','B'],'0110',{A:1}));
reject(()=>L.learn(controls,[rows[0],rows[0]]));
a.equal(pictures,3704);
console.log('All 106 newly expressible three-input and 1,746 newly expressible four-input functions verified. '+pictures+' independent graphical and textual declarations matched.');
console.log('Independent enumeration of '+tested+' truth functions and all eight candidate operators agreed. '+comparisons+' reductions, three-way ties, limits, replay and '+bad+' rejection checks passed.');
