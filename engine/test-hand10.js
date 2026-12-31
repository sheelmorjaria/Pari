// The fixture was written as SVG coordinates without using Pari's layout code.
// The only non-graphical resource is a ten-entry vocabulary of names and values.
'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),P=require('node:path');
const {Syntax10:S,Geometry10:G,Verify:V,Mirror10:M}=require(process.argv[2]||'./pari.js');
const root=[P.join(__dirname,'../studio'),__dirname].find(dir=>fs.existsSync(P.join(dir,'hand10.svg')));
a(root,'Missing hand-drawn geometry fixture in studio');
const text=file=>fs.readFileSync(P.join(root,file),'utf8');
const svg=text('hand10.svg');
const key=JSON.parse(text('hand10.key.json'));
const rows=[['lab','Gate'],['agent','Ivo'],['coin','Leave','1/2'],['coin','Open','1/3'],
            ['ask','Passage',['implies','Leave','Open']],['validate','Law'],['expect','Expected',['eq','Passage','2/3']]];
a.doesNotMatch(svg,/<(?:metadata|desc|title|text|script|g)\b|data-|id=|Gate|Passage|implies/);
a.equal(key.length,10);
a.deepEqual(G.read(svg,key),rows);
const original=S.write(rows);
const audit=M.compare(original,svg,key);
a(audit.same&&audit.resultsAgree&&audit.first===null);
function checked(art,inverse=false){
  const t=G.read(art,key),expected=JSON.parse(JSON.stringify(rows));
  if(inverse)expected[4][2]=['implies','Open','Leave'];
  a.deepEqual(t,expected);
  const d=S.resolve(t),r=d.runs[0];
  a.deepEqual(S.parse(d.text),expected);
  a.equal(r.queries[0].p,inverse?'5/6':'2/3');
  a.equal(r.queries[0].count,4);a.equal(r.queries[0].yes,3);
  a.equal(d.status,inverse?'fail':'pass');
  a.equal(r.checks[0].status,d.status);a(V.replay(V.report(d)));
  a.deepEqual(G.read(G.draw(t,key),key),expected);
  a.deepEqual(G.read(G.draw(t)),expected);
}
checked(svg);
a.notEqual(svg.trim(),G.draw(rows,key).trim());
const right='268,461 279,461 279,454 288,464 279,474 279,467 268,467';
const left='288,461 277,461 277,454 268,464 277,474 277,467 288,467';
// Mirror the one arrow explicitly in the raw SVG. Every named argument and test stays in place.
const rotated=svg.replace(right,left);
a.notEqual(rotated,svg);checked(rotated,true);
const conflict=M.compare(original,rotated,key);
a.equal(conflict.same,false);a.equal(conflict.resultsAgree,false);
a.equal(conflict.source,'pass');a.equal(conflict.drawing,'fail');
a.deepEqual(conflict.first,{path:[4,2,1],source:'Leave',drawing:'Open'});
checked(G.turn(svg,[4,2],key),true);
checked(G.turn(rotated,[4,2],key));
// Reposition the two argument symbols but leave the arrow untouched.
const swapped=svg.replace('341,456 349,472 357,456','341,472 349,456 357,472')
                 .replace('198,472 206,456 214,472','198,456 206,472 214,456');
checked(swapped,true);checked(swapped.replace(right,left));
// Reordering the seven independent panels in XML changes no painted overlap, coordinates or meaning.
const [head,...parts]=svg.trim().split('\n');
const end=parts.pop();
checked([head,...parts.join('\n').split('\n\n').reverse(),end].join('\n'));
checked(svg.replace(/#[\da-f]{6}/gi,x=>x.toUpperCase()));
a.throws(()=>G.read(svg));
a.throws(()=>G.read(svg,key.slice(0,-1)));
a.throws(()=>G.read(svg,key.concat(key[0])));
a.throws(()=>G.read(svg.replace(right,'268,461 288,464 279,467'),key));
a.throws(()=>G.read(svg.replace('cx="349" cy="653"','cx="343" cy="661"'),key));
a.throws(()=>G.read(svg.replace('x="152" y="432" width="251"','x="152" y="432" width="196"'),key));
console.log('Hand-authored text-free SVG passed with an external vocabulary. Arrow reflection or argument exchange changed 2/3 to 5/6. Combining the two restored the initial answer.');
