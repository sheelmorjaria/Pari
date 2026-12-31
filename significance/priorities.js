'use strict';
// Standalone experiment. Run from any directory using Node.js. No packages.
// The new goal distributes 24 points between speed and dryness.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {Significance21:K}=require('../engine/pari.js');
const rows=['speed,dry,limit,choiceInW10,EastFastGross,EastDryGross,SplitGross,EastFastNet,EastDryNet,firstQuestion,gain,claimSufficient'];
function analyse(speed,depth){
  const dry=24-speed,x=K.sample(),s=x.scene;
  // Prices are twice those in the opening example. Same relative cost for a 24-point goal.
  s.features=s.features.map(t=>({...t,cost:2*t.cost}));
  s.id='Priorities';s.goals.push({id:'Traveller',scores:[24,speed,dry,0]});
  x.start='Traveller';x.depth=depth;x.demos=[];
  const d=K.run(x),agent=d.agents[2],v=agent.decision;
  const q=id=>v.questions.find(t=>t.id===id),b=n=>n/v.weight;
  const fast=q('EastFast'),cover=q('EastDry'),split=q('Split');
  // Independent calculation. Both fixed choices have mean 12. With a
  // single half of the information the other half is still equally likely.
  assert.equal(b(v.base),12);assert.equal(b(fast.gross),speed/2);assert.equal(b(cover.gross),dry/2);
  assert.equal(b(split.gross),0);
  assert.equal(b(v.perfect),12+Math.max(speed,dry)/2);
  // Extra gain relative to acting now. Once speed is known, a split test at
  // price 2 can resolve dryness. It pays only when dryness has enough weight.
  const fixed=Math.max(0,speed/2-2,dry/2-4);
  assert.equal(b(v.gain),!depth?0:depth===1?fixed:Math.max(fixed,b(v.perfect)-12-4));
  const choices=agent.reply.focus.best.join('+');
  assert.equal(choices,speed<12?'West':speed>12?'East':'East+West');
  assert.equal(agent.reply.now.choice,speed>=12);
  const values=[speed,dry,depth,choices,b(fast.gross),b(cover.gross),b(split.gross),b(fast.net),b(cover.net),v.policy.ask||'stop',b(v.gain),agent.reply.now.choice];
  rows.push(values.join(','));return x
}
for(let speed=0;speed<=24;speed++)for(const depth of [0,1,2])analyse(speed,depth);
const csv=rows.join('\n')+'\n',input=JSON.stringify(analyse(11,1),null,2)+'\n';
for(const [file,data] of [['priorities.csv',csv],['tradeoff.input.json',input]]){
 const p=path.join(__dirname,file);
 if(process.argv.includes('--generate'))fs.writeFileSync(p,data);
 assert.equal(fs.readFileSync(p,'utf8'),data);
}
console.log('75 score and horizon settings checked against direct arithmetic, including the EastFast = 1 certificate and the W10 optimum. Stored results agree.');
