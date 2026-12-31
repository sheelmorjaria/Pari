// A second reader splits the expression at its outermost connective.
// Its primitive operations are truth tables, not bit arithmetic.
// Full signed three-leaf expressions use every association, two connective
// choices at each node and all 64 assignments of the three evidence states.
'use strict';
const a=require('node:assert/strict'),{Logic18:L}=require(process.argv[2]||'./pari.js');
const signs='NTFB',dual=x=>x==='T'?'F':x==='F'?'T':x;
const and=['NNFF','NTFB','FFFF','FBFB'],or=['NTNT','TTTT','NTFB','TTBB'];
const operators={'&':and,'|':or};
let total=0,branchCount=0,physical=0,mirror=0,broken=0,lawChecks=0,probes=0,declined=0;
const deny=f=>{a.throws(f);declined++};
const profiles=[];
for(const missing of ['gap','split','false'])for(const conflict of ['stop','both','split'])for(const output of ['record','decide'])
  profiles.push({id:'L'+String(profiles.length+1).padStart(2,'0'),rule:{missing,conflict,output}});
a.deepEqual(L.profiles,profiles);
const axes=['P','Q','R'],cache=new Map();
function parse(s){
  s=s.replaceAll(' ','');
  if(cache.has(s))return cache.get(s);
  let lastLow=-1,lastHigh=-1,level=0,t;
  for(let i=0;i<s.length;i++){
    if(s[i]==='(')level++;
    if(s[i]===')')level--;
    if(!level&&s[i]==='|')lastLow=i;
    if(!level&&s[i]==='&')lastHigh=i
  }
  const i=lastLow>=0?lastLow:lastHigh;
  if(i>=0)t=[s[i],parse(s.slice(0,i)),parse(s.slice(i+1))];
  else if(s[0]==='!')t=['!',parse(s.slice(1))];
  else if(s[0]==='('&&s.at(-1)===')')t=parse(s.slice(1,-1));
  else{a(axes.includes(s),'Unexpected atom in reference reader '+s);t=s}
  cache.set(s,t);return t
}
const swap=t=>typeof t==='string'?t:t[0]==='!'?['!',swap(t[1])]:[t[0]==='|'?'&':'|',swap(t[1]),swap(t[2])];
const evalTree=(t,v)=>{
  if(typeof t==='string')return v[t];
  if(t[0]==='!')return dual(evalTree(t[1],v));
  const p=signs.indexOf(evalTree(t[1],v)),q=signs.indexOf(evalTree(t[2],v));
  return operators[t[0]][p][q]
};
const keys=s=>axes.filter(k=>s.includes(k));
const choices=(s,states)=>{
  let aa=[{}];
  for(const k of keys(s))aa=aa.flatMap(v=>[...states].map(z=>({...v,[k]:z})));
  return aa
};
function expect(rule,formula,x){
  const tree=parse(formula);
  const options={T:'T',F:'F',N:{gap:'N',false:'F',split:'TF'}[rule.missing],B:{stop:'',both:'B',split:'TF'}[rule.conflict]};
  let aa=[{}];
  for(const k of keys(formula))aa=aa.flatMap(row=>[...options[x[k]]].map(sign=>({...row,[k]:sign})));
  const branches=aa.map(atoms=>({atoms,result:evalTree(tree,atoms)}));
  const y=branches.every(r=>['B','T'].includes(r.result)),n=branches.every(r=>['B','F'].includes(r.result));
  const support=!aa.length?null:y&&n?'B':y?'T':n?'F':'N',out=support===null||rule.output==='decide'&&y===n?'?':support;
  return {support,out,n:aa.length,branches}
}
const probeSet=['P','!P','P|!P','P&!P','P&Q','P|Q','!(P&Q)','!P|Q','(P|!P)&Q','(P&Q)|(!P&R)','(P&Q)|(!P&Q)','(P|Q)&(!P|R)'];
const formulas=new Set([...probeSet,'P&Q|R','P|Q&R','!P|Q&!R','!(P&Q|R)','P&Q|R&!P','! (P&(!Q | R))','(P|Q)&(P|!Q)','P&(!P|Q)&!Q','(P&Q)|(!P&!Q)','!!P','P&P','P|P','(P|!P)&(Q|!Q)&(R|!R)','P|Q|R','P&Q&R','((P|!Q)&Q)|P','!!(P|!(Q&R))','!(P&!P)','!(P&Q)|P','!(P&!P)|Q']);
for(const p of ['P','!P'])for(const q of ['Q','!Q'])for(const r of ['R','!R'])for(const u of '&|')for(const v of '&|'){
  formulas.add('('+p+u+q+')'+v+r);formulas.add(p+u+'('+q+v+r+')')
}
for(const formula of formulas){
  const tree=parse(formula);
  for(const row of choices('PQR','FT')){
    const word=axes.map(k=>row[k]==='T'?'1':'0').join('');
    a.equal(L.physical(formula,word),evalTree(tree,row));physical++
  }
  for(const input of choices(formula,signs)){
    const dx=L.dual(formula,input),other=Object.fromEntries(keys(formula).map(k=>[k,dual(input[k])]));
    a.deepEqual(parse(dx.formula),swap(tree),formula+' dual changed precedence');
    a.deepEqual(dx.input,other);
    const back=L.dual(dx.formula,dx.input);
    a.deepEqual(back.input,input);a.deepEqual(parse(back.formula),tree);
    for(const {rule} of profiles){
      const got=L.evaluate(rule,formula,input),ref=expect(rule,formula,input);
      a.deepEqual(got,ref,formula+' / '+JSON.stringify({rule,input}));
      const turn=L.evaluate(rule,dx.formula,other);
      if(rule.missing!=='false'||!Object.values(input).includes('N')){
        a.equal(turn.support,dual(got.support));a.equal(turn.out,dual(got.out));mirror++
      }else if(turn.support!==dual(got.support))broken++;
      total++;branchCount+=got.n
    }
  }
}
a(broken>0);
const withRule=(missing,conflict,output='record')=>({missing,conflict,output});
for(const [test,sign,missing,conflict,result] of [
  ['P|!P','N','gap','both','N'],['P|!P','N','split','both','T'],['P|!P','N','false','both','T'],
  ['P&!P','B','gap','both','B'],['P&!P','B','gap','split','F'],['P&!P','B','gap','stop',null],
  ['P&!P','N','split','both','F'],['P|!P','B','split','split','T']
]){
  const r=L.evaluate(withRule(missing,conflict),test,{P:sign});a.equal(r.support,result);
  a.equal(L.evaluate(withRule(missing,conflict,'decide'),test,{P:sign}).out,['F','T'].includes(result)?result:'?')
}
a.equal(L.evaluate(withRule('false','both'),'P',{P:'N'}).support,'F');
a.equal(L.evaluate(withRule('gap','stop'),'P',{P:'T',Q:'B'}).support,'T');
for(const {rule} of profiles){
  const laws=L.laws(rule);
  a.deepEqual(laws.map(t=>t.formula),['P|!P','!(P&!P)','!!P','!(P&Q)|P','!(P&!P)|Q','(P&Q)|(!P&Q)']);
  for(const law of laws){
    let match=0,differ=0,stop=0,example=null;
    for(const x of choices(law.formula,signs)){
      const got=expect(rule,law.formula,x).support,target=law.compare==='T'?'T':expect(rule,law.compare,x).support;
      if(got===null)stop++;
      else if(got===target)match++;
      else{differ++;if(!example)example={P:'N',Q:'N',R:'N',...x,got,target}}
    }
    a.deepEqual({formula:law.formula,compare:law.compare,match,differ,stop,example},law);lawChecks++
  }
}
function reference(ids,lens,excluded){
  const options=profiles.filter(p=>ids.includes(p.id));let best=null,tried=0;
  for(const formula of probeSet)for(const x of choices(formula,signs)){
    if(excluded.some(row=>row.formula===formula&&keys(formula).every(k=>row[k]===x[k])))continue;
    const answers=[],groups={};
    for(const p of options){
      let t=expect(p.rule,formula,x).out;
      if(lens==='fact'&&!['T','F'].includes(t))t='?';
      answers.push(t);(groups[t]??=[]).push(p.id)
    }
    let separated=0;
    for(let i=0;i<answers.length;i++)for(let j=0;j<i;j++)separated+=answers[i]!==answers[j];
    if(separated&&(!best||best.separated<separated))best={P:'N',Q:'N',R:'N',...x,formula,groups,separated};
    tried++
  }
  return {tried,pairs:ids.length*(ids.length-1)/2,best}
}
for(const ids of [profiles.map(p=>p.id),['L05'],['L03','L04'],['L18','L05','L14','L03'],['L06','L02','L03']]){
 for(const lens of ['fact','record']){
   let done=[];
   for(let n=0;n<2;n++){
     const expected=reference(ids,lens,done),got=L.challenge(ids,lens,done);a.deepEqual(got,expected);probes++;
     if(expected.best)done.push(expected.best)
   }
 }
}
const limit='!'.repeat(95)+'P';a.equal(L.parse(limit).program.length,96);
const mixed=Array.from({length:48},(_,i)=>(i?i%2?'|':'&':'')+'P').join('');
const xlong=L.dual('!'+mixed,{P:'T'});a.deepEqual(parse(xlong.formula),swap(parse('!'+mixed)));
for(const s of ['',' ','P Q','QQ','P!','P&&Q','|Q','Q|','N','P=Q','()','P+Q','(P|Q','','!','q','p','!Q)','!(Q&)','P\nQ','P | z',null,3,'!'+limit,' '.repeat(290)+'P'])deny(()=>L.parse(s));
for(const x of ['T','0010','TFF','001x','',100,null])deny(()=>L.physical('P',x));
for(const input of [null,{},{P:'B'},{P:'Z',Q:'T'},{P:1,Q:'N'},Object.create({P:'T',Q:'T'})]){
  deny(()=>L.evaluate(profiles[0].rule,'P|Q',input));deny(()=>L.dual('P|Q',input))
}
for(const rule of [null,{},withRule('true','both'),withRule('gap','decide'),withRule('gap','both','pass'),{...profiles[0].rule,extra:1}]){
  deny(()=>L.evaluate(rule,'P',{P:'N'}))
}
for(const bad of [[],['L01','L01'],['L19'],null])deny(()=>L.challenge(bad,'record'));deny(()=>L.challenge(['L01'],'none'));
console.log('Logic audit passed. '+formulas.size+' formulas, '+total+' profile readings, '+branchCount+' branch results, '+physical+' binary evaluations, '+mirror+' symmetry checks, '+broken+' asymmetric closed-world readings, '+lawChecks+' law tables, '+probes+' probe searches, '+declined+' invalid requests.');
{
  const D=require(process.argv[2]||'./pari.js').Distinguish18;
  const pick=id=>profiles.find(p=>p.id===id).rule;
  const answer=(s,mode,t)=>s==='?'||((s==='B'||s==='N')&&(mode==='decide'||t==='fact'))?'?':s;
  let proof=0,witness=0;
  const meet=(x,y)=>['NNNN','NTNT','NNFF','NTFB'][signs.indexOf(x)][signs.indexOf(y)];
  for(const z of D.all()){
    a.equal(z.cases.length,153);a.equal(z.equivalent,z.lens==='fact'?9:1);a.equal(z.unresolved,0);
    a.equal(new Set(z.cases.map(t=>t.left+'/'+t.right)).size,153);
    for(const t of z.cases){
      const u=pick(t.left),v=pick(t.right);a(t.left<t.right);
      const back=D.pair(t.right,t.left,t.lens);a.equal(back.status,t.status);
      if(t.status==='equivalent'){
        a.equal(u.missing,v.missing);a.equal(u.conflict,v.conflict);
        const {branch:c,combined:b,split,stop}=t.bounds;
        a.equal(split,u.missing==='split'||u.conflict==='split');a.equal(stop,u.conflict==='stop');
        for(const x of signs)for(const q of expect(u,'P',{P:x}).branches)a(c.includes(q.result));
        for(const x of c){
          a(c.includes(dual(x)));a(b.includes(x));
          for(const y of c)for(const o of [and,or])a(c.includes(o[signs.indexOf(x)][signs.indexOf(y)]))
        }
        if(split)for(const x of b)for(const y of b)a(b.includes(meet(x,y)));
        a.deepEqual(t.checks,b.map(s=>({support:s,left:answer(s,u.output,t.lens),right:answer(s,v.output,t.lens)})));
        a(t.checks.every(k=>k.left===k.right));proof++
      }else{
        const k=t.witness,run=r=>answer(expect(r,k.formula,k).out,r.output,t.lens);
        a.equal(k.u,run(u));a.equal(k.v,run(v));a.notEqual(k.u,k.v);a.equal(back.witness.u,k.v);a.equal(back.witness.v,k.u);witness++
      }
    }
  }
  a.equal(proof,10);a.equal(witness,296);
  a.throws(()=>D.scan(['L01','L01'],'fact'));a.throws(()=>D.pair('L02','L19','fact'));
  console.log('Observability passed. '+proof+' closure certificates and '+witness+' distinguishing questions checked against independent truth tables, in both comparison orders.')
}
