'use strict';
const a=require('node:assert/strict'),{Bound14:B}=require(process.argv[2]||'./pari.js');
const assert=(x,y)=>a.deepEqual(x,y);
let n=0,bad=0;
const reject=f=>{a.throws(f);bad++};
assert(B.readText('threshold Heat >= 21'),{field:'Heat',cut:21});
assert(B.readText(' threshold\tT3_>=-22\n'),{field:'T3_',cut:-22});
assert(B.readText(B.write('X',-0).text),{field:'X',cut:0});
const cuts=[-999999,-999998,-10000,-99,-10,-1,0,1,21,99,100,99999,999998,999999];
for(let i=-100;i<=100;i++)cuts.push(i*9973);
for(const field of ['Heat','x','constructor','OFF','N_123','X'.repeat(28)]){
 for(const cut of cuts){
  const z=B.write(field,cut);
  a.equal(z.text,'threshold '+field+' >= '+cut);
  assert(B.readText(z.text),{field,cut});assert(B.readSVG(z.svg),{field,cut});
  assert(B.readSVG('\n'+z.svg+'\t'),{field,cut});
  a.doesNotMatch(z.svg,/\bid=|data-|<script|metadata|<title|\bhref=|foreignObject/);
  const printed=[...z.svg.matchAll(/>(-?\d+)<\/text>/g)].map(x=>Number(x[1]));
  assert(printed,[cut-1,cut]);
  for(const x of [cut-2,cut-1,cut,cut+1])a.equal(x>=cut,x>printed[0]&&x>=printed[1]);
  n++
 }
}
const {svg,text}=B.write('Heat',21);
function change(x,y){
 const t=svg.replace(x,y);a.notEqual(t,svg);return t
}
// Editing both adjacent marks changes the threshold. The source name is
// similarly recoverable from the visible diagram alone.
assert(B.readSVG(change('>Heat<','>Flow<')),{field:'Flow',cut:21});
assert(B.readSVG(change('>20<','>-1<').replace('>21<','>0<')),{field:'Heat',cut:0});
assert(B.readSVG(change('>20<','>34<').replace('>21<','>35<')),{field:'Heat',cut:35});
for(const [x,y] of [
 ['>21<','>20<'],['>20<','>19<'],['>21<','>22<'],['>21<','>021<'],
 ['>Heat<','>X<script><'],['>OFF<','>ON<'],['>ON<','>OFF<'],
 ['cx="426"','cx="612"'],['cx="612"','cx="426"'],['<svg ','<svg onload="evil()" '],
 ['r="13" fill="#006952"','r="13" fill="#fbfaf5"'],['r="13" fill="#fbfaf5"','r="13" fill="#47665e"'],
 ['</svg>','<metadata>Heat 21</metadata></svg>'],['</svg>',''],
 [/<polygon [^>]+\/>/,''],[/<circle [^>]+\/>/,''],[/<text [^>]+>20<\/text>/,'']
])reject(()=>B.readSVG(change(x,y)));
for(const x of [0,null,undefined,{},[],true,'','lower bound',text.repeat(25),svg])reject(()=>B.readText(x));
for(const x of [0,null,undefined,{},[],true,'',svg.repeat(25),text])reject(()=>B.readSVG(x));
for(const x of ['threshold Heat <= 21','threshold Heat >= -0','threshold Heat > 21','threshold Heat >= 02','threshold Heat >= 12.0','threshold Heat >= -1000000','threshold Heat >= 1000000',text+'\nrule !X','threshold x_ >= 1e2','threshold X >= NaN'])reject(()=>B.readText(x));
for(const x of [-1000000,1000000,-1.5,21.1,'0',null,{},[99],undefined,NaN,Infinity,-Infinity])reject(()=>B.write('Heat',x));
for(const field of [null,undefined,'X'.repeat(29),'_A','0','A.','A B','A\nB','<script>',{},[],0])reject(()=>B.write(field,1));
console.log(n+' two-way integer boundaries passed, including negative endpoints and visible threshold changes. '+bad+' malformed readings or edits rejected.');
