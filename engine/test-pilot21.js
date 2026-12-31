// Software checks only. No volunteer data. Simulate the page and clock, then
// reconstruct each semantic and geometric stimulus from the visible content.
'use strict';
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict'),vm=require('node:vm');
const {Sign21:S,Value21:V}=require(process.argv[2]||'./pari.js');
const file=process.argv[3]||path.resolve(__dirname,'../study/Significance-study.html');
const html=fs.readFileSync(file,'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const intro=html.split('<script>')[0];
const header='schedule,position,item,condition,signal,action,confidence,elapsed_ms,interrupted';
a.equal(fs.readFileSync(path.join(path.dirname(file),'Significance-responses.csv'),'utf8'),header+'\r\n');
a.doesNotMatch(html,/fetch\(|localStorage|<script src|XMLHttpRequest|sendBeacon|sessionStorage|document.cookie|<img\b/i);
const key={A:'00',B:'01',C:'10',D:'11',E:'00',F:'01',G:'10',H:'11',I:'00',J:'01',K:'10',L:'11',P:'10'};
const rules={};
function session(){
 const entries=Array.from(intro.matchAll(/<[^<>]+ id="(\w+)"([^<>]*)>/g),m=>[m[1],{hidden:m[2].includes('hidden'),value:''}]);
 const nodes=Object.fromEntries(entries);a.equal(entries.length,Object.keys(nodes).length);
 let now=0,blob,count=0,listener;
 const document={hidden:false,getElementById:k=>nodes[k],createElement:()=>({click(){count++}}),addEventListener:(k,fn)=>{a.equal(k,'visibilitychange');listener=fn}};
 const ctx=vm.createContext({document,performance:{now:()=>now},URL:{createObjectURL:b=>{blob=b}},Blob,setTimeout(){}});
 vm.runInContext(script,ctx);
 const state=k=>JSON.parse(JSON.stringify(vm.runInContext(k,ctx)));
 return {state,nodes,hit:k=>nodes[k].onclick(),advance:n=>now+=n,loaded:()=>blob.text(),saved:()=>count,hide:()=>{document.hidden=true;listener();document.hidden=false;listener()}}
}
let drawings=0,readings=0,conclusions=0;
const decode=s=>s.replaceAll('&gt;','>').replaceAll('&lt;','<').replaceAll('&amp;','&');
function compare({id,title='Practice · Early arrival',reply=0,forms:{T,G,D}}){
 const text=T.match(/<pre>([^<]+)<\/pre>/)[1],r=S.readText(decode(text));
 for(const f of [G,D]){
   const s=f.match(/<svg[^>]*>[\s\S]*?<\/svg>/)[0];
   a.deepEqual(S.readSVG(s),r);a.deepEqual(S.readGeometry(s.replace(/<text [^>]*>[^<]*<\/text>/g,''),S.key(r)),r);
   a(f.includes('aria-label="'+text.replaceAll('\n','. ')+'"'));
   drawings++
 }
 a(!T.includes('<svg'));a(!G.includes('<pre>'));
 a.equal(D.replace(/<div class="diagram".*?<\/div>/g,''),T);
 a.equal(D.replace(/<pre>[^<]+<\/pre>/g,''),G);
 // Independently group all four rows by one signal and recompute each
 // winner. Check that the other signal fails for either answer.
 a.deepEqual(r.actions,['Ferry','Train']);a.deepEqual(r.features,[{id:'Flag',cost:0},{id:'Bell',cost:0}]);
 a.equal(r.depth,1);a.equal(r.worlds.length,4);a.deepEqual(r.worlds.map(w=>w.bits).sort(),['00','01','10','11']);
 for(const [i,w] of r.worlds.entries()){
  a.equal(w.weight,1);a.equal(w.id,'W'+(i+1));a.deepEqual([...w.pay].sort(),[0,1])
 }
 const columns=[0,1].map(i=>['0','1'].map(v=>new Set(r.worlds.filter(w=>w.bits[i]===v).map(w=>w.pay.indexOf(1)))));
 const good=columns.findIndex(c=>c.every(set=>set.size===1));
 a(good>=0);a(columns[1-good].every(set=>set.size===2));
 a.equal(''+good+[...columns[good][reply]][0],key[id]);a([0,1].includes(reply));
 const report=V.run(r);a.equal(report.base,2);a.equal(report.gain,2);a.equal(report.perfect,4);
 a.equal(report.policy.ask,r.features[good].id);
 a.deepEqual(report.policy.children[reply].best,[r.actions[+key[id][1]]]);a.equal(report.questions[1].gain,0);
 const [place,goal]=title.split(' · ');a(['Early arrival','Lower fare'].includes(goal));
 rules[id]={...r,place,goal,reply};conclusions+=2;readings++
}
const frequency=()=>new Map();
function bump(m,k){m.set(k,(m.get(k)||0)+1)}
async function main(){
 const {state}=session(),items=state('items');a.equal(items.length,12);
 for(const item of items)compare(item);
 const practice=Array.from(intro.matchAll(/<\/summary><div>([\s\S]*?)<\/div><\/details>/g),m=>m[1]);
 a.equal(practice.length,3);compare({id:'P',forms:{T:practice[0],G:practice[1],D:practice[2]}});
 a.equal(drawings,26);a.equal(readings,13);a.equal(conclusions,26);
 for(const [field,values] of [['initial',['Flag','Bell']],['revised',['Ferry','Train']]]){
  const s=intro.split('<select id="'+field+'">')[1].split('</select>')[0];
  for(const v of values)a(s.includes('value="'+v+'">'+v+'</option>'))
 }
 for(const [f,n] of [[r=>r.reply,6],[r=>r.goal,6],[(_,id)=>key[id],3],[(_,id)=>rules[id].goal+key[id][0],3],[(_,id)=>rules[id].goal+key[id][1],3]]){
   const cells=frequency();for(const v of items)bump(cells,f(rules[v.id],v.id));
   a.equal(cells.size,12/n);a([...cells.values()].every(x=>x===n))
 }
 a.equal(new Set(items.map(v=>JSON.stringify(rules[v.id].worlds))).size,12);
 for(const [aID,bID] of ['AH','BG','CJ','DI','EK','FL']){
   const x=rules[aID],y=rules[bID];
   a.equal(x.place,y.place);a.notEqual(x.goal,y.goal);a.equal(x.reply,y.reply);
   a.notEqual(key[aID][0],key[bID][0]);a.deepEqual(x.worlds.map(w=>w.bits),y.worlds.map(w=>w.bits));
   a.equal(x.worlds.filter((w,i)=>w.pay[0]!==y.worlds[i].pay[0]).length,2)
 }
 const protocol=fs.readFileSync(process.argv[4]||path.join(path.dirname(file),'exercise21.md'),'utf8');
 for(const item of items){
   const id=item.id,t=rules[id],good=t.features[+key[id][0]].id,action=t.actions[+key[id][1]];
   const row='| '+id+' | '+t.place+' | '+t.goal+' | '+t.reply+' | '+good+' | '+action+' |';
   a(protocol.includes(row),row)
 }
 const positions=frequency(),carry=frequency(),pairs=frequency(),orders=new Set();
 for(let schedule=1;schedule<=36;schedule++){
  const {nodes,hit,advance,loaded,saved,hide}=session();
  hit('next');hit('save');a(nodes.trial.hidden);a.equal(saved(),0);
  hit('blank');a.equal(await loaded(),header+'\r\n');
  for(const n of ['',-1,0,10.5,37,'x']){nodes.schedule.value=n;hit('start');a(nodes.pause.hidden)}
  nodes.schedule.value=schedule;hit('start');a(nodes.intro.hidden);a(!nodes.pause.hidden);
  const displayed=[];
  for(let i=0;i<12;i++){
   advance(3100);hide();hit('next');hit('next');a(!nodes.trial.hidden);hit('submit');a(!nodes.trial.hidden);
   const item=items.find(q=>nodes.title.textContent===(i+1)+' of 12 · '+q.title);a(item);
   const mode=Object.keys(item.forms).find(m=>item.forms[m]===nodes.forms.innerHTML);a(mode);
   a.equal(nodes.given.textContent,'Ask about the useful signal. The guide replies '+item.reply+'.');
   const code=key[item.id],reply=[['Flag','Bell'][+code[0]],['Ferry','Train'][+code[1]]];
   displayed.push([item.id,mode,reply.join('')]);
   nodes.initial.value=reply[0];nodes.revised.value=reply[1];hit('submit');a(!nodes.trial.hidden);
   nodes.confidence.value='7';hit('submit');a(!nodes.trial.hidden);
   nodes.confidence.value='4';nodes.initial.value='E';hit('submit');a(!nodes.trial.hidden);
   nodes.initial.value=reply[0];nodes.revised.value='';hit('submit');a(!nodes.trial.hidden);
   nodes.revised.value=reply[1];
   if(i===4)hide();
   advance(90+i);hit('submit');a(nodes.trial.hidden);hit('submit');a.equal(nodes.forms.innerHTML,'');
   for(const k of ['initial','revised','confidence'])a.equal(nodes[k].value,'')
  }
  hit('next');a(nodes.trial.hidden);a(!nodes.done.hidden);a.equal(saved(),1);hit('save');a.equal(saved(),2);
  const csv=(await loaded()).trim().split('\r\n');a.equal(csv.shift(),header);a.equal(csv.length,12);
  let ids='',modes='';
  const outcomes=new Set();
  for(const [i,r] of csv.entries()){
   const [s,p,id,c,add,swap,conf,time,interrupt]=r.split(',');
   a.deepEqual([+s,+p,id,c,add+swap,+conf,+time,+interrupt],[schedule,i+1,...displayed[i],4,90+i,Number(i===4)]);
   outcomes.add(key[id]+c);bump(positions,[id,c,p].join('/'));
   if(i){bump(carry,modes[i-1]+c);bump(pairs,ids[i-1]+id)}
   ids+=id;modes+=c
  }
  const n=Math.floor((schedule-1)/3),alphabet='TGD';
  const expected=[0,1,11,2,10,3,9,4,8,5,7,6].map(j=>'ABCDEFGHIJKL'[(j+n)%12]).join('');
  const fmt=[...'TGDTDGTDGDTG'].map(c=>alphabet[(3+(schedule-1)%3+(n%2?-1:1)*alphabet.indexOf(c))%3]).join('');
  a.equal(ids,expected);a.equal(modes,fmt);
  a.equal(outcomes.size,12);orders.add(ids+modes);
  hit('stop');hit('save');a.equal(saved(),2);a(!nodes.stopped.hidden);a(nodes.done.hidden)
 }
 a.equal(orders.size,36);
 for(const [m,n,value] of [[positions,432,1],[carry,6,66],[pairs,132,3]]){
  a.equal(m.size,n);a([...m.values()].every(x=>x===value))
 }
 const stop=session();stop.nodes.schedule.value='2';stop.hit('start');stop.hit('next');
 stop.nodes.initial.value='Bell';stop.nodes.revised.value='Ferry';stop.nodes.confidence.value='2';stop.hit('submit');
 a.equal(stop.state('rows').length,1);stop.hit('next');stop.nodes.initial.value='B';stop.hit('stop');
 stop.hit('save');stop.hit('start');stop.hit('next');
 a.equal(stop.state('rows').length,0);a(stop.nodes.trial.hidden);a(!stop.nodes.stopped.hidden);a.equal(stop.nodes.initial.value,'');a.equal(stop.saved(),0);
 console.log('Significance pilot software only. 36 schedules, 432 scripted trials, 26 signed diagrams, form equivalence, 13 signal selections, 13 route choices and six matched goal pairs independently verified, item, outcome and format balance, clock, interruption, voluntary export and discard passed. No human data.')
}
main().catch(e=>{console.error(e);process.exitCode=1});
