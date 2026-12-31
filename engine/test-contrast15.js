'use strict';
const a=require('node:assert/strict'),{Contrast15:C}=require(process.argv[2]||'./pari.js');
function frame(names,defs,values,kind='binary',task='event'){
 const axes=names.map(name=>({name,role:'base'})).concat(defs.map(({name,role})=>({name,role})));
 return {model:{task,kind,axes,values},defs}
}
const rule=(name,role,channel,op,cut=null)=>({name,role,channel,op,cut});
const standard=d=>frame(['Gate'],[d],['0','0','0','1']);
const plain=frame(['Gate'],[],['0','1']);
const powers=n=>Array.from({length:1<<n},(_,j)=>j.toString(2).padStart(n,'0'));
const copy=o=>JSON.parse(JSON.stringify(o));
const threshold=x=>{const [a,b='1']=x.split('/');return Number(2n*BigInt(a)>=BigInt(b))};
// Independent direct evaluation of raw samples without using Axes15.
function evaluate(f,v,pairs){
 const key=f.model.axes.map(t=>{
   if(t.role==='base')return v[t.name];
   const d=f.defs.find(z=>z.name===t.name),[x,y]=pairs[d.channel];
   return +(d.op==='lt'?x<y:d.op==='gt'?x>y:d.op==='near'?y-x<=d.cut&&x-y<=d.cut:x===y)
 }).join('');
 return {key,value:f.model.values[parseInt(key,2)]}
}
let comparisons=0,witnesses=0,rejections=0;
function verify(f,g,raw){
 const z=C.compare(f,g),prior=new Set(),observed=new Set();
 for(const bits of powers(z.base.length)){
   const v=Object.fromEntries(z.base.map((k,j)=>[k,+bits[j]]));
   for(const pairs of raw){
     const t=evaluate(f,v,pairs),u=evaluate(g,v,pairs);prior.add(t.key+'/'+u.key)
   }
 }
 let same=0,decisionSame=0;
 for(const r of z.rows){
   const t=evaluate(f,r.v,r.pairs),u=evaluate(g,r.v,r.pairs);
   for(const a1 of Object.values(r.pairs))for(const b of a1)if(typeof b==='number')a(Number.isInteger(b)&&Math.abs(b)<=99999);
   a.equal(t.key,r.fromKey);a.equal(u.key,r.toKey);a.equal(t.value,r.from);a.equal(u.value,r.to);
   observed.add(t.key+'/'+u.key);a.equal(t.value===u.value,r.same);
   a.equal(threshold(t.value),r.fromDecision);a.equal(threshold(u.value),r.toDecision);
   a.equal(r.decisionSame,r.fromDecision===r.toDecision);same+=+r.same;decisionSame+=+r.decisionSame;witnesses++
 }
 a.deepEqual(prior,observed);a.equal(prior.size,z.total);a.equal(z.rows.length,z.total);
 a.equal(z.same,same);a.equal(z.changed,z.total-z.same);a.equal(z.decisionSame,decisionSame);a.equal(z.decisionChanged,z.total-z.decisionSame);
 a.equal(z.exact,same===z.total);a.equal(z.decisionExact,decisionSame===z.total);
 a.deepEqual(z.first,z.rows.find(t=>!t.same)||null);a.deepEqual(z.firstDecision,z.rows.find(t=>!t.decisionSame)||null);
 const reversed=C.compare(g,f);
 a.deepEqual([z.total,z.same,z.decisionSame],[reversed.total,reversed.same,reversed.decisionSame]);
 a.deepEqual(z,JSON.parse(JSON.stringify(z)));comparisons++;return z
}
const full=Array.from({length:9},(_,i)=>i-4);
const raw=full.flatMap(x=>full.map(y=>({D:[x,y]})));
for(const role of ['space','time']){
 const d=(op,cut)=>rule('Read',role,'D',op,cut);
 const tests=[d('lt'),d('eq'),d('gt'),...Array.from({length:7},(_,i)=>d('near',i+1))];
 for(const t of tests)for(const u of tests){
   const z=verify(standard(t),standard(u),raw);
   a.equal(z.exact,t.op===u.op&&t.cut===u.cut);a.equal(z.total,z.exact?4:[t.op,u.op].includes('near')&&[t.op,u.op].some(k=>k==='lt'||k==='gt')?8:6)
 }
 const high=[-99999,-99998,0,99998,99999];
 const q=verify(standard(d('near',199996)),standard(d('near',199997)),high.flatMap(x=>high.map(y=>({D:[x,y]}))));
 a.equal(Math.abs(q.first.pairs.D[0]-q.first.pairs.D[1]),199997);
 const aliased=frame(['Gate'],[d('lt'),{...d('gt'),name:'Other'}],['0','0','0','1','1','1','1','0']);
 // Both comparisons cannot hold together. The sole differing cells are impossible.
 const z=verify(plain,aliased,raw);a.equal(z.total,6);a(z.exact);a(z.rows.every(r=>!r.toKey.endsWith('11')))
}
const ctx=rule('Match','context','Tag','same'),s=rule('Close','space','X','near',2),t=rule('Before','time','T','lt');
const x=frame(['A','B'],[s,ctx],powers(4).map(k=>k[0]===k[2]?'1/2':'1/3'),'chance');
const y=frame(['B','A'],[t,ctx],powers(4).map(k=>k[2]===k[3]?'2/3':'0'),'chance');
const pairs=full.flatMap(i=>full.flatMap(j=>['Red','Blue'].map(k=>({X:[i,0],T:[0,j],Tag:[k,'Red']}))));
a.equal(verify(x,y,pairs).total,32);
const a1=frame(['A'],[ctx],['1/10','1/4','1/2','2/3'],'grade','degree');
const a2=frame(['A'],[],['0','1'],'binary','degree');
const v=verify(a1,a2,[{Tag:['M','M']},{Tag:['P','Q']}]);a(!v.exact&&v.decisionExact);
a.equal(verify(plain,plain,[{}]).total,2);
const p=frame(['A'],[rule('X','space','L','lt'),rule('Y','time','T','near',10)],powers(3).map(z=>z[0]));
const s2=frame(['A'],[rule('X','space','Q','lt'),rule('Y','time','K','near',10)],powers(3).map(z=>z[0]));
const h=powers(4).map(bits=>({L:[0,+bits[0]],T:[0,11*bits[1]],Q:[0,+bits[2]],K:[0,11*bits[3]]}));
a.equal(verify(p,s2,h).total,32);
function reject(fn){a.throws(fn);rejections++}
reject(()=>C.compare(a1,x));reject(()=>C.compare(a1,frame(['A'],[],['0','1'])));
reject(()=>C.compare(plain,p));
reject(()=>C.compare(standard(s),standard({...t,channel:'X'})));
reject(()=>C.compare(standard({...s,cut:0}),plain));
reject(()=>C.compare(standard({...s,channel:'Gate'}),plain));
reject(()=>C.compare(standard({...s,cut:199998}),plain));
reject(()=>C.compare(standard({...s,op:'distance'}),plain));
reject(()=>C.compare(p,frame(['A'],[...s2.defs,ctx],Array(16).fill('1'))));
for(const change of [q=>q.defs.pop(),q=>q.defs[0].name='Earlier',q=>q.defs.push({...t}),q=>q.model.axes[0].role='time',
 q=>q.model.values[0]='2/6',q=>q.model.values.pop(),q=>q.model.kind='bad',q=>q.model.axes[1].name='Gate']){
 const f=copy(standard(s));change(f);reject(()=>C.compare(f,plain))
}
for(const bad of [null,undefined,{},[],{model:plain.model}])reject(()=>C.compare(bad,plain));
console.log('Checked '+comparisons+' feasible framework contrasts, '+witnesses+' raw witnesses and '+rejections+' malformed comparisons. Omitted impossible joint settings, exact region boundaries and separate decision equivalence passed.');
