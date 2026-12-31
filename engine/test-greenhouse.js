'use strict';
// Only use the public converter and rule engine. The expected results come
// from explicit truth tables and counts, independent of the 0.2 evaluator.
const a=require('node:assert/strict');
const {Pari:P,Greenhouse:G}=require(process.argv[2]||'./pari.js');
const modes=['auto','on','off'],columns=['supply','timer','mist','pump','wet'];
const conditions=['all',...columns.flatMap(k=>[k+'=0',k+'=1'])];
const tags={auto:'Auto',on:'On',off:'Off'};
const tables={
 supply:'00001111',timer:'00110011',mist:'01010101',
 auto:{pump:'00000011',wet:'01010111'},
 on:  {pump:'11111111',wet:'01011111'},
 off: {pump:'00000000',wet:'01010101'}
};
const reference=(spec,mode)=>{
 const {given,fold,goal,threshold,applies,mass}=spec;
 const [name,bit]=given.split('=');
 const col=k=>tables[mode][k]||tables[k];
 const accepted=mass.map((_,i)=>i).filter(i=>given==='all'||col(name)[i]===bit);
 const goalAt=i=>col('wet')[i]===(goal==='wet'?'1':'0');
 const sum=ids=>ids.reduce((total,i)=>total+mass[i],0);
 const den=sum(accepted);
 const counts={chance:sum(accepted.filter(goalAt)),low:0,high:0};
 // A block consisting entirely of successes guarantees all its mass.
 // One possible success lets the entire block contribute to the upper bound.
 // Zero-weight histories remain possible members of a block.
 for(const value of ['0','1']){
  const ids=accepted.filter(i=>col(fold)[i]===value);
  if(ids.every(goalAt))counts.low+=sum(ids);
  if(ids.some(goalAt))counts.high+=sum(ids);
 }
 a(counts.low<=counts.chance&&counts.chance<=counts.high&&counts.high<=den);
 const defined=applies&&den>0,passes=n=>100*n>=threshold*den;
 const meets=defined?passes(counts.chance):null;
 const verdict=!defined?'undefined':passes(counts.low)?'met':passes(counts.high)?'open':'missed';
 return {mode,tag:tags[mode],den,applies,defined,counts,meets,verdict};
};
const keys=['chance','low','high'];
function exact(text,n,d){
 // Compare any supported fraction or finite decimal by exact cross-products.
 a.equal(typeof text,'string');
 let u,v;
 if(text.includes('/'))[u,v]=text.split('/').map(BigInt);
 else{
  const [whole,dec='']=text.split('.');
  u=BigInt(whole+dec);v=10n**BigInt(dec.length);
 }
 a(v>0n);a.equal(u*BigInt(d),v*BigInt(n),'Expected '+n+'/'+d+', got '+text);
}
const defaults={
 place:'Bay',kind:'SeedTray',survey:'05:00',command:'05:30',read:'06:00',mode:'auto',applies:true,
 mass:[1,1,1,1,2,2,6,2],given:'all',agent:'Ada',goal:'wet',threshold:80,fold:'supply'
};
const render=s=>[
 'place Tray in '+s.place+' at Read','type Tray '+s.kind,
 'time Survey '+s.survey,'time Command '+s.command,'time Read '+s.read,
 'pump '+s.mode,'mass '+s.mass.join(' '),'given '+s.given,
 'want '+s.agent+' ['+s.goal+' Tray at Read] >= '+s.threshold+'%','fold by '+s.fold
].join('\n');
let conversions=0,choices=0,moves=0,unknown=0,filtered=0;
const verdicts=new Set(),goals=new Set(),policyPairs=new Set();
function checkModel(m,s,active,all){
 const target=s.goal==='wet'?'Wet':'Dry';
 const status=r=>P.status(m,s.agent,r,target);
 const values=new Map(m.values.map(v=>[v.name,v.display]));
 a(m.values.every(v=>v.kind==='probability'));
 exact(values.get('Target'),s.threshold,100);
 for(const e of all){
   a.equal(P.status(m,'Pump','operates',e.tag),active.tag===e.tag?'yes':'unknown');
   if(active.defined&&e.defined){
     for(const key of keys)exact(values.get(key+e.tag),e.counts[key],e.den);
   }else for(const key of keys)a(!values.has(key+e.tag));
 }
 if(active.defined){
   for(const key of keys)exact(values.get(key),active.counts[key],active.den);
   a.equal(m.tests.length,3);
   a.equal(status('meetsGoal'),active.meets?'yes':'no');
   a.equal(status('guaranteed'),active.verdict==='met'?'yes':'unknown');
   a.equal(status('fallsShort'),active.verdict==='missed'?'yes':'unknown');
   a.equal(m.actions.length,all.filter(e=>e.defined).length);
 }else{
   a.equal(m.tests.length,0);
   a.equal(m.actions.length,0);
   a.equal(values.size,1);
   for(const r of ['meetsGoal','guaranteed','fallsShort'])a.equal(status(r),'unknown');
 }
 a.deepEqual(m.warnings,[]);
 a.equal(m.queries.filter(q=>q.mood==='want'&&q.a===s.agent&&q.r==='meetsGoal'&&q.b===target).length,1);
}
function exercise(opts){
 const s={...defaults,...opts},source=render(s);
 const result=G.convert(source),exp=modes.map(mode=>reference(s,mode));
 const current=exp.find(e=>e.mode===s.mode);
 a.equal(result.selected.mode,current.mode);
 a.equal(result.states.length,3);
 conversions++;
 if(!current.defined)unknown++;
 if(s.given!=='all')filtered++;
 goals.add(s.goal);verdicts.add(current.verdict);
 for(const e of exp){
   const actual=result.states.find(x=>x.mode===e.mode);
   for(const key of ['tag','den','applies','meets','verdict'])a.equal(actual[key],e[key],e.mode+' '+key+'\n'+source);
   for(const key of keys){
     if(e.defined)exact(actual[key],e.counts[key],e.den);
     else a.equal(actual[key],null);
   }
 }
 checkModel(result.model,s,current,exp);
 const rebuilt=P.solve(result.source);
 a.equal(P.canonical(rebuilt),P.canonical(result.model));
 for(const next of exp){
   const name='use'+next.tag;
   const present=current.defined&&next.defined;
   a.equal(rebuilt.actions.some(x=>x.name===name),present);
   choices++;
   if(!present)continue;
   const options=P.matches(rebuilt,name);
   if(next.tag===current.tag){
     a.deepEqual(options,[]);
     continue;
   }
   a.deepEqual(options,[{'?old':current.tag}]);
   const after=P.transition(result.source,name,options[0]);
   checkModel(after.model,s,next,exp);
   a.deepEqual(P.matches(after.model,name),[]);
   a.deepEqual(P.matches(after.model,'use'+current.tag),[{'?old':next.tag}]);
   policyPairs.add(current.tag+'->'+next.tag);
   moves++;
 }
}
a.equal(G.initial(),render(defaults));
const defaultStates=G.convert(G.initial()).states;
a.deepEqual(defaultStates.map(x=>x.chance),['3/4','7/8','3/8']);
a.deepEqual(defaultStates.map(x=>x.meets),[false,true,false]);
const distributions=[defaults.mass,[0,0,0,0,1,0,0,0],[1,2,3,1,0,0,0,5]];
const thresholds=[0,50,75,80,100];
let i=0;
for(const mass of distributions)for(const mode of modes)for(const given of conditions)
 for(const fold of columns)for(const goal of ['wet','dry']){
   exercise({mass,mode,given,fold,goal,threshold:thresholds[(i+Math.floor(i/10))%thresholds.length],agent:i++%2?'Ada':'Ben'});
 }
for(const mode of modes){
 for(const facts of [
   {place:'Outside'},{kind:'Probe'},{survey:'05:30'},{survey:'05:55'},{command:'06:00'},{read:'05:20'}
 ])exercise({...facts,mode,applies:false});
 exercise({mode,place:'House',kind:'Container'});
 exercise({mode,given:'all',mass:Array(8).fill(99),fold:'wet',threshold:50});
}
for(const bad of [{mass:Array(8).fill(0)},{mass:[1,2]},{threshold:101},{mode:'other'},{fold:'unknown'}]){
 a.throws(()=>G.convert(render({...defaults,...bad})));
}
a.equal(policyPairs.size,6);a.equal(goals.size,2);
a.deepEqual([...verdicts].sort(),['met','missed','open','undefined']);
a(unknown>0&&filtered>0);
console.log('Greenhouse migration passed '+conversions+' contexts ('+filtered+' conditioned, '+unknown+' undefined), '+choices+' policy checks and '+moves+' transitions across all six directions.');
