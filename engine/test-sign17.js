// Independently read the visible locations of merging paths, quorum
// markers and opposition stops. Check the rule on a finite tally grid.
'use strict';
const a=require('node:assert/strict');
const {Sign17:S}=require(process.argv[2]||'./pari.js');
let cases=0,tallies=0,refusals=0;
const reject=f=>{a.throws(f);refusals++};
const strip=s=>s.replace(/<text [^>]*>[^<]*<\/text>/g,'');
const drawings=new Set(),wordings=new Set();
for(const unit of ['report','origin','guarded'])for(const minimum of [1,2,3,4])for(const opposition of [0,1,2,null]){
 const r=Object.freeze({unit,minimum,opposition}),z=S.write(r),s=strip(z.svg);
 a(!wordings.has(z.text)&&!drawings.has(s));
 wordings.add(z.text);drawings.add(s);
 a.equal(Object.keys(z).length,2);
 a.match(z.svg,/width="860" height="320" viewBox="0 0 860 320"/);
 a.doesNotMatch(z.svg,/data-|<desc|<title|<metadata|<image|<script|href=|url\(|foreignObject|NaN|undefined|Infinity/);
 a.deepEqual(S.readSVG(' '+z.svg+'\n'),r);
 a.deepEqual(S.readText('\n'+z.text.replace(/\n/g,'\r\n')+' '),r);
 a.deepEqual(S.readGeometry(s),r);
 a.deepEqual(S.write(S.readGeometry(s)),z);
 a.deepEqual(S.write(S.readText(z.text)),z);
 const groups=s.includes('stroke-dasharray="5 6"')?'guarded':s.includes('C 110 111 100 130 130 130')?'origin':'report';
 a.equal(groups,unit);
 a.equal((s.match(/<circle cx="53"/g)||[]).length,3);
 const outputs=Array.from(s.matchAll(/cx="220" cy="(\d+)" r="4"/g),m=>+m[1]);
 a.deepEqual(outputs,{report:[111,149,187],origin:[130,187],guarded:[158]}[unit]);
 const quorum=Array.from(s.matchAll(/d="M (\d+) 124 h 10 m -5 -5 v 10"/g),m=>+m[1]);
 a.deepEqual(quorum,Array.from({length:minimum},(_,i)=>329+43*i));
 const stop=s.match(/d="M (\d+) 212 V 242"/),cap=stop?(Number(stop[1])-334)/43:Infinity;
 a.equal(cap,opposition??Infinity);
 const minuses=Array.from(s.matchAll(/d="M (\d+) 227 h 10"/g),m=>+m[1]);
 a.deepEqual(minuses,Array.from({length:opposition??0},(_,i)=>329+43*i));
 a.equal(s.includes('M 513 217 L 524 227 L 513 237'),opposition===null);
 const m=z.text.match(/^units = (report|origin|guarded)\nvote = unanimous\(units\)\nconclude if support > opposition and support >= (\d)(?: and opposition <= (\d))?\notherwise abstain$/);
 a.equal(m[1],unit);
 for(let yes=0;yes<=12;yes++)for(let no=0;no<=12;no++){
   const left=yes>no&&yes>=quorum.length&&no<=cap,right=no>yes&&no>=quorum.length&&yes<=cap;
   const count=Math.max(yes,no),against=Math.min(yes,no);
   const expected=count>=Number(m[2])&&count!==against&&(!m[3]||against<=Number(m[3]))?(yes>no?1:-1):0;
   a.equal(left?1:right?-1:0,expected);
   a(!(left&&right));tallies++
 }
 const mislabeled=z.svg.replace('At least '+minimum,'At least 9');
 a.deepEqual(S.readGeometry(mislabeled),r);
 reject(()=>S.readSVG(mislabeled));
 reject(()=>S.readSVG(s));
 for(const alt of [s.replace('cx="220"','cx="221"'),s.replace('cy="124"','cy="125"'),s.replace('M 320 227','M 321 227'),s.replace('M 691 115','M 691 118'),s.replace('</svg>','<script/></svg>')]){
   a.notEqual(alt,s);reject(()=>S.readGeometry(alt))
 }
 for(const t of [z.text.replace('support > opposition','support >= opposition'),z.text.replace('support >= '+minimum,'support >= 5'),z.text.replace('unanimous','majority'),z.text+'\ncertified',z.text.replace('abstain','conclude')])reject(()=>S.readText(t));
 cases++
}
const base={unit:'report',minimum:1,opposition:null};
for(const rule of [null,[],{},new Date(),{...base,data:{}},{...base,unit:'__proto__'},{...base,unit:'Report'},...['1',0,-0,-1,5,1.1,NaN,Infinity,null,true].map(minimum=>({...base,minimum})),...['0',-0,-1,3,1.1,NaN,Infinity,undefined,false].map(opposition=>({...base,opposition}))])reject(()=>S.write(rule));
for(const wrong of [undefined,null,{},0,'','<svg>','x'.repeat(30001)])for(const read of [S.readText,S.readGeometry,S.readSVG])reject(()=>read(wrong));
a.equal(cases,48);a.equal(tallies,8112);
console.log('Evidence grammar passed. '+cases+' reversible signs, '+tallies+' independent support and opposition tallies, '+refusals+' invalid signs and rules rejected.');
