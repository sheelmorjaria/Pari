'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {Geometry10:G,Syntax10:S,Reflect10:R,Mirror10:M}=require('./pari.js');
const load=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'),src=p=>load('studio/'+p),data=p=>JSON.parse(src(p));
const index=data('index.json');
a.equal(index.length,8);
let decisions=0;
for(const x of index){
 const name=x.name,t=src(name+'.txt'),tree=S.parse(t),k=data(name+'.key.json');
 const words=src(name+'.named.svg'),art=src(name+'.symbols.svg');
 a.deepEqual(G.lexicon(tree),k);
 a.equal(G.draw(tree),words);a.equal(G.draw(tree,k),art);
 a.doesNotMatch(art,/<text|metadata|instruction|<title|\sid=|data-/);
 a.deepEqual(G.read(words),tree);a.deepEqual(G.read(art,k),tree);
 a.deepEqual(M.proof(t),x.proof);
 a.equal(M.compare(t,art,k).same,true);
 const review=R.analyze(S.resolve(tree));a.deepEqual(review,data(name+'.review.json'));
 for(const id of x.eligible){
  const file=name+'-'+id+'.decision.json',r=data(file);decisions++;
  a(M.replay(r).ok);
  const copy=JSON.parse(JSON.stringify(r));copy.review.examined+=1;a.throws(()=>M.replay(copy));
  const v=data(file);v.after.status='fail';a.throws(()=>M.replay(v));
 }
}
a.equal(decisions,5);
const poly=JSON.parse(load('reference/Polygon-vertices.json'));
a.deepEqual(Object.keys(poly).sort(),[...S.ops].sort());
for(const k of Object.keys(poly)){
 const shape=poly[k].map(([x,y])=>(x+5)+','+(y+5)).join(' ');
 a(G.icon(k).includes(shape))
}
const hand=data('hand10.key.json');
a.equal(S.resolve(G.read(src('hand10-turned.svg'),hand)).runs[0].queries[0].p,'5/6');
a.equal(S.write(G.read(src('hand10.svg'),hand)),src('hand10.txt').trim());
console.log('All eight saved Studio models, five decision replays, ten altered decisions, two hand fixture readings and all 62 vocabulary silhouettes checked.');
