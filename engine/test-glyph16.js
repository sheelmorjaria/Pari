// Independent inspection of the printed instruments and tests of the
// label-free inverse. No DOM or native file handlers are needed.
'use strict';
const a=require('node:assert/strict');
const {Metric16:M,Glyph16:G}=require(process.argv[2]||'./pari.js');
let cases=0,digits=0,bad=0;
const reject=fn=>{a.throws(fn);bad++};
const labelsOff=s=>s.replace(/<text [^>]*>[^<]*<\/text>/g,'');
const gap=n=>n.toFixed(8).replace(/0+$/,'').replace(/\.$/,'');
function inspect(m,svg){
  const ticks=Array.from(svg.matchAll(/transform="rotate\(([0-9.]+)\)"/g),t=>Number(t[1]));
  a.equal(ticks.length,m.period||0);
  a.equal(new Set(ticks).size,ticks.length);
  a.ok(ticks.every(x=>x>=0&&x<360));
  const isLoop=svg.includes('r="75"');
  const byAxis=svg.includes('M 67 231 H 225 V 103');
  const kind=isLoop?(svg.includes('scale(1 0.4)')?'cylinder':'circle'):
    byAxis?(svg.includes(' L 225 103')?'plane':'taxi'):
    svg.includes('M 146 100 V 236')?'y':svg.includes('M 64 168 H 228')?
       (svg.includes('M 140 126 V 210')?'cut':'x'):'constant';
  a.equal(kind,m.kind);
  const rows=kind==='cut'?[114,192,270]:[134,240];
  const arrows=Array.from(svg.matchAll(/<polygon points="([^"]+)"/g),t=>t[1].split(' ').map(v=>+v.split(',')[1]));
  const pts=Array.from(svg.matchAll(/<circle cx="(\d+)" cy="(\d+)" r="4"/g),t=>[+t[1],+t[2]]);
  a.equal(arrows.length,rows.length);a.equal(pts.length,rows.length*13);
  rows.forEach((b,i)=>{
    const key=['a','b','cut'][i],v=m[key],ds=Math.abs(v).toFixed(8).padStart(14,'0').replace('.','');
    a.equal(arrows[i][2]>arrows[i][0],v<0);
    a.ok(svg.includes('>'+gap(v)+'</text>'));
    for(let j=0;j<13;j++){
      const [x,y]=pts[13*i+j];
      a.equal(x,501+23*j+(j>=5?13:0));
      a.equal((b-y)/4,+ds[j]);
      digits++;
    }
  });
}
function check(model){
  const old={...model};
  const {text,svg}=G.write(model);
  a.deepEqual(model,old);
  a.doesNotMatch(svg,/<script|metadata|<title|<desc|foreignObject|<image|data-|\bhref=|<!--|NaN|Infinity|undefined/);
  a.match(svg,/width="820" height="320" viewBox="0 0 820 320"/);
  a.match(text,/^distance = [a-zA-Z0-9(),.]+\nstrength = clip\(-?[0-9.]+ [+-] [0-9.]+ \* distance,0,1\)$/);
  a.deepEqual(G.readText(' \n'+text.replace('\n','\r\n')+'\n'),model);
  a.deepEqual(G.readSVG('\n'+svg+' '),model);
  a.deepEqual(G.readGeometry(labelsOff(svg)),model);
  a.deepEqual(G.write(G.readSVG(svg)),{text,svg});
  a.deepEqual(G.write(G.readText(text)),{text,svg});
  inspect(model,svg);
  cases++;
}
const models=M.fit(M.sample('circle',12).filter(r=>r.phase==='study')).candidates.map(c=>c.model);
a.equal(models.length,48);
for(const m of models){
  check(m);
  for(const [a,b,cut] of [[0,0,0],[-99999,99998.99999999,1999.99999999],[-1e-8,1e-8,1e-8],[99999,-99999,12.00005678]]){
    check({...m,a,b:m.kind==='constant'?0:b,cut:m.kind==='cut'?cut:null});
  }
}
const model={kind:'circle',a:0.96,b:-0.12,cut:null,period:12};
const {text,svg}=G.write(model);
a.equal(text,'distance = loop(x,12)\nstrength = clip(0.96 - 0.12 * distance,0,1)');
a.deepEqual(G.readText(text.replace('12)','18)')),{...model,period:18});
a.deepEqual(G.readText(text.replace('loop(x,12)','L2(loop(x,12),gap(y))')),{...model,kind:'cylinder'});
const moved=svg.replace('cx="501" cy="134"','cx="501" cy="130"');
a.deepEqual(G.readGeometry(moved),{...model,a:10000.96});
const missing=svg.replace(/<path d="M 0 -91 V -102"[^>]*\/>/,'');
a.deepEqual(G.readGeometry(missing),{...model,period:11});
const flipped=svg.replace('470,124 484,124 477,111','470,111 484,111 477,124');
a.deepEqual(G.readGeometry(flipped),{...model,a:-0.96});
for(const x of [moved,missing,flipped,labelsOff(svg),svg.replace('>12<','>13<'),svg.replace('>0.96<','>0.93<'),
  svg.replace('rotate(30)','rotate(0)'),svg.replace('cx="501"','cx="502"'),
  svg.replace('cy="134"','cy="133"'),svg.replace('Shortest arc','Fixed'),svg.replace('clip','wrap'),
  svg.replace('</svg>','<script/></svg>'),svg.replace('width="820"','width="10"'),svg+svg]){
  a.notEqual(x,svg);reject(()=>G.readSVG(x));
}
for(const x of ['0','1.','1e-2','+1','-0','99999.999','0001','1.000000001','0.9600',' 0.96']){
  const invalid=text.replace('0.96',x);
  if(x==='0'){a.equal(G.readText(invalid).a,0);continue}
  reject(()=>G.readText(invalid));
}
for(const d of ['loop(y,12)','loop(x,3)','loop(x,25)','L1(loop(x,12),gap(y))','above(gap(y),2)','above(gap(x),2000)','L2(gap(y),gap(x))','loop(x,012)','arc(x,12)'])
  reject(()=>G.readText(text.replace('loop(x,12)',d)));
for(const patch of [{kind:'other'},{period:1},{period:3.5},{period:'12'},{period:null},{cut:0},{period:25},{a:1e-9},{a:-0},{b:Infinity},{b:NaN},{extra:0},{a:'1'},{a:100000},{kind:'constant',period:null}]){
  reject(()=>G.write({...model,...patch}));
}
for(const x of [null,undefined,1,{},[],'','<svg/>','('.repeat(41000)]){
  reject(()=>G.readText(x));reject(()=>G.readSVG(x));reject(()=>G.write(x));
}
console.log('Distance signs passed '+cases+' two-way model checks with and without labels, '+digits+' independent digit checks and '+bad+' rejections.');
