// Independent readout of visible evidence sockets and permitted outputs.
'use strict';
const a=require('node:assert/strict');
const {Seal18:S}=require(process.argv[2]||'./pari.js');
let refused=0,standards=0,sockets=0,outputs=0;
const reject=f=>{a.throws(f);refused++};
const drawings=new Set(),texts=new Set();
const strip=s=>s.replace(/<text [^>]*>[^<]*<\/text>/g,'');
for(const missing of ['gap','split','false'])for(const conflict of ['stop','both','split'])for(const output of ['record','decide']){
 const r=Object.freeze({missing,conflict,output}),w=S.write(r),s=strip(w.svg);
 a.equal(Object.keys(w).length,2);a(!drawings.has(s));a(!texts.has(w.text));
 drawings.add(s);texts.add(w.text);
 a.match(s,/width="860" height="320" viewBox="0 0 860 320"/);
 a.doesNotMatch(s,/data-|<title|metadata|<desc|onload|script|foreignObject|image|href|NaN|Infinity|undefined|url\(/i);
 a.deepEqual(S.readSVG(' '+w.svg+'\n'),r);
 a.deepEqual(S.readText(' '+w.text.replace(/\n/g,'\r\n')+'\n'),r);
 a.deepEqual(S.readGeometry(w.svg),r);
 a.deepEqual(S.readGeometry(s),r);
 a.deepEqual(S.write(S.readText(w.text)),w);
 a.deepEqual(S.write(S.readGeometry(s)),w);
 const nodes=Array.from(s.matchAll(/<rect x="(\d+)" y="(\d+)" width="70" height="36" rx="18"/g),m=>{
   const x=+m[1]+35,y=+m[2]+18;
   const circle=s.match(new RegExp('<circle cx="'+(x-15)+'" cy="'+y+'" r="10" fill="([^"]+)"'));
   const square=s.match(new RegExp('<rect x="'+(x+5)+'" y="'+(y-10)+'" width="20" height="20" rx="3" stroke="[^"]+" stroke-width="1.5" fill="([^"]+)"'));
   a(circle&&square);sockets++;
   const on=(m,c)=>m[1]===c;
   const state=['N','F','T','B'][Number(on(square,'#a1441e'))+2*Number(on(circle,'#006751'))];
   return {x,y,state}
 });
 const at=x=>nodes.filter(z=>z.x===x).sort((a,b)=>a.y-b.y).map(z=>z.state).join('');
 a.equal(at(56),'N');a.equal(at(321),'B');
 a.equal(at(209),{gap:'N',false:'F',split:'TF'}[missing]);
 a.equal(at(474),{both:'B',stop:'',split:'TF'}[conflict]);
 a.equal(at(592),'TFBN');
 for(const {state,y} of nodes.filter(z=>z.x===592)){
   const can=s.includes('d="M 662 '+(y-7)+' l 7 7 l -7 7"');
   a.equal(can,output==='record'||'TF'.includes(state));outputs++;
   a.equal(s.includes('d="M 671 '+(y-10)+' v 20"'),!can)
 }
 a.equal(w.text,'missing = '+missing+'\nconflict = '+conflict+'\nalternatives = intersect support\noutput = '+output);
 const wrong=w.svg.replace('03   OUTPUT','00   ERASE');
 a.deepEqual(S.readGeometry(wrong),r);
 for(const z of [wrong,s,w.svg+'<script/>'])reject(()=>S.readSVG(z));
 for(const z of [s.replace('cx="41"','cx="42"'),s.replace('M 633 111','M 634 111'),s.replace('M 96 151','M 97 151'),s.replace('M 361 151','M 362 151'),s.replace('M 572 111','M 576 111'),s.replace('M 602 154','M 600 154'),s.replace('</svg>','<script/></svg>')]){
   a.notEqual(z,s);reject(()=>S.readGeometry(z))
 }
 for(const z of [w.text+'!',w.text.replace('intersect','union'),w.text.replace('output','report'),w.text.replace('missing','gap'),w.text.replace('conflict','contrary')])reject(()=>S.readText(z));
 standards++
}
const base={missing:'gap',conflict:'stop',output:'record'};
for(const z of [null,[],{},undefined,{...base,meta:true},Object.create(base),...Object.keys(base).flatMap(k=>[null,0,true,undefined,'','__proto__','toString',{},[base[k]]].map(v=>({...base,[k]:v})))])reject(()=>S.write(z));
for(const z of [null,undefined,0,true,{},[],'','<svg>','x'.repeat(30001)])for(const fn of [S.readText,S.readSVG,S.readGeometry])reject(()=>fn(z));
a.equal(standards,18);a.equal(outputs,72);
console.log('Reasoning standards. '+standards+' reversible signs, '+sockets+' independently decoded evidence sockets, '+outputs+' output gates and '+refused+' rejected alterations or malformed inputs passed.');
