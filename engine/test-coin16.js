// Test minted operator symbols separately from the response calibrations.
// The symbol scanner below checks placement and reads digit heights directly.
'use strict';
const a=require('node:assert/strict');
const {Metric16:M,Glyph16:G,Coin16:C}=require(process.argv[2]||'./pari.js');
const alphabet='no ta ki ru ga lo ma ra da de di do du va ve vi vo vu su'.split(' ');
const reject=fn=>{a.throws(fn);bad++};
const words=new Set(),drawings=new Set(),expressions=new Set(),strokes=new Map(),signs=new Map();
let bad=0,flips=0,place=0;
function checkDigits(z,m){
 const seg=Array.from(z.svg.matchAll(/<path d="M (\d+) 48 ([^"]+)"/g),s=>({x:Number(s[1]),pen:s[2]}));
 const body=z.syllables.slice(0,-1);
 const total=body.reduce((s,v,i)=>s+(i+1)*alphabet.indexOf(v),0);
 a.equal(z.syllables.at(-1),alphabet[total%19]);a.equal(seg.length,z.syllables.length);
 let literal='';
 seg.forEach(({x,pen},i)=>{
   const code=z.syllables[i];a.equal(x,24+48*i);
   if(strokes.has(code))a.equal(strokes.get(code),pen);
   if(signs.has(pen))a.equal(signs.get(pen),code);
   strokes.set(code,pen);signs.set(pen,code);
   const match=pen.match(/^h 5 l 19 (-?\d+) l 19 (-?\d+) h 5$/);
   if(match){
     const h=+match[1];a.equal(Number(match[2]),-h);
     const d=(Math.abs(h)-10)/7+(h>0?5:0);
     a.equal(alphabet[8+d],code);place++;if(i<body.length)literal+=d
   }
   if(i<body.length&&pen.startsWith('h 15 l 9 -9'))literal+='.'
 });
 a.equal(literal===''?null:Number(literal),m.period??m.cut);
}
function inspect(m,mutate=false){
 const z=C.mint(m);
 a.ok(/^(?:[a-z][aeiou]){2,16}$/.test(z.word));a.equal(z.word,z.syllables.join(''));
 a.equal(z.height,96);a.equal(z.width,48*(z.syllables.length+1));a.ok(z.width<=816);
 a.ok(z.svg.includes('viewBox="0 0 '+z.width+' 96"'));
 a.doesNotMatch(z.svg,/<script|metadata|<text|<desc|foreignObject|<image|data-|\bhref=|<!--|NaN|Infinity|undefined/);
 a.equal(z.svg.includes(z.word),false);
 a.deepEqual(C.readWord(' '+z.word+'\n'),z);a.deepEqual(C.readSVG('\n'+z.svg),z);
 a.deepEqual(C.mint({...m,a:-0.31,b:m.kind==='constant'?0:0.1}),z);
 const decoded=G.readText('distance = '+z.expression+'\nstrength = clip(0 + 0 * distance,0,1)');
 a.deepEqual(decoded,{...m,a:0,b:0});
 checkDigits(z,m);
 a(!words.has(z.word));a(!drawings.has(z.svg));a(!expressions.has(z.expression));
 words.add(z.word);drawings.add(z.svg);expressions.add(z.expression);
 if(mutate)for(const [pos,t] of z.syllables.entries()){
   for(const u of alphabet){
     if(t===u)continue;
     const copy=z.syllables.slice();copy[pos]=u;flips++;
     a.throws(()=>C.readWord(copy.join('')));
   }
 }
}
const models=M.fit(M.sample().slice(0,16)).candidates.map(c=>c.model);
a.equal(models.length,48);
for(const m of models)inspect(m,true);
const gate={kind:'cut',a:0.9,b:-0.7,period:null,cut:0};
for(const cut of [0,0.00000001,0.5,1,10,100,1000,1000.00000001,1999.99999999,1999.11009999])inspect({...gate,cut},true);
for(let i=1;i<=300;i++)inspect({...gate,cut:i/1000000});
a.equal(signs.size,19);a.equal(strokes.size,19);
const mark=C.readWord('rutadedivi');
a.equal(mark.expression,'loop(x,12)');
a.equal(C.readWord('lorutadedikivu').expression,'L2(loop(x,12),gap(y))');
a.equal(C.readWord('matakive').expression,'L1(gap(x),gap(y))');
// A legal change in operator with an unchanged checksum must fail.
const altered=mark.svg.replace(strokes.get('de'),strokes.get('di'));
a.notEqual(altered,mark.svg);reject(()=>C.readSVG(altered));
for(const svg of [mark.svg.replace('M 24','M 25'),mark.svg.replace('M 72','M 24'),mark.svg.replace('width="288"','width="220"'),
  mark.svg.replace('</svg>','<script/></svg>'),mark.svg.replace('fill="white"','fill="none"'),mark.svg.replace(/<path [^>]*\/>/,''),mark.svg+mark.svg]){
 a.notEqual(svg,mark.svg);reject(()=>C.readSVG(svg))
}
// Well-checksummed but illegal operator combinations, reserved syllables,
// noncanonical numbers, unsupported geometry and out-of-range parameters.
for(const body of ['su','ta no','ga ki da','ru ki de di','ga ta','ru ta','ru ta da de di','ru ta di va','ru ta do','ru ta de di ra da','ga ta di da da da','ga ta da ra da','lo ki ta','ma ru ta de di ki','lo ta ta','lo ta ki ta','no no']){
 const seq=body.split(' ');
 const check=alphabet[seq.reduce((s,v,i)=>s+(i+1)*alphabet.indexOf(v),0)%19];
 reject(()=>C.readWord(seq.join('')+check))
}
for(const x of [undefined,{},null,'','abc','RUtaDEdiVI','rutadedi','ru ta de di vi','no'.repeat(17),'zuza','x'.repeat(9100)]){
 reject(()=>C.readWord(x));reject(()=>C.readSVG(x))
}
for(const m of [null,{}, {...gate,cut:2000},{...gate,cut:1e-9},{...gate,kind:'circle',cut:null,period:12.1}])reject(()=>C.mint(m));
console.log('Geometric coins passed '+words.size+' distinct reversible operators, '+place+' independently read peaks, '+flips+' single-syllable substitutions and '+bad+' invalid requests.');
