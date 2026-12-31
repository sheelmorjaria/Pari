// Offline test of the assembled HTML script. Does not use or contact a real browser.
'use strict';
const fs=require('fs'),vm=require('vm'),a=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').resolve(__dirname,'..','Pari-0.22.html'),'utf8'),ids=new Map(),tabs=[];
let downloadFile='',blob;
const checkSnapshot=(file,value)=>{
 a.match(value,/^<svg\b[\s\S]*<\/svg>\s*$/,file);
 a.doesNotMatch(value,/(?:NaN|undefined|Infinity)/,file);
};
console.log('Simulated controls only. No live browser, layout or user measurements.');
class El{
 constructor(tag='div',attrs=''){
  this.tag=tag;this.listeners={};this.dataset={};this.attrs={};this.textContent='';this.innerHTML='';this.value='';
  this.scrollTop=this.scrollLeft=0;this.hidden=/\bhidden\b/.test(attrs);this.disabled=/\bdisabled\b/.test(attrs);
  this.classList=new Set();this.classList.remove=k=>this.classList.delete(k);this.classList.toggle=(k,on)=>on?this.classList.add(k):this.classList.delete(k);
  this.elements={namedItem:k=>this.fields[k]};this.fields={};
  for(const [,k,v] of attrs.matchAll(/([\w-]+)="([^"]*)"/g))this.setAttribute(k,v);
 }
 setAttribute(k,v){this.attrs[k]=String(v);if(k.startsWith('data-'))this.dataset[k.slice(5)]=v;if(k==='id'||k==='value')this[k]=v;}
 getAttribute(k){return this.attrs[k]}
 hasAttribute(k){return k in this.attrs}
 set srcdoc(v){this.attrs.srcdoc=v}
 get srcdoc(){return this.attrs.srcdoc}
 closest(sel){
  const data=/^\[data-([a-z]+)\]$/.exec(sel);
  return (sel===this.tag||(data&&Object.hasOwn(this.dataset,data[1])))?this:null;
 }
 addEventListener(k,f){this.listeners[k]=f}
 fire(k,opts={}){
  const handler=this['on'+k]||this.listeners[k];
  a(handler,'Missing '+k+' handler on '+this.id);
  return handler({target:this,preventDefault(){},...opts})
 }
 click(){if(this.tag==='a'){downloadFile=this.download;return}if(!this.disabled){if(this.onclick)this.fire('click');document.fire('click',{target:this})}}
 append(node){this.child=node}
 remove(){}
}
const tags=src=>[...src.matchAll(/<([a-z0-9]+)\b([^>]*)>/g)].map(([,tag,attrs])=>new El(tag,attrs));
for(const n of tags(html.split('<body>')[1].split('<script>')[0])){
 if(n.id){a(!ids.has(n.id),n.id);ids.set(n.id,n)}
 if(n.dataset.tab)tabs.push(n)
}
const $=k=>{a(ids.has(k),'Missing '+k);return ids.get(k)};
const document=Object.assign(new El('document'),{getElementById:$,querySelectorAll:sel=>{a.equal(sel,'nav [data-tab]');return tabs},createElement:tag=>new El(tag),body:new El('body')});
class FormData{
 constructor(element){this.form=element}
 entries(){return Object.entries(this.form.fields).map(([k,input])=>[k,input.value])}
}
const ctx=vm.createContext({document,atob,TextDecoder,TextEncoder,window:{scrollTo(){}},FormData,Blob,URL:{createObjectURL:b=>{blob=b;return 'blob:test'},revokeObjectURL(){}},setTimeout:f=>f()});
const get=src=>vm.runInContext(src,ctx);
get(html.match(/<script>([\s\S]+?)<\/script>/)[1]);
const P=get('P3'),L=get('Library3'),model=()=>get('state'),state=()=>get('text'),which=()=>get('scope');
const n=k=>$(k).innerHTML,diag=k=>$(k).textContent;
const click=k=>$(k).click();
function pick(k,prop,v){const item=tags(n(k)).find(t=>t.dataset[prop]===String(v));a(item,k+' missing control '+prop+'='+v);return item}
const choose=(k,val)=>{$(k).value=String(val);$(k).fire('change')};
const draft=val=>{$('source').value=val;$('source').fire('input')};
const activate=k=>{tabs.find(t=>t.dataset.tab===k).click();a.equal(which(),k);for(const b of tabs)a.equal($(b.dataset.tab).hidden,k!==b.dataset.tab)};
const board=t=>pick('boardWrap','select',t).click();
const act=t=>pick('choice','action',t).click();
const status=k=>P.status(model(),...k.split(' '));
const submit=(k,fields)=>{
 let el=$(k);
 el.fields=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,{value:v}]));
 el.fire('submit');
};
function validate(){
 const m=model(),r=get('verb'),x=get('active'),t=get('idx.r.get(verb)');
 a.equal(P.canonical(P.solve(state())),P.canonical(m));
 a.equal($('back').disabled,get('historyLog.length===0'));
 a.equal($('ahead').disabled,get('future.length===0'));
 if(!get('dirty'))a.equal($('source').value,state());
 if(!t){a.equal(x,null);a($('palette').hidden);return}
 const src=m.objects.filter(o=>P.fits(m,o.type,t.from)),dst=m.objects.filter(o=>P.fits(m,o.type,t.to));
 const cells=tags(n('boardWrap')).filter(e=>e.dataset.select);
 a.equal(cells.length,src.length*dst.length);
 a.equal($('palette').hidden,!src.length||!dst.length);
 if(!cells.length){a.equal(x,null);return}
 a.equal(cells.filter(c=>c.getAttribute('aria-current')==='true').length,1);
 for(const c of cells){
   const [u,rr,v]=c.dataset.select.split(' ');
   a.equal(rr,r);a(src.some(t=>t.name===u));a(dst.some(t=>t.name===v));
   a(c.getAttribute('class').split(' ').includes(status(c.dataset.select)));
 }
 const shown=Object.fromEntries(tags(n('choice')).filter(e=>e.dataset.action).map(e=>[e.dataset.action,e.getAttribute('aria-pressed')]));
 const k=[x.a,x.r,x.b].join(' '), q=m.queries.filter(v=>[v.a,v.r,v.b].join(' ')===k), direct=m.facts.filter(v=>!v.proof&&[v.a,v.r,v.b].join(' ')===k);
 for(const cmd of ['tell','deny','ask','want']){
  const enabled=cmd==='tell'||cmd==='deny'?direct.some(v=>v.neg===(cmd==='deny')):q.some(v=>v.mood===cmd);
  a.equal(shown[cmd],String(enabled),k+' '+cmd);
 }
}
function setTerm(i,k,value){
 const slot=tags(n(i===-1?'then':'parts')).find(t=>t.dataset.pattern===String(i)&&t.dataset.prop===k);
 a(slot,'No rule slot '+i+' '+k);slot.value=value;
 $('composer').fire('input',{target:slot});
}
function nameRule(name){$('ruleName').value=name;$('composer').fire('input',{target:$('ruleName')})}
async function run(){
 validate();a.equal(which(),'frame22');
 a.equal(tabs[0].dataset.tab,'frame22');a.equal($('frame22').hidden,false);
 a.equal(tabs[1].dataset.tab,'frame21');a.equal($('frame21').hidden,true);
 a.equal(tabs[2].dataset.tab,'frame20');a.equal($('frame20').hidden,true);
 a.equal(tabs[3].dataset.tab,'frame19');a.equal($('frame19').hidden,true);
 a.equal(tabs[4].dataset.tab,'frame18');a.equal($('frame18').hidden,true);
 a.equal(tabs[5].dataset.tab,'frame17');a.equal($('frame17').hidden,true);
 a.equal(tabs[6].dataset.tab,'frame16');a.equal($('frame16').hidden,true);
 a.equal(tabs[7].dataset.tab,'frame15');a.equal($('frame15').hidden,true);
 a.equal(tabs[8].dataset.tab,'review14');a.equal($('review14').hidden,true);
 a.equal(tabs[9].dataset.tab,'ground13');a.equal($('ground13').hidden,true);
 a.equal(tabs[10].dataset.tab,'ontology12');a.equal($('ontology12').hidden,true);
 a.equal(tabs[11].dataset.tab,'concept11');a.equal($('concept11').hidden,true);
 a.equal(tabs[12].dataset.tab,'studio10');a.equal($('studio10').hidden,true);
 a.equal(tabs[13].dataset.tab,'validate9');a.equal($('validate9').hidden,true);
 a.equal(tabs[14].dataset.tab,'ensemble8');a.equal($('ensemble8').hidden,true);
 a.equal(tabs[15].dataset.tab,'worlds7');a.equal($('worlds7').hidden,true);
 a($('menus').hidden);a($('message').hidden);a($('warning6').hidden);
 a.equal(new Set(tabs.map(t=>t.dataset.tab)).size,tabs.length);
 a.equal(tabs.filter(t=>!$(t.dataset.tab).hidden).length,1);choose('example',0);activate('fusion');click('fuseWhy');a.equal(get('traceTarget'),'Mira exhibitsIn East');activate('fusion');click('inspectLink');a.equal(which(),'work');a.equal(tabs.length,30);a.equal(diagnosis(),'yes');
 function diagnosis(){return status('Mira exhibitsIn East')}
 a.match(n('paths'),/rule exhibit/);a.match(n('paths'),/Mira made Tide/);a.match(n('paths'),/Tide hangsIn East/);
 for(const t of tabs)activate(t.dataset.tab);
 a.match(n('moveTable6'),/7\/8/);activate('work');
 for(let i=1;i<L.length;i++){if(L[i].id==="freight-corridor")continue;
  choose('example',i);a.equal(which(),i===L.length-1?'dictionary':model().values.length?'numbers':model().actions.length?'actions':'work');validate();
  for(const r of model().relations){
   choose('relation',r.name);validate();
   for(const el of tags(n('boardWrap')).filter(t=>t.dataset.select)){el.click();validate()}
  }
  activate('rules');activate('history');activate('work');
 }
 choose('example',0);validate();
 activate('implication');a.equal(get('traceTarget'),'Mira exhibitsIn East');a.equal(get('traceSteps.length'),1);click('derive');a(get('shown'));click('savesvg');a.equal(downloadFile,'Pari-implication.svg');const svg=await blob.text();a(svg.includes('tell Mira exhibitsIn East'));checkSnapshot('implication.svg',svg);
 choose('targets','Tide createdBy Mira');click('derive');a(n('conclude').includes('tell Tide createdBy Mira'));click('priorStep');a(!get('shown'));click('derive');click('derive');a.equal(which(),'work');
 choose('example',1);activate('implication');a(get('traceSteps.length')>1);
 for(let i=0;i<get('traceSteps.length');i++){a.equal(get('traceAt'),i);click('derive');a(get('shown'));click('derive')}
 a.equal(which(),'work');choose('example',0);validate();
 console.log('Proof derivation, one and multiple antecedents, multi-step replay, SVG export passed.');
 console.log('All built-in vocabularies, cells, palettes, navigation and legacy source passed.');
 board('Mira exhibitsIn East');act('deny');validate();a.equal(diagnosis(),'both');
 a.match(n('paths'),/Denial/);a.match(n('paths'),/Support/);
 click('copyProof');a.equal(downloadFile,'Pari-proof.txt');
 const proof=await blob.text();a.match(proof,/by exhibit using/);a.match(proof,/deny Mira exhibitsIn East/);
 act('tell');validate();a.equal(diagnosis(),'both');a(!n('paths').includes('rule exhibit'));
 act('tell');validate();a.equal(diagnosis(),'both');a(n('paths').includes('rule exhibit'));
 act('deny');a.equal(diagnosis(),'yes');act('ask');act('want');validate();
 a.equal(diagnosis(),'yes');a.match(n('questions'),/Met/);
 choose('relation','made');board('Mira made Tide');act('tell');validate();
 a.equal(diagnosis(),'unknown');a.match(n('questions'),/Unresolved/);
 activate('history');a.match(n('events'),/Mira exhibitsIn East/);
 click('back');validate();a.equal(diagnosis(),'yes');
 click('ahead');validate();a.equal(diagnosis(),'unknown');
 click('back');activate('work');act('deny');validate();a($('ahead').disabled);
 a.equal(diagnosis(),'yes');a.equal(status('Mira made Tide'),'both');
 draft(state()+'\ntell Bogus made Tide');const before=state();
 click('compare');a.match(diag('edStat'),/Unknown object/);click('apply');a.equal(state(),before);
 act('tell');a.equal(state(),before);a.match(diag('message'),/draft/);
 click('back');a.equal(state(),before);choose('example',1);a.equal(state(),before);
 click('save');a.equal(await blob.text(),state());click('restore');validate();
 draft(state()+'\n # note');click('compare');a.match(diag('edStat'),/match/);click('apply');validate();
 draft(state()+'\ntell Sol made Tide');click('compare');a.match(diag('edStat'),/Different programme/);click('apply');a.equal(status('Sol exhibitsIn East'),'yes');
 console.log('Explicit denials, contradiction, proof export, retraction, query-only edits, goals, draft isolation, history and branching passed.');
 choose('example',L.length-1);validate();
 submit('addType',{name:'Person',shape:'circle',parent:''});
 submit('addType',{name:'Worker',shape:'box',parent:'Person'});
 submit('addType',{name:'Tool',shape:'triangle',parent:''});
 submit('addType',{name:'Tool',shape:'diamond',parent:''});a.match(diag('message'),/Duplicate/);
 submit('addType',{name:'bad <script>',shape:'box',parent:''});a.match(diag('message'),/single name/);
 submit('addObject',{name:'Ada',type:'Worker'});submit('addObject',{name:'Ben',type:'Person'});submit('addObject',{name:'Saw',type:'Tool'});
 submit('addRelation',{name:'owns',from:'Person',to:'Tool',style:'double'});validate();
 submit('addRelation',{name:'uses',from:'Person',to:'Tool',style:'dashed'});validate();
 pick('vocab','verb','owns').click();board('Ada owns Saw');act('tell');board('Ben owns Saw');act('deny');validate();
 activate('rules');nameRule('access');
 a.equal(diag('outputRule'),'rule access: ?x owns ?y -> ?x uses ?y');
 click('checkRule');a.match(diag('ruleNotice'),/1 added/);a.equal(status('Ada uses Saw'),'unknown');
 click('addRule');a.equal(status('Ada uses Saw'),'yes');validate();
 nameRule('block');setTerm(0,'neg','-');setTerm(-1,'neg','-');
 a.equal(diag('outputRule'),'rule block: ! ?x owns ?y -> ! ?x uses ?y');
 click('addRule');a.equal(status('Ben uses Saw'),'no');validate();
 pick('rulebook','select','Ben uses Saw').click();a.match(n('paths'),/by block using/);
 activate('rules');pick('rulebook','remove',model().rules[1].line).click();validate();a.equal(status('Ben uses Saw'),'unknown');
 click('back');a.equal(status('Ben uses Saw'),'no');click('ahead');a.equal(status('Ben uses Saw'),'unknown');
 click('newRule');nameRule('newRule');setTerm(-1,'a','?w');click('checkRule');a.match(diag('ruleNotice'),/Unbound/);
 setTerm(-1,'a','?x');click('guard');setTerm(1,'b','Ben');click('checkRule');a.match(diag('ruleNotice'),/Valid/);
 setTerm(0,'a','<img src=x onerror=x>');a(!n('pattern').includes('<img'));click('addRule');a.match(diag('ruleNotice'),/Name the rule/);
 for(let i=0;i<7;i++)click('more');a.equal(get('ruleParts.length'),8);a($('guard').disabled);a($('more').disabled);
 pick('parts','del',0).click();a.equal(get('ruleParts.length'),7);
 click('newRule');validate();
 console.log('Blank model, type hierarchy, vocabulary forms, preview, rule addition/removal, explicit negative rules, filters, escaping and clause limits passed.');
 activate('work');
 const own=state();click('save');a.equal(await blob.text(),own);
 const f=$('loadFile');f.files=[{size:25,text:async()=>'malformed program'}];await f.fire('change');a.equal(state(),own);
 f.files=[{size:700000,text:async()=>''}];await f.fire('change');a.equal(state(),own);a.match(diag('message'),/600/);
 f.files=[{size:100,text:async()=>L[3].source}];await f.fire('change');a.equal(state(),L[3].source);validate();
 const end=state();
 activate('history');click('exportLog');a.equal(downloadFile,'Pari-history.txt');const log=await blob.text();a(log.includes(own.slice(0,10)));a(log.endsWith(end));
 while(!$('back').disabled){click('back');validate()}a.equal(state(),get('measurement5.source'));
 while(!$('ahead').disabled){click('ahead');validate()}a.equal(state(),end);
 const names=Array.from({length:10},(_,i)=>'K'+i);
 const big='type T circle\nrelation R T T solid\n'+names.map(x=>'object '+x+' T').join('\n')+'\n'+names.flatMap(x=>names.map(y=>'tell '+x+' R '+y)).join('\n');
 activate('work');draft(big);click('apply');validate();click('toggleClaims');
 a.equal(tags(n('questions')).filter(t=>t.dataset.select).length,80);
 pick('questions','paginate',1).click();a.equal(tags(n('questions')).filter(t=>t.dataset.select).length,20);
 pick('questions','paginate',-1).click();a.equal(tags(n('questions')).filter(t=>t.dataset.select).length,80);
 console.log('File load, save, malformed input, export, history replay and pagination passed.');
 choose('example',0);activate('fusion');a.match(diag('fuseCheck'),/Both readings agree/);click('saveFusion');a.equal(downloadFile,'Pari-fused.svg');
 checkSnapshot('fused.svg',await blob.text());
 for(const t of ['words','icons'])checkSnapshot(''+t+'.svg',get("combined(state,fusedOptions[fuseIndex],'"+t+"')"));
 checkSnapshot('wish.svg',get('combined(story.original,story.original.queries[1])'));
 checkSnapshot('placement.svg',get("combined(story.original,story.scenes[1].m.facts[1])"));
 choose('fuseChoice',0);choose('fuseSecond',2);a.match(diag('fuseRead'),/Mira made Tide  AND  tell Tide hangsIn East/);click('saveFusion');checkSnapshot('group.svg',await blob.text());choose('fuseSecond',-1);
 click('showicons');a(!n('fuseArt').includes('>Mira<'));click('showwords');a(n('fuseArt').includes('>Mira<'));a(!n('fuseArt').includes('>R3<'));
 click('fuseBreak');a.match(diag('fuseCheck'),/Mismatch/);a($('saveFusion').disabled);click('fuseBreak');a(!$('saveFusion').disabled);
 for(let i=0;i<L.length-1;i++){if(L[i].id==="freight-corridor")continue;
  choose('example',i);activate('fusion');
  for(let j=0;j<get('fusedOptions.length');j++){
   choose('fuseChoice',j);a.match(diag('fuseCheck'),/Both readings agree/);
   click('fuseBreak');a.match(diag('fuseCheck'),/Mismatch/);click('fuseBreak');
   const str=get('wordsOf(fusedOptions[fuseIndex])');
   a.equal(get('readIcon(state,iconOf(state,fusedOptions[fuseIndex]))'),str);
   a.equal(str.split(' ').length,4);
  }
 }
 activate('narrative');const init=get('firstStory');
 const readAt=(i,z)=>get('P3.status(story.scenes['+i+'].m,"Mira","exhibitsIn","'+z+'")');
 for(let i=0;i<4;i++){
  a.equal(readAt(i,'East'),i===1?'yes':'unknown');a.equal(readAt(i,'West'),i===3?'yes':'unknown');
  a.equal(get('sceneNum'),i);
  checkSnapshot('frame'+i+'.svg',get('combined(story.scenes[sceneNum].m,story.scenes[sceneNum].m.facts.at(-1))'));
  if(i===2){a.match(n('inScene'),/Lost support/);a.match(n('newScene'),/Withdrawn/)}
  if(i!==3)click('later');
 }
 a.match(n('storyGoals'),/Met/);
 choose('sceneMode','icons');a(!n('inScene').includes('>Mira<'));choose('sceneMode','fused');
 choose('sceneSelect',1);click('takeScene');validate();a.equal(status('Mira exhibitsIn East'),'yes');activate('implication');a.equal(get('traceTarget'),'Mira exhibitsIn East');
 activate('narrative');choose('sceneSelect',3);click('takeScene');a.equal(status('Mira exhibitsIn West'),'yes');
 choose('relation','hangsIn');board('Tide hangsIn West');act('tell');a.equal(status('Mira exhibitsIn West'),'unknown');
 activate('narrative');click('appendBoard');a.match($('storySource').value,/withdraw tell Tide hangsIn West/);
 click('sceneApply');a.equal(get('story.scenes.length'),5);click('later');a.equal(readAt(4,'West'),'unknown');click('saveStory');a.equal(downloadFile,'Pari-story.txt');const savedStory=await blob.text();
 for(let extra of ['\nscene Invalid\nwithdraw tell Mira exhibitsIn East','\nscene Invalid\nrule a: ?b made ?a -> ?b made ?a','\nscene Invalid\ntell Tide made Mira','\nscene Invalid\ntell Mira made Tide','\nscene Oops\ntell K knows L\nwithdraw tell K knows L']){
   $('storySource').value=savedStory+extra;click('sceneApply');a.equal(get('story.raw'),savedStory);a.match(diag('storyNotice'),/unchanged/);click('sceneRestore');
 }
 click('fromBoard');click('sceneApply');a.equal(get('story.scenes.length'),1);
 const sf=$('storyFile');sf.files=[{size:savedStory.length,text:async()=>savedStory}];await sf.fire('change');click('sceneApply');a.equal(get('story.raw'),savedStory);
 click('exampleStory');click('sceneApply');a.equal(get('story.raw'),init);
 console.log('Fusion round trips and fault detection for all examples, story continuity, retraction, append, file export, import and recovery passed.');

 const dispatch=get('startIndex'),goHome=()=>{choose('example',dispatch);validate();a.equal(which(),'actions')};
 goHome();a.equal(get('activeAction'),'deliver');a.equal(get('bindings.length'),1);
 a.match(n('impact'),/Unresolved → Met/);a.match(n('outgoing'),/Loses support from locate/);
 a.match(n('incoming'),/Derived by locate/);a.equal(status('Fern within North'),'yes');a.equal(status('Fern within South'),'unknown');
 click('saveChange');a.equal(downloadFile,'Pari-deliver-preview.txt');const record=await blob.text();a(record.includes('remove Fern at Pier'));
 const dispatchSrc=state();click('actionStory');a.equal(which(),'narrative');click('sceneApply');
 a.equal(get('story.scenes.length'),2);a.equal(get('story.scenes[1].m.actions.length'),1);
 a.equal(get('P3.status(story.scenes[1].m,"Fern","within","South")'),'yes');a.equal(state(),dispatchSrc);
 activate('actions');click('runAction');a.equal(status('Fern within South'),'yes');a.equal(status('Fern within North'),'unknown');a($('runAction').disabled);
 a.equal(status('Fern boundFor Park'),'unknown');validate();click('back');a.equal(state(),dispatchSrc);click('ahead');a.equal(status('Fern within South'),'yes');click('back');
 click('copyAction');a.equal(diag('previewAction').split(':')[0],'action deliverCopy');click('testAction');a.match(diag('actNote'),/1 eligible/);click('createAction');a.equal(model().actions.length,2);a.equal(get('activeAction'),'deliverCopy');
 click('deleteAction');a.equal(model().actions.length,1);
 click('writeAction');click('resetAction');$('actLabel').value='myLink';
 const modifyAct=(slot,val)=>{
  const target=tags(n(slot.startsWith('effect')?'effects':'conditions')).find(t=>t.dataset.actfield===slot);a(target);target.value=val;$('actForm').fire('input',{target});
 };
 modifyAct('premise 0 r','boundFor');modifyAct('effect 0 r','at');modifyAct('effect 0 neg','-');click('testAction');a.match(diag('actNote'),/1 eligible/);
 click('createAction');click('runAction');a.equal(status('Fern at Park'),'no');a.equal(status('Fern within South'),'unknown');
 choose('example',dispatch+1);a.equal(get('bindings.length'),2);choose('binding',1);click('runAction');
 a.equal(status('Leo responsible Saw'),'yes');a.equal(status('Ava responsible Drill'),'unknown');
 choose('actionName','returnTool');click('runAction');a.equal(status('Leo responsible Saw'),'unknown');
 choose('example',dispatch+2);click('runAction');a.equal(status('Inez canRelease Opal'),'yes');a.equal(status('Luca published Opal'),'unknown');
 choose('actionName','publish');click('runAction');a.equal(status('Luca published Opal'),'yes');
 console.log('Action previews, commitments, undo, story creation, copy, signed builder, multiple matches and chained changes passed.');
 goHome();activate('packs');click('tryMerge');a.match(diag('packStatus'),/6 shared/);click('doMerge');
 a.equal(status('Lian handles Fern'),'yes');a.equal(status('Kai handles Fern'),'unknown');activate('actions');
 click('runAction');a.equal(status('Lian handles Fern'),'unknown');a.equal(status('Kai handles Fern'),'yes');activate('implication');choose('targets','Kai handles Fern');a.equal(get('traceSteps.length'),2);click('derive');click('derive');click('derive');a.match(n('conclude'),/Kai handles Fern/);
 click('back');click('back');a.equal(state(),dispatchSrc);
 activate('packs');choose('packChoice',8);click('usePack');click('tryMerge');a(!$('doMerge').disabled);a.equal(state(),dispatchSrc);click('doMerge');a.equal(status('Loft inside Valley'),'yes');
 click('tryMerge');a($('doMerge').disabled);click('back');a.equal(state(),dispatchSrc);
 $('packText').value='type Parcel circle';click('tryMerge');a.match(diag('packStatus'),/Conflicting/);a.equal(state(),dispatchSrc);a($('doMerge').disabled);
 $('packText').value='object Cress Parcel\ntell Cress at Park';click('tryMerge');$('packText').value+='\ntell Cress at Pier';click('doMerge');a.equal(state(),dispatchSrc);a.match(diag('packStatus'),/again/);
 click('tryMerge');click('doMerge');a.equal(status('Cress within North'),'yes');a.equal(status('Cress within South'),'yes');click('back');
 click('clearPack');choose('packChoice',10);click('usePack');$('packPrefix').value='East';click('tryMerge');click('doMerge');a.equal(status('East_Dawn East_before East_Arrival'),'yes');click('back');
 for(const [id,mode] of [['exportSchema','schema'],['exportVocab','vocabulary'],['exportFull','full']]){
  click(id);a.equal(downloadFile,'Pari-'+mode+'.txt');const repr=await blob.text(),m=P.solve(repr);
  a.equal(m.actions.length,1);a.equal(m.objects.length,mode==='schema'?0:5);a.equal(m.facts.length,mode==='full'?5:0);
 }
 activate('dictionary');choose('seeObject','Fern');a.match(n('objectScan'),/Derived by locate/);
 activate('rules');choose('recipeKind','chain');$('recipeName').value='deliverZone';
 const pickRelation=(i,value)=>{const target=tags(n('recipeRoles')).find(x=>x.dataset.roleindex===String(i));a(target);target.value=value;$('recipeRoles').fire('change',{target})};
 pickRelation(0,'boundFor');pickRelation(1,'inZone');pickRelation(2,'within');a(!$('addRecipe').disabled);a.match(diag('recipeNote'),/1 new/);
 click('copyRecipe');a.equal(diag('outputRule'),diag('recipeText'));click('addRecipe');a.equal(status('Fern within South'),'yes');click('back');a.equal(status('Fern within South'),'unknown');
 click('back');choose('example',L.length-1);activate('packs');click('clearPack');choose('packChoice',9);choose('packMode','schema');click('usePack');click('tryMerge');click('doMerge');a.equal(model().objects.length,0);a.equal(model().rules.length,2);
 const pf=$('packFile');pf.files=[{size:100,text:async()=>'object Jo Staff\nobject Tu Lead\ntell Jo reportsTo Tu'}];await pf.fire('change');click('tryMerge');click('doMerge');a.equal(status('Jo overseenBy Tu'),'yes');validate();
 console.log('Pack staging, imports, three exports, stale preview, conflicts, prefixing, reuse, object exploration and recipe-to-rule round trips passed.');
 const collection=get('catalogue'),K=get('Packs');for(const domain of collection){
  const previous=P.solve(domain.source);
  a.equal(P.canonical(K.merge('',domain.source).model),P.canonical(previous));
  a.equal(K.merge(domain.source,domain.source).added.length,0);
  const renamed=K.prefix(domain.source,domain.source,'Demo'),both=K.merge(domain.source,renamed);
  a.equal(both.model.facts.length,previous.facts.length*2);
  for(const other of ['schema','vocabulary','full'])P.solve(K.extract(previous,other));
 }
 console.log('Validated '+collection.length+' bundled domains, duplicating each into separate namespaces and reloading their exports.');

 activate('connections');
 const pairs=get('Pairs5');for(let i=0;i<pairs.length;i++){
  choose('pairChoice',i);a.match(n('pairComparison'),/New conclusion/);click('pairTrace');a.equal(which(),'implication');a.equal(get('traceTarget'),pairs[i].claim);
  a.equal(status(pairs[i].claim),'yes');activate('connections')
 }
 click('loadAll5');a.equal(which(),'dictionary');a.equal(model().objects.length,68);activate('rules');a.match(diag('ruleCoverage'),/28 of 29/);
 activate('packs');click('clearPack');activate('connections');click('mapDemo');a.equal(which(),'packs');
 a.match(diag('mappingLog'),/Hub/);a.match(diag('mergeReview'),/Leaf within South/);a(!$('doMerge').disabled);
 click('saveMap');const exampleMap=await blob.text();click('clearMap');click('scanMap');choose('mapFrom','type Hub');chooseMap('Depot');click('appendMap');a.equal($('mapRows').value,'type Hub -> Depot');click('tryMerge');
 a($('doMerge').disabled===false);click('clearMap');$('mapFile').files=[{size:100,text:async()=>exampleMap}];await $('mapFile').fire('change');click('tryMerge');click('doMerge');
 a.equal(status('Leaf within South'),'yes');click('back');a.equal(status('Leaf within South'),'unknown');
 function chooseMap(s){$('mapTo').value=s}
 console.log('Thirteen cross-pack proofs, combined board, interactive mapping and maps on disk passed.');
 activate('numbers');click('loadMeasurements');a.equal(which(),'numbers');a.match(n('measureCards'),/0.72/);a.match(n('valueSummary'),/2027-01-01T00:30Z/);a.equal(status('Crate qualifies Check'),'yes');
 const inputs=$('numericText').value;const amend=v=>{$('numericText').value=v;$('numericText').fire('input')};
 amend(inputs.replace('probability 0.70','probability 0.75'));click('numCheck');a.match(diag('numCheckResult'),/false/);a.equal(status('Crate qualifies Check'),'yes');
 click('numCommit');a.equal(status('Van passes Check'),'no');a.equal(status('Crate qualifies Check'),'unknown');
 activate('implication');choose('targets','! Van passes Check');a.match(n('initial'),/0.75/);click('derive');click('savesvg');a((await blob.text()).includes('deny Van passes Check'));click('derive');
 click('copyProof');a.match(await blob.text(),/0.72/);click('back');a.equal(status('Crate qualifies Check'),'yes');activate('numbers');
 amend(inputs.replace('0.80','1.10'));click('numCommit');a.match(diag('numCheckResult'),/probability/i);a.equal(status('Crate qualifies Check'),'yes');
 click('measureSync');activate('narrative');click('fromBoard');click('sceneApply');a.equal(get('story.scenes[0].m.values.length'),14);a.equal(get('story.scenes[0].m.tests.length'),3);
 console.log('Numerical UI, UTC midnight, invalid probability rollback, story, proof, signed comparison and undo passed.');
 activate('connections');click('scaleLoad');a.equal(which(),'actions');a.equal(model().facts.length,3906);a.equal(status('Load01 canReach Stop64'),'both');
 activate('implication');a.equal(get('traceSteps.length'),63);
 activate('work');if(!get('showAll'))click('toggleClaims');
 for(let i=1;i<49;i++){pick('questions','paginate',1).click()}a.equal(tags(n('questions')).filter(t=>t.dataset.select).length,65);
 activate('actions');click('runAction');a.equal(status('Load01 canReach Stop64'),'no');a.equal(model().facts.length,2242);
 activate('connections');click('scaleVerify');a.match(diag('scaleMsg'),/2242/);click('back');a.equal(model().facts.length,3906);
 console.log('128-object UI, 49 pages of claims, 63-step proof, 3906 to 2242 signs, verification and undo passed.');
 // Pari 0.6. Exercise the actual controls on the compiled workbench.
 {
 const val=(key,m=model())=>m.values.find(v=>v.name===key).display;
 const storyVal=()=>val('Stock',get('story.scenes[sceneNum].m'));
 const setInput=(id,v)=>{$(id).value=v;$(id).fire('input')};
 activate('numbers');click('stock6');a.equal(which(),'actions');validate();
 const initialStock=state();
 a.equal(get('activeAction'),'issueBatch');a.equal(val('Stock'),'12');
 a.equal(status('Repair readyAt Store'),'yes');a.match(n('inputChanges6'),/12 bolt → 7 bolt/);
 click('saveChange');a.match(await blob.text(),/Stock 12 bolt -> 7 bolt/);
 click('actionStory');a.equal(which(),'narrative');
 a.match($('storySource').value,/run issueBatch \?j=Repair \?s=Store/);
 click('sceneApply');choose('sceneSelect',1);a.equal(storyVal(),'7');a.equal(state(),initialStock);
 activate('actions');click('runAction');a.equal(val('Stock'),'7');a.equal(val('NextStock'),'2');
 a.match(n('inputChanges6'),/7 bolt → 2 bolt/);a.match(n('impact'),/Met → Unresolved/);
 click('runAction');a.equal(val('Stock'),'2');a.equal(status('Store canSupply Bolts'),'no');
 a.equal(status('Repair readyAt Store'),'unknown');a($('runAction').disabled);validate();
 click('back');a.equal(val('Stock'),'7');click('back');a.equal(state(),initialStock);
 // Copy a quantity assignment into the editor. Add, modify and remove an extra assignment.
 click('copyAction');a.match(diag('previewAction'),/set Stock NextStock/);
 click('assign6');modifyAct('effect 1 a','BatchSize');modifyAct('effect 1 b','Stock');
 a.match(diag('previewAction'),/set Stock NextStock & set BatchSize Stock/);
 click('testAction');a.match(diag('actNote'),/1 eligible/);
 $('actForm').fire('click',{target:pick('effects','cut','effect 1')});
 a.doesNotMatch(diag('previewAction'),/set BatchSize/);
 activate('numbers');click('stockStory6');a.equal(which(),'narrative');
 click('sceneApply');choose('sceneSelect',0);
 const rawStock=get('story.raw');a.equal(get('story.scenes.length'),3);
 a.equal(storyVal(),'12');click('later');a.equal(storyVal(),'7');a.match(diag('caption'),/run issueBatch/);
 a.match(n('sceneChanges6'),/12 bolt → 7 bolt/);choose('sceneMode','words');a.doesNotMatch(n('sceneChanges6'),/<svg/);
 choose('sceneMode','icons');a.match(n('sceneChanges6'),/<svg/);choose('sceneMode','fused');
 click('later');a.equal(storyVal(),'2');a.match(n('inScene'),/Lost support from releaseBatch/);
 a.match(n('storyGoals'),/Unresolved/);a.equal(state(),initialStock);
 for(const invalid of ['run issueBatch ?j=Repair ?s=Store','value Stock number 40 chair','value NextStock number 3 bolt']){
   setInput('storySource',rawStock+'\nscene Invalid\n'+invalid);click('sceneApply');
   a.equal(get('story.raw'),rawStock);a.match(diag('storyNotice'),/unchanged/);click('sceneRestore');a.equal($('storySource').value,rawStock);
 }
 click('takeScene');a.equal(which(),'work');a.equal(val('Stock'),'2');
 activate('numbers');amend($('numericText').value.replace('Stock number 2 bolt','Stock number 11 bolt'));
 activate('narrative');click('takeScene');a.match(diag('storyNotice'),/Numbers draft/);
 activate('numbers');click('numCommit');a.equal(val('Stock'),'11');
 activate('narrative');click('appendBoard');a.match($('storySource').value,/value Stock number 11 bolt/);
 click('sceneApply');click('later');a.equal(storyVal(),'11');a.match(n('storyGoals'),/Met/);
 click('saveStory');const stockFile=await blob.text();a.equal(get('Stories').parse(stockFile).scenes.length,4);
 console.log('Quantity editor, atomic assignments, two stock changes, checked action replay, bad scene recovery and input append passed.');

 activate('numbers');click('pattern6');a.equal(which(),'rules');a.equal(get('ruleParts.length'),3);
 a.match(diag('ruleCoverage'),/releaseBatch\s+\/\s+Custom pattern/);
 a.match(diag('outputRule'),/needsPart .* & .*approvedAt .* & .*canSupply .* -> .*readyAt/);
 click('checkRule');a.match(diag('ruleNotice'),/Valid/);
 pick('rulebook','editpattern','releaseBatch').click();a.equal($('ruleName').value,'releaseBatchCopy');
 nameRule('copyThree');click('addRule');a.equal(model().rules.find(r=>r.name==='copyThree').body.length,3);
 click('back');a(!model().rules.some(r=>r.name==='copyThree'));
 activate('numbers');click('policies6');a.equal(status('Unit passes Inspection'),'both');
 a(!$('warning6').hidden);a.match(diag('warning6'),/Conflicting tests.*basic.*strict/);
 const twin=$('numericText').value;
 amend(twin.replace('Preferred -> Unit','Preferred -> support Unit'));click('numCheck');
 a.match(diag('numCheckResult'),/strict \(silent\)/);a.equal(status('Unit passes Inspection'),'both');
 click('numCommit');a.equal(status('Unit passes Inspection'),'yes');
 a.match(n('measureCards'),/no evidence emitted for Unit passes Inspection/);
 a.match(diag('warning6'),/Multiple tests/);click('back');a.equal(status('Unit passes Inspection'),'both');
 amend(twin.replace('9 point','9 kg'));click('numCommit');a.match(diag('numCheckResult'),/unit/i);
 a.equal(status('Unit passes Inspection'),'both');click('measureSync');
 click('unknown6');a($('warning6').hidden);
 a.equal(val('Low'),'0.7');a.equal(val('High'),'0.8');a.equal(val('Independent'),'0.72');
 a.equal(status('Route guaranteed Target'),'unknown');a.equal(status('Route impossible Target'),'unknown');
 a.equal(status('Route underIndependence Target'),'no');
 click('loadMeasurements');amend($('numericText').value.replace('2027-01-01T00:25Z','2027-01-01T01:25+01:00').replace('0.90','9/10'));
 click('numCommit');a.equal(val('Journey'),'35');a.equal(val('Success'),'0.72');validate();
 console.log('Custom three-premise builder, conflicting and silent tests, unit mismatch rollback, bounds, fractions and offsets passed.');

 const bridges=get('Bridges');a.equal(bridges.length,3);
 for(const [i,b] of bridges.entries()){
  activate('packs');click('clearPack');activate('connections');choose('bridge6',i);
  a.equal(diag('bridgePlan'),b.map);a.match(n('bridgeProof'),/Only after mapping/);
  click('mapProof');a.equal(which(),'implication');a.equal(get('traceTarget'),b.claim);a.equal(status(b.claim),'yes');
  activate('connections');click('mapDemo');a.equal(which(),'packs');
  a.equal($('mapRows').value,b.map);a.equal($('packText').value,b.source);a(!model().facts.some(f=>f.key===b.claim));
  const base=state();click('clearMap');click('tryMerge');a(!get('staged.next.model').facts.some(x=>x.key===b.claim));
  setInput('mapRows',b.map.replace(/-> \w+/,'-> Typo'));click('tryMerge');
  a.match(diag('packStatus'),/Unknown board/);a($('doMerge').disabled);a.equal(state(),base);
  click('clearMap');click('scanMap');choose('mapFrom',b.map.split(' -> ')[0]);
  $('mapNew').value='Deliberate';click('appendMap');a.match($('mapRows').value,/-> new Deliberate/);
  click('tryMerge');a(!$('doMerge').disabled);a(get('staged.next.model.types').some(t=>t.name==='Deliberate'));
  setInput('mapRows',b.map);click('tryMerge');a(diag('mergeReview').includes(b.claim));
  click('doMerge');a.equal(status(b.claim),'yes');click('back');a.equal(state(),base);
 }
 click('clearPack');a.match(diag('packCounts'),/tool-lending@0.6/);
 setInput('packText',state().replace('tool-lending@0.6','tool-lending@0.5'));click('tryMerge');
 a($('doMerge').disabled);a.match(diag('packStatus'),/0\.5/);
 setInput('packText',state().replace('action lend:','action lendAgain:'));click('tryMerge');
 a.match(diag('mappingLog'),/Action lendAgain matches lend/);a($('doMerge').disabled);
 click('clearPack');
 console.log('All three independent vocabulary merges, missing-target rejection, explicit new names, pack versions and equivalent actions passed.');

 activate('legacy');click('moveReset6');const settings=$('moveText6').value,preMigration=state();
 a.match(n('moveTable6'),/3\/4/);a.match(n('moveTable6'),/7\/8/);
 setInput('moveText6','invalid settings');a.equal(n('moveTable6'),'');click('moveOpen6');
 a.equal(which(),'legacy');a.equal(state(),preMigration);a($('moveResult6').classList.has('warn'));
 setInput('moveText6',settings.replace('pump auto','pump off').replace('given all','given pump=1'));
 click('moveCalc6');a.match(diag('moveResult6'),/unknown/);click('moveOpen6');
 a.equal(which(),'numbers');a.equal(status('Ada meetsGoal Wet'),'unknown');a.equal(model().tests.length,0);
 click('back');a.equal(state(),preMigration);
 activate('legacy');click('moveReset6');click('moveOpen6');a.equal(which(),'numbers');
 a.equal(val('chance'),'0.75');a.equal(status('Ada meetsGoal Wet'),'no');a.equal(status('Ada guaranteed Wet'),'unknown');
 activate('actions');a.equal(get('activeAction'),'useOn');click('runAction');
 a.equal(val('chance'),'0.875');a.equal(status('Ada meetsGoal Wet'),'yes');a.equal(status('Ada guaranteed Wet'),'unknown');
 choose('actionName','useOff');click('runAction');a.equal(val('chance'),'0.375');a.equal(status('Ada meetsGoal Wet'),'no');
 click('back');click('back');click('back');a.equal(state(),preMigration);validate();
 console.log('Migration, undefined conditioning, three pump modes, exact goal versus fold and undo passed.');
 }

 {
  activate('context6');
  a.match(n('cCards6'),/S2 Signal triggers Open/);a.match(diag('cInference6'),/Premise supported/);
  click('cOnlyTime6');a.match(diag('cInference6'),/lacks support/);click('cUndo6');
  const e6=(i,z='')=>{let el=tags(n('cCards6')).find(t=>t.dataset.contextedit===String(i)&&t.dataset.slot===z);a(el);$('cCards6').fire('click',{target:el})};
  e6(1);a.match(diag('cInference6'),/lacks support/);a.match($('cText6').value,/deny S2/);
  e6(1);a.match(diag('cInference6'),/Premise supported/);e6(5,'2');a.match($('cText6').value,/confidence S6 Noor S2 2/);
  e6(4);a.match(diag('cInference6'),/lacks support/);click('cUndo6');
  click('cCheck6');a.match(diag('cStatus6'),/Verified 6/);click('cExport6');const svg6=await blob.text();
  a.match(svg6,/Other permitted operators/);click('cSample6');$('cFile6').files=[{size:svg6.length,text:async()=>svg6}];await $('cFile6').fire('change');
  a.match($('cText6').value,/Noor S2 2/);choose('cMode6','icons');a($('cInference6').hidden);
  choose('cMode6','words');a.match(n('cCards6'),/S3 Leave 0.72/);choose('cMode6','fused');
  $('cText6').value=$('cText6').value.replace('allow cause','allow time');
  $('cText6').value=$('cText6').value.replace('08:05Z','07:00Z');$('cText6').fire('input');click('cApply6');
  a.match(diag('cStatus6'),/outside/);click('cReset6');click('cCopy6');
  a.equal(which(),'work');a.equal(status('Open permits Leave'),'yes');a.equal(model().facts.length,4);
  console.log('Context edits, conditionality, numeric ratings, export, re-import and projection passed.');
 }

 // Pari 0.7 • Verify nested reference frames in the actual compiled script.
 {
   activate('worlds7');
   a($('menus').hidden);
   a($('message').hidden);
   a($('warning6').hidden);
   const S=get('Scopes'), doc=()=>get('worldDoc7'), src=()=>$('wSource7').value;
   const focus=()=>$('wFocus7').value, event=()=>$('wEvent7').value;
   const inspect=(scope,eventName='Leave',preview=false)=>S.status(doc(),scope,eventName,preview);
   const draftSource=s=>{$('wSource7').value=s;$('wSource7').fire('input')};
   const previousBoard=state(), previousContext=get('contextDoc6.text');
   const select=(id,e)=>{
    choose('wFocus7',id);
    choose('wEvent7',e);
    a.equal(focus(),id);a.equal(event(),e);
   };
   const checkView=()=>{
    const d=doc(), rebuilt=S.parse(src());
    a.equal(d.text,rebuilt.text);
    a.equal(S.decode(d.packet).text,d.text);
    a.equal(state(),previousBoard);
    a.equal(get('contextDoc6.text'),previousContext);
    a(d.nodes.some(q=>q.id===focus()));
   };
   const load=async (name,text)=>{
    $('wFile7').files=[{name,size:Buffer.byteLength(text),text:async()=>text}];
    await $('wFile7').fire('change');
   };
   const pair=(scope,eventName,expected)=>a.equal(inspect(scope,eventName),expected,scope+' / '+eventName);
   const openTab=()=>{
    a.equal(which(),'worlds7');
    a($('menus').hidden);
    a($('message').hidden);
    a($('warning6').hidden);
   };
   const verifyHarbour=()=>{
    a.equal(doc().nodes[0].id,'Harbour');
    pair('Harbour','Open','yes');
    for(const [id,val] of Object.entries({Harbour:'no',Tide:'yes',Route:'yes',Tower:'yes',Echo:'no'}))pair(id,'Leave',val);
    checkView();
   };
   verifyHarbour();openTab();
   const initial=doc().text;
   a.match(n('wDiagram7'),/<svg\b/);
   for(const id of ['Harbour','Tide','Route','Tower','Echo'])a(pick('wDiagram7','world',id));
   const chooseWorld=id=>$('wDiagram7').fire('click',{target:pick('wDiagram7','world',id)});
   chooseWorld('Tower');a.equal(focus(),'Tower');
   chooseWorld('Echo');a.equal(focus(),'Echo');
   a.match(n('wReading7'),/Ivo believes that Noor believes that Leave does not occur/);
   $('wCompare7').fire('click',{target:pick('wCompare7','world','Tide')});
   a.equal(focus(),'Tide');
   a.match(n('wWhy7'),/Tide uses if Pass Open -&gt; Leave/);
   a.match(n('wWhy7'),/Tide takes support for Open from Harbour/);
   a.match(n('wWhy7'),/Harbour states happens \w+ Open/);
   click('wClear7');pair('Tide','Leave','yes');
   a.equal($('wClear7').getAttribute('aria-pressed'),'true');
   choose('wMode7','icons');a.match(n('wDiagram7'),/<svg\b/);a.equal(doc().text,initial);
   choose('wMode7','words');a.equal(doc().text,initial);
   choose('wMode7','fused');a.match(n('wDiagram7'),/<svg\b/);a.equal(doc().text,initial);
   const frame=doc().nodes.find(q=>q.id==='Tower').frame;
   a.equal(frame.observer,'Ivo');a.equal(frame.site,'Tower');a.equal(frame.basis,'Radio');
   a.equal(doc().nodes.find(q=>q.id==='Echo').frame.observer,'Noor');
   click('wCheck7');a(diag('wStatus7'));verifyHarbour();

   // Only the chosen frame changes, even if another frame has the same observer.
   select('Echo','Leave');
   for(const [button,expected] of [['wYes7','yes'],['wBoth7','both'],['wClear7','unknown'],['wNo7','no']]){
    click(button);pair('Echo','Leave',expected);pair('Tower','Leave','yes');pair('Harbour','Leave','no');checkView();
   }
   const afterLast=doc().text;
   click('wUndo7');pair('Echo','Leave','unknown');click('wRedo7');a.equal(doc().text,afterLast);
   click('wUndo7');select('Echo','Leave');click('wYes7');pair('Echo','Leave','yes');a($('wRedo7').disabled);
   click('wHarbour7');verifyHarbour();

   // Parent transfer is opt-in, live and one-directional. Changing a plan cannot affect the record.
   select('Tide','Open');click('wTake7');pair('Tide','Open','unknown');pair('Tide','Leave','unknown');pair('Harbour','Open','yes');
   click('wTake7');pair('Tide','Open','yes');pair('Tide','Leave','yes');
   select('Harbour','Open');click('wNo7');
   pair('Tide','Open','no');pair('Tide','Leave','unknown');pair('Route','Leave','yes');pair('Tower','Leave','yes');
   click('wBoth7');pair('Tide','Open','both');pair('Tide','Leave','yes');
   click('wClear7');pair('Tide','Open','unknown');pair('Tide','Leave','unknown');
   click('wYes7');verifyHarbour();
   select('Route','Leave');click('wNo7');pair('Route','Leave','no');pair('Harbour','Leave','no');
   click('wUndo7');verifyHarbour();
   console.log('World selection, nested observers, isolated signed edits, undo, branching and explicit parent transfer passed.');

   // A conditional rule within a belief has a different evaluation site from a conditional belief.
   click('wReadings7');checkView();
   a.equal(doc().nodes[0].id,'Readings');
   pair('Readings','Open','yes');pair('Inside','Open','unknown');
   pair('Inside','Leave','unknown');pair('Outside','Leave','yes');
   const readings=doc().text;
   select('Inside','Leave');
   a(!$('wCondition7').hidden);a(!$('wShift7').hidden);
   a.match(n('wWhy7'),/Rule Pass needs support for Open in Inside/);
   click('wShift7');
   a.match(src(),/scope Inside belief Ivo when Open\s+happens Pass Leave/);
   pair('Inside','Leave','yes');pair('Inside','Open','unknown');
   a.equal($('wGuard7').value,'Open');
   a.match(n('wWhy7'),/Inside states happens Pass Leave/);
   checkView();
   click('wShift7');pair('Inside','Leave','unknown');a.equal(doc().text,readings);
   select('Outside','Leave');click('wShift7');
   pair('Outside','Leave','unknown');a.match(src(),/scope Outside belief Ivo\s+if \w+ Open -> Leave/);
   a.equal($('wGuard7').value,'');
   click('wShift7');a.equal(doc().text,readings);checkView();
   console.log('Both directions across the belief boundary, local proof reading and exact source restoration passed.');
   select('Readings','Open');
   for(const [button,record,outer] of [['wBoth7','both','inactive'],['wClear7','unknown','inactive'],['wNo7','no','inactive'],['wYes7','yes','yes']]){
    click(button);checkView();pair('Readings','Open',record);pair('Inside','Leave','unknown');pair('Outside','Leave',outer);
    a.equal(inspect('Outside','Leave',true),'yes');
   }
   select('Inside','Open');click('wYes7');pair('Inside','Leave','yes');pair('Readings','Leave','unknown');
   select('Readings','Open');click('wNo7');pair('Outside','Leave','inactive');pair('Inside','Leave','yes');
   click('wReadings7');a.equal(doc().text,readings);checkView();

   // Reject broken nesting without affecting any other document.
   const bad=src()+'\nend';
   draftSource(bad);click('wApply7');a.equal(doc().text,readings);a.equal(src(),bad);
   a(diag('wStatus7'));click('wHarbour7');a.equal(doc().text,readings);a.equal(src(),bad);
   click('wReset7');checkView();a.equal(doc().text,readings);
   draftSource(initial);click('wApply7');verifyHarbour();
   click('wUndo7');a.equal(doc().text,readings);checkView();
   click('wRedo7');verifyHarbour();

   // Save, replace and reload the same full nested frame through both supported file formats.
   const pendingOpen=()=>{
    let deliver;
    const delayed=new Promise(resolve=>{deliver=resolve});
    $('wFile7').files=[{name:'Readings.worlds.txt',size:readings.length,text:()=>delayed}];
    const done=$('wFile7').fire('change');
    return async()=>{deliver(readings);await done};
   };
   let finish=pendingOpen();
   draftSource(bad);
   await finish();a.equal(src(),bad);a.equal(doc().text,initial);click('wReset7');
   finish=pendingOpen();click('wTheatre7');await finish();a.equal(doc().name,'Theatre');checkView();
   finish=pendingOpen();await load('Harbour.worlds.txt',initial);await finish();verifyHarbour();
   finish=pendingOpen();select('Harbour','Leave');click('wYes7');await finish();
   pair('Harbour','Leave','yes');click('wUndo7');verifyHarbour();
   console.log('Deferred file reads cannot overwrite a draft, example change, later import or sign edit.');
   click('wSave7');a.match(downloadFile,/\.txt$/);
   const txt=await blob.text();a.equal(S.parse(txt).text,initial);
   choose('wMode7','fused');click('wExport7');a.match(downloadFile,/\.svg$/);
   const svg=await blob.text();checkSnapshot('Harbour.worlds.svg',svg);a.match(svg,/<metadata\b/);
   click('wReadings7');a.equal(doc().text,readings);
   await load('Harbour.worlds.svg',svg.replace('</svg>','<g id="stale"/></svg>'));
   a.equal(doc().text,readings);checkView();
   await load('Harbour.worlds.svg',svg);a.equal(doc().text,initial);verifyHarbour();
   click('wReadings7');await load('Harbour.worlds.txt',txt);a.equal(doc().text,initial);verifyHarbour();
   choose('wMode7','icons');click('wExport7');a.match(downloadFile,/\.svg$/);
   const iconSvg=await blob.text();checkSnapshot('icons.svg',iconSvg);
   click('wReadings7');await load('icons.svg',iconSvg);a.equal(doc().text,initial);verifyHarbour();
   click('wTheatre7');a.notEqual(doc().text,initial);a.notEqual(doc().text,readings);checkView();
   pair('Theatre','Bell','yes');pair('BoothView','Bell','no');
   pair('Miss','Curtain','no');pair('Theatre','Curtain','unknown');
   pair('Rehearsal','Curtain','yes');pair('Finale','Applause','yes');
   const mixed=doc().text;
   a.match(mixed,/chance P Applause 3\/4 given Curtain/);a.match(mixed,/confidence C Mei Link 3/);
   const restoredSite=S.get(doc(),'BoothView').frame;
   a.equal(restoredSite.site,'Booth');a.equal(restoredSite.start,'2027-02-10T18:00Z');
   click('wExport7');const theatreSvg=await blob.text();
   click('wHarbour7');await load('Theatre.worlds.svg',theatreSvg);a.equal(doc().text,mixed);checkView();
   const oldSVG=get("Signs.sheet(contextDoc6.packet,'icons')");
   await load('legacy.svg',oldSVG);checkView();
   a.equal(doc().nodes.length,1);a($('wAdd7').disabled);a($('wYes7').disabled);
   a.match(doc().text,/confidence S6 Noor S2 2/);
   click('wTheatre7');a.equal(doc().text,mixed);
   activate('context6');
   $('cText6').value=previousContext+'\nBROKEN';$('cText6').fire('input');
   activate('worlds7');click('wFrom6');a.equal(doc().text,mixed);
   activate('context6');click('cReset6');
   activate('worlds7');click('wFrom6');checkView();
   a(!$('wAdd7').disabled);a(!$('wYes7').disabled);
   const legacy=get('contextDoc6');
   a.equal(doc().nodes.length,1);a.equal(doc().nodes[0].id,legacy.name);
   a.deepEqual(doc().nodes[0].frame,legacy.frame);
   a.deepEqual(doc().nodes[0].localDoc.packet.marks,legacy.packet.marks);
   a.match(doc().text,/confidence S6 Noor S2 2/);
   click('wHarbour7');verifyHarbour();choose('wMode7','fused');
   console.log('Report, time offset, inherited observer, permission, mixed 0.6 symbols and edited context migration passed.');

   // Creating a real tree and moving it must update local bindings, guards and inherited frame metadata.
   const setField=(id,value)=>{
    const el=$(id),which=el.tag==='select'?'change':'input';
    el.value=value;
    if(el['on'+which]||el.listeners[which])el.fire(which);
   };
   // Pin an explicit local coordinate set, then restore live inheritance. The
   // agent on a plan stays the observer even when the record changes observer.
   const setClock=(id,hhmm)=>{
    const v=$(id).value;
    a.match(v,/\d{2}:\d{2}/);
    setField(id,v.replace(/\d{2}:\d{2}/,hhmm));
   };
   const frameAt=id=>S.get(doc(),id).frame;
   const expected=(id,...entries)=>a.deepEqual(['observer','site','basis','start','end'].map(k=>frameAt(id)[k]),entries);
   const u=t=>'2027-01-01T'+t+'Z';
   select('Route','Leave');
   const unpinned=doc().text;
   a.equal(S.get(doc(),'Route').explicit,false);
   a.equal($('wObserver7').value,'Noor');a($('wObserver7').disabled);a($('wInherit7').disabled);
   a.equal($('wSite7').value,'Quay');a.equal($('wBasis7').value,'Log');
   setField('wSite7','Tower');setField('wBasis7','Radio');
   setClock('wStart7','08:02');setClock('wEnd7','08:28');
   click('wPin7');checkView();
   a.equal(S.get(doc(),'Route').explicit,true);
   expected('Route','Noor','Tower','Radio',u('08:02'),u('08:28'));
   expected('Harbour','Noor','Quay','Log',u('08:00'),u('09:00'));
   expected('Tower','Ivo','Tower','Radio',u('08:00'),u('08:30'));
   pair('Route','Leave','yes');a.match(diag('wFrameText7'),/Route.*[Ff]ixed/);a(!$('wInherit7').disabled);
   const pinned=doc().text;
   a.match(pinned,/scope Route plan Noor\s+frame Noor Tower Radio 2027-01-01T08:02Z 2027-01-01T08:28Z/);
   setClock('wEnd7','08:01');click('wPin7');
   a.equal(doc().text,pinned);a(diag('wStatus7'));checkView();
   click('wInherit7');a.equal(doc().text,unpinned);a.match(diag('wFrameText7'),/Route.*inherited.*Harbour/);
   a.equal(S.get(doc(),'Route').explicit,false);
   expected('Route','Noor','Quay','Log',u('08:00'),u('09:00'));
   click('wUndo7');a.equal(doc().text,pinned);
   click('wRedo7');a.equal(doc().text,unpinned);
   select('Harbour','Open');
   a(!$('wObserver7').disabled);a($('wInherit7').disabled);
   setField('wObserver7','Ivo');setField('wBasis7','Radio');setClock('wStart7','08:01');click('wPin7');
   expected('Harbour','Ivo','Quay','Radio',u('08:01'),u('09:00'));
   expected('Tide','Ivo','Quay','Radio',u('08:01'),u('09:00'));
   expected('Route','Noor','Quay','Radio',u('08:01'),u('09:00'));
   expected('Tower','Ivo','Tower','Radio',u('08:00'),u('08:30'));
   expected('Echo','Noor','Tower','Radio',u('08:00'),u('08:30'));
   verifyHarbour();click('wUndo7');a.equal(doc().text,unpinned);
   click('wTheatre7');select('Theatre','Bell');
   const stage=doc().text;
   setClock('wStart7','18:10');click('wPin7');
   a.equal(doc().text,stage);pair('Theatre','Bell','yes');checkView();
   click('wHarbour7');verifyHarbour();
   console.log('Observer, source, place and UTC window edits, invalid intervals, local timestamps and inheritance passed.');
   const newChild=(id,kind,agent)=>{
    setField('wKind7',kind);
    if(agent)setField('wAgent7',agent);
    setField('wName7',id);
    click('wAdd7');
    a.equal(focus(),id,'Focus after adding '+id);checkView();
    const q=S.get(doc(),id);a.equal(q.kind,kind);
    if(agent)a.equal(q.frame.observer,agent);
    return q;
   };
   const setGuard=value=>{setField('wGuard7',value);click('wSetGuard7');checkView()};
   const reparent=(id,to)=>{
    choose('wFocus7',id);setField('wParent7',to);click('wMove7');checkView();
    a.equal(S.get(doc(),id).parent,to);
   };
   select('Harbour','Leave');
   a.equal(newChild('Witness','report','Ivo').parent,'Harbour');
   pair('Witness','Leave','unknown');
   select('Witness','Open');click('wTake7');pair('Witness','Open','yes');
   a.equal(newChild('Mind','belief','Noor').parent,'Witness');
   select('Mind','Leave');click('wYes7');
   setGuard('Open');pair('Mind','Leave','yes');pair('Mind','Open','unknown');
   setGuard('!Open');pair('Mind','Leave','inactive');a.equal(inspect('Mind','Leave',true),'yes');
   setGuard('');pair('Mind','Leave','yes');
   setGuard('Open');pair('Mind','Leave','yes');
   a.equal(newChild('Sketch','plan','Ivo').parent,'Mind');
   select('Sketch','Leave');click('wNo7');pair('Sketch','Leave','no');
   a.equal(newChild('Trial','possible').parent,'Sketch');
   select('Trial','Open');click('wYes7');pair('Trial','Open','yes');
   const beforeMove=doc().text;
   reparent('Witness','Tower');
   for(const id of ['Witness','Mind','Sketch','Trial']){
    const q=S.get(doc(),id);a.equal(q.frame.site,'Tower');a.equal(q.frame.basis,'Radio');
   }
   pair('Witness','Open','unknown');pair('Mind','Leave','inactive');
   pair('Sketch','Leave','inactive');pair('Trial','Open','inactive');
   pair('Harbour','Leave','no');pair('Tower','Leave','yes');
   click('wUndo7');a.equal(doc().text,beforeMove);pair('Trial','Open','yes');
   click('wRedo7');pair('Trial','Open','inactive');
   reparent('Witness','Harbour');pair('Trial','Open','yes');pair('Sketch','Leave','no');
   select('Mind','Leave');
   const beforeBad=doc().text;
   for(const badName of ['Tower','bad name','<img>']){
    setField('wName7',badName);click('wAdd7');a.equal(doc().text,beforeBad);checkView();
   }
   a.doesNotMatch(n('wDiagram7'),/<img>/);
   select('Witness','Open');
   setField('wParent7','Trial');click('wMove7');a.equal(doc().text,beforeBad);checkView();
   console.log('Tree creation, guard toggles, ancestor suspension, reparenting, frame changes, invalid names and cycle prevention passed.');
   click('wHarbour7');verifyHarbour();
   activate('work');validate();activate('worlds7');openTab();verifyHarbour();
   console.log('Inside and outside conditions, guard suppression, draft isolation, checked diagrams, file import and recovery passed.');
 }
 // Pari 0.8 • Exercise the production script under a simulated document.
 {
   activate('ensemble8');
   const E=get('Ensemble'), S=get('Scopes'), F=get('Fan'), ens=()=>get('ensDoc8'), ws=()=>get('worldDoc7');
   const src=()=>$('aSource8').value;
   const edit=text=>{$('aSource8').value=text;$('aSource8').fire('input')};
   const keepBoard=state(), keepContext=get('contextDoc6.text'), keepWorlds=ws().text;
   function onEnsemble(){
     a.equal(which(),'ensemble8');a($('menus').hidden);a($('message').hidden);a($('warning6').hidden);
   }
   function unchanged(){
     a.equal(state(),keepBoard);
     a.equal(get('contextDoc6.text'),keepContext);
     a.equal(ws().text,keepWorlds);
   }
   const bits=d=>Array.from(d.rows,r=>r.bits);
   const summary=d=>JSON.stringify([d.rows.map(v=>[v.bits,v.posterior,v.best]),d.best,d.beliefs,d.queries]);
   function checkView(){
     onEnsemble();
     const parsed=E.parse(src());
     a.equal(summary(ens()),summary(parsed));
     a.equal(state(),keepBoard);a.equal(get('contextDoc6.text'),keepContext);
     a.doesNotMatch(n('aDiagram8'),/(?:NaN|undefined|Infinity)/);
   }
   const check=(best,belief,posterior)=>{
     const d=ens();
     a.deepEqual(Array.from(d.best).sort(),best);
     a.deepEqual(Array.from(d.rows).filter(x=>x.best).map(x=>x.bits).sort(),best);
     a.equal(d.beliefs.Leave,belief);
     a.equal(d.queries[0].posterior,posterior);
     checkView();
   };
   const initial=src();
   const checkInitial=()=>{
     a.deepEqual(bits(ens()),['00','10','11']);
     check(['11'],'yes','1/2');
   };
   checkInitial();unchanged();
   a.match(n('aDiagram8'),/<svg\b/);
   for(const m of ['icons','words','fused']){
     choose('aMode8',m);checkInitial();a.equal(src(),initial);
     if(m!=='words')a.match(n('aDiagram8'),/<svg\b/);
   }
   click('aCheck8');a(diag('aStatus8'));checkInitial();
   const graphicRows=()=>tags(n('aDiagram8')).filter(e=>e.dataset.bits!==undefined).map(e=>e.dataset.bits);
   const selectRow=bits=>$('aDiagram8').fire('click',{target:pick('aDiagram8','bits',bits)});
   a.deepEqual(graphicRows(),['00','01','10','11']);
   const question=index=>{
    const options=tags(n('aQuery8')).filter(t=>t.tag==='option');a(options[index]);
    choose('aQuery8',options[index].value);checkView();
   };
   question(1);a.match(n('aDiagram8'),/ThroughGate/);a.match(n('aDiagram8'),/5\/8/);
   question(2);a.match(n('aDiagram8'),/Waiting/);a.match(n('aDiagram8'),/3\/10/);question(0);
   selectRow('01');a.equal($('aWorld8').value,'01');a($('aPreview8').disabled);checkInitial();
   selectRow('10');a.equal($('aWorld8').value,'10');checkInitial();
   selectRow('11');a.equal($('aWorld8').value,'11');checkInitial();
   // The sensor changes probabilities independently from the priorities used for revision.
   click('aPing8');check(['11'],'yes','3/4');
   click('aPing8');checkInitial();
   click('aManifest8');check(['00','10'],'no','1/2');
   a.equal($('aManifest8').getAttribute('aria-pressed'),'true');
   a.match(n('aRanks8'),/Overruled/);a.match(n('aRanks8'),/Kept/);
   a.match(diag('aStatus8'),/Leave/);
   const contrary=src();
   click('aPing8');check(['00','10'],'no','3/4');
   const combined=src();
   click('aGate8');check(['10'],'no','5/6');
   a.match(n('aResults8'),/5\/6/);a.equal(ens().queries[0].belief,'no');a.equal(ens().queries[0].possible,true);a.equal(ens().queries[0].necessary,false);
   a.deepEqual(bits(ens()),['10','11']);a.match(n('aLedger8'),/Manifest/);a.match(n('aLedger8'),/Ping/);a.match(n('aLedger8'),/Gate/);
   const complete=src();
   unchanged();
   click('aUndo8');a.equal(src(),combined);check(['00','10'],'no','3/4');
   click('aUndo8');a.equal(src(),contrary);check(['00','10'],'no','1/2');
   click('aRedo8');a.equal(src(),combined);check(['00','10'],'no','3/4');
   click('aRedo8');a.equal(src(),complete);check(['10'],'no','5/6');
   click('aUndo8');click('aManifest8');check(['11'],'yes','3/4');a($('aRedo8').disabled);
   click('aHarbour8');a.equal(src(),initial);checkInitial();
   console.log('Ensemble display modes, enumeration, independent evidence channels, changing rankings, undo, redo and branching passed.');

   // Incomplete or invalid language must leave the accepted model and neighbouring tabs intact.
   const bad=initial+'\ninvalid <img>';
   const initialSummary=summary(ens());
   edit(bad);click('aApply8');a.equal(src(),bad);a.equal(summary(ens()),initialSummary);a(diag('aStatus8'));
   a.doesNotMatch(n('aDiagram8'),/<img>/);
   for(const blocked of ['aBuild8','aFrom7','aHarbour8','aManifest8','aPing8','aGate8','aUndo8','aRedo8','aPreview8','aRevise8']){
     click(blocked);a.equal(src(),bad);a.equal(summary(ens()),initialSummary);onEnsemble();unchanged();
   }
   click('aReset8');a.equal(src(),initial);checkInitial();
   edit(complete);click('aApply8');a.equal(src(),complete);check(['10'],'no','5/6');
   click('aUndo8');a.equal(src(),initial);checkInitial();
   click('aRedo8');a.equal(src(),complete);check(['10'],'no','5/6');
   unchanged();
   console.log('Draft rejection, source application, neighbouring document isolation and recovery passed.');

   // Reload text and structured graphic through the same input used by the reader.
   const load=(name,text)=>{
     $('aFile8').files=[{name,size:Buffer.byteLength(text),text:async()=>text}];
     return $('aFile8').fire('change');
   };
   const savedBlob=async(button,pattern)=>{
     downloadFile='';blob=null;click(button);
     a.match(downloadFile,pattern);a(blob);return blob.text();
   };
   function checkCsv(text){
     const parseLine=l=>{a(l.startsWith('"')&&l.endsWith('"'));return l.slice(1,-1).split('","')};
     const [header,...rows]=text.trim().split(/\r?\n/).map(parseLine),d=ens();
     a.equal(rows.length,d.all.length);
     for(const [i,r] of rows.entries()){
       const w=d.all[i];
       a.equal(r.length,header.length);
       const cell=k=>{a(header.includes(k));return r[header.indexOf(k)]};
       a.equal(cell('case_id'),'W'+w.bits);
       a.equal(cell('prior'),w.prior??'');a.equal(cell('updated'),w.posterior??'');
       a.equal(cell('rank'),w.best?'best':w.rejected.length||w.blocked.length?'excluded':'lower');
       for(const [j,v] of d.vars.entries())a.equal(cell('event_'+v),w.bits[j]);
       for(const q of d.queries)a.equal(cell('query_'+q.id),q.when&&!E.holds(q.when,w.bits)?'outside':E.holds(q.tree,w.bits)?'1':'0');
     }
   }
   const csv8=await savedBlob('aCsv8',/\.csv$/);checkCsv(csv8);
   a.equal(csv8.trim().split(/\r?\n/).length,5);a.match(csv8,/Gate/);a.match(csv8,/Passage/);a.match(csv8,/5\/6/);
   const txt=await savedBlob('aSave8',/\.txt$/);
   a.equal(summary(E.parse(txt)),summary(ens()));
   click('aHarbour8');checkInitial();
   await load('model.txt',txt);a.equal(src(),complete);check(['10'],'no','5/6');
   for(const mode of ['fused','icons']){
     choose('aMode8',mode);
     const svg=await savedBlob('aExport8',/\.svg$/);
     checkSnapshot('ensemble.svg',svg);a.match(svg,/<metadata\b/);
     click('aHarbour8');checkInitial();
     await load('changed.svg',svg.replace('</svg>','<g id="changed"/></svg>'));
     checkInitial();
     await load('original.svg',svg);a.equal(src(),complete);check(['10'],'no','5/6');
   }
   choose('aMode8','fused');unchanged();
   const delayedLoad=()=>{
     let deliver;
     const delayed=new Promise(resolve=>{deliver=resolve});
     $('aFile8').files=[{name:'model.txt',size:complete.length,text:()=>delayed}];
     const done=$('aFile8').fire('change');
     return async()=>{deliver(complete);await done};
   };
   click('aHarbour8');checkInitial();
   let finish=delayedLoad();edit(bad);await finish();a.equal(src(),bad);a.equal(summary(ens()),initialSummary);click('aReset8');
   finish=delayedLoad();click('aManifest8');await finish();a.equal(src(),contrary);check(['00','10'],'no','1/2');
   finish=delayedLoad();await load('first.txt',initial);await finish();checkInitial();
   unchanged();
   console.log('Ensemble text, checked graphic export/import, tampered graphics and stale asynchronous reads passed.');
   activate('work');validate();activate('worlds7');activate('ensemble8');unchanged();checkInitial();

   // A user-authored evidence item can be inserted, changed and withdrawn by ID.
   const setField=(id,v)=>{
     const el=$(id),key=el.tag==='select'?'change':'input';el.value=v;
     if(el['on'+key]||el.listeners[key])el.fire(key);
   };
   const put=line=>{setField('aLine8',line);click('aPut8')};
   const drop=id=>{setField('aDropId8',id);click('aDrop8')};
   const ledgerRow=id=>$('aLedger8').fire('click',{target:pick('aLedger8','entry',id)});
   put('report Manifest 5 Leave');checkInitial();a($('aManifest8').disabled);
   click('aManifest8');a.match(src(),/report Manifest 5 Leave/);drop('Manifest');a(!$('aManifest8').disabled);
   put('observe Rescue !Open');check(['00'],'no','0');a.match(src(),/observe Rescue !Open/);
   a.match(n('aDropId8'),/Rescue/);
   const rescue=src();ledgerRow('Rescue');
   a.equal($('aDropId8').value,'Rescue');a.equal($('aLine8').value,'observe Rescue !Open');
   put('observe Rescue Missing');a.equal(src(),rescue);a(diag('aStatus8'));check(['00'],'no','0');
   put('observe Rescue Open');check(['11'],'yes','5/8');
   a.equal(ens().ops.filter(x=>x.id==='Rescue').length,1);
   put('observe Rescue !Open');check(['00'],'no','0');
   put('observe Trusted Open');check([],'empty',null);
   a(!$('aWarnings8').hidden);a($('aRevise8').disabled);
   a.match(diag('aWarnings8'),/observations|conflict/i);a.match(n('aExplanation8'),/undefined/i);
   checkCsv(await savedBlob('aCsv8',/\.csv$/));
   a.equal(ens().rows.length,0);a.equal(ens().queries[0].possible,null);a.equal(ens().queries[0].necessary,null);
   click('aRevise8');click('aPreview8');onEnsemble();unchanged();check([],'empty',null);
   drop('Trusted');check(['00'],'no','0');drop('Rescue');checkInitial();
   put('sense Void Leave 0 0');check(['11'],'yes',null);
   a.deepEqual(bits(ens()),['00','10','11']);a.equal(ens().queries[0].possible,true);a(ens().warnings.length>0);
   a(!$('aWarnings8').hidden);a.match(diag('aWarnings8'),/zero/i);a(!$('aRevise8').disabled);
   drop('Void');checkInitial();a($('aWarnings8').hidden);
   put('observe Departure Open');checkInitial();a.equal(src(),initial);a(diag('aStatus8'));
   put('sense Sonar Leave 3/4 1/4');check(['11'],'yes','3/4');
   put('report Watch 2 !Leave');checkView();a.match(src(),/report Watch 2 !Leave/);
   a.equal(ens().queries[0].posterior,'3/4');
   drop('Sonar');checkView();a.equal(ens().queries[0].posterior,'1/2');a.match(src(),/report Watch/);
   drop('Watch');checkInitial();a.equal(src(),initial);
   for(const invalid of ['observe Bad Missing','report Bad <script>','sense Bad Leave 2 1/2']){
     put(invalid);a.equal(src(),initial);checkInitial();a(diag('aStatus8'));
   }
   setField('aLine8','');unchanged();
   const samples=new Set([initial]);
   for(const sample of ['aRain8','aRelay8']){
     click(sample);checkView();a(!samples.has(src()));samples.add(src());
     click('aCheck8');a(diag('aStatus8'));unchanged();
     if(sample==='aRain8'){
       a.deepEqual(bits(ens()),['011','101','111']);
       a.equal(ens().queries[0].posterior,'1/2');
       a.equal(ens().beliefs.Wet,'yes');a.equal(ens().beliefs.Rain,'no');
     }else{
       a.deepEqual(bits(ens()),['101','110']);
       a.deepEqual(Array.from(ens().best),['101','110']);
       a.equal(ens().beliefs.East,'unknown');a.equal(ens().beliefs.West,'unknown');
       a.equal(ens().queries[0].posterior,'4/5');a(ens().queries[2].necessary);
     }
     const art=await savedBlob('aExport8',/\.svg$/);
     checkSnapshot(sample+'.svg',art);
     const before=src();click('aHarbour8');checkInitial();
     await load('sample.svg',art);checkView();a.equal(src(),before);
   }
   click('aHarbour8');checkInitial();unchanged();
   console.log('Direct observations, sensors, reports, withdrawal by ID, rejected input and sample changes passed.');

   // A fresh analysis can target a nested belief while retaining the source record.
   setField('aTarget8','Echo');setField('aAxes8','Leave');click('aBuild8');
   check(['0'],'no','1/2');a.equal(ens().target,'Echo');a.deepEqual(bits(ens()),['0','1']);
   a.equal(ens().base.text,keepWorlds);unchanged();
   const echoText=src();
   setField('aAxes8','Leave Undeclared');click('aBuild8');a.equal(src(),echoText);check(['0'],'no','1/2');
   click('aUndo8');checkInitial();a.equal(src(),initial);
   console.log('Target and varied-event controls regenerate an independent ensemble and preserve its source tree.');

   // At the finite limit, select the last assignment and verify chart metadata.
   const ten=initial.replace('allow occurs',Array.from({length:8},(_,i)=>'object Event'+i+' Event').join('\n')+'\nallow occurs')
     .replace(/vary Open Leave[\s\S]+?require/,'vary Open Leave Event0 Event1 Event2 Event3 Event4 Event5 Event6 Event7\nuniform\nrequire');
   edit(ten);click('aApply8');checkView();
   a.equal(ens().all.length,1024);a.equal(ens().rows.length,768);a.equal(ens().best.length,256);a.equal(ens().queries[0].posterior,'1/3');
   a.equal(graphicRows().length,16);
   a(!$('aPaging8').hidden);a($('aPrev8').disabled);
   a.equal(graphicRows()[0],'0000000000');click('aNext8');a.equal(graphicRows()[0],'0000010000');
   click('aPrev8');a.equal(graphicRows()[0],'0000000000');
   choose('aWorld8','1111111111');a.equal(graphicRows().at(-1),'1111111111');a($('aNext8').disabled);
   const fullCsv=await savedBlob('aCsv8',/\.csv$/);a.equal(fullCsv.trim().split(/\r?\n/).length,1025);
   const bigSvg=await savedBlob('aExport8',/\.svg$/);
   checkCsv(fullCsv);a.equal(F.read(bigSvg).text,ens().text);a.match(bigSvg,/Page 64 of 64/);
   click('aHarbour8');checkInitial();await load('large.svg',bigSvg);checkView();a.equal(ens().all.length,1024);
   a.equal(graphicRows().at(-1),'1111111111');a.match(diag('aPage8'),/64 of 64/);
   click('aHarbour8');checkInitial();unchanged();
   console.log('The 1024-assignment document survives export and import with all retained cases.');
   // The import reads the current tree only when the reader asks for it.
   activate('worlds7');
   $('wSource7').value=keepWorlds+'\nend';$('wSource7').fire('input');
   activate('ensemble8');
   for(const id of ['aFrom7','aPreview8','aRevise8']){
     click(id);a.equal(src(),initial);checkInitial();a.equal($('wSource7').value,keepWorlds+'\nend');unchanged();
     a.match(diag('aStatus8'),/draft/i);
   }
   activate('worlds7');click('wReset7');
   choose('wFocus7','Tower');choose('wEvent7','Open');click('wNo7');
   const changed=ws().text;a.notEqual(changed,keepWorlds);
   activate('ensemble8');a.equal(src(),initial);checkInitial();
   click('aFrom7');a.equal(src(),E.from(ws()).text);checkView();
   a.equal(ens().base.text,changed);a.equal(ens().target,'Tower');a.deepEqual(bits(ens()),['00','01','10','11']);
   a.equal(ens().beliefs.Open,'no');a.equal(ens().beliefs.Leave,'yes');
   activate('worlds7');click('wUndo7');unchanged();
   activate('ensemble8');a.equal(ens().base.text,changed);checkView();
   click('aHarbour8');checkInitial();unchanged();
   console.log('Explicit Worlds import preserves neighbouring drafts and snapshots the accepted tree.');

   // A candidate is a separate child frame. Only explicit revision changes the copied belief.
   const statusAt=(id,event,want)=>a.equal(S.status(ws(),id,event),want,id+' / '+event);
   const checkRecord=()=>{
     a.equal(which(),'worlds7');
     statusAt('Harbour','Open','yes');statusAt('Harbour','Leave','no');
     a.equal(state(),keepBoard);a.equal(get('contextDoc6.text'),keepContext);
   };
   choose('aWorld8','00');unchanged();checkInitial();
   click('aPreview8');checkRecord();
   statusAt('Tower','Open','unknown');statusAt('Tower','Leave','yes');
   const candidates=Array.from(ws().nodes).filter(q=>q.kind==='possible'&&q.parent==='Tower');
   a.equal(candidates.length,1);a.equal(candidates[0].id,'Case00');
   statusAt(candidates[0].id,'Open','no');statusAt(candidates[0].id,'Leave','no');
   activate('ensemble8');a.equal(src(),initial);checkInitial();
   const previousPreview=ws().text;
   click('aManifest8');click('aPing8');click('aGate8');check(['10'],'no','5/6');
   a.equal(ws().text,previousPreview);
   click('aRevise8');checkRecord();
   statusAt('Tower','Open','yes');statusAt('Tower','Leave','no');
   a.equal($('wFocus7').value,'Tower');
   click('wUndo7');a.equal(ws().text,previousPreview);click('wUndo7');unchanged();
   click('wRedo7');a.equal(ws().text,previousPreview);click('wRedo7');statusAt('Tower','Leave','no');
   activate('ensemble8');a.equal(src(),complete);check(['10'],'no','5/6');
   console.log('Explicit candidate and revised-belief copies, active world isolation and record preservation passed.');
 }
 // Pari 0.9 • Drive the validator and lab through the production controls.
 {
   const snapshot=()=>[state(),get('contextDoc6.text'),get('worldDoc7.text'),get('ensDoc8.text')];
   const before=snapshot();
   const V=get('Verify'), doc=()=>get('auditDoc9'), src=()=>$('vSource9').value;
   const edit=s=>{$('vSource9').value=s;$('vSource9').fire('input')};
   const set=(k,v)=>{const el=$(k);el.value=v;if(el.oninput||el.listeners.input)el.fire('input')};
   const add=line=>{set('vStatement9',line);click('vAdd9')};
   const append=line=>{set('vInstruction9',line);click('vAppend9')};
   function isolated(){
     a.equal(which(),'validate9');a($('menus').hidden);a($('message').hidden);a($('warning6').hidden);
     a.deepEqual(snapshot(),before);
   }
   const result=(d=doc())=>JSON.stringify(V.report(d));
   function stable(){
     isolated();
     const d=V.parse(src());
     a.equal(d.text,doc().text);
     a.equal(result(d),result());
     a(n('vVerdict9').toLowerCase().includes('claims · '+d.status));
     for(const r of d.runs){
       a(n('vQueries9').includes(r.agent));a(n('vChecks9').includes(r.agent));
       for(const q of r.queries)a(n('vQueries9').includes(q.p??'undefined'));
       for(const c of r.checks)a(n('vChecks9').includes(c.id));
     }
     a.doesNotMatch(n('vDiagram9'),/(?:NaN|Infinity|<img\b)/);
   }
   const checks=()=>Array.from(doc().runs).flatMap(r=>Array.from(r.checks));
   const runFor=name=>{const r=doc().runs.find(r=>r.agent===name);a(r,'No run for '+name);return r};
   const chance=(reader,query='Departure')=>{
     const q=runFor(reader).queries.find(c=>c.id===query);
     a(q,'No query '+query+' for '+reader);return q.p;
   };
   function harbour(noor='3/4',ivo='1/2'){
     stable();a.equal(doc().mode,'lab');
     a.equal(chance('Noor'),noor);a.equal(chance('Ivo'),ivo);
   }
   const delivery=()=>doc().exchange.deliveries.find(x=>x.id==='Dock'&&x.to==='Ivo');
   const sail=agent=>runFor(agent).decisions.find(d=>d.id==='Sail').answer;
   function mechanism(pinned,means){
     for(const [i,agent] of ['Noor','Ivo'].entries()){
       const r=runFor(agent),g=r.graph.find(n=>n.name==='Open');
       a.equal(g.pin,pinned?'1':null);
       a.deepEqual(Array.from(g.parents),['High','Ready']);
       a.deepEqual(Array.from(g.inputs),pinned?[]:['High','Ready']);
       a.equal(r.mean.Tide,means[i]);a.equal(chance(agent,'Gate'),'1');
     }
   }
   function gate(reversed=false){
     stable();a.equal(doc().mode,'ensemble');
     a.equal(doc().ok,!reversed);
     a(src().includes('require Passage '+(reversed?'Open -> Leave':'Leave -> Open')));
     const r=checks().find(c=>c.id==='Safety');a(r);a.equal(r.status,reversed?'fail':'pass');
     if(reversed)a.equal(r.witness.id,'01');
   }
   function edge(){
     stable();a.equal(doc().mode,'lab');a.equal(doc().ok,false);
     a.equal(chance('Noor','First'),'2/5');a.equal(chance('Noor','Second'),'2/5');
     const c=checks().find(c=>c.id==='BoundaryCheck');
     a.equal(c.status,'fail');a.equal(c.witness.mass,'0');a.equal(c.witness.ranges.Height,'{6}');
     a.equal(c.witness.values.Inclusive,true);a.equal(c.witness.values.Strict,false);
   }
   async function save(k,ext){
     blob=null;downloadFile='';click(k);a(blob,'Missing download for '+k);a.match(downloadFile,ext);
     const raw=await blob.text();a(raw.length>0);return raw;
   }
   const load=(name,body)=>{
     $('vFile9').files=[{name,size:Buffer.byteLength(body),text:async()=>body}];
     return $('vFile9').fire('change');
   };
   function delayed(){
     let send;
     const pending=new Promise(resolve=>{send=resolve});
     $('vFile9').files=[{name:'late.txt',size:1024,text:async()=>pending}];
     const done=$('vFile9').fire('change');
     return async raw=>{send(raw);await done};
   }
   activate('validate9');harbour();
   const start=doc().text,initial=result();
   a.equal(doc().ok,true);a(checks().length>0);a(checks().every(c=>c.status==='pass'));
   a.equal(delivery().status,'held');a.equal(sail('Noor'),true);a.equal(sail('Ivo'),false);
   a.match(n('vDiagram9'),/<svg\b/);
   for(const mode of ['icons','words','fused']){
     choose('vMode9',mode);harbour();a.equal(doc().text,start);
     if(mode!=='words')a.match(n('vDiagram9'),/<svg\b/);
     for(const agent of ['Ivo','Noor']){
       choose('vAgent9',agent);a.equal($('vAgent9').value,agent);a.equal(result(),initial);harbour();
     }
   }
   click('vCheck9');a(diag('vStatus9'));harbour();a.equal(result(),initial);
   activate('ensemble8');activate('worlds7');activate('work');validate();
   activate('validate9');isolated();a.equal(result(),initial);
   console.log('Validation tab, selector, separate agent readings and isolation from four source editors passed.');

   // Observing the common effect changes the source population while forcing it preserves upstream mass.
   click('vSee9');harbour('15/17','5/7');const seen=doc().text;
   mechanism(false,['91/17','41/7']);
   click('vDo9');harbour();const forced=doc().text;
   mechanism(true,['5','5']);
   a.notEqual(seen,forced);a.notEqual(start,forced);
   click('vUndo9');harbour('15/17','5/7');a.equal(doc().text,seen);
   click('vRedo9');harbour();a.equal(doc().text,forced);
   click('vBase9');harbour();a.equal(doc().text,start);
   click('vSee9');harbour('15/17','5/7');click('vBase9');harbour();
   choose('vAgent9','Ivo');
   a.match(n('vDeliveries9'),/held/);
   click('vTrust9');harbour('3/4','5/7');const trusted=doc().text;
   a.match(n('vDeliveries9'),/accepted/);a.match(n('vLedger9'),/5[/]7/);
   a.equal(delivery().status,'accepted');a.equal(sail('Ivo'),true);
   click('vWithdraw9');harbour('1/2','1/2');const withdrawn=doc().text;
   a.match(n('vDeliveries9'),/withdrawn/);
   a.equal(delivery().status,'withdrawn');a.equal(sail('Noor'),false);a.equal(sail('Ivo'),false);
   click('vUndo9');harbour('3/4','5/7');a.equal(doc().text,trusted);
   click('vRedo9');harbour('1/2','1/2');a.equal(doc().text,withdrawn);
   click('vUndo9');harbour('3/4','5/7');
   click('vSend9');harbour();a($('vRedo9').disabled);a.equal(delivery(),undefined);
   click('vSend9');harbour('3/4','5/7');
   click('vTrust9');harbour();
   click('vHarbour9');harbour();a.equal(doc().text,start);
   console.log('Observation versus intervention, communication, policy changes, evidence withdrawal and branching history passed.');

   append('sample Pier Ivo Rate 2 1');harbour('3/4','4/7');
   a.match(n('vLedger9'),/Pier/);const extra=doc().text;
   append('sample Pier Ivo Rate 2 1');a.equal(doc().text,extra);a(diag('vLineMsg9'));
   click('vUndo9');harbour();a.equal(doc().text,start);
   append('for Ivo observe Seen Open');harbour('3/4','5/7');
   a.match(n('vMechanisms9'),/observe Seen Open/);
   click('vNetwork9');stable();a.equal(chance('Ivo'),'11/19');a.equal(chance('Bea'),'12/19');
   a.match(n('vDeliveries9'),/duplicate/);a.match(n('vDeliveries9'),/Noor → Bea → Ivo/);
   click('vSchedule9');stable();a.equal(chance('Noor','Trip'),'3/10');a.equal(chance('Ivo','Trip'),'1/5');
   click('vLocal9');stable();a.equal(doc().ok,true);
   a.equal(chance('Ada','Entry'),'3/8');a.equal(chance('Bo','Entry'),'7/8');
   a.equal(runFor('Ada').decisions[0].answer,false);a.equal(runFor('Bo').decisions[0].answer,true);
   a.match(n('vMechanisms9'),/Working &amp; Staff/);a(n('vMechanisms9').includes('Working | Staff'));
   choose('vAgent9','Bo');choose('vMode9','icons');
   const plans=await save('vExport9',/\.svg$/);
   append('for Ada observe Seen Staff');stable();a.equal(doc().ok,false);
   a.equal(chance('Ada','Entry'),'3/4');a.equal(chance('Bo','Entry'),'7/8');
   a.equal(runFor('Ada').decisions[0].answer,true);
   click('vHarbour9');harbour();choose('vMode9','words');await load('local.svg',plans);stable();
   a.equal(doc().ok,true);a.equal($('vAgent9').value,'Bo');a.equal($('vMode9').value,'icons');
   choose('vMode9','fused');
   console.log('New samples, per-agent observations and decisions, multi-route learning, schedules and local diagram import passed.');

   // A correctly encoded model may still violate its semantic contract.
   click('vGate9');gate();const normalGate=doc().text;
   click('vReverse9');gate(true);const reversedGate=doc().text;
   click('vCheck9');gate(true);a(diag('vStatus9'));a.equal(doc().text,reversedGate);
   click('vUndo9');gate();a.equal(doc().text,normalGate);
   click('vRedo9');gate(true);
   click('vReverse9');gate();
   add('invariant EveryOpen Open');stable();a.equal(doc().ok,false);
   a(checks().some(x=>x.id==='EveryOpen'&&x.status==='fail'&&x.witness));
   const custom=doc().text;
   for(const line of ['invariant EveryOpen Leave','invariant Unknown MissingEvent','<img>']){
     add(line);a.equal(doc().text,custom);stable();a(diag('vStatus9'));
   }
   click('vUndo9');gate();a.equal(doc().text,normalGate);
   click('vEdge9');edge();const atBoundary=doc().text;
   click('vCheck9');edge();
   console.log('Executable requirements, semantic reversal despite successful re-encoding and a zero-mass counterexample passed.');

   // Empty evidence and omitted coverage should never produce a green verdict.
   const empty=atBoundary.replace('validate EdgeRules','observe Impossible Inclusive & !Inclusive\nvalidate EdgeRules retained');
   edit(empty);click('vApply9');stable();
   a.equal(doc().status,'unknown');a.equal(doc().ok,false);a.equal(runFor('Noor').rows.length,0);
   a.equal(chance('Noor','First'),null);a(checks().every(c=>c.status==='unknown'));
   click('vCheck9');stable();a.equal(doc().status,'unknown');
   const single=start.split('validate HarbourRules')[0]+'validate Limited\nfor Ivo mean Level Tide eq 5';
   edit(single);click('vApply9');harbour();
   a.equal(doc().status,'untested');a.equal(runFor('Noor').status,'untested');a.equal(runFor('Ivo').status,'pass');
   a.equal(doc().ok,false);add('for Noor mean Other Tide eq 5');harbour();a.equal(doc().status,'pass');
   click('vUndo9');harbour();a.equal(doc().status,'untested');
   console.log('Unknown results under impossible evidence and missing checks for one agent passed.');

   // Invalid drafts cannot replace the accepted document or be silently discarded.
   click('vHarbour9');harbour();const malformed=start+'\ninvalid <img>';
   for(const s of ['',malformed]){
     edit(s);click('vApply9');a.equal(src(),s);a.equal(result(),initial);a(diag('vStatus9'));
     for(const id of ['vBase9','vEdge9','vGate9','vTrust9','vSee9','vFrom8','vUndo9','vRedo9']) {
       click(id);a.equal(src(),s);a.equal(result(),initial);isolated();
     }
     click('vReset9');harbour();a.equal(result(),initial);
   }
   edit(reversedGate);click('vApply9');gate(true);
   click('vUndo9');harbour();click('vRedo9');gate(true);
   click('vHarbour9');harbour();
   console.log('Invalid source, draft preservation, direct text application and rollback passed.');
   for(const [source,good] of [[start,true],[reversedGate,false],[atBoundary,false]]){
      edit(source);click('vApply9');stable();
      const current=result();a.equal(doc().ok,good);
      const text=await save('vSave9',/\.txt$/);
      a.equal(V.parse(text).text,source);
      const report=JSON.parse(await save('vReport9',/\.json$/));
      a.equal(report.ok,good);a.equal(report.text,source);
      a.equal(report.runs.length,doc().runs.length);
      a.equal(V.replay(report),true);
      const rawReport=JSON.stringify(report);
      report.ok=!report.ok;a.equal(V.replay(report),false);
      click('vGate9');gate();await load('stale.json',JSON.stringify(report));gate();
      await load('report.json',rawReport);stable();a.equal(result(),current);
      click('vGate9');gate();await load('audit.txt',text);stable();a.equal(result(),current);
      for(const mode of ['fused','icons']){
        choose('vMode9',mode);
        const art=await save('vExport9',/\.svg$/);
        checkSnapshot('audit.svg',art);a.match(art,/<metadata\b/);
        click('vGate9');gate();
        await load('broken.svg',art.replace('</svg>','<g id="changed"/></svg>'));gate();
        await load('audit.svg',art);stable();a.equal(result(),current);
      }
   }
   choose('vMode9','fused');click('vHarbour9');harbour();
   let requested=false;
   $('vFile9').files=[{name:'large.txt',size:12000001,text:async()=>{requested=true;return reversedGate}}];
   await $('vFile9').fire('change');a.equal(requested,false);harbour();a.match(diag('vStatus9'),/12 MB/);
   let done=delayed();edit(malformed);await done(reversedGate);
   a.equal(src(),malformed);a.equal(result(),initial);click('vReset9');harbour();
   done=delayed();click('vEdge9');await done(reversedGate);edge();
   done=delayed();await load('current.txt',normalGate);await done(reversedGate);gate();
   console.log('Validation text, normalized diagram, report replay, stale report or graphics and deferred file reads passed.');

   // The existing Ensemble has all three Harbour inputs enabled by the earlier exercise.
   activate('ensemble8');
   const modelText=$('aSource8').value;
   a.match(modelText,/report Manifest 2 !Leave/);a.match(modelText,/sense Ping Leave 3\/4 1\/4/);
   a.match(modelText,/observe Gate Open/);
   $('aSource8').value=modelText+'\nextra';$('aSource8').fire('input');
   activate('validate9');click('vFrom8');gate();a.equal($('aSource8').value,modelText+'\nextra');
   activate('ensemble8');click('aReset8');activate('validate9');
   click('vFrom8');stable();a.equal(doc().mode,'ensemble');a.equal(chance('Ivo'),'5/6');
   const imported=doc().text;
   a.match(imported,/observe Gate Open/);a.notEqual(imported,normalGate);
   click('vUndo9');gate();click('vRedo9');stable();a.equal(doc().text,imported);
   activate('ensemble8');click('aGate8');activate('validate9');
   a.equal(doc().text,imported);a.equal(chance('Ivo'),'5/6');
   activate('ensemble8');click('aUndo8');activate('validate9');stable();
   click('vHarbour9');harbour();a.equal(doc().text,start);
   console.log('Existing Ensemble snapshot, preservation of rejected drafts, and cross-tab history passed.');
 }
 // Pari 0.10. Simulated controls using the assembled workbench script.
 {
   const V=get('Verify'),S=get('Syntax10'),G=get('Geometry10'),R=get('Reflect10'),M=get('Mirror10');
   const el=k=>$('s'+k+'10'),tap=k=>click(k==='From9'?'sFrom9':'s'+k+'10'),value=k=>el(k).value;
   const msg=()=>diag('sStatus10'),doc=()=>get('studioDoc10'),stateText=()=>doc().text;
   const modelTree=()=>S.parse(stateText()),edit=(k,s)=>{el(k).value=s;el(k).fire('input')};
   const txt=s=>edit('Source',s),svg=s=>edit('Graphic',s),json=x=>JSON.stringify(x);
   const snapshot=()=>[state(),...['contextDoc6','worldDoc7','ensDoc8','auditDoc9'].map(k=>get(k+'.text'))];
   const before=snapshot();
   const reversed=V.edit(V.parse(V.gate),{kind:'reverse'}).text;
   const contract=tree=>tree.slice(tree.findIndex(c=>c[0]==='validate'));
   const checks=()=>doc().runs.flatMap(r=>r.checks);
   function isolated(){
     a.equal(which(),'studio10');a($('menus').hidden);a($('message').hidden);a($('warning6').hidden);
     a.deepEqual(snapshot(),before)
   }
   function stable(expected){
     isolated();
     const t=modelTree();
     if(expected)a.equal(json(t),json(S.parse(expected)));
     a.equal(json(S.parse(value('Source'))),json(t));
     const xml=value('Graphic'),vocab=/<text\b/.test(xml)?null:JSON.parse(value('Key'));
     a.equal(json(G.read(xml,vocab)),json(t));
     a.equal(json(G.read(G.draw(t))),json(t));
     a.equal(json(S.parse(S.write(t))),json(t));
     const outputs=d=>json([d.status,d.runs.map(r=>[r.agent,r.status,r.queries.map(q=>q.p),r.checks.map(c=>[c.id,c.status,c.witness]),r.decisions])]);
     a.equal(outputs(S.resolve(t)),outputs(doc()));
     a(n('sScore10').includes(doc().status.toUpperCase()));
     for(const r of doc().runs){
       a(n('sLedger10').includes(r.agent));
       for(const q of r.queries)a(n('sLedger10').includes(q.p??'unknown'));
       for(const c of r.checks)a(n('sLedger10').includes(c.id));
     }
     a.match(n('sDiagram10'),/<svg\b/);a.doesNotMatch(n('sDiagram10'),/NaN|Infinity|<img\b|<script\b/);
   }
   function gate(broken){
     stable(broken?reversed:V.gate);a.equal(doc().status,broken?'fail':'pass');
     const rule=modelTree().find(c=>c[0]==='require'&&c[1]==='Passage');
     a.equal(json(rule[2]),json(broken?['implies','Open','Leave']:['implies','Leave','Open']));
     const check=checks().find(c=>c.id==='Safety');
     a.equal(check.status,broken?'fail':'pass');
     if(broken){a.equal(check.witness.id,'01');a.equal(check.witness.values.Open,false);a.equal(check.witness.values.Leave,true)}
   }
   async function save(k,ext){
     blob=null;downloadFile='';tap(k);a(blob,'Missing download for '+k);a.match(downloadFile,ext);
     const raw=await blob.text();a(raw.length>0);return raw
   }
   const load=(name,body)=>{
     el('File').files=[{name,size:Buffer.byteLength(body),text:async()=>body}];
     return el('File').fire('change')
   };
   function late(){
     let send;
     const pending=new Promise(resolve=>{send=resolve});
     el('File').files=[{name:'deferred.txt',size:1024,text:async()=>pending}];
     const done=el('File').fire('change');
     return async body=>{send(body);await done}
   }

   activate('studio10');gate(true);
   const original=stateText(),initial=value('Graphic'),protectedChecks=json(contract(modelTree()));
   tap('Proof');gate(true);a(msg());tap('Compare');gate(true);a(msg());
   tap('Flip');gate(false);a.equal(json(contract(modelTree())),protectedChecks);
   const normal=stateText(),normalArt=value('Graphic');a.notEqual(initial,normalArt);
   tap('Undo');gate(true);tap('Redo');gate(false);
   tap('Flip');gate(true);a.equal(json(contract(modelTree())),protectedChecks);
   const mark=i=>el('Diagram').fire('click',{target:pick('sDiagram10','mark',i)});
   mark(0);gate(false);tap('Undo');gate(true);
   choose('sMode10','symbols');mark(0);gate(false);tap('Undo');gate(true);
   choose('sMode10','names');tap('Archive');stable(R.sample);mark(0);stable();a.equal(doc().status,'pass');
   tap('Undo');stable(R.sample);tap('Wind');stable(R.threshold);tap('Change');stable();a.equal(doc().status,'pass');
   tap('Undo');stable(R.threshold);tap('Gate');gate(true);
   activate('validate9');activate('ensemble8');activate('worlds7');activate('work');validate();
   activate('studio10');gate(true);
   console.log('Studio isolation, stable semantics, inversion of a drawn implication and preserved independent checks passed.');

   // A different valid drawing is an independent input. Comparison may never mutate the model.
   svg(normalArt);tap('Compare');a(msg());a.equal(stateText(),original);a.equal(value('Graphic'),normalArt);
   tap('Read');gate(false);tap('Undo');gate(true);tap('Redo');gate(false);
   tap('Boundary');stable(V.edge);
   const boundary=value('Graphic'),wc=checks().find(x=>x.id==='BoundaryCheck');
   a.equal(wc.status,'fail');a.equal(wc.witness.ranges.Height,'{6}');a.equal(wc.witness.mass,'0');
   tap('Proof');stable(V.edge);tap('Plans');stable(V.local);
   const plans=value('Graphic');
   a.deepEqual(Array.from(doc().runs,r=>r.queries[0].p),['3/8','7/8']);
   svg(boundary);tap('Read');stable(V.edge);
   svg(plans);tap('Read');stable(V.local);tap('Undo');stable(V.edge);
   txt(normal);tap('Apply');gate(false);a(el('Redo').disabled);
   console.log('Both independent editors, different valid diagrams, zero-mass witnesses and per-agent mechanisms passed.');

   // Search and preview stay read-only until an explicit choice is applied.
   tap('Gate');gate(true);tap('Analyze');gate(true);
   const review=R.analyze(doc());
   const repair=review.candidates.find(c=>c.safe&&c.status==='pass'&&/Leave\s*->\s*Open/.test(c.after));
   a(repair,'No safe correction of the reversed implication');
   a(n('sChoice10').includes(String(repair.id)),'Candidate missing in the control');
   choose('sChoice10',repair.id);gate(true);
   tap('Adopt');gate(false);a.equal(json(contract(modelTree())),protectedChecks);
   const receipt=await save('Receipt',/\.json$/);
   a.equal(json(S.parse(M.replay(receipt).text)),json(S.parse(V.gate)));
   tap('Undo');gate(true);tap('Redo');gate(false);
   tap('Plans');stable(V.local);const changed=JSON.parse(receipt);changed.accepted=V.local;
   await load('changed.json',JSON.stringify(changed));stable(V.local);
   await load('decision.json',receipt);gate(false);
   tap('Gate');tap('Analyze');choose('sChoice10',repair.id);
   tap('Plans');stable(V.local);tap('Adopt');stable(V.local);
   tap('Boundary');tap('Analyze');stable(V.edge);
   const conflict=R.analyze(doc());
   a(!conflict.candidates.some(c=>c.safe&&c.status==='pass'));
   const risky=conflict.candidates.find(c=>!c.safe&&c.lost.length);
   if(risky&&n('sChoice10').includes(String(risky.id))){
     choose('sChoice10',risky.id);tap('Adopt');stable(V.edge)
   }
   console.log('Analysis, preview, explicit rule adoption, rollback, conflicting requirements and stale proposal handling passed.');

   for(const [k,program] of [['Archive',R.sample],['Wind',R.threshold],['Tie',R.tie],['Beacon',R.vacuous]]){
     tap(k);stable(program);const recommendation=R.analyze(doc());tap('Analyze');stable(program);
     a(n('sReason10').includes(recommendation.summary));
     if(k==='Tie'){a(n('sTieInfo10').includes('Distinguishing test'));a(recommendation.probe)}
     if(k==='Beacon'){
       a.equal(doc().status,'pass');a(recommendation.vacuous.length);a(!recommendation.candidates.some(c=>c.safe));
       tap('Adopt');stable(program);continue
     }
     const passing=recommendation.candidates.filter(c=>c.safe);
     a.equal(passing.length,k==='Tie'?2:1);
     for(const c of passing){
       tap('Analyze');choose('sChoice10',c.id);stable(program);
       tap('Adopt');stable();a.equal(doc().status,'pass');
       if(k==='Wind')a.deepEqual(Array.from(doc().runs,r=>r.queries[0].p),['2/5','1']);
       if(k==='Tie')a.equal(doc().runs[0].queries[0].p,'13/16');
       if(k==='Archive')a.deepEqual(Array.from(doc().runs,r=>r.queries[0].p),['3/8','0']);
       tap('Undo');stable(program)
     }
   }
   console.log('Competing successful revisions, vacuous checks, private observations and exact boundary repairs passed.');
   tap('Gate');gate(true);
   const malformed=original+'\ninvalid <img>',broken='<svg><script>alert(1)</script></svg>';
   for(const [key,raw,action] of [['Source','','Apply'],['Source',malformed,'Apply'],['Graphic','','Read'],['Graphic',broken,'Read']]){
     edit(key,raw);tap(action);a.equal(value(key),raw);a.equal(stateText(),original);a(msg());
     for(const k of ['Flip','Gate','Boundary','Plans','From9','Undo','Redo','Analyze','Adopt']){
       tap(k);a.equal(value(key),raw);a.equal(stateText(),original);isolated()
     }
     tap('Reset');gate(true)
   }
   a.doesNotMatch(n('sDiagram10'),/<script|alert\(1\)|<img/);
   for(const [button,source] of [['Gate',reversed],['Plans',V.local],['Boundary',V.edge]]){
     tap(button);stable(source);
     const plain=await save('Save',/\.txt$/),art=await save('Export',/\.svg$/);
     checkSnapshot(button,art);
     a.doesNotMatch(art,/<metadata\b|data-instruction|<script\b|<foreignObject\b/i);
     a.equal(json(S.parse(plain)),json(modelTree()));a.equal(json(G.read(art)),json(modelTree()));
     const other=button==='Gate'?'Boundary':'Gate';
     tap(other);const preserved=stateText();
     await load('invalid.svg',broken);a.equal(stateText(),preserved);a(msg());
     await load('invalid.txt',malformed);a.equal(stateText(),preserved);a(msg());
     await load('original.svg',art);stable(source);
     tap(other);await load('original.txt',plain);stable(source)
   }
   tap('Gate');gate(true);
   let done=late();txt(malformed);await done(normal);a.equal(value('Source'),malformed);a.equal(stateText(),original);tap('Reset');gate(true);
   done=late();svg(plans);await done(normal);a.equal(value('Graphic'),plans);a.equal(stateText(),original);tap('Reset');gate(true);
   done=late();tap('Boundary');await done(normal);stable(V.edge);
   done=late();await load('current.svg',plans);await done(normal);stable(V.local);
   console.log('Invalid drafts, SVG and text imports, metadata-free exports and preservation against late file reads passed.');

   // View changes must not affect semantics. A geometric-only SVG and its separate
   // vocabulary have to be sufficient to reconstruct a complete validation document.
   tap('Gate');choose('sView10','all');gate(true);
   choose('sMode10','symbols');gate(true);
   const key=await save('SaveKey',/\.json$/),bare=await save('Export',/\.svg$/);
   a.doesNotMatch(bare,/<(?:text|metadata|title|desc)\b|data-|Passage|implies/i);
   a.equal(json(G.read(bare,JSON.parse(key))),json(modelTree()));
   choose('sMode10','names');choose('sView10','focus');gate(true);
   tap('Plans');stable(V.local);await load('gate.key.json',key);await load('gate.svg',bare);gate(true);
   const path=require('node:path');
   const root=[path.join(__dirname,'../studio'),path.join(__dirname,'..')].find(p=>fs.existsSync(path.join(p,'hand10.svg')));
   const file=k=>fs.readFileSync(path.join(root,k),'utf8');
   const hand=file('hand10.svg'),lex=file('hand10.key.json');
   await load('hand10.svg',hand);gate(true);
   await load('hand10.key.json',lex);await load('rejected.key.json','[]');await load('hand10.svg',hand);gate(true);
   await load('hand10.key.json',lex);tap('Plans');await load('hand10.svg',hand);stable(V.local);
   await load('hand10.key.json',lex);await load('hand10.svg',hand);
   stable();a.equal(doc().status,'pass');a.equal(doc().runs[0].queries[0].p,'2/3');
   await load('hand10.key.json',lex);await load('changed.svg',G.turn(hand,[4,2],JSON.parse(lex)));
   stable();a.equal(doc().status,'fail');a.equal(doc().runs[0].queries[0].p,'5/6');
   choose('sMode10','names');
   console.log('Text-free diagrams, separate vocabulary imports and a standalone hand-authored geometric example passed.');

   // Construct two new checks with the shape palette, including a negated operand.
   tap('Gate');gate(true);
   const set=(k,v)=>{const t=el(k);t.value=v;if(t.onchange||t.listeners.change)t.fire('change')};
   set('Event','Leave');tap('Start');set('Event','Open');tap('Implies');
   a.match(n('sSketch10'),/<svg\b/);
   tap('Swap');tap('Back');set('As','invariant');set('ID','Drawn');tap('Add');stable();
   const newCheck=checks().find(t=>t.id==='Drawn');a(newCheck);a.equal(newCheck.status,'fail');
   a.equal(newCheck.witness.id,'01');tap('Undo');gate(true);
   tap('Clear');set('Event','Open');tap('Start');set('Event','Leave');el('Negative').checked=true;tap('And');
   set('As','possible');set('ID','DrawnWait');tap('Add');stable();
   a.equal(checks().find(t=>t.id==='DrawnWait').status,'fail');
   a.equal(json(modelTree().at(-1)),json(['possible','DrawnWait',['and','Open',['not','Leave']]]));
   el('Negative').checked=false;tap('Undo');gate(true);
   // Simulate a drag over a chart of known test dimensions. No browser layout is measured.
   const transfer=new Map(),dataTransfer={setData:(k,v)=>transfer.set(k,v),getData:k=>transfer.get(k)};
   el('Sketch').querySelector=k=>{a.equal(k,'svg');return {getBoundingClientRect:()=>({left:25,width:500})}};
   const drop=(event,clientX)=>{
     const target=pick('sTokens10','event',event);
     el('Tokens').fire('dragstart',{target,dataTransfer});
     el('Sketch').fire('dragover',{clientX,dataTransfer});
     el('Sketch').fire('drop',{clientX,dataTransfer})
   };
   drop('Leave',80);drop('Open',465);
   const recovered=n('sSketch10').match(/<svg\b[\s\S]*?<\/svg>/)[0];
   a.equal(json(G.read(recovered)),json([['implies','Leave','Open']]));
   set('As','invariant');set('ID','FromDrag');tap('Add');stable();
   a.equal(checks().find(t=>t.id==='FromDrag').witness.id,'01');tap('Undo');gate(true);
   tap('Archive');set('Event','Pass');tap('Start');set('Event','Staff');tap('Or');tap('Not');
   set('As','cause');set('ID','Closed');tap('Add');stable();
   a.equal(json(modelTree().find(t=>t[1]==='Closed'&&t[0]==='cause')),json(['cause','Closed',['not',['or','Pass','Staff']]]));
   tap('Undo');stable(R.sample);
   tap('Plans');stable(V.local);
   console.log('Shape palette construction, simulated operand drops, negation, new checks, causal equations and undo passed.');

   // Snapshot the active validation model without replacing an uncommitted source.
   activate('validate9');
   const audit=$('vSource9').value;
   $('vSource9').value=audit+'\ninvalid';$('vSource9').fire('input');
   activate('studio10');tap('From9');stable(V.local);a.equal($('vSource9').value,audit+'\ninvalid');
   activate('validate9');click('vReset9');activate('studio10');tap('From9');stable(audit);
   tap('Undo');stable(V.local);tap('Redo');stable(audit);
   activate('validate9');click('vEdge9');activate('studio10');a.equal(json(modelTree()),json(S.parse(audit)));
   activate('validate9');click('vUndo9');activate('studio10');stable(audit);
   tap('Gate');gate(true);
   tap('Hand');stable();a.equal(doc().runs[0].queries[0].p,'2/3');a(doc().ok);
   a.doesNotMatch(n('sDiagram10'),/<text|metadata|data-instruction/);
   tap('TurnQuery');stable();a.equal(doc().runs[0].queries[0].p,'5/6');a(!doc().ok);
   tap('Undo');stable();a(doc().ok);tap('Redo');stable();a(!doc().ok);
   tap('TurnQuery');stable();a(doc().ok);choose('sMode10','names');tap('Gate');gate(true);
   console.log('The hand-placed drawing opens directly. A query-arrow turn changes 2/3 to 5/6. Undo, redo and the inverse turn restore their readings.');
   console.log('Accepted validation snapshots, rejected drafts, isolated editor state and branch history passed.');
 }
 // Pari 0.11. Drive the production concept editor in the same simulation.
 {
   const C=get('Concept11'),S=get('Syntax10'),V=get('Verify'),B=get('Book11'),G=get('Glyph11'),M=get('Mine11'),P=get('Predict11'),D=get('Demo11');
   const el=k=>$('k'+k+'11'),val=k=>el(k).value,tap=k=>click('k'+k+'11'),msg=()=>diag('kStatus11');
   const doc=()=>get('conceptDoc11'),json=v=>JSON.stringify(v),same=(a1,b1)=>a.equal(json(a1),json(b1));
   const isolated=()=>[state(),...['contextDoc6','worldDoc7','ensDoc8','auditDoc9','studioDoc10'].map(k=>get(k+'.text'))];
   let initial=isolated();
   const snapshot=()=>json([doc().base,doc().text,doc().csv,doc().defs,doc().doc.status]);
   const edit=(k,v)=>{el(k).value=v;el(k).fire('input')};
   const rename=x=>{const t=el('Name');t.value=x;if(t.oninput||t.listeners.input)t.fire('input');tap('Rename')};
   const plain=defs=>Array.from(defs,d=>({name:d.name,params:d.params,body:d.body}));
   function guarded(){
     a.equal(which(),'concept11');a($('menus').hidden);a($('message').hidden);a($('warning6').hidden);
     same(isolated(),initial)
   }
   function stable(expected){
     guarded();
     const d=doc(),t=S.parse(d.base),reading=B.read(d.text),expanded=M.expand(d.tree,d.defs);
     if(expected)same(t,S.parse(expected));
     same(reading.tree,d.tree);same(plain(reading.defs),plain(d.defs));
     same(t,expanded);
     same(V.report(S.resolve(t)),V.report(d.doc));
     same(V.report(S.resolve(expanded)),V.report(S.resolve(t)));
     const source=B.read(val('Source'));same(M.expand(source.tree,source.defs),t);
     a.equal(val('CSV').trim(),(d.csv||'').trim());
     a.doesNotMatch(n('kStage11'),/NaN|Infinity|<img\b|<script\b/);
     if(d.defs.length)a.match(n('kStage11'),/<svg\b/);
     a(d.proof.text&&d.proof.geometry&&d.proof.report&&d.proof.tree&&d.proof.protected);
     a.equal(d.metrics.structure.saved,d.active.reduce((s,c)=>s+c.gain,0));
     if(d.prediction){
       same(P.evaluate(d.csv,d.active),d.prediction);
       const r=d.prediction;a(r.verified);
       a.equal(r.augmented.exact,r.expanded.exact);
       same(r.predictions.map(p=>p.augmented),r.predictions.map(p=>p.expanded))
     }
   }
   function access(){
     stable(D.access);a.equal(doc().defs.length,1);
     a.equal(S.formula(doc().defs[0].body),'Badge & Trained & !Suspended');
     a(doc().candidates.some(x=>x.support===6&&x.gain>0));
     a.equal(doc().doc.status,'pass')
   }
   async function save(k,ext){
     blob=null;downloadFile='';tap(k);a(blob,'Missing download for '+k);a.match(downloadFile,ext);
     const raw=await blob.text();a(raw.length>0);return raw
   }
   const load=(name,body)=>{
     el('File').files=[{name,size:Buffer.byteLength(body),text:async()=>body}];
     return el('File').fire('change')
   };
   function late(){
     let send;
     const pending=new Promise(resolve=>{send=resolve});
     el('File').files=[{name:'deferred.txt',size:1024,text:async()=>pending}];
     const done=el('File').fire('change');return async body=>{send(body);await done}
   }

   activate('concept11');access();
   const start=snapshot(),original=doc().text,chosen=plain(doc().defs);
   a.equal(doc().prediction.status,'improved');
   a.match(n('kForecast11'),/reduced prediction error/);
   a.equal((await save('Data',/\.csv$/)).trim(),P.sample);
   tap('Blind');a.equal(n('kArt11'),doc().symbols);a.equal(el('Blind').getAttribute('aria-pressed'),'true');
   tap('Named');a.equal(n('kArt11'),doc().svg);a.equal(el('Named').getAttribute('aria-pressed'),'true');
   a.equal(snapshot(),start);
   choose('kCandidate11',1);
   const second=doc().candidates[1].name;a(n('kCost11').includes(second));a.equal(snapshot(),start);
   tap('Try');stable(D.access);a.equal(doc().defs[0].name,second);
   tap('Undo');access();a.equal(snapshot(),start);
   tap('Check');access();a(msg());a.equal(snapshot(),start);
   activate('studio10');activate('validate9');activate('ensemble8');activate('work');validate();
   activate('concept11');access();a.equal(snapshot(),start);
   tap('Shift');access();same(plain(doc().defs),chosen);a.equal(doc().prediction.status,'worse');
   const shifted=snapshot();a.notEqual(shifted,start);
   tap('Undo');access();a.equal(snapshot(),start);tap('Redo');access();a.equal(snapshot(),shifted);
   tap('Tie');access();same(plain(doc().defs),chosen);a.equal(doc().prediction.status,'tie');
   tap('Match');access();a.equal(snapshot(),start);
   tap('NoDefs');stable(D.access);a(!doc().defs.length);a(!doc().text.includes('concept '));
   tap('Auto');access();a.equal(doc().text,original);
   console.log('Concept isolation, lossless folding, history, training-only selection, improvement, deterioration and ties passed.');

   rename('Authorized');access();a.equal(doc().defs[0].name,'Authorized');a.match(doc().text,/concept Authorized\s*=/);
   const renamed=snapshot();
   for(const invalid of ['Badge','Unsafe name','<img>']){
     rename(invalid);a.equal(snapshot(),renamed);access();a(msg())
   }
   tap('Undo');access();a.equal(snapshot(),start);tap('Redo');access();a.equal(snapshot(),renamed);
   tap('Routes');stable(D.routes);a.equal(doc().defs.length,1);
   const route=plain(doc().defs);a(route[0].params.length>0);
   for(const [i,context] of doc().reasons[0].contexts.entries()){
     choose('kBinding11',i);a(n('kExplain11').includes(context.label));a(n('kExplain11').includes(context.yes+' of '+context.total));
     same(plain(doc().defs),route)
   }
   tap('Transfer');stable(D.transfer);same(plain(doc().defs),route);
   a.match(doc().text,/Reef/);a.match(doc().text,/Headland/);a(!doc().text.includes('North'));
   tap('Undo');stable(D.routes);tap('Redo');stable(D.transfer);
   tap('Pair');stable(D.pair);a.equal(doc().defs.length,2);
   const first=doc().defs[0].name;
   choose('kActive11',1);a.equal(val('Name'),doc().defs[1].name);a(n('kStage11').includes(val('Name')));
   rename('Available');stable(D.pair);same(doc().defs.map(c=>c.name),[first,'Available']);
   tap('Undo');stable(D.pair);
   tap('Short');stable(D.short);a.equal(doc().defs.length,0);a(doc().candidates.length>0);
   a(doc().candidates.every(c=>c.gain<=0));
   tap('Try');stable(D.short);a.equal(doc().defs.length,1);a(doc().metrics.structure.saved<0);
   if(doc().prediction)a.equal(doc().prediction.status,'improved');
   tap('Undo');stable(D.short);a.equal(doc().defs.length,0);
   tap('None');stable(D.none);a.equal(doc().defs.length,0);a.equal(doc().candidates.length,0);
   tap('Fail');stable(D.fail);a.equal(doc().doc.status,'fail');a(doc().defs.length>0);
   const previousFailure=doc().doc.runs[0].checks.find(c=>c.status==='fail');
   tap('Check');stable(D.fail);same(previousFailure,doc().doc.runs[0].checks.find(c=>c.status==='fail'));
   console.log('Definition renaming, collisions, transfer to fresh arguments, two independent concepts, uneconomical patterns, empty discovery and preserved failures passed.');

   tap('Access');access();
   for(const [k,bad] of [['Source',''],['Source',D.access+'\ninvalid <img>'],['CSV',P.sample+'\ntest,0,1,2,0'],['CSV','split,A,outcome\ntrain,0,0\ntrain,1,1']]){
     const prior=snapshot();
     edit(k,bad);tap('Run');a.equal(val(k),bad);a.equal(snapshot(),prior);a(msg());
     for(const action of ['Access','Pair','Routes','Short','Shift','NoDefs','Undo','Redo','From']){
       tap(action);a.equal(val(k),bad);a.equal(snapshot(),prior);guarded()
     }
     tap('Reset');access();a.equal(snapshot(),prior)
   }
   const custom=D.access.replace('lab Access','lab TestEdit');
   edit('Source',custom);edit('CSV',P.shift);tap('Run');stable(custom);a.equal(doc().prediction.status,'worse');
   tap('Undo');access();tap('Redo');stable(custom);tap('Undo');access();
   edit('Source',D.short);edit('CSV',P.short);tap('Run');stable(D.short);a(el('Redo').disabled);
   console.log('Malformed source and CSV drafts preserved, successful direct edits and branching state passed.');

   tap('Access');access();
   const authoring=C.rename(doc(),0,'Policy').text;
   edit('Compact',authoring);tap('Compare');a.match(msg(),/recovers the original/);a.equal(snapshot(),start);
   tap('Run');a.equal(snapshot(),start);a.equal(val('Compact'),authoring);
   tap('Read');access();a.equal(doc().text,authoring);
   edit('CSV',P.shift);tap('Run');access();a.equal(doc().text,authoring);a.equal(doc().prediction.status,'worse');
   edit('CSV','');tap('Run');access();a.equal(doc().text,authoring);a.equal(doc().csv,null);a.equal(doc().prediction,null);
   a(el('Data').disabled);a.equal(n('kScores11'),'');a.equal(n('kTests11'),'');
   await load('forecasts.csv',P.sample);access();a.equal(doc().text,authoring);a.equal(doc().prediction.status,'improved');
   const authored=snapshot(),other=C.analyze(D.short).text;
   edit('Compact',other);tap('Compare');a.match(msg(),/different expanded/);a.equal(snapshot(),authored);
   edit('Compact',authoring+'\nbad instruction');tap('Read');a.equal(snapshot(),authored);a.match(val('Compact'),/bad instruction/);
   tap('Reset');a.equal(snapshot(),authored);a.equal(val('Compact'),authoring);
   edit('Target',D.none);tap('Reuse');a.equal(snapshot(),authored);a.equal(val('Target'),D.none);
   tap('Reset');tap('Routes');rename('SignalsAvailable');stable(D.routes);
   const beforeReuse=snapshot(),islands=D.transfer.replace('lab Islands','lab MyIslands');
   edit('Target',islands);tap('Run');a.equal(snapshot(),beforeReuse);a.equal(val('Target'),islands);
   tap('Reuse');stable(islands);a.equal(doc().defs[0].name,'SignalsAvailable');
   a.equal(doc().csv,null);a.equal(doc().prediction,null);
   tap('Undo');stable(D.routes);a.equal(snapshot(),beforeReuse);
   tap('NoDefs');stable(D.routes);a.equal(doc().defs.length,0);
   const deliberatelyEmpty=await save('Save',/\.concepts\.txt$/);
   tap('Access');access();await load('Signals.concepts.txt',deliberatelyEmpty);stable(D.routes);a.equal(doc().defs.length,0);
   console.log('Compact editor, equivalent and inequivalent sources, forecast-only changes, transfer target editing and intentionally empty definitions passed.');

   for(const [button,text] of [['Access',D.access],['Routes',D.routes],['Pair',D.pair],['Fail',D.fail]]){
     tap(button);stable(text);if(button==='Access')rename('AccessCondition');
     const active=doc(),identity=active.text;
     const compact=await save('Save',/\.txt$/),base=await save('Expand',/\.txt$/);
     const svg=await save('SVG',/\.svg$/),record=await save('Report',/\.json$/);
     const vocabulary=await save('Key',/\.json$/),symbols=await save('Symbols',/\.svg$/);
     checkSnapshot('symbols.svg',symbols);a.doesNotMatch(symbols,/<(?:text|metadata|desc|title|script)\b|data-instruction/i);
     same(JSON.parse(vocabulary),active.key);same(G.read(symbols,JSON.parse(vocabulary)),{tree:active.tree,defs:plain(active.defs)});
     same(C.audit(C.replay(record)),JSON.parse(record));
     checkSnapshot('concept.svg',svg);a.doesNotMatch(svg,/<metadata\b|data-instruction|<script\b|<foreignObject\b/i);
     a.equal(B.write(B.read(compact).tree,B.read(compact).defs),identity);
     same(S.parse(base),S.parse(active.base));
     const image=G.read(svg);
     same(image.tree,active.tree);same(plain(image.defs),plain(active.defs));
     same(M.expand(image.tree,image.defs),S.parse(text));
     for(const [name,input] of [['terms.txt',compact],['shapes.svg',svg],['audit.json',record]]){
       tap('None');stable(D.none);
       await load(name,input);stable(text);a.equal(doc().text,identity);
       if(name==='audit.json'){a.equal(doc().csv,active.csv);same(doc().prediction,active.prediction)}
     }
     tap('None');stable(D.none);
     const noKey=snapshot();
     await load('terms.symbols.svg',symbols);a.equal(snapshot(),noKey);
     await load('terms.key.json',vocabulary);await load('broken.key.json','[]');
     await load('terms.symbols.svg',symbols);a.equal(snapshot(),noKey);
     await load('terms.key.json',vocabulary);await load('terms.symbols.svg',symbols);
     stable(text);a.equal(doc().text,identity);a.equal(doc().csv,null);a.equal(doc().prediction,null);
     await load('samples.csv',P.sample);stable(text);a.equal(doc().text,identity);a.equal(doc().csv,P.sample);
     const intact=snapshot();
     await load('invalid.csv','split,F,outcome\ntest,1,0');stable(text);a.equal(snapshot(),intact);
     tap('None');stable(D.none);
     const invalid=JSON.parse(record);invalid.tampered=true;
     const wrong=JSON.parse(record);wrong.metrics.structure.saved++;
     for(const [name,body] of [['altered.json',JSON.stringify(invalid)],['wrong.json',JSON.stringify(wrong)],['bad.txt',compact+'\ninvalid <img>'],['bad.svg',svg.replace('</svg>','<script>wrong</script></svg>')]]){
        const prior=snapshot();await load(name,body);a.equal(snapshot(),prior);stable(D.none);a(msg())
     }
   }
   tap('Access');access();
   let finish=late();edit('Source','unfinished');await finish(D.short);a.equal(val('Source'),'unfinished');tap('Reset');access();
   finish=late();edit('CSV','unfinished');await finish(D.short);a.equal(val('CSV'),'unfinished');tap('Reset');access();
   finish=late();tap('Pair');await finish(D.short);stable(D.pair);
   finish=late();await load('current.txt',original);await finish(D.short);access();
   console.log('Definitions, expanded text, named and text-free SVG, CSV evidence, failed keys, replay, damaged inputs and deferred reads passed.');

   activate('studio10');const studio=$('sSource10').value;
   $('sSource10').value=studio+'\nunfinished';$('sSource10').fire('input');
   activate('concept11');tap('From');access();a.equal($('sSource10').value,studio+'\nunfinished');
   tap('Studio');access();a.equal($('sSource10').value,studio+'\nunfinished');
   activate('studio10');click('sReset10');activate('concept11');tap('From');stable(studio);
   tap('Undo');access();tap('Redo');stable(studio);
   activate('studio10');click('sArchive10');initial=isolated();
   activate('concept11');stable(studio);
   activate('studio10');click('sUndo10');initial=isolated();activate('concept11');stable(studio);
   tap('Access');access();const shared=snapshot();
   tap('Studio');a.equal(which(),'studio10');same(S.parse($('sSource10').value),S.parse(D.access));
   a.equal(snapshot(),shared);
   click('sUndo10');activate('concept11');access();a.equal(snapshot(),shared);
   console.log('Two-way Studio snapshots, adjacent rejected drafts and isolated histories passed.');
 }
 // Pari 0.12. The simulated elements below drive the actual assembled JavaScript.
 {
   const O=get('Ontology12'),R=get('Origin12'),D=get('Demo12'),S=get('Syntax10'),V=get('Verify'),G=get('Glyph12'),E=get('Evidence12');
   const el=k=>$('z'+k),val=k=>el(k).value,tap=k=>click('z'+k),msg=()=>diag('zNote');
   const html=k=>n('z'+k),shown=k=>html(k)+diag('z'+k);
   const doc=()=>get('ontologyDoc12'),agreement=()=>get('agreement12'),json=x=>JSON.stringify(x),same=(x,y)=>a.equal(json(x),json(y));
   const disabled=(...keys)=>{for(const k of keys)a(el(k).disabled,'Expected disabled '+k)};
   const enabled=(...keys)=>{for(const k of keys)a(!el(k).disabled,'Expected enabled '+k)};
   const snapshot=()=>json([doc().text,doc().source,doc().csv,doc().growth,doc().metrics,doc().report]);
   const edit=(k,v)=>{el(k).value=v;el(k).fire('input')};
   const isolated=()=>[state(),...['contextDoc6','worldDoc7','ensDoc8','auditDoc9','studioDoc10','conceptDoc11'].map(k=>get(k+'.text'))];
   let initial=isolated();
   function verify(expected){
     a.equal(which(),'ontology12');a($('menus').hidden);a($('message').hidden);a($('warning6').hidden);
     same(isolated(),initial);
     const d=doc(),raw=S.parse(d.base),read=R.parse(d.text);
     if(expected)same(raw,S.parse(expected));
     same(read.tree,d.tree);same(read.defs,d.defs);
     same(raw,R.expand(d.tree,d.defs));same(raw,d.full);same(V.report(S.resolve(raw)),d.report);
     same(O.restore(d.quotient),{tree:d.tree,defs:d.defs});
     a(d.proof.geometry&&d.proof.report&&d.proof.grammar&&d.proof.expansion&&d.proof.ledger);
     a.equal(d.history.at(-1).terms,d.defs.length);a.equal(d.history.at(-1).depth,d.metrics.depth);
     a.match(shown('Progress'),/Errors/);a(shown('Progress').includes(d.review.frontier.join(', ')));
     const frontier=d.history.filter(t=>!d.history.some(s=>d.review.measures.every(k=>t[k]>=s[k])&&d.review.measures.some(k=>s[k]!==t[k]))).map(t=>t.index);
     same(frontier,d.review.frontier);
     a.equal(d.metrics.errors,d.csv?E.run(d.expanded,d.csv).totals.errors:null);
     if(d.csv)a.equal(d.review.minimum.errors,d.history[d.review.earliestBest].errors);
     if(d.evidence){a(E.replay(d.forecastVocabulary,d.csv,d.evidence));a.equal(d.versions.length,d.evidence.versions.length)}
     for(const k of ['Tree','Logic','Classes','Explain','Counter','Progress','Decisions','Stats','Versions','BatchInfo','Merge','Drawing']){
       a.doesNotMatch(shown(k),/NaN|Infinity|<img\b|<script\b|\bundefined\b/,k)
     }
   }
   function access(){
     verify(D.access);const d=doc();a.equal(d.doc.status,'pass');a.equal(d.defs.length,5);a.equal(d.metrics.depth,4);
     same(d.history.map(m=>m.terms),[0,1,2,3,5]);a.equal(d.meaning.classes.length,5);a.equal(d.meaning.edges.length,4)
   }
   function panel(k){
     tap(k);
     for(const x of ['Hierarchy','Meaning','Evidence','Exchange','Editor','Art'])a.equal(el('View'+x).hidden,x!==k,x+' / '+k)
   }
   async function save(k,ext){
     blob=null;downloadFile='';tap(k);a(blob,'Missing download for '+k+' / '+msg());a.match(downloadFile,ext);
     const text=await blob.text();a(text.length>0);return text
   }
   const load=(name,body)=>{
     el('File').files=[{name,size:Buffer.byteLength(body),text:async()=>body}];
     return el('File').fire('change')
   };
   function late(){
     let send;
     const pending=new Promise(resolve=>{send=resolve});
     el('File').files=[{name:'deferred.txt',size:1024,text:async()=>pending}];
     const done=el('File').fire('change');return async body=>{send(body);await done}
   }
   activate('ontology12');access();
   const start=snapshot(),plain=doc().base,compact=doc().text,data=doc().csv;
   const shared=agreement();
   same(O.agreement(shared),shared);
   disabled('Undo','Redo','Step','Next');
   enabled('Start','Prune','Selection','Compare','Batch','First','All','Blind','Key','Symbols','CsvSave','Append');
   tap('Step');tap('Next');a.equal(snapshot(),start);
   panel('Hierarchy');
   a.match(html('Tree'),/<svg\b/);a.match(html('Explain'),/Is/);
   choose('zSelection',0);a.match(html('Explain'),/IsQualified/);
   choose('zSelection',3);a.match(html('Explain'),/IsGuided/);
   a.equal(snapshot(),start);tap('Check');access();a.equal(snapshot(),start);
   tap('Start');verify(D.access);a.equal(doc().defs.length,0);
   disabled('Selection','Compare','Start','Prune','Redo');enabled('Step','Undo');
   for(const size of [1,2,3,5]){tap('Step');verify(D.access);a.equal(doc().defs.length,size)}
   disabled('Step');const complete=snapshot();tap('Undo');enabled('Redo','Step');verify(D.access);a.equal(doc().defs.length,3);
   tap('Redo');access();a.equal(snapshot(),complete);
   tap('Start');tap('Grow');access();
   const beforeCut=snapshot();tap('Prune');verify(D.access);
   disabled('Prune','Step');enabled('Start');a(doc().archive.length);a(doc().metrics.saved>44);a.equal(doc().metrics.terms,4);
   a.equal(doc().archive[0].name,'IsQualified');a.equal(doc().evidence.active,'IsCleared');
   a.equal(doc().evidence.totals.errors,24);a.match(shown('Retired'),/IsQualified/);
   tap('Undo');access();a.equal(snapshot(),beforeCut);
   tap('Redo');a.equal(doc().archive.length,1);
   tap('Fail');verify(D.failing);a.equal(doc().doc.status,'fail');tap('Check');a.equal(doc().doc.status,'fail');
   tap('Aliases');verify();a.equal(doc().defs.length,7);panel('Meaning');
   a.equal(doc().meaning.classes.length,4);a.equal(doc().quotient.removed.length,3);
   a.match(shown('Classes'),/Cleared/);a.match(shown('Classes'),/Unless/);
   a.match(html('Logic'),/<svg\b/);
   disabled('Batch','First','Next','All','Append','CsvSave');const aliases=snapshot();choose('zCompare',0);const equalText=shown('Counter');
   a.equal(doc().meaning.pairs[0].relation,'equivalent');
   const split=doc().meaning.pairs.findIndex(r=>r.a==='Cleared'&&r.b==='Barred');
   a(split>0);choose('zCompare',split);a.notEqual(shown('Counter'),equalText);a.match(shown('Counter'),/Banned/);
   a.equal(snapshot(),aliases);same(agreement(),shared);
   const savedLedger=await save('Ledger',/\.json$/);
   same(O.audit(doc()),JSON.parse(savedLedger));a.match(savedLedger,/Cleared/);a.match(savedLedger,/Ready/);a.match(savedLedger,/Unless/);
   console.log('Recursive construction, step history, management of costly terms, failed requirements, alias restoration and counterexamples passed.');

   tap('Access');access();panel('Evidence');
   const stream=doc().evidence,actions=stream.generations.map(x=>x.action);
   same(actions,['adopt','retain','revise','retain','retire','wait','reinstate','retain']);
   a.equal(stream.totals.errors,24);a.equal(stream.totals.baselineErrors,40);
   a.match(shown('Versions'),/ForecastV/);
   choose('zBatch',0);const firstInfo=shown('BatchInfo');choose('zBatch',2);a.notEqual(shown('BatchInfo'),firstInfo);
   tap('First');a.equal(doc().evidence.generations.length,1);a.equal(doc().evidence.active,'IsCleared');
   for(let i=1;i<8;i++){
     enabled('Next');tap('Next');same(doc().evidence.generations,stream.generations.slice(0,i+1))
   }
   disabled('Next');tap('First');enabled('Next');tap('All');same(doc().evidence,stream);
   const all=snapshot(),newRows=data.split('\n').slice(1,33).map(row=>row.replace(/^1,/,'9,')).join('\n');
   edit('Later',newRows.replace(/^9,/,'8,'));disabled('Undo','Redo');enabled('Append');tap('Append');a.equal(snapshot(),all);a(msg());
   tap('Clear');a.equal(val('Later'),'');edit('Later',newRows);tap('Append');access();
   disabled('First','Next','All');a.equal(doc().evidence.generations.length,9);same(doc().evidence.generations.slice(0,8),stream.generations);
   tap('Undo');a.equal(snapshot(),all);tap('Redo');a.equal(doc().evidence.generations.length,9);
   tap('Undo');same(doc().evidence,stream);
   console.log('Evidence playback, held-back batches, retirement and reinstatement, rejected out-of-order rows and preserved earlier scores passed.');
   panel('Editor');
   const savedBase=await save('Expanded',/\.txt$/);
   same(S.parse(savedBase),S.parse(plain));a.equal((await save('CsvSave',/\.csv$/)).trim(),data);
   tap('Edit');a.equal(val('Source').trim(),compact);
   tap('Read');verify(D.access);a.equal(doc().text,compact);a.equal(doc().history.length,1);
   tap('Access');panel('Editor');a.equal(snapshot(),start);
   for(const bad of ['concept Cycle = Cycle & Badge\n'+plain,plain+'\nunknown Bad <img>',plain+'\nvalidate Again']){
     edit('Source',bad);disabled('Undo','Redo');blob=null;tap('Audit');a.equal(blob,null);tap('Run');a.equal(snapshot(),start);a.equal(val('Source'),bad);
     tap('Aliases');a.equal(snapshot(),start);tap('Restore');a.equal(val('Source').trim(),plain)
   }
   edit('CSV','generation,Badge,outcome\n1,xxx,1');tap('Run');a.equal(snapshot(),start);
   tap('Restore');a.equal(val('CSV').trim(),data);
   edit('Source','changed');edit('Later',newRows);tap('Append');a.equal(snapshot(),start);
   tap('Run');a.equal(snapshot(),start);tap('Clear');a.equal(val('Source'),'changed');
   tap('Restore');a.equal(val('Source'),plain);
   edit('Source',plain);edit('CSV','');tap('Read');verify(D.access);a.equal(doc().defs.length,0);a.equal(doc().csv,null);
   panel('Editor');tap('Run');access();a.equal(doc().csv,null);
   panel('Editor');edit('CSV',data);tap('Run');access();same(doc().evidence,stream);

   const original=await save('Save',/\.txt$/),record=await save('Audit',/\.json$/);
   a.equal(original.trim(),compact);same(O.audit(doc()),JSON.parse(record));
   panel('Art');const drawing=await save('Svg',/\.svg$/);
   checkSnapshot('Named ontology',drawing);tap('Blind');a.doesNotMatch(html('Drawing'),/<text\b/);
   const vocabulary=await save('Key',/\.json$/),symbols=await save('Symbols',/\.svg$/);
   checkSnapshot('Symbol ontology',symbols);a.doesNotMatch(symbols,/<text\b|metadata/);
   same(G.read(symbols,JSON.parse(vocabulary)),{tree:doc().tree,defs:doc().defs});
   tap('Names');a.match(html('Drawing'),/<text\b/);
   tap('Aliases');await load('history.json',record);access();a.equal(snapshot(),start);
   tap('Aliases');await load('compact.txt',original);verify(D.access);a.equal(doc().text,compact);
   tap('Aliases');await load('named.svg',drawing);verify(D.access);a.equal(doc().text,compact);
   tap('Aliases');await load('symbols.svg',symbols);a.equal(snapshot(),aliases);
   await load('terms.key.json',vocabulary);await load('invalid.key.json','[]');
   await load('symbols.svg',symbols);a.equal(snapshot(),aliases);
   await load('terms.key.json',vocabulary);await load('terms.symbols.svg',symbols);
   verify(D.access);a.equal(doc().text,compact);
   await load('evidence.csv',data);verify(D.access);same(doc().evidence,stream);
   const incorrect=JSON.parse(record);incorrect.evidence.totals.errors++;
   for(const [file,body] of [['altered.json',json(incorrect)],['bad.txt','concept Bad = Bad & Badge\n'+plain],['invalid.csv','generation,X,outcome\n-1,0,1'],['broken.svg',drawing.replace('</svg>','')]]){
     const prior=snapshot();await load(file,body);a.equal(snapshot(),prior);a(msg())
   }
   tap('Access');
   let finish=late();edit('Source','a newer draft');await finish(D.aliases);
   a.equal(val('Source'),'a newer draft');a.equal(snapshot(),start);tap('Restore');
   finish=late();tap('Fail');await finish(D.aliases);verify(D.failing);
   finish=late();await load('history.json',record);await finish(D.aliases);access();
   console.log('Ontology source editing, cleared evidence, independent text and drawing imports, audits, damaged data and stale reads passed.');

   panel('Exchange');tap('Example');
   const originalAgents=json(agreement()),immutable=snapshot();
   a.equal(agreement().common.length,2);a(agreement().result.verified);a(agreement().result.conflicts.length);
   a.match(shown('Shared'),/<svg\b/);a.match(shown('Dispute'),/Access/);
   const agreementData=await save('SaveAgents',/\.json$/);
   same(O.agreement(agreementData),agreement());
   edit('Align','');blob=null;tap('SaveAgents');a.equal(blob,null);tap('Agree');a.equal(agreement().common.length,0);
   a(agreement().result.unresolved.length);a.equal(snapshot(),immutable);
   await load('agreement.json',agreementData);a.equal(json(agreement()),originalAgents);
   a.equal(snapshot(),immutable);
   const brokenAgreement=JSON.parse(agreementData);brokenAgreement.result.verified=false;
   await load('wrong.json',json(brokenAgreement));a.equal(json(agreement()),originalAgents);
   for(const [k,value] of [['Align','Card = Badg'],['Align','Card = Badge\nCard = Ban'],['Left','concept Loop = Loop & Night']]){
     edit(k,value);tap('Agree');a.equal(json(agreement()),originalAgents);
     tap('ResetAgents');a.notEqual(val(k),value)
   }
   edit('Left','concept Flight = Badge & Trained\nconcept Day = Flight & Morning');
   edit('Right','concept Flight = Proof & Dawn\nconcept Day = Proof & Course & Dawn');
   edit('Align','Proof = Badge\nCourse = Trained\nDawn = Morning');
   tap('Agree');a.equal(agreement().common.length,1);a.equal(agreement().result.conflicts.length,1);
   a.equal(snapshot(),immutable);tap('Example');a.equal(json(agreement()),originalAgents);
   tap('LeftFrom');a.match(val('Left'),/IsQualified/);a.equal(val('Align'),'');
   const leftDraft=val('Left');await load('agreement.json',agreementData);a.equal(val('Left'),leftDraft);
   tap('ResetAgents');
   tap('RightFrom');a.match(val('Right'),/IsDayPass/);tap('ResetAgents');
   a.equal(snapshot(),immutable);a.equal(json(agreement()),originalAgents);
   console.log('Agent alignment, ambiguous maps, incomplete agreements, independent revisions, local dictionary imports and protocol replay passed.');

   activate('concept11');click('kRoutes11');initial=isolated();
   const routes=get('conceptDoc11');
   $('kSource11').value=routes.base+'\nunfinished';$('kSource11').fire('input');
   activate('ontology12');tap('Import');a.equal(snapshot(),immutable);
   activate('concept11');click('kReset11');activate('ontology12');tap('Import');verify(routes.base);
   a(doc().defs.length>=5);a(!doc().csv);a.equal(routes.defs[0].params.length,1);
   const imported=snapshot();await load('routes.concepts.txt',routes.text);a.equal(snapshot(),imported);
   await load('routes.audit.json',json(get('Concept11').audit(routes)));a.equal(snapshot(),imported);
   tap('Undo');tap('Undo');a.equal(snapshot(),imported);
   tap('Undo');access();tap('Redo');verify(routes.base);
   activate('studio10');const stage=valFromStudio();
   function valFromStudio(){return $('sSource10').value}
   $('sSource10').value=stage+'\nunfinished';$('sSource10').fire('input');
   activate('ontology12');tap('Studio');verify(routes.base);a.equal(valFromStudio(),stage+'\nunfinished');
   tap('ToStudio');verify(routes.base);a.equal(valFromStudio(),stage+'\nunfinished');
   activate('studio10');click('sReset10');activate('ontology12');tap('Studio');verify(stage);
   tap('Access');access();tap('ToStudio');a.equal(which(),'studio10');
   same(S.parse(valFromStudio()),S.parse(D.access));
   click('sUndo10');activate('ontology12');access();
   console.log('Twenty simulated tabs, specialised Concepts imports, independent Studio snapshots and protected draft states passed.');
 }
 // 0.13. Simulated DOM and file picker, actual program, observations and graphics.
 {
   const R=get('Relay13'),G=get('Ground13'),D=get('Dialogue13'),T=get('Stream13'),O=get('Ontology12');
   const el=k=>$('y'+k),tap=k=>click('y'+k),shown=k=>n('y'+k)+diag('y'+k),msg=()=>diag('yStatus');
   const doc=()=>get('groundDoc13'),relay=()=>get('relayDoc13');
   const json=x=>JSON.stringify(x),clone=x=>JSON.parse(json(x));
   const same=(x,y,why)=>a.equal(json(x),json(y),why),edit=(k,v)=>{el(k).value=v;el(k).fire('input')};
   const disabled=(...ks)=>{for(const k of ks)a(el(k).disabled,'Expected disabled '+k)};
   const enabled=(...ks)=>{for(const k of ks)a(!el(k).disabled,'Expected enabled '+k)};
   const isolated=()=>[state(),...['contextDoc6','worldDoc7','ensDoc8','auditDoc9','studioDoc10','conceptDoc11','ontologyDoc12'].map(x=>get(x+'.text'))];
   const initial=isolated(),position=()=>json([relay()?.actions||null,doc().csv,doc().book,doc().rounds.map(t=>t.action)]);
   const view=k=>{
     tap(k);
     for(const x of ['Lab','Channels','Learn','History','Words','Records'])a.equal(el('View'+x).hidden,x!==k,k+' / '+x)
   };
   function stable(){
     a.equal(which(),'ground13');a($('menus').hidden);a($('message').hidden);a($('warning6').hidden);
     same(isolated(),initial,'Grounding changed a separate workspace');
     const x=doc();
     a.equal(el('Data').value.trim(),x.csv);a.equal(x.current.batch,x.rounds.at(-1).batch);
     same(T.parse(x.csv).rows,x.rows);
     if(relay())a.equal(relay().data.csv,x.csv);
     for(const t of x.rounds){
       same(t.fitIDs,t.left.origin);same(t.fitIDs,t.right.origin);same(t.fitIDs,t.match.ids);
       a(t.tests.every(k=>!t.fitIDs.includes(k)));
       if(t.certified)a(t.ready&&!t.failure&&t.version&&x.book[t.version-1].name===t.label)
     }
     for(const k of ['Summary','Status','Device','Plans','Gates','Mappings','Origin','Proposal','Induction','Left','Right','Contest','Proof','Dictionary','Diagnosis','Timeline','Exceptions','Game','ToLeft','ToRight','Old','Table']){
       a.doesNotMatch(shown(k),/\b(?:NaN|Infinity|undefined)\b|<img\b|<script\b|onerror=/i,k)
     }
   }
   async function save(k,pattern){
     blob=null;downloadFile='';tap(k);a(blob,'No download '+k+' / '+msg());a.match(downloadFile,pattern);
     const text=await blob.text();a(text.length);return text
   }
   const load=(name,body)=>{
     el('File').files=[{name,size:Buffer.byteLength(body),text:async()=>body}];
     return el('File').fire('change')
   };
   function late(){
     let send;
     const pending=new Promise(resolve=>{send=resolve});
     el('File').files=[{name:'delayed.csv',size:900,text:async()=>pending}];
     const done=el('File').fire('change');return async body=>{send(body);await done}
   }
   activate('ground13');stable();view('Lab');
   const passive=position(),source=doc().csv;
   same(doc().snapshot,R.start().data.snapshot);
   a.equal(doc().current.match.count,4);a.equal(doc().current.left.consistent,78);a(!el('Hands').hidden);
   a.match(shown('Summary'),/78/);a.match(shown('Summary'),/4/);
   a.match(shown('Mappings'),/possible/i);
   a.equal(doc().rows.length,4);a.equal(doc().current.match.status,'ambiguous');
   a.equal(doc().current.gate.grounded,0);a.equal(doc().current.left.status,'ambiguous');
   a.equal(doc().dictionary,null);a.match(shown('Device'),/<svg\b/);
   disabled('Undo','Redo','Send','Text','Diagram','Signs','Key');
   enabled('Next','Resolve','Observe','Verify','Save','CSVSave');
   tap('Verify');a.match(msg(),/Verified 4 rows/);a.equal(position(),passive);
   const desired=clone(doc().current.plan.controls);
   tap('Next');stable();a.equal(doc().rows.length,5);same(doc().rows.at(-1).controls,desired);a.equal(doc().rows.at(-1).kind,'probe');
   a.equal(relay().plans.length,1);a.equal(relay().plans[0].id,'E5');
   const afterOne=position();tap('Undo');a.equal(position(),passive);enabled('Redo');tap('Redo');a.equal(position(),afterOne);
   tap('Undo');const change=shown('Settings');tap('Lamp');a.notEqual(shown('Settings'),change);a.equal(position(),passive);
   tap('Observe');stable();a.equal(doc().rows.length,5);a.equal(relay().actions.at(-1).type,'manual');disabled('Redo');
   a.equal(doc().rows.at(-1).kind,'probe');
   tap('Start');stable();a.equal(position(),passive);
   tap('Resolve');stable();a(relay().closed);a.equal(doc().rows.length,16);a.equal(doc().book.length,1);
   a.equal(doc().current.action,'invent');a.equal(doc().current.tests.length,4);a.equal(doc().current.left.consistent,1);
   a.equal(doc().current.gate.grounded,8);a.equal(doc().current.match.count,1);
   const firstCSV=doc().csv;
   disabled('Next','Resolve');a(el('Hands').hidden);enabled('Change','Wire','Return','Send','Text','Diagram','Signs','Key');
   view('Channels');a.match(shown('Gates'),/Lamp/);a.match(shown('Mappings'),/U/);
   choose('yChannel',0);const channel=shown('Origin');choose('yChannel',3);a.notEqual(channel,shown('Origin'));
   view('Learn');a.match(shown('Contest'),/Shared/);a.match(shown('Contest'),/One sensor/);
   view('Lab');tap('Change');a.equal(relay().regime,2);tap('Resolve');stable();
   a.equal(doc().current.action,'revise');a.equal(doc().current.prior.errors,1);
   a.equal(doc().current.change.added.length,1);a.equal(doc().current.change.lost.length,0);
   tap('Wire');a.equal(relay().regime,3);tap('Resolve');stable();
   a.equal(doc().current.action,'remap');a.equal(doc().current.oldMap.errors,12);a.equal(doc().current.prior.errors,0);
   const automatic=position(),evolved=doc(),fullCSV=evolved.csv;
   a.equal(evolved.rows.length,48);a.equal(evolved.book.length,2);same(evolved.rounds.map(x=>x.action),['invent','revise','remap']);
   same(evolved.rounds.map(x=>x.proof.reserved),[4,3,3]);a.equal(relay().plans.length,26);
   tap('Return');a.equal(relay().regime,1);tap('Resolve');stable();
   a.equal(doc().current.action,'reinstate');a.equal(doc().book.length,2);a.equal(doc().current.version,1);
   tap('Start');tap('Auto');stable();a.equal(position(),automatic);
   console.log('Passive records, chosen and automatic probes, history, reserved tests, a changed rule, sensor swap and reinstatement passed.');
   view('Words');
   const tariffs=[];
   for(const count of [1,3,8,32]){
     choose('yUses',count);a.equal(position(),automatic);
     const x=D.play(evolved.meta,evolved.rounds,evolved.book,count);
     same(x.timeline.map(t=>t.choice),count===1?['spell','spell','spell']:['teach','teach','repair']);
     tariffs.push(shown('Game'));a(shown('Game').includes(x.saved+' bytes saved'));
     a.match(shown('Game'),count===1?/spell/i:/repair/i)
   }
   a.equal(new Set(tariffs).size,4);
   choose('yUses',8);a.equal(shown('Game'),tariffs[2]);a.equal(evolved.dialogue.saved,459);
   const right=shown('ToRight');choose('yBatch',0);a.notEqual(right,shown('ToRight'));a.equal(position(),automatic);
   disabled('Change','Wire','Return','Next','Resolve');a(el('Hands').hidden);
   tap('Wire');a.equal(position(),automatic);a.match(shown('Trial'),/E16/);
   choose('yBatch',2);a.equal(shown('ToRight'),right);stable();a.match(shown('Trial'),/E48/);
   view('History');a.match(shown('Timeline'),/revise/i);a.match(shown('Timeline'),/remap/i);
   const text=await save('Text',/\.txt$/),svg=await save('Diagram',/\.svg$/),key=await save('Key',/\.json$/),signs=await save('Signs',/\.svg$/);
   checkSnapshot('Grounded ontology',svg);checkSnapshot('Grounded symbols',signs);
   a.doesNotMatch(signs,/<text\b|metadata|<script\b/);a.equal(text.trim(),evolved.dictionary.text);
   const dict=O.read(text);same(dict.defs,evolved.dictionary.defs);
   a.equal(O.fromDrawing(svg).text,dict.text);a.equal(O.fromDrawing(signs,JSON.parse(key)).text,dict.text);
   const record=await save('Save',/\.json$/),emitted=await save('CSVSave',/\.csv$/);
   a.equal(emitted.trim(),fullCSV);same(JSON.parse(record),relay().snapshot);
   tap('Verify');a.match(msg(),/Verified 48 rows/);stable();a.equal(position(),automatic);
   view('Records');tap('Replay');a.match(msg(),/Verified 48 rows/);stable();a.equal(position(),automatic);
   tap('Passive');stable();a.equal(doc().current.gate.grounded,0);a.equal(doc().book.length,0);
   a.equal(doc().rows.length,16);a.equal(doc().current.left.status,'unique');a.equal(doc().current.match.count,1);
   a(doc().current.gate.channels.every(x=>x.status==='untested'));
   tap('Conflict');stable();a.equal(doc().current.left.status,'conflict');a.match(shown('Left'),/E1 and E5/);a.equal(doc().book.length,0);a(!doc().current.certified);
   tap('Fault');stable();a(doc().current.failure);a.equal(doc().current.action,'quarantine');a(!doc().current.certified);
   a.match(shown('Proof'),/quarantined/i);disabled('Send','Text','Diagram','Key','Signs');
   const custom='batch,kind,control.Pulse,left.Echo,right.Signal,outcome\n1,see,0,0,1,0';
   await load('one.csv',custom);stable();a.equal(doc().current.left.status,'insufficient');a.equal(doc().dictionary,null);
   await load('one.csv',custom+'\n1,probe,1,1,0,1');stable();
   a.equal(doc().current.action,'invent');a.equal(doc().current.tests.length,0);a.equal(doc().current.gate.grounded,2);
   a.equal(doc().current.match.map.Signal.inverted,true);a.match(shown('Left'),/Echo/);a.match(shown('Dictionary'),/Pulse/);
   a.equal(doc().dictionary.comparisons,2);tap('Verify');a.match(msg(),/Verified 2 rows/);
   await load('history.json',record);stable();a.equal(position(),automatic);a(relay().closed);
   await load('training.csv',firstCSV);stable();a.equal(relay(),null);a.equal(doc().csv,firstCSV);
   const imported=position();disabled('Next','Resolve','Change','Return','Wire');a(el('Hands').hidden);
   const audit=await save('Save',/\.json$/);
   same(JSON.parse(audit),doc().snapshot);
   view('Records');
   const parts=fullCSV.split('\n'),later=parts.slice(17).join('\n');
   edit('Extra',parts[1]);tap('Append');a.equal(position(),imported);a(msg());disabled('Undo','Redo');
   tap('Discard');a.equal(el('Extra').value,'');
   edit('Extra',later);tap('Append');stable();a.equal(doc().csv,fullCSV);a.equal(relay(),null);same(doc().snapshot,evolved.snapshot);
   tap('Undo');a.equal(position(),imported);tap('Redo');a.equal(doc().csv,fullCSV);
   tap('Start');view('Records');
   edit('Data','<img src=x onerror=alert(1)>');tap('Run');a.equal(position(),passive);a(msg());a.doesNotMatch(shown('Status'),/<script\b/);
   disabled('Undo','Redo');tap('Auto');a.equal(position(),passive);
   tap('Reset');stable();a.equal(el('Data').value,source);
   edit('Data',fullCSV);tap('Run');stable();a.equal(doc().csv,fullCSV);a.equal(relay(),null);
   await load('grounding.json',audit);stable();a.equal(position(),imported);
   const bad=JSON.parse(audit);bad.rounds[0].fitIDs.pop();
   const fake=JSON.parse(record);fake.plans[0].id='E500';
   for(const [name,s] of [['altered.json',json(bad)],['bad-actions.json',json(fake)],['bad.csv',fullCSV.replace('1,see','1,unknown')],['other.json','{}'],['truncated.json','{"format"']]){
     await load(name,s);a.equal(position(),imported);a(msg())
   }
   el('File').files=[{name:'oversized.csv',size:12000001,text:async()=>{throw Error('Oversized file read')}}];
   await el('File').fire('change');a.match(msg(),/12 MB/);a.equal(position(),imported);
   view('Records');
   let finish=late();edit('Data','unsaved newer input');await finish(fullCSV);
   a.equal(position(),imported);a.equal(el('Data').value,'unsaved newer input');tap('Reset');
   finish=late();tap('Start');await finish(fullCSV);a.equal(position(),passive);
   finish=late();await load('history.json',record);await finish(source);stable();a.equal(position(),automatic);
   console.log('Two-way dialogue costs, empirical rejections, CSV append, fresh histories, audits, altered records and late imports passed.');
   view('History');activate('ontology12');
   const prior=get('ontologyDoc12.text');$('zSource').value='pending ontology edit';$('zSource').fire('input');
   activate('ground13');tap('Send');a.equal(which(),'ground13');a.equal($('zSource').value,'pending ontology edit');
   a.equal(get('ontologyDoc12.text'),prior);activate('ontology12');click('zRestore');
   activate('ground13');tap('Send');a.equal(which(),'ontology12');a.equal(get('ontologyDoc12.text'),dict.text);
   same(get('ontologyDoc12.defs'),evolved.dictionary.defs);
   a.equal(position(),automatic);click('zUndo');a.equal(get('ontologyDoc12.text'),prior);
   activate('ground13');stable();a.equal(position(),automatic);
   console.log('All 21 simulated tabs passed. New dictionary, text and both drawings agreed. Protected Ontology drafts and cross-workspace history passed.');
 }
 {
   activate('review14');a.equal(which(),'review14')
   const el=k=>$('v'+k),tap=k=>click('v'+k),shown=k=>n('v'+k)+diag('v'+k),msg=()=>diag('vNotice');
   const doc=()=>get('reviewDoc14'),edit=(k,v)=>{el(k).value=v;el(k).fire('input')};
   const choose=id=>{el('Case').value=id;el('Case').fire('change')};
   const load=(k,name,v)=>{el(k).files=[{name,size:Buffer.byteLength(v),text:async()=>v}];return el(k).fire('change')};
   const save=async k=>{blob=null;tap(k);a(blob,'No download '+k+' / '+msg());return await blob.text()};
   const stable=()=>{
     a.equal(which(),'review14');a($('menus').hidden);a($('message').hidden);
     a.equal(doc().csv,el('CSV').value);
     for(const k of ['Stages','Reason','Concept','Decision','Witness','Alternatives','Question','Coverage','Faults','Reduction','Benchmark','Learned','Counter','Pair','Expansion','Trail']){
       a.doesNotMatch(shown(k),/\b(?:undefined|Infinity|NaN)\b|onerror=|<script/i,k)
     }
   };
   const start=doc();stable();a.equal(start.verdict.state,'provisional');a(el('Send').disabled);
   for(const k of ['Proposal','Why','Checks','Guards','Forms','Data']){
     tap(k);a.equal(el('View'+k).hidden,false)
   }
   const txt=await save('Text'),pic=await save('SVG');
   await load('Drawing','gate.svg',pic);a.match(shown('Comparison'),/match/);
   await load('Drawing','gate.txt',txt.replace('11=0','11=1'));a.match(shown('Comparison'),/Different/);
   tap('Next');stable();a.equal(doc().rows.length,32);
   tap('Next');stable();a.equal(doc().verdict.state,'adopt');a(!el('Send').disabled);
   const complete=doc(),record=await save('Save'),csv=await save('Export');a.equal(csv.trim(),complete.csv);
   const ontology=await save('Dictionary');a.match(ontology,/PariProposed/);checkSnapshot('expanded',await save('Diagram'));
   tap('Undo');a.equal(doc().rows.length,32);tap('Redo');a.equal(doc().rows.length,48);
   tap('Start');a.equal(doc().csv,start.csv);tap('All');a.equal(doc().csv,complete.csv);
   tap('Verify');a.match(msg(),/Replayed/);
   choose('hidden');stable();a.equal(doc().discovery.diagnosis,'hidden');tap('Measure');a.equal(doc().discovery.diagnosis,'extra');tap('All');stable();
   choose('twins');stable();tap('Separate');a(doc().discovery.previous.matched);tap('All');a(doc().verdict.certified);
   for(const [id,st] of [['wind','adopt'],['split','adopt'],['cut','adopt'],['move','quarantine'],['copy','withheld'],['late','quarantine'],['plain','retain'],['beyond','withheld']]){
     choose(id);tap('All');stable();a.equal(doc().verdict.state,st,id);a.equal(el('Send').disabled,!doc().verdict.certified);
     if(id==='cut'){
       await load('Drawing','boundary.svg',await save('SVG'));a.match(shown('Comparison'),/match/);
       const q=await save('Text');await load('Drawing','cut.txt',q.replace('30','31'));a.match(shown('Comparison'),/Different/)
     }
   }
   await load('File','earlier.json',JSON.stringify(start.origin.snapshot));stable();a.equal(doc().csv,start.csv);
   edit('Extra',complete.csv.split('\n').slice(17).join('\n'));tap('Append');stable();a.equal(doc().verdict.state,'adopt');
   edit('CSV','bad');tap('Run');a.match(msg(),/phase/);tap('Verify');a.match(msg(),/restore/);tap('Restore');stable();
   edit('CSV',start.csv);tap('Run');stable();a.equal(doc().origin,null);
   edit('Extra',start.csv.split('\n')[1]);tap('Append');a.match(msg(),/unique/);tap('Discard');
   const changed=JSON.parse(record);changed.verdict.certified=false;
   await load('File','bad.json',JSON.stringify(changed));a.match(msg(),/differs/);a(!doc().verdict.certified);
   await load('File','old.csv',start.origin.snapshot.csv);a.equal(doc().prior.action,'quarantine');
   await load('File','source.csv',csv);stable();a.equal(doc().origin,null);
   await load('File','review.json',record);stable();a.equal(doc().prior.action,'quarantine');
   let ready;el('File').files=[{name:'old.csv',size:500,text:()=>new Promise(r=>ready=r)}];
   const pending=el('File').fire('change');choose('plain');ready(csv);await pending;a.equal(doc().discovery.diagnosis,'retain');
   tap('Use');stable();a(doc().prior);a.equal(doc().prior.batch,get('groundDoc13.current.batch'));
   choose('odd');tap('All');const target=doc().discovery.proposal.proof.dict.text;tap('Send');a.equal(which(),'ontology12');a.equal(get('ontologyDoc12.text'),target);
   activate('review14');stable();a.equal(doc().csv,complete.csv);
   console.log('All 22 simulated tabs passed. Tested review stages, probes, guard reports, chart and text comparisons, drafts, late reads, earlier audits, rollback, local installation and replay.');
 }
 {
   activate('frame15');a.equal(which(),'frame15');
   const el=k=>$('f'+k),tap=k=>click('f'+k),shown=k=>n('f'+k)+diag('f'+k),msg=()=>diag('fNotice');
   const doc=()=>get('frameDoc15'),edit=(k,v)=>{el(k).value=v;el(k).fire('input')};
   const choose=id=>{el('Case').value=id;el('Case').fire('change')};
   const load=(k,name,v)=>{el(k).files=[{name,size:Buffer.byteLength(v),text:async()=>v}];return el(k).fire('change')};
   const save=async k=>{blob=null;tap(k);a(blob,'No download '+k+' / '+msg());return await blob.text()};
   const stable=()=>{
     a.equal(which(),'frame15');a($('menus').hidden);a($('message').hidden);a.equal(el('CSV').value,doc().csv);
     for(const k of ['Picture','Layout','Rule','Judgment','Ranked','Ablate','Scope','Loss','Axes','Cells','Panels','Reason','Counts','Earlier','FormSummary','Trace','Stages','Predicted','Alternative']){
       a.doesNotMatch(shown(k),/\b(?:undefined|Infinity|NaN)\b|onerror=|<script/i,k)
     }
   };
   stable();const initial=doc();a.equal(doc().verdict.state,'provisional');
   for(const k of ['Model','Search','Map','Tests','Forms','Data']){tap(k);a(!el('View'+k).hidden)}
   tap('Model');tap('Tree');a.match(shown('Picture'),/TREE/);tap('Matrix');a.match(shown('Picture'),/MATRIX/);
   el('Query').value='1,7,8';tap('Predict');a.match(shown('Predicted'),/predicts 1 /);
   el('Query').value='1,8,12';tap('Predict');a.match(shown('Predicted'),/1\/4/);
   el('Query').value='junk';tap('Predict');a.equal(shown('Predicted'),'');
   tap('Next');stable();tap('Next');a(!doc().verdict.accepted);tap('Next');stable();a(doc().verdict.accepted);
   const b=doc(),record=await save('Save'),acc=await save('Accepted'),csv=await save('Export');a.equal(csv.trim(),b.csv);
   const pic=await save('SaveMatrix'),tree=await save('SaveTree'),words=await save('Text');
   for(const z of [pic,tree,words]){
     await load('Drawing','any.txt',z);a.match(shown('Comparison'),/4 of 4/);
     a.equal(await save('Convert'),pic);a.equal(await save('Branch'),tree);a.equal(await save('Words'),words)
   }
   edit('Source',words.replace('1/4','3/4'));tap('Read');a.match(shown('Comparison'),/3 of 4/);
   edit('Source','bad');tap('Read');a(el('Convert').disabled);tap('Undo');a.equal(doc().csv,b.csv);tap('Reset');
   tap('Undo');a(!doc().verdict.accepted);tap('Redo');a(doc().verdict.accepted);
   el('Phase').value='check';el('Phase').fire('change');a.match(shown('Counts'),/S65/);
   el('Rival').value='F4';el('Rival').fire('change');a.match(shown('Alternative'),/feasible/);
   tap('Start');a.equal(doc().csv,initial.csv);tap('All');a.equal(doc().csv,b.csv);tap('Verify');a.match(msg(),/Reproduced/);
   choose('twins');tap('Next');stable();a(!el('Probe').hidden);tap('Probe');a.equal(doc().manifest.probe.id,'S13');tap('All');a.equal(doc().verdict.state,'extend');
   choose('shift');tap('All');a.equal(doc().verdict.state,'quarantine');a(el('Accepted').disabled);tap('Reopen');a.equal(doc().manifest.generation,2);tap('All');a.equal(doc().verdict.state,'retain');
   for(const id of ['joint','time','space','context','dimmer','chance','retain','copied','prior']){
     choose(id);tap('All');stable();a.equal(doc().verdict.accepted,id!=='copied',id+msg());
   }
   tap('Use');stable();a(doc().origin);a(!doc().verdict.accepted);
   await load('File','prior.json',JSON.stringify(get('reviewDoc14.snapshot')));stable();a(doc().origin);
   await load('File','x.csv',initial.csv);stable();
   edit('Extra',b.csv.split('\n').slice(33,65).join('\n'));tap('Append');a.equal(doc().rows.length,64);
   edit('Extra',b.csv.split('\n').slice(65).join('\n'));tap('Append');a.equal(doc().csv,b.csv);
   edit('CSV','bad');tap('Run');a.match(msg(),/phase/);tap('Verify');a.match(msg(),/restore/);tap('Restore');stable();
   edit('CSV',initial.csv);tap('Run');stable();a(!doc().verdict.accepted);
   const changed=JSON.parse(acc);changed.scope.exact=true;
   await load('File','bad.json',JSON.stringify(changed));a.match(msg(),/disagrees/);a(!doc().verdict.accepted);
   await load('File','accepted.json',acc);stable();a(doc().verdict.accepted);
   await load('File','review.json',record);stable();a.equal(doc().csv,b.csv);
   let ready;el('File').files=[{name:'stale.csv',size:500,text:()=>new Promise(r=>ready=r)}];const pending=el('File').fire('change');choose('chance');ready(csv);await pending;a.equal(doc().meta.channels.length,0);
   console.log('All 23 simulated tabs passed, including comparison, queries, alternative forms, provenance, later panels, guard failures, tied readings, reversal, recovery and replay.')
 }
 {
   activate('frame16');a.equal(which(),'frame16');
   const el=k=>$('u'+k),tap=k=>click('u'+k),shown=k=>n('u'+k)+diag('u'+k),msg=()=>diag('uNotice');
   const doc=()=>get('frameDoc16'),edit=(k,v)=>{el(k).value=v;el(k).fire('input')};
   const choose=(k,id)=>{el(k).value=id;el(k).fire('change')};
   const load=(k,name,v)=>{el(k).files=[{name,size:Buffer.byteLength(v),text:async()=>v}];return el(k).fire('change')};
   const save=async k=>{blob=null;tap(k);a(blob,'Missing download '+k+' / '+msg());return await blob.text()};
   function inspect(){
     a.equal(which(),'frame16');a($('menus').hidden);a($('message').hidden);
     for(const k of ['Picture','Rule','Word','Verdict','Ranks','Candidate','Detail','Weights','Witness','Transfer','Judges','AllRules','Roles','Translate','Union','ReceiptRows','Decision','Metrics','Forecasts','Stages','Predicted','Decoded']){
       a(shown(k).length,k+' empty');a.doesNotMatch(shown(k),/\b(?:undefined|Infinity|NaN)\b|onerror=|<script/i,k)
     }
   }
   inspect();a(doc().use.passed);a.equal(doc().coin.word,'rutadedivi');
   for(const k of ['Model','Search','Aim','Agents','Tests','Forms','Data']){tap(k);a(!el('View'+k).hidden)}
   tap('Model');el('Query').value='0.5,0,11.5,0';tap('Predict');a.match(shown('Predicted'),/0\.84/);
   el('Query').value='no';tap('Predict');a.equal(shown('Predicted'),'');
   const full=await save('Save'),p=await save('ExportP'),m=await save('ExportM');
   tap('Lock');a(!doc().complete);inspect();tap('All');a.equal(await save('Save'),full);tap('Undo');a(!doc().complete);tap('Redo');a(doc().complete);
   for(const k of ['Text','SVG','Coin','Name']){
     const z=await save(k);tap('Forms');edit('Source',z);tap('Read');a(!el('Convert').disabled);
     const compact=k==='Name'||k==='Coin';
     a.equal(await save('Words'),compact?doc().coin.word:doc().forms.text);
     a.equal(await save('Convert'),compact?doc().coin.svg:doc().forms.svg);
     await load('Drawing','form',z);a.match(msg(),/Recovered/);
   }
   edit('Source','<svg onerror="1"></svg>');tap('Read');a(el('Convert').disabled);tap('Reset');inspect();
   choose('Case','alias');inspect();a(doc().pre.test);a(!doc().validity.passed);tap('Separate');a(doc().validity.passed);
   choose('Case','drift');a(!doc().validity.passed);choose('Case','circle');choose('Context','Reversal');a(!doc().aim.passed);inspect();
   choose('Context','Archive');a(!doc().use.passed);choose('Context','Relay');choose('Case','cylinder');a(doc().use.passed);a.equal(doc().pre.preferred,'M4');
   a.match(await save('Send'),/lorutadedikivu/);choose('Trial','aligned');a.equal(doc().roles.translations[0].status,'exact');choose('Trial','drift');a.equal(doc().roles.status,'abstain');inspect();
   choose('Rival','M36');a.match(shown('Detail'),/cylinder/);tap('Verify');a.match(msg(),/Reproduced/);
   await load('File','x.json',full);a.equal(await save('Save'),full);
   const bad=JSON.parse(full);bad.aim.winner.weights[0]=4;await load('File','bad.json',JSON.stringify(bad));a.match(msg(),/differs/);
   edit('Measures','abc');tap('Run');a.equal(el('Measures').value,'abc');tap('Lock');a(doc().complete);tap('Restore');
   tap('Lock');inspect();a(el('All').disabled);const later=z=>z.split('\n').filter(s=>/,(check|repeat),/.test(s)).join('\n');
   edit('LateM',later(m));edit('LateP',later(p));tap('Append');a.equal(await save('Save'),full);
   edit('Measures',m);edit('Preferences',p);tap('Run');a.equal(await save('Save'),full);
   console.log('Primitives tab, all seven views, complete and compact readers, SVG and text exports, frozen plan, append, receipt negotiation, refusals, edit guards, replay and undo passed.');
 }
 {
   activate('frame17');a.equal(which(),'frame17');
   const el=k=>$('k'+k),tap=k=>click('k'+k),shown=k=>n('k'+k)+diag('k'+k),msg=()=>diag('kNotice');
   const doc=()=>get('frameDoc17'),edit=(k,v)=>{el(k).value=v;el(k).fire('input')};
   const choose=(k,id)=>{el(k).value=id;el(k).fire('change')};
   const load=(k,name,v)=>{el(k).files=[{name,size:Buffer.byteLength(v),text:async()=>v}];return el(k).fire('change')};
   const save=async k=>{blob=null;tap(k);a(blob,'Missing download '+k+' / '+msg());return await blob.text()};
   function inspect(){
     a.equal(which(),'frame17');a($('menus').hidden);a($('message').hidden);
     for(const k of ['Picture','Rule','Vote','Rank','Reports','Graph','Edges','Minimal','Hidden','Peer','Worlds','Premises','Probe','History','Matched','Pairs','Panels','Change','Ranked','Trace','Stages','Decoded','Extend','SweepLog','RepsLog']){
       a(shown(k).length,k+' empty');a.doesNotMatch(shown(k),/\b(?:undefined|Infinity|NaN)\b|onerror=|<script/i,k)
     }
   }
   inspect();a.equal(doc().x.result,1);a.match(shown('Vote'),/3 yes, 1 no/);
   for(const k of ['Model','Links','Proof','Cause','Bias','Tests','Forms','Data']){tap(k);a(!el('View'+k).hidden)}
   tap('Why');a(!el('ViewProof').hidden);tap('Inspect');a(!el('ViewLinks').hidden);tap('Validation');a(!el('ViewTests').hidden);
   const saved=await save('Save'),csv=await save('Export'),drawing=await save('SVG'),words=await save('Text');
   const late=csv.trim().split('\n').filter(l=>/,(check|repeat),/.test(l)).join('\n');
   tap('Lock');a(!doc().x.complete);a.equal(doc().x.result,null);inspect();tap('All');a.equal(await save('Save'),saved);
   tap('Undo');a(!doc().x.complete);edit('Extra',late);tap('Append');a.equal(await save('Save'),saved);
   tap('Forms');edit('Source',drawing);tap('Read');a.equal(await save('Words'),words);
   await load('Drawing','x.txt',words);a.equal(await save('Convert'),drawing);
   edit('Source','<svg onerror="1"></svg>');tap('Read');a(el('Convert').disabled);tap('Reset');inspect();
   tap('Cause');a.equal(doc().causal.n,4);tap('Zero');a.equal(doc().causal.n,2);tap('One');a.equal(doc().causal.status,'refuted');
   choose('Scenario','challenge');a.deepEqual(Array.from(doc().causal.necessary),['same0','same1']);tap('Zero');
   a.equal(doc().causal.status,'conflict');inspect();a.equal(el('Drop').value,'same1');tap('Withdraw');a.equal(doc().causal.status,'refuted');
   a.equal(doc().causal.history.length,2);const updated=await save('Save');tap('Undo');a.equal(doc().causal.status,'conflict');tap('Redo');a.equal(await save('Save'),updated);
   choose('Scenario','clash');a(el('Withdraw').disabled);inspect();edit('CJSON','xxx');tap('ApplyCause');a.equal(doc().causal.status,'conflict');tap('RestoreCause');
   tap('Bias');tap('Control');a.equal(doc().bias.weight,0);tap('Relay');a(doc().bias.switched);tap('From');a.equal(doc().bias.context,get('frameDoc16').aim.context);
   await load('File','x.primitives.json',get('JSON.stringify(Cases16.run("cylinder","Relay"))'));a(doc().bias.switched);
   tap('Sweep');a.equal(JSON.parse(await save('SweepSave')).standard.n,66);tap('Reps');a.equal(JSON.parse(await save('RepsSave')).passed,14);
   choose('Case','hidden');a.equal(doc().x.result,null);choose('Case','echo');choose('Price','6');a(!doc().x.passed);choose('Price','4');a(doc().x.passed);
   tap('Shift');a(!doc().x.passed);tap('Revise');a(doc().revision);a.equal(doc().revision.from,'K37');a.equal(doc().revision.to,'K41');a.equal(doc().x.panels[3].actual.defer,96);
   const next=await save('Save');tap('Lock');a(!doc().x.complete);
   const extra=JSON.parse(next).input.csv.trim().split('\n').filter(l=>/,(check|repeat),/.test(l)).join('\n');
   edit('Extra',extra);tap('Append');a.equal(await save('Save'),next);tap('Verify');a.match(msg(),/Reproduced/);
   await load('File','audit.json',saved);a.equal(await save('Save'),saved);
   const bad=JSON.parse(saved);bad.x.result=0;await load('File','edit.json',JSON.stringify(bad));a.match(msg(),/disagree/);
   edit('CSV','invalid');tap('Run');tap('Lock');a(doc().x.complete);tap('Restore');edit('CSV',csv);tap('Run');a.equal(await save('Save'),saved);inspect();
   console.log('Knowledge tab passed. Eight views, rule recovery, matched spellings, causal challenges, withdrawals, fresh simulations, report revision, replay and undo checked on simulated controls.');
 }
 {
   activate('frame18');a.equal(which(),'frame18');
   const el=k=>$('j'+k),tap=k=>click('j'+k),shown=k=>n('j'+k)+diag('j'+k),msg=()=>diag('jNotice');
   const doc=()=>get('frameDoc18'),edit=(k,v)=>{el(k).value=v;el(k).fire('input')};
   const choose=(k,id)=>{el(k).value=id;el(k).fire('change')};
   const load=(k,name,v)=>{el(k).files=[{name,size:Buffer.byteLength(v),text:async()=>v}];return el(k).fire('change')};
   const save=async k=>{blob=null;tap(k);a(blob,'Missing download '+k+' / '+msg());return await blob.text()};
   function inspect(){
     a.equal(which(),'frame18');a($('menus').hidden);a($('message').hidden);
     for(const k of ['Stages','Picture','Rule','Answer','Branches','Pair','Distinction','Laws','Ranked','Axes','Costs','Licences','Reasons','Possible','Assumptions','Base','Paths','Cycles','Systems','Barrier','Witness','Extend','Plan','History','Panels','Probe','Trace','Decoded']){
       a(shown(k).length,k+' empty');a.doesNotMatch(shown(k),/\b(?:undefined|Infinity|NaN)\b|onerror=|<script/i,k)
     }
   }
   inspect();a.equal(doc().x.answer,'N');
   for(const k of ['Model','Logics','Warrant','Grounds','Limits','Tests','Forms','Data']){tap(k);a(!el('View'+k).hidden)}
   tap('Why');a(!el('ViewWarrant').hidden);
   const saved=await save('Save'),csv=await save('Export'),drawing=await save('SVG'),words=await save('Text');
   const late=csv.trim().split('\n').filter(l=>/,(check|repeat),/.test(l)).join('\n');
   tap('Freeze');a(!doc().x.complete);inspect();tap('All');a.equal(await save('Save'),saved);
   tap('Undo');a(!doc().x.complete);edit('Extra',late);tap('Append');a.equal(await save('Save'),saved);
   tap('Forms');edit('Source',drawing);tap('Read');a.equal(await save('Words'),words);
   await load('Drawing','x.txt',words);a.equal(await save('Convert'),drawing);
   edit('Source','<svg onerror="1"></svg>');tap('Read');a(el('Convert').disabled);tap('Reset');inspect();
   tap('Switch');a.equal(doc().x.answer,'T');a.equal(doc().free.yes,8);tap('Swap');a.equal(el('Left').value,'L03');choose('Left','L11');choose('Right','L12');a.match(shown('Distinction'),/Equivalent for every formula/);a.match(shown('Distinction'),/Distinguishable/);a.match(shown('Probe'),/More cases/);
   choose('Price','8');a.equal(doc().input.price,8);choose('Lens','record');edit('Formula','P&!P');edit('P','B');tap('ApplyQuery');a.equal(doc().x.answer,'B');
   tap('Free');a.equal(doc().boundary.n,8);tap('Based');inspect();
   for(const k of ['routes','alternative','cycle','self','anchored','open','regress','finite','blocked']){choose('Graph',k);inspect()}
   const g=el('GJSON').value;edit('GJSON','{}');tap('ApplyG');tap('Switch');a.equal(doc().input.lens,'record');tap('RestoreG');edit('GJSON',g);tap('ApplyG');inspect();
   choose('Experiment','sealed');a.equal(doc().boundary.status,'barrier');tap('Allow');a.equal(doc().boundary.depth,2);tap('Zero');tap('One');a.equal(doc().boundary.answer,1);inspect();
   const settled=await save('Save');tap('Undo');a.equal(doc().boundary.answer,null);tap('Redo');a.equal(await save('Save'),settled);
   choose('Experiment','budget');tap('Fund');a.equal(doc().boundary.status,'discoverable');
   choose('Experiment','irreducible');a(doc().boundary.locked);tap('Read0');inspect();
   tap('From');a(doc().boundary.bridge,msg());const kept=doc().boundary.bridge.keep;tap('Toggle');a.notEqual(doc().boundary.bridge.keep,kept);inspect();
   edit('BJSON',el('BJSON').value);tap('ApplyB');inspect();
   choose('Case','reverse');a.equal(doc().x.assumptions.violations.length,82);a.equal(doc().x.answer,'?');inspect();
   choose('Case','silence');a(!doc().x.passed);a(doc().warrant.report.grounded);inspect();
   tap('Example');a.equal(doc().x.plan.best.length,18);a(!doc().x.complete);
   const ch=el('Challenge').value;edit('Challenge',ch.replace('???,?','000,F'));tap('Collect');a.equal(doc().history.length,1,msg());a(el('Lens').disabled);tap('All');a(doc().x.complete);inspect();
   tap('Verify');a.match(msg(),/Rebuilt/);await load('File','audit.json',saved);a.equal(await save('Save'),saved);
   const bad=JSON.parse(saved);bad.x.answer='T';await load('File','edit.json',JSON.stringify(bad));a.match(msg(),/mismatch/);
   edit('CSV','invalid');tap('Run');tap('Freeze');a(doc().x.complete);tap('Restore');edit('CSV',csv);tap('Run');a.equal(await save('Save'),saved);inspect();
   console.log('Foundations tab passed. All eight views, editing, tied tests, rival standards, proof routes, limits, Knowledge import, recovery, replay and undo exercised with simulated controls.');
 }
 {
   activate('frame19');a.equal(which(),'frame19');
   const el=k=>$('z19'+k),tap=k=>click('z19'+k),shown=k=>n('z19'+k)+diag('z19'+k),msg=()=>diag('z19Notice');
   const doc=()=>get('frameDoc19'),edit=(k,v)=>{el(k).value=v;el(k).fire('input')};
   const choose=(k,id)=>{el(k).value=id;el(k).fire('change')};
   const load=(k,name,v)=>{el(k).files=[{name,size:Buffer.byteLength(v),text:async()=>v}];return el(k).fire('change')};
   const save=async k=>{blob=null;tap(k);a(blob,'Missing download '+k+' / '+msg());return await blob.text()};
   function inspect(){
     a.equal(which(),'frame19');a($('menus').hidden);a($('message').hidden);
     for(const k of ['Stages','Picture','Wording','Finding','Contrast','Closure','Worlds','Branches','Mutate','Change','Admit','Agreement','Table','Paths','Repairs','Verdict','Levels','Local','Global','Contract','Programs','Limits','Express','Classes','Information','Decoded','History','Raw','ScopeNote']){
       a(shown(k).length,k+' empty');a.doesNotMatch(shown(k),/\b(?:undefined|Infinity|NaN)\b|onerror=|<script/i,k)
     }
   }
   inspect();a.equal(doc().proof.status,'gap');a.equal(doc().proof.meta.status,'proved');
   for(const k of ['Home','Proof','Attack','Audit','Reflect','Diagonal','Language','Forms','Record']){tap(k);a(!el('View'+k).hidden)}
   const saved=await save('Save'),drawing=await save('SVG'),words=await save('Text');
   tap('Edit');edit('Source',drawing);tap('Read');a.equal(await save('Words'),words);
   await load('Drawing','x.txt',words);a.equal(await save('Convert'),drawing);
   edit('Source','<svg onerror="1"></svg>');tap('Read');a(el('Convert').disabled);tap('Reset');inspect();
   edit('Source',words.replace('facts none','facts A'));tap('Read');tap('Apply');a(doc().proof.derived,msg());tap('Undo');a.equal(await save('Save'),saved);
   for(const k of ['independent','proved','denied','conflict','invalid','limited','cycle','deep']){choose('Example',k);inspect()}
   a.equal(doc().proof.meta.branches.length,4);tap('Investigate');a(!el('ViewProof').hidden);tap('Hide');a(doc().language.expressible);
   tap('Challenge');a(!el('ViewAttack').hidden);tap('Direct');a(doc().proof.derived);tap('Send');a.equal(doc().audit.status,'unsafe');el('SourceChoice').value='Master';tap('Trust');a.equal(doc().audit.status,'conditional',msg());
   el('SourceChoice').value='Master';tap('Untrust');a.equal(doc().audit.status,'unsafe');tap('Beginning');a.equal(doc().history.length,0);
   tap('ViewBlind');a(!doc().language.expressible);tap('Extend');a(doc().language.expressible,msg());inspect();
   for(const k of ['shared','trusted','audited','cycle','hidden','blind','strict','joint']){choose('Panel',k);inspect()}
   el('Group').value='0';tap('Select');a.equal(doc().audit.chosen.ids.length,1);a.equal(doc().audit.status,'unsafe');
   for(const k of ['opposed','excluded','tower','external','mutual','override','mixed','echo']){choose('Equations',k);inspect()}
   choose('Equations','external');tap('Lift');a.equal(doc().reflection.status,'open');tap('Yes');a.equal(doc().reflection.forced,1);tap('Lift');tap('No');a.equal(doc().reflection.forced,0);
   const recorded=await save('Save');tap('Undo');a.equal(doc().reflection.forced,null);tap('Redo');a.equal(await save('Save'),recorded);
   for(const k of ['partial','typed','finite','total']){choose('Policy',k);inspect();a.equal(doc().diagonal.status,k==='total'?'impossible':'unresolved')}
   for(const k of ['split','weighted','formula','sealed','settled']){choose('Scope',k);inspect()}
   tap('From');a.equal(doc().input.language.kind,'earlier',msg());a.equal(doc().language.n,get('frameDoc18').boundary.n);
   for(const id of ['A','R','S']){
     const k=id+'J',old=el(k).value;edit(k,'{}');tap('Apply'+id);tap('Lift');a.match(msg(),/pending/);tap('Restore'+id);a.equal(el(k).value,old);
     edit(k,old);tap('Apply'+id);inspect()
   }
   await load('File','a.json',get('JSON.stringify(frameDoc18)'));a.equal(doc().input.language.kind,'earlier');
   await load('File','saved.json',saved);a.equal(await save('Save'),saved);
   const bad=JSON.parse(saved);bad.proof.derived=true;await load('File','edit.json',JSON.stringify(bad));a.match(msg(),/mismatch/);
   tap('Verify');a.match(msg(),/Reproduced/);inspect();
   console.log('Self-validation tab passed. Nine views, both form readers, proof transfer, coverage checks, common errors, trust, review levels, decision contracts, expressive extensions, Foundation import, replay and undo exercised with simulated controls.');
 }
 {
   activate('frame20');a.equal(which(),'frame20');
   const el=k=>$('z20'+k),tap=k=>click('z20'+k),shown=k=>n('z20'+k)+diag('z20'+k),msg=()=>diag('z20Notice');
   const doc=()=>get('frameDoc20'),edit=(k,v)=>{el(k).value=v;el(k).fire('input')};
   const choose=(k,id)=>{el(k).value=id;el(k).fire('change')};
   const load=(k,name,v)=>{el(k).files=[{name,size:Buffer.byteLength(v),text:async()=>v}];return el(k).fire('change')};
   const save=async k=>{blob=null;tap(k);a(blob,'Missing download '+k+' / '+msg());return await blob.text()};
   function inspect(){
     a.equal(which(),'frame20');a($('menus').hidden);a($('message').hidden);
     for(const k of ['Stages','West','East','Finding','Trace','Rivals','Support','Flips','Obs','AgentsTable','Pairs','Probes','Guess','Plans','Patch','Recover','Mapping','Infer','Translations','Counts','Keys','Criteria','Sets','Collisions','Witness','Rows','Sign','History','Raw','Scope']){
       a(shown(k).length,k+' empty');a.doesNotMatch(shown(k),/\b(?:undefined|Infinity|NaN)\b|onerror=|<script/i,k)
     }
   }
   inspect();a.equal(doc().fit.n,16);a.equal(doc().fit.yes,8);
   for(const k of ['Home','Agents','Reasons','Test','Transfer','Forms','Conditions','Trials','Record']){tap(k);a(!el('View'+k).hidden)}
   const saved=await save('Save'),drawing=await save('Convert'),words=await save('Words');
   edit('Source',drawing);tap('Read');a.equal(await save('Words'),words);
   await load('Drawing','x.txt',words);a.equal(await save('Convert'),drawing);
   edit('Source','<svg onerror="1"></svg>');tap('Read');a(el('Convert').disabled);tap('Reset');inspect();
   tap('Other');tap('Full');a.equal(doc().fit.n,1,msg());tap('Undo');a.equal(await save('Save'),saved);
   tap('Apply');a.equal(doc().fit.n,16);tap('Swap');a.equal(doc().active,'Compact');
   tap('Explain');a(!el('ViewReasons').hidden);const proof=JSON.parse(await save('ProofFile'));a(proof.proof.refuted);
   tap('Send');a.equal(which(),'frame19',msg());a(get('frameDoc19').proof.refuted);activate('frame20');
   for(const k of ['direct','sparse','resolved','empty','conflict','relay']){choose('Example',k);inspect();a.equal(doc().fit.n,get('Mechanism20.run(Mechanism20.example("'+k+'")).n'),msg())}
   tap('Investigate');tap('Best');tap('Observe');a.equal(doc().fit.n,8,msg());a.equal(doc().history[0].results[1].verdict,'wrong');tap('Undo');a.equal(doc().fit.n,16);tap('Redo');a.equal(doc().history.length,1);
   tap('Beginning');choose('Force','n');a.equal(doc().fit.status,'settled');choose('AB','00');choose('Force','1');a.equal(doc().fit.status,'open');
   tap('Compiled');a.equal(doc().pair.patch.length,32);choose('Left','Archive');choose('Right','Consensus');choose('Encoding','31');a.equal(doc().transfer.k,31);inspect();
   tap('Discover');tap('InvestigateRow');
   for(const [id,y] of [['Site30-Scout',0],['Site36-Scout',1]]){
     choose('Trial',id);tap('First');a.equal(doc().fit.input.query.ab,'01',msg());a.equal(doc().input.pair[0],'Scout');a.equal(doc().agents[4].v.y,1);tap('Observe');a.equal(doc().history[0].obs.y,y);a.equal(doc().history[0].results[4].verdict,y?'right':'wrong');tap('Undo');tap('Undo');
   }
   tap('Freeze');a(!doc().study.report.complete);tap('Append');a.equal(doc().study.report.check.n,192);
   el('Task').value='repeat';el('Shift').value='false';tap('Generate');a(!doc().study.report.plan.controlled);inspect();
   el('Task').value='rewire';el('Shift').value='true';tap('Generate');a.equal(doc().study.task,'rewire');inspect();
   for(const k of ['stable','single','collision','change']){el('External').value=k;tap('Demo');inspect()}
   const panel=JSON.parse(await save('PanelSave'));tap('Freeze');edit('Extra',JSON.stringify(panel.rows.filter(x=>x.phase==='check')));tap('ApplyX');a(doc().study.report.complete,msg());
   choose('Trial',doc().study.report.input.rows[0].id);inspect();
   for(const [k,s] of [['Initial','I'],['Panel','P']]){
     const old=el(k).value;edit(k,'{}');tap('Apply'+s);tap('Swap');a.match(msg(),/pending/);tap('Restore'+s);a.equal(el(k).value,old);
     edit(k,old);tap('Apply'+s);inspect()
   }
   await load('File','saved.json',saved);a.equal(await save('Save'),saved);
   const bad=JSON.parse(saved);bad.fit.n=1;await load('File','edit.json',JSON.stringify(bad));a.match(msg(),/mismatch/);
   tap('Verify');a.match(msg(),/Reproduced/);inspect();
   console.log('Understanding passed with simulated controls. Nine views, six evidence presets, paired agents, explanations, transfer into Self-validation, SVG and text import, new readings and forecasts, undo, changed tasks, simulated and supplied checks, replay and tampering.');
 }
 {
   activate('frame21');a.equal(which(),'frame21');
   const el=k=>$('z21'+k),tap=k=>click('z21'+k),shown=k=>n('z21'+k)+diag('z21'+k),msg=()=>diag('z21Notice');
   const doc=()=>get('frameDoc21'),edit=(k,v)=>{el(k).value=v;el(k).fire('input')};
   const choose=(k,id)=>{el(k).value=id;el(k).fire('change')};
   const load=(k,name,v)=>{el(k).files=[{name,size:Buffer.byteLength(v),text:async()=>v}];return el(k).fire('change')};
   const save=async k=>{blob=null;tap(k);a(blob,'Missing download '+k+' / '+msg());return await blob.text()};
   function inspect(){
     a.equal(which(),'frame21');a($('menus').hidden);a($('message').hidden);
     for(const k of ['Stages','Map','Conclusion','Public','Facts','Links','Classes','Sets','Rank','Tree','Horizon','Branch','Response','Fix','Block','Before','Conflict','Emergence','Examples','Definitions','Relearn','MotiveList','Contexts','Sign','Origin','Scope']){
       a(shown(k).length,k+' empty');a.doesNotMatch(shown(k),/\b(?:undefined|Infinity|NaN)\b|onerror=|<script/i,k)
     }
   }
   inspect();a.equal(doc().goal,'Courier');a.equal(doc().agents[1].reply.status,'off-topic');
   for(const k of ['Home','Meanings','Questions','Reply','Experience','Learn','Purpose','Forms','Record']){tap(k);a(!el('View'+k).hidden)}
   const saved=await save('Save'),drawing=await save('Convert'),words=await save('Words'),inputs=await save('Inputs');
   edit('Source',drawing);tap('Read');a.equal(await save('Words'),words);
   await load('Drawing','x.txt',words);a.equal(await save('Convert'),drawing);
   edit('Source','<svg onerror="1"></svg>');tap('Read');a(el('Convert').disabled);tap('Restore');inspect();
   tap('Apply');a.equal(doc().input.scene.goals.length,1,msg());a.equal(await save('Words'),words);tap('Undo');a.equal(await save('Save'),saved);
   choose('Goal','Archivist');tap('Inspect');a(!el('ViewReply').hidden);tap('Repair');a.equal(doc().agents[1].reply.status,'answered',msg());a.equal(doc().input.report.claims[1].id,'Split');
   tap('Share');a.equal(doc().worlds[0],'W10');a.equal(doc().history.length,3);a.equal(doc().agents[1].decision.best[0],'West');tap('Back');a.equal(doc().agents[1].decision.policy.ask,'Split');
   tap('Walk');a.equal(doc().history[1].emerged[0],'Split');tap('Reset');a.equal(await save('Save'),saved);
   tap('Send');a.equal(doc().worlds.length,2);choose('Pick','EastFast');tap('Zero');a.equal(doc().core.length,2,msg());inspect();a(el('Convert').disabled);tap('Undo');a.equal(doc().worlds.length,2);tap('Redo');a.equal(doc().worlds.length,0);tap('Reset');
   choose('Focus','W00');a(el('Share').disabled);tap('True');a(doc().agents[0].reply.truthful);tap('False');a(el('Share').disabled);tap('Clear');tap('Replace');a.equal(doc().agents[0].reply.status,'answered');
   choose('Kind','account');a(!doc().agents[0].reply.now.account);tap('Repair');a(doc().agents[0].reply.now.account);
   choose('Action','West');a.equal(doc().input.report.rival,'East');choose('LearnAction','East');tap('None');a.equal(doc().agents[0].learning.tags.length,0);tap('Admit');a.equal(doc().agents[0].learning.tags.length,1);tap('All');tap('Withdraw');a.equal(doc().agents[0].learning.tags.length,3);
   tap('Reset');a.equal(doc().purpose.compatible.length,2);el('DemoWorld').value='W10';el('DemoAction').value='West';tap('Demo');a.equal(doc().purpose.compatible[0],'Archivist');a.equal(doc().purpose.compatible.length,1);tap('NoDemo');a.equal(doc().purpose.compatible.length,2);
   tap('Joint');a.equal(doc().agents[0].decision.gain,12);choose('Depth','1');a.equal(doc().agents[0].decision.gain,0);
   for(const k of ['cost','proxy','opaque','triad','orchard','relay','bridges']){choose('Example',k);inspect();a.equal(el('Example').value,k,msg())}
   tap('From');a(doc().input.origin,msg());inspect();
   await load('File','z.understanding.json',get('JSON.stringify(Understand20.run(Understand20.sample()))'));a.equal(doc().input.scene.id,'Relay11Set0');
   await load('File','z.input.json',inputs);a.equal(await save('Save'),saved);
   edit('Raw','{}');tap('Run');tap('Reset');a.match(msg(),/pending/);tap('Cancel');
   edit('Raw',inputs);tap('Run');inspect();
   const tamper=JSON.parse(saved);tamper.agents[0].decision.gain++;await load('File','z.json',JSON.stringify(tamper));a.match(msg(),/mismatch/);
   await load('File','saved.json',saved);a.equal(await save('Save'),saved);tap('Verify');a.match(msg(),/Reproduced/);
   console.log('Significance passed with simulated controls. Nine views, eight scenes, cost and depth, paired messages, controlled goal switches, motive identification, contradictions, evidence replay, lesson transfer, earlier circuits, signs, edits, tampering and history.');
 }
 {
   activate('frame22');a.equal(which(),'frame22');
   const el=k=>$('z22'+k),tap=k=>click('z22'+k),shown=k=>n('z22'+k)+diag('z22'+k),msg=()=>diag('z22Notice');
   const doc=()=>get('frameDoc22'),edit=(k,v)=>{el(k).value=v;el(k).fire('input')};
   const choose=(k,id)=>{el(k).value=id;el(k).fire('change')};
   const load=(k,name,v)=>{el(k).files=[{name,size:Buffer.byteLength(v),text:async()=>v}];return el(k).fire('change')};
   const save=async k=>{blob=null;tap(k);a(blob,'Missing download '+k+' / '+msg());return await blob.text()};
   function inspect(){
     a.equal(which(),'frame22');a($('menus').hidden);a($('message').hidden);
     for(const k of ['Stages','Illustration','Two','Problem','Boundary','Choice','Evidence','Rules','Why','Checks','Timeline','Generations','Moves','Journey','Model','Horizons','End','Path','Paths','Authority','Bench','Stress','Parties','Agreements','Earlier','Forum','Sign','ScopeNote','History']){
       a(shown(k).length,k+' empty');a.doesNotMatch(shown(k),/\b(?:undefined|Infinity|NaN)\b|onerror=|<script/i,k)
     }
   }
   inspect();a.equal(doc().review.policy.rule,'Reserve >= 1');a.equal(doc().plans.paths.length,189);
   for(const k of ['Home','Learn','Revise','Act','Plans','Reasons','Joint','Forms','Record']){tap(k);a(!el('View'+k).hidden)}
   const saved=await save('Save'),drawing=await save('Convert'),words=await save('Words'),inputs=await save('Inputs');
   edit('Source',drawing);tap('Read');a.equal(await save('Words'),words);
   await load('Drawing','x.txt',words);a.equal(await save('Convert'),drawing);
   edit('Source','<svg onerror="1"></svg>');tap('Read');a(el('Convert').disabled);tap('Restore');inspect();
   tap('Apply');a.equal(doc().graph,null,msg());a.equal(await save('Words'),words);inspect();tap('Undo');a.equal(await save('Save'),saved);
   tap('Derive');choose('Candidate','P2');a.match(shown('Checks'),/refuted/);tap('TestMore');tap('Frozen');a.equal(doc().review.status,'withheld');tap('Later');a.equal(doc().review.status,'conditional');tap('Shock');a.equal(doc().history.at(-1).change,'suspended');tap('Reopen');a.equal(doc().generation,2);a.equal(doc().review.status,'withheld');tap('Fresh');a.equal(doc().review.policy.rule,'Reserve >= 1 and Crew >= 2');inspect();
   tap('Evolve');a.equal(doc().generations.length,1);
   choose('Example','ferry');tap('Test');tap('Immediate');a.equal(doc().location,'Strained');a.equal(doc().objective.desire[0],'Express');a.equal(doc().objective.advised[0],'Steady');tap('Immediate');a.equal(doc().location,'Closed');a.equal(doc().history[1].outcome.permitted,false);tap('Do');a.equal(doc().location,'Strained');tap('Advised');a.equal(doc().history[3].step.action,'Steady');tap('Reset');a.equal(await save('Save'),saved);
   tap('Safe');a.equal(el('Route').value,'R081');tap('Best');a.equal(el('Route').value,'R078');choose('Route','R001');a.match(shown('Path'),/R001/);
   choose('Horizon','4');a.equal(doc().review.status,'withheld');choose('Horizon','5');a.equal(doc().review.status,'conditional');
   for(const k of ['Transfer','Continuity']){choose(k,'0');a.equal(doc().review.status,'withheld');choose(k,'1');a.equal(doc().review.status,'conditional')}
   tap('Reset');a.equal(doc().joint.purposes.length,2);tap('Conflict');a.equal(doc().joint.status,'incompatible');el('Floors').value='32,17,18';tap('Bargain');a.equal(doc().joint.status,'unique',msg());tap('Bridges');a.equal(doc().forum.joint.status,'incompatible');el('World').value='W11';tap('Negotiate');a.equal(doc().forum.joint.status,'unanimous');tap('From');a(doc().forum,msg());
   await load('File','scene.significance.json',get('JSON.stringify(Significance21.run(Significance21.sample()))'));a(doc().forum);a(!el('ViewJoint').hidden);
   for(const k of ['learn','surprise','revised','fatigue','short','withheld','doubt','conflict','changed','blind','window','together','partial','bridge','ferry']){choose('Example',k);inspect();a.equal(el('Example').value,k,msg())}
   edit('AddRows',get('JSON.stringify([Cases22.change()[0].record])'));tap('Append');a.equal(doc().review.status,'withheld');tap('Undo');a.equal(doc().review.status,'conditional');tap('Redo');a.equal(doc().review.status,'withheld');
   edit('Raw','{}');tap('Run');tap('Reset');a.match(msg(),/pending/);tap('Cancel');edit('Raw',inputs);tap('Run');inspect();
   const tamper=JSON.parse(saved);tamper.review.status='withheld';await load('File','x.json',JSON.stringify(tamper));a.match(msg(),/mismatch/);
   await load('File','saved.json',saved);a.equal(await save('Save'),saved);tap('Verify');a.match(msg(),/Reproduced/);
   console.log('Purposes passed with simulated controls. All 30 tabs loaded. Nine views, 15 presets, policy formation, new generations, observations, mandate switches, simulations, stress comparisons, conflicts, earlier scenes, ledger readers, draft protection, edits, undo and replay.');
 }
}
run().catch(e=>{console.error(e);process.exitCode=1});
