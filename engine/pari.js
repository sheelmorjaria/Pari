// Typed values for Pari. Exact ratios stay in the closure. Only plain text,
// arrays, nulls and source line numbers appear in exported entries.
const Numeric = (() => {
  'use strict';
  const limits=Object.freeze({entries:256,literalDigits:96,resultDigits:256});
  const kinds=['number','duration','instant','probability'];
  const ops=['add','subtract','multiply','divide','elapsed','shift','complement',
    'independentBoth','independentEither','joint','conditional','disjointEither','bothLower','bothUpper'];
  const id=/^[A-Za-z][A-Za-z0-9_]{0,27}$/;
  const abs=n=>n<0n?-n:n;
  const bound=10n**BigInt(limits.resultDigits);
  function fail(line,message){
    const error=new Error((line?'Line '+line+'. ':'')+message);
    error.line=line||null;
    throw error;
  }
  function ratio(line,n,d=1n){
    if(!d)fail(line,'Division by zero.');
    if(d<0n){n=-n;d=-d}
    let a=abs(n),b=d;
    while(b!==0n){const r=a%b;a=b;b=r}
    n/=a;d/=a;
    if(abs(n)>=bound||d>=bound)fail(line,'Exact result exceeds '+limits.resultDigits+' digits in the reduced numerator or denominator.');
    return {n,d};
  }
  function numericLiteral(line,s){
    // State updates can write an exact quotient even when no finite decimal
    // could represent it. Bound both components *before* parsing big integers.
    const fraction=/^([+-]?)(\d+)\/(\d+)$/.exec(s);
    if(fraction){
      if(fraction[2].length>limits.resultDigits||fraction[3].length>limits.resultDigits)
        fail(line,'Use up to '+limits.resultDigits+' digits per fraction component.');
      return ratio(line,(fraction[1]==='-'?-1n:1n)*BigInt(fraction[2]),BigInt(fraction[3]));
    }
    if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s))fail(line,'Expected a signed decimal or an exact fraction such as 1/3.');
    const [whole,part='']=s.replace(/^[+-]/,'').split('.');
    if(whole.length+part.length>limits.literalDigits)fail(line,'Use at most '+limits.literalDigits+' digits in a decimal literal.');
    return ratio(line,(s.startsWith('-')?-1n:1n)*BigInt(whole+part),10n**BigInt(part.length));
  }
  function out(q){
    if(q.d===1n)return String(q.n);
    // A reduced fraction terminates in base ten iff only 2s and 5s remain.
    let rest=q.d,a=0,b=0;
    while(rest%2n===0n){a++;rest/=2n}
    while(rest%5n===0n){b++;rest/=5n}
    if(rest!==1n)return q.n+'/'+q.d;
    const k=Math.max(a,b);
    const digits=String(abs(q.n)*(10n**BigInt(k))/q.d).padStart(k+1,'0');
    return (q.n<0n?'-':'')+digits.slice(0,-k)+'.'+digits.slice(-k);
  }
  function instant(line,s){
    const parts=/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?:Z|([+-])(\d\d):(\d\d))$/.exec(s);
    if(!parts)fail(line,'Use YYYY-MM-DDTHH:MMZ for UTC or a fixed offset such as +05:30 instead of Z.');
    const [,year,month,day,hour,minute]=parts.slice(0,6).map(Number);
    const oh=Number(parts[7]||0),om=Number(parts[8]||0);
    if(om>59||oh*60+om>840)fail(line,'Use a UTC offset between -14:00 and +14:00, with minutes from 00 to 59.');
    const offset=(parts[6]==='-'?-1:1)*(oh*60+om);
    const date=new Date(0);
    // setUTCFullYear avoids treating years 0001–0099 as 1901–1999.
    date.setUTCFullYear(year,month-1,day);date.setUTCHours(hour,minute,0,0);
    if(year<1||date.toISOString().slice(0,16)!==s.slice(0,16))
      fail(line,'Invalid UTC calendar date or time. Use years 0001–9999.');
    return ratio(line,BigInt(date.getTime()/60000-offset));
  }
  function timeText(line,q){
    // UTC minutes from the epoch. Every millisecond here is an exact JS integer.
    if(q.d!==1n)fail(line,'An instant must fall on a whole minute.');
    if(q.n < -1035593280n || q.n > 4223371679n)fail(line,'Shifted instant is outside UTC years 0001–9999.');
    return new Date(Number(q.n)*60000).toISOString().slice(0,16)+'Z';
  }
  function value(line,kind,q,unit=''){
    if(kind==='probability'&&(q.n<0n||q.n>q.d))fail(line,'A probability must be between 0 and 1 inclusive.');
    const display=kind==='instant'?timeText(line,q):out(q);
    const token=kind==='instant'||display.replace(/[.-]/g,'').length<=limits.literalDigits
      ?display:q.n+'/'+q.d;
    return {kind,q,display,token,unit:kind==='duration'?'min':kind==='instant'?'UTC':unit};
  }
  function evaluate(r,x,y){
    const {line,op}=r, u=x.kind,v=y?.kind,a=x.q,b=y?.q;
    const emit=(kind,n,d,unit)=>value(line,kind,ratio(line,n,d),unit);
    const pair=(one,two)=>u===one&&v===two;
    const unsupported=()=>fail(line,op+' cannot combine '+u+' with '+v+'.');
    switch(op){
      case 'add':case 'subtract':
        if(!pair('number','number')&&!pair('duration','duration'))unsupported();
        if(x.unit!==y.unit)fail(line,op+' requires matching units.');
        return emit(u,a.n*b.d+(op==='add'?1n:-1n)*b.n*a.d,a.d*b.d,x.unit);
      case 'multiply':
        if(!pair('number','number')&&!pair('duration','number')&&!pair('number','duration'))unsupported();
        if(x.unit&&y.unit)fail(line,'Multiply requires at least one unitless number. Compound units are unsupported.');
        return emit(u==='duration'||v==='duration'?'duration':'number',a.n*b.n,a.d*b.d,x.unit||y.unit);
      case 'divide':
        if(!pair('number','number')&&!pair('duration','number')&&!pair('duration','duration'))unsupported();
        if(y.unit&&(u!==v||x.unit!==y.unit))fail(line,'Divide requires matching units or a unitless divisor.');
        return emit(pair('duration','number')?'duration':'number',a.n*b.d,a.d*b.n,y.unit?'':x.unit);
      case 'elapsed':
        if(!pair('instant','instant'))fail(line,'elapsed needs two UTC instants, start then end.');
        return emit('duration',b.n-a.n);
      case 'shift':
        if(!pair('instant','duration'))fail(line,'shift needs an instant and a duration in minutes.');
        if(b.d!==1n)fail(line,'shift requires a whole-minute duration.');
        return emit('instant',a.n+b.n);
    }
    if(u!=='probability'||(op!=='complement'&&v!=='probability'))
      fail(line,op+' requires probability operands.');
    const p=(n,d)=>emit('probability',n,d);
    switch(op){
      case 'complement':return p(a.d-a.n,a.d);
      // The two marginal probabilities alone bound the intersection. A point
      // estimate needs additional information about dependence.
      case 'bothLower':{
        const excess=a.n*b.d+b.n*a.d-a.d*b.d;
        return p(excess>0n?excess:0n,a.d*b.d);
      }
      case 'bothUpper':return a.n*b.d<=b.n*a.d?p(a.n,a.d):p(b.n,b.d);
      case 'independentBoth':case 'joint':return p(a.n*b.n,a.d*b.d);
      case 'independentEither':return p(a.d*b.d-(a.d-a.n)*(b.d-b.n),a.d*b.d);
      case 'disjointEither':
        if(a.n*b.d+b.n*a.d>a.d*b.d)fail(line,'Disjoint probabilities cannot sum above 1.');
        return p(a.n*b.d+b.n*a.d,a.d*b.d);
      case 'conditional':
        if(!b.n)fail(line,'The conditioning probability must be nonzero.');
        if(a.n*b.d>b.n*a.d)fail(line,'The joint probability cannot exceed the conditioning probability.');
        return p(a.n*b.d,a.d*b.n);
      default:fail(line,'Unknown calculation '+op+'.');
    }
  }
  function solve(lines){
    if(!Array.isArray(lines))fail(null,'Provide an array of numbered numeric declarations.');
    if(lines.length>limits.entries)fail(null,'Use at most '+limits.entries+' numeric declarations.');
    const defs=new Map(),resolved=new Map(),pending=new Set();
    for(const row of lines){
      if(!row||!Number.isSafeInteger(row.line)||row.line<1||typeof row.text!=='string'||/[\r\n]/.test(row.text))
        fail(null,'Supply one numbered line per numeric declaration.');
      const line=row.line,text=row.text.split('#',1)[0].trim();
      const [cmd,name,term,...rest]=text.split(/\s+/);
      if(cmd!=='value'&&cmd!=='calc')fail(line,'Use value or calc for a numeric declaration.');
      if(!id.test(name||''))fail(line,'Invalid numeric name. Use 1–28 letters, digits or underscores starting with an ASCII letter.');
      if(defs.has(name))fail(line,'Duplicate numeric name '+name+'. First declared on line '+defs.get(name).line+'.');
      if(cmd==='value'){
        const tagged=term==='number'&&rest.length===2&&id.test(rest[1]);
        if(!kinds.includes(term)||(rest.length!==1&&!tagged))fail(line,'Use value Name kind literal. Choose number, probability, duration or instant. Only number accepts an optional unit identifier.');
        defs.set(name,{name,line,text,kind:term,literal:rest[0],unit:rest[1]||'',op:null,args:[]});
      }else{
        if(!ops.includes(term))fail(line,'Unknown calculation '+(term||'')+'.');
        if(rest.length!==(term==='complement'?1:2))fail(line,term+' requires '+(term==='complement'?'one named operand.':'two named operands.'));
        if(!rest.every(s=>id.test(s)))fail(line,'Use a declared name for each calculation operand.');
        defs.set(name,{name,line,text,op:term,args:rest,literal:null});
      }
    }
    function resolve(name,line){
      if(resolved.has(name))return resolved.get(name);
      if(!defs.has(name))fail(line,'Unknown numeric value '+String(name)+'.');
      if(pending.has(name))fail(line,'Calculation cycle through '+name+'.');
      pending.add(name);
      const r=defs.get(name);
      const answer=r.op?evaluate(r,...r.args.map(arg=>resolve(arg,r.line))):
        value(r.line,r.kind,(r.kind==='instant'?instant:numericLiteral)(r.line,r.literal),r.unit);
      pending.delete(name);resolved.set(name,answer);return answer;
    }
    const entries=Array.from(defs.values(),r=>{
      const {kind,display,token,unit}=resolve(r.name,r.line);
      return {...r,kind,display,token,unit};
    });
    function compare(a,op,b){
      const x=resolve(a,null),y=resolve(b,null);
      if(x.kind!==y.kind)fail(null,'Cannot compare '+x.kind+' and '+y.kind+'. Use matching kinds.');
      if(x.unit!==y.unit)fail(null,'Cannot compare '+(x.unit||'unitless')+' with '+(y.unit||'unitless')+'. Use matching units.');
      const d=x.q.n*y.q.d-y.q.n*x.q.d;
      switch(op){
        case 'lt':return d<0n;
        case 'le':return d<=0n;
        case 'eq':return d===0n;
        case 'ne':return d!==0n;
        case 'ge':return d>=0n;
        case 'gt':return d>0n;
        default:fail(null,'Choose lt, le, eq, ne, ge or gt for a comparison.');
      }
    }
    return {entries,compare};
  }
  return Object.freeze({solve,limits});
})();
/*
 * Pari 0.6 | finite, signed, binary rules and explicit state changes.
 * No evaluation of user-supplied code. Every variable ranges over named objects.
 * A negative literal is its own stored assertion. Missing facts never match it.
 */
const P3 = (() => {
  'use strict';
  const limits = Object.freeze({
    chars:131072, lines:4096, types:64, objects:128, relations:128,
    rules:128, actions:128, values:256, tests:128, clauses:8, effects:8, matches:4096,
    assertions:2048, queries:256, facts:4096, work:1000000
  });
  const shapes = Object.freeze(['circle','box','diamond','hexagon','triangle','capsule']);
  const styles = Object.freeze(['solid','dashed','double']);
  const identifier = /^[A-Za-z][A-Za-z0-9_]{0,27}$/;
  const isVar = x => x.startsWith('?');
  const key = (a,r,b,neg=false) => (neg?'! ':'')+a+' '+r+' '+b;
  const printLiteral = x => key(x.a,x.r,x.b,x.neg);
  const printEffect = x => x.op+' '+(x.op==='set'?x.a+' '+x.b:printLiteral(x));
  function failure(line, message) {
    const e = new Error((line?'Line '+line+'. ':'')+message);
    e.line = line || null;
    throw e;
  }
  function id(x,line,what='name') {
    if (!identifier.test(x || '')) failure(line,'Invalid '+what+' “'+String(x || '').slice(0,34)+'”. Use 1–28 letters, digits or underscores, starting with an ASCII letter.');
    return x;
  }
  function term(x,line) {
    if (!isVar(x)) return id(x,line,'object name');
    id(x.slice(1),line,'variable'); return x;
  }
  function literal(src,line,allowFilter) {
    let t=src.trim();
    if (t.includes('!=')) {
      if(!allowFilter) failure(line,'Only a premise list can contain an inequality.');
      const v=t.split('!=').map(q=>q.trim());
      if(v.length!==2) failure(line,'Use one inequality per clause, for example ?x != ?y.');
      return {a:term(v[0],line),r:'!=',b:term(v[1],line),neg:false};
    }
    const neg=t.startsWith('!');
    if (neg) t=t.slice(1).trim();
    const v=t.split(/\s+/);
    if(v.length!==3) failure(line,'A literal needs a source, a relation and a target, for example ?a knows ?b.');
    return {a:term(v[0],line),r:id(v[1],line,'relation'),b:term(v[2],line),neg};
  }
  function parsePattern(src,line,action) {
    const m=/^(?:rule|action)\s+([A-Za-z][A-Za-z0-9_]{0,27})\s*:\s*(.*)$/.exec(src);
    if(!m||!src.startsWith(action?'action':'rule')) failure(line,action?'Use action Name: condition -> add link & remove link, or set Input Result.':'Use rule Name: condition & condition -> conclusion. The name must be a valid identifier.');
    const lr=m[2].split('->');
    if(lr.length!==2 || !lr[0].trim() || !lr[1].trim()) failure(line,action?'An action needs one -> between its premises and effects.':'A rule needs one -> with a body on the left and a single conclusion on the right.');
    const parts=lr[0].split('&');
    if(parts.length>limits.clauses) failure(line,'Use at most '+limits.clauses+' premise clauses, including filters.');
    const body=parts.map(t=>literal(t,line,true));
    if(body.every(x=>x.r==='!=')) failure(line,'An inequality alone cannot supply a premise. Add a relation literal.');
    const result={name:m[1],body,line,text:src};
    if(!action)return {...result,head:literal(lr[1],line,false)};
    const edits=lr[1].split('&'), seen=new Set(), assigned=new Set();
    if(edits.length>limits.effects)failure(line,'Use at most '+limits.effects+' effects per action.');
    const effects=edits.map(edit=>{
      const v=/^(add|remove|set)\s+(.+)$/.exec(edit.trim());
      if(!v)failure(line,'Use add or remove with one signed link, or set Input Result.');
      if(v[1]==='set'){
        const parts=v[2].trim().split(/\s+/);
        if(parts.length!==2)failure(line,'Use set Input Result to assign a named value to an input.');
        const a=id(parts[0],line,'assignment target'),b=id(parts[1],line,'assignment source');
        if(assigned.has(a))failure(line,'Duplicate assignment. Set '+a+' only once per action.');
        assigned.add(a);
        return {op:'set',a,b};
      }
      const effect={op:v[1],...literal(v[2],line,false)}, name=printLiteral(effect);
      if(seen.has(name))failure(line,'Duplicate or competing edits. Change '+name+' only once per action.');
      seen.add(name);
      return effect;
    });
    return {...result,effects};
  }
  // By default a failed comparison denies its link. A support-only test
  // contributes nothing when false. Missing or incompatible inputs are errors.
  function parseTest(src,line) {
    const m=/^test\s+([A-Za-z][A-Za-z0-9_]{0,27})\s*:\s*(.*)$/.exec(src);
    if(!m)failure(line,'Use test Name: Left lt Right -> Source relation Target.');
    const parts=m[2].split('->');
    if(parts.length!==2)failure(line,'A test needs one -> between a comparison and a ground link.');
    const terms=parts[0].trim().split(/\s+/),[left,op,right]=terms;
    if(terms.length!==3||!['lt','le','eq','ne','ge','gt'].includes(op))
      failure(line,'Compare exactly two named values using lt, le, eq, ne, ge or gt.');
    id(left,line,'left value');id(right,line,'right value');
    const output=parts[1].trim().split(/\s+/);
    // Preserve the existing legal object name "support" in a three-token link.
    const supportOnly=output.length===4&&output[0]==='support';
    const head=literal(supportOnly?output.slice(1).join(' '):parts[1],line,false);
    if(head.neg||isVar(head.a)||isVar(head.b))
      failure(line,'Use a positive link between two named objects. The comparison determines its sign.');
    return {name:m[1],left,op,right,head,supportOnly,line,text:src};
  }
  function solveNumbers(model,inputs,found) {
    if(!inputs.length&&!model.tests.length)return;
    const numeric=typeof Numeric!=='undefined'?Numeric:
      null;
    if(!numeric)failure(inputs[0]?.line||model.tests[0].line,'Load the numeric module to use values, calculations or tests.');
    const values=numeric.solve(inputs);
    model.values=values.entries;
    const byName=new Map(model.values.map(v=>[v.name,v]));
    for(const t of model.tests){
      const a=byName.get(t.left),b=byName.get(t.right);
      if(!a||!b)failure(t.line,'Unknown value '+(!a?t.left:t.right)+' in test '+t.name+'.');
      try{t.passed=values.compare(t.left,t.op,t.right)}
      catch(e){failure(t.line,'Test '+t.name+'. '+e.message)}
      if(typeof t.passed!=='boolean')failure(t.line,'The comparison did not return a truth value.');
      const show=v=>v.name+' ('+v.display+(v.unit&&v.kind!=='instant'?' '+v.unit:'')+')';
      const detail=[show(a)+' '+t.op+' '+show(b)+' = '+t.passed];
      for(const v of new Set([a,b]))if(v.op)detail.push(v.text);
      t.emitted=t.passed||!t.supportOnly;
      if(!t.emitted)detail.push('Support-only test. This comparison contributes no evidence.');
      t.explanation=detail.join('\n');
      if(!t.emitted)continue;
      const neg=!t.passed,k=key(t.head.a,t.head.r,t.head.b,neg);
      if(found.has(k))continue;
      if(model.facts.length>=limits.facts)failure(t.line,'Test '+t.name+' would exceed the signed fact limit.');
      const proof={rule:'test '+t.name,keys:[],binding:{},test:t.name,explanation:t.explanation};
      model.facts.push({...t.head,neg,key:k,proof,line:null});
      found.add(k);
    }
  }
  function warnTests(model){
    const groups=new Map();
    for(const t of model.tests){
      const k=printLiteral(t.head);
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(t);
    }
    for(const [k,tests] of groups){
      const signs=new Set(tests.filter(t=>t.emitted).map(t=>t.passed));
      const text=tests.map(t=>t.name+' ('+(!t.emitted?'silent':t.passed?'supports':'denies')+')').join(', ');
      const {a,r,b}=tests[0].head;
      const both=signs.size>0&&status(model,a,r,b)==='both';
      if(tests.length>1){
        const kind=signs.size===2?'Conflicting tests':'Multiple tests';
        model.warnings.push(kind+' target '+k+'. '+text+'.'+(both?' The link has both positive and negative evidence.':''));
      }else if(both){
        model.warnings.push('Test '+text+' conflicts with other evidence for '+k+'. The link has both signs.');
      }
    }
  }
  function fits(m,t,parent) {
    const map=new Map(m.types.map(v=>[v.name,v.parent]));
    for(let i=0;map.has(t)&&i<map.size;i++){
      if(t===parent)return true;
      t=map.get(t);
    }
    return false;
  }
  function status(m,a,r,b) {
    let yes=false,no=false;
    for(const x of m.facts)if(x.a===a&&x.r===r&&x.b===b){
      if(x.neg)no=true;else yes=true;
      if(yes&&no)return 'both';
    }
    return yes?'yes':no?'no':'unknown';
  }
  function canonical(m) {
    return [
      ...(m.headers||[]),
      ...m.types.map(t=>'type '+t.name+' '+t.shape+(t.parent?' extends '+t.parent:'')),
      ...m.objects.map(o=>'object '+o.name+' '+o.type),
      ...m.relations.map(r=>'relation '+r.name+' '+r.from+' '+r.to+' '+r.style),
      ...(m.values||[]).map(v=>v.text),
      ...(m.tests||[]).map(t=>'test '+t.name+': '+t.left+' '+t.op+' '+t.right+' -> '+(t.supportOnly?'support ':'')+printLiteral(t.head)),
      ...m.facts.filter(x=>!x.proof).map(x=>(x.neg?'deny ':'tell ')+key(x.a,x.r,x.b)),
      ...m.rules.map(r=>'rule '+r.name+': '+r.body.map(printLiteral).join(' & ')+' -> '+printLiteral(r.head)),
      ...(m.actions||[]).map(a=>'action '+a.name+': '+a.body.map(printLiteral).join(' & ')+' -> '+a.effects.map(printEffect).join(' & ')),
      ...m.queries.map(q=>q.mood+' '+key(q.a,q.r,q.b))
    ].join('\n');
  }
  function solve(source) {
    if(typeof source!=='string')failure(0,'Provide a plain-text programme.');
    if(source.length>limits.chars)failure(0,'Reduce the programme to '+limits.chars+' characters or fewer.');
    const lines=source.split(/\r\n?|\n/);
    if(lines.length>limits.lines)failure(limits.lines+1,'Reduce the programme to '+limits.lines+' lines or fewer.');
    // In the workbench and complete engine, manually pasted declarations
    // receive the same version checks as files loaded through the pack editor.
    if(lines.some(row=>/^\s*#\s*pack(?:\s|$)/i.test(row))&&typeof Packs!=='undefined'&&Packs.identify)
      Packs.identify(source);
    const model={types:[],objects:[],relations:[],rules:[],actions:[],values:[],tests:[],facts:[],queries:[],warnings:[],headers:[]};
    const index={types:new Map(),objects:new Map(),relations:new Map(),rules:new Map(),actions:new Map(),tests:new Map()};
    const at=new Map(), found=new Set(), mentions=new Map(), numericInputs=[];
    function declare(k,x,line) {
      const name=id(x.name,line,k.slice(0,-1));
      if(index[k].has(name))failure(line,'Duplicate '+k.slice(0,-1)+' '+name+'. First declared on line '+at.get(index[k].get(name))+'.');
      if(model[k].length>=limits[k])failure(line,'Use at most '+limits[k]+' '+k+' in one programme.');
      at.set(x,line); index[k].set(name,x); model[k].push(x);
    }
    for (let i=0;i<lines.length;i++){
      const line=i+1,src=lines[i].split('#',1)[0].trim();
      if(!src&&/^\s*#\s*pack\s+/.test(lines[i]))model.headers.push(lines[i].trim());
      if (!src)continue;
      const w=src.split(/\s+/), [cmd,a,b,d,e]=w;
      switch(cmd){
        case 'type':
          if(!(w.length===3||w.length===5&&d==='extends'))failure(line,'Use type Student circle or type Student circle extends Person.');
          if(!shapes.includes(b))failure(line,'Unknown shape. Use '+shapes.join(', ')+'.');
          declare('types',{name:a,shape:b,parent:e?id(e,line,'parent type'):null},line);
          break;
        case 'object':
          if(w.length!==3)failure(line,'Use object Ava Student.');
          declare('objects',{name:a,type:id(b,line,'type')},line);break;
        case 'relation':
          if(w.length!==5)failure(line,'Use relation knows Person Person solid.');
          if(!styles.includes(e))failure(line,'Unknown line style. Use '+styles.join(', ')+'.');
          declare('relations',{name:a,from:id(b,line,'source type'),to:id(d,line,'target type'),style:e},line);
          break;
        case 'rule':case 'action':
          declare(cmd+'s',parsePattern(src,line,cmd==='action'),line);break;
        case 'value':case 'calc':
          if(numericInputs.length>=limits.values)failure(line,'Use at most '+limits.values+' values and calculations in total.');
          numericInputs.push({line,text:src});break;
        case 'test':
          declare('tests',parseTest(src,line),line);break;
        case 'tell':case 'deny':case 'ask':case 'want':{
          if(w.length!==4)failure(line,'Use '+cmd+' followed by two objects with a relation between them.');
          id(a,line,'object');id(b,line,'relation');id(d,line,'object');
          const k=w.join(' ');
          if(mentions.has(k))failure(line,'Duplicate '+cmd+' statement. First appeared on line '+mentions.get(k)+'.');
          mentions.set(k,line);
          if(cmd==='tell'||cmd==='deny'){
            if(model.facts.length>=limits.assertions)failure(line,'Use at most '+limits.assertions+' stated facts.');
            const neg=cmd==='deny', factKey=key(a,b,d,neg);
            model.facts.push({a,r:b,b:d,neg,key:factKey,proof:null,line});
            found.add(factKey);
          }else{
            if(model.queries.length>=limits.queries)failure(line,'Use at most '+limits.queries+' questions and goals.');
            model.queries.push({a,r:b,b:d,mood:cmd,line});
          }
          break;
        }
        default:failure(line,'Unknown command “'+cmd.slice(0,28)+'”. Choose type, object, relation, tell, deny, rule, action, value, calc, test, ask or want.');
      }
    }
    function lookup(k,name,line){
      if(!index[k].has(name))failure(line,'Unknown '+k.slice(0,-1)+' '+name+'. Declare it in this context.');
      return index[k].get(name);
    }
    // Single inheritance means compatible type constraints have a unique narrowest member.
    const ancestors=new Map();
    for(const t of model.types){
      const path=new Set();
      let here=t;
      while(here){
        if(path.has(here.name))failure(at.get(here),'Type cycle through '+here.name+'. Every type must eventually reach a root.');
        path.add(here.name);
        here=here.parent?lookup('types',here.parent,at.get(here)):null;
      }
      ancestors.set(t.name,path);
    }
    for(const o of model.objects)lookup('types',o.type,at.get(o));
    for(const r of model.relations){
      lookup('types',r.from,at.get(r));lookup('types',r.to,at.get(r));
    }
    function validateLiteral(x,line,bindings,head=false){
      const rel=lookup('relations',x.r,line);
      for(const [v,t] of [[x.a,rel.from],[x.b,rel.to]]){
        if(!isVar(v)){
          const actual=lookup('objects',v,line).type;
          if(!ancestors.get(actual).has(t))failure(line,v+' has type '+actual+'. Relation '+x.r+' needs '+t+' in this position.');
        }else{
          const old=bindings.get(v);
          if(head){
            if(!old)failure(line,'Unbound conclusion variable '+v+'. Bind it in a premise.');
            if(!ancestors.get(old).has(t))failure(line,v+' can be any '+old+', but the conclusion needs '+t+'. Narrow its type in a premise.');
          }else if(!old||ancestors.get(t).has(old))bindings.set(v,t);
          else if(!ancestors.get(old).has(t))failure(line,'Variable '+v+' cannot have both '+t+' and '+old+' types.');
        }
      }
    }
    for(const x of [...model.facts,...model.queries])validateLiteral(x,x.line);
    for(const t of model.tests)validateLiteral(t.head,t.line);
    for(const r of [...model.rules,...model.actions]){
      const vars=new Map();
      for(const x of r.body)if(x.r!=='!=')validateLiteral(x,r.line,vars);
      for(const x of r.body)if(x.r==='!=')for(const v of [x.a,x.b]){
        if(isVar(v)){
          if(!vars.has(v))failure(r.line,'Unbound filter variable '+v+'. A relation premise must bind it.');
        }else lookup('objects',v,r.line);
      }
      for(const effect of r.effects||[r.head])if(effect.op!=='set')validateLiteral(effect,r.line,vars,true);
    }
    solveNumbers(model,numericInputs,found);
    const numericIndex=new Map(model.values.map(v=>[v.name,v]));
    for(const action of model.actions)for(const effect of action.effects)if(effect.op==='set'){
      const to=numericIndex.get(effect.a),from=numericIndex.get(effect.b);
      if(!to||!from)failure(action.line,'Unknown value '+(!to?effect.a:effect.b)+' in action '+action.name+'.');
      if(to.op)failure(action.line,'Cannot set calculated value '+effect.a+'. Set a literal input instead.');
      if(to.kind!==from.kind)failure(action.line,'Set needs matching kinds. '+to.name+' is '+to.kind+' and '+from.name+' is '+from.kind+'.');
      if(to.unit!==from.unit)failure(action.line,'Set needs matching units. '+to.name+' is '+(to.unit||'unitless')+' and '+from.name+' is '+(from.unit||'unitless')+'.');
    }
    // Ensure canonical text can always be reloaded under the same budget.
    if(canonical(model).length>limits.chars)failure(0,'Normalised programme exceeds '+limits.chars+' characters. Split the context.');
    derive(model,found);
    warnTests(model);
    return model;
  }
  function derive(model,found) {
    scan(model,model.rules,(rule,keys,bound)=>{
      const h=rule.head, read=v=>isVar(v)?bound[v]:v;
      const a=read(h.a),b=read(h.b),k=key(a,h.r,b,h.neg);
      if(found.has(k))return;
      if(model.facts.length>=limits.facts)failure(rule.line,'Rule '+rule.name+' would exceed the '+limits.facts+' fact limit. No partial result was accepted.');
      found.add(k);
      model.facts.push({a,r:h.r,b,neg:h.neg,key:k,proof:{rule:rule.name,keys:keys.slice(),binding:bound},line:null});
    });
  }
  // Two clients share the same join semantics. Only the forward rule pass appends
  // facts. Explicit action searches visit a fixed snapshot of that closure.
  function scan(model,patterns,accept) {
    if(!patterns.length)return;
    const triggers=new Map(), byPred=new Map(), byKey=new Map();
    const sign=x=>(x.neg?'!':'')+x.r;
    function append(map,k,x){
      let v=map.get(k);
      if(!v){v=[];map.set(k,v);}
      v.push(x);
    }
    for(const rule of patterns){
      const terms=rule.body.filter(x=>x.r!=='!='), tests=rule.body.filter(x=>x.r==='!=');
      terms.forEach((x,anchor)=>append(triggers,sign(x),{rule,terms,tests,anchor}));
    }
    let work=0;
    // Append-only agenda. Only facts already visited are indexed as premises.
    // The last premise to arrive triggers a join, so proof keys always point back.
    for(let idx=0;idx<model.facts.length;idx++){
      const next=model.facts[idx], name=sign(next);
      let ix=byPred.get(name);
      if(!ix){ix={all:[],a:new Map(),b:new Map()};byPred.set(name,ix);}
      ix.all.push(next);append(ix.a,next.a,next);append(ix.b,next.b,next);byKey.set(next.key,next);
      for(const instance of triggers.get(name)||[]){
        const {rule,terms,tests,anchor}=instance, used=Array(terms.length).fill(null);
        function spend(){
          if(++work>limits.work)failure(rule.line,'Work limit reached while matching '+rule.name+'. Use fewer combinations or split the context. No partial result was accepted.');
        }
        function match(i,x,env,n){
          spend();
          const t=terms[i];
          if(i<anchor&&x===next)return; // Each join once, even with repeated premises.
          const bound={...env};
          for(const k of ['a','b']){
            const v=t[k];
            if(isVar(v)){
              if(bound[v]&&bound[v]!==x[k])return;
              bound[v]=x[k];
            }else if(v!==x[k])return;
          }
          const read=v=>isVar(v)?bound[v]:v;
          for(const test of tests){
            const a=read(test.a),b=read(test.b);
            if(a&&a===b)return;
          }
          used[i]=x.key;
          if(n===terms.length){
            accept(rule,used,bound);
          }else{
            let pick=-1, best=null;
            for(let j=0;j<terms.length;j++)if(!used[j]){
              const atom=terms[j], a=read(atom.a),b=read(atom.b), list=byPred.get(sign(atom));
              let options=null;
              if(list){
                if(a&&b){
                  const f=byKey.get(key(a,atom.r,b,atom.neg));
                  if(f)options=[f];
                }else options=a?list.a.get(a):b?list.b.get(b):list.all;
              }
              if(!options||!options.length){pick=-1;break;}
              if(!best||options.length<best.length){pick=j;best=options;}
            }
            if(pick!==-1)for(const f of best)match(pick,f,bound,n+1);
          }
          used[i]=null;
        }
        match(anchor,next,{},1);
      }
    }
  }
  function actionByName(model,name){
    const action=(model.actions||[]).find(x=>x.name===name);
    if(!action)failure(0,'Unknown action. Select an action declared in this model.');
    return action;
  }
  function ground(effect,binding){
    const read=v=>isVar(v)?binding[v]:v;
    return {...effect,a:read(effect.a),b:read(effect.b)};
  }
  function matches(model,name) {
    const action=actionByName(model,name);
    const linkEdits=action.effects.filter(e=>e.op!=='set');
    if(!linkEdits.length){
      // An unchanged value alone cannot advance the state. A simultaneous
      // assignment that leaves one input unchanged may still change another.
      const values=new Map(model.values.map(v=>[v.name,v.display]));
      if(action.effects.every(e=>values.get(e.a)===values.get(e.b)))return [];
    }
    const vars=[...new Set(action.body.flatMap(p=>[p.a,p.b]).filter(isVar))];
    const direct=new Set(model.facts.filter(f=>!f.proof).map(f=>f.key));
    const result=[],seen=new Set();
    scan(model,[action],(schema,keys,bound)=>{
      const edited=new Set();
      for(const effect of linkEdits){
        const k=printLiteral(ground(effect,bound));
        // Two distinct patterns may coincide after substitution. Each signed
        // claim can be edited once only, against the same pre-action snapshot.
        if(edited.has(k)||direct.has(k)!==(effect.op==='remove'))return;
        edited.add(k);
      }
      const k=vars.map(v=>bound[v]).join(' ');
      if(seen.has(k))return;
      if(result.length>=limits.matches)failure(action.line,'More than '+limits.matches+' eligible bindings for '+name+'. Narrow the action premises.');
      seen.add(k);
      result.push(Object.fromEntries(vars.map(v=>[v,bound[v]])));
    });
    return result;
  }
  function transition(source,name,binding){
    const before=solve(source),action=actionByName(before,name);
    if(binding===null||typeof binding!=='object'||Array.isArray(binding))failure(action.line,'Choose one complete action binding.');
    const input=Object.entries(binding);
    // Re-match here, even if a caller supplied a preview computed earlier.
    // Only internally matched identifiers are used to produce new source.
    const valid=matches(before,name).find(env=>
      input.length===Object.keys(env).length&&input.every(([v,id])=>Object.prototype.hasOwnProperty.call(env,v)&&env[v]===id)
    );
    if(!valid)failure(action.line,'This action binding is incomplete or no longer eligible. Choose a current match.');
    const rows=new Map(before.facts.filter(f=>!f.proof).map(f=>[f.key,f.line]));
    const remove=new Set(),add=[],replace=new Map();
    const values=new Map(before.values.map(v=>[v.name,v]));
    for(const effect of action.effects){
      if(effect.op==='set'){
        const to=values.get(effect.a),from=values.get(effect.b);
        if(to.display!==from.display)replace.set(to.line,from.token);
        continue;
      }
      const x=ground(effect,valid);
      if(x.op==='remove')remove.add(rows.get(printLiteral(x)));
      else add.push((x.neg?'deny ':'tell ')+key(x.a,x.r,x.b));
    }
    const newline=(source.match(/\r\n?|\n/)||['\n'])[0];
    const lines=source.match(/[^\r\n]*(?:\r\n?|\n|$)/g);
    // Resolve every right-hand side against the pre-action snapshot. Replace
    // only the literal token, preserving comments, units and line endings.
    let next=lines.map((row,i)=>{
      if(remove.has(i+1))return '';
      if(!replace.has(i+1))return row;
      return row.replace(/^(\s*value\s+\S+\s+\S+\s+)[^\s#]+/,(_,prefix)=>prefix+replace.get(i+1));
    }).join('');
    if(add.length){
      if(next&&!/[\r\n]$/.test(next))next+=newline;
      next+=add.join(newline);
      if(/[\r\n]$/.test(source))next+=newline;
    }
    // If the recomputed model exceeds any limit, nothing is returned or mutated.
    return {source:next,model:solve(next)};
  }
  return Object.freeze({solve,status,fits,canonical,key,limits,shapes,styles,matches,transition,parseRuleLine:(line,n)=>parsePattern(line,n,false),parseActionLine:(line,n)=>parsePattern(line,n,true),parseTestLine:parseTest});
})();
// Templates only emit a single rule. The full programme is type-checked by P3.solve.
const Recipes=(()=>{
 'use strict';
 const templates=[
  ['inverse','Inverse relation',
   'Reverse the endpoints under a second relation. The reverse implication needs its own rule.',
   ['Given relation','Inverse relation'],
   (a,b)=>'?x '+a+' ?y -> ?y '+b+' ?x'],
  ['symmetric','Symmetry',
   'Use only when the relation holds in both directions, such as “is adjacent to”.',
   ['Symmetric relation'],
   a=>'?x '+a+' ?y -> ?y '+a+' ?x'],
  ['transitive','Transitivity',
   'A path of two or more links establishes a direct link of the same kind. A cycle can establish a link back to the starting object.',
   ['Transitive relation'],
   a=>'?x '+a+' ?y & ?y '+a+' ?z -> ?x '+a+' ?z'],
  ['chain','Chain two relations',
   'The target of the first link must be the source of the second. The conclusion links the outer endpoints, which may coincide.',
   ['First link','Second link','Conclusion'],
   (a,b,c)=>'?x '+a+' ?y & ?y '+b+' ?z -> ?x '+c+' ?z'],
  ['commonSource','Shared source, distinct targets',
   'Join two links from the same source. Relate the first target to the second only when the targets are distinct.',
   ['First outgoing link','Second outgoing link','Between targets'],
   (a,b,c)=>'?x '+a+' ?y & ?x '+b+' ?z & ?y != ?z -> ?y '+c+' ?z'],
  ['openSource','Shared source',
   'Join links from the same source and connect their targets. The targets may coincide. Use the distinct-target template if loops should be excluded.',
   ['First outgoing link','Second outgoing link','Between targets'],
   (a,b,c)=>'?x '+a+' ?y & ?x '+b+' ?z -> ?y '+c+' ?z'],
  ['commonTarget','Shared target',
   'Join two links that end at the same object. The conclusion goes from the first source to the second. For Couriers choose covers, within and handles, in that order.',
   ['First incoming link','Second incoming link','Between sources'],
   (a,b,c)=>'?x '+a+' ?z & ?y '+b+' ?z -> ?x '+c+' ?y'],
  ['targetWitness','Shared target, keep target',
   'The second link confirms a condition about the first target. Keep the first source and that target. For Editorial review choose wrote, released and published.',
   ['First incoming link','Required incoming link','Conclusion'],
   (a,b,c)=>'?x '+a+' ?z & ?y '+b+' ?z -> ?x '+c+' ?z'],
  ['negativeInverse','Deny the reverse',
   'An established forward link supplies a denial in the reverse direction. Choose the same relation twice for strict precedence, or a different one if your domain warrants it.',
   ['Forward relation','Reversed relation to deny'],
   (a,b)=>'?x '+a+' ?y -> ! ?y '+b+' ?x'],
  ['exclusive','Explicit exclusion',
   'The first relation denies the second for the same ordered pair. Add a separate rule for the other direction. Positive evidence for the second relation will remain visible as a conflict.',
   ['Given relation','Relation to deny'],
   (a,b)=>'?x '+a+' ?y -> ! ?x '+b+' ?y'],
  ['implication','Direct implication',
   'A link supplies a second relation between the same endpoints in the same direction. Missing evidence has no effect.',
   ['Given relation','Conclusion'],
   (a,b)=>'?x '+a+' ?y -> ?x '+b+' ?y'],
  ['guarded','Chain with distinct endpoints',
   'The two links share a middle object. Skip a match if the conclusion would link the starting object to itself.',
   ['First link','Second link','Conclusion'],
   (a,b,c)=>'?x '+a+' ?y & ?y '+b+' ?z & ?x != ?z -> ?x '+c+' ?z']
 ];
 const list=Object.freeze(templates.map(([id,title,help,roles])=>
    Object.freeze({id,title,help,roles:Object.freeze(roles)})));
 const valid=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(x);
 function line(model,id,ruleName,relations){
   const template=templates.find(t=>t[0]===id);
   if(!template)throw Error('Choose a rule template.');
   if(!valid(ruleName))throw Error('Use a rule name of up to 28 ASCII letters, digits or underscores, starting with a letter.');
   if(!Array.isArray(relations)||relations.length!==template[3].length)
      throw Error('Choose one relation for each slot.');
   for(const name of relations){
     if(!valid(name)||!model.relations.some(r=>r.name===name))
       throw Error('Choose a declared relation for each slot.');
   }
   if((id==='exclusive'||id==='implication')&&relations[0]===relations[1])
     throw Error('Choose different relations for the premise and conclusion.');
   return 'rule '+ruleName+': '+template[4](...relations);
 }
 return Object.freeze({list,line});
})();
// Structural equality of signed rules and actions. A single consistent
// variable renaming must cover the entire premise and every effect.
const Equivalent=(()=>{
 'use strict';
 const variable=s=>s.startsWith('?');
 const pack=xs=>xs.sort().join('|'); // | is excluded by the identifier grammar
 // View a pattern as a labelled multigraph over its variables. Fixed object
 // names are retained in the labels. A head edge has a different label.
 function graph(rule){
  const nodes=new Map(),fixed=[];
  function node(t){
   if(!nodes.has(t))nodes.set(t,{marks:[],edges:new Map()});
   return nodes.get(t);
  }
  function add(atom,kind){
   const {a,r,b}=atom,tag=kind+(atom.neg?'!':'')+r;
   if(!variable(a)&&!variable(b)){
    const [x,y]=r==='!='&&a>b?[b,a]:[a,b];
    fixed.push(tag+' '+x+' '+y);
   }else if(a===b)node(a).marks.push(tag+' self');
   else{
    for(const [x,y,dir] of [[a,b,'out'],[b,a,'in']]){
     if(!variable(x))continue;
     const v=node(x),label=tag+' '+(r==='!='?'either':dir);
     v.marks.push(label+' '+(variable(y)?'?':y));
     if(variable(y)){
      if(!v.edges.has(y))v.edges.set(y,[]);
      v.edges.get(y).push(label);
     }
    }
   }
  }
  if(rule.effects){
   for(const effect of rule.effects){
    // The value namespace contains only fixed names. Assignment direction
    // matters. Other effects share their variables with the premises.
    if(effect.op==='set')fixed.push('set '+effect.a+' '+effect.b);
    else add(effect,'effect '+effect.op+' ');
   }
  }else add(rule.head,'head ');
  for(const atom of rule.body)add(atom,'body ');
  for(const v of nodes.values()){
   for(const [k,labels] of v.edges)v.edges.set(k,pack(labels));
   v.signature=pack(v.marks)+'/'+v.edges.size;
  }
  // Distinguish disconnected groups before exploring any bijections.
  const seen=new Set();
  for(const x of nodes.keys()){
   if(seen.has(x))continue;
   const component=new Set([x]);
   for(const y of component){
    seen.add(y);
    for(const z of nodes.get(y).edges.keys())component.add(z);
   }
   for(const y of component)nodes.get(y).signature+='/'+component.size;
  }
  return {fixed:pack(fixed),nodes};
 }
 function same(a,b){
  if(!Array.isArray(a?.body)||!Array.isArray(b?.body)||a.body.length!==b.body.length)return false;
  if(a.effects||b.effects){
   if(!Array.isArray(a.effects)||!Array.isArray(b.effects)||a.effects.length!==b.effects.length)return false;
  }else if(!a.head||!b.head||a.head.r!==b.head.r||!!a.head.neg!==!!b.head.neg)return false;
  const g=graph(a),h=graph(b);
  if(g.fixed!==h.fixed||g.nodes.size!==h.nodes.size)return false;
  const groups=new Map();
  for(const [y,v] of h.nodes){
   if(!groups.has(v.signature))groups.set(v.signature,[]);
   groups.get(v.signature).push(y);
  }
  const available=new Map();
  for(const [x,u] of g.nodes){
   const group=groups.get(u.signature);
   if(!group)return false;
   available.set(x,group);
  }
  // Pick the most constrained variable on every recursion. For a valid
  // assignment both graphs must also agree on absent edges and multiplicity.
  const bindings=new Map(),taken=new Set();
  function visit(){
   if(bindings.size===g.nodes.size)return true;
   let first=null,best=null;
   for(const [x,group] of available){
    if(bindings.has(x))continue;
    const candidates=[],u=g.nodes.get(x);
    outer:for(const y of group){
     if(taken.has(y))continue;
     const v=h.nodes.get(y);
     for(const [left,right] of bindings)if(u.edges.get(left)!==v.edges.get(right))continue outer;
     candidates.push(y);
    }
    if(!candidates.length)return false;
    if(!best||candidates.length<best.length){first=x;best=candidates}
   }
   for(const y of best){
    bindings.set(first,y);taken.add(y);
    if(visit())return true;
    bindings.delete(first);taken.delete(y);
   }
   return false;
  }
  return visit();
 }
 // Compile the actual template generators with placeholder relation names.
 // All current templates take one or two premise links and an optional guard.
 function coverage(model,recipes,engine){
  if(!recipes)recipes=Recipes;
  if(!engine)engine=P3;
  const shapes=recipes.list.map(t=>{
   const roles=t.roles.map((_,i)=>'R'+i);
   const source=['type Entity box',...roles.map(x=>'relation '+x+' Entity Entity solid')];
   const line=recipes.line({relations:roles.map(name=>({name}))},t.id,'check',roles);
   const shape=engine.solve([...source,line].join('\n')).rules[0];
   return {id:t.id,roles,shape,links:shape.body.filter(z=>z.r!=='!=')};
  });
  return model.rules.map(rule=>{
   const links=rule.body.filter(z=>z.r!=='!='),templates=[];
   for(const t of shapes){
    if(t.links.length!==links.length||t.shape.body.length!==rule.body.length||t.shape.head.neg!==rule.head.neg)continue;
    const orders=links.length===2?[links,[links[1],links[0]]]:[links];
    for(const order of orders){
     const slots=new Map([[t.shape.head.r,rule.head.r]]);
     if(!order.every((term,i)=>{
      const sym=t.links[i].r;
      if(slots.has(sym)&&slots.get(sym)!==term.r)return false;
      slots.set(sym,term.r);return true;
     }))continue;
     // The generator may require two slot values to be distinct.
     try{recipes.line(model,t.id,'check',t.roles.map(role=>slots.get(role)))}
     catch{continue}
     const expand=x=>({...x,r:x.r==='!='?'!=':slots.get(x.r)});
     if(same(rule,{head:expand(t.shape.head),body:t.shape.body.map(expand)})){
      templates.push(t.id);break;
     }
    }
   }
   return {name:rule.name,templates};
  });
 }
 return Object.freeze({same,coverage});
})();
// Explicit alignment is a pure transformation on a complete incoming pack.
// Each identifier is looked up once by its original name and declaration kind.
const Mapping=(()=>{
  'use strict';
  const kinds=['type','object','relation','rule','action','value','test'];
  const id=/^[A-Za-z][A-Za-z0-9_]{0,27}$/;
  const key=(kind,name)=>kind+' '+name;
  const split=s=>s.split(/\r\n?|\n/);
  const fields=['kind','from','to'];
  function rowsOf(rows){
    if(!Array.isArray(rows))throw Error('Provide an array of mapping rows.');
    const seen=new Set(),targets=new Map(),out=[];
    for(const [i,row] of rows.entries()){
      const error=msg=>{throw Error('Map row '+(i+1)+'. '+msg)};
      if(!row||typeof row!=='object'||Array.isArray(row)||
        !fields.every(k=>Object.prototype.hasOwnProperty.call(row,k)&&typeof row[k]==='string')||
        Object.keys(row).some(k=>!fields.includes(k)&&k!=='fresh'))error('Use kind, from and to for each mapping, with an optional boolean fresh.');
      const {kind,from,to,fresh=false}=row;
      if(typeof fresh!=='boolean')error('Use a boolean fresh flag for a new name.');
      if(!kinds.includes(kind))error('Choose type, object, relation, rule, action, value or test.');
      if(!id.test(from)||!id.test(to))error('Names require 1–28 ASCII letters, digits or underscores, starting with a letter.');
      const k=key(kind,from), dest=key(kind,to);
      if(seen.has(k))error('Duplicate mapping of '+k+'. Choose one target.');
      if(targets.has(dest))error('The incoming names '+targets.get(dest)+' and '+from+' both map to '+dest+'. Keep them distinct.');
      seen.add(k);targets.set(dest,from);out.push(fresh?{kind,from,to,fresh:true}:{kind,from,to});
    }
    return out;
  }
  function parse(text){
    if(typeof text!=='string')throw Error('Provide a plain-text map.');
    if(text.length>P3.limits.chars)throw Error('Map exceeds the text limit.');
    const lines=split(text),rows=[];
    if(lines.length>P3.limits.lines)throw Error('Map exceeds the line limit.');
    for(const [i,src] of lines.entries()){
      const line=src.split('#',1)[0].trim();
      if(!line)continue;
      const found=/^(type|object|relation|rule|action|value|test)\s+([a-zA-Z][a-zA-Z0-9_]{0,27})\s*->\s*(?:(new)\s+)?([a-zA-Z][a-zA-Z0-9_]{0,27})$/.exec(line);
      if(!found)throw Error('Map line '+(i+1)+'. Use type Person -> Reader for an existing board term or type Person -> new Patron to create one.');
      rows.push({kind:found[1],from:found[2],to:found[4],fresh:!!found[3]});
    }
    return rowsOf(rows);
  }
  function print(rows){return rowsOf(rows).map(({kind,from,to,fresh})=>key(kind,from)+' -> '+(fresh?'new ':'')+to).join('\n')}
  function index(m){
    const byName=new Map();
    for(const kind of kinds)for(const x of m[kind+'s']||[])byName.set(key(kind,x.name),x);
    return byName;
  }
  function align(baseSource,incomingText,rows){
    const plan=rowsOf(rows);
    if(typeof incomingText!=='string')throw Error('Provide the incoming pack as plain text.');
    if(!plan.length)return {source:incomingText,log:[]};
    const board=index(P3.solve(baseSource));
    let m;
    try{m=P3.solve(incomingText)}
    catch(e){throw Error('Mapping needs a self-contained incoming pack. '+e.message)}
    const pack=index(m),redirect=new Map(),destinations=new Map(),notes=new Map();
    for(const {kind,from,to} of plan){
      const k=key(kind,from);
      if(!pack.has(k))throw Error('Unknown incoming '+k+'. Check spelling and declaration kind.');
      redirect.set(k,to);
    }
    const rename=(kind,s)=>redirect.get(key(kind,s))||s;
    for(const [k,d] of pack){
      const kind=k.split(' ')[0],to=rename(kind,d.name),dest=key(kind,to);
      if(destinations.has(dest))throw Error('Two incoming terms would share '+dest+' ('+destinations.get(dest)+' and '+d.name+'). Use different targets.');
      destinations.set(dest,d.name);
    }
    for(const {kind,to} of plan)if(kind==='rule'||kind==='action'){
      const other=kind==='rule'?'action':'rule',k=key(other,to);
      if(board.has(k)||destinations.has(k))throw Error('Mapped '+kind+' '+to+' overlaps '+other+' '+to+'. Choose another target.');
    }
    // Unmapped declarations are still imported normally. Explicit rows
    // distinguish references to board terms from intentional new names.
    for(const {kind,from,to,fresh} of plan){
      const k=key(kind,to),exists=board.has(k);
      if(fresh&&exists)throw Error('The board already has '+k+'. Remove “new” to share it, or choose a fresh name.');
      if(!fresh&&!exists)throw Error('Unknown board '+k+'. Check the spelling or use “'+key(kind,from)+' -> new '+to+'” to create it explicitly.');
    }
    const term=v=>v.startsWith('?')?v:rename('object',v);
    const literal=x=>x.op==='set'?{...x,a:rename('value',x.a),b:rename('value',x.b)}:
      {...x,a:term(x.a),b:term(x.b),r:x.r==='!='?'!=':rename('relation',x.r)};
    const atom=x=>x.op==='set'?x.a+' '+x.b:P3.key(x.a,x.r,x.b,x.neg);
    function render(d){
      const left=d.body.map(atom).join(' & ');
      const right=d.effects?d.effects.map(x=>x.op+' '+atom(x)).join(' & '):atom(d.head);
      return (d.effects?'action ':'rule ')+d.name+': '+left+' -> '+right;
    }
    // Calculated values share one namespace with literals. Keep the original
    // numeric/date spelling and the operator. Only the identifiers can change.
    function renderValue(d,map){
      const read=v=>map?rename('value',v):v;
      const content=d.op?[d.op,...d.args.map(read)]:d.text.trim().split(/\s+/).slice(2);
      return [d.op?'calc':'value',read(d.name),...content].join(' ');
    }
    function renderTest(d,map){
      const name=map?rename('test',d.name):d.name,read=v=>map?rename('value',v):v;
      return 'test '+name+': '+read(d.left)+' '+d.op+' '+read(d.right)+' -> '+(d.supportOnly?'support ':'')+atom(map?literal(d.head):d.head);
    }
    const out=new Map(),statements=new Map();
    for(const [k,d] of pack){
      const kind=k.split(' ')[0],to=rename(kind,d.name),dest=key(kind,to);
      const existing=board.get(dest),explicit=redirect.has(k);
      const reject=reason=>{throw Error('Cannot align incoming '+k+' with '+dest+'. '+reason)};
      let line,detail='';
      if(kind==='type'){
        const parent=d.parent?rename('type',d.parent):null;
        if(existing&&existing.parent!==parent)reject('Parent types differ ('+(parent||'none')+' and '+(existing.parent||'none')+'). Map the parents first or give the incoming type a fresh name.');
        if(existing&&d.shape!==existing.shape){
          if(!explicit)reject('The shapes differ. To accept the board shape explicitly, use '+k+' -> '+to+'.');
          detail=' Shape changes from '+d.shape+' to '+existing.shape+'.';
        }
        line=dest+' '+(existing?.shape||d.shape)+(parent?' extends '+parent:'');
      }else if(kind==='object'){
        const type=rename('type',d.type);
        if(existing&&existing.type!==type)reject('Object types differ ('+type+' and '+existing.type+'). Map their types first or keep the objects separate.');
        line=dest+' '+type;
      }else if(kind==='relation'){
        const from=rename('type',d.from),target=rename('type',d.to);
        if(existing&&(existing.from!==from||existing.to!==target))reject('Relation endpoints differ ('+from+' to '+target+' and '+existing.from+' to '+existing.to+'). Map the types first or give the relation a fresh name.');
        if(existing&&existing.style!==d.style){
          if(!explicit)reject('The strokes differ. To accept the board stroke explicitly, use '+k+' -> '+to+'.');
          detail=' Stroke changes from '+d.style+' to '+existing.style+'.';
        }
        line=dest+' '+from+' '+target+' '+(existing?.style||d.style);
      }else if(kind==='value'||kind==='test'){
        const renderDecl=kind==='value'?renderValue:renderTest;
        line=renderDecl(d,true);
        if(existing&&renderDecl(existing,false)!==line)reject('The definitions differ. Give the incoming '+kind+' a fresh name.');
      }else{
        const mapped={...d,name:to,body:d.body.map(literal)};
        if(kind==='action')mapped.effects=d.effects.map(literal);
        else mapped.head=literal(d.head);
        line=render(mapped);
        if(existing&&render(existing)!==line){
          if(typeof Equivalent!=='undefined'&&Equivalent.same(mapped,existing))line=render(existing);
          else reject('The two transformation definitions differ. Give the incoming '+kind+' a fresh name.');
        }
      }
      out.set(k,line);
      if(explicit)notes.set(k,(existing?'Shared ':'Renamed ')+k+' → '+to+'.'+detail);
    }
    for(const f of m.facts)if(!f.proof){
      const l=literal(f);
      statements.set(f.line,(f.neg?'deny ':'tell ')+P3.key(l.a,l.r,l.b));
    }
    for(const q of m.queries)statements.set(q.line,q.mood+' '+atom(literal(q)));
    const mappedText=split(incomingText).map((row,i)=>{
      const pos=row.indexOf('#'),code=(pos<0?row:row.slice(0,pos)).trim();
      if(!code)return row;
      const [kind,name]=code.split(/[\s:]+/,2);
      const line=statements.get(i+1)||out.get(key(kind==='calc'?'value':kind,name));
      if(!line)throw Error('Could not map incoming line '+(i+1)+'.');
      return line+(pos<0?'':' '+row.slice(pos));
    }).join('\n');
    // Aligning a historic pack may change the declarations that identify it.
    // Record that origin if the caller exports this intermediate result.
    const legacy=!m.headers?.length&&typeof Packs!=='undefined'&&Packs.identify?
      Packs.identify(incomingText).packs:[];
    const source=[...legacy.map(p=>'# pack '+p.id+'@'+p.version),mappedText].join('\n');
    P3.solve(source);
    return {source,log:plan.map(({kind,from})=>notes.get(key(kind,from)))};
  }
  return Object.freeze({parse,print,align});
})();
// Reusable Pari vocabularies. Linking is performed entirely on copies.
// Only the core solver may accept a combined or rewritten programme.
const Packs = (() => {
  'use strict';
  const splitLines = s => s.split(/\r\n?|\n/);
  const kinds = ['type','object','relation','rule','action','value','test'];
  const unannotated = s => s.split('#',1)[0].trim();
  const isVar = t => t.startsWith('?');

  // Identity belongs to the declarations in a pack. It is provenance,
  // not authentication. Recognise historic files by their actual contents,
  // never by filenames. Entries are generated from the two published kits.
  const legacyFiles=[
    ["abstraction", "0.4", "type Item box\ntype Category triangle\nobject Kite Item\nobject Toy Category\nobject Object Category\nrelation instanceOf Item Category solid\nrelation narrower Category Category double\ntell Kite instanceOf Toy\ntell Toy narrower Object\nrule generalise: ?i instanceOf ?k & ?k narrower ?g -> ?i instanceOf ?g\nask Kite instanceOf Object"],
    ["causality", "0.4", "type Event capsule\nobject Switch Event\nobject Light Event\nobject Bell Event\nrelation causes Event Event double\nrelation before Event Event solid\ntell Switch causes Light\ntell Light before Bell\nrule precedence: ?a causes ?b -> ?a before ?b\nask Switch before Light\nask Light causes Bell"],
    ["containment", "0.4", "# Complete containment can be nested transitively.\ntype Place hexagon\ntype Room box extends Place\ntype Site diamond extends Place\nobject Loft Room\nobject Mill Site\nobject Valley Place\nrelation inside Place Place solid\ntell Loft inside Mill\ntell Mill inside Valley\nrule nest: ?a inside ?b & ?b inside ?c & ?a != ?c -> ?a inside ?c\nask Loft inside Valley"],
    ["couriers", "0.4", "# Each courier handles parcels currently within their zone.\ntype Parcel box\ntype Zone circle\ntype Courier diamond\nobject Fern Parcel\nobject North Zone\nobject South Zone\nobject Lian Courier\nobject Kai Courier\nrelation within Parcel Zone double\nrelation covers Courier Zone solid\nrelation handles Courier Parcel double\ntell Lian covers North\ntell Kai covers South\nrule assign: ?p within ?z & ?c covers ?z -> ?c handles ?p\nask Lian handles Fern\nwant Kai handles Fern"],
    ["editorial-review", "0.4", "# Only an explicit clearance is a publishing credential in this example.\ntype Person circle\ntype Editor diamond extends Person\ntype Article box\nobject Inez Editor\nobject Luca Person\nobject Opal Article\nrelation wrote Person Article solid\nrelation reviewing Editor Article dashed\nrelation cleared Editor Article solid\nrelation canRelease Editor Article double\nrelation released Editor Article double\nrelation published Person Article solid\ntell Luca wrote Opal\ntell Inez reviewing Opal\nrule permit: ?e cleared ?w -> ?e canRelease ?w\nrule credit: ?a wrote ?w & ?e released ?w -> ?a published ?w\naction accept: ?e reviewing ?w -> remove ?e reviewing ?w & add ?e cleared ?w\naction publish: ?e canRelease ?w -> add ?e released ?w\nwant Luca published Opal"],
    ["event-roles", "0.4", "type Person circle\ntype Gift box\ntype Transfer hexagon\nobject Alex Person\nobject Mara Person\nobject Fan Gift\nobject Swap Transfer\nrelation giver Transfer Person solid\nrelation recipient Transfer Person solid\nrelation item Transfer Gift solid\nrelation received Person Gift double\nrelation gaveTo Person Person double\ntell Swap giver Alex\ntell Swap recipient Mara\ntell Swap item Fan\nrule receive: ?e recipient ?who & ?e item ?what -> ?who received ?what\nrule handover: ?e giver ?a & ?e recipient ?b & ?a != ?b -> ?a gaveTo ?b\nask Mara received Fan\nask Alex gaveTo Mara"],
    ["festival", "0.4", "type Event capsule\nobject Doors Event\nobject Reading Event\nobject Music Event\nobject Close Event\nrelation before Event Event solid\ntell Doors before Reading\ntell Reading before Music\ntell Music before Close\nrule order: ?a before ?b & ?b before ?c -> ?a before ?c\nrule reverse: ?a before ?b -> ! ?b before ?a\nask Doors before Close\nask Music before Reading"],
    ["gallery", "0.4", "# A curator's catalogue\ntype Artist circle\ntype Work box\ntype Room hexagon\nobject Mira Artist\nobject Sol Artist\nobject Tide Work\nobject Echo Work\nobject East Room\nobject West Room\n\nrelation made Artist Work solid\nrelation hangsIn Work Room dashed\nrelation exhibitsIn Artist Room double\nrelation createdBy Work Artist solid\n\ntell Mira made Tide\ntell Sol made Echo\ntell Tide hangsIn East\ntell Echo hangsIn West\ndeny Mira exhibitsIn West\n\nrule exhibit: ?a made ?w & ?w hangsIn ?r -> ?a exhibitsIn ?r\nrule credit: ?a made ?w -> ?w createdBy ?a\n\nask Mira exhibitsIn East\nask Sol exhibitsIn East\nask Tide createdBy Mira\nwant Mira exhibitsIn West"],
    ["greenhouse", "0.4", "type Thing circle\ntype Container box extends Thing\ntype SeedTray capsule extends Container\ntype Region hexagon extends Thing\ntype House diamond extends Region\nobject Tray SeedTray\nobject Bay Region\nobject Glass House\n\nrelation inside Thing Region solid\nrelation locatedIn Thing House double\nrelation monitored Container House dashed\ntell Tray inside Bay\ntell Bay inside Glass\nrule nest: ?a inside ?b & ?b inside ?c -> ?a inside ?c\ntell Bay locatedIn Glass\nrule extend: ?a inside ?b & ?b locatedIn ?h -> ?a locatedIn ?h\nask Tray inside Glass\nask Tray locatedIn Glass\nwant Tray monitored Glass"],
    ["hierarchy", "0.4", "type Staff circle\ntype Lead diamond extends Staff\nobject Jia Staff\nobject Ash Lead\nobject Nia Lead\nrelation reportsTo Staff Lead solid\nrelation overseenBy Staff Lead double\ntell Jia reportsTo Ash\ntell Ash reportsTo Nia\nrule directLead: ?s reportsTo ?l -> ?s overseenBy ?l\nrule leadChain: ?s overseenBy ?l & ?l reportsTo ?h & ?s != ?h -> ?s overseenBy ?h\nask Jia overseenBy Nia"],
    ["intention", "0.4", "type Person circle\ntype Task box\nobject Mei Person\nobject Plant Task\nrelation intends Person Task dashed\nrelation finished Person Task solid\nrelation plans Person Task double\ntell Mei intends Plant\nrule plan: ?a intends ?t -> ?a plans ?t\naction complete: ?a intends ?t -> remove ?a intends ?t & add ?a finished ?t\nask Mei plans Plant\nwant Mei finished Plant"],
    ["parcel-delivery", "0.4", "# A parcel is at a depot. Each depot in this example lies in one zone.\ntype Parcel box\ntype Depot hexagon\ntype Zone circle\nobject Fern Parcel\nobject Pier Depot\nobject Park Depot\nobject North Zone\nobject South Zone\nrelation at Parcel Depot solid\nrelation boundFor Parcel Depot dashed\nrelation inZone Depot Zone solid\nrelation within Parcel Zone double\n\ntell Fern at Pier\ntell Fern boundFor Park\ntell Pier inZone North\ntell Park inZone South\n\nrule locate: ?p at ?d & ?d inZone ?z -> ?p within ?z\naction deliver: ?p at ?a & ?p boundFor ?b & ?a != ?b -> remove ?p at ?a & remove ?p boundFor ?b & add ?p at ?b\n\nask Fern within North\nwant Fern within South"],
    ["probability-bands", "0.4", "type Event capsule\ntype Band triangle\ntype Review box\nobject Rain Event\nobject Likely Band\nobject Routine Review\nobject Extra Review\nrelation assessedAs Event Band dashed\nrelation callsFor Band Review solid\nrelation reviewLevel Event Review double\ntell Rain assessedAs Likely\ntell Likely callsFor Extra\nrule handling: ?e assessedAs ?b & ?b callsFor ?r -> ?e reviewLevel ?r\nask Rain reviewLevel Extra"],
    ["rail-network", "0.4", "type Station box\nobject Dune Station\nobject Hill Station\nobject Port Station\nobject Vale Station\nrelation direct Station Station solid\nrelation reaches Station Station dashed\n\ntell Dune direct Hill\ntell Hill direct Port\ntell Port direct Vale\nrule start: ?a direct ?b -> ?a reaches ?b\nrule extend: ?a reaches ?b & ?b direct ?c & ?a != ?c -> ?a reaches ?c\n\nask Dune reaches Vale\nask Vale reaches Dune"],
    ["time", "0.4", "type Event capsule\nobject Dawn Event\nobject Departure Event\nobject Arrival Event\nrelation before Event Event solid\ntell Dawn before Departure\ntell Departure before Arrival\nrule earlier: ?a before ?b & ?b before ?c -> ?a before ?c\nrule strict: ?a before ?b -> ! ?b before ?a\nask Dawn before Arrival\nask Arrival before Dawn"],
    ["tool-lending", "0.4", "type Reader circle\ntype Tool diamond\ntype Branch hexagon\nobject Ava Reader\nobject Leo Reader\nobject Drill Tool\nobject Saw Tool\nobject River Branch\nrelation holds Reader Tool solid\nrelation requests Reader Tool dashed\nrelation storedAt Tool Branch solid\nrelation belongsTo Tool Branch double\nrelation responsible Reader Tool double\ntell Drill belongsTo River\ntell Saw belongsTo River\ntell Saw storedAt River\ntell Drill storedAt River\ntell Ava requests Drill\ntell Leo requests Saw\nrule custody: ?r holds ?t -> ?r responsible ?t\naction lend: ?r requests ?t & ?t storedAt ?b -> remove ?t storedAt ?b & remove ?r requests ?t & add ?r holds ?t\naction returnTool: ?r holds ?t & ?t belongsTo ?b -> remove ?r holds ?t & add ?t storedAt ?b\nask Ava responsible Drill\nask Leo responsible Saw"],
    ["workshop", "0.4", "type Person circle\ntype Fellow diamond extends Person\ntype Tool box\nobject Ari Fellow\nobject Lin Person\nobject Lathe Tool\nobject Saw Tool\nrelation trained Person Tool solid\nrelation suspended Person Tool dashed\nrelation mayUse Person Tool double\n\ntell Ari trained Lathe\ntell Ari suspended Lathe\ntell Lin trained Saw\nrule qualify: ?p trained ?t -> ?p mayUse ?t\nrule stop: ?p suspended ?t -> ! ?p mayUse ?t\n\nask Ari mayUse Lathe\nask Lin mayUse Lathe\nwant Lin mayUse Saw"],
    ["abstraction", "0.4", "type Item box\ntype Category triangle\nrelation instanceOf Item Category solid\nrelation narrower Category Category double\nrule generalise: ?i instanceOf ?k & ?k narrower ?g -> ?i instanceOf ?g"],
    ["causality", "0.4", "type Event capsule\nrelation causes Event Event double\nrelation before Event Event solid\nrule precedence: ?a causes ?b -> ?a before ?b"],
    ["containment", "0.4", "type Place hexagon\ntype Room box extends Place\ntype Site diamond extends Place\nrelation inside Place Place solid\nrule nest: ?a inside ?b & ?b inside ?c & ?a != ?c -> ?a inside ?c"],
    ["couriers", "0.4", "type Parcel box\ntype Zone circle\ntype Courier diamond\nrelation within Parcel Zone double\nrelation covers Courier Zone solid\nrelation handles Courier Parcel double\nrule assign: ?p within ?z & ?c covers ?z -> ?c handles ?p"],
    ["editorial-review", "0.4", "type Person circle\ntype Editor diamond extends Person\ntype Article box\nrelation wrote Person Article solid\nrelation reviewing Editor Article dashed\nrelation cleared Editor Article solid\nrelation canRelease Editor Article double\nrelation released Editor Article double\nrelation published Person Article solid\nrule permit: ?e cleared ?w -> ?e canRelease ?w\nrule credit: ?a wrote ?w & ?e released ?w -> ?a published ?w\naction accept: ?e reviewing ?w -> remove ?e reviewing ?w & add ?e cleared ?w\naction publish: ?e canRelease ?w -> add ?e released ?w"],
    ["event-roles", "0.4", "type Person circle\ntype Gift box\ntype Transfer hexagon\nrelation giver Transfer Person solid\nrelation recipient Transfer Person solid\nrelation item Transfer Gift solid\nrelation received Person Gift double\nrelation gaveTo Person Person double\nrule receive: ?e recipient ?who & ?e item ?what -> ?who received ?what\nrule handover: ?e giver ?a & ?e recipient ?b & ?a != ?b -> ?a gaveTo ?b"],
    ["festival", "0.4", "type Event capsule\nrelation before Event Event solid\nrule order: ?a before ?b & ?b before ?c -> ?a before ?c\nrule reverse: ?a before ?b -> ! ?b before ?a"],
    ["gallery", "0.4", "type Artist circle\ntype Work box\ntype Room hexagon\nrelation made Artist Work solid\nrelation hangsIn Work Room dashed\nrelation exhibitsIn Artist Room double\nrelation createdBy Work Artist solid\nrule exhibit: ?a made ?w & ?w hangsIn ?r -> ?a exhibitsIn ?r\nrule credit: ?a made ?w -> ?w createdBy ?a"],
    ["greenhouse", "0.4", "type Thing circle\ntype Container box extends Thing\ntype SeedTray capsule extends Container\ntype Region hexagon extends Thing\ntype House diamond extends Region\nrelation inside Thing Region solid\nrelation locatedIn Thing House double\nrelation monitored Container House dashed\nrule nest: ?a inside ?b & ?b inside ?c -> ?a inside ?c\nrule extend: ?a inside ?b & ?b locatedIn ?h -> ?a locatedIn ?h"],
    ["hierarchy", "0.4", "type Staff circle\ntype Lead diamond extends Staff\nrelation reportsTo Staff Lead solid\nrelation overseenBy Staff Lead double\nrule directLead: ?s reportsTo ?l -> ?s overseenBy ?l\nrule leadChain: ?s overseenBy ?l & ?l reportsTo ?h & ?s != ?h -> ?s overseenBy ?h"],
    ["intention", "0.4", "type Person circle\ntype Task box\nrelation intends Person Task dashed\nrelation finished Person Task solid\nrelation plans Person Task double\nrule plan: ?a intends ?t -> ?a plans ?t\naction complete: ?a intends ?t -> remove ?a intends ?t & add ?a finished ?t"],
    ["parcel-delivery", "0.4", "type Parcel box\ntype Depot hexagon\ntype Zone circle\nrelation at Parcel Depot solid\nrelation boundFor Parcel Depot dashed\nrelation inZone Depot Zone solid\nrelation within Parcel Zone double\nrule locate: ?p at ?d & ?d inZone ?z -> ?p within ?z\naction deliver: ?p at ?a & ?p boundFor ?b & ?a != ?b -> remove ?p at ?a & remove ?p boundFor ?b & add ?p at ?b"],
    ["probability-bands", "0.4", "type Event capsule\ntype Band triangle\ntype Review box\nrelation assessedAs Event Band dashed\nrelation callsFor Band Review solid\nrelation reviewLevel Event Review double\nrule handling: ?e assessedAs ?b & ?b callsFor ?r -> ?e reviewLevel ?r"],
    ["rail-network", "0.4", "type Station box\nrelation direct Station Station solid\nrelation reaches Station Station dashed\nrule start: ?a direct ?b -> ?a reaches ?b\nrule extend: ?a reaches ?b & ?b direct ?c & ?a != ?c -> ?a reaches ?c"],
    ["time", "0.4", "type Event capsule\nrelation before Event Event solid\nrule earlier: ?a before ?b & ?b before ?c -> ?a before ?c\nrule strict: ?a before ?b -> ! ?b before ?a"],
    ["tool-lending", "0.4", "type Reader circle\ntype Tool diamond\ntype Branch hexagon\nrelation holds Reader Tool solid\nrelation requests Reader Tool dashed\nrelation storedAt Tool Branch solid\nrelation belongsTo Tool Branch double\nrelation responsible Reader Tool double\nrule custody: ?r holds ?t -> ?r responsible ?t\naction lend: ?r requests ?t & ?t storedAt ?b -> remove ?t storedAt ?b & remove ?r requests ?t & add ?r holds ?t\naction returnTool: ?r holds ?t & ?t belongsTo ?b -> remove ?r holds ?t & add ?t storedAt ?b"],
    ["workshop", "0.4", "type Person circle\ntype Fellow diamond extends Person\ntype Tool box\nrelation trained Person Tool solid\nrelation suspended Person Tool dashed\nrelation mayUse Person Tool double\nrule qualify: ?p trained ?t -> ?p mayUse ?t\nrule stop: ?p suspended ?t -> ! ?p mayUse ?t"],
    ["abstraction", "0.5", "type Item box\ntype Category triangle\n\nobject Kite Item\nobject Toy Category\nobject Object Category\nobject Supervisor Category\nobject Worker Category\nobject Keepsake Category\nobject Fan Item\n\nrelation instanceOf Item Category solid\nrelation narrower Category Category double\n\ntell Kite instanceOf Toy\ntell Toy narrower Object\ntell Supervisor narrower Worker\ntell Fan instanceOf Keepsake\ndeny Kite instanceOf Object\n\nrule generalise: ?i instanceOf ?k & ?k narrower ?g -> ?i instanceOf ?g\naction withdrawDenial: ?i instanceOf ?k & ! ?i instanceOf ?k -> remove ! ?i instanceOf ?k\n\nask Kite instanceOf Object"],
    ["causality", "0.5", "type Event capsule\n\nobject Switch Event\nobject Light Event\nobject Bell Event\n\nrelation causes Event Event double\nrelation before Event Event solid\n\ntell Switch causes Light\ntell Light before Bell\ndeny Switch causes Bell\n\nrule precedence: ?a causes ?b -> ?a before ?b\naction retractCause: ?a causes ?b -> remove ?a causes ?b\n\nask Switch before Light\nask Light causes Bell"],
    ["containment", "0.5", "type Thing circle\ntype Region hexagon extends Thing\ntype Place hexagon extends Region\ntype Room box extends Place\ntype Site diamond extends Place\ntype House diamond extends Region\n\nobject Loft Room\nobject Mill Site\nobject Valley Place\nobject Glass House\n\nrelation inside Thing Region solid\n\ntell Loft inside Mill\ntell Mill inside Valley\ntell Glass inside Mill\ndeny Valley inside Mill\n\nrule nest: ?a inside ?b & ?b inside ?c & ?a != ?c -> ?a inside ?c\naction detach: ?x inside ?y -> remove ?x inside ?y\n\nask Loft inside Valley"],
    ["couriers", "0.5", "type Parcel box\ntype Zone circle\ntype Courier diamond\n\nobject Fern Parcel\nobject North Zone\nobject South Zone\nobject Lian Courier\nobject Kai Courier\n\nrelation within Parcel Zone double\nrelation covers Courier Zone solid\nrelation handles Courier Parcel double\n\ntell Lian covers North\ntell Kai covers South\ndeny Lian covers South\n\nrule assign: ?p within ?z & ?c covers ?z -> ?c handles ?p\naction endShift: ?c covers ?z -> remove ?c covers ?z\n\nask Lian handles Fern\nwant Kai handles Fern"],
    ["editorial-review", "0.5", "type Person circle\ntype Editor diamond extends Person\ntype Article box\ntype Tool diamond\ntype Branch hexagon\n\nobject Inez Editor\nobject Luca Person\nobject Opal Article\nobject Press Tool\nobject River Branch\n\nrelation wrote Person Article solid\nrelation reviewing Editor Article dashed\nrelation cleared Editor Article solid\nrelation canRelease Editor Article double\nrelation released Editor Article double\nrelation published Person Article solid\nrelation needs Article Tool solid\nrelation storedAt Tool Branch solid\nrelation printableAt Article Branch double\n\ntell Luca wrote Opal\ntell Inez reviewing Opal\ntell Opal needs Press\n\nrule permit: ?e cleared ?w -> ?e canRelease ?w\nrule publishCredit: ?a wrote ?w & ?e released ?w -> ?a published ?w\naction accept: ?e reviewing ?w -> remove ?e reviewing ?w & add ?e cleared ?w\naction publish: ?e canRelease ?w -> add ?e released ?w\nrule printingSite: ?a needs ?t & ?t storedAt ?b -> ?a printableAt ?b\n\nwant Luca published Opal\nask Opal printableAt River"],
    ["event-roles", "0.5", "type Person circle\ntype Item box\ntype Category triangle\ntype Transfer hexagon\n\nobject Alex Person\nobject Mara Person\nobject Fan Item\nobject Swap Transfer\n\nrelation giver Transfer Person solid\nrelation recipient Transfer Person solid\nrelation item Transfer Item solid\nrelation received Person Item double\nrelation gaveTo Person Person double\nrelation instanceOf Item Category solid\nrelation receivedKind Person Category double\n\ntell Swap giver Alex\ntell Swap recipient Mara\ntell Swap item Fan\n\nrule receive: ?e recipient ?who & ?e item ?what -> ?who received ?what\nrule handover: ?e giver ?a & ?e recipient ?b & ?a != ?b -> ?a gaveTo ?b\nrule receivedCategory: ?p received ?i & ?i instanceOf ?k -> ?p receivedKind ?k\naction returnToGiver: ?t recipient ?b & ?t giver ?a & ?a != ?b -> remove ?t recipient ?b & add ?t recipient ?a\n\nask Mara received Fan\nask Alex gaveTo Mara"],
    ["festival", "0.5", "type Event capsule\ntype Tool diamond\ntype Person circle\n\nobject Doors Event\nobject Reading Event\nobject Music Event\nobject Close Event\nobject Lin Person\nobject Saw Tool\n\nrelation before Event Event solid\nrelation usesTool Event Tool solid\nrelation mayUse Person Tool double\nrelation canAssist Person Event double\n\ntell Doors before Reading\ntell Reading before Music\ntell Music before Close\ntell Reading usesTool Saw\n\nrule order: ?a before ?b & ?b before ?c -> ?a before ?c\nrule reverse: ?a before ?b -> ! ?b before ?a\nrule staffEvent: ?p mayUse ?t & ?e usesTool ?t -> ?p canAssist ?e\naction releaseTool: ?e usesTool ?t -> remove ?e usesTool ?t\n\nask Doors before Close\nask Music before Reading\nask Lin canAssist Reading"],
    ["gallery", "0.5", "type Artist circle\ntype Work box\ntype Thing circle\ntype Region hexagon extends Thing\ntype Place hexagon extends Region\ntype Room box extends Place\ntype Site diamond extends Place\ntype Station box\n\nobject Mira Artist\nobject Sol Artist\nobject Tide Work\nobject Echo Work\nobject East Room\nobject West Room\nobject Dune Station\nobject Vale Station\nobject Mill Site\n\nrelation made Artist Work solid\nrelation hangsIn Work Room dashed\nrelation exhibitsIn Artist Room double\nrelation createdBy Work Artist solid\nrelation nearStation Room Station solid\nrelation reaches Station Station dashed\nrelation onward Room Station double\nrelation inside Thing Region solid\n\ntell Mira made Tide\ntell Sol made Echo\ntell Tide hangsIn East\ntell Echo hangsIn West\ndeny Mira exhibitsIn West\ntell East nearStation Dune\ntell East inside Mill\n\nrule exhibit: ?a made ?w & ?w hangsIn ?r -> ?a exhibitsIn ?r\nrule artworkCredit: ?a made ?w -> ?w createdBy ?a\nrule routeFromRoom: ?r nearStation ?s & ?s reaches ?d -> ?r onward ?d\naction takeDown: ?w hangsIn ?r -> remove ?w hangsIn ?r & add ! ?w hangsIn ?r\n\nask Mira exhibitsIn East\nask Sol exhibitsIn East\nask Tide createdBy Mira\nwant Mira exhibitsIn West\nask East onward Vale"],
    ["greenhouse", "0.5", "type Thing circle\ntype Container box extends Thing\ntype SeedTray capsule extends Container\ntype Region hexagon extends Thing\ntype House diamond extends Region\n\nobject Tray SeedTray\nobject Bay Region\nobject Glass House\n\nrelation inside Thing Region solid\nrelation locatedIn Thing House double\nrelation monitored Container House dashed\nrelation needsMonitor Container House dashed\n\ntell Tray inside Bay\ntell Bay inside Glass\ntell Bay locatedIn Glass\ntell Tray needsMonitor Glass\n\nrule nest: ?a inside ?b & ?b inside ?c & ?a != ?c -> ?a inside ?c\nrule houseLocation: ?a inside ?b & ?b locatedIn ?h -> ?a locatedIn ?h\naction monitor: ?t needsMonitor ?h & ?t locatedIn ?h -> remove ?t needsMonitor ?h & add ?t monitored ?h\n\nask Tray inside Glass\nask Tray locatedIn Glass\nwant Tray monitored Glass"],
    ["hierarchy", "0.5", "type Item box\ntype Staff circle extends Item\ntype Lead diamond extends Staff\ntype Category triangle\n\nobject Jia Staff\nobject Ash Lead\nobject Nia Lead\nobject Supervisor Category\n\nrelation reportsTo Staff Lead solid\nrelation overseenBy Staff Lead double\nrelation instanceOf Item Category solid\n\ntell Jia reportsTo Ash\ntell Ash reportsTo Nia\ntell Ash instanceOf Supervisor\ndeny Nia reportsTo Ash\n\nrule directLead: ?s reportsTo ?l -> ?s overseenBy ?l\nrule leadChain: ?s overseenBy ?l & ?l reportsTo ?h & ?s != ?h -> ?s overseenBy ?h\naction vacatePost: ?s reportsTo ?l -> remove ?s reportsTo ?l\n\nask Jia overseenBy Nia"],
    ["intention", "0.5", "type Person circle\ntype Event capsule\ntype Task box extends Event\ntype Band triangle\n\nobject Mei Person\nobject Plant Task\nobject Likely Band\n\nrelation intends Person Task dashed\nrelation finished Person Task solid\nrelation plans Person Task double\nrelation assessedAs Event Band dashed\n\ntell Mei intends Plant\ntell Plant assessedAs Likely\ndeny Mei finished Plant\n\nrule plan: ?a intends ?t -> ?a plans ?t\naction complete: ?a intends ?t -> remove ?a intends ?t & add ?a finished ?t\n\nask Mei plans Plant\nwant Mei finished Plant"],
    ["parcel-delivery", "0.5", "type Parcel box\ntype Depot hexagon\ntype Zone circle\n\nobject Fern Parcel\nobject Pier Depot\nobject Park Depot\nobject North Zone\nobject South Zone\n\nrelation at Parcel Depot solid\nrelation boundFor Parcel Depot dashed\nrelation inZone Depot Zone solid\nrelation within Parcel Zone double\n\ntell Fern at Pier\ntell Fern boundFor Park\ntell Pier inZone North\ntell Park inZone South\n\nrule locate: ?p at ?d & ?d inZone ?z -> ?p within ?z\naction deliver: ?p at ?a & ?p boundFor ?b & ?a != ?b -> remove ?p at ?a & remove ?p boundFor ?b & add ?p at ?b\n\nask Fern within North\nwant Fern within South"],
    ["probability-bands", "0.5", "type Event capsule\ntype Band triangle\ntype Review box\n\nobject Rain Event\nobject Likely Band\nobject Routine Review\nobject Extra Review\nobject Unlikely Band\n\nrelation assessedAs Event Band dashed\nrelation callsFor Band Review solid\nrelation reviewLevel Event Review double\nrelation revisedTo Event Band dashed\n\ntell Rain assessedAs Likely\ntell Likely callsFor Extra\ntell Rain revisedTo Unlikely\ntell Unlikely callsFor Routine\ndeny Rain reviewLevel Extra\n\nrule handling: ?e assessedAs ?b & ?b callsFor ?r -> ?e reviewLevel ?r\naction revise: ?e assessedAs ?a & ?e revisedTo ?b & ?a != ?b -> remove ?e assessedAs ?a & remove ?e revisedTo ?b & add ?e assessedAs ?b\n\nask Rain reviewLevel Extra"],
    ["rail-network", "0.5", "type Station box\n\nobject Dune Station\nobject Hill Station\nobject Port Station\nobject Vale Station\n\nrelation direct Station Station solid\nrelation reaches Station Station dashed\n\ntell Dune direct Hill\ntell Hill direct Port\ntell Port direct Vale\ndeny Vale reaches Dune\n\nrule start: ?a direct ?b -> ?a reaches ?b\nrule railPath: ?a reaches ?b & ?b direct ?c & ?a != ?c -> ?a reaches ?c\naction closeLink: ?a direct ?b -> remove ?a direct ?b & add ! ?a direct ?b\n\nask Dune reaches Vale\nask Vale reaches Dune"],
    ["time", "0.5", "type Event capsule\n\nobject Dawn Event\nobject Departure Event\nobject Arrival Event\nobject Switch Event\nobject Doors Event\n\nrelation before Event Event solid\n\ntell Dawn before Departure\ntell Departure before Arrival\ntell Arrival before Switch\ntell Arrival before Doors\n\nrule order: ?a before ?b & ?b before ?c -> ?a before ?c\nrule reverse: ?a before ?b -> ! ?b before ?a\naction withdrawOrder: ?a before ?b -> remove ?a before ?b\n\nask Dawn before Arrival\nask Arrival before Dawn"],
    ["tool-lending", "0.5", "type Reader circle\ntype Tool diamond\ntype Branch hexagon\ntype Person circle\n\nobject Ava Reader\nobject Leo Reader\nobject Drill Tool\nobject Saw Tool\nobject River Branch\nobject Press Tool\n\nrelation holds Reader Tool solid\nrelation requests Reader Tool dashed\nrelation storedAt Tool Branch solid\nrelation belongsTo Tool Branch double\nrelation responsible Reader Tool double\nrelation mayUse Person Tool double\nrelation hasOptionAt Person Branch double\n\ntell Drill belongsTo River\ntell Saw belongsTo River\ntell Saw storedAt River\ntell Drill storedAt River\ntell Ava requests Drill\ntell Leo requests Saw\ntell Press belongsTo River\ntell Press storedAt River\ndeny Ava requests Saw\n\nrule custody: ?r holds ?t -> ?r responsible ?t\naction lend: ?r requests ?t & ?t storedAt ?b -> remove ?t storedAt ?b & remove ?r requests ?t & add ?r holds ?t\naction returnTool: ?r holds ?t & ?t belongsTo ?b -> remove ?r holds ?t & add ?t storedAt ?b\nrule optionAt: ?p mayUse ?t & ?t storedAt ?b -> ?p hasOptionAt ?b\n\nask Ava responsible Drill\nask Leo responsible Saw"],
    ["workshop", "0.5", "type Person circle\ntype Fellow diamond extends Person\ntype Tool diamond\n\nobject Ari Fellow\nobject Lin Person\nobject Lathe Tool\nobject Saw Tool\n\nrelation trained Person Tool solid\nrelation suspended Person Tool dashed\nrelation mayUse Person Tool double\n\ntell Ari trained Lathe\ntell Ari suspended Lathe\ntell Lin trained Saw\ndeny Lin trained Lathe\n\nrule qualify: ?p trained ?t -> ?p mayUse ?t\nrule stop: ?p suspended ?t -> ! ?p mayUse ?t\naction reinstate: ?p suspended ?t -> remove ?p suspended ?t\n\nask Ari mayUse Lathe\nask Lin mayUse Lathe\nwant Lin mayUse Saw"],
    ["abstraction", "0.5", "type Item box\ntype Category triangle\nrelation instanceOf Item Category solid\nrelation narrower Category Category double\nrule generalise: ?i instanceOf ?k & ?k narrower ?g -> ?i instanceOf ?g\naction withdrawDenial: ?i instanceOf ?k & ! ?i instanceOf ?k -> remove ! ?i instanceOf ?k"],
    ["causality", "0.5", "type Event capsule\nrelation causes Event Event double\nrelation before Event Event solid\nrule precedence: ?a causes ?b -> ?a before ?b\naction retractCause: ?a causes ?b -> remove ?a causes ?b"],
    ["containment", "0.5", "type Thing circle\ntype Region hexagon extends Thing\ntype Place hexagon extends Region\ntype Room box extends Place\ntype Site diamond extends Place\ntype House diamond extends Region\nrelation inside Thing Region solid\nrule nest: ?a inside ?b & ?b inside ?c & ?a != ?c -> ?a inside ?c\naction detach: ?x inside ?y -> remove ?x inside ?y"],
    ["couriers", "0.5", "type Parcel box\ntype Zone circle\ntype Courier diamond\nrelation within Parcel Zone double\nrelation covers Courier Zone solid\nrelation handles Courier Parcel double\nrule assign: ?p within ?z & ?c covers ?z -> ?c handles ?p\naction endShift: ?c covers ?z -> remove ?c covers ?z"],
    ["editorial-review", "0.5", "type Person circle\ntype Editor diamond extends Person\ntype Article box\ntype Tool diamond\ntype Branch hexagon\nrelation wrote Person Article solid\nrelation reviewing Editor Article dashed\nrelation cleared Editor Article solid\nrelation canRelease Editor Article double\nrelation released Editor Article double\nrelation published Person Article solid\nrelation needs Article Tool solid\nrelation storedAt Tool Branch solid\nrelation printableAt Article Branch double\nrule permit: ?e cleared ?w -> ?e canRelease ?w\nrule publishCredit: ?a wrote ?w & ?e released ?w -> ?a published ?w\nrule printingSite: ?a needs ?t & ?t storedAt ?b -> ?a printableAt ?b\naction accept: ?e reviewing ?w -> remove ?e reviewing ?w & add ?e cleared ?w\naction publish: ?e canRelease ?w -> add ?e released ?w"],
    ["event-roles", "0.5", "type Person circle\ntype Item box\ntype Category triangle\ntype Transfer hexagon\nrelation giver Transfer Person solid\nrelation recipient Transfer Person solid\nrelation item Transfer Item solid\nrelation received Person Item double\nrelation gaveTo Person Person double\nrelation instanceOf Item Category solid\nrelation receivedKind Person Category double\nrule receive: ?e recipient ?who & ?e item ?what -> ?who received ?what\nrule handover: ?e giver ?a & ?e recipient ?b & ?a != ?b -> ?a gaveTo ?b\nrule receivedCategory: ?p received ?i & ?i instanceOf ?k -> ?p receivedKind ?k\naction returnToGiver: ?t recipient ?b & ?t giver ?a & ?a != ?b -> remove ?t recipient ?b & add ?t recipient ?a"],
    ["festival", "0.5", "type Event capsule\ntype Tool diamond\ntype Person circle\nrelation before Event Event solid\nrelation usesTool Event Tool solid\nrelation mayUse Person Tool double\nrelation canAssist Person Event double\nrule order: ?a before ?b & ?b before ?c -> ?a before ?c\nrule reverse: ?a before ?b -> ! ?b before ?a\nrule staffEvent: ?p mayUse ?t & ?e usesTool ?t -> ?p canAssist ?e\naction releaseTool: ?e usesTool ?t -> remove ?e usesTool ?t"],
    ["gallery", "0.5", "type Artist circle\ntype Work box\ntype Thing circle\ntype Region hexagon extends Thing\ntype Place hexagon extends Region\ntype Room box extends Place\ntype Site diamond extends Place\ntype Station box\nrelation made Artist Work solid\nrelation hangsIn Work Room dashed\nrelation exhibitsIn Artist Room double\nrelation createdBy Work Artist solid\nrelation nearStation Room Station solid\nrelation reaches Station Station dashed\nrelation onward Room Station double\nrelation inside Thing Region solid\nrule exhibit: ?a made ?w & ?w hangsIn ?r -> ?a exhibitsIn ?r\nrule artworkCredit: ?a made ?w -> ?w createdBy ?a\nrule routeFromRoom: ?r nearStation ?s & ?s reaches ?d -> ?r onward ?d\naction takeDown: ?w hangsIn ?r -> remove ?w hangsIn ?r & add ! ?w hangsIn ?r"],
    ["greenhouse", "0.5", "type Thing circle\ntype Container box extends Thing\ntype SeedTray capsule extends Container\ntype Region hexagon extends Thing\ntype House diamond extends Region\nrelation inside Thing Region solid\nrelation locatedIn Thing House double\nrelation monitored Container House dashed\nrelation needsMonitor Container House dashed\nrule nest: ?a inside ?b & ?b inside ?c & ?a != ?c -> ?a inside ?c\nrule houseLocation: ?a inside ?b & ?b locatedIn ?h -> ?a locatedIn ?h\naction monitor: ?t needsMonitor ?h & ?t locatedIn ?h -> remove ?t needsMonitor ?h & add ?t monitored ?h"],
    ["hierarchy", "0.5", "type Item box\ntype Staff circle extends Item\ntype Lead diamond extends Staff\ntype Category triangle\nrelation reportsTo Staff Lead solid\nrelation overseenBy Staff Lead double\nrelation instanceOf Item Category solid\nrule directLead: ?s reportsTo ?l -> ?s overseenBy ?l\nrule leadChain: ?s overseenBy ?l & ?l reportsTo ?h & ?s != ?h -> ?s overseenBy ?h\naction vacatePost: ?s reportsTo ?l -> remove ?s reportsTo ?l"],
    ["intention", "0.5", "type Person circle\ntype Event capsule\ntype Task box extends Event\ntype Band triangle\nrelation intends Person Task dashed\nrelation finished Person Task solid\nrelation plans Person Task double\nrelation assessedAs Event Band dashed\nrule plan: ?a intends ?t -> ?a plans ?t\naction complete: ?a intends ?t -> remove ?a intends ?t & add ?a finished ?t"],
    ["parcel-delivery", "0.5", "type Parcel box\ntype Depot hexagon\ntype Zone circle\nrelation at Parcel Depot solid\nrelation boundFor Parcel Depot dashed\nrelation inZone Depot Zone solid\nrelation within Parcel Zone double\nrule locate: ?p at ?d & ?d inZone ?z -> ?p within ?z\naction deliver: ?p at ?a & ?p boundFor ?b & ?a != ?b -> remove ?p at ?a & remove ?p boundFor ?b & add ?p at ?b"],
    ["probability-bands", "0.5", "type Event capsule\ntype Band triangle\ntype Review box\nrelation assessedAs Event Band dashed\nrelation callsFor Band Review solid\nrelation reviewLevel Event Review double\nrelation revisedTo Event Band dashed\nrule handling: ?e assessedAs ?b & ?b callsFor ?r -> ?e reviewLevel ?r\naction revise: ?e assessedAs ?a & ?e revisedTo ?b & ?a != ?b -> remove ?e assessedAs ?a & remove ?e revisedTo ?b & add ?e assessedAs ?b"],
    ["rail-network", "0.5", "type Station box\nrelation direct Station Station solid\nrelation reaches Station Station dashed\nrule start: ?a direct ?b -> ?a reaches ?b\nrule railPath: ?a reaches ?b & ?b direct ?c & ?a != ?c -> ?a reaches ?c\naction closeLink: ?a direct ?b -> remove ?a direct ?b & add ! ?a direct ?b"],
    ["time", "0.5", "type Event capsule\nrelation before Event Event solid\nrule order: ?a before ?b & ?b before ?c -> ?a before ?c\nrule reverse: ?a before ?b -> ! ?b before ?a\naction withdrawOrder: ?a before ?b -> remove ?a before ?b"],
    ["tool-lending", "0.5", "type Reader circle\ntype Tool diamond\ntype Branch hexagon\ntype Person circle\nrelation holds Reader Tool solid\nrelation requests Reader Tool dashed\nrelation storedAt Tool Branch solid\nrelation belongsTo Tool Branch double\nrelation responsible Reader Tool double\nrelation mayUse Person Tool double\nrelation hasOptionAt Person Branch double\nrule custody: ?r holds ?t -> ?r responsible ?t\nrule optionAt: ?p mayUse ?t & ?t storedAt ?b -> ?p hasOptionAt ?b\naction lend: ?r requests ?t & ?t storedAt ?b -> remove ?t storedAt ?b & remove ?r requests ?t & add ?r holds ?t\naction returnTool: ?r holds ?t & ?t belongsTo ?b -> remove ?r holds ?t & add ?t storedAt ?b"],
    ["workshop", "0.5", "type Person circle\ntype Fellow diamond extends Person\ntype Tool diamond\nrelation trained Person Tool solid\nrelation suspended Person Tool dashed\nrelation mayUse Person Tool double\nrule qualify: ?p trained ?t -> ?p mayUse ?t\nrule stop: ?p suspended ?t -> ! ?p mayUse ?t\naction reinstate: ?p suspended ?t -> remove ?p suspended ?t"]
  ];
  const exact=new Map(),normalised=new Map();
  const headerStart=/^\s*#\s*pack(?:\s|$)/i;
  const headerLine=/^\s*#\s*pack\s+([A-Za-z][A-Za-z0-9_-]{0,95})@(\d+\.\d+(?:\.\d+)?(?:[+-][A-Za-z0-9_.-]+)?)\s*$/;
  const header=({id,version})=>'# pack '+id+'@'+version;
  const clean=src=>src.replace(/\r\n?/g,'\n').trim();
  // The fallback ignores comments, whitespace and declaration order, so
  // canonical exports remain identifiable. Any changed statement breaks it.
  const declarations=src=>splitLines(src).map(unannotated).filter(Boolean).map(s=>s.replace(/\s+/g,' ')).sort().join('\n');
  for(const [id,version,text] of legacyFiles){
    for(const [index,k] of [[exact,clean(text)],[normalised,declarations(text)]]){
      const prior=index.get(k);
      if(prior&&prior.id!==id)throw Error('Ambiguous legacy pack identity.');
      index.set(k,{id,version:prior?prior.version+'+'+version:version});
    }
  }
  function combine(...groups){
    const result=new Map();
    for(const {id,version} of groups.flat()){
      const old=result.get(id);
      if(old&&old!==version){
        // The 0.4 and 0.5 parcel schemas were byte-identical. An unsigned
        // copy is compatible with either, but cannot certify a release.
        if(id==='parcel-delivery'&&[old,version].includes('0.4+0.5')&&[old,version].some(v=>v==='0.4'||v==='0.5')){
          result.set(id,old==='0.4+0.5'?version:old);continue;
        }
        throw Error('Pack version conflict for '+id+' ('+old+' and '+version+'). Use one release, migrate explicitly, or prefix a complete pack to keep it separate.');
      }
      result.set(id,version);
    }
    return Array.from(result,([id,version])=>({id,version}));
  }
  function identify(source){
    if(typeof source!=='string')throw Error('Provide a plain-text pack.');
    if(source.length>P3.limits.chars)throw Error('Pack exceeds the character limit. Split it into smaller packs.');
    const rows=splitLines(source);
    if(rows.length>P3.limits.lines)throw Error('Pack exceeds the line limit. Split it into smaller packs.');
    const found=[];
    for(const [i,row] of rows.entries()){
      if(!headerStart.test(row))continue;
      const m=headerLine.exec(row);
      if(!m)throw Error('Pack line '+(i+1)+'. Invalid header. Use # pack gallery@0.6 on its own line.');
      found.push({id:m[1],version:m[2]});
    }
    if(found.length)return {packs:combine(found),warnings:[]};
    const body=declarations(source);
    if(!body)return {packs:[],warnings:[]};
    const entry=exact.get(clean(source))||normalised.get(body);
    if(!entry)return {packs:[],warnings:['Unversioned text. No known release matched. Check the intended vocabulary before merging.']};
    const {id,version}=entry;
    return {packs:[{id,version}],warnings:['Recognised legacy '+id+' '+(version==='0.4+0.5'?'from 0.4 or 0.5 (same declarations)':version)+' by content.']};
  }
  function isolatedComment(text){
    // Inline annotations never become identity declarations on a duplicate.
    return headerStart.test(text)?'# Note '+text:text;
  }

  // Keep each kind in its own namespace. For statements the signed act
  // and all three terms form the key. Never use a derived fact as a key.
  function record(line){
    const text=unannotated(line).replace(/\s+/g,' ');
    if(!text)return null;
    const [command,word] = text.split(' ',2);
    const kind=command==='calc'?'value':command;
    if(!kinds.includes(kind))return {id:text,text};
    const transformation=kind==='rule'||kind==='action'||kind==='test';
    const name=transformation&&word?word.split(':',1)[0]:word;
    // Normalise spacing only around punctuation accepted by the grammar.
    // Do not conflate a split operator ("! =") with the inequality token.
    const normalized=transformation?text.replace(/\s*:\s*/g,': ')
      .replace(/\s*(->|&|!=)\s*/g,' $1 ').replace(/!(?=[A-Za-z?])/g,'! '):text;
    return {id:kind+' '+name,text:normalized};
  }

  function linesByKey(model){
    const keys=new Map();
    for(const s of splitLines(P3.canonical(model))){
      const r=record(s);
      if(r)keys.set(r.id,r.text);
    }
    return keys;
  }

  function merge(baseSource,incomingText,opts={}){
    const before=identify(baseSource),incoming=identify(incomingText);
    const packs=combine(before.packs,incoming.packs);
    const warnings=[...before.warnings.map(x=>'Board. '+x),...incoming.warnings.map(x=>'Incoming. '+x)];
    const shared=[],matches=[],actionMatches=[];
    const rowsToMap=typeof opts.map==='string'?Mapping.parse(opts.map):(opts.map??[]);
    if(!Array.isArray(rowsToMap))throw Error('Supply the mapping as text or as a list of rows.');
    if(rowsToMap.length){
      const mapped=Mapping.align(baseSource,incomingText,rowsToMap);
      incomingText=mapped.source;shared.push(...mapped.log);
    }
    const base=P3.solve(baseSource),rows=splitLines(incomingText);
    const known=linesByKey(base),kept=[],addKeys=[],skipKeys=[],structuralSkips=[];
    function index(items,parse,results){
      return {items:items.slice(),parse,results,byName:new Map(items.map(x=>[x.name,x])),aliases:new Map()};
    }
    const patterns=new Map([
      ['rule',index(base.rules,P3.parseRuleLine,matches)],
      ['action',index(base.actions,P3.parseActionLine,actionMatches)]
    ]);
    for(let i=0;i<rows.length;i++){
      const row=rows[i],r=record(row);
      if(!r){if(!headerStart.test(row))kept.push(row);continue;}
      const kind=r.id.split(' ',1)[0],table=patterns.get(kind);
      if(table){
        const {items,parse,results,byName,aliases}=table;
        const candidate=parse(unannotated(row),i+1),prior=byName.get(candidate.name);
        if(prior&&!Equivalent.same(prior,candidate))throw Error('Pack line '+(i+1)+'. Conflicting definition of '+kind+' '+candidate.name+'. Rename or map the incoming '+kind+'.');
        const eq=prior||items.find(x=>Equivalent.same(x,candidate));
        if(eq){
          const keptName=aliases.get(eq.name)||eq.name;
          results.push({incoming:candidate.name,kept:keptName});
          if(!prior){aliases.set(candidate.name,keptName);byName.set(candidate.name,candidate);}
          structuralSkips.push(r.text);
          const mark=row.indexOf('#');if(mark!==-1)kept.push(isolatedComment(row.slice(mark)));
          continue;
        }
        items.push(candidate);byName.set(candidate.name,candidate);
      }
      if(known.has(r.id)){
        const old=known.get(r.id);
        if(old!==r.text){
          throw Error('Pack line '+(i+1)+'. Conflicting definition of '+r.id+'. Existing “'+old+'”. Incoming “'+r.text+'”. Rename the term or prefix the complete pack.');
        }
        skipKeys.push(r.id);
        const comment=row.indexOf('#');
        if(comment!==-1)kept.push(isolatedComment(row.slice(comment)));
        continue;
      }
      known.set(r.id,r.text);kept.push(row);addKeys.push(r.id);
    }
    // Preserve a new contributor's identity even if every declaration already
    // exists. Importing a pack twice with no changes is an exact no-op.
    const changed=addKeys.length>0||packs.some((p,i)=>p.version!==before.packs[i]?.version||p.id!==before.packs[i]?.id);
    let source=baseSource,model=base;
    if(changed){
      const body=splitLines(baseSource).filter(s=>!headerStart.test(s)).join('\n');
      const separator=body&&!/[\r\n]$/.test(body)?'\n':'';
      const program=addKeys.length?body+separator+kept.join('\n'):body;
      source=[...packs.map(header),program].join('\n');
      try{model=P3.solve(source);}
      catch(e){throw Error('Combined programme. '+e.message);}
    }
    const canonical=linesByKey(model);
    return {source,model,added:addKeys.map(k=>canonical.get(k)),skipped:[...skipKeys.map(k=>canonical.get(k)),...structuralSkips],
      equivalent:matches,equivalentActions:actionMatches,mapping:shared,packs,warnings:[...warnings,...(model.warnings||[])]};
  }

  function extract(model,mode='full'){
    if(!['full','vocabulary','schema'].includes(mode))throw Error('Choose full, vocabulary or schema.');
    const required=new Set();
    if(mode==='schema'){
      for(const t of [...model.rules,...(model.actions||[])]){
        for(const atom of [...t.body,...(t.effects||[t.head])]){
          if(atom.op==='set'){
            required.add(atom.a);required.add(atom.b);
            continue;
          }
          for(const v of [atom.a,atom.b])if(!isVar(v)){
            throw Error('A schema cannot omit object “'+v+'” because '+(t.effects?'action ':'rule ')+t.name+' uses it. Export a vocabulary or replace the constant with a bound variable.');
          }
        }
      }
      // A schema keeps a numeric action executable. Include only the inputs
      // and calculations that its assignments transitively depend on.
      const values=new Map((model.values||[]).map(v=>[v.name,v]));
      for(const name of required)for(const arg of values.get(name)?.args||[])required.add(arg);
    }
    const source=splitLines(P3.canonical(model)).filter(line=>{
      if(headerStart.test(line))return true;
      const [command,name]=line.split(/\s+/,2),kind=command==='calc'?'value':command;
      if(mode==='schema'&&kind==='value')return required.has(name);
      return mode==='full'||(kinds.includes(kind)&&(mode!=='schema'||!['object','value','test'].includes(kind)));
    }).join('\n');
    // An export must stand on its own.
    P3.solve(source);
    return source;
  }

  // Prefix only identifiers. Reconstruct from typed terms, not a global
  // string replacement, so keywords, strokes, variables and comments survive.
  function prefix(baseSource,incomingText,prefixText){
    const p=typeof prefixText==='string'?prefixText.trim():'';
    if(!/^[A-Za-z][A-Za-z0-9_]{0,26}$/.test(p))throw Error('Choose a short prefix starting with an ASCII letter, followed by letters, digits or underscores.');
    const stem=p.endsWith('_')?p:p+'_';
    const base=P3.solve(baseSource);
    let pack;
    try{pack=merge('',incomingText);}
    catch(e){throw Error('Prefixing needs a self-contained pack. '+e.message);}
    const m=pack.model, renamed=new Map(), declarations=new Map();
    const convert=name=>isVar(name)?name:stem+name;
    for(const kind of kinds){
      const existing=new Set((base[kind+'s']||[]).map(t=>t.name));
      for(const t of m[kind+'s']||[]){
        const name=convert(t.name);
        if(name.length>28)throw Error('The prefixed '+kind+' “'+name+'” exceeds 28 characters. Use a shorter name or prefix.');
        if(existing.has(name))throw Error('The '+kind+' “'+name+'” already exists in this model. Choose another prefix.');
      }
    }
    const atom=x=>x.op==='set'?convert(x.a)+' '+convert(x.b):P3.key(convert(x.a),x.r==='!='?'!=':convert(x.r),convert(x.b),x.neg);
    for(const t of m.types)declarations.set('type '+t.name,'type '+convert(t.name)+' '+t.shape+(t.parent?' extends '+convert(t.parent):''));
    for(const o of m.objects)declarations.set('object '+o.name,'object '+convert(o.name)+' '+convert(o.type));
    for(const r of m.relations)declarations.set('relation '+r.name,'relation '+convert(r.name)+' '+convert(r.from)+' '+convert(r.to)+' '+r.style);
    for(const v of m.values||[]){
      const content=v.op?[v.op,...v.args.map(convert)]:v.text.trim().split(/\s+/).slice(2);
      renamed.set(v.line,[v.op?'calc':'value',convert(v.name),...content].join(' '));
    }
    for(const t of m.tests||[])renamed.set(t.line,'test '+convert(t.name)+': '+convert(t.left)+' '+t.op+' '+convert(t.right)+' -> '+(t.supportOnly?'support ':'')+atom(t.head));
    for(const f of m.facts)if(!f.proof)renamed.set(f.line,(f.neg?'deny ':'tell ')+P3.key(convert(f.a),convert(f.r),convert(f.b)));
    for(const q of m.queries)renamed.set(q.line,q.mood+' '+atom(q));
    for(const t of [...m.rules,...(m.actions||[])]){
      const effects=t.effects?t.effects.map(x=>x.op+' '+atom(x)).join(' & '):atom(t.head);
      renamed.set(t.line,(t.effects?'action ':'rule ')+convert(t.name)+': '+t.body.map(atom).join(' & ')+' -> '+effects);
    }
    const source=splitLines(pack.source).map((s,i)=>{
      const id=headerLine.exec(s);
      if(id){
        if(stem.length+id[1].length>96)throw Error('Choose a shorter prefix for the pack ID.');
        return header({id:stem+id[1],version:id[2]});
      }
      if(!unannotated(s))return s;
      const result=declarations.get(record(s).id)||renamed.get(i+1);
      if(!result)throw Error('Unable to prefix pack line '+(i+1)+'.');
      const k=s.indexOf('#');
      return result+(k<0?'':' '+s.slice(k));
    }).join('\n');
    P3.solve(source);
    return source;
  }
  return Object.freeze({merge,extract,prefix,identify});
})();
// A stand-alone, deterministic 128-object pack. No solver call is made on load.
const ScaleDemo = (() => {
  'use strict';
  const name = 'Freight corridor';
  const note = '64 stops and 64 loads. Suspend the link from Stop48 to Stop49. Which paths lose support, and what happens to the disputed delivery?';
  const code = i => String(i).padStart(2,'0');
  const stop = i => 'Stop'+code(i), load = i => 'Load'+code(i);
  const all = Array.from({length:64},(_,i)=>i+1);
  const source = [
    '# One-way freight line. Each of stops 21 to 52 holds two loads.',
    '# Reachability needs at least one open segment. The carrier disputes one route.',
    'type Stop hexagon',
    'type Consignment box',
    ...all.map(i=>'object '+stop(i)+' Stop'),
    ...all.map(i=>'object '+load(i)+' Consignment'),
    '',
    'relation next Stop Stop solid',
    'relation reaches Stop Stop double',
    'relation at Consignment Stop solid',
    'relation canReach Consignment Stop double',
    'relation underReview Stop Stop dashed',
    'relation suspended Stop Stop dashed',
    '',
    ...all.slice(0,-1).map(i=>'tell '+stop(i)+' next '+stop(i+1)),
    ...all.map(i=>'tell '+load(i)+' at '+stop(21+Math.floor((i-1)/2))),
    'tell Stop48 underReview Stop49',
    'deny Stop64 reaches Stop01',
    'deny Load01 canReach Stop64',
    '',
    'rule firstLeg: ?a next ?b -> ?a reaches ?b',
    'rule onward: ?a reaches ?b & ?b next ?c -> ?a reaches ?c',
    'rule route: ?l at ?a & ?a reaches ?b -> ?l canReach ?b',
    'action suspend: ?a underReview ?b & ?a next ?b -> remove ?a next ?b & add ?a suspended ?b',
    '',
    'ask Stop01 reaches Stop64',
    'ask Load01 canReach Stop64',
    'ask Stop64 reaches Stop01',
    'ask Stop02 reaches Stop01',
    'ask Stop01 reaches Stop48',
    'want Load64 canReach Stop64'
  ].join('\n');

  // Independent oracle for this exact fixture. Positive paths are strictly
  // increasing intervals on the corridor, excluding any suspended segment.
  function verify(model) {
    const requireCheck = (ok,why) => {if(!ok) throw Error('Freight corridor. '+why)};
    const present = new Set(model.facts.map(f=>f.key));
    const split = present.has('Stop48 suspended Stop49');
    const phase = split ? 'after suspension' : 'before suspension';
    const names = new Map(model.objects.map(o=>[o.name,o.type]));
    requireCheck(names.size===128 && all.every(i=>names.get(stop(i))==='Stop' && names.get(load(i))==='Consignment'),'Expected 64 named stops and 64 named consignments.');
    const expected = new Set(['Stop48 underReview Stop49','! Stop64 reaches Stop01','! Load01 canReach Stop64']);
    for(let i=1;i<=63;i++)expected.add(stop(i)+(i===48&&split?' suspended ':' next ')+stop(i+1));
    function end(origin){return split&&origin<=48?48:64}
    let routes=0,paths=0;
    for(let i=1;i<=64;i++){
      for(let j=i+1;j<=end(i);j++){expected.add(stop(i)+' reaches '+stop(j));paths++}
    }
    let number=1;
    for(let i=21;i<=52;i++)for(let n=0;n<2;n++){
      const parcel=load(number++);
      expected.add(parcel+' at '+stop(i));
      for(let j=i+1;j<=end(i);j++){expected.add(parcel+' canReach '+stop(j));routes++}
    }
    for(const key of expected)requireCheck(present.has(key),'Missing '+key+' '+phase+'.');
    for(const key of present)requireCheck(expected.has(key),'Unexpected '+key+' '+phase+'.');
    requireCheck(model.facts.length===expected.size,'Duplicate signed link.');
    requireCheck(model.facts.filter(f=>!f.proof).length===130,'Expected 130 direct statements.');
    return [
      '128 objects and '+expected.size+' signed links '+phase+'.',
      paths+' positive stop paths and '+routes+' positive load routes match the corridor intervals.',
      'Stop01 reaches Stop64 is '+(split?'unresolved.':'supported only.'),
      'Load01 canReach Stop64 has '+(split?'denial only.':'both support and denial.'),
      'Load64 canReach Stop64 remains supported only.'
    ];
  }
  return Object.freeze({name,note,source,verify});
})();
const catalogue=[
 {
  "title": "Gallery",
  "id": "gallery",
  "tease": "Take a work down or join Rail network to find destinations from East.",
  "note": "Take a work down or join Rail network to find destinations from East.",
  "source": "# pack gallery@0.6\ntype Artist circle\ntype Work box\ntype Thing circle\ntype Region hexagon extends Thing\ntype Place hexagon extends Region\ntype Room box extends Place\ntype Site diamond extends Place\ntype Station box\n\nobject Mira Artist\nobject Sol Artist\nobject Tide Work\nobject Echo Work\nobject East Room\nobject West Room\nobject Dune Station\nobject Vale Station\nobject Mill Site\n\nrelation made Artist Work solid\nrelation hangsIn Work Room dashed\nrelation exhibitsIn Artist Room double\nrelation createdBy Work Artist solid\nrelation nearStation Room Station solid\nrelation reaches Station Station dashed\nrelation onward Room Station double\nrelation inside Thing Region solid\n\ntell Mira made Tide\ntell Sol made Echo\ntell Tide hangsIn East\ntell Echo hangsIn West\ndeny Mira exhibitsIn West\ntell East nearStation Dune\ntell East inside Mill\n\nrule exhibit: ?a made ?w & ?w hangsIn ?r -> ?a exhibitsIn ?r\nrule artworkCredit: ?a made ?w -> ?w createdBy ?a\nrule routeFromRoom: ?r nearStation ?s & ?s reaches ?d -> ?r onward ?d\naction takeDown: ?w hangsIn ?r -> remove ?w hangsIn ?r & add ! ?w hangsIn ?r\n\nask Mira exhibitsIn East\nask Sol exhibitsIn East\nask Tide createdBy Mira\nwant Mira exhibitsIn West\nask East onward Vale"
 },
 {
  "title": "Rail network",
  "id": "rail-network",
  "tease": "Close a stated link and watch routes lose support. Dune serves the Gallery.",
  "note": "Close a stated link and watch routes lose support. Dune serves the Gallery.",
  "source": "# pack rail-network@0.6\ntype Station box\n\nobject Dune Station\nobject Hill Station\nobject Port Station\nobject Vale Station\n\nrelation direct Station Station solid\nrelation reaches Station Station dashed\n\ntell Dune direct Hill\ntell Hill direct Port\ntell Port direct Vale\ndeny Vale reaches Dune\n\nrule start: ?a direct ?b -> ?a reaches ?b\nrule railPath: ?a reaches ?b & ?b direct ?c & ?a != ?c -> ?a reaches ?c\naction closeLink: ?a direct ?b -> remove ?a direct ?b & add ! ?a direct ?b\n\nask Dune reaches Vale\nask Vale reaches Dune"
 },
 {
  "title": "Workshop",
  "id": "workshop",
  "tease": "Issue five bolts at a time. When the store runs low the three-premise rule loses support.",
  "note": "Issue five bolts at a time. When the store runs low the three-premise rule loses support.",
  "source": "# pack workshop@0.6\ntype Person circle\ntype Fellow diamond extends Person\ntype Tool diamond\n\nobject Ari Fellow\nobject Lin Person\nobject Lathe Tool\nobject Saw Tool\n\nrelation trained Person Tool solid\nrelation suspended Person Tool dashed\nrelation mayUse Person Tool double\n\ntell Ari trained Lathe\ntell Ari suspended Lathe\ntell Lin trained Saw\ndeny Lin trained Lathe\n\nrule qualify: ?p trained ?t -> ?p mayUse ?t\nrule stop: ?p suspended ?t -> ! ?p mayUse ?t\naction reinstate: ?p suspended ?t -> remove ?p suspended ?t\n\nask Ari mayUse Lathe\nask Lin mayUse Lathe\nwant Lin mayUse Saw\n\ntype Stockroom hexagon\ntype Component box\ntype Batch capsule\nobject Store Stockroom\nobject Bolts Component\nobject Repair Batch\nrelation needsPart Batch Component dashed\nrelation approvedAt Batch Stockroom solid\nrelation canSupply Stockroom Component double\nrelation readyAt Batch Stockroom double\ntell Repair needsPart Bolts\ntell Repair approvedAt Store\nvalue Stock number 12 bolt\nvalue BatchSize number 5 bolt\ncalc NextStock subtract Stock BatchSize\ntest enough: Stock ge BatchSize -> Store canSupply Bolts\nrule releaseBatch: ?j needsPart ?i & ?j approvedAt ?s & ?s canSupply ?i -> ?j readyAt ?s\naction issueBatch: ?j readyAt ?s -> set Stock NextStock\nwant Repair readyAt Store\nask Store canSupply Bolts"
 },
 {
  "title": "Festival",
  "id": "festival",
  "tease": "The Reading event includes a set-building demonstration. Workshop provides tool permissions.",
  "note": "The Reading event includes a set-building demonstration. Workshop provides tool permissions.",
  "source": "# pack festival@0.6\ntype Event capsule\ntype Tool diamond\ntype Person circle\n\nobject Doors Event\nobject Reading Event\nobject Music Event\nobject Close Event\nobject Lin Person\nobject Saw Tool\n\nrelation before Event Event solid\nrelation usesTool Event Tool solid\nrelation mayUse Person Tool double\nrelation canAssist Person Event double\n\ntell Doors before Reading\ntell Reading before Music\ntell Music before Close\ntell Reading usesTool Saw\n\nrule order: ?a before ?b & ?b before ?c -> ?a before ?c\nrule reverse: ?a before ?b -> ! ?b before ?a\nrule staffEvent: ?p mayUse ?t & ?e usesTool ?t -> ?p canAssist ?e\naction releaseTool: ?e usesTool ?t -> remove ?e usesTool ?t\n\nask Doors before Close\nask Music before Reading\nask Lin canAssist Reading"
 },
 {
  "title": "Greenhouse",
  "id": "greenhouse",
  "tease": "Monitor the tray in Glass. Add Containment to locate the tray on a larger site.",
  "note": "Monitor the tray in Glass. Add Containment to locate the tray on a larger site.",
  "source": "# pack greenhouse@0.6\ntype Thing circle\ntype Container box extends Thing\ntype SeedTray capsule extends Container\ntype Region hexagon extends Thing\ntype House diamond extends Region\n\nobject Tray SeedTray\nobject Bay Region\nobject Glass House\n\nrelation inside Thing Region solid\nrelation locatedIn Thing House double\nrelation monitored Container House dashed\nrelation needsMonitor Container House dashed\n\ntell Tray inside Bay\ntell Bay inside Glass\ntell Bay locatedIn Glass\ntell Tray needsMonitor Glass\n\nrule nest: ?a inside ?b & ?b inside ?c & ?a != ?c -> ?a inside ?c\nrule houseLocation: ?a inside ?b & ?b locatedIn ?h -> ?a locatedIn ?h\naction monitor: ?t needsMonitor ?h & ?t locatedIn ?h -> remove ?t needsMonitor ?h & add ?t monitored ?h\n\nask Tray inside Glass\nask Tray locatedIn Glass\nwant Tray monitored Glass"
 },
 {
  "title": "Parcel delivery",
  "id": "parcel-delivery",
  "tease": "Preview delivery to Park. Couriers connects the destination zone to its handler.",
  "note": "Preview delivery to Park. Couriers connects the destination zone to its handler.",
  "source": "# pack parcel-delivery@0.6\ntype Parcel box\ntype Depot hexagon\ntype Zone circle\n\nobject Fern Parcel\nobject Pier Depot\nobject Park Depot\nobject North Zone\nobject South Zone\n\nrelation at Parcel Depot solid\nrelation boundFor Parcel Depot dashed\nrelation inZone Depot Zone solid\nrelation within Parcel Zone double\n\ntell Fern at Pier\ntell Fern boundFor Park\ntell Pier inZone North\ntell Park inZone South\n\nrule locate: ?p at ?d & ?d inZone ?z -> ?p within ?z\naction deliver: ?p at ?a & ?p boundFor ?b & ?a != ?b -> remove ?p at ?a & remove ?p boundFor ?b & add ?p at ?b\n\nask Fern within North\nwant Fern within South"
 },
 {
  "title": "Tool lending",
  "id": "tool-lending",
  "tease": "Lend tools from River. The Press is used in Editorial review and Saw in Workshop.",
  "note": "Lend tools from River. The Press is used in Editorial review and Saw in Workshop.",
  "source": "# pack tool-lending@0.6\ntype Reader circle\ntype Tool diamond\ntype Branch hexagon\ntype Person circle\n\nobject Ava Reader\nobject Leo Reader\nobject Drill Tool\nobject Saw Tool\nobject River Branch\nobject Press Tool\n\nrelation holds Reader Tool solid\nrelation requests Reader Tool dashed\nrelation storedAt Tool Branch solid\nrelation belongsTo Tool Branch double\nrelation responsible Reader Tool double\nrelation mayUse Person Tool double\nrelation hasOptionAt Person Branch double\n\ntell Drill belongsTo River\ntell Saw belongsTo River\ntell Saw storedAt River\ntell Drill storedAt River\ntell Ava requests Drill\ntell Leo requests Saw\ntell Press belongsTo River\ntell Press storedAt River\ndeny Ava requests Saw\n\nrule custody: ?r holds ?t -> ?r responsible ?t\naction lend: ?r requests ?t & ?t storedAt ?b -> remove ?t storedAt ?b & remove ?r requests ?t & add ?r holds ?t\naction returnTool: ?r holds ?t & ?t belongsTo ?b -> remove ?r holds ?t & add ?t storedAt ?b\nrule optionAt: ?p mayUse ?t & ?t storedAt ?b -> ?p hasOptionAt ?b\n\nask Ava responsible Drill\nask Leo responsible Saw"
 },
 {
  "title": "Editorial review",
  "id": "editorial-review",
  "tease": "Accept and publish Opal. Link Tool lending to locate its printing equipment.",
  "note": "Accept and publish Opal. Link Tool lending to locate its printing equipment.",
  "source": "# pack editorial-review@0.6\ntype Person circle\ntype Editor diamond extends Person\ntype Article box\ntype Tool diamond\ntype Branch hexagon\n\nobject Inez Editor\nobject Luca Person\nobject Opal Article\nobject Press Tool\nobject River Branch\n\nrelation wrote Person Article solid\nrelation reviewing Editor Article dashed\nrelation cleared Editor Article solid\nrelation canRelease Editor Article double\nrelation released Editor Article double\nrelation published Person Article solid\nrelation needs Article Tool solid\nrelation storedAt Tool Branch solid\nrelation printableAt Article Branch double\n\ntell Luca wrote Opal\ntell Inez reviewing Opal\ntell Opal needs Press\n\nrule permit: ?e cleared ?w -> ?e canRelease ?w\nrule publishCredit: ?a wrote ?w & ?e released ?w -> ?a published ?w\naction accept: ?e reviewing ?w -> remove ?e reviewing ?w & add ?e cleared ?w\naction publish: ?e canRelease ?w -> add ?e released ?w\nrule printingSite: ?a needs ?t & ?t storedAt ?b -> ?a printableAt ?b\n\nwant Luca published Opal\nask Opal printableAt River"
 },
 {
  "title": "Containment",
  "id": "containment",
  "tease": "Complete physical nesting. Glass is also the house in Greenhouse.",
  "note": "Complete physical nesting. Glass is also the house in Greenhouse.",
  "source": "# pack containment@0.6\ntype Thing circle\ntype Region hexagon extends Thing\ntype Place hexagon extends Region\ntype Room box extends Place\ntype Site diamond extends Place\ntype House diamond extends Region\n\nobject Loft Room\nobject Mill Site\nobject Valley Place\nobject Glass House\n\nrelation inside Thing Region solid\n\ntell Loft inside Mill\ntell Mill inside Valley\ntell Glass inside Mill\ndeny Valley inside Mill\n\nrule nest: ?a inside ?b & ?b inside ?c & ?a != ?c -> ?a inside ?c\naction detach: ?x inside ?y -> remove ?x inside ?y\n\nask Loft inside Valley"
 },
 {
  "title": "Hierarchy",
  "id": "hierarchy",
  "tease": "Follow supervision chains. Use Abstraction to classify a supervisor as a worker.",
  "note": "Follow supervision chains. Use Abstraction to classify a supervisor as a worker.",
  "source": "# pack hierarchy@0.6\ntype Item box\ntype Staff circle extends Item\ntype Lead diamond extends Staff\ntype Category triangle\n\nobject Jia Staff\nobject Ash Lead\nobject Nia Lead\nobject Supervisor Category\n\nrelation reportsTo Staff Lead solid\nrelation overseenBy Staff Lead double\nrelation instanceOf Item Category solid\n\ntell Jia reportsTo Ash\ntell Ash reportsTo Nia\ntell Ash instanceOf Supervisor\ndeny Nia reportsTo Ash\n\nrule directLead: ?s reportsTo ?l -> ?s overseenBy ?l\nrule leadChain: ?s overseenBy ?l & ?l reportsTo ?h & ?s != ?h -> ?s overseenBy ?h\naction vacatePost: ?s reportsTo ?l -> remove ?s reportsTo ?l\n\nask Jia overseenBy Nia"
 },
 {
  "title": "Time",
  "id": "time",
  "tease": "Compare a journey across UTC offsets. A delay changes the window test.",
  "note": "Compare a journey across UTC offsets. A delay changes the window test.",
  "source": "# pack time@0.6\ntype Event capsule\n\nobject Dawn Event\nobject Departure Event\nobject Arrival Event\nobject Switch Event\nobject Doors Event\n\nrelation before Event Event solid\n\ntell Dawn before Departure\ntell Departure before Arrival\ntell Arrival before Switch\ntell Arrival before Doors\n\nrule order: ?a before ?b & ?b before ?c -> ?a before ?c\nrule reverse: ?a before ?b -> ! ?b before ?a\naction withdrawOrder: ?a before ?b -> remove ?a before ?b\n\nask Dawn before Arrival\nask Arrival before Dawn\n\nrelation withinWindow Event Event dashed\nvalue DepartureAt instant 2026-12-31T23:50+00:00\nvalue ArrivalAt instant 2027-01-01T01:25+01:00\nvalue TimeLimit duration 40\nvalue DelayBy duration 10\ncalc TravelTime elapsed DepartureAt ArrivalAt\ncalc LateArrival shift ArrivalAt DelayBy\ntest punctual: TravelTime le TimeLimit -> Departure withinWindow Arrival\naction delay: ?d withinWindow ?a -> set ArrivalAt LateArrival\nask Departure withinWindow Arrival"
 },
 {
  "title": "Causality",
  "id": "causality",
  "tease": "A direct cause is assumed to precede its effect here. Timing alone supplies no cause.",
  "note": "A direct cause is assumed to precede its effect here. Timing alone supplies no cause.",
  "source": "# pack causality@0.6\ntype Event capsule\n\nobject Switch Event\nobject Light Event\nobject Bell Event\n\nrelation causes Event Event double\nrelation before Event Event solid\n\ntell Switch causes Light\ntell Light before Bell\ndeny Switch causes Bell\n\nrule precedence: ?a causes ?b -> ?a before ?b\naction retractCause: ?a causes ?b -> remove ?a causes ?b\n\nask Switch before Light\nask Light causes Bell"
 },
 {
  "title": "Probability bands",
  "id": "probability-bands",
  "tease": "Compare the numeric rain forecast to the stated threshold. Revising the forecast updates the band and the probability.",
  "note": "Compare the numeric rain forecast to the stated threshold. Revising the forecast updates the band and the probability.",
  "source": "# pack probability-bands@0.6\ntype Event capsule\ntype Band triangle\ntype Review box\n\nobject Rain Event\nobject Likely Band\nobject Routine Review\nobject Extra Review\nobject Unlikely Band\n\nrelation assessedAs Event Band dashed\nrelation callsFor Band Review solid\nrelation reviewLevel Event Review double\nrelation revisedTo Event Band dashed\n\ntell Rain assessedAs Likely\ntell Likely callsFor Extra\ntell Rain revisedTo Unlikely\ntell Unlikely callsFor Routine\ndeny Rain reviewLevel Extra\n\nrule handling: ?e assessedAs ?b & ?b callsFor ?r -> ?e reviewLevel ?r\naction revise: ?e assessedAs ?a & ?e revisedTo ?b & ?a != ?b -> remove ?e assessedAs ?a & remove ?e revisedTo ?b & add ?e assessedAs ?b & set RainChance UpdatedChance\n\nask Rain reviewLevel Extra\n\nrelation meetsCutoff Event Band double\nvalue RainChance probability 0.80\nvalue UpdatedChance probability 0.35\nvalue LikelyCutoff probability 0.70\ncalc DryChance complement RainChance\ntest rainCutoff: RainChance ge LikelyCutoff -> Rain meetsCutoff Likely\nwant Rain meetsCutoff Likely"
 },
 {
  "title": "Intention",
  "id": "intention",
  "tease": "Record completion while retaining a prior denial. A disputed goal shows Conflict.",
  "note": "Record completion while retaining a prior denial. A disputed goal shows Conflict.",
  "source": "# pack intention@0.6\ntype Person circle\ntype Event capsule\ntype Task box extends Event\ntype Band triangle\n\nobject Mei Person\nobject Plant Task\nobject Likely Band\n\nrelation intends Person Task dashed\nrelation finished Person Task solid\nrelation plans Person Task double\nrelation assessedAs Event Band dashed\n\ntell Mei intends Plant\ntell Plant assessedAs Likely\ndeny Mei finished Plant\n\nrule plan: ?a intends ?t -> ?a plans ?t\naction complete: ?a intends ?t -> remove ?a intends ?t & add ?a finished ?t\n\nask Mei plans Plant\nwant Mei finished Plant"
 },
 {
  "title": "Abstraction",
  "id": "abstraction",
  "tease": "A disputed classification has two signs. Withdraw a denial explicitly after review.",
  "note": "A disputed classification has two signs. Withdraw a denial explicitly after review.",
  "source": "# pack abstraction@0.6\ntype Item box\ntype Category triangle\n\nobject Kite Item\nobject Toy Category\nobject Object Category\nobject Supervisor Category\nobject Worker Category\nobject Keepsake Category\nobject Fan Item\n\nrelation instanceOf Item Category solid\nrelation narrower Category Category double\n\ntell Kite instanceOf Toy\ntell Toy narrower Object\ntell Supervisor narrower Worker\ntell Fan instanceOf Keepsake\ndeny Kite instanceOf Object\n\nrule generalise: ?i instanceOf ?k & ?k narrower ?g -> ?i instanceOf ?g\naction withdrawDenial: ?i instanceOf ?k & ! ?i instanceOf ?k -> remove ! ?i instanceOf ?k\n\nask Kite instanceOf Object"
 },
 {
  "title": "Event roles",
  "id": "event-roles",
  "tease": "The transfer links Alex, Mara and Fan. Abstraction supplies the category of the item.",
  "note": "The transfer links Alex, Mara and Fan. Abstraction supplies the category of the item.",
  "source": "# pack event-roles@0.6\ntype Person circle\ntype Item box\ntype Category triangle\ntype Transfer hexagon\n\nobject Alex Person\nobject Mara Person\nobject Fan Item\nobject Swap Transfer\n\nrelation giver Transfer Person solid\nrelation recipient Transfer Person solid\nrelation item Transfer Item solid\nrelation received Person Item double\nrelation gaveTo Person Person double\nrelation instanceOf Item Category solid\nrelation receivedKind Person Category double\n\ntell Swap giver Alex\ntell Swap recipient Mara\ntell Swap item Fan\n\nrule receive: ?e recipient ?who & ?e item ?what -> ?who received ?what\nrule handover: ?e giver ?a & ?e recipient ?b & ?a != ?b -> ?a gaveTo ?b\nrule receivedCategory: ?p received ?i & ?i instanceOf ?k -> ?p receivedKind ?k\naction returnToGiver: ?t recipient ?b & ?t giver ?a & ?a != ?b -> remove ?t recipient ?b & add ?t recipient ?a\n\nask Mara received Fan\nask Alex gaveTo Mara"
 },
 {
  "title": "Couriers",
  "id": "couriers",
  "tease": "Link the zone supplied by Parcel delivery to the current courier. End a shift to remove coverage.",
  "note": "Link the zone supplied by Parcel delivery to the current courier. End a shift to remove coverage.",
  "source": "# pack couriers@0.6\ntype Parcel box\ntype Zone circle\ntype Courier diamond\n\nobject Fern Parcel\nobject North Zone\nobject South Zone\nobject Lian Courier\nobject Kai Courier\n\nrelation within Parcel Zone double\nrelation covers Courier Zone solid\nrelation handles Courier Parcel double\n\ntell Lian covers North\ntell Kai covers South\ndeny Lian covers South\n\nrule assign: ?p within ?z & ?c covers ?z -> ?c handles ?p\naction endShift: ?c covers ?z -> remove ?c covers ?z\n\nask Lian handles Fern\nwant Kai handles Fern"
 }
] ;
const couriers=catalogue.find(x=>x.id==="couriers");
const Library3=[...catalogue,{title:ScaleDemo.name,id:'freight-corridor',tease:ScaleDemo.note,source:ScaleDemo.source},{title:'Blank model',tease:'Create a type, two objects and a relation. Select a square to connect them.',source:''}];
const startIndex=Library3.findIndex(x=>x.id==='parcel-delivery');
// A witness must require evidence from both packs, in either merge order.
const Pairs5=[
 ['parcel-delivery','couriers','Lian handles Fern','The inferred parcel zone selects a courier.'],
 ['tool-lending','editorial-review','Opal printableAt River','Opal requires Press, stored at the River branch.'],
 ['gallery','rail-network','East onward Vale','East is near Dune. Its rail routes include Vale.'],
 ['workshop','festival','Lin canAssist Reading','Lin has permission to use the saw needed for Reading.'],
 ['greenhouse','containment','Tray inside Mill','Tray lies within Glass, which is on the Mill site.'],
 ['hierarchy','abstraction','Ash instanceOf Worker','Ash is a supervisor, a narrower category of worker.'],
 ['time','causality','Arrival before Light','Arrival precedes Switch. Switch causes Light, and this pack requires causes to precede effects.'],
 ['probability-bands','intention','Plant reviewLevel Extra','The estimate for Plant activates the review policy for Likely.'],
 ['event-roles','abstraction','Mara receivedKind Keepsake','Mara receives Fan. Fan is classified as a keepsake.'],
 ['gallery','containment','East inside Valley','The room is inside Mill and Mill is inside Valley.'],
 ['tool-lending','workshop','Lin hasOptionAt River','A tool Lin may use is available at River.'],
 ['causality','festival','Switch before Bell','Festival contributes the ordering rules. They also apply to Switch, Light and Bell in Causality. The three reverse links are denied.'],
 ['time','festival','Arrival before Close','Arrival precedes Doors. The festival programme connects Doors to Close.']
].map(([a,b,claim,why])=>({a,b,claim,why}));
const MapExample={
 source:`# pack dispatch@0.6
type Package triangle
type Hub box
object Leaf Package
object Harbour Hub
relation waitsAt Package Hub double
tell Leaf waitsAt Harbour`,
 map:`type Package -> Parcel
type Hub -> Depot
object Harbour -> Park
relation waitsAt -> at`,
 claim:'Leaf within South'
};
const measurement5={title:'Overnight shipment',id:'overnight-shipment',tease:'Three comparisons check a load, a journey across midnight and an explicitly independent probability model.',source:`# pack overnight-shipment@0.6
# Quantities are in the same unit in each comparison.
type Parcel box
type Vehicle hexagon
type Window capsule
type Review diamond
object Crate Parcel
object Van Vehicle
object Opening Window
object Check Review
relation fits Parcel Vehicle solid
relation meets Vehicle Window dashed
relation passes Vehicle Review solid
relation onSchedule Parcel Window double
relation qualifies Parcel Review double

value BoxCount number 3
value UnitsPerBox number 4 unit
calc Total multiply BoxCount UnitsPerBox
value Capacity number 15 unit
test fit: Total le Capacity -> Crate fits Van

value Depart instant 2026-12-31T23:50Z
value Arrive instant 2027-01-01T00:25Z
value Allowance duration 40
calc Journey elapsed Depart Arrive
calc Latest shift Depart Allowance
test window: Journey le Allowance -> Van meets Opening

# For this example only, assume the two success events are independent.
value StartOK probability 0.90
value RouteOK probability 0.80
calc Success independentBoth StartOK RouteOK
calc Failure complement Success
value Threshold probability 0.70
test reliability: Success ge Threshold -> Van passes Check

rule timetable: ?p fits ?v & ?v meets ?w -> ?p onSchedule ?w
rule qualifyLoad: ?p fits ?v & ?v passes ?r -> ?p qualifies ?r
ask Crate onSchedule Opening
want Crate qualifies Check`};
Library3.splice(Library3.length-1,0,measurement5);
const Bridges=[
 {id:'dispatch',title:'Dispatch register',base:'parcel-delivery',...MapExample,why:'Harbour is the same depot as Park. Its zone can now be inferred for Leaf.'},
 {id:'coastal-line',title:'Coastal line',base:'rail-network',
 source:`# pack coastal-line@0.6
type Stop circle
object Terminus Stop
object Beach Stop
relation runsTo Stop Stop dashed
tell Terminus runsTo Beach`,
 map:`type Stop -> Station
object Terminus -> Vale
relation runsTo -> direct`,claim:'Dune reaches Beach',why:'The coastal terminus is Vale. The new direct link extends the route from Dune to Beach.'},
 {id:'hire-register',title:'Hire register',base:'tool-lending',
 source:`# pack hire-register@0.6
type Hirer diamond
type Asset box
object Jo Hirer
object Camera Asset
relation rents Hirer Asset dashed
tell Jo rents Camera`,
 map:`type Hirer -> Reader
type Asset -> Tool
relation rents -> holds`,claim:'Jo responsible Camera',why:'Treat a registered rental as holding the tool. The local custody rule now assigns responsibility to Jo.'}
];
const Conflict6={id:'test-conflict',title:'Two inspection policies',tease:'Two thresholds disagree. One is a strict test, the other can be changed to support only.',source:`# pack test-conflict@0.6
type Product box
type Check diamond
object Unit Product
object Inspection Check
relation passes Product Check solid
value Score number 8 point
value Minimum number 7 point
value Preferred number 9 point
test basic: Score ge Minimum -> Unit passes Inspection
test strict: Score ge Preferred -> Unit passes Inspection
ask Unit passes Inspection`};
Library3.splice(Library3.length-1,0,Conflict6);
const dependence6={id:'unknown-dependence',title:'Unknown dependence',tease:'With 90% and 80% marginals, the intersection is between 70% and 80%. The target is 75%.',source:`# pack unknown-dependence@0.6
type Plan hexagon
type Cutoff diamond
object Route Plan
object Target Cutoff
relation guaranteed Plan Cutoff solid
relation impossible Plan Cutoff dashed
relation underIndependence Plan Cutoff double
value StartOK probability 0.90
value RouteOK probability 0.80
value Threshold probability 0.75
calc Low bothLower StartOK RouteOK
calc High bothUpper StartOK RouteOK
calc Independent independentBoth StartOK RouteOK
test lower: Low ge Threshold -> support Route guaranteed Target
test upper: High lt Threshold -> support Route impossible Target
test model: Independent ge Threshold -> Route underIndependence Target
ask Route guaranteed Target
ask Route impossible Target
ask Route underIndependence Target`};
Library3.splice(Library3.length-1,0,dependence6);
// Deterministic replay from the first scene. Opening a scene copies a model.
const Stories=(()=>{
 const base=m=>P3.canonical(m).split('\n').filter(x=>/^(# pack|type|object|relation|rule|action|value|calc|test) /.test(x)).join('\n');
 const inputs=m=>P3.canonical(m).split('\n').filter(x=>/^(tell|deny|want|ask) /.test(x));
 const signature=m=>base(m).split('\n').map(x=>x.replace(/^(value \S+ \S+ )\S+/,'$1*')).join('\n');
 const changed=(a,b)=>b.values.filter(v=>!v.op&&v.display!==a.values.find(z=>z.name===v.name)?.display);
 const command=(name,binding)=>['run',name,...Object.entries(binding).map(([k,v])=>k+'='+v)].join(' ');
 function parse(raw){
  raw=raw.replace(/\r\n?/g,'\n').trim();
  if(raw.length>131072)throw Error('Please split the story into shorter parts.');
  const scenes=[],pre=[];let title='',frame=null;
  for(let [i,ln] of raw.split('\n').entries()){
   if(!frame&&/^\s*# pack /.test(ln)){pre.push(ln.trim());continue}
   const line=ln.split('#')[0].trim().replace(/\s+/g,' ');if(!line)continue;
   const problem=msg=>{throw Error('Story line '+(i+1)+'. '+msg)};
   if(/^story /.test(line)){
    if(title||frame||pre.length)problem('Put a single story title first.');
    title=line.slice(6).trim();continue;
   }
   if(/^scene( |$)/.test(line)){
    if(scenes.length>=32)problem('Start a second story after 32 scenes.');
    const [name,...words]=line.slice(5).split('|');if(!name.trim())problem('Give the scene a name.');
    frame={title:name.trim(),caption:words.join('|').trim(),actions:[],edits:[],run:null};scenes.push(frame);continue;
   }
   if(!frame){pre.push(line);continue}
   if(frame.run)problem('A run command occupies one scene by itself.');
   if(/^run /.test(line)){
    if(frame.actions.length||frame.edits.length)problem('Use a separate scene for the action.');
    const [,name,...args]=line.split(' '),binding={};
    for(const arg of args){
     if(!/^\?[A-Za-z]\w*=[A-Za-z]\w*$/.test(arg))problem('Use ?variable=Object for each binding.');
     const [k,v]=arg.split('=');
     if(Object.hasOwn(binding,k))problem('Bind each variable once.');
     binding[k]=v;
    }
    frame.run={name,binding};continue;
   }
   if(/^value /.test(line)){frame.edits.push({line,problem});continue}
   if(!/^(withdraw )?(tell|deny|want|ask) /.test(line))problem('Use a run command, or update existing inputs and statements.');
   const key=line.replace(/^withdraw /,'');
   if(key.split(' ').length!==4)problem('Use an action and a three-part claim.');
   frame.actions.push({remove:line!==key,key,problem});
  }
  if(!scenes.length)throw Error('Add a scene heading, for example scene Arrival | The visitor arrives.');
  const original=P3.solve(pre.join('\n')),fixed=base(original);let prev=original;
  for(const s of scenes){
   const seen=new Set(inputs(prev)),edited=new Set();
   try{
    if(s.run){
     const move=P3.transition(P3.canonical(prev),s.run.name,s.run.binding);
     s.src=move.source;s.m=move.model;
     const next=new Set(inputs(s.m));
     s.actions=[...[...seen].filter(k=>!next.has(k)).map(key=>({key,remove:true})),...[...next].filter(k=>!seen.has(k)).map(key=>({key,remove:false}))];
    }else{
     for(const a of s.actions){
      if(edited.has(a.key))a.problem('Give each change once in a scene.');edited.add(a.key);
      if(a.remove){if(!seen.delete(a.key))a.problem('Withdraw an active statement. To withdraw a derived link, change its premises.')}
      else{if(seen.has(a.key))a.problem('This statement is already carried forward.');seen.add(a.key)}
     }
     const decl=base(prev).split('\n');
     for(const e of s.edits){
       const n=e.line.split(' ')[1],i=decl.findIndex(x=>x.startsWith('value '+n+' '));
       if(i<0||edited.has(n))e.problem('Change an existing literal input exactly once.');
       edited.add(n);decl[i]=e.line;
     }
     s.src=[...decl,...seen].join('\n');s.m=P3.solve(s.src);
     if(signature(prev)!==signature(s.m))throw Error('Keep input types and units fixed across scenes.');
    }
   }catch(e){throw Error('In “'+s.title+'”. '+e.message)}
   const past=new Set(prev.facts.map(x=>x.key)),now=new Set(s.m.facts.map(x=>x.key));
   s.add=s.m.facts.filter(x=>x.proof&&!past.has(x.key));s.drop=prev.facts.filter(x=>x.proof&&!now.has(x.key));
   s.changes=changed(prev,s.m).map(v=>({before:prev.values.find(x=>x.name===v.name),after:v}));
   prev=s.m;
  }
  return {title:title||'Untitled story',scenes,original,raw,fixed};
 }
 return Object.freeze({parse,base,inputs,signature,changed,command});
})();
const stockStory6=['story The last batch',catalogue.find(x=>x.id==='workshop').source,'','scene Opening stock | Twelve bolts are available. Each job needs five.','','scene First job | Seven remain. The next job can start.','run issueBatch ?j=Repair ?s=Store','','scene Second job | Two remain. The next job no longer has a proof of readiness.','run issueBatch ?j=Repair ?s=Store'].join('\n');
/* Pari 0.2 · Greenhouse context. No DOM dependencies or mutable global model. */
const Geo = (() => {
  'use strict';
  const names = ['supply', 'timer', 'mist', 'pump', 'wet'];
  const choices = {
    place: ['Bay', 'House', 'Outside'],
    kind: ['SeedTray', 'Container', 'Probe'],
    mode: ['auto', 'on', 'off'],
    given: ['all', ...names.flatMap(k => [k+'=0', k+'=1'])],
    agent: ['Ada', 'Ben'],
    goal: ['wet', 'dry'],
    fold: names
  };
  const labels = {
    place:'place', kind:'type', survey:'time Survey', command:'time Command',
    read:'time Read', mode:'pump', weights:'mass', given:'given',
    agent:'want', goal:'want', threshold:'want', fold:'fold by'
  };
  function initial() {
    return {place:'Bay', kind:'SeedTray', survey:300, command:330, read:360,
      mode:'auto', weights:[1,1,1,1,2,2,6,2], given:'all', agent:'Ada',
      goal:'wet', threshold:80, fold:'supply'};
  }
  const padded = n => String(n).padStart(2, '0');
  function clock(min) {
    if (!Number.isInteger(min) || min < 0 || min >= 1440)
      throw new Error('Use whole minutes from 00:00 to 23:59.');
    return padded(Math.floor(min/60))+':'+padded(min%60);
  }
  function frac(n, d) {
    if (d === 0) return 'undefined';
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d))
      throw new Error('A fraction needs two whole numbers.');
    if (d < 0) { n=-n; d=-d; }
    let a=Math.abs(n), b=d;
    while (b) [a,b]=[b,a%b];
    return d === a ? String(n/a) : (n/a)+'/'+(d/a);
  }
  function field(k, x) {
    if (choices[k]) {
      if (!choices[k].includes(x)) throw new Error('For '+labels[k]+', choose '+choices[k].join(', ')+'.');
    } else if (k==='weights') {
      if (!Array.isArray(x) || x.length!==8)
        throw new Error('The mass line needs eight whole numbers, one for each history from 0 to 7.');
      for (let i=0; i<8; i++) {
        if (!Number.isInteger(x[i]) || x[i]<0 || x[i]>99)
          throw new Error('Use a whole number from 0 to 99 for the mass of history '+i+'.');
      }
      if (!x.some(v=>v>0)) throw new Error('At least one of the eight masses must be positive.');
    } else if (k==='threshold') {
      if (!Number.isInteger(x) || x<0 || x>100)
        throw new Error('The target needs a whole percentage from 0% to 100%.');
    } else if (!Number.isInteger(x) || x<300 || x>420 || x%5!==0)
      throw new Error('For '+labels[k]+', choose a five-minute tick between 05:00 and 07:00.');
  }
  function validate(s) {
    if (!s || typeof s!=='object' || Array.isArray(s)) throw new Error('Supply a complete greenhouse state.');
    for (const k of Object.keys(labels)) field(k, s[k]);
    return s;
  }
  function format(s) {
    validate(s);
    return [
      'place Tray in '+s.place+' at Read',
      'type Tray '+s.kind,
      'time Survey '+clock(s.survey),
      'time Command '+clock(s.command),
      'time Read '+clock(s.read),
      'pump '+s.mode,
      'mass '+s.weights.join(' '),
      'given '+s.given,
      'want '+s.agent+' ['+s.goal+' Tray at Read] >= '+s.threshold+'%',
      'fold by '+s.fold
    ].join('\n');
  }
  function parse(source) {
    if (typeof source!=='string') throw new Error('Enter the ten greenhouse lines.');
    const s={}, lines=source.split(/\r\n?|\n/);
    function put(k,v) {
      if (Object.hasOwn(s,k)) throw new Error('Keep only one '+labels[k]+' line.');
      field(k,v);
      s[k]=v;
    }
    const samples = format(initial()).split('\n');
    for (let i=0; i<lines.length; i++) {
      const text=lines[i].trim().replace(/\s+/g,' ');
      if (!text) continue;
      try {
        let m;
        if ((m=/^place Tray in (\w+) at Read$/.exec(text))) put('place',m[1]);
        else if ((m=/^type Tray (\w+)$/.exec(text))) put('kind',m[1]);
        else if ((m=/^time (Survey|Command|Read) (\d\d)\s*:\s*(\d\d)$/.exec(text))) {
          if (+m[3]>59) throw new Error('Minutes must be between 00 and 59.');
          put(m[1].toLowerCase(),60*(+m[2])+(+m[3]));
        }
        else if ((m=/^pump (\w+)$/.exec(text))) put('mode',m[1]);
        else if ((m=/^mass (.+)$/.exec(text))) {
          if (!/^\d+(?: \d+)*$/.test(m[1])) throw new Error('Use whole numbers from 0 to 99 on the mass line.');
          put('weights',m[1].split(' ').map(Number));
        }
        else if ((m=/^given (\w+(?:\s*=\s*\d+)?)$/.exec(text))) put('given',m[1].replace(/ /g,''));
        else if ((m=/^want (\w+)\s*\[\s*(\w+) Tray at Read\s*\]\s*>=\s*(\d+)\s*%$/.exec(text))) {
          put('agent',m[1]); put('goal',m[2]); put('threshold',+m[3]);
        }
        else if ((m=/^fold by (\w+)$/.exec(text))) put('fold',m[1]);
        else {
          const example=samples.find(line=>line.split(' ')[0]===text.split(' ')[0]);
          throw new Error(example ? 'Use the form “'+example+'”.' :
            'Begin with place, type, time, pump, mass, given, want or fold. Check spelling and case.');
        }
      } catch (err) {
        throw new Error('Line '+(i+1)+'. '+err.message);
      }
    }
    const missing=new Set(Object.keys(labels).filter(k=>!Object.hasOwn(s,k)).map(k=>labels[k]));
    if (missing.size) throw new Error('Add the missing lines for '+[...missing].join(', ')+'.');
    return validate(s);
  }
  function solve(s) {
    validate(s);
    const inside=s.place!=='Outside', container=s.kind!=='Probe';
    const ordered=s.survey<s.command && s.command<s.read;
    const applies=inside && container && ordered;
    const [which, match]=s.given.split('=');
    const rows=s.weights.map((w,i)=>{
      const supply=i>>2, timer=(i>>1)&1, mist=i&1;
      const pump=s.mode==='auto' ? supply & timer : Number(s.mode==='on');
      const wet=mist | (pump & supply);
      const r={i,supply,timer,mist,pump,wet,w,keep:true};
      // Intervention changes the mechanism, then the filter selects histories.
      r.keep=which==='all' || r[which]===Number(match);
      return r;
    });
    const sum=xs=>xs.reduce((n,r)=>n+r.w,0);
    const kept=rows.filter(r=>r.keep);
    const total=sum(rows), den=sum(kept), num=sum(kept.filter(r=>r.wet));
    const goalNum=s.goal==='wet'?num:den-num;
    // Display probabilities only when the model applies and evidence has mass.
    const meets=!applies || den===0 ? null : 100*goalNum >= s.threshold*den;
    const blocks=[0,1].map(value=>{
      // A zero-mass history still matters to a universal statement.
      const group=kept.filter(r=>r[s.fold]===value);
      const wetRows=group.filter(r=>r.wet);
      const status=group.length===0?'empty':wetRows.length===0?'none':
        wetRows.length===group.length?'all':'mixed';
      return {value,ids:group.map(r=>r.i),mass:sum(group),wetMass:sum(wetRows),status};
    });
    return {inside,container,ordered,applies,rows,total,den,num,goalNum,meets,blocks};
  }
  // Retain only the mass and all / none / mixed label of each nonempty block.
  function bounds(s) {
    const z=solve(s);
    if (!z.applies || z.den===0) return null;
    const pass=s.goal==='wet'?'all':'none';
    let lo=0,hi=0;
    for (const b of z.blocks) {
      if (b.status===pass) lo+=b.mass;
      if (b.status===pass || b.status==='mixed') hi+=b.mass;
    }
    const verdict=100*lo>=s.threshold*z.den?'met':100*hi<s.threshold*z.den?'missed':'open';
    return {lo,hi,den:z.den,verdict};
  }
  function check(s,query) {
    if (typeof query!=='string' || /[\r\n]/.test(query.trim()))
      throw new Error('Enter one question beginning with ask.');
    const q=query.trim().replace(/\s+/g,' '), r=solve(s);
    switch (q) {
      case 'ask Tray inside House at Read': return r.inside;
      case 'ask Tray is Container': return r.container;
      case 'ask Survey before Command': return s.survey<s.command;
      case 'ask Command before Read': return s.command<s.read;
      case 'ask Survey before Read': return s.survey<s.read;
      case 'ask goal met': return r.meets;
      case 'ask fold decides goal': {
        const summary=bounds(s);
        return summary===null?null:summary.verdict!=='open';
      }
      case 'ask fold preserves wet': return r.blocks.every(b=>b.status!=='mixed');
    }
    const m=/^ask chance (wet|dry)\s*=\s*(\d+)(?:\s*\/\s*(\d+))?$/.exec(q);
    if (m) {
      const n=BigInt(m[2]), d=BigInt(m[3]||'1');
      if (d===0n || n>d) throw new Error('Use a probability from 0 to 1 with a positive denominator.');
      if (!r.applies || !r.den) return null;
      return n*BigInt(r.den)===d*BigInt(m[1]==='wet'?r.num:r.den-r.num);
    }
    throw new Error('Unknown question. Try “ask chance wet = 7/8” or “ask goal met”.');
  }
  return Object.freeze({initial,validate,clock,frac,format,parse,solve,bounds,check});
})();
// Compile the earlier finite greenhouse into independently inspectable snapshots.
const Greenhouse=(()=>{
 function convert(text){
  const input=Geo.parse(text),modes=['auto','on','off'];
  const states=modes.map(mode=>{
   const p={...input,mode},z=Geo.solve(p),b=Geo.bounds(p);
   return {mode,tag:mode[0].toUpperCase()+mode.slice(1),applies:z.applies,den:z.den,
     chance:b?Geo.frac(z.goalNum,z.den):null,low:b?Geo.frac(b.lo,b.den):null,high:b?Geo.frac(b.hi,b.den):null,
     meets:z.meets,verdict:b?.verdict||'undefined'};
  });
  const selected=states.find(x=>x.mode===input.mode);
  const a=input.agent,g=input.goal==='wet'?'Wet':'Dry';
  const enabled=states.filter(x=>x.chance!=null);
  const lines=['# pack pump-study@0.6','# Generated from these greenhouse settings. Recompile after changing the settings.',
   ...Geo.format(input).split('\n').map(x=>'# '+x),
   'type Observer circle','type Goal diamond','type Mechanism box','type Policy capsule',
   'object '+a+' Observer','object '+g+' Goal','object Pump Mechanism',...states.map(x=>'object '+x.tag+' Policy'),
   'relation operates Mechanism Policy solid','relation meetsGoal Observer Goal double',
   'relation guaranteed Observer Goal solid','relation fallsShort Observer Goal dashed',
   'tell Pump operates '+selected.tag,
   'value Target probability '+Geo.frac(input.threshold,100)];
  if(selected.chance!=null){
   for(const x of enabled)for(const k of ['chance','low','high'])lines.push('value '+k+x.tag+' probability '+x[k]);
   for(const k of ['chance','low','high'])lines.push('value '+k+' probability '+selected[k]);
   lines.push('test exactGoal: chance ge Target -> '+a+' meetsGoal '+g,
    'test lowerBound: low ge Target -> support '+a+' guaranteed '+g,
    'test upperBound: high lt Target -> support '+a+' fallsShort '+g);
   for(const x of enabled)lines.push('action use'+x.tag+': Pump operates ?old & ?old != '+x.tag+' -> remove Pump operates ?old & add Pump operates '+x.tag+' & set chance chance'+x.tag+' & set low low'+x.tag+' & set high high'+x.tag);
  }else lines.push('# The current context or conditioning event does not define a probability. No tests or actions emitted.');
  lines.push('want '+a+' meetsGoal '+g,'ask '+a+' guaranteed '+g,'ask '+a+' fallsShort '+g);
  const source=lines.join('\n');return {input,states,selected,source,model:P3.solve(source)};
 }
 return Object.freeze({convert,initial:()=>Geo.format(Geo.initial())});
})();
const pumpStudy6={id:'pump-study',title:'Pump and mist',tease:'Use Actions to compare three pump modes or Migration to change the original inputs.',source:Greenhouse.convert(Greenhouse.initial()).source};
Library3.splice(Library3.length-1,0,pumpStudy6);
// Context grammar. Positions in the local key provide the reference codes.
// Only domain assertions and conditional rules enter the board projection.
const Iconic=(()=>{
 const sample=`context Harbour
roles Person Event Place Record
frame Noor Quay Log 2027-01-01T08:00Z 2027-01-01T09:00Z

type Person circle
type Event capsule
type Place hexagon
type Record box
object Noor Person
object Quay Place
object Log Record
object Signal Event
object Open Event
object Leave Event

allow time before Event Event
allow cause triggers Event Event
allow intent intends Person Event
allow link permits Event Event
allow probability
allow if
allow confidence
at Signal 2027-01-01T08:05Z
at Open 2027-01-01T08:07Z

say S1 Signal before Open
say S2 Signal triggers Open
chance S3 Leave 0.72 given Open
say S4 Noor intends Leave
if S5 Signal triggers Open -> Open permits Leave
confidence S6 Noor S2 4`;
 const edges={time:'ticks',cause:'pulse',intent:'target',link:'shaft'};
 const nums=(kind,literal)=>Numeric.solve([{line:1,text:'value X '+kind+' '+literal}]).entries[0].display;
 const check=(b,msg)=>{if(!b)throw Error(msg)};
 const ident=t=>typeof t==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(t);
 function parse(text,allowEmpty=false){
  check(typeof text==='string'&&text.length<=60000,'A context needs at most 60,000 characters.');
  const lines=text.split(/\r\n?|\n/).map(l=>l.split('#')[0].trim().replace(/\s+/g,' ')).filter(Boolean);
  check(lines.length<1024&&lines.every(l=>l.length<256),'Use fewer than 1,024 lines of fewer than 256 characters.');
  let name,frame,roles;const allow=new Set(),relations=new Map(),stamps=new Map(),claims=[],names=new Set(),decl=[],header=[],generated=[];
  for(const l of lines){
   const [k,...t]=l.split(' '),[a,b,c,d,e]=t;
   const ok=(q,m)=>check(q,m+' In “'+l.slice(0,95)+'”.');
   if(['say','deny','if','chance','confidence'].includes(k)){
    ok(!names.has(a)&&ident(a),'Choose a unique statement ID.');names.add(a);
    claims.push({id:a,k,t:t.slice(1),line:l});continue;
   }
   ok(!claims.length,'Place the complete context before the first claim.');
   header.push(l);
   switch(k){
    case 'context':ok(t.length===1&&!name&&ident(a),'Name the context once.');name=a;break;
    case 'frame':ok(!frame&&t.length===5&&[a,b,c].every(ident),'Give observer, location, reference source, start and end.');
      frame={observer:a,site:b,basis:c,start:nums('instant',d),end:nums('instant',e)};break;
    case 'roles':ok(!roles&&t.length===4&&new Set(t).size===4&&t.every(ident),'Give four distinct types for agent, event, place and source.');roles=t;break;
    case 'type':case 'object':decl.push(l);break;
    case 'at':ok(t.length===2&&ident(a)&&!stamps.has(a),'Time-stamp each event at most once.');stamps.set(a,nums('instant',b));break;
    case 'allow':
      if(['probability','if','confidence'].includes(a)){
       ok(t.length===1&&!allow.has(a),'Declare each operator permission once.');allow.add(a);
      }else{
       ok(t.length===4&&Object.hasOwn(edges,a)&&t.slice(1).every(ident)&&!relations.has(b),'Declare a kind, unique relation and endpoint types.');
       relations.set(b,{kind:a,from:c,to:d});decl.push('relation '+b+' '+c+' '+d+' '+({time:'solid',cause:'double',intent:'dashed',link:'solid'}[a]));
      }
      break;
    default:throw Error('Unknown context line “'+l.slice(0,95)+'”.');
   }
  }
  check(name&&frame&&roles,'Define context, roles and frame.');
  check(frame.start<frame.end,'The frame must start before it ends.');
  check((allowEmpty||claims.length)&&claims.length<=48,'Use 1 to 48 claims.');
  const vocab=P3.solve(decl.join('\n')),[agent,event,place,record]=roles;
  const valid=(t,parent)=>P3.fits(vocab,t,parent);
  for(const r of roles)check(vocab.types.some(t=>t.name===r),'Undeclared role type '+r+'.');
  for(const r of roles)for(const s of roles)if(r!==s)check(!valid(r,s),'Keep the four role types disjoint.');
  const object=(o,role)=>{const i=vocab.objects.findIndex(x=>x.name===o);check(i>=0&&valid(vocab.objects[i].type,role),'Expected '+role+' in this frame. Check '+o+'.');return i+1};
  object(frame.observer,agent);object(frame.site,place);object(frame.basis,record);
  for(const [id,t] of stamps){object(id,event);check(t>=frame.start&&t<=frame.end,id+' falls outside the reference interval.')}
  for(const [r,q] of relations){
   if(q.kind!=='link')check(valid(q.from,q.kind==='intent'?agent:event)&&valid(q.to,event),'Incompatible role signature for '+r+'.');
  }
  const atoms=(p,asserted=false)=>{
    const [x,r,y]=p,rel=relations.get(r);
    check(p.length===3&&rel,'Use an allowed binary relation. Check '+r+'.');
    if(rel.kind==='time'){
     check(stamps.has(x)&&stamps.has(y),'Give both events a time using at.');
     if(asserted)check(stamps.get(x)<stamps.get(y),'An asserted temporal order contradicts the timestamps.');
    }
    return [edges[rel.kind],object(x,rel.from),vocab.relations.findIndex(z=>z.name===r)+1,object(y,rel.to)];
  };
  const marks=[];
  for(const c of claims){
   const {id,k,t}=c,[a,b,d,e]=t;
   if(k==='say'||k==='deny'){
    marks.push([id,k==='say'?'+':'×',atoms(t,k==='say')]);
    generated.push((k==='say'?'tell ':'deny ')+t.join(' '));
   }else if(k==='if'){
    check(allow.has(k)&&t.length===7&&t[3]==='->','Allow if and give one premise and one conclusion.');
    const lhs=t.slice(0,3),rhs=t.slice(4);
    marks.push([id,'gate',atoms(lhs),atoms(rhs)]);
    generated.push('rule '+id+': '+t.join(' '));
   }else if(k==='chance'){
    check(allow.has('probability')&&(t.length===2||t.length===4&&d==='given'),'Allow probability. Use chance ID Event p [given Event].');
    const value=nums('probability',b);
    check(b.length<=18&&value.length<=22,'Use a compact exact fraction or decimal for an iconic label.');
    if(e&&a===e)check(value==='1','An event conditional on itself must have probability one.');
    marks.push([id,'sector',object(a,event),b,e?object(e,event):0]);
   }else{
    check(allow.has(k)&&t.length===3&&/^[0-5]$/.test(d),'Allow confidence and use a level from 0 through 5.');
    check(claims.some(x=>x.id===b&&x.k!=='confidence'),'A confidence rating must refer to a non-rating statement ID.');
    marks.push([id,'steps',object(a,agent),b,+d]);
   }
  }
  const zero=new Set(claims.filter(x=>x.k==='chance'&&x.t.length===2&&nums('probability',x.t[1])==='0').map(x=>x.t[0]));
  for(const c of claims)if(c.k==='chance'&&c.t.length===4)check(!zero.has(c.t[3]),'The conditioning event has a declared probability of zero.');
  const source=[...decl,...generated].join('\n'),model=P3.solve(source);
  for(const f of model.facts)if(!f.neg&&relations.get(f.r)?.kind==='time')atoms([f.a,f.r,f.b],true);
  return {name,roles,frame,vocab,stamps,claims,source,model,packet:{header,marks},text:lines.join('\n')};
 }
 function decode(packet){
  check(packet&&Object.keys(packet).sort().join(',')==='header,marks','Use a context key and marks only.');
  const {header,marks}=packet;
  check(Array.isArray(header)&&Array.isArray(marks)&&header.length<1024&&marks.length<=48,'Invalid context or mark count.');
  check(header.every(l=>typeof l==='string'&&l.length<256&&!/[\r\n]/.test(l)),'Use one valid declaration per line.');
  const entries=header.map(l=>l.split(' ')),O=entries.filter(x=>x[0]==='object').map(x=>x[1]),R=entries.filter(x=>x[0]==='allow'&&x.length===5).map(x=>x[2]);
  const ref=(ls,i)=>{check(Number.isInteger(i)&&i>0&&i<=ls.length,'Graphic reference is outside its key.');return ls[i-1]};
  const edge=q=>[ref(O,q[1]),ref(R,q[2]),ref(O,q[3])].join(' ');
  const expressions=marks.map(([id,shape,a,b,c])=>{
   switch(shape){
    case '+':case '×':return (shape==='+'?'say ':'deny ')+id+' '+edge(a);
    case 'gate':return 'if '+id+' '+edge(a)+' -> '+edge(b);
    case 'sector':return 'chance '+id+' '+ref(O,a)+' '+b+(c?' given '+ref(O,c):'');
    case 'steps':return 'confidence '+id+' '+ref(O,a)+' '+b+' '+c;
    default:throw Error('Unknown geometric operator.');
   }
  });
  const doc=parse([...header,...expressions].join('\n'));
  check(JSON.stringify(doc.packet.marks)===JSON.stringify(marks)&&JSON.stringify(doc.packet.header)===JSON.stringify(header),'The graphic operator or scope disagrees with the key.');
  return doc;
 }
 return Object.freeze({parse,decode,sample});
})();
// A drawing is generated only from a checked frame and an operator tree.
// Import checks that the complete rendered SVG still matches that tree.
const Signs=(()=>{
 const E=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const ink='#143931',green='#006e55',blue='#315a88',warm='#a24b27',soft='#e3f1e9',silver='#516d66';
 const titles={ticks:'Time',pulse:'Causation',shaft:'Relation',target:'Intention',sector:'Probability',steps:'Degree of confidence',gate:'Conditionality'};
 function card(doc,index,form='fused'){
  const [id,k,a,b,c]=doc.packet.marks[index],sign=k==='+'||k==='×',glyph=sign?a[0]:k;
  const fused=form==='fused',W=544,H=fused?218:170,m=doc.vocab;
  let s='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img"><title>'+E(fused?doc.claims[index].line:'Statement '+id)+'</title>';
  const path=(d,col=green,w=3,fill='none',extra='')=>{s+='<path d="'+d+'" stroke="'+col+'" fill="'+fill+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" '+extra+'/>'};
  const circle=(x,y,r,f='none',l=green,w=2,other='')=>{s+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'" stroke="'+l+'" stroke-width="'+w+'" '+other+'/>'};
  const text=(x,y,v,size=18,col=ink,anchor='middle',width=170,bold=true,mono=false)=>{s+='<text x="'+x+'" y="'+y+'" font-size="'+Math.min(size,width/((mono?.61:.74)*String(v).length))+'" fill="'+col+'" font-family="'+(mono?'monospace':'Arial, sans-serif')+'" font-weight="'+(bold?'bold':'normal')+'" text-anchor="'+anchor+'">'+E(v)+'</text>'};
  s+='<rect x="1" y="1" width="542" height="'+(H-2)+'" rx="15" fill="#fffefa" stroke="#cbdcd3" stroke-width="2"/>';
  text(22,34,id,17,green,'start',96,true,true);
  if(fused)text(522,34,titles[glyph],19,ink,'end',330);
  function endpoint(x,y,i,mini=false){
   const obj=m.objects[i-1],shape=m.types.find(t=>t.name===obj.type).shape;
   s+='<g transform="translate('+x+' '+y+') scale('+(mini?0.70:1)+')">';
   if(shape==='circle')circle(0,0,32,soft);
   else if(shape==='capsule'||shape==='box')s+='<rect x="-44" y="-25" width="88" height="50" rx="'+(shape==='box'?3:25)+'" fill="'+soft+'" stroke="'+green+'" stroke-width="2.3"/>';
   else path(({hexagon:'M-45 0L-29 -29H29L45 0 29 29H-29Z',triangle:'M0 -41L48 31H-48Z',diamond:'M-48 0L0 -33 48 0 0 33Z'})[shape],green,2,soft);
   text(0,shape==='triangle'?18:7,'O'+i,20,green,'middle',48,true,true);s+='</g>';
  }
  function arrow(x,y,color=green){path('M'+(x-13)+' '+(y-8)+'l13 8 -13 8Z',color,1,color)}
  function literal(atom,left,right,y,mini=false){
   const [g,l,r,h]=atom,col=g==='ticks'?blue:g==='pulse'?warm:green;
   endpoint(left,y,l,mini);endpoint(right,y,h,mini);
   const x=left+(mini?35:53),xx=right-(mini?35:53),mid=(x+xx)/2;
   const rel=m.relations[r-1].name;
   text(mid,y-(mini?18:26),'R'+r,mini?15:18,col,'middle',74,true,true);
   if(g==='ticks'){
    path('M'+x+' '+y+'H'+xx,col,3);
    for(const t of [x+5,xx-16])path('M'+t+' '+(y-10)+'v20',col,3);
    arrow(xx,y,col);
    if(!mini)for(const [i,pt] of [[l,left],[h,right]]){
     const time=doc.stamps.get(m.objects[i-1].name);text(pt,152,time.slice(11),15,blue,'middle',112,true,true)
    }
   }else if(g==='pulse'){
    path('M'+x+' '+y+'H'+(mid-20)+'l12 -14 12 27 12 -19 9 6H'+(xx-4),col,3.3);arrow(xx,y,col);
   }else if(g==='target'){
    path('M'+x+' '+y+'H'+(xx-26),col,3,'none','stroke-dasharray="8 7"');
    circle(xx-13,y,13,'#fffefa',col,2.3);circle(xx-13,y,7,'none',col,1.6);circle(xx-13,y,2,col,col,1);
    arrow(xx-26,y,col);
   }else{path('M'+x+' '+y+'H'+xx,col,3);arrow(xx,y,col)}
   if(fused&&!mini){
    const names=[m.objects[l-1].name,rel,m.objects[h-1].name];
    [left,mid,right].forEach((pos,i)=>text(pos,173,names[i],16,ink,'middle',i===1?189:140,true));
   }
  }
  if(sign){
   circle(31,94,15,'white',k==='+'?green:warm,2);
   if(k==='+')path('M24 94H38M31 87v14',green,2.5);
   else path('M25 88l12 12m0 -12l-12 12',warm,2.5);
   literal(a,119,452,94);
  }else if(k==='sector'){
   const [n,d='1']=b.split('/'),value=Number(n)/Number(d),L=2*Math.PI*38;
   circle(100,97,38,'none','#d9e7df',15);if(value>0)circle(100,97,38,'none',blue,15,'transform="rotate(-90 100 97)" stroke-dasharray="'+value*L+' '+L+'"');
   path('M100 45v12',ink,2);
   text(100,104,'P',21,blue);text(226,102,b,22,blue,'middle',126,true,true);
   path('M309 65H299V129H309M508 65H518V129H508',ink,2.4);
   endpoint(c?354:408,97,a);
   if(c){path('M408 65V129',blue,3);endpoint(463,97,c)}
   if(fused)text(272,171,m.objects[a-1].name+(c?' given '+m.objects[c-1].name:''),17,ink,'middle',490);
  }else if(k==='steps'){
   endpoint(79,103,a);path('M119 103H168',ink,2);
   for(let i=0;i<5;i++)s+='<rect x="'+(180+i*34)+'" y="'+(122-14*(i+1))+'" width="24" height="'+14*(i+1)+'" rx="3" stroke="'+blue+'" stroke-width="2" fill="'+(i<c?blue:'#fffefa')+'"/>';
   path('M346 103H391',ink,2);
   s+='<rect x="394" y="74" width="119" height="58" rx="5" stroke="'+ink+'" stroke-width="2" fill="#f4f4ee"/>';
   text(454,109,b,20,ink,'middle',104,true,true);text(261,148,c+' / 5',17,blue);
   if(fused)text(272,172,m.objects[a-1].name+' rates statement '+b,16,ink,'middle',490);
  }else{
   for(const x of [17,315])path('M'+(x+10)+' 57H'+x+'V138H'+(x+10)+'M'+(x+202)+' 57h10V138h-10',blue,2.4);
   literal(a,59,187,102,true);literal(b,357,485,102,true);
   path('M241 91H286M241 103H286M280 82L299 97 280 112',blue,4);
   if(fused){text(123,165,'Premise',16,blue);text(421,165,'Consequence',16,blue)}
  }
  if(fused){
   path('M22 183H522','#d3e0d9',1);
   text(272,205,doc.claims[index].line,15,ink,'middle',505,false,true);
  }
  return s+'</svg>';
 }
 function sheet(packet,form='fused'){
  const doc=Iconic.decode(packet);if(!['fused','icons'].includes(form))throw Error('Choose icons or fused.');
  const label=(x,y,v,size=17,col=ink,bold=false,w=1070)=>'<text x="'+x+'" y="'+y+'" fill="'+col+'" font-family="Arial,sans-serif" font-size="'+Math.min(size,w/(String(v).length*.68))+'" font-weight="'+(bold?'bold':'normal')+'">'+E(v)+'</text>';
  const count=doc.claims.length,h=form==='fused'?218:170,top=143;
  const extra=doc.packet.header.filter(x=>/^allow (if|probability|confidence)$/.test(x)).map(x=>x.split(' ')[1]);
  const roles=doc.roles.map((r,i)=>['Agent','Event','Place','Source'][i]+' = '+r).join('    ·    ');
  const f=doc.frame,key=[...doc.vocab.objects.map((v,i)=>'O'+(i+1)+'   '+v.name+'  /  '+v.type+(doc.stamps.has(v.name)?'  ·  '+doc.stamps.get(v.name):'')),...doc.vocab.relations.map((v,i)=>'R'+(i+1)+'   '+v.name+'  /  '+v.from+' → '+v.to+'  ·  '+doc.packet.header.find(x=>x.startsWith('allow ')&&x.split(' ')[2]===v.name).split(' ')[1])];
  const foot=top+(h+16)*Math.ceil(count/2)+10,H=foot+135+27*Math.ceil(key.length/2)+24*Math.ceil(doc.vocab.types.length/2),W=1152;
  const data=encodeURIComponent(JSON.stringify({packet,form}));
  let s='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img"><title>'+E(doc.name)+' / Pari 0.6</title><metadata id="pari6">'+data+'</metadata><rect width="'+W+'" height="'+H+'" fill="#f6f6ef"/>';
  s+=label(27,39,'Pari     /     '+doc.name,28,ink,true,800)+label(894,37,'CONTEXT     /     0.6',17,green,true,225);
  s+=label(28,77,'Observer   '+f.observer+'      ·      Location   '+f.site+'      ·      Reference   '+f.basis,20,green,true);
  s+=label(28,112,'Time frame     '+f.start+'     to     '+f.end,19,silver);
  doc.claims.forEach((v,i)=>{s+='<g transform="translate('+(24+(i%2)*560)+' '+(top+Math.floor(i/2)*(h+16))+')">'+card(doc,i,form).split('img">')[1].split('</svg>')[0]+'</g>'});
  s+=label(27,foot+14,'LOCAL KEY',16,green,true);
  key.forEach((t,i)=>s+=label(28+i%2*560,foot+46+27*Math.floor(i/2),t,17,ink,false,530));
  const end=foot+55+27*Math.ceil(key.length/2);
  s+=label(28,end,roles,17,ink,true)+label(28,end+27,'Other permitted operators     '+(extra.join('   ·   ')||'none'),17,green,true);
  doc.vocab.types.forEach((t,i)=>s+=label(28+i%2*560,end+56+24*Math.floor(i/2),t.name+'  /  '+t.shape+(t.parent?'   ·   subtype of '+t.parent:''),16,silver,false,532));
  return s+'</svg>';
 }
 function read(svg){
  if(typeof svg!=='string'||svg.length>1500000)throw Error('Use a Pari context SVG below 1.5 MB.');
  const raw=svg.trim(),m=raw.match(/<metadata id="pari6">([^<]+)<\/metadata>/);
  if(!m)throw Error('Use a context sheet exported by Pari 0.6.');
  const data=JSON.parse(decodeURIComponent(m[1]));
  if(sheet(data.packet,data.form)!==raw)throw Error('The graphic and its checked operators disagree. Use the original SVG or edit the context source.');
  return Iconic.decode(data.packet);
 }
 return Object.freeze({card,sheet,read});
})();
// Pari 0.7. A diagram is a typed tree of modal operators over local signed programs.
// No closure is ever computed over the union of these programs.
const Scopes=(()=>{
 'use strict';
 const kinds={record:'outline',possible:'cut',belief:'double',plan:'target',report:'eye'};
 const rights=['possible','belief','plan','report','occurs'];
 const starts=['happens','absent','take','say','deny','confidence','chance','if'];
 const id=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(s);
 function need(q,msg){if(!q)throw Error(msg)}
 const shared=`roles Person Event Place Record
frame Noor Quay Log 2027-01-01T08:00Z 2027-01-01T09:00Z
type Person circle
type Event capsule
type Place hexagon
type Record box
object Noor Person
object Ivo Person
object Quay Place
object Tower Place
object Log Record
object Radio Record
object Open Event
object Leave Event
allow occurs
allow if
allow possible
allow plan
allow belief
allow report`;
 const sample=`context Harbour
${shared}
happens S1 Open
absent S2 Leave

scope Tide possible
  take Open
  if Pass Open -> Leave
end
scope Route plan Noor
  happens S5 Leave
end
scope Tower belief Ivo
  frame Ivo Tower Radio 2027-01-01T08:00Z 2027-01-01T08:30Z
  happens S3 Leave
  scope Echo belief Noor
    absent S4 Leave
  end
end`;
 const readings=`context Readings
${shared}
happens S1 Open

scope Inside belief Ivo
  if Pass Open -> Leave
end
scope Outside belief Ivo when Open
  happens S3 Leave
end`;
 const third=`context Theatre
roles Person Event Place Source
frame Mei Stage CueSheet 2027-02-10T18:00Z 2027-02-10T20:00Z
type Person circle
type Event capsule
type Place hexagon
type Source box
object Mei Person
object Sol Person
object Stage Place
object Booth Place
object CueSheet Source
object Headset Source
object Bell Event
object Curtain Event
object Applause Event
allow occurs
allow possible
allow belief
allow plan
allow report
allow time before Event Event
allow cause triggers Event Event
allow intent intends Person Event
allow probability
allow confidence
allow if
at Bell 2027-02-10T18:05Z
at Curtain 2027-02-10T18:06Z
say Order Bell before Curtain
say Aim Mei intends Applause
happens Cue Bell

scope BoothView report Sol
  frame Sol Booth Headset 2027-02-10T19:00+01:00 2027-02-10T19:30+01:00
  absent Quiet Bell
  scope Miss belief Mei when !Bell
    absent Wait Curtain
  end
end
scope Rehearsal possible
  take Bell
  if Cue Bell -> Curtain
  say Link Bell triggers Curtain
  chance P Applause 3/4 given Curtain
  confidence C Mei Link 3
  scope Finale plan Sol
    happens Goal Applause
  end
end`;
 const frameLine=f=>'frame '+[f.observer,f.site,f.basis,f.start,f.end].join(' ');
 const oldHead=h=>h.filter(l=>!(l.startsWith('allow ')&&rights.includes(l.slice(6))));
 function body(header,lines){
   return Iconic.parse([...oldHead(header),...lines].join('\n'),true);
 }
 const splitkey=key=>({O:key.filter(l=>l.startsWith('object ')).map(l=>l.split(' ')[1]),R:key.filter(l=>l.startsWith('allow ')&&l.split(' ').length===5).map(l=>l.split(' ')[2])});
 function ref(arr,num){need(Number.isInteger(num)&&num>0&&num<=arr.length,'An index falls outside the local key.');return arr[num-1]}
 function parse(text){
   need(typeof text==='string'&&text.length<=60000,'Use at most 60,000 characters.');
   const lines=text.split(/\r\n?|\n/).map(l=>l.split('#')[0].trim().replace(/\s+/g,' ')).filter(Boolean);
   need(lines.length<=1000&&lines.every(l=>l.length<=250),'Use up to 1,000 lines, each up to 250 characters.');
   const key=[],seen=new Set(),allow=new Set(),raw=[],stack=[];
   function block(name,kind,agent=null,condition=null){
     need(id(name)&&!seen.has(name),'Choose a unique frame name. Check '+name+'.');
     need(seen.size<32&&stack.length<=6,'Use at most 32 frames and six levels below the record.');
     const b={id:name,kind,agent,condition,frame:null,stamps:[],lines:[],kids:[]};
     seen.add(name);raw.push(b);if(stack.length)stack.at(-1).kids.push(b);stack.push(b);
   }
   const first=lines[0]?.split(' ')||[];
   need(first.length===2&&first[0]==='context','Begin with context and a name.');
   block(first[1],'record'); key.push(lines[0]); let total=0;
   for(const l of lines.slice(1)){
     const b=stack.at(-1),t=l.split(' '),[op,a,k,agent,w,guard]=t;
     const ok=(q,m)=>need(q,b.id+' · '+m+' Check “'+l+'”.');
     if(op==='scope'){
       ok(allow.has(k)&&k!=='record'&&Object.hasOwn(kinds,k),'Declare the frame kind with allow.');
       const gated=k==='belief'&&t.length===6&&w==='when';
       ok(k==='possible'?t.length===3:(t.length===4||gated)&&id(agent),'Use scope NAME possible or scope NAME KIND AGENT. A belief can add when EVENT.');
       if(gated)ok(allow.has('if')&&allow.has('occurs'),'A boundary condition needs allow if and allow occurs.');
       block(a,k,agent||null,guard||null);
     }else if(op==='end'){
       ok(t.length===1&&stack.length>1,'Unmatched end.');stack.pop();
     }else{
       ok(!b.kids.length,'Finish local statements before child frames.');
       if(starts.includes(op)){
         ok(++total<=240&&b.lines.length<48,'Use at most 48 lines of claims per frame and 240 in the tree.');
         b.lines.push(l);
       }else{
         ok(!b.lines.length,'Place declarations before statements.');
         if(op==='frame'){
           ok(!b.frame&&(!b.stamps.length||b.kind==='record')&&t.length===6,'Give one frame with observer, site, source, start and end.');
           b.frame=t.slice(1);
         }else if(op==='at'){
           ok(t.length===3,'Give an event and timestamp.');b.stamps.push(t.slice(1));
         }else{
           ok(b.kind==='record'&&['type','object','roles','allow'].includes(op),'Only the record declares the shared vocabulary.');
           if(op==='allow'&&t.length===2){ok(!allow.has(a),'Duplicate permission.');allow.add(a)}
           key.push(l);
         }
       }
     }
   }
   need(stack.length===1,'Close '+stack.at(-1).id+' with end.');
   need(raw[0].frame,'Give the record a frame with observer, site, source, start and end.');
   const {O,R}=splitkey(key), nodes=[];
   const base=body([...key,'frame '+raw[0].frame.join(' ')],[]),v=base.vocab;
   const names=t=>v.objects.filter(o=>P3.fits(v,o.type,t)).map(o=>o.name);
   const agents=names(base.roles[0]),events=names(base.roles[1]);
   const idx=s=>{const i=O.indexOf(s);need(i>=0,'Unknown object '+s+'.');return i+1};
   let occurs='occurredHere';
   while(R.includes(occurs))occurs+='X';
   if(occurs.length>28){for(let i=1;i<=130;i++)if(!R.includes('occurredHere'+i)){occurs='occurredHere'+i;break}}
   function visit(b,parent=null){
     const err=(q,m)=>need(q,b.id+' · '+m);
     function ev(a){
       err(allow.has('occurs'),'Declare allow occurs to use event evidence.');
       err(events.includes(a),'Expected a declared event. Check '+a+'.');return idx(a)
     }
     function signed(s){err(typeof s==='string','Give an event.');return s.startsWith('!')?-ev(s.slice(1)):ev(s)}
     if(b.agent)err(agents.includes(b.agent),'Expected an agent. Check '+b.agent+'.');
     const cond=b.condition?signed(b.condition):0;
     const fl=b.frame?'frame '+b.frame.join(' '):frameLine({...parent.frame,observer:b.agent||parent.frame.observer});
     if(b.frame&&b.agent)err(b.agent===b.frame[0],'The frame observer must be '+b.agent+'.');
     const prior=cond?local(parent,O[Math.abs(cond)-1]):null;
     const enabled=!cond||prior===(cond>0?'yes':'no');
     const active=(!parent||parent.active)&&enabled;
     const nameset=new Set(),taken=new Set(),old=[],part=[],custom=new Map();
     for(const l of b.lines){
       const t=l.split(' '),[k,i,x,arr,y]=t;
       if(k==='take'){
         err(parent&&t.length===2&&!taken.has(i),'Take one event once from the immediate parent.');taken.add(i);
         part.push(['in',ev(i)]);continue
       }
       err(id(i)&&!nameset.has(i),'Choose a unique local statement ID. Check '+i+'.');nameset.add(i);
       if(k==='happens'||k==='absent'){
         err(t.length===3,'Use '+k+' ID EVENT.');part.push(['dot',i,(k==='happens'?1:-1)*ev(x)]);
       }else if(k==='if'&&arr==='->'){
         err(t.length===5&&allow.has('if'),'Use allow if and give one event on each side of ->.');
         part.push(['arrow',i,signed(x),signed(y)]);
       }else{
         part.push(['old',i]);old.push(l);
       }
     }
     const h=[...key,fl,...b.stamps.map(s=>'at '+s.join(' '))];
     let d;
     try{d=body(h,old)}catch(e){throw Error(b.id+' · '+e.message)}
     d.packet.marks.forEach(m=>custom.set(m[0],m));
     const marks=part.map(m=>m[0]==='old'?['sign',custom.get(m[1])]:m);
     const extra=[],site=d.frame.site;
     const atom=x=>(x<0?'! ':'')+ref(O,Math.abs(x))+' '+occurs+' '+site;
     const emitted=new Set();
     const add=x=>{if(!emitted.has(x)){extra.push((x<0?'deny ':'tell ')+atom(Math.abs(x)));emitted.add(x)}};
     if(allow.has('occurs'))extra.push('relation '+occurs+' '+d.roles[1]+' '+d.roles[2]+' solid');
     for(const [op,a,x,y] of marks){
       if(op==='dot')add(x);
       if(op==='arrow')extra.push('rule '+a+': '+atom(x)+' -> '+atom(y));
       if(op==='in'){
         const s=local(parent,ref(O,a));if(s==='yes'||s==='both')add(a);if(s==='no'||s==='both')add(-a);
       }
     }
     const source=[d.source,...extra].join('\n'),model=P3.solve(source);
     const n={id:b.id,explicit:Boolean(b.frame),kind:b.kind,agent:b.agent,frame:d.frame,stamps:d.stamps,guard:cond,guardStatus:prior,active,enabled,model,source,
       localDoc:d,parent:parent?.id||null,path:[...(parent?.path||[]),b.id],depth:parent?parent.depth+1:0,marks,lines:b.lines,children:b.kids.map(k=>k.id),occurs};
     nodes.push(n);
     const fr=b.frame?[...b.frame.slice(0,3).map(idx),...b.frame.slice(3)]:null;
     return {box:kinds[b.kind],id:b.id,agent:b.agent?idx(b.agent):0,guard:cond,frame:fr,at:b.stamps.map(([a,t])=>[idx(a),t]),marks,children:b.kids.map(k=>visit(k,n))};
   }
   const packet={version:7,key,root:visit(raw[0])};
   const doc={name:base.name,nodes,events,agents,objects:O,relations:R,permissions:[...allow],packet};
   doc.text=write(packet);need(doc.text.trim().length<=60000,'Shorten the normalized document.');return doc;
 }
 function get(d,name){const n=d.nodes.find(x=>x.id===name);need(n,'Unknown frame '+name+'.');return n}
 function local(n,e){return P3.status(n.model,e,n.occurs,n.frame.site)}
 function status(d,name,event,preview=false){
   const n=get(d,name);need(d.events.includes(event),'Unknown event '+event+'.');return n.active||preview?local(n,event):'inactive'
 }
 function write(packet){
   const {key,root}=packet;
   need(packet.version===7&&Array.isArray(key)&&key.length<1000&&key.every(l=>typeof l==='string'&&l.length<=250),'Invalid vocabulary.');
   const {O,R}=splitkey(key),lines=key.slice(),ob=i=>ref(O,i),lit=x=>(x<0?'!':'')+ob(Math.abs(x));
   const edge=a=>[ob(a[1]),ref(R,a[2]),ob(a[3])].join(' ');
   const old=([id,op,a,b,c])=>{
     switch(op){
       case '+':case '×':return (op==='+'?'say ':'deny ')+id+' '+edge(a);
       case 'gate':return 'if '+id+' '+edge(a)+' -> '+edge(b);
       case 'sector':return 'chance '+id+' '+ob(a)+' '+b+(c?' given '+ob(c):'');
       case 'steps':return 'confidence '+id+' '+ob(a)+' '+b+' '+c;
       default:throw Error('Unknown local icon.');
     }
   };
   let count=0;
   function emit(p,depth){
     need(depth<=6&&++count<=32&&Array.isArray(p.children)&&p.children.length<=31&&p.marks.length<=48&&p.at.length<=128,'Invalid tree or scope size.');
     const indent='  '.repeat(depth),put=s=>lines.push(indent+s);
     const kind=Object.keys(kinds).find(k=>kinds[k]===p.box);
     if(depth)lines.push(indent.slice(2)+'scope '+p.id+' '+kind+(p.agent?' '+ob(p.agent):'')+(p.guard?' when '+lit(p.guard):''));
     if(p.frame)put('frame '+[...p.frame.slice(0,3).map(ob),...p.frame.slice(3)].join(' '));
     for(const [i,t] of p.at)put('at '+ob(i)+' '+t);
     for(const [op,a,x,y] of p.marks){
       if(op==='dot')put((x<0?'absent ':'happens ')+a+' '+ob(Math.abs(x)));
       else if(op==='arrow')put('if '+a+' '+lit(x)+' -> '+lit(y));
       else if(op==='in')put('take '+ob(a));
       else if(op==='sign')put(old(a));
       else throw Error('Unknown event mark.');
     }
     for(const c of p.children)emit(c,depth+1);
     if(depth)lines.push(indent.slice(2)+'end');
   }
   emit(root,0);return lines.join('\n')
 }
 function decode(packet){
   need(packet&&JSON.stringify(packet).length<180000,'Invalid or oversized Worlds packet.');
   const d=parse(write(packet));need(JSON.stringify(d.packet)===JSON.stringify(packet),'Frame, sign, operator or key differs from its canonical form.');return d
 }
 function alter(d,focus,edit){
   const p=JSON.parse(JSON.stringify(d.packet)), all=[];
   (function collect(n){all.push(n);n.children.forEach(collect)})(p.root);
   const s=all.find(n=>n.id===focus);need(s,'Select a frame.');
   const event=e=>{need(d.events.includes(e),'Choose an event.');return d.objects.indexOf(e)+1};
   const next=()=>{let k=1;const used=s.marks.map(m=>m[0]==='sign'?m[1][0]:m[1]);while(used.includes('E'+k))k++;return 'E'+k};
   if(edit.op==='set'){
     const i=event(edit.event),v=edit.value;
     need(['yes','no','both','unknown'].includes(v),'Unknown sign.');
     const keep=m=>m[0]!=='dot'||Math.abs(m[2])!==i||v==='both'||v===(m[2]>0?'yes':'no');
     s.marks=s.marks.filter(keep);
     for(const [z,sign] of [['yes',i],['no',-i]])if((v===z||v==='both')&&!s.marks.some(m=>m[0]==='dot'&&m[2]===sign))s.marks.push(['dot',next(),sign]);
   }else if(edit.op==='take'){
     const i=event(edit.event);need(s!==p.root,'The record has no parent.');
     const at=s.marks.findIndex(m=>m[0]==='in'&&m[1]===i);
     if(at<0)s.marks.push(['in',i]);else s.marks.splice(at,1);
   }else if(edit.op==='add'){
     const {id:name,kind,agent}=edit;
     need(id(name)&&!all.some(q=>q.id===name),'Choose an unused frame name.');
     need(kind!=='record'&&Object.hasOwn(kinds,kind),'Choose a nested frame kind.');
     need(kind==='possible'||d.agents.includes(agent),'Choose an agent.');
     s.children.push({box:kinds[kind],id:name,agent:kind==='possible'?0:d.objects.indexOf(agent)+1,guard:edit.when?(edit.negative?-1:1)*event(edit.when):0,frame:null,at:[],marks:[],children:[]});
   }else if(edit.op==='move'){
     const dest=all.find(n=>n.id===edit.parent),orig=all.find(n=>n.children.includes(s));
     need(orig&&dest&&s!==dest&&!get(d,dest.id).path.includes(s.id),'Choose a parent outside the moving subtree.');
     orig.children.splice(orig.children.indexOf(s),1);dest.children.push(s);
   }else if(edit.op==='frame'){
     const {observer,site,basis,start,end}=edit;
     const entry=x=>{const i=d.objects.indexOf(x);need(i>=0,'Choose a declared object.');return i+1};
     need(typeof start==='string'&&typeof end==='string'&&start.length<=22&&end.length<=22,'Use minute-precision instants.');
     s.frame=[entry(observer),entry(site),entry(basis),start,end];
   }else if(edit.op==='inherit'){
     need(s!==p.root,'The record needs fixed coordinates.');
     s.frame=null;
   }else if(edit.op==='shift'){
     need(s.box==='double'&&!s.children.length&&s.marks.length===1,'Choose a belief containing just one rule or one conditional event.');
     const [k,id,x,y]=s.marks[0];
     if(k==='arrow'&&!s.guard){s.guard=x;s.marks=[['dot',id,y]]}
     else if(k==='dot'&&s.guard){s.marks=[['arrow',id,s.guard,x]];s.guard=0}
     else throw Error('Choose a local event rule or a guarded event.');
   }else if(edit.op==='guard'){
     need(s.box===kinds.belief,'Only beliefs have boundary conditions.');
     s.guard=edit.when?(edit.negative?-1:1)*event(edit.when):0;
   }else throw Error('Unknown edit.');
   return decode(p)
 }
 function explain(d,frame,event){
   const n=get(d,frame),s=status(d,frame,event),ns=n.path.slice(1).map(id=>get(d,id));
   const inactive=ns.find(k=>!k.enabled);
   if(inactive)return inactive.id+' is inactive. Its condition needs unopposed '+(inactive.guard<0?'denial':'support')+' for '+d.objects[Math.abs(inactive.guard)-1]+' in '+inactive.parent+'.';
   if(s==='unknown')return n.id+' leaves '+event+' unresolved. Neither sign has support here.';
   const target=s==='both'?'there is conflicting evidence about '+event:event+(s==='yes'?' occurs':' does not occur');
   let read=target;
   for(const k of ns.reverse()){
     const cond=k.guard?'given '+(k.guard<0?'denial of ':'support for ')+d.objects[Math.abs(k.guard)-1]+' in '+k.parent+', ':'';
     read=cond+({belief:k.agent+' believes that ',plan:k.agent+' intends that ',report:k.agent+' reports that ',possible:'in the alternative '+k.id+', '})[k.kind]+read;
   }
   return (!n.parent?'The record says that '+read:read.charAt(0).toUpperCase()+read.slice(1))+'.'
 }
 return Object.freeze({parse,decode,get,status,alter,explain,sample,readings,third,kinds:Object.freeze(kinds)});
})();

// Draw a scene graph from the checked operator tree, using containment as scope.
const Atlas=(()=>{
 'use strict';
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const colors={record:['#153f38','#f9faf4'],possible:['#25568e','#edf4ff'],plan:['#984617','#fff4df'],belief:['#65418a','#f5effc'],report:['#076b65','#e1f5f0']};
 const kindName={record:'Record',possible:'Possible world',plan:'Intention',belief:'Belief',report:'Report'};
 const bg='#fffefa',ink='#173e36',dim='#485e5c',no='#ab3d21',yes='#006853';
 const label={yes:'supported',no:'denied',both:'both signs',unknown:'unresolved',inactive:'inactive'};
 const evt=(d,x)=>d.objects[Math.abs(x)-1];
 const signed=(d,x)=>(x<0?'!':'')+evt(d,x);
 function lens(d,n){
   return n.path.map(name=>Scopes.get(d,name)).map(s=>({
     record:'Record',possible:'Suppose',plan:s.agent+' intends',belief:s.agent+' believes',report:s.agent+' reports'
   }[s.kind])+(s.guard?' [when '+signed(d,s.guard)+']':'')).join('   ›   ');
 }
 function view(d,form='fused',exported=false){
   if(!['icons','fused'].includes(form))throw Error('Choose a diagram view.');
   const icons=form==='icons',W=1000,gap=18;
   const nodes=new Map(d.nodes.map(n=>[n.id,n])), pieces=[];
   const put=s=>pieces.push(s);
   const rect=(x,y,w,h,r,fill,st='none',lw=1)=>put('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+st+'" stroke-width="'+lw+'"/>');
   const path=(a,c,w=2,f='none',dash='')=>put('<path d="'+a+'" fill="'+f+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" '+(dash?'stroke-dasharray="'+dash+'"':'')+'/>');
   const dot=(x,y,r,f,c='none',w=2)=>put('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'" stroke="'+c+'" stroke-width="'+w+'"/>');
   const txt=(x,y,v,size=18,c=ink,b=false,max=440,anchor='start',mono=false)=>{
     const a=String(v),sz=Math.min(size,max/(Math.max(1,a.length)*(mono?.61:b?.64:.58)));
     put('<text x="'+x+'" y="'+y+'" fill="'+c+'" font-size="'+sz.toFixed(2)+'" text-anchor="'+anchor+'" font-family="'+(mono?'DejaVu Sans Mono, monospace':'Arial, sans-serif')+'" font-weight="'+(b?700:400)+'">'+esc(a)+'</text>');
   };
   const tr=(x,y)=>put('<g transform="translate('+x+' '+y+')">'), end=()=>put('</g>');
   function glyph(k,x,y,c){
     tr(x,y);
     if(k==='record'){rect(-13,-13,26,26,3,'none',c,2.6);path('M-7 -5H6M-7 0H6M-7 5H1',c,2.3)}
     if(k==='belief'){rect(-16,-12,32,24,10,'none',c,2.3);rect(-11,-7,22,14,6,'none',c,1.8)}
     if(k==='possible'){path('M-8 -13H8L15 -6V6L8 13H-8L-15 6V-6Z',c,2.4,'none','6 4');dot(0,0,3,c)}
     if(k==='plan'){dot(1,0,13,'none',c,2.2);dot(1,0,7,'none',c,1.8);path('M-16 13L1 0M-1 7L1 0 -6 0',c,2.5)}
     if(k==='report'){path('M-17 0Q0 -21 17 0Q0 21 -17 0Z',c,2.2);dot(0,0,5,c)}
     end()
   }
   function sign(x,y,s){
     tr(x,y);const c=s==='no'?no:s==='yes'?yes:dim;
     dot(0,0,13,bg,c,1.8);
     if(s==='yes')path('M-7 0H7M0 -7V7',c,2.6);
     if(s==='no')path('M-5 -5L5 5M-5 5L5 -5',c,2.6);
     if(s==='both')txt(0,5,'+×',15,c,true,22,'middle');
     if(s==='unknown')txt(0,6,'?',17,c,true,24,'middle');
     end()
   }
   function chip(x,y,v,width){
     rect(x,y-16,width,32,16,bg,'#b1c8bd',1.4);
     txt(x+width/2,y+6,v,18,ink,true,width-13,'middle')
   }
   function layout(n,w){
     const pad=22,inside=w-2*pad,nc=inside>=850?2:1,cw=(inside-(nc-1)*gap)/nc;
     const rows=[],kids=[],lmarks=n.marks.map((m,i)=>({m,i}));let y=107;
     if(n.stamps.size)y+=n.stamps.size*24;
     const oneRow=(q,ww)=>q.m[0]==='sign'?Math.round(Math.min(ww,488)*(icons?170:218)/544)+10:q.m[0]==='arrow'&&ww<510?80:54;
     for(let j=0;j<lmarks.length;){
       const pair=nc===2&&j+1<lmarks.length&&((lmarks[j].m[0]==='sign')===(lmarks[j+1].m[0]==='sign'));
       const a=lmarks.slice(j,j+(pair?2:1)),ww=a.length===1?inside:cw;
       const h=Math.max(...a.map(m=>oneRow(m,ww)));
       a.forEach((m,i)=>rows.push({...m,x:pad+i*(ww+gap),y,w:ww,h:h-6}));j+=a.length;y+=h;
     }
     if(!lmarks.length&&!n.children.length)y+=34;
     for(let i=0;i<n.children.length;){
       const many=n.children.slice(i,i+nc).some(k=>nodes.get(k).marks.length>3||d.nodes.some(n=>n.depth>=3&&n.path.includes(k)));
       const a=n.children.slice(i,i+(many?1:nc)).map(k=>nodes.get(k)),ww=a.length===1?inside:cw;
       const gs=a.some(t=>t.guard);y+=gs?37:12;
       const group=a.map((v,j)=>({tree:layout(v,ww),x:pad+j*(ww+gap),y}));
       const hh=Math.max(...group.map(c=>c.tree.h));
       for(const ch of group){ch.tree.h=hh;kids.push(ch)}
       y+=hh+6;i+=a.length
     }
     return {n,w,h:y+15,rows,kids}
   }
   function draw(tree,x,y){
     const {n,w,h,rows,kids}=tree,[c,f]=colors[n.kind],fr=n.frame;
     put('<g data-world="'+esc(n.id)+'" transform="translate('+x+' '+y+')" role="group" aria-label="'+esc(n.id+' / '+lens(d,n))+'">');
     if(n.kind==='possible'){
       path('M17 0H'+(w-17)+'l17 17V'+(h-17)+'l-17 17H17L0 '+(h-17)+'V17Z',c,2.7,f,'10 7');
     }else{
       const r=n.kind==='belief'?28:n.kind==='plan'?17:n.kind==='report'?6:10;
       rect(0,0,w,h,r,f,c,n.kind==='belief'?2.7:3);
       if(n.kind==='belief')rect(6,6,w-12,h-12,22,'none',c,1.35);
       if(n.kind==='plan')path('M14 29V'+(h-29),c,2,'none','3 7');
       if(n.kind==='report')path('M7 14V'+(h-14),c,3);
     }
     if(n.guard){
       const g=n.guard,sz=Math.min(325,w-73),xg=44;
       rect(xg,-19,sz,36,7,bg,c,2);
       path('M28 0L45 -17 62 0 45 17Z',c,2.3,bg);
       sign(45,0,g<0?'no':'yes');
       txt(69,6,(icons?'':'when ')+signed(d,g),17,c,true,sz-117);
       txt(xg+sz-10,6,n.enabled?'MET':'UNMET',14,n.enabled?yes:no,true,81,'end');
     }
     glyph(n.kind,37,38,c);
     txt(64,45,n.id,24,c,true,w*.44-41);
     txt(w-23,44,(n.active?'':'INACTIVE  /  ')+(icons?(n.agent||fr.observer):kindName[n.kind]+(n.agent?'  ·  '+n.agent:'')),18,n.active?c:no,true,w*.49,'end');
     if(!n.active){
       for(let iy=73;iy<h-22;iy+=12)path('M9 '+iy+'l7 -6',no,1.7);
     }
     const detail=fr.observer+'   /   '+fr.site+'   /   '+fr.basis;
     const dates=fr.start.slice(0,10)===fr.end.slice(0,10)?fr.start.slice(0,10)+'    '+fr.start.slice(11,16)+'–'+fr.end.slice(11,16)+' UTC':fr.start+' to '+fr.end;
     const own=n.explicit;
     txt(24,71,detail,17,dim,true,w-48);
     txt(24,93,dates+'   ·   '+(own?'fixed frame':'inherited frame'),15.5,dim,false,w-48);
     let u=120;
     for(const [e,t] of n.stamps){txt(25,u,e+'    @    '+t,15,dim,false,w-50,'start',true);u+=24}
     if(!rows.length&&!kids.length)txt(24,u+7,'No local statements',16,dim);
     for(const q of rows){
       const {m,i,x:rx,y:ry,w:rw,h:rh}=q,[op,a,v,out]=m;
       tr(rx,ry);
       if(op==='sign'){
         const j=n.localDoc.claims.findIndex(cl=>cl.id===a[0]),card=Signs.card(n.localDoc,j,form);
         const ratio=Math.min(rw,488)/544;
         put('<g transform="translate('+((rw-544*ratio)/2)+' 0) scale('+ratio+')">'+card.slice(card.indexOf('</title>')+8,card.indexOf('</svg>'))+'</g>');
       }else{
         rect(0,0,rw,rh,8,bg,'#c9d8d1');
         const center=rh/2;
         if(op==='in'){
           path('M13 11V36M3 24H35M27 16L35 24 27 32',c,2.4);
           const e=evt(d,a),s=Scopes.status(d,n.parent,e,true);
           sign(59,center,s);chip(82,center,e,Math.min(126,rw*.31));
           txt(rw-12,center+6,(icons?'↑ ':'from ')+n.parent,16,c,true,rw*.40,'end');
         }
         if(op==='dot'){
           sign(24,center,v>0?'yes':'no');chip(46,center,evt(d,v),Math.min(137,rw*.32));
           const rem=rw-Math.min(137,rw*.32)-67;
           if(!icons)txt(rw-15,center+6,n.lines[i],16,c,false,rem-6,'end',true);
           else txt(rw-16,center+6,a,16,c,true,rem,'end');
         }
         if(op==='arrow'){
           const sm=rw<510,left=Math.min(sm?rw-30:rw*.59,283),sz=(left-119)/2,center=sm?23:rh/2;
           tr(8,0);
           sign(19,center,v>0?'yes':'no');chip(38,center,evt(d,v),sz);
           const mid=sz+66;
           tr(mid,center);path('M-15 -4H5M-15 4H5M2 -10L13 0 2 10',c,2.5);end();
           sign(mid+37,center,out>0?'yes':'no');chip(mid+56,center,evt(d,out),sz);
           for(const start of [0,mid+18]){
             tr(start,center);path('M5 -19H0V19H5M'+(sz+38)+' -19h5v38h-5',c,1.6);end();
           }
           end();
           const st=Scopes.status(d,n.id,evt(d,v),true),ok=st==='both'||st===(v>0?'yes':'no');
           if(sm)txt(10,rh-11,icons?a:n.lines[i],15,c,true,rw*.57,'start',true);else txt(rw-12,center-2,icons?a:n.lines[i],14.5,c,true,rw-left-28,'end',true);
           txt(rw-12,sm?rh-11:center+16,!n.active?'preview only':ok?'⇒ '+signed(d,out):'premise missing',15,ok&&n.active?yes:dim,true,sm?rw*.37:rw-left-28,'end')
         }
       }
       end()
     }
     for(const ch of kids)draw(ch.tree,ch.x,ch.y);
     end()
   }
   const layoutTree=layout(d.nodes[0],W-32),top=exported?78:14;
   if(exported){
     txt(16,39,'Pari    /    '+d.name,29,ink,true,680);
     txt(982,37,'WORLDS    /    0.7',18,yes,true,255,'end');
     txt(17,61,'Observer   /   place   /   source      ·      Read enclosing frames from the outside in.',16,dim,false,952);
   }
   draw(layoutTree,16,top);
   let y=top+layoutTree.h+16;
   if(exported){
     const labels=['record','possible','plan','belief','report'];y+=23;
     labels.forEach((k,i)=>{glyph(k,34+195*i,y,colors[k][0]);txt(60+195*i,y+6,kindName[k],16,colors[k][0],true,142)});
     y+=43;txt(20,y,'LOCAL KEY',16,yes,true);
     const entries=[...d.nodes[0].localDoc.vocab.objects.map((o,i)=>'O'+(i+1)+'   '+o.name+' / '+o.type),...d.nodes[0].localDoc.vocab.relations.map((r,i)=>'R'+(i+1)+'   '+r.name+' / '+r.from+' → '+r.to+' / '+d.packet.key.find(l=>l.startsWith('allow ')&&l.split(' ')[2]===r.name).split(' ')[1])];
     entries.forEach((e,i)=>txt(20+(i%2)*490,y+26+23*Math.floor(i/2),e,16,ink,false,462));
     y+=24*Math.ceil(entries.length/2)+30;
     const aux=d.packet.key.filter(l=>l.startsWith('type ')||l.startsWith('roles '));
     aux.forEach((e,i)=>txt(20+(i%2)*490,y+23*Math.floor(i/2),e,15,dim,false,462,'start',true));
     y+=24*Math.ceil(aux.length/2)+6;
     txt(20,y,'Permissions    '+d.permissions.join('   /   '),16,yes,true,954);y+=24;
   }
   const meta=exported?'<metadata id="worlds7">'+encodeURIComponent(JSON.stringify({form,packet:d.packet}))+'</metadata>':'';
   return '<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+y+'" viewBox="0 0 '+W+' '+y+'" role="img"><title>'+esc(d.name)+' · Nested frames</title>'+meta+'<rect width="100%" height="100%" fill="'+bg+'"/>'+pieces.join('')+'</svg>'
 }
 function sheet(p,form='fused'){return view(Scopes.decode(p),form,true)}
 function read(raw){
   if(typeof raw!=='string'||raw.length>4000000)throw Error('Use a Pari Worlds SVG up to 4 MB.');
   const m=raw.match(/<metadata id="worlds7">([^<]+)<\/metadata>/);
   if(!m)throw Error('Open a Worlds diagram or a single-frame Pari context.');
   const {packet,form}=JSON.parse(decodeURIComponent(m[1]));
   if(sheet(packet,form)!==raw.trim())throw Error('The visible scene and frame operators differ. Use the original SVG or edit the language.');
   return Scopes.decode(packet)
 }
 return Object.freeze({view,sheet,read,lens,label:Object.freeze(label),kindName:Object.freeze(kindName)});
})();

// Pari 0.8. An ensemble is a complete Boolean projection of named events
// relative to ONE active belief. Its enclosing Worlds tree is immutable.
const Ensemble=(()=>{
 'use strict';
 const S=Scopes,keys={require:'wall',observe:'pin',report:'steps',sense:'lens',query:'ask'};
 const evidence=['report','observe','sense'],id=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(x);
 const check=(v,m)=>{if(!v)throw Error(m)};
 const sample=S.sample+`

ensemble Crossing in Tower
vary Open Leave
mass 00 2
mass 01 0
mass 10 3
mass 11 5
require Passage Leave -> Open
query Departure Leave
query ThroughGate Leave given Open
query Waiting Open & !Leave`;
 const rain=`context Garden
roles Person Event Place Source
type Person circle
type Event capsule
type Place hexagon
type Source box
object Mei Person
object Garden Place
object Gauge Source
object Rain Event
object Sprinkler Event
object Wet Event
allow belief
allow possible
allow occurs
allow if
frame Mei Garden Gauge 2027-05-01T06:00Z 2027-05-01T07:00Z
scope Forecast belief Mei
  absent Dry Rain
  if Shower Rain -> Wet
end
ensemble Dew in Forecast
vary Rain Sprinkler Wet
independent Rain 1/4
independent Sprinkler 1/3
independent Wet 1/2
require Mechanism (Rain | Sprinkler) -> Wet
require OnlySources Wet -> (Rain | Sprinkler)
observe Patch Wet
query Rainfall Rain
query Watering Sprinkler
query Both Rain & Sprinkler
query Alone Rain given !Sprinkler`;
 const relay=`context Relay
roles Person Event Place Source
type Person circle
type Event capsule
type Place hexagon
type Source box
object Ari Person
object Bea Person
object Post Place
object Log Source
object Ready Event
object East Event
object West Event
allow occurs
allow belief
allow if
allow report
allow possible
frame Ari Post Log 2027-03-01T14:00Z 2027-03-01T15:00Z
happens Light Ready
scope Desk report Bea
  take Ready
  scope Routes belief Ari when Ready
    take Ready
  end
end
ensemble Path in Routes
vary Ready East West
uniform
require One (East | West) & !(East & West)
report Blue 3 East
report Red 3 West
sense Track East 4/5 1/5
query Outbound East
query Other West
query Either East | West`;
 const gcd=(x,y)=>{while(y){const r=x%y;x=y;y=r}return x};
 const frac=(n,d)=>{if(!d)return null;if(!n)return '0';const g=gcd(n,d);return n===d?'1':d===g?String(n/g):String(n/g)+'/'+String(d/g)};
 function literal(s,prob){
   check(typeof s==='string'&&(s.length<=32||/^\d{1,32}\/\d{1,32}$/.test(s))&&/^(?:\d+\/\d+|\d+(?:\.\d*)?|\.\d+)$/.test(s),'Use a nonnegative decimal or fraction. Allow 32 characters for a decimal or 32 digits per fraction component.');
   const [x,y='']=s.split('.'),[a,b]=s.includes('/')?s.split('/').map(BigInt):[BigInt(x+y),10n**BigInt(y.length)];
   check(b>0n&&(!prob||a<=b),prob?'Use a probability from 0 to 1.':'A denominator must be positive.');
   return frac(a,b)
 }
 function pair(s){const [a,b='1']=s.split('/');return [BigInt(a),BigInt(b)]}
 // Use a shared integer scale. Only the ratios leave the solver.
 function weights(v){
   const ps=v.map(pair);let den=1n;
   for(const [,b] of ps){den=den/gcd(den,b)*b;check(den.toString().length<=768,'Prior denominators need a common scale of at most 768 digits.')}
   return ps.map(([a,b])=>a*(den/b))
 }
 function expr(str,vars){
   const tokens=str.match(/[A-Za-z][A-Za-z0-9_]*|->|[!&|()]|[^\s]/g)||[];let i=0;
   check(tokens.length&&tokens.length<=96,'Use an expression of 1 to 96 tokens.');
   const accept=s=>{if(tokens[i]!==s)return false;i++;return true};
   function atom(){
     if(accept('!'))return ['not',atom()];
     if(accept('(')){const a=implies();check(accept(')'),'Close the parenthesized expression.');return a}
     const name=tokens[i++],p=vars.indexOf(name);
     check(p!==-1,'Expected an event listed by vary. Check '+(name??'the end of the expression')+'.');return p+1
   }
   function and(){let a=atom();while(accept('&'))a=['and',a,atom()];return a}
   function or(){let a=and();while(accept('|'))a=['or',a,and()];return a}
   function implies(){const a=or();return accept('->')?['if',a,implies()]:a}
   const e=implies();check(i===tokens.length,'Unexpected token '+tokens[i]+' in expression.');return e
 }
 const precedence={if:1,or:2,and:3,not:4};
 function render(e,vars,prec=0,depth=0){
   check(depth<100,'Expression too deep.');
   if(Number.isInteger(e)){check(e>0&&e<=vars.length,'Bad event index.');return vars[e-1]}
   check(Array.isArray(e)&&typeof e[0]==='string'&&Object.hasOwn(precedence,e[0]),'Unknown formula operator.');
   const [op,a,b]=e,k=precedence[op];let s;
   if(op==='not')s='!'+render(a,vars,k,depth+1);
   else s=render(a,vars,k+(op==='if'?1:0),depth+1)+({if:' -> ',and:' & ',or:' | '})[op]+render(b,vars,k+(op==='if'?0:1),depth+1);
   return prec>k?'('+s+')':s
 }
 function holds(tree,bits){
   if(typeof tree==='number')return bits[tree-1]==='1';
   const [k,x,y]=tree,a=holds(x,bits);
   if(k==='not')return !a;
   if(k==='and')return a&&holds(y,bits);
   if(k==='or')return a||holds(y,bits);
   return !a||holds(y,bits)
 }
 function command(line,vars){
   const [k,name,...tokens]=line.split(' ');
   check(Object.hasOwn(keys,k)&&id(name),'Expected require, observe, report, sense or query and a name.');
   let rank,like,condition=null;
   if(k==='report'){rank=tokens.shift();check(/^[1-9]$/.test(rank),'Report priority must be an integer from 1 to 9.')}
   if(k==='sense'){
     check(tokens.length>=3,'Give the formula and likelihoods for the true and false cases.');
     like=tokens.splice(-2).map(v=>literal(v,true));
   }
   if(k==='query'&&tokens.includes('given')){
     const rest=tokens.splice(tokens.indexOf('given'));
     condition=expr(rest.slice(1).join(' '),vars)
   }
   const tree=expr(tokens.join(' '),vars);
   return [keys[k],name,tree,...(k==='report'?[+rank]:k==='sense'?like:k==='query'?[condition]:[])]
 }
 function describe(mark,vars){
   const [op,name,t,x,y]=mark,k=Object.keys(keys).find(k=>keys[k]===op);
   check(k&&id(name),'Bad instruction in the diagram.');
   const formula=render(t,vars),cond=k==='query'&&x?render(x,vars):null;
   const line=[k,name,...(k==='report'?[x]:[]),formula,...(k==='sense'?[x,y]:cond?['given',cond]:[])].join(' ');
   return {k,id:name,formula,line,tree:t,condition:cond,rank:k==='report'?x:null,likelihood:k==='sense'?[x,y]:null,when:k==='query'?x:null}
 }
 function priorLines(p,vars){
   const [op,...a]=p;
   if(op==='equal')return ['uniform'];
   if(op==='product')return a.map((s,i)=>'independent '+vars[i]+' '+s);
   check(op==='table','Bad prior type.');
   return a.map((s,i)=>'mass '+i.toString(2).padStart(vars.length,'0')+' '+s)
 }
 function parse(source){
   check(typeof source==='string'&&source.length<=160000,'Use up to 160,000 characters.');
   const lines=source.split(/\r\n?|\n/).map(l=>l.split('#')[0].trim().replace(/\s+/g,' ')).filter(Boolean);
   const at=lines.findIndex(l=>l.startsWith('ensemble '));
   check(at>0,'Give a Worlds tree followed by ensemble NAME in BELIEF_FRAME.');
   const base=S.parse(lines.slice(0,at).join('\n'));
   const [h,v,...tail]=lines.slice(at),header=h.split(' '),[,name,,target]=header;
   check(header.length===4&&id(name)&&header[2]==='in'&&id(target),'Use ensemble NAME in BELIEF_FRAME.');
   const n=S.get(base,target);
   check(n.kind==='belief'&&n.active,'Target an active belief frame. Inactive branches cannot contribute claims.');
   check(base.permissions.includes('occurs'),'Enable event evidence with allow occurs.');
   const [tag,...vars]=(v||'').split(' ');
   check(tag==='vary'&&vars.length>0&&vars.length<=10&&new Set(vars).size===vars.length,'List 1 to 10 distinct events after vary.');
   for(const x of vars)check(base.events.includes(x)&&x!=='given','Use a declared event other than the reserved word given. Check '+x+'.');
   const size=2**vars.length,marks=[],ids=new Set(),tab=new Map(),ind=new Map();let uniform=false;
   check(tail.length<=size+84,'Too many instructions.');
   for(const line of tail){
     try{
       check(line.length<=1024,'Use a shorter instruction.');
       const t=line.split(' '),[k,a,b]=t;
       if(k==='uniform'){check(t.length===1&&!uniform,'Declare uniform once.');uniform=true}
       else if(k==='mass'){
         check(t.length===3&&/^[01]+$/.test(a)&&a.length===vars.length&&!tab.has(a),'Each mass row needs a unique full-width bit string and a weight.');
         tab.set(a,literal(b,false));
       }else if(k==='independent'){
         check(t.length===3&&vars.includes(a)&&!ind.has(a),'Give a distinct varied event and its independent probability.');
         ind.set(a,literal(b,true))
       }else{
         const mark=command(line,vars);
         check(!ids.has(a)&&ids.size<64,'Use at most 64 named instructions with distinct IDs.');ids.add(a);marks.push(mark)
       }
     }catch(e){throw Error(e.message+' Check “'+line.slice(0,110)+'”.')}
   }
   check([uniform,tab.size,ind.size].filter(Boolean).length===1,'Choose one explicit prior. Use uniform, a complete mass table, or independent probabilities.');
   check(!ind.size||ind.size===vars.length,'Specify independent probabilities for every varied event.');
   check(!tab.size||tab.size===size,'A joint table needs every bit string, including zero weights.');
   const prior=uniform?['equal']:tab.size?['table',...[...tab.keys()].sort().map(k=>tab.get(k))]:['product',...vars.map(e=>ind.get(e))];
   if(tab.size)check(prior.slice(1).some(x=>x!=='0'),'The prior table needs some positive weight.');
   const ops=marks.map(m=>describe(m,vars)),select=k=>ops.filter(o=>o.k===k);
   const queries=select('query'),hard=select('require'),pins=select('observe'),ranks=select('report'),senses=select('sense');
   check(queries.length&&queries.length<=16,'Give 1 to 16 named queries.');
   check(senses.length<=12,'Use up to 12 independent likelihood factors.');
   const packet={version:8,base:base.packet,name,target,axes:vars.map(e=>base.objects.indexOf(e)+1),prior,marks};
   const footer=[h,v,...priorLines(prior,vars),...ops.map(c=>c.line)].join('\n'),text=base.text+'\n\n'+footer;
   check(text.length<=160000&&ops.every(c=>c.line.length<=1024),'Shorten the normalized source.');
   const atVar=i=>vars.indexOf(base.objects[Math.abs(i)-1])+1,lit=i=>i>0?atVar(i):['not',atVar(i)];
   const fixed=hard.map(c=>({id:c.id,tree:c.tree,reason:'Constraint '+c.id}));
   const soft=ranks.map(r=>({id:r.id,tree:r.tree,rank:r.rank,origin:'report'}));
   const direct=new Set();
   for(const [op,a,x,y] of n.marks){
     if(op==='arrow'&&(atVar(x)||atVar(y))){
       check(atVar(x)&&atVar(y),'Include both ends of event rule '+a+' in vary.');
       fixed.push({id:a,tree:['if',lit(x),lit(y)],reason:target+' rule '+a})
     }
     if(op==='in'&&atVar(a)){
       const e=base.objects[a-1],s=S.status(base,n.parent,e);
       for(const [z,sign] of [['yes',a],['no',-a]])if(s===z||s==='both')fixed.push({tree:lit(sign),reason:'Import '+(sign<0?'!':'')+e+' from '+n.parent});
     }
     if(op==='dot'&&atVar(x)&&!direct.has(x)){
       direct.add(x);soft.push({id:a,tree:lit(x),rank:0,origin:target})
     }
   }
   const masses=prior[0]==='table'?weights(prior.slice(1)):null;
   const factors=prior[0]==='product'?prior.slice(1).map(pair):null;
   const multipliers=senses.map(c=>weights(c.likelihood));
   const all=[],rows=[],legal=[];let before=0n,after=0n;
   const earlier=(a,b)=>{for(let i=0;i<10;i++)if(a[i]!==b[i])return a[i]-b[i];return 0};
   let bestScore=null;
   for(let j=0;j<size;j++){
     const bits=j.toString(2).padStart(vars.length,'0');
     const rejected=fixed.filter(c=>!holds(c.tree,bits)).map(c=>c.reason);
     const blocked=pins.filter(c=>!holds(c.tree,bits)).map(c=>'Observation '+c.id);
     const raw=masses?masses[j]:factors?factors.reduce((p,[a,b],i)=>p*(bits[i]==='1'?a:b-a),1n):1n;
     const score=Array(10).fill(0),missed=[];
     for(const r of soft)if(!holds(r.tree,bits)){score[9-r.rank]++;missed.push(r.origin+' / '+r.id)}
     const likelihood=senses.map(c=>+!holds(c.tree,bits)),updated=likelihood.reduce((p,t,i)=>p*multipliers[i][t],raw);
     const row={bits,rejected,blocked,prior:null,posterior:null,score,missed,likelihood:likelihood.map((j,i)=>senses[i].likelihood[j]),best:false,raw,updated};
     all.push(row);if(rejected.length)continue;
     before+=raw;legal.push(row);if(blocked.length)continue;
     rows.push(row);after+=updated;
     if(!bestScore||earlier(score,bestScore)<0)bestScore=score;
   }
   const best=[];
   for(const r of legal){
     r.prior=frac(r.raw,before);
     if(!r.blocked.length){
       r.posterior=frac(r.updated,after);
       if(earlier(r.score,bestScore)===0){r.best=true;best.push(r.bits)}
     }
   }
   const consensus=(bits,t)=>!bits.length?'empty':bits.every(b=>holds(t,b))?'yes':bits.every(b=>!holds(t,b))?'no':'unknown';
   const beliefs=Object.fromEntries(vars.map((e,i)=>[e,consensus(best,i+1)]));
   const outcome=(list,field,o)=>{
     let den=0n,num=0n,count=0,yes=0;
     for(const r of list)if(!o.when||holds(o.when,r.bits)){
       count++;den+=r[field];if(holds(o.tree,r.bits)){num+=r[field];yes++}
     }
     return {p:frac(num,den),count,yes}
   };
   const answers=queries.map(q=>{
     const pre=outcome(legal,'raw',q),post=outcome(rows,'updated',q);
     return {...q,prior:pre.p,posterior:post.p,priorCases:pre.count,cases:post.count,matches:post.yes,
       possible:post.count?post.yes>0:null,necessary:post.count?post.yes===post.count:null,
       belief:consensus(best.filter(b=>!q.when||holds(q.when,b)),q.tree)}
   });
   for(const r of all){delete r.raw;delete r.updated}
   const assessments=soft.map(r=>({id:r.id,origin:r.origin,rank:r.rank,formula:render(r.tree,vars),status:consensus(best,r.tree)}));
   const warnings=[];
   if(!legal.length)warnings.push('No assignment satisfies all fixed rules and imports.');
   else if(!rows.length)warnings.push('The observations exclude every admissible world. Revision is suspended.');
   if(legal.length&&!before)warnings.push('The admissible worlds have zero prior mass.');
   if(rows.length&&!after)warnings.push('The remaining worlds have zero total weight. Updated probabilities are undefined. Logical and ranked results still apply.');
   if(senses.length>1)warnings.push('Likelihoods multiply under conditional independence given a complete assignment. Check for shared sources.');
   return {name,target,vars,base,ops,footer,text,packet,all,rows,best,beliefs,assessments,queries:answers,priorCount:legal.length,warnings}
 }
 function decode(p){
   check(p&&JSON.stringify(p).length<=450000&&p.version===8&&Array.isArray(p.axes)&&p.axes.length<=10&&Array.isArray(p.prior)&&p.prior.length<=1025&&Array.isArray(p.marks)&&p.marks.length<=64,'Use a valid version 8 packet.');
   const base=S.decode(p.base),vars=p.axes.map(i=>base.objects[i-1]);
   const result=parse([base.text,'ensemble '+p.name+' in '+p.target,'vary '+vars.join(' '),...priorLines(p.prior,vars),...p.marks.map(m=>describe(m,vars).line)].join('\n'));
   check(JSON.stringify(p)===JSON.stringify(result.packet),'The diagram and normalized operators differ.');return result
 }
 function change(d,edit){
   const packet=JSON.parse(JSON.stringify(d.packet)),m=packet.marks;
   let a;if(edit.op==='put'){
     check(typeof edit.line==='string'&&!/[\r\n#]/.test(edit.line)&&edit.line.length<=1024,'Enter one evidence instruction.');
     const l=edit.line.trim().replace(/\s+/g,' ');
     check(evidence.includes(l.split(' ')[0]),'Use observe, report or sense.');
     a=command(l,d.vars)
   }else check(edit.op==='drop','Use put or drop.');
   const i=m.findIndex(x=>x[1]===(a?a[1]:edit.id));
   if(i>=0)check(evidence.includes(d.ops[i].k),'That name belongs to a constraint or query.');
   if(a){if(i>=0)m[i]=a;else m.push(a)}
   else{check(i>=0,'Choose existing evidence.');m.splice(i,1)}
   return decode(packet)
 }
 function preview(d,bits){
   check(d.rows.some(r=>r.bits===bits),'Select a surviving world.');
   check(d.base.permissions.includes('possible'),'Add allow possible to the shared key to open a candidate.');
   let name='Case'+bits,seq=0;
   while(d.base.nodes.some(n=>n.id===name))name='Case'+bits+'_'+(++seq);
   let tree=S.alter(d.base,d.target,{op:'add',kind:'possible',id:name});
   d.vars.forEach((event,i)=>tree=S.alter(tree,name,{op:'set',event,value:bits[i]==='1'?'yes':'no'}));
   return tree
 }
 function revise(d){
   check(d.best.length,'No admissible assignment remains. Resolve the conflict before projecting a belief.');
   const packet=JSON.parse(JSON.stringify(d.base.packet));
   function find(n){if(n.id===d.target)return n;for(const child of n.children){const r=find(child);if(r)return r}}
   const node=find(packet.root),axes=d.packet.axes;
   node.marks=node.marks.filter(m=>m[0]!=='dot'||!axes.includes(Math.abs(m[2])));
   const used=new Set(node.marks.map(m=>m[0]==='sign'?m[1][0]:m[1]));
   let seq=0;
   for(const [i,e] of d.vars.entries()){
     const s=d.beliefs[e];if(s==='unknown')continue;
     let label;do{label='Revised'+(++seq)}while(used.has(label));
     node.marks.push(['dot',label,s==='yes'?axes[i]:-axes[i]])
   }
   const copy=S.decode(packet);
   for(const e of d.vars)check(S.status(copy,d.target,e)===d.beliefs[e],'Projection disagrees with the revised consensus.');
   return copy
 }
 function from(base,target,vars){
   target=target||base.nodes.find(n=>n.kind==='belief'&&n.active)?.id;
   check(target,'Create or activate a belief in Worlds first.');
   vars=vars||base.events;check(vars.length&&vars.length<=10,'Select 1 to 10 events in the new vary line.');
   return parse([base.text,'ensemble Analysis in '+target,'vary '+vars.join(' '),'uniform',...vars.map((v,i)=>'query Q'+(i+1)+' '+v)].join('\n'))
 }
 return Object.freeze({parse,decode,change,preview,revise,from,sample,rain,relay,holds});
})();

// Pari 0.8. The same operator packet generates both readings and every chart.
const Fan=(()=>{
 'use strict';
 const pageSize=16;
 const ink='#163d36',dark='#11352f',teal='#006a55',jade='#d9f1e5',blue='#315c96',faint='#e0e6e5',slate='#49635f',paper='#fffefa',violet='#68449a',rust='#a24122';
 const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 function numeric(x){
   if(x===null)return null;
   const [n,d='1']=x.split('/');return Number((BigInt(n)*100000000n)/BigInt(d))/1e8
 }
 function display(x){
   if(x===null)return 'n/a';
   if(x.length<=12)return x;
   const n=numeric(x);return n<.0001?'<0.01%':n>.9999?'>99.99%':'≈'+(n*100).toFixed(2)+'%'
 }
 const modal=q=>!q.cases?'No cases':q.necessary?'Necessary':q.possible?'Possible':'Impossible';
 const reading={yes:'Supported',no:'Denied',unknown:'Unsettled',empty:'No cases'};
 function view(d,mode='fused',page=0,index=0,full=false){
   if(!['fused','icons'].includes(mode)||!Number.isInteger(page)||page<0||page*pageSize>=d.all.length||!Number.isInteger(index)||!d.queries[index])throw Error('Select a chart page, query and display style.');
   const begin=page*pageSize,rows=d.all.slice(begin,begin+pageSize),q=d.queries[index],n=Scopes.get(d.base,d.target),icons=mode==='icons';
   const W=1100,port=[],out=s=>port.push(s);
   const text=(x,y,s,sz=18,col=ink,bold=false,width=400,anchor='start',mono=false)=>{
     const size=Math.min(sz,width/Math.max(1,String(s).length)/(mono?.61:bold?.66:.6));
     out('<text x="'+x+'" y="'+y+'" font-size="'+size.toFixed(2)+'" fill="'+col+'" font-family="'+(mono?'DejaVu Sans Mono,monospace':'Arial,sans-serif')+'" font-weight="'+(bold?'700':'400')+'" text-anchor="'+anchor+'">'+escape(s)+'</text>')
   };
   const rect=(x,y,w,h,fill,r=0,stroke='none',lw=1)=>out('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+lw+'"/>');
   const path=(s,c,w=2,fill='none',dash='')=>out('<path d="'+s+'" fill="'+fill+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="'+(dash||'none')+'"/>');
   const circ=(x,y,r,fill,c=fill,lw=1)=>out('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+c+'" stroke-width="'+lw+'"/>');
   const center=(x,y,s,sz,col,b,w)=>text(x,y,s,sz,col,b,w,'middle');
   function sign(x,y,pos,r){
     const c=pos?teal:rust;circ(x,y,r,pos?'#e7f6ee':'#ffefe6',c,1.8);
     const t=r*.49;
     path(pos?'M'+(x-t)+' '+y+'h'+2*t+'M'+x+' '+(y-t)+'v'+2*t:'M'+(x-t)+' '+(y-t)+'l'+(2*t)+' '+(2*t)+'M'+(x+t)+' '+(y-t)+'l'+(-2*t)+' '+(2*t),c,2.6)
   }
   const diamond=(x,y,fill)=>{path('M'+x+' '+(y-14)+'l14 14 -14 14 -14 -14Z',violet,1.9,fill?violet:paper);
     if(fill)path('M'+(x-6)+' '+y+'l4 4 8 -9',paper,2.6)};
   const pills=d.ops.filter(c=>c.k!=='query');
   const per=pills.length===4?4:Math.min(pills.length,3)||1;
   const amount=pills.length>6?3:pills.length;
   const dyHead=amount?Math.ceil(amount/per)*63+7:0;
   const total=d.all.length,N=d.vars.length,tree=N<=4,top=161+dyHead,dy=rows.length<=4?70:rows.length<=8?59:49;
   const Y=i=>top+(i+.5)*dy;
   const formula=q.formula+(q.condition?' given '+q.condition:'');
   const pages=Math.ceil(total/pageSize);
   text(24,36,'PARI     /     ENSEMBLE     0.8',16,teal,true,305);
   text(1075,36,d.name+'   /   '+d.target+'   /   '+n.agent,19,violet,true,680,'end');
   text(24,81,icons?'P( '+formula+' )':q.id+'    /    '+formula,31,dark,true,667);
   text(1075,80,d.rows.length+' of '+total+' retained',24,ink,true,370,'end');
   text(25,110,Atlas.lens(d.base,n)+'    ·    '+n.frame.site+'    /    '+n.frame.basis+'    /    '+n.frame.start,16,slate,false,840);
   if(pages>1)text(1075,110,'Page '+(page+1)+' of '+pages,16,slate,true,175,'end');
   for(let i=0;i<amount;i++){
     const c=pills[i],bw=1072/per,xx=17+(i%per)*bw,yy=124+63*Math.floor(i/per);
     const color=({require:slate,report:violet,sense:teal,observe:rust})[c.k];
     const op=({require:'RULE',report:'REPORT  ·  P'+c.rank,sense:'SENSOR',observe:'OBSERVATION'})[c.k];
     const label=c.k==='sense'?c.formula+'    '+c.likelihood[0]+' / '+c.likelihood[1]:c.formula.replaceAll('->','⇒').replaceAll('!','¬');
     rect(xx,yy,bw-9,56,({require:'#eef2ee',report:'#f3edf9',sense:'#e2f4e9',observe:'#fff1e7'})[c.k],7);
     if(pills.length>6&&i===2){center(xx+(bw-9)/2,yy+34,'+ '+(pills.length-2)+' more instructions',17,ink,true,bw-27);continue}
     if(c.k==='require')path('M'+(xx+19)+' '+(yy+17)+'v22M'+(xx+26)+' '+(yy+17)+'v22',color,3);
     if(c.k==='report'){for(let j=0;j<3;j++)rect(xx+12+9*j,yy+34-j*8,6,8+j*8,color,1)}
     if(c.k==='observe'){circ(xx+24,yy+22,7,paper,color,3);path('M'+(xx+24)+' '+(yy+29)+'v13',color,3)}
     if(c.k==='sense'){
       [0,1].forEach((j)=>{const t=xx+14+j*13;rect(t,yy+12,9,32,'#badbca',2);const h=32*numeric(c.likelihood[j]);rect(t,yy+44-h,9,h,color,2)})
     }
     text(xx+49,yy+20,icons?c.id:op+'   /   '+c.id,14.5,color,true,bw-75);
     const content=c.k==='sense'?c.formula+'   '+display(c.likelihood[0])+'  vs  '+display(c.likelihood[1]):label;
     text(xx+49,yy+44,content,18,ink,true,bw-79)
   }
   rect(15,125+dyHead,1070,36,'#eef3ed',7);
   const axe=i=>tree?(N===1?186:82+(232*i/(N-1))):39+i*310/(N-1);
   d.vars.forEach((v,i)=>center(axe(i),149+dyHead,tree?v:'E'+(i+1),16,ink,true,tree?Math.min(105,215/Math.max(1,N-1)):32));
   for(const [x,t,c,w] of [[432,'FILTER',slate,116],[550,'BEST',violet,66],[690,'PRIOR',blue,136],[940,'UPDATED',teal,172]])center(x,149+dyHead,t,15.5,c,true,w);
   rows.forEach((r,i)=>{
     const y=Y(i),discard=r.rejected.length||r.blocked.length;
     rect(365,y-dy/2+3,720,dy-6,discard?'#f3f2ee':r.best?'#f3edf9':paper,7);
     if(i)path('M367 '+(y-dy/2)+'H1080',faint,1);
     if(!tree)rect(16,y-dy/2+3,344,dy-6,i%2?'#f5f8f5':paper,4);
   });
   if(tree){
     const branch=(lo,hi,depth,x,y)=>{
       if(depth===N)return;
       const mid=(lo+hi)/2;
       for(const [start,end,pos] of [[lo,mid,false],[mid,hi,true]]){
         const tx=axe(depth),ty=(Y(start)+Y(end-1))/2,dx=tx-x;
         path('M'+x+' '+y+'C'+(x+dx*.45)+' '+y+' '+(x+dx*.49)+' '+ty+' '+tx+' '+ty,pos?'#589584':'#ba8167',2.6,'none',pos?'':'5 5');
         branch(start,end,depth+1,tx,ty);sign(tx,ty,pos,15);
         if(depth===N-1)path('M'+(tx+18)+' '+ty+'H360','#a7bdb4',1.7)
       }
     };
     const mid=(Y(0)+Y(rows.length-1))/2;branch(0,rows.length,0,27,mid);circ(27,mid,8,ink)
   }
   function bar(x,y,value,col){
     const v=numeric(value);
     if(value===null){center(x+78,y+6,'n/a',16,slate,true,90);return}
     rect(x,y-5,126,10,'#dce4e3',5);
     if(v>0)rect(x,y-5,+(126*v).toFixed(4),10,col,Math.min(5,63*v));
     text(x+206,y+6,display(value),18,col,true,75,'end',true)
   }
   rows.forEach((r,i)=>{
     const y=Y(i),bad=r.rejected.length>0,blocked=r.blocked.length>0,ok=!bad&&!blocked;
     out('<g data-bits="'+r.bits+'"><title>'+r.bits+' · '+escape([...r.rejected,...r.blocked,...r.missed].join(' / ')||'retained')+'</title>');
     if(!tree)d.vars.forEach((v,j)=>sign(axe(j),y,r.bits[j]==='1',12));
     if(ok){
       if(q.when&&!Ensemble.holds(q.when,r.bits))text(384,y+6,'outside',16,slate,true,100);
       else{const hit=Ensemble.holds(q.tree,r.bits);sign(386,y,hit,11);
         text(404,y+5,icons?r.bits:hit?'matches':'other',16,hit?teal:slate,true,93)}
       diamond(550,y,r.best);
     }else{
       path('M385 '+(y-11)+'v22M392 '+(y-11)+'v22',rust,3);
       text(404,y+6,bad?'rule':'evidence',16,rust,true,95);center(550,y+5,'—',17,slate,false,44)
     }
     if(bad)center(690,y+6,'—',17,slate,false,60);else bar(598,y,r.prior,blue);
     if(!ok)center(940,y+6,'—',17,slate,false,60);else bar(850,y,r.posterior,teal);
     rect(14,y-dy/2,1071,dy,'transparent');
     out('</g>');
   });
   let y=top+rows.length*dy+13;
   if(!tree){for(let i=0;i<N;i+=2){for(let j=i;j<Math.min(i+2,N);j++)text(24+j%2*535,y+12,'E'+(j+1)+'   '+d.vars[j],15,slate,true,485);y+=22}}
   const items=[['LOGICAL STATUS',modal(q),ink,'#eaf1ed'],['RANKED BELIEF',reading[q.belief],violet,'#f3edf9'],['PROBABILITY',display(q.prior)+'  →  '+display(q.posterior),teal,jade]];
   items.forEach(([t,v,c,f],i)=>{const x=17+i*358;rect(x,y,350,78,f,9);text(x+17,y+26,t,15,c,true,306);text(x+17,y+59,v,25,c,true,314)});
   y+=109;
   text(22,y,'+  occurs      ×  absent      ‖  blocked      ◆  best rank      —  excluded      n/a  zero mass      P  priority',16,slate,false,1050);
   y+=18;
   if(full){
     const head=t=>{y+=28;text(25,y,t,18,teal,true,1020);y+=25};
     head('EVIDENCE AND QUESTIONS');
     text(25,y,'Evidence is evaluated in '+d.target+'. Double bars stop worlds. Filled diamonds mark every tied best world.',17,slate,false,1040);y+=24;
     for(const op of d.ops){
       const c=({require:rust,observe:rust,report:violet,sense:teal,query:blue})[op.k];
       for(const l of op.line.match(/.{1,94}/g)||[]){text(27,y,l,17,c,true,1045,'start',true);y+=24}
     }
     head('EVENT KEY AND PRIOR');
     const cut=d.footer.split('\n').filter(l=>/^(?:vary|mass|uniform|independent) /.test(l)||l==='uniform');
     const stride=d.packet.prior[0]==='table'&&cut.length>17?4:1;
     text(24,y,cut[0],17,ink,true,1040,'start',true);y+=27;
     cut.slice(1).forEach((l,i)=>text(24+(i%stride)*262,y+Math.floor(i/stride)*22,l,16,slate,false,1046/stride-12,'start',true));
     y+=Math.ceil((cut.length-1)/stride)*22;
     if(pages>1){text(24,y,'This page displays '+rows.length+' rows. Reopen the file in Ensemble to examine all '+total+' assignments.',17,slate,true,1040);y+=27}
     head('SOURCE FRAMES   /   BEFORE REVISION');
     const sub=Atlas.view(d.base,mode,true).replace(/<metadata id="worlds7">[^<]+<\/metadata>/,'');
     const h=+sub.match(/height="(\d+)"/)[1];
     out('<g transform="translate(50 '+y+')">'+sub.substring(sub.indexOf('</title>')+8,sub.indexOf('</svg>')).replace('width="100%" height="100%"','width="1000" height="'+h+'"')+'</g>');y+=h+19;
   }
   const meta=full?'<metadata id="ensemble8">'+encodeURIComponent(JSON.stringify({mode,page,index,packet:d.packet}))+'</metadata>':'';
   return '<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+y+'" viewBox="0 0 '+W+' '+y+'" role="img"><title>'+escape(d.name+' · '+formula)+'</title>'+meta+'<rect width="100%" height="100%" fill="'+paper+'"/>'+port.join('')+'</svg>'
 }
 function sheet(packet,mode='fused',page=0,index=0){return view(Ensemble.decode(packet),mode,page,index,true)}
 function read(svg){
   if(typeof svg!=='string'||svg.length>6000000)throw Error('Choose a Pari ensemble sheet under 6 MB.');
   const data=svg.match(/<metadata id="ensemble8">([^<]+)<\/metadata>/);
   if(!data)throw Error('This is not an Ensemble diagram. Open a Worlds file in the Worlds tab.');
   const {packet,mode,page,index}=JSON.parse(decodeURIComponent(data[1]));
   if(sheet(packet,mode,page,index)!==svg.trim())throw Error('The picture and its operator tree disagree. Open the original sheet or the text file.');
   return Ensemble.decode(packet)
 }
 return Object.freeze({view,sheet,read,display,numeric,modal,reading:Object.freeze(reading),pageSize})
})();

// Finite, exact integration for independent uniform and Bernoulli sources.
// The event algebra sees points and intervals. The probability measure gives
// zero weight to singleton cells unless an intervention pins the input there.
const Hybrid=(()=>{
 'use strict';
 const need=(ok,msg)=>{if(!ok)throw Error(msg)};
 const id=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(s);
 function gcd(a,b){if(a<0n)a=-a;while(b){const r=a%b;a=b;b=r}return a}
 function rat(n,d=1n){
   need(d!==0n,'Zero denominator.');
   if(d<0n){n=-n;d=-d}
   const g=gcd(n,d);return {n:n/g,d:d/g}
 }
 const ZERO=rat(0n),ONE=rat(1n);
 const compare=(a,b)=>{const x=a.n*b.d-b.n*a.d;return x<0n?-1:x>0n?1:0};
 const add=(a,b)=>rat(a.n*b.d+b.n*a.d,a.d*b.d);
 const sub=(a,b)=>rat(a.n*b.d-b.n*a.d,a.d*b.d);
 const mul=(a,b)=>rat(a.n*b.n,a.d*b.d);
 const div=(a,b)=>rat(a.n*b.d,a.d*b.n);
 const str=q=>q.d===1n?String(q.n):q.n+'/'+q.d;
 function literal(s){
   need(typeof s==='string'&&/^[+-]?(?:\d{1,32}\/\d{1,32}|\d+(?:\.\d*)?|\.\d+)$/.test(s)&&s.length<=66,'Use an exact decimal or fraction.');
   if(s.includes('/')){const [n,d]=s.split('/');return rat(BigInt(n),BigInt(d))}
   const [a,b='']=s.replace(/^[+-]/,'').split('.');
   need(a.length+b.length<=31,'Allow at most 31 digits in a decimal.');
   return rat(BigInt(a+b)*(s.startsWith('-')?-1n:1n),10n**BigInt(b.length))
 }
 function prob(s){
   const q=literal(s);need(q.n>=0n&&q.n<=q.d,'A probability must lie between 0 and 1.');return q
 }
 const limits=Object.freeze({variables:32,observations:16,cells:4096,tokens:96});
 const predicates=Object.freeze({
   gt:c=>c>0,ge:c=>c>=0,lt:c=>c<0,le:c=>c<=0,eq:c=>c===0,ne:c=>c!==0
 });

 // Parse and validate the whole expression up front, even for dormant
 // branches or causal equations that a later intervention will replace.
 function compile(source,isBoolean){
   need(typeof source==='string'&&source.length<=1024,'Give a Boolean expression of up to 1,024 characters.');
   const parts=source.match(/[A-Za-z][A-Za-z0-9_]*|->|\S/g)||[];
   need(parts.length>0&&parts.length<=limits.tokens,'Use 1 to 96 tokens in a Boolean expression.');
   let at=0;
   const refs=new Set();
   const eat=t=>{if(parts[at]!==t)return false;at++;return true};
   function atom(){
     if(eat('!')){const term=atom();return v=>!term(v)}
     if(eat('(')){const term=implies();need(eat(')'),'Close the parenthesis.');return term}
     const k=parts[at++];
     need(id(k)&&isBoolean(k),'Expected a declared Boolean event. Check '+(k||'the end of the expression')+'.');
     refs.add(k);
     return v=>v[k]
   }
   function conjunction(){
     let result=atom();
     while(eat('&')){const a=result,b=atom();result=v=>a(v)&&b(v)}
     return result
   }
   function disjunction(){
     let result=conjunction();
     while(eat('|')){const a=result,b=conjunction();result=v=>a(v)||b(v)}
     return result
   }
   function implies(){
     const a=disjunction();
     if(!eat('->'))return a;
     const b=implies();return v=>!a(v)||b(v)
   }
   const fn=implies();
   need(at===parts.length,'Unexpected token '+parts[at]+'.');
   return {fn,refs:[...refs]}
 }
 function test(formula,values){
   need(values&&typeof values==='object'&&!Array.isArray(values),'Provide a Boolean assignment.');
   return compile(formula,k=>Object.hasOwn(values,k)&&typeof values[k]==='boolean').fn(values)
 }
 function parse(lines,parameters){
   need(Array.isArray(lines)&&lines.length>0&&lines.length<=limits.variables*2+limits.observations,'Use one to eighty hybrid instructions.');
   need(parameters&&typeof parameters==='object'&&!Array.isArray(parameters),'Use named probability parameters.');
   const defs=new Map(),interventions=new Map(),observations=new Map();
   for(const line of lines){
     need(typeof line==='string'&&line.length<=1024&&!/[\r\n]/.test(line),'Use one hybrid instruction per line of at most 1,024 characters.');
     const [kind,name,...args]=line.trim().split(/\s+/);
     need(id(name),'Choose a name of 1 to 28 letters, digits or underscores, starting with a letter.');
     if(kind==='do'){
       need(args.length===1&&!interventions.has(name),'Use one intervention setting for '+name+'.');
       interventions.set(name,args[0]);continue
     }
     if(kind==='observe'){
       need(args.length>0&&!observations.has(name),'Give a distinct observation name and a Boolean formula.');
       observations.set(name,args.join(' '));continue
     }
     need(!defs.has(name),'Duplicate variable '+name+'.');
     const v={kind,name,args,parents:[]};
     const [a,b,c]=args;
     switch(kind){
       case 'uniform':
         need(args.length===3&&id(c),'Use uniform NAME LOW HIGH UNIT for '+name+'.');
         v.lo=literal(a);v.hi=literal(b);v.unit=c;v.cuts=[v.lo,v.hi];
         need(compare(v.lo,v.hi)<0,'The lower limit for '+name+' must precede the upper limit.');break;
       case 'coin':{
         need(args.length===1,'Use coin NAME PROBABILITY or coin NAME $PARAMETER.');
         const reference=a.startsWith('$');
         if(reference){
           const key=a.slice(1);
           need(id(key)&&Object.hasOwn(parameters,key),'Unknown probability parameter '+a+'.');
           v.parameter=key
         }
         v.p=prob(reference?parameters[v.parameter]:a);break
       }
       case 'threshold':
         need(args.length===3&&Object.hasOwn(predicates,b),'Use threshold NAME VARIABLE OP VALUE. The operators are lt le gt ge eq ne.');
         v.parents=[a];v.op=b;v.cut=literal(c);break;
       case 'cause':
         need(args.length>0,'Give a Boolean formula for '+name+'.');break;
       default: throw Error('Unknown hybrid instruction '+kind+'.')
     }
     defs.set(name,v)
   }
   need(defs.size>0&&defs.size<=limits.variables,'Use 1 to 32 hybrid variables.');
   need(observations.size<=limits.observations,'Use up to 16 observations.');
   const isBoolean=k=>defs.has(k)&&defs.get(k).kind!=='uniform';
   for(const v of defs.values()){
     if(v.kind==='threshold'){
       const ref=defs.get(v.parents[0]);
       need(ref?.kind==='uniform','Threshold '+v.name+' needs a declared continuous source.');
       if(compare(v.cut,ref.lo)>0&&compare(v.cut,ref.hi)<0)ref.cuts.push(v.cut)
     }
     if(v.kind==='cause'){
       const exp=compile(v.args.join(' '),isBoolean);
       v.parents=exp.refs;v.fn=exp.fn
     }
   }
   const order=[],seen=new Set(),path=[];
   const visit=v=>{
     if(seen.has(v.name))return;
     need(!path.includes(v.name),'Causal cycle through '+[...path,v.name].join(' → ')+'.');
     path.push(v.name);v.parents.forEach(k=>visit(defs.get(k)));path.pop();
     seen.add(v.name);order.push(v)
   };
   defs.forEach(visit);
   for(const [name,input] of interventions){
     const v=defs.get(name);
     need(v,'Unknown intervention target '+name+'.');
     if(v.kind==='uniform'){
       v.pin=literal(input);
       need(compare(v.pin,v.lo)>=0&&compare(v.pin,v.hi)<=0,'The intervention on '+name+' must lie within its declared interval.')
     }else{
       need(input==='1'||input==='0','Set Boolean '+name+' to 1 or 0.');
       v.pin=input==='1'
     }
   }
   const checks=Array.from(observations,([name,s])=>({name,fn:compile(s,isBoolean).fn}));
   return {order,defs,checks}
 }

 // A threshold has a constant value on each open cell. Use the exact
 // conditional mean as the representative of that interval. Include each
 // endpoint as a separate logical possibility, even for strict inequalities.
 function cells(v){
   if(v.kind==='coin'){
     const choices=v.pin===undefined?[false,true]:[v.pin];
     return choices.map(b=>({val:b,w:v.pin!==undefined?ONE:b?v.p:sub(ONE,v.p)}))
   }
   const point=(q,w)=>({val:q,w,lo:q,hi:q,point:true,range:'{'+str(q)+'}'});
   if(v.pin!==undefined)return [point(v.pin,ONE)];
   const a=v.cuts.sort(compare).filter((q,i,l)=>!i||compare(l[i-1],q)!==0);
   const result=[],width=sub(v.hi,v.lo);
   for(let i=0;i<a.length;i++){
     const lo=a[i],hi=a[i+1];result.push(point(lo,ZERO));
     if(hi)result.push({lo,hi,point:false,range:'('+str(lo)+','+str(hi)+')',
       val:div(add(lo,hi),rat(2n)),w:div(sub(hi,lo),width)})
   }
   return result
 }
 function source(v){
   const entries=cells(v);
   let scale=1n;
   for(const {w} of entries)scale=scale/gcd(scale,w.d)*w.d;
   for(const cell of entries){cell.units=cell.w.n*(scale/cell.w.d);cell.kept=0n}
   need(entries.reduce((x,c)=>x+c.units,0n)===scale,'Source weights do not sum to one.');
   return {v,entries,scale}
 }
 function axis({v,entries}){
   return {name:v.name,lo:str(v.lo),hi:str(v.hi),unit:v.unit,pin:v.pin?str(v.pin):null,
     cells:entries.map(c=>({lo:str(c.lo),hi:str(c.hi),range:c.range,point:c.point,mean:str(c.val),weight:str(c.w)}))}
 }
 function run(lines,parameters={}){
   const {order,defs,checks}=parse(lines,parameters);
   const entries=[...defs.values()],events=entries.filter(v=>v.kind!=='uniform').map(v=>v.name);
   const axes=[],sources=[],mechanisms=[],graph=[];
   let total=1,scale=1n;
   for(const v of order){
     const fixed=v.pin!==undefined;
     graph.push({name:v.name,kind:v.kind,parents:[...v.parents],inputs:fixed?[]:[...v.parents],
       pin:!fixed?null:v.kind==='uniform'?str(v.pin):(v.pin?'1':'0'),parameter:v.parameter||null,
       probability:v.kind==='coin'?str(v.p):null,expression:v.args.join(' ')});
     if(v.kind==='uniform'||v.kind==='coin'){
       const s=source(v);sources.push(s);total*=s.entries.length;scale*=s.scale;
       need(total<=limits.cells,'More than 4,096 hybrid cells. Reduce inputs or threshold cuts.');
       if(v.kind==='uniform')axes.push(axis(s))
     }else mechanisms.push(v)
   }
   const all=[],rows=[],picked=[],inputs={},values={},ranges={};
   let sum=0n,kept=0n;
   function enumerate(i,units){
     if(i<sources.length){
       const {v,entries}=sources[i];
       for(const c of entries){
         picked[i]=c;
         if(v.kind==='uniform'){inputs[v.name]=c.val;ranges[v.name]=c.range}
         else values[v.name]=c.val;
         enumerate(i+1,units*c.units)
       }
       return
     }
     for(const v of mechanisms){
       if(v.pin!==undefined)values[v.name]=v.pin;
       else if(v.kind==='threshold')values[v.name]=predicates[v.op](compare(inputs[v.parents[0]],v.cut));
       else values[v.name]=v.fn(values)
     }
     const failed=checks.filter(c=>!c.fn(values)).map(c=>c.name);
     const row={values:{...values},ranges:{...ranges},raw:str(rat(units,scale)),passed:!failed.length,failed,mass:null,units:String(units)};
     all.push(row);sum+=units;
     if(row.passed){
       rows.push(row);kept+=units;
       for(const c of picked)c.kept+=units
     }
   }
   enumerate(0,1n);
   need(all.length===total&&sum===scale,'The exact joint distribution failed normalization.');
   if(kept)for(const r of rows)r.mass=str(rat(BigInt(r.units),kept));
   const mean=Object.fromEntries(sources.filter(s=>s.v.kind==='uniform').map(({v,entries})=>{
     if(!kept)return [v.name,null];
     let m=ZERO;
     for(const c of entries)if(c.kept)m=add(m,mul(c.val,rat(c.kept,kept)));
     need(compare(m,v.lo)>=0&&compare(m,v.hi)<=0,'The mean lies outside the declared interval.');
     return [v.name,str(m)]
   }));
   const warnings=[];
   if(!rows.length)warnings.push('No cell satisfies the observations. Probabilities and conditional means are undefined.');
   else if(!kept)warnings.push('Compatible cells have zero probability. Probabilities and conditional means are undefined.');
   return {events,axes,order:order.map(v=>v.name),graph,total,all,rows,evidenceMass:str(rat(kept,scale)),mean,warnings}
 }
 function query(d,formula,condition=null){
   const valid=k=>d.events.includes(k),test=compile(formula,valid).fn;
   const when=condition===null?()=>true:compile(condition,valid).fn;
   let count=0,yes=0,n=0n,den=0n;
   for(const r of d.rows)if(when(r.values)){
     count++;
     const w=BigInt(r.units);den+=w;
     if(test(r.values)){n+=w;yes++}
   }
   return {p:den?str(rat(n,den)):null,count,yes}
 }
 return Object.freeze({run,query,test,limits,predicate:(s,events)=>compile(s,k=>events.includes(k)).fn});
})();

// Pari 0.9. Observations are identified batches of Bernoulli trials.
// Live routes exchange the original batch, never the sender's posterior.
const Exchange=(()=>{
 'use strict';
 const limits=Object.freeze({agents:16,parameters:16,samples:128,deliveries:256,count:1000000,lines:1024});
 const fail=(ok,msg)=>{if(!ok)throw Error(msg)};
 const valid=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(s);
 const pair=(a,b)=>a+' '+b;
 const fields={agent:1,prior:4,sample:5,send:3,trust:2,withdraw:1};
 function declarations(src){
   fail(Array.isArray(src)&&src.length<=limits.lines,'Supply up to 1,024 lines of agent instructions.');
   const agents=[],parameters=[],priors=[],samples=[],sends=[],trust=[],lines=[];
   const owners=new Map(),priorSet=new Set(),policies=new Set(),removed=new Set();
   for(const raw of src){
     fail(typeof raw==='string'&&raw.length<=512&&!/[\r\n]/.test(raw),'Use one agent instruction per line.');
     const l=raw.trim().replace(/\s+/g,' '),[op,...args]=l.split(' '),[a,b,c,d,e]=args;
     const need=(ok,message)=>fail(ok,message+' Check “'+l.slice(0,120)+'”.');
     need(Object.hasOwn(fields,op)&&args.length===fields[op],'Invalid agent instruction.');
     const names=op==='prior'?2:op==='sample'?3:args.length;
     need(args.slice(0,names).every(valid),'Names must start with a letter and contain up to 28 letters, digits or underscores.');
     const count=(x,min)=>{
       need(/^(0|[1-9]\d{0,6})$/.test(x)&&+x>=min&&+x<=limits.count,'Use an integer count between '+min+' and 1,000,000.');
       return +x
     };
     if(op==='agent'){
       need(!agents.includes(a)&&agents.length<limits.agents,'Declare 1 to 16 distinct agents.');agents.push(a)
     }else if(op==='prior'){
       need(!priorSet.has(pair(a,b)),'Give one prior per agent and parameter.');priorSet.add(pair(a,b));
       if(!parameters.includes(b)){need(parameters.length<limits.parameters,'Use up to 16 parameters.');parameters.push(b)}
       priors.push({agent:a,parameter:b,alpha:count(c,1),beta:count(d,1)})
     }else if(op==='sample'){
       need(!owners.has(a)&&samples.length<limits.samples,'Use up to 128 unique sample IDs. To relay the same batch use send.');
       const row={id:a,agent:b,parameter:c,successes:count(d,0),failures:count(e,0),withdrawn:false};
       need(row.successes+row.failures>0,'A sample needs at least one trial.');
       owners.set(a,row);samples.push(row)
     }else if(op==='send'){
       need(a!==b&&sends.length<limits.deliveries,'Use up to 256 send lines between distinct agents.');
       sends.push({from:a,to:b,id:c})
     }else if(op==='trust'){
       need(a!==b&&!policies.has(pair(a,b)),'Declare trust only once between distinct agents, receiver first.');
       policies.add(pair(a,b));trust.push({receiver:a,sender:b})
     }else{
       need(!removed.has(a),'Withdraw each sample only once.');removed.add(a)
     }
     lines.push(l)
   }
   fail(agents.length>0,'Declare at least one agent.');
   const known=x=>fail(agents.includes(x),'Undeclared agent '+x+'.');
   const batch=x=>fail(owners.has(x),'Undeclared sample '+x+'.');
   for(const p of priors)known(p.agent);
   for(const agent of agents)for(const parameter of parameters)fail(priorSet.has(pair(agent,parameter)),'Missing prior for '+agent+' and '+parameter+'.');
   for(const s of samples){known(s.agent);fail(parameters.includes(s.parameter),'Unknown sample parameter '+s.parameter+'. Declare its priors.')}
   for(const t of trust){known(t.receiver);known(t.sender)}
   for(const t of sends){known(t.from);known(t.to);batch(t.id)}
   for(const x of removed){batch(x);owners.get(x).withdrawn=true}
   return {agents,parameters,priors,samples,sends,trust,lines}
 }
 function fraction(a,b){
   // Safe integer sums are bounded by 129 million per count.
   let n=a,d=b;while(d){[n,d]=[d,n%d]}
   return String(a/n)+'/'+String(b/n)
 }
 function run(lines){
   const {agents,parameters,priors,samples,sends,trust,lines:source}=declarations(lines);
   const accept=new Set(trust.map(v=>pair(v.receiver,v.sender)));
   const deliveries=sends.map(s=>({...s,status:'blocked',path:[]}));
   const ledger=priors.map(p=>({...p,successes:0,failures:0,ids:[]}));
   const byPair=new Map(ledger.map(r=>[pair(r.agent,r.parameter),r]));
   // A forward breadth-first traversal chooses one shortest route to each
   // recipient. The order of send lines breaks equal-length path ties.
   for(const s of samples){
     const routes=deliveries.filter(x=>x.id===s.id);
     if(s.withdrawn){for(const edge of routes)edge.status='withdrawn';continue}
     const path=new Map([[s.agent,[s.agent]]]),queue=[s.agent];
     for(const from of queue){
       const r=byPair.get(pair(from,s.parameter));
       r.successes+=s.successes;r.failures+=s.failures;r.ids.push(s.id);
       for(const edge of routes){
         if(edge.from!==from)continue;
         edge.path=[...path.get(from),edge.to];
         if(!accept.has(pair(edge.to,from))){edge.status='held';continue}
         if(path.has(edge.to)){edge.status='duplicate';continue}
         edge.status='accepted';path.set(edge.to,edge.path);queue.push(edge.to)
       }
     }
   }
   for(const row of ledger){
     const x=row.alpha+row.successes,y=row.beta+row.failures;
     row.mean=fraction(x,x+y)
   }
   const rates=Object.fromEntries(agents.map(a=>[a,Object.fromEntries(parameters.map(p=>[p,byPair.get(pair(a,p)).mean]))]));
   const warnings=[];
   for(const [k,reason] of [
     ['held','The recipient has no trust declaration for the immediate sender.'],
     ['blocked','The sender does not hold this sample.'],
     ['duplicate','The same batch already reached the recipient. It contributes once.'],
     ['withdrawn','The origin withdrew the batch. No recipient counts it.']
   ]){
     const n=deliveries.filter(x=>x.status===k).length;
     if(n)warnings.push(n+' route'+(n===1?'':'s')+' '+k+'. '+reason)
   }
   const doc={agents,parameters,priors,samples,trust,lines:source,rates,ledger,deliveries,warnings};
   doc.audit=verify(doc);
   fail(doc.audit.ok,'Exchange self-check failed. '+doc.audit.errors.join(' '));
   return doc
 }
 // Independent route check. Work backwards from each potential recipient.
 // No reported acceptance, route, count or posterior is taken as evidence.
 function verify(doc,source=doc?.lines){
   const errors=[];
   const assert=(ok,msg)=>{if(!ok)errors.push(msg)};
   const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
   try{
     const input=declarations(source),{agents,parameters,priors,samples,sends,trust}=input;
     for(const k of ['agents','parameters','priors','samples','trust','lines'])assert(same(doc[k],input[k]),'Source mismatch in '+k+'.');
     assert(doc.deliveries.length===sends.length,'Unexpected delivery count.');
     const owns=new Map();
     for(const sample of samples){
       const routes=sends.filter(s=>s.id===sample.id);
       const trusted=routes.filter(s=>trust.some(t=>t.receiver===s.to&&t.sender===s.from));
       const paths=new Map(),admitted=new Set();
       if(!sample.withdrawn)for(const recipient of agents){
         const dist=new Map([[recipient,0]]),queue=[recipient];
         for(const to of queue)for(const t of trusted)if(t.to===to&&!dist.has(t.from)){
           dist.set(t.from,dist.get(to)+1);queue.push(t.from)
         }
         if(!dist.has(sample.agent))continue;
         let here=sample.agent;const path=[here];
         while(here!==recipient){
           const step=trusted.find(x=>x.from===here&&dist.get(x.to)===dist.get(here)-1);
           here=step.to;path.push(here);
           if(here===recipient)admitted.add(step)
         }
         paths.set(recipient,path)
       }
       owns.set(sample.id,paths);
       for(const t of routes){
         const i=sends.indexOf(t),actual=doc.deliveries[i];
         const status=sample.withdrawn?'withdrawn':!paths.has(t.from)?'blocked':!trusted.includes(t)?'held':admitted.has(t)?'accepted':'duplicate';
         const path=paths.has(t.from)?[...paths.get(t.from),t.to]:[];
         assert(actual?.id===t.id&&actual.from===t.from&&actual.to===t.to&&actual.status===status&&same(actual.path,path),'Route '+(i+1)+' for '+sample.id+' disagrees with reverse reachability.')
       }
     }
     assert(doc.ledger.length===priors.length,'Unexpected learner count.');
     assert(Object.keys(doc.rates).length===agents.length,'Unexpected rate table size.');
     for(const a of agents)assert(Object.hasOwn(doc.rates,a)&&Object.keys(doc.rates[a]).length===parameters.length,'Rate table mismatch for '+a+'.');
     for(const [i,p] of priors.entries()){
       const group=samples.filter(s=>s.parameter===p.parameter&&owns.get(s.id).has(p.agent));
       const good=group.reduce((sum,s)=>sum+BigInt(s.successes),0n);
       const bad=group.reduce((sum,s)=>sum+BigInt(s.failures),0n);
       const name=p.agent+' / '+p.parameter,r=doc.ledger[i];
       assert(r.agent===p.agent&&r.parameter===p.parameter&&r.alpha===p.alpha&&r.beta===p.beta,'Prior mismatch for '+name+'.');
       assert(same(r.ids,group.map(s=>s.id))&&r.successes===Number(good)&&r.failures===Number(bad),'Evidence mismatch for '+name+'.');
       const m=typeof r.mean==='string'&&r.mean.match(/^([1-9]\d{0,8})\/([1-9]\d{0,8})$/);
       const numerator=BigInt(p.alpha)+good,denominator=numerator+BigInt(p.beta)+bad;
       let correct=false;
       if(m){
         const x=BigInt(m[1]),y=BigInt(m[2]);let a=x,b=y;
         while(b){const t=a%b;a=b;b=t}
         correct=a===1n&&x*denominator===y*numerator
       }
       assert(correct&&Object.hasOwn(doc.rates[p.agent],p.parameter)&&doc.rates[p.agent][p.parameter]===r.mean,'Posterior mismatch for '+name+'.')
     }
   }catch(e){errors.push('Cannot verify exchange. '+e.message)}
   return {ok:errors.length===0,errors}
 }
 return Object.freeze({run,verify,limits});
})();

// A second path through the semantics. No calls to the hybrid evaluator,
// ensemble evaluator or their arithmetic / expression helpers in this closure.
const Recheck=(()=>{
 'use strict';
 const need=(ok,m)=>{if(!ok)throw Error(m)};
 const one=[1n,1n],zero=[0n,1n];
 function rat(a,b){
   need(b>0n,'Invalid denominator.');
   let x=a<0n?-a:a,y=b;while(y)[x,y]=[y,x%y];
   return [a/x,b/x]
 }
 function read(x){
   const s=String(x);need(s.length<=6000&&/^[+-]?(?:\d+(?:\/\d+|\.\d*)?|\.\d+)$/.test(s),'Expected a finite decimal or fraction.');
   if(s.includes('/')){const [a,b]=s.split('/');return rat(BigInt(a),BigInt(b))}
   const decimals=s.includes('.')?s.length-s.indexOf('.')-1:0;
   return rat(BigInt(s.replace('.','')),10n**BigInt(decimals))
 }
 const add=([a,b],[c,d])=>rat(a*d+c*b,b*d),sub=([a,b],[c,d])=>rat(a*d-c*b,b*d),mul=([a,b],[c,d])=>rat(a*c,b*d);
 const div=([a,b],[c,d])=>rat(a*d,b*c);
 const fmt=q=>!q?null:q[1]===1n?String(q[0]):q.join('/');
 const cmp=(op,x,y)=>{
   const z=x[0]*y[1]-y[0]*x[1];
   return ({lt:z<0n,le:z<=0n,eq:z===0n,ne:z!==0n,ge:z>=0n,gt:z>0n})[op]
 };
 const sum=xs=>xs.reduce(add,zero);
 // Iterative operator stack, with right associativity for negation and implication.
 function compile(s,events){
   const toks=s.match(/[A-Za-z][A-Za-z0-9_]*|->|\S/g)||[],ops=[],post=[],priority={'!':4,'&':3,'|':2,'->':1};
   need(toks.length>0&&toks.length<=96,'Use 1–96 formula tokens.');
   let wantsOperand=true;
   for(const t of toks){
     if(t==='('){need(wantsOperand,'Missing connective before (.');ops.push(t)}
     else if(t===')'){
       need(!wantsOperand,'Missing term before ).');
       while(ops.length&&ops.at(-1)!=='(')post.push(ops.pop());
       need(ops.pop()==='(','Unmatched closing parenthesis.');wantsOperand=false
     }else if(Object.hasOwn(priority,t)){
       need(wantsOperand===(t==='!'),'Unexpected '+t+' in '+s+'.');
       while(ops.length&&ops.at(-1)!=='('&&(priority[ops.at(-1)]>priority[t]||priority[ops.at(-1)]===priority[t]&&['|','&'].includes(t)))post.push(ops.pop());
       ops.push(t);wantsOperand=true
     }else{need(wantsOperand&&events.includes(t),'Expected declared event. Check '+t+'.');post.push(t);wantsOperand=false}
   }
   need(!wantsOperand&&!ops.includes('('),'Incomplete formula '+s+'.');
   post.push(...ops.reverse());
   return v=>{
     const z=[];
     for(const t of post){
       if(t==='!')z.push(!z.pop());
       else if(t==='|'||t==='&'||t==='->'){const b=z.pop(),a=z.pop();z.push(t==='|'?a||b:t==='&'?a&&b:!a||b)}
       else{need(Object.hasOwn(v,t)&&typeof v[t]==='boolean','Missing Boolean '+t);z.push(v[t])}
     }
     return z[0]
   }
 }
 function query(rows,events,formula,condition=null){
   const q=compile(formula,events),c=condition?compile(condition,events):()=>true;
   let total=zero,num=zero,count=0,yes=0;const examples=[];
   for(const r of rows)if(c(r.values)){
     count++;const m=r.mass===null?zero:read(r.mass);total=add(total,m);
     if(q(r.values)){yes++;num=add(num,m);if(examples.length<3)examples.push(r.id)}
   }
   return {p:total[0]?fmt(div(num,total)):null,count,yes,numerator:fmt(num),denominator:fmt(total),examples}
 }
 // Compare data by value so detached copies work after serialization. Object
 // key order is immaterial. Array positions, multiplicities and types matter.
 function same(a,b){
   if(a===b)return true;
   if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
   if(Array.isArray(a)&&a.length!==b.length)return false;
   const keys=Object.keys(b);
   return Object.keys(a).length===keys.length&&keys.every(k=>Object.hasOwn(a,k)&&same(a[k],b[k]))
 }
 function lab(lines,h,params={}){
   const t=lines.map(s=>s.trim().split(/\s+/)),ind=k=>t.filter(r=>r[0]===k),pins=new Map(ind('do').map(a=>[a[1],a[2]]));
   const continuous=ind('uniform'),coins=ind('coin'),thresholds=ind('threshold');
   const definitions=t.filter(a=>!['do','observe'].includes(a[0]));
   const events=definitions.filter(a=>a[0]!=='uniform').map(a=>a[1]);
   need(same(h.events,events),'Boolean event list differs.');
   const probs=new Map(),nodes=new Map();
   for(const [kind,name,...args] of definitions){
     const expression=args.join(' '),x=args[0],fixed=pins.has(name);
     const parents=kind==='threshold'?[x]:kind==='cause'?[...new Set(expression.match(/[a-zA-Z][a-zA-Z0-9_]*/g))]:[];
     const parameter=kind==='coin'&&x.startsWith('$')?x.slice(1):null;
     if(parameter)need(Object.hasOwn(params,parameter),'Unknown parameter '+parameter+'.');
     const p=kind==='coin'?read(parameter?params[parameter]:x):null;
     if(p){need(cmp('ge',p,zero)&&cmp('le',p,one),'Invalid coin probability.');probs.set(name,p)}
     const pin=!fixed?null:kind==='uniform'?fmt(read(pins.get(name))):pins.get(name);
     nodes.set(name,{name,kind,parents,inputs:fixed?[]:parents,pin,parameter,probability:fmt(p),expression})
   }
   need(nodes.size===definitions.length&&pins.size===ind('do').length,'Repeated definition or intervention.');
   for(const [k,x] of pins)need(nodes.has(k)&&(nodes.get(k).kind==='uniform'||['0','1'].includes(x)),'Invalid intervention on '+k+'.');
   // At each step start at the earliest pending declaration and follow
   // its first unfulfilled dependency. Even cut arcs belong to the old graph.
   const pending=new Map(nodes),order=[];
   while(pending.size){
     let node=pending.values().next().value;
     for(let depth=0;;depth++){
       need(depth<pending.size,'Causal cycle.');
       const missing=node.parents.find(p=>pending.has(p));
       if(!missing)break;
       node=pending.get(missing)
     }
     order.push(node.name);pending.delete(node.name)
   }
   need(same(h.order,order)&&same(h.graph,order.map(k=>nodes.get(k))),'Causal graph, order or intervention differs.');
   const axes=order.filter(k=>nodes.get(k).kind==='uniform');
   need(Array.isArray(h.axes)&&h.axes.length===axes.length,'Continuous axis count differs.');
   const ranges=new Map(),choices=new Map();let expected=1,scale=1n;
   for(const [,key,L,U,unit] of continuous){
     const lo=read(L),hi=read(U),pin=pins.has(key)?read(pins.get(key)):null;
     need(cmp('lt',lo,hi)&&(!pin||cmp('ge',pin,lo)&&cmp('le',pin,hi)),'Invalid domain for '+key+'.');
     const cuts=[lo,hi,...thresholds.filter(a=>a[2]===key).map(a=>read(a[4]))].filter(x=>cmp('ge',x,lo)&&cmp('le',x,hi));
     const points=pin?[pin]:[...new Map(cuts.map(v=>[fmt(v),v])).values()].sort((x,y)=>cmp('lt',x,y)?-1:1);
     const table=new Map(),cells=[];let denominator=1n;
     // Number the cells by alternating even point and odd interval indices.
     for(let i=0;i<2*points.length-1;i++){
       const a=points[Math.floor(i/2)],b=points[Math.ceil(i/2)],point=i%2===0;
       const range=point?'{'+fmt(a)+'}':'('+fmt(a)+','+fmt(b)+')';
       const mean=div(add(a,b),read('2')),weight=pin?one:div(sub(b,a),sub(hi,lo));
       table.set(range,{mean,weight});
       cells.push({lo:fmt(a),hi:fmt(b),range,point,mean:fmt(mean),weight:fmt(weight)});
       // Reducing denominator / d leaves d/gcd in the bottom position.
       denominator*=rat(denominator,weight[1])[1]
     }
     const axis={name:key,unit,lo:fmt(lo),hi:fmt(hi),pin:fmt(pin),cells};
     need(same(h.axes[axes.indexOf(key)],axis),'Continuous partition differs for '+key+'.');
     expected*=table.size;scale*=denominator;
     ranges.set(key,table);choices.set(key,[...table.keys()])
   }
   for(const [,k] of coins){
     if(!pins.has(k)){expected*=2;scale*=probs.get(k)[1]}
     choices.set(k,pins.has(k)?[pins.get(k)==='1']:[false,true])
   }
   need(expected===h.total&&h.all.length===expected,'Missing Cartesian cells.');
   const machines=ind('cause').map(([,name,...a])=>[name,compile(a.join(' '),events)]);
   const obs=ind('observe').map(([,name,...a])=>[name,compile(a.join(' '),events)]);
   const means=new Map(continuous.map(a=>[a[1],zero]));
   const digits=order.filter(k=>choices.has(k)).reverse();
   let normal=zero,kept=zero,survivors=0;
   for(const [j,r] of h.all.entries()){
     need(Object.keys(r.values).length===events.length&&events.every(k=>Object.hasOwn(r.values,k)&&typeof r.values[k]==='boolean'),'Invalid event assignment.');
     need(Object.keys(r.ranges).length===axes.length&&axes.every(k=>Object.hasOwn(r.ranges,k)),'Invalid region keys.');
     // Mixed-radix decoding of each row index proves completeness and
     // uniqueness independently of the enumerator's recursive traversal.
     let index=j,w=one;const mid=new Map();
     for(const k of digits){
       const options=choices.get(k),value=options[index%options.length];
       index=Math.floor(index/options.length);
       if(ranges.has(k)){
         need(value===r.ranges[k],'Unexpected cell for '+k+'.');
         const z=ranges.get(k).get(value);mid.set(k,z.mean);w=mul(w,z.weight)
       }else{
         need(value===r.values[k],'Unexpected source value for '+k+'.');
         const p=probs.get(k);if(!pins.has(k))w=mul(w,value?p:sub(one,p))
       }
     }
     for(const [name,x] of pins)if(!ranges.has(name))need(r.values[name]===(x==='1'),'Intervention was not enforced.');
     for(const [,name,k,op,x] of thresholds)if(!pins.has(name))need(r.values[name]===cmp(op,mid.get(k),read(x)),'Threshold mismatch in '+name+'.');
     for(const [name,pred] of machines)if(!pins.has(name))need(pred(r.values)===r.values[name],'Equation mismatch in '+name+'.');
     const failed=obs.filter(([,f])=>!f(r.values)).map(([name])=>name);
     need(r.passed===!failed.length&&same(r.failed,failed),'Observation filter mismatch.');
     need(fmt(w)===r.raw,'Prior measure mismatch.');normal=add(normal,w);
     need(w[0]*scale%w[1]===0n&&r.units===String(w[0]*scale/w[1]),'Integer weight mismatch.');
     if(r.passed){
       need(same(h.rows[survivors++],r),'Retained-set mismatch.');
       kept=add(kept,w);for(const [k,x] of mid)means.set(k,add(means.get(k),mul(w,x)))
     }
   }
   need(survivors===h.rows.length&&fmt(normal)==='1'&&fmt(kept)===h.evidenceMass,'Evidence normalization mismatch.');
   for(const r of h.all)need(r.mass===(r.passed&&kept[0]?fmt(div(read(r.raw),kept)):null),'Conditional mass mismatch.');
   need(Object.keys(h.mean).length===axes.length,'Unexpected mean count.');
   for(const [key,x] of means)need(Object.hasOwn(h.mean,key)&&h.mean[key]===(kept[0]?fmt(div(x,kept)):null),'Mean differs for '+key+'.');
   return expected
 }
 function ensemble(d){
   const n=d.base.nodes.find(x=>x.id===d.target),events=d.vars,base=d.base;
   need(n&&n.active&&n.kind==='belief'&&d.target===d.packet.target&&same(events,d.packet.axes.map(i=>base.objects[i-1])),'Unexpected ensemble frame or axes.');
   const tests=d.ops.filter(o=>o.k!=='query').map(o=>({...o,pred:compile(o.formula,events),reason:'Constraint '+o.id,origin:'report'}));
   const prior=d.packet.prior,sign=i=>(i<0?'!':'')+base.objects[Math.abs(i)-1];
   const before=new Set();
   for(const [op,a,b,c] of n.marks){
     if(op==='arrow'&&events.includes(base.objects[Math.abs(b)-1]))tests.push({
       k:'require',reason:n.id+' rule '+a,pred:compile(sign(b)+' -> '+sign(c),events)
     });
     if(op==='dot'&&events.includes(base.objects[Math.abs(b)-1])&&!before.has(b)){
       before.add(b);
       tests.push({k:'report',id:a,origin:n.id,formula:sign(b),rank:0,pred:compile(sign(b),events)})
     }
     if(op==='in'&&events.includes(sign(a))){
       const parent=base.nodes.find(p=>p.id===n.parent);
       const signs=new Set(parent.model.facts.filter(f=>f.a===sign(a)&&f.r===parent.occurs&&f.b===parent.frame.site).map(f=>f.neg?-a:a));
       for(const i of [a,-a])if(signs.has(i))tests.push({
         k:'require',reason:'Import '+sign(i)+' from '+n.parent,pred:compile(sign(i),events)
       })
     }
   }
   const ls=[];let pre=zero,post=zero,count=0;
   need(d.all.length===2**events.length,'Missing assignments.');
   for(let j=0;j<d.all.length;j++){
     const r=d.all[j],bits=j.toString(2).padStart(events.length,'0');
     need(r.bits===bits,'Unexpected assignment order.');
     const v=Object.fromEntries(events.map((e,i)=>[e,bits[i]==='1']));
     let priorMass=one,like=one,rank=0n;
     if(prior[0]==='product')for(const [i,e] of events.entries()){const p=read(prior[i+1]);priorMass=mul(priorMass,v[e]?p:sub(one,p))}
     else if(prior[0]==='table')priorMass=read(prior[j+1]);
     const rejected=[],blocked=[],missed=[],likelihood=[];
     for(const t of tests){
       const ok=t.pred(v);
       if(t.k==='require'&&!ok)rejected.push(t.reason);
       if(t.k==='observe'&&!ok)blocked.push('Observation '+t.id);
       if(t.k==='report'&&!ok){rank+=256n**BigInt(t.rank);missed.push(t.origin+' / '+t.id)}
       if(t.k==='sense'){const p=t.likelihood[ok?0:1];like=mul(like,read(p));likelihood.push(p)}
     }
     // Each priority has fewer than 256 reports, so integer comparison is
     // lexicographic even with ties. Check the printed digits separately.
     const digits=Array.from({length:10},(_,i)=>Number((rank>>BigInt(8*(9-i)))&255n));
     need(same(digits,r.score)&&same(missed,r.missed),'Report score mismatch at '+bits+'.');
     need(same(likelihood,r.likelihood),'Likelihood mismatch at '+bits+'.');
     need(same(rejected,r.rejected)&&same(blocked,r.blocked),'Filter disagreement at '+bits+'.');
     if(rejected.length){
       need(r.prior===null&&r.posterior===null&&r.best===false,'Rejected assignment has a weight or rank at '+bits+'.');
       continue
     }
     const allowed=!blocked.length,raw=mul(priorMass,like);
     pre=add(pre,priorMass);ls.push({r,v,priorMass,raw,rank,allowed});
     if(allowed){post=add(post,raw);need(same(d.rows[count++],r),'Retained assignment disagreement at '+bits+'.')}
   }
   const retained=ls.filter(x=>x.allowed);
   const best=retained.reduce((z,x)=>z===null||x.rank<z?x.rank:z,null);
   for(const {r,raw,priorMass,rank,allowed} of ls){
     need(r.prior===(pre[0]?fmt(div(priorMass,pre)):null),'Prior disagrees.');
     need(r.posterior===(allowed&&post[0]?fmt(div(raw,post)):null),'Posterior disagrees.');
     need(r.best===(allowed&&best===rank),'Rank mismatch at '+r.bits+'.')
   }
   need(count===d.rows.length&&ls.length===d.priorCount,'Population size disagreement.');
   const winners=retained.filter(x=>x.rank===best);
   need(same(d.best,winners.map(x=>x.r.bits)),'Winning assignment list differs.');
   function consensus(rows,pred){
     const truths=new Set(rows.map(x=>pred(x.v)));
     return truths.size===0?'empty':truths.size>1?'unknown':truths.has(true)?'yes':'no'
   }
   const beliefs=Object.fromEntries(events.map(e=>[e,consensus(winners,v=>v[e])]));
   need(same(d.beliefs,beliefs),'Event consensus differs.');
   const assessments=tests.filter(t=>t.k==='report').map(({id,origin,rank,formula,pred})=>({
     id,origin,rank,formula,status:consensus(winners,pred)
   }));
   need(same(d.assessments,assessments),'Report consensus differs.');
   const questions=d.ops.filter(o=>o.k==='query');
   need(d.queries.length===questions.length,'Question count differs.');
   for(const [i,q] of questions.entries()){
     const when=q.condition?compile(q.condition,events):()=>true,pred=compile(q.formula,events);
     const cases=ls.filter(x=>when(x.v)),after=cases.filter(x=>x.allowed);
     const matches=after.filter(x=>pred(x.v)).length;
     function probability(rows,field){
       const denominator=sum(rows.map(x=>x[field]));
       return denominator[0]?fmt(div(sum(rows.filter(x=>pred(x.v)).map(x=>x[field])),denominator)):null
     }
     const answer={...q,prior:probability(cases,'priorMass'),posterior:probability(after,'raw'),
       priorCases:cases.length,cases:after.length,matches,
       possible:after.length?matches>0:null,necessary:after.length?matches===after.length:null,
       belief:consensus(winners.filter(x=>when(x.v)),pred)};
     need(same(d.queries[i],answer),'Question outcome differs for '+q.id+'.')
   }
   return count
 }
 return Object.freeze({compile,query,lab,ensemble,cmp,read,fmt});
})();

// Verification contracts are separate from the models being tested.
// A failing requirement never removes the assignment that exposed it.
const Verify=(()=>{
 'use strict';
 const V=Recheck,E=Ensemble;
 const name=s=>typeof s==='string'&&/^[a-zA-Z][a-zA-Z0-9_]{0,27}$/.test(s);
 const need=(b,m)=>{if(!b)throw Error(m)};
 const sample=`lab Harbour
agent Noor
agent Ivo
prior Noor Rate 1 1
prior Ivo Rate 2 2
sample Dock Noor Rate 8 2
send Noor Ivo Dock

uniform Tide 0 10 m
threshold High Tide ge 6
coin Ready $Rate
cause Open High | Ready
cause Leave Open & Ready

ask Departure Leave
ask Gate Open
ask GivenOpen Leave given Open
decide Sail Departure ge 2/3

validate HarbourRules
invariant Safety Leave -> Open
possible Waiting Open & !Leave
equivalent Link Leave == (Open & Ready)
justify Trace Departure`;
 const edge=`lab Boundary
agent Noor
uniform Height 0 10 m
threshold Inclusive Height ge 6
threshold Strict Height gt 6
ask First Inclusive
ask Second Strict

validate EdgeRules
expect Area First eq 2/5
expect OtherArea Second eq 2/5
equivalent BoundaryCheck Inclusive == Strict
possible AtSix Inclusive & !Strict
justify Proof First`;
 const gate=E.sample+`

validate Direction
invariant Safety Leave -> Open
possible Waiting Open & !Leave
equivalent Contrapositive Leave -> Open == !Open -> !Leave
justify Evidence Departure`;
 const network=`lab Messages
agent Noor
agent Bea
agent Ivo
prior Noor Rate 1 1
prior Bea Rate 2 2
prior Ivo Rate 1 3
sample Dock Noor Rate 8 2
sample Ferry Bea Rate 2 3
send Noor Bea Dock
send Bea Ivo Dock
send Noor Ivo Dock
send Bea Ivo Ferry
trust Bea Noor
trust Ivo Noor
trust Ivo Bea
coin Ready $Rate
ask Departure Ready
decide Sail Departure ge 2/3

validate Network
for Noor expect First Departure eq 3/4
for Bea expect Second Departure eq 12/19
for Ivo expect Third Departure eq 11/19
justify Origin Departure`;
 const local=`lab TwoPlans
agent Ada
agent Bo
prior Ada Rate 1 1
prior Bo Rate 1 1
sample Log Ada Rate 8 2
send Ada Bo Log
trust Bo Ada
coin Working $Rate
coin Staff 1/2
for Ada cause Access Working & Staff
for Bo cause Access Working | Staff
ask Entry Access
for Ada decide Visit Entry ge 1/2
for Bo decide Visit Entry ge 4/5

validate Plans
for Ada expect Joint Entry eq 3/8
for Bo expect Either Entry eq 7/8
possible NoStaff Working & !Staff
justify Trace Entry`;
 const safeTie=`lab Limits
agent Noor
agent Ivo
prior Noor Rate 1 1
prior Ivo Rate 1 1
sample Harbour Noor Rate 2 1
sample Station Ivo Rate 1 2
coin OnTime $Rate
uniform Arrival 0 12 min
threshold Early Arrival lt 6
cause Catch Early & OnTime
ask Trip Catch
ask GivenEarly Catch given Early
validate Schedule
invariant NeedEarly Catch -> Early
possible Waiting Early & !Catch
justify Exact Trip`;
 const from=d=>parse(d.text+'\n\nvalidate Imported\n'+d.queries.map((q,i)=>'justify Q'+(i+1)+' '+q.id).join('\n'));
 const clean=s=>s.split(/\r\n?|\n/).map(l=>l.split('#')[0].trim().replace(/\s+/g,' ')).filter(Boolean);
 const simple=s=>s.split(' ');
 const cmps=['lt','le','eq','ne','ge','gt'];
 const dataTypes=['agent','prior','sample','send','trust','withdraw'];
 const mechanisms=['uniform','coin','threshold','cause','observe','do'];
 const rowsame=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function formula(parts){
   const i=parts.indexOf('given');
   if(i===-1)return {formula:parts.join(' '),condition:null};
   need(i>0&&i+1<parts.length,'Use a formula on both sides of given.');
   return {formula:parts.slice(0,i).join(' '),condition:parts.slice(i+1).join(' ')}
 }
 function checkNumber(token,prob=false){
   need(typeof token==='string'&&token.length<=80,'Give a short exact number.');
   const q=V.read(token);
   if(prob)need(q[0]>=0n&&q[0]<=q[1],'Probability threshold must lie between zero and one.');
   return q
 }
 function contract(line,agents,ids){
   const t=simple(line);let who=null;
   if(t[0]==='for'){who=t[1];need(agents.includes(who),'Unknown agent '+who+'.');t.splice(0,2)}
   const [op,id,...args]=t;
   need(name(id)&&!ids.has(id),'Check IDs must be unique. Check '+id+'.');ids.add(id);
   need(['invariant','possible','equivalent','expect','justify','mean'].includes(op),'Unknown check '+op+'.');
   const part={line,who,op,id,args};
   if(op==='equivalent'){
     const i=args.indexOf('==');need(i>0&&i<args.length-1,'Use equivalent ID LEFT == RIGHT.');
     part.f=args.slice(0,i).join(' ');part.g=args.slice(i+1).join(' ')
   }else if(op==='possible'||op==='invariant')part.f=args.join(' ');
   else if(op==='justify')need(args.length===1,'Use justify ID QUERY.');
   else {need(args.length===3&&cmps.includes(args[1]),'Use a query or axis, comparison and exact target.');checkNumber(args[2],op==='expect')}
   return part
 }
 function evaluate(c,run,pop){
   const [key,op,s]=c.args;
   const result=(status,message,witness=null,tests=0)=>({id:c.id,op:c.op,statement:c.line,status,message,witness,tests});
   if(c.f!==undefined){
     const pred=V.compile(c.f,run.events),other=c.g?V.compile(c.g,run.events):null;
     const check=Hybrid.predicate(c.f,run.events),check2=c.g?Hybrid.predicate(c.g,run.events):null;
     if(!pop.length)return result('unknown','No assignment in the selected population. No universal or existential conclusion.');
     const positive=c.op==='possible';let first=null,good=0;
     for(const r of pop){
       const m=pred(r.values),n=other?other(r.values):true,ok=other?m===n:m;
       need(check(r.values)===m&&(!check2||check2(r.values)===n),'Independent predicate mismatch for '+c.id+'.');
       if(ok)good++;
       if(ok===positive&&!first)first={id:r.id,values:r.values,ranges:r.ranges,mass:r.mass,actual:m,comparison:other?n:null};
     }
     const ok=positive?!!first:!first;
     const info=positive?(ok?good+' satisfying cases. First witness '+first.id+'.':'No satisfying case in this population.'):
       (ok?'All '+pop.length+' cases agree.':(pop.length-good)+' counterexample(s). First '+first.id+'.');
     return result(ok?'pass':'fail',info,first,pop.length)
   }
   if(c.op==='mean'){
     need(Object.hasOwn(run.mean,key),'Unknown continuous variable '+key+'.');
     const x=run.mean[key];return result(x===null?'unknown':V.cmp(op,V.read(x),checkNumber(s))?'pass':'fail','Conditional mean of '+key+' = '+(x??'undefined')+'.')
   }
   const q=run.queries.find(x=>x.id===key);need(q,'Unknown question '+key+'.');
   if(q.p===null)return result('unknown','Question '+key+' has no defined probability under this evidence.');
   if(c.op==='expect')return result(V.cmp(op,V.read(q.p),checkNumber(s,true))?'pass':'fail',key+' = '+q.p+'.')
   return result(q.verified?'pass':'fail',key+' uses '+q.yes+' of '+q.count+' cases. Matched mass '+q.numerator+' divided by eligible mass '+q.denominator+' gives '+q.p+'.',null,q.count)
 }
 const runquery=(q,raw,rows,events)=>{
    const r=V.query(rows,events,q.formula,q.condition);
    need(raw.p===r.p&&raw.yes===r.yes&&raw.count===r.count,'Independent question evaluation disagrees for '+q.id+'.');
    return {id:q.id,formula:q.formula,condition:q.condition,...r,verified:true}
 };
 function wrapLab(lines,agent,params,questions,decisions,baseN){
   const h=Hybrid.run(lines,params);
   need(h.total*baseN<=32768,'Reduce the number of agents or the number of cells. The joint limit is 32,768.');
   V.lab(lines,h,params);
   const all=h.all.map((r,i)=>({id:'C'+(i+1),values:r.values,ranges:r.ranges,mass:r.raw,updated:r.mass,passed:r.passed}));
   const rows=all.filter(r=>r.passed).map(r=>({...r,mass:r.updated}));
   const queries=questions.map(q=>runquery(q,Hybrid.query(h,q.formula,q.condition),rows,h.events));
   const choices=decisions.map(([_,id,k,op,x])=>{
     const q=queries.find(q=>q.id===k);need(q,'Unknown decision question '+k+'.');
     return {id,question:k,op,target:x,answer:q.p===null?null:V.cmp(op,V.read(q.p),checkNumber(x,true))}
   });
   return {agent,operators:lines,events:h.events,all,rows,mean:h.mean,axes:h.axes,graph:h.graph,evidenceMass:h.evidenceMass,warnings:h.warnings,queries,decisions:choices,verified:true}
 }
 function wrapEnsemble(d){
   V.ensemble(d);
   const n=Scopes.get(d.base,d.target),events=d.vars;
   const all=d.all.filter(r=>!r.rejected.length).map(r=>({id:r.bits,values:Object.fromEntries(d.vars.map((k,i)=>[k,r.bits[i]==='1'])),ranges:{},mass:r.prior,updated:r.posterior,passed:r.blocked.length===0}));
   const rows=all.filter(r=>r.passed).map(r=>({...r,mass:r.updated}));
   const queries=d.queries.map(q=>{
     const t=runquery(q,{p:q.posterior,yes:q.matches,count:q.cases},rows,events);
     need(V.query(all,events,q.formula,q.condition).p===q.prior,'Prior query disagreement.');return t
   });
   return {agent:n.agent,events,all,rows,mean:{},axes:[],graph:[],evidenceMass:null,warnings:d.warnings,queries,decisions:[],verified:true}
 }
 function parse(text){
   need(typeof text==='string'&&text.length<=190000,'Use an audit below 190,000 characters.');
   const lines=clean(text),j=lines.findIndex(l=>l.startsWith('validate '));
   need(j>0&&lines.length<=2300,'Give a model followed by validate NAME and one or more checks.');
   const head=lines.slice(0,j),footer=lines.slice(j+1),vt=simple(lines[j]),[,title,domain='all']=vt;
   need(vt.length<=3&&name(title)&&['all','retained'].includes(domain),'Use validate NAME with optional all or retained.');
   need(footer.length>0&&footer.length<=48&&footer.every(l=>l.length<=1024),'Use 1–48 checks with up to 1,024 characters per check.');
   const mode=head[0].startsWith('lab ')?'lab':'ensemble',runs=[];
   let model,base,exchange=null,source,modelName,operators=[],routes=[];
   if(mode==='ensemble'){
     model=E.parse(head.join('\n'));source=model.text;modelName=model.name;base=model.packet;
     runs.push(wrapEnsemble(model))
   }else{
     const h=simple(head[0]);modelName=h[1];need(h.length===2&&name(modelName),'Use lab NAME.');
     const questions=[],decisions=[],seen=new Set(),personal=[];
     for(const l of head.slice(1)){
       const [k,a,...args]=simple(l);
       need(l.length<=1024,'Lab instruction too long.');
       if(k==='for'){
         need(name(a)&&[...mechanisms,'decide'].includes(args[0]),'Only mechanisms, observations, interventions and decisions can be local.');
         personal.push({who:a,line:args.join(' '),tokens:args})
       }else if(dataTypes.includes(k))routes.push(l);
       else if(mechanisms.includes(k))operators.push(l);
       else{
         need(k==='ask'||k==='decide','Unknown lab instruction '+k+'.');
         need(name(a)&&!seen.has(a),'Use a distinct question or decision ID.');seen.add(a);
         if(k==='ask')questions.push({id:a,...formula(args)});
         else {need(args.length===3&&cmps.includes(args[1]),'Use decide NAME QUERY ge THRESHOLD or another comparison.');checkNumber(args[2],true);decisions.push(simple(l))}
       }
     }
     need(questions.length&&questions.length<=16&&decisions.length<=16,'Use 1–16 questions and at most 16 decisions.');
     exchange=Exchange.run(routes);
     for(const t of personal)need(exchange.agents.includes(t.who),'Unknown local agent '+t.who+'.');
     for(const a of exchange.agents){
       const own=personal.filter(t=>t.who===a),choices=decisions.slice(),used=new Set(seen);
       const lines=operators.concat(own.filter(t=>t.tokens[0]!=='decide').map(t=>t.line));
       for(const t of own.filter(t=>t.tokens[0]==='decide')){
         const v=t.tokens;
         need(name(v[1])&&!used.has(v[1])&&v.length===5&&cmps.includes(v[3]),'Use for AGENT decide NAME QUERY OP TARGET with a distinct name.');
         checkNumber(v[4],true);used.add(v[1]);choices.push(v)
       }
       need(choices.length<=16,'Use up to 16 decisions per agent.');
       try{runs.push(wrapLab(lines,a,exchange.rates[a],questions,choices,exchange.agents.length))}
       catch(e){throw Error(a+' / '+e.message)}
     }
     base=head.map(simple);source=head.join('\n');model=null
   }
   const agents=runs.map(r=>r.agent),ids=new Set(),criteria=footer.map(l=>contract(l,agents,ids));
   for(const r of runs){
     const population=domain==='all'?r.all:r.rows;
     r.checks=criteria.filter(c=>!c.who||c.who===r.agent).map(c=>evaluate(c,r,population));
     r.status=r.checks.some(c=>c.status==='fail')?'fail':!r.rows.length||r.checks.some(c=>c.status==='unknown')||r.queries.some(q=>q.p===null)?'unknown':r.checks.length?'pass':'untested';
   }
   const packet={version:9,mode,base,scope:vt,checks:footer.map(simple)};
   const normalized=source+'\n\n'+[lines[j],...footer].join('\n');
   need(normalized.length<=190000,'Normalized source exceeds 190,000 characters.');
   const status=runs.some(r=>r.status==='fail')?'fail':runs.some(r=>r.status==='unknown')?'unknown':runs.some(r=>r.status==='untested')?'untested':'pass';
   return {mode,name:modelName,title,domain,source,text:normalized,packet,model,exchange,operators,runs,status,ok:status==='pass'}
 }
 function decode(p){
   need(p&&p.version===9&&JSON.stringify(p).length<650000,'Invalid or oversized verification packet.');
   const input=p.mode==='lab'?p.base.map(a=>a.join(' ')).join('\n'):E.decode(p.base).text;
   const d=parse([input,p.scope.join(' '),...p.checks.map(v=>v.join(' '))].join('\n'));
   need(rowsame(d.packet,p),'The declarations or check operators differ from the encoded model.');return d
 }
 function report(d){
   const runFields=d.runs.map(r=>({agent:r.agent,status:r.status,verified:r.verified,admissible:r.all.length,retained:r.rows.length,mean:r.mean,evidenceMass:r.evidenceMass,checks:r.checks,queries:r.queries,decisions:r.decisions,warnings:r.warnings}));
   return {format:'Pari validation 0.9',name:d.name,title:d.title,mode:d.mode,domain:d.domain,ok:d.ok,status:d.status,text:d.text,runs:runFields,exchange:d.exchange?{ledger:d.exchange.ledger,deliveries:d.exchange.deliveries}:null}
 }
 function replay(payload){
   try{
     const r=typeof payload==='string'?JSON.parse(payload):payload;
     return rowsame(report(parse(r.text)),r)
   }catch{return false}
 }
 function edit(d,op){
   const lines=d.source.split('\n'),end=d.text.slice(d.source.length);
   const replace=(key,add)=>lines.filter(l=>!key(l)).concat(add).join('\n');
   let src;
   if(op.kind==='check'){
     need(typeof op.line==='string'&&op.line.trim()&&!/[\r\n#]/.test(op.line),'Give one complete check.');
     return parse(d.text+'\n'+op.line)
   }
   if(op.kind==='reverse'){
     const a='require Passage Leave -> Open',b='require Passage Open -> Leave';
     need(lines.includes(a)||lines.includes(b),'Use the Gate test for this edit.');
     src=lines.map(l=>l===a?b:l===b?a:l).join('\n')
   }else{
     need(d.mode==='lab','This edit needs a lab model.');
     if(op.kind==='toggle'){
       need(typeof op.line==='string'&&/^(?:send|trust|withdraw) /.test(op.line)&&!/[\r\n#]/.test(op.line),'Use one delivery or policy.');
       src=lines.includes(op.line)?replace(l=>l===op.line,[]):lines.concat(op.line).join('\n')
     }else if(op.kind==='setting'){
       need(['see','do','base'].includes(op.value),'Choose a causal comparison.');
       src=replace(l=>l.startsWith('observe GateSeen ')||l.startsWith('do Open '),op.value==='see'?['observe GateSeen Open']:op.value==='do'?['do Open 1']:[])
     }else if(op.kind==='append'){
       need(typeof op.line==='string'&&/^(?:for|agent|prior|sample|send|trust|withdraw|do|observe|threshold|cause|coin|uniform|decide|ask) /.test(op.line)&&!/[\r\n#]/.test(op.line),'Give one lab instruction.');src=lines.concat(op.line).join('\n')
     }else throw Error('Unknown validation edit.')
   }
   return parse(src+end)
 }
 return Object.freeze({sample,edge,gate,network,safeTie,local,parse,decode,report,replay,edit,from});
})();

// A proof sheet has a geometric overview and an invertible, visible instruction strip.
// Opening it checks the visible instructions, the embedded packet and the rendering.
const ProofSheet=(()=>{
 'use strict';
 const ink='#133932',muted='#48625e',light='#dde7e1',paper='#fffefa',green='#006c57',mint='#d9f0e6',fail='#a4381c',peach='#fbe5d9',navy='#275a94',ice='#e2ecf9',violet='#694398',lilac='#eee6f7';
 const xml=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const unxml=s=>s.replaceAll('&quot;','"').replaceAll('&gt;','>').replaceAll('&lt;','<').replaceAll('&amp;','&');
 const ops='lab agent prior sample send trust withdraw uniform threshold coin cause observe do ask decide validate for invariant possible equivalent expect mean justify context roles frame type object allow happens absent take scope end if ensemble vary mass require query sense report independent'.split(' ');
 const symbols='⌂ ◎ β ▦ ↗ ◇ ⊘ ▬ ⊢ ◐ → ◉ ╫ ? ⚑ ⊨ @ ∀ ∃ ≡ ≟ μ ∵ □ ◌ ⊞ △ ○ ⊆ ● × ⇥ ⊏ ⊐ ⇒ ⊕ ± ◫ ⊤ ¿ ◍ ◈ ⊗'.split(' ');
 // The numeric code is authoritative even when a font lacks a particular glyph.
 function strip(line,mode){
   const v=line.trim(),token=v.split(' ')[0],i=ops.indexOf(token);
   return i===-1||mode!=='icons'?v:String(i+1).padStart(2,'0')+' '+symbols[i]+v.slice(token.length)
 }
 function reverse(s,mode){
   if(mode!=='icons'||!/^\d\d /.test(s))return s;
   const i=Number(s.slice(0,2))-1;
   if(!ops[i]||s.split(' ')[1]!==symbols[i])throw Error('Unrecognized operator in the visible strip.');
   return [ops[i],...s.split(' ').slice(2)].join(' ')
 }
 const shortened=(s,n)=>String(s).length>n?String(s).slice(0,n-1)+'…':String(s);
 const yes=x=>x===null?'?':x?'yes':'no';
 const val=x=>x===null?'?':shortened(x,20);
 const color=s=>s==='pass'?green:s==='fail'?fail:violet;
 const tint=s=>s==='pass'?mint:s==='fail'?peach:lilac;
 const geom=s=>s.replaceAll('->','⇒').replaceAll('!','¬').replaceAll('&','∧').replaceAll('|','∨').replaceAll('==','≡').replace(/ (gt|ge|lt|le|eq|ne) /g,(_,o)=>' '+({gt:'>',ge:'≥',lt:'<',le:'≤',eq:'=',ne:'≠'})[o]+' ');
 function view(d,mode='fused',agent=d.runs[0].agent,full=false){
   const r=d.runs.find(x=>x.agent===agent),icons=mode==='icons';
   if(!r||!['fused','icons','words'].includes(mode))throw Error('Choose a valid agent and view.');
   const s=[],out=x=>s.push(x),W=1080;
   function txt(x,y,v,size=18,c=ink,b=false,w=420,a='start',m=false,attr=''){
     const fs=Math.min(size,w/Math.max(1,String(v).length)/(m?.616:b?.67:.61));
     out('<text x="'+x+'" y="'+y+'" font-size="'+fs.toFixed(2)+'" fill="'+c+'" font-weight="'+(b?700:400)+'" font-family="'+(m?'DejaVu Sans Mono,monospace':'DejaVu Sans,Arial,sans-serif')+'" text-anchor="'+a+'"'+attr+'>'+xml(v)+'</text>')
   }
   const box=(x,y,w,h,c,p=0,line='none')=>out('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+p+'" stroke="'+line+'" fill="'+c+'"/>');
   const bar=(x,y,u,v,c=light,size=2,dash='')=>out('<path d="M'+x+' '+y+' L'+u+' '+v+'" fill="none" stroke="'+c+'" stroke-width="'+size+'" stroke-dasharray="'+(dash||'none')+'"/>');
   const circle=(x,y,r,c,border=c)=>out('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+border+'" stroke-width="2"/>');
   const arrow=(x,u,y,c,b=false)=>{
     bar(x,y,u-11,y,c,2.5,b?'7 5':'');
     if(!b)out('<path d="M'+(u-12)+' '+(y-6)+' l12 6 -12 6Z" fill="'+c+'"/>');
     else for(const i of [0,6])bar(u-12+i,y+9,u-6+i,y-9,c,3)
   };
   const center=(x,y,v,size,c,b,w,m)=>txt(x,y,v,size,c,b,w,'middle',m);
   let y=26;
   function title(l,k){
     txt(28,y+12,l,15,green,true,490);txt(1052,y+12,k,16,muted,false,522,'end');y+=31
   }
   const local=r.status,accent=color(local);
   txt(28,36,'PARI   /   0.9      +      '+(d.mode==='lab'?'LAB':'ENSEMBLE'),16,green,true,340);
   txt(28,77,d.name+'   /   '+r.agent,32,ink,true,516);
   txt(1050,36,'All agents   ·   '+d.status.toUpperCase(),17,color(d.status),true,435,'end');
   box(782,49,270,39,tint(local),19);
   center(917,75,(icons?'⊨  ':r.agent+'   ·   ')+local.toUpperCase(),19,accent,true,240);
   bar(28,104,1052,104);y=124;
   const pop=d.domain==='all'?r.all:r.rows;
   const issue=r.checks.find(c=>c.status==='fail'&&c.witness),ev=issue?.witness;
   if(mode!=='words'){
     for(const a of r.axes){
       title(a.name+'   /   '+a.unit,'E['+a.name+'] = '+val(r.mean[a.name])+'   ·   '+a.cells.length+' cells');
       const numeric=x=>{const [n,k]=Recheck.read(x),[l,j]=Recheck.read(a.lo),[h,g]=Recheck.read(a.hi);return 68+Number(94200n*((n*j-l*k)*g)/(k*(h*j-l*g)))/100};
       const pts=a.cells.filter(c=>c.point),pos=pts.map(p=>numeric(p.lo));
       const cuts=pos.map((p,i)=>[p,i]).filter(([p,i])=>i===0||i===pos.length-1||(p-pos[i-1]>92&&pos.at(-1)-p>92));
       bar(68,y+12,1010,y+12,light,12);
       for(const [i,c] of a.cells.filter(c=>!c.point).entries()){
         const x=numeric(c.lo),u=numeric(c.hi);
         bar(x,y+12,u,y+12,i%2?navy:green,10);
         if(u-x>148)center((u+x)/2,y+44,icons?val(c.weight):'mass '+val(c.weight),16,i%2?navy:green,true,u-x-90);
       }
       pts.forEach((c,i)=>{const x=pos[i],chosen=ev?.ranges[a.name]===c.range;
         circle(x,y+12,chosen?11:7,chosen?fail:paper,chosen?fail:ink);
         if(cuts.some(t=>t[1]===i)&&(i===0||i!==pos.length-1||x-pos[0]>50))
           center(x,y+44,shortened(c.mean,12),18,chosen?fail:ink,true,85)
       });
       y+=69
     }
     const mechanisms=r.graph.filter(g=>g.kind!=='uniform'||g.pin!==null),observed=(r.operators||d.operators).filter(l=>l.startsWith('observe '));
     if(mechanisms.length){
       title(icons?'→     /     ╫':'Mechanisms',observed.length?shortened(observed.join('   ·   '),55):r.graph.some(g=>g.pin!==null)?'╫   Intervention':'No filter');
       for(const [i,g] of mechanisms.entries()){
         const pin=g.pin!==null,c=pin?fail:g.kind==='coin'?violet:green,bg=pin?peach:g.kind==='coin'?lilac:mint;
         const spec=g.kind==='coin'?(g.parameter?'$'+g.parameter+'   ·   ':'')+'P = '+val(g.probability):geom(g.expression);
         box(28,y,371,36,pin?'#f2ede8':'#eef3ee',7);
         center(214,y+24,shortened(spec,38),19,pin?muted:ink,false,345,true);
         arrow(409,519,y+18,c,pin);
         box(531,y,215,36,bg,18);center(638,y+24,g.name,19,c,true,194);
         const description=pin?'do   '+g.name+' = '+g.pin:icons?strip(g.kind,mode):({coin:'Independent draw',cause:'Causal equation',threshold:'Threshold',uniform:'Continuous source'})[g.kind];
         if(g.kind==='threshold'&&!pin){
           const [key,op,cut]=g.expression.split(' '),a=r.axes.find(v=>v.name===key);
           const [l,j]=Recheck.read(a.lo),[h,k]=Recheck.read(a.hi);
           const loc=z=>{const [n,v]=Recheck.read(z);return 789+Number(24100n*((n*j-l*v)*k)/(v*(h*j-l*k)))/100};
           const sat=v=>Recheck.cmp(op,Recheck.read(v),Recheck.read(cut));
           bar(789,y+18,1030,y+18,light,4);
           for(const cell of a.cells.filter(t=>!t.point&&sat(t.mean)))bar(loc(cell.lo),y+18,loc(cell.hi),y+18,c,7);
           for(const cell of a.cells.filter(t=>t.point&&(t.lo===a.lo||t.lo===a.hi||a.pin!==null||Recheck.cmp('eq',Recheck.read(t.lo),Recheck.read(cut)))))
             circle(loc(cell.lo),y+18,7,sat(cell.lo)?c:paper,c);
         }else txt(770,y+24,shortened(description,31),17,c,pin,278);
         y+=43
       }
       if(mechanisms.some(g=>g.kind==='threshold'&&g.pin===null)){
         txt(1050,y+15,icons?'●  ∈      ○  ∉':'Thresholds     ●  included      ○  excluded',16,muted,false,562,'end');
         y+=30
       }
       y+=12
     }
     if(d.mode==='ensemble'){
       title(d.model.target+'   /   '+r.events.slice(0,5).join('   '),r.rows.length+' retained   ·   '+d.model.best.length+' best');
       for(const op of d.model.ops.filter(o=>o.k!=='query')){
         txt(36,y+15,shortened(icons?strip(op.line,mode):geom(op.line),85),19,navy,true,998,'start',true);y+=31
       }
       y+=7
     }
     const routes=d.exchange?.deliveries||[];
     if(routes.length){
       title(icons?'↗    /    ◇':'Evidence routes',routes.length+(routes.length===1?' delivery':' deliveries')+'   ·   same batch counted once');
       for(const e of routes.slice(0,6)){
         const ok=e.status==='accepted',c=ok?green:violet,bg=ok?mint:lilac;
         box(28,y,177,35,bg,18);center(117,y+23,e.from,18,c,true,162);
         arrow(216,450,y+17,c,!ok);
         box(255,y+2,150,29,paper,3);center(330,y+22,e.id,16,c,true,145);
         box(461,y,177,35,bg,18);center(549,y+23,e.to,18,c,true,162);
         txt(663,y+23,e.status,18,c,true,139);
         const s=d.exchange.samples.find(a=>a.id===e.id);txt(1050,y+23,'+ '+s.successes+'     /     − '+s.failures,17,muted,false,217,'end');
         y+=43
       }
       if(routes.length>6){txt(30,y+12,'+ '+(routes.length-6)+' more in ledger',16,muted);y+=26}
       y+=10
     }
     title(icons?'P   /   ?':'Questions',r.rows.length+' of '+r.all.length+' cases retained');
     for(const q of r.queries){
       const p=Fan.numeric(q.p),t=q.formula+(q.condition?' | '+q.condition:'');
       txt(32,y+19,q.id,18,ink,true,210);
       txt(253,y+19,shortened(geom(q.formula)+(q.condition?'   |   '+geom(q.condition):''),31),18,muted,false,302);
       box(580,y+5,330,14,light,7);
       if(p!==null&&p>0)box(580,y+5,330*p,14,navy,Math.min(7,165*p));
       if(p===null)bar(580,y+12,910,y+12,violet,2,'6 6');
       txt(1049,y+20,Fan.display(q.p),20,navy,true,123,'end');y+=35
     }
     y+=12;bar(28,y,1052,y);y+=25;
   }
   title(d.title+'   /   '+d.domain,pop.length+' cases in scope   ·   '+r.checks.length+' checks');
   for(const c of r.checks){
     const cc=color(c.status),line=c.statement.replace(/^for \w+ /,'');
     box(28,y,104,31,tint(c.status),6);
     center(80,y+22,c.status.toUpperCase(),15,cc,true,94);
     const i=ops.indexOf(c.op);
     txt(153,y+22,symbols[i],21,cc,true,30);
     txt(191,y+22,shortened(icons?geom(line.slice(c.op.length+1)):line,72),18,ink,false,850,'start',true);
     y+=38
   }
   if(ev){
     y+=8;box(28,y,1024,97,peach,12);
     txt(48,y+29,'Counterexample   /   '+ev.id,20,fail,true,450);
     txt(1032,y+29,'mass '+val(ev.mass),18,fail,true,450,'end');
     const vals=[...Object.entries(ev.ranges).map(([k,v])=>k+' ∈ '+v),...Object.entries(ev.values).map(([k,v])=>k+' = '+yes(v))];
     txt(48,y+69,shortened(vals.join('     ·     '),88),21,ink,true,977);y+=105
   }
   y+=16;
   if(full){
     bar(28,y,1052,y);y+=26;
     title('PARI    /    '+(icons?'OPERATOR KEY':'COMPLETE SOURCE'),'Reopen this sheet in Validate to replay the checks.');
     if(icons){
       const used=ops.filter(o=>d.text.split('\n').some(l=>l.trim().split(' ')[0]===o));
       used.forEach((k,i)=>txt(28+255*(i%4),y+14+27*Math.floor(i/4),strip(k,mode)+'   '+k,16,muted,false,242));
       y+=Math.ceil(used.length/4)*27+14
     }
     for(const [i,l] of d.text.split('\n').filter(l=>l.trim()).entries()){
       const z=strip(l,mode),groups=z.match(/.{1,95}/g);
       for(const [j,line] of groups.entries()){
         if(!j)txt(72,y+15,String(i+1),14,muted,false,55,'end');
         txt(90,y+15,line,16,ink,false,949,'start',true,' data-instruction="'+(j?'more':'start')+'" xml:space="preserve"');y+=22
       }
     }
     y+=20
   }
   const meta=full?'<metadata id="validate9-packet">'+encodeURIComponent(JSON.stringify({mode,agent,packet:d.packet}))+'</metadata>':'';
   return '<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+y+'" viewBox="0 0 '+W+' '+y+'" role="img"><title>'+xml(d.name+' / '+agent+' / '+local)+'</title>'+meta+'<rect width="100%" height="100%" fill="'+paper+'"/>'+s.join('')+'</svg>'
 }
 const sheet=(packet,mode='fused',agent)=>view(Verify.decode(packet),mode,agent,true);
 function read(svg){
   if(typeof svg!=='string'||svg.length>12000000)throw Error('Use a validation sheet under 12 MB.');
   const m=svg.match(/<metadata id="validate9-packet">([^<]+)<\/metadata>/);
   if(!m)throw Error('No Pari validation packet found.');
   const {mode,agent,packet}=JSON.parse(decodeURIComponent(m[1])),lines=[];
   for(const [,k,v] of svg.matchAll(/ data-instruction="(start|more)" xml:space="preserve">([^<]*)<\/text>/g)){
     if(k==='start')lines.push('');
     lines[lines.length-1]+=unxml(v)
   }
   const d=Verify.parse(lines.map(l=>reverse(l,mode)).join('\n'));
   if(JSON.stringify(d.packet)!==JSON.stringify(packet)||view(d,mode,agent,true)!==svg.trim())throw Error('Visible operators, saved packet or diagram disagree.');
   return {d,mode,agent}
 }
 return Object.freeze({view,sheet,read});
})();

// Common language of the 0.10 workbench. Concrete syntax is parsed here.
// Clauses are arrays [op, ...children]. Only parameters and literals are leaves.
// Scopes own their children. The old "end" delimiter has no node in the tree.
const Syntax10=(()=>{
 'use strict';
 const ops=Object.freeze('lab agent prior sample send trust withdraw uniform threshold coin cause observe do ask decide validate for invariant possible equivalent expect mean justify context roles frame type object allow at happens absent take scope if say deny confidence chance ensemble vary mass require query sense report independent belief plan when edge and or not implies given lt le eq ne ge gt'.split(' '));
 const need=(ok,why)=>{if(!ok)throw Error(why)};
 const isName=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(x);
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const cmp=['lt','le','eq','ne','ge','gt'];
 const literal=(x)=>{
   need(typeof x==='string'&&/^[A-Za-z0-9_.$:+/\-]{1,100}$/.test(x),'Expected one label, value or timestamp.');
   return x
 };
 const prec={implies:1,or:2,and:3,not:4};
 const signs={implies:'->',or:'|',and:'&',not:'!'};
 const infix={'->':'implies','|':'or','&':'and'};
 const okExpr='Use names, !, &, |, -> and parentheses in a Boolean expression.';
 // Pratt parser independent of the older two truth evaluators.
 function expression(text){
   need(typeof text==='string'&&text.length<=1024,okExpr);
   const toks=text.match(/[A-Za-z][A-Za-z0-9_]*|->|\S/g)||[];let pos=0;
   need(toks.length&&toks.length<=96,'Use 1–96 tokens per Boolean expression.');
   function read(min){
     const lead=toks[pos++];let node;
     if(lead==='!')node=['not',read(4)];
     else if(lead==='('){
       node=read(1);need(toks[pos++]===')','Close the Boolean expression with a parenthesis.')
     }else{
       need(isName(lead),okExpr);node=lead
     }
     while(Object.hasOwn(infix,toks[pos])){
       const op=infix[toks[pos]],p=prec[op];if(p<min)break;
       pos++;node=[op,node,read(p+(op==='implies'?0:1))]
     }
     return node
   }
   const result=read(1);need(pos===toks.length,okExpr);return result
 }
 function formula(node){
   let count=0;
   function emit(e,min){
     need(++count<=96,'Boolean expression too large.');
     if(isName(e))return e;
     need(Array.isArray(e)&&typeof e[0]==='string'&&Object.hasOwn(prec,e[0]),okExpr);
     const [op,a,b]=e,p=prec[op];let s;
     need(e.length===(op==='not'?2:3),'Wrong number of operands for '+op+'.');
     if(op==='not')s='!'+emit(a,p);
     else s=emit(a,p+(op==='implies'?1:0))+' '+signs[op]+' '+emit(b,p+(op==='implies'?0:1));
     return min>p?'('+s+')':s
   }
   let text=emit(node,1);
   if(text.length>1024)text=text.replaceAll(' ','');
   need(text.length<=1024,'Boolean expression too long.');
   need(same(expression(text),node),'Boolean expression is not reversible.');
   return text
 }
 const is=(n,k)=>Array.isArray(n)&&n[0]===k;
 const signed=v=>v.startsWith('!')?['not',v.slice(1)]:v;
 const args=arr=>arr.length===1?signed(arr[0]):['edge',...arr];
 // In line syntax, "given" separates a question from its optional condition.
 function readClause(t,nested=false){
   const [k,id,...a]=t,ex=parts=>expression(parts.join(' '));
   need(ops.includes(k),'Unknown operator '+k+'.');
   switch(k){
     case 'for':need(!nested,'Use one agent selector per clause.');return [k,id,readClause(a,true)];
     case 'invariant':case 'possible':case 'observe':case 'cause':case 'require':return [k,id,ex(a)];
     case 'decide':case 'threshold':case 'expect':case 'mean':return [k,id,[a[1],a[0],a[2]]];
     case 'ask':case 'query':{
       const i=a.indexOf('given');
       return [k,id,i<0?ex(a):['given',ex(a.slice(0,i)),ex(a.slice(i+1))]]
     }
     case 'equivalent':{
       const i=a.indexOf('==');need(i>0,'Missing == in equivalence.');
       return [k,id,ex(a.slice(0,i)),ex(a.slice(i+1))]
     }
     case 'sense':return [k,id,ex(a.slice(0,-2)),...a.slice(-2)];
     case 'report':return [k,id,a[0],ex(a.slice(1))];
     case 'ensemble':return [k,id,a[1]];
     case 'type':return a.length===3?[k,id,a[0],a[2]]:t;
     case 'if':{
       const i=a.indexOf('->');need(i>0,'Missing -> in context condition.');
       return [k,id,['implies',args(a.slice(0,i)),args(a.slice(i+1))]]
     }
     case 'say':case 'deny':return [k,id,['edge',...a]];
     case 'chance':return [k,id,a.length>2?['given',a[0],a[3]]:a[0],a[1]];
     case 'scope':return [k,[a[0],id,...a.slice(1,2),...(a.length>2?[['when',signed(a[3])]]:[])]];
     default:return t
   }
 }
 // The solver first rejects ill-typed and unresolved references. Its normalized
 // source keeps the user’s vocabulary but canonicalizes 0.8 tables and scopes.
 function clauses(source){
   const rows=[],parents=[rows];
   for(const l of source.trim().split(/\r?\n/)){
     const t=l.trim().split(/\s+/);if(!t[0])continue;
     if(t[0]==='end'){need(parents.length>1,'Unmatched scope end.');parents.pop();continue}
     const node=readClause(t);
     parents.at(-1).push(node);
     if(t[0]==='scope')parents.push(node)
   }
   need(parents.length===1,'Unclosed scope.');return rows
 }
 const arities={lab:1,agent:1,prior:4,sample:5,send:3,trust:2,withdraw:1,uniform:[0,4],coin:2,do:2,
   validate:[1,2],justify:2,context:1,roles:4,frame:5,object:2,allow:[1,4],at:2,happens:2,absent:2,take:1,
   confidence:4,mass:2,independent:2};
 const arity=(node,n)=>need(Array.isArray(node)&&(Array.isArray(n)?n.includes(node.length-1):node.length===n+1),'Wrong number of fields.');
 function signedText(a){
   if(is(a,'not')){arity(a,1);return '!'+literal(a[1])}
   return literal(a)
 }
 function edge(e){
   need(is(e,'edge'),'Expected a relation.');arity(e,3);return e.slice(1).map(literal).join(' ')
 }
 const eventOrEdge=e=>is(e,'edge')?edge(e):signedText(e);
 function emitClause(node,level,selected){
   need(Array.isArray(node)&&node.length>=1&&node.length<=256&&ops.includes(node[0]),'Choose a known clause shape.');
   const [k,id,a,b,c]=node;
   const label=()=>{need(isName(id),'Give '+k+' a name.');return k+' '+id+' '};
   const check=n=>arity(node,n);
   switch(k){
     case 'scope':{
       need(!selected&&level<6&&Array.isArray(id),'Use a nested reference frame of depth at most six.');
       const [kind,name,agent,guard]=id;
       need(['plan','belief','report','possible'].includes(kind),'Unknown scope kind.');
       arity(id,kind==='possible'?1:kind==='belief'?[2,3]:2);
       let h='scope '+literal(name)+' '+kind;
       if(kind!=='possible')h+=' '+literal(agent);
       if(id.length===4){need(is(guard,'when'),'A conditional frame needs when.');arity(guard,1);h+=' when '+signedText(guard[1])}
       const indent='  '.repeat(level);
       return [h,...node.slice(2).map(t=>indent+'  '+emitClause(t,level+1,false)),indent+'end'].join('\n')
     }
     case 'type':check([2,3]);return label()+literal(a)+(node.length===4?' extends '+literal(b):'');
     case 'ensemble':check(2);return label()+'in '+literal(a);
     case 'for':check(2);need(!selected,'Choose one agent.');return label()+emitClause(a,level,true);
     case 'decide':case 'threshold':case 'expect':case 'mean':
       check(2);arity(a,2);need(cmp.includes(a[0]),'Use a comparison operator.');
       return label()+[a[1],a[0],a[2]].map(literal).join(' ');
     case 'invariant':case 'possible':case 'observe':case 'cause':case 'require':
       check(2);return label()+formula(a);
     case 'equivalent':check(3);return label()+formula(a)+' == '+formula(b);
     case 'ask':case 'query':{
       check(2);
       // Lab identifiers named given are legal when attached to punctuation.
       // Preserve the old separator convention without consuming extra tokens.
       const q=x=>{
         const s=formula(x);
         if(s==='given')return '(given)';
         return s.split(' ').includes('given')?s.replaceAll(' ',''):s
       };
       if(is(a,'given')){arity(a,2);return label()+q(a[1])+' given '+q(a[2])}
       return label()+q(a)
     }
     case 'report':check(3);return label()+literal(a)+' '+formula(b);
     case 'sense':check(4);return label()+formula(a)+' '+literal(b)+' '+literal(c);
     case 'say':case 'deny':check(2);return label()+edge(a);
     case 'if':
       check(2);need(is(a,'implies'),'A framed conditional needs an implication.');arity(a,2);
       return label()+eventOrEdge(a[1])+' -> '+eventOrEdge(a[2]);
     case 'chance':
       check(3);
       if(is(a,'given')){arity(a,2);return label()+literal(a[1])+' '+literal(b)+' given '+literal(a[2])}
       return label()+literal(a)+' '+literal(b);
     case 'vary':need(node.length>=2&&node.length<=11,'Vary 1 to 10 events.');break;
     default:
       need(Object.hasOwn(arities,k),'This operator belongs inside another clause.');check(arities[k])
   }
   return node.map(literal).join(' ')
 }
 const compact=l=>l.replace(/ (->|&|\|) /g,'$1');
 const line=node=>{
   const text=emitClause(node,0,false);
   return text.length>1024&&!text.includes('\n')?compact(text):text
 };
 function render(tree){
   need(Array.isArray(tree)&&tree.length&&tree.length<=2300,'Use 1 to 2,300 clauses.');
   let size=0,nodes=0;
   function check(t,depth){
     need(depth<=115&&++nodes<=195000,'Tree too large or too deep.');
     if(Array.isArray(t)){
       need(t.length&&t.length<=2300,'Malformed branch.');
       for(const a of t)check(a,depth+1)
     }else{literal(t);size+=t.length;need(size<=190000,'Document too large.')}
   }
   check(tree,0);
   let text=tree.map(row=>(row[0]==='validate'||row[0]==='ensemble'?'\n':'')+line(row)).join('\n');
   if(text.length>190000&&tree[0][0]==='lab')text=compact(text).replace('\n\nvalidate ','\nvalidate ');
   need(text.length<=190000,'Use a shorter model.');
   return text
 }
 function parse(text){
   const d=Verify.parse(text),tree=clauses(d.text);
   // Both spelling and whitespace may change. Parentage must not.
   need(same(clauses(render(tree)),tree),'Source lost meaning when normalized.');
   return tree
 }
 function resolve(tree){
   const d=Verify.parse(render(tree));
   need(same(clauses(d.text),tree),'This tree would change when interpreted. Check order, labels and group boundaries.');
   return d
 }
 const write=tree=>resolve(tree).text;
 return Object.freeze({ops,expression,formula,parse,resolve,write,line,clauses,render});
})();

// Pure geometry. This closure does not call the text parser, the evaluator or a document cache.
// Outlines group by spatial containment. A polygon names a connective and its orientation.
// Leaf labels are ordinary vocabulary entries. A separate shape lexicon can replace every label.
const Geometry10=(()=>{
 'use strict';
 const need=(ok,msg)=>{if(!ok)throw Error(msg)};
 const infix=new Set('implies and or given lt le gt ge eq ne'.split(' '));
 const ink='#163d38',green='#006b59',blue='#25598c',purple='#714b93',orange='#a04423';
 const families=[
  'lab context roles frame type object allow scope at',
  'agent prior sample send trust withdraw take say edge',
  'uniform threshold coin cause observe do decide chance confidence',
  'ask query ensemble vary mass sense independent report require',
  'validate invariant possible equivalent expect mean justify for when',
  'if plan belief happens absent deny',
  'not and or implies given lt le eq ne ge gt'
 ].map(s=>s.split(' '));
 const own=(x,k)=>Object.hasOwn(x,k);
 const shapes=Object.create(null),paint=Object.create(null);
 // Six silhouettes with a different inner edge for each member of the family.
 const crown=[
 [[0,5],[5,0],[15,0],[20,5]],[[0,5],[10,0],[20,5]],
 [[0,0],[7,0],[10,5],[13,0],[20,0]],[[0,0],[20,0],[15,5],[20,10]],
 [[0,0],[6,4],[10,0],[14,4],[20,0]],[[0,0],[20,0],[20,5],[14,5],[14,9],[20,9]]
 ];
 const base=[
 [[20,20],[0,20]],[[20,15],[10,20],[0,15]],[[20,20],[13,20],[10,13],[7,20],[0,20]],
 [[20,20],[0,12]],[[20,15],[15,20],[5,20],[0,15]],
 [[20,20],[13,20],[13,12],[7,12],[7,20],[0,20]],[[20,12],[0,20]],
 [[20,20],[10,14],[0,20]],[[20,20],[0,20],[0,15],[6,15],[6,11],[0,11]]
 ];
 const put=(k,p)=>{shapes[k]=p};
 families.forEach((arr,i)=>arr.forEach((k,j)=>{
   if(i<6)put(k,crown[i].concat(base[j]));
   paint[k]=[blue,purple,green,blue,orange,purple,green][i]
 }));
 const p=(k,n)=>put(k,n.match(/\d+,\d+/g).map(x=>x.split(',').map(Number)));
 // A directed arrow is the same connective facing either way.
 p('implies','0,7 11,7 11,0 20,10 11,20 11,13 0,13');
 p('not','0,0 20,0 20,20 14,20 14,6 0,6');
 p('and','0,20 8,0 12,0 20,20 14,20 10,10 6,20');
 p('or','0,0 6,0 10,10 14,0 20,0 12,20 8,20');
 p('given','0,0 15,0 15,12 20,12 10,20 0,12 5,12 5,5 0,5');
 p('lt','0,10 20,0 20,6 11,10 20,14 20,20');
 p('eq','0,0 20,0 20,6 4,6 4,14 20,14 20,20 0,20');
 p('ne','0,2 12,2 13,0 18,0 17,2 20,2 20,7 15,7 12,13 20,13 20,18 10,18 9,20 4,20 5,18 0,18 0,13 7,13 10,7 0,7');
 p('le','0,7 20,0 20,5 11,8 20,11 20,14 4,14 4,16 20,16 20,20 0,20');
 const reflect=z=>z.map(([x,y])=>[20-x,y]);
 put('gt',reflect(shapes.lt));put('ge',reflect(shapes.le));
 p('invariant','0,0 5,0 8,8 12,8 15,0 20,0 12,20 8,20');
 p('possible','0,0 20,0 20,20 0,20 0,16 15,16 15,12 5,12 5,8 15,8 15,4 0,4');
 p('equivalent','0,0 20,0 20,4 3,4 3,8 20,8 20,12 3,12 3,16 20,16 20,20 0,20');
 p('validate','0,10 4,6 8,11 16,0 20,4 8,20');
 p('require','0,0 5,0 5,8 20,8 20,12 5,12 5,20 0,20');
 p('cause','0,0 9,0 20,10 9,20 0,20 11,10');
 p('observe','0,10 6,2 10,0 14,2 20,10 14,18 10,20 6,18');
 p('do','0,0 20,0 20,6 13,6 13,20 7,20 7,6 0,6');
 p('agent','0,20 2,14 7,11 4,7 4,3 8,0 12,0 16,3 16,7 13,11 18,14 20,20');
 p('send','0,0 20,10 0,20 4,12 13,10 4,8');
 p('ask','0,4 5,0 15,0 20,4 20,9 13,13 13,20 7,20 7,10 14,7 14,5 6,5 6,8 0,8');
 p('for','0,0 20,0 20,4 5,4 5,16 20,16 20,20 0,20 0,13 2,10 0,7');
 p('scope','0,0 20,0 20,5 5,5 5,15 20,15 20,20 0,20');
 p('plan','0,0 20,0 15,6 20,12 4,12 4,20 0,20');
 p('belief','0,10 5,5 5,0 15,0 15,5 20,10 10,20');
 const colors=k=>paint[k]||green;
 const bounds=pts=>{const x=pts.map(p=>p[0]),y=pts.map(p=>p[1]);return {l:Math.min(...x),r:Math.max(...x),t:Math.min(...y),b:Math.max(...y)}};
 function signature(pts){
   const {l,r,t,b}=bounds(pts);need(r>l&&b>t,'Flat polygon.');
   const a=pts.map(([x,y])=>[Math.round((x-l)*20/(r-l)),Math.round((y-t)*20/(b-t))].join(','));
   if(a[0]===a.at(-1))a.pop();
   return [a,a.slice().reverse()].flatMap(v=>v.map((_,i)=>v.slice(i).concat(v.slice(0,i)).join(' '))).sort()[0]
 }
 const code=new Map();
 function index(k,pts,flipped=false){
   const s=signature(pts);need(!code.has(s),'Duplicated silhouette '+k+' and '+code.get(s)?.k);code.set(s,{k,flipped})
 }
 for(const [k,pts] of Object.entries(shapes))index(k,pts);
 index('implies',reflect(shapes.implies),true);
 const encode=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const pts=a=>a.map(v=>v.join(',')).join(' ');
 function motif(k,x,y,size=22,c=colors(k)){
   need(own(shapes,k),'Unknown figure '+k);
   return '<polygon points="'+pts(shapes[k].map(([u,v])=>[x+u*size/20,y+v*size/20]))+'" fill="'+c+'"/>'
 }
 const icon=(k,w=34)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+w+'" viewBox="0 0 30 30">'+motif(k,5,5,20)+'</svg>';
 function lexicon(tree){
   const vocab=new Set();
   const walk=n=>typeof n==='string'?vocab.add(n):n.slice(1).forEach(walk);
   tree.forEach(walk);return Array.from(vocab)
 }
 const glyphs=[[[0,0],[20,0],[20,20],[0,20]],[[0,10],[10,0],[20,10],[10,20]],[[0,20],[10,0],[20,20]],[[0,0],[10,20],[20,0]],[[0,0],[20,10],[0,20]],[[0,10],[20,0],[20,20]],[[0,7],[7,7],[7,0],[13,0],[13,7],[20,7],[20,13],[13,13],[13,20],[7,20],[7,13],[0,13]],[[0,0],[20,0],[12,10],[20,20],[0,20],[8,10]]];
 const satellites=[[0,-1],[.707,-.707],[1,0],[.707,.707],[0,1],[-.707,.707],[-1,0],[-.707,-.707]];
 const point=(x,y,r,fill,stroke)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.6"/>';
 const fraction=n=>Math.round(n*1000)/1000;
 function glyph(i,x,y){
   need(i>=0&&i<2048,'Use a key of up to 2,048 distinct vocabulary entries.');
   let s=point(x,y,20,'#fffefa',blue)+'<polygon points="'+pts(glyphs[i%8].map(([a,b])=>[x+(a-10)*.75,y+(b-10)*.75]))+'" fill="'+blue+'"/>';
   const mask=Math.floor(i/8);
   for(let k=0;k<8;k++)if(mask&(1<<k)){
     const [u,v]=satellites[k];s+=point(fraction(x+15*u),fraction(y+15*v),2.1,orange,orange)
   }
   return s
 }
 const token=i=>'<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 46 46">'+glyph(i,23,23)+'</svg>';
 const validKey=a=>{need(Array.isArray(a)&&a.length>0&&a.length<=2048&&a.every(x=>typeof x==='string'&&x.length>0&&x.length<=160&&!/[\s<>]/.test(x))&&new Set(a).size===a.length,'Expected a vocabulary of distinct simple names or literal values.')};
 function layout(tree,key=null){
   need(Array.isArray(tree)&&tree.length,'A drawing needs at least one frame.');
   if(key)validKey(key);
   const build=(n,path)=>{
     if(typeof n==='string'){
       const i=key?key.indexOf(n):-1;
       need(!key||i>=0,'The key has no sign for '+n+'.');
       return {path,n,i,w:key?44:Math.max(32,Math.ceil(11*n.length)+16),h:key?44:32}
     }
     need(Array.isArray(n)&&own(shapes,n[0]),'Unrecognised visual operation.');
     const k=n[0],kids=n.slice(1).map((v,i)=>build(v,path.concat(i+1)));
     let w=0,h=0;
     if(k==='scope'){
       w=Math.max(...kids.map(t=>t.w),44)+60;h=12;
       for(const t of kids){t.x=44;t.y=h;h+=t.h+9}
       return {path,n,k,kids,w,h,px:12,py:17}
     }
     h=Math.max(32,...kids.map(t=>t.h))+16;w=12;
     const mid=infix.has(k);let px=12;
     if(!mid)w+=34;
     for(const [i,t] of kids.entries()){
       if(mid&&i===1){px=w+1;w+=34}
       t.x=w;t.y=(h-t.h)/2;w+=t.w+10
     }
     return {path,n,k,kids,w:w+2,h,px,py:(h-22)/2}
   };
   const nodes=tree.map((n,i)=>build(n,[i])),items=[],body=[];
   let y=12,width=Math.max(...nodes.map(t=>t.w),100)+24;
   function render(o,x,y,d){
     const {n,k,w,h,path}=o;
     items.push({path,x,y,w,h,k:k||null,n,px:k?x+o.px:null,py:k?y+o.py:null});
     if(!k){
       body.push(key?glyph(o.i,x+w/2,y+h/2):'<text x="'+(x+w/2)+'" y="'+(y+h/2)+'" font-family="DejaVu Sans Mono,monospace" font-size="17" font-weight="600" text-anchor="middle" dominant-baseline="central" fill="'+ink+'">'+encode(n)+'</text>');return
     }
     const c=colors(k),shade=c===orange?'#fff3e8':c===green?'#eaf5ee':c===purple?'#f4effa':'#edf4fb';
     body.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+(d?12:8)+'" fill="'+(d%2?'#fffefa':shade)+'" stroke="'+c+'" stroke-width="'+(d?1.4:1.8)+'"/>');
     body.push(motif(k,x+o.px,y+o.py));
     for(const child of o.kids)render(child,x+child.x,y+child.y,d+1)
   }
   for(const t of nodes){render(t,12,y,0);y+=t.h+12}
   const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+y+'" viewBox="0 0 '+width+' '+y+'">\n'+body.join('\n')+'\n</svg>';
   return {svg,items,width,height:y}
 }
 const draw=(t,key=null)=>layout(t,key).svg;
 // Restricted SVG reader. Decode primitive coordinates only. Never insert imported XML into the DOM.
 const attrs={svg:'xmlns viewBox width height',rect:'x y width height rx ry',polygon:'points',circle:'cx cy r',text:'x y font-size font-family font-weight text-anchor dominant-baseline'};
 const style=['fill','stroke','stroke-width'];
 function attributes(k,s){
   const a={},ok=attrs[k].split(' ').concat(style);let pos=0;
   const re=/\s+([A-Za-z-]+)\s*=\s*(?:"([^"<>]*)"|'([^'<>]*)')/gy;
   while(pos<s.length&&s.slice(pos).trim()){
     re.lastIndex=pos;const m=re.exec(s);need(m&&ok.includes(m[1])&&!own(a,m[1]),'Unsupported or repeated attribute in '+k+'. Use absolute primitive geometry.');
     const v=m[2]??m[3];need(!/[;&<>]/.test(v)&&!/url\s*\(/i.test(v),'External references are not allowed.');
     a[m[1]]=v;pos=re.lastIndex
   }
   return a
 }
 const num=s=>{need(typeof s==='string'&&/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)&&Math.abs(+s)<=5000000,'Use finite SVG coordinates.');return +s};
 const list=s=>{need(typeof s==='string'&&s.length<=2000,'Invalid coordinate list.');return s.trim().split(/[\s,]+/).map(num)};
 function scan(svg){
   need(typeof svg==='string'&&svg.length<=12000000,'Use a drawing up to 12 MB.');
   const source=svg.trim(),head=/^<svg(\s[^<>]*|)>/.exec(source);
   need(head&&source.endsWith('</svg>'),'Use an SVG of rectangles, polygons, circles and labels.');
   const root=attributes('svg',head[1]),nodes=[];
   need(!root.xmlns||root.xmlns==='http://www.w3.org/2000/svg','Unexpected SVG namespace.');
   for(const k of ['width','height'])if(root[k]!=null)need(num(root[k])>0,'A drawing must have a positive viewport.');
   let box=null;
   if(root.viewBox){
     const a=list(root.viewBox);need(a.length===4&&a[2]>0&&a[3]>0,'Invalid viewBox.');
     box={l:a[0],t:a[1],r:a[0]+a[2],b:a[1]+a[3]}
   }
   let pos=head[0].length;
   const re=/\s*(<(rect|circle|polygon)\b([^<>]*?)\/\s*>|<text\b([^<>]*)>([^<>]*)<\/text>)/gy;
   while(pos<source.length-6){
     re.lastIndex=pos;const m=re.exec(source);
     if(!m){need(!source.slice(pos,-6).trim(),'Unknown SVG content. Use only flat geometry without metadata, transforms or scripts.');break}
     need(nodes.length<60000,'Too many marks.');
     pos=re.lastIndex;
     const k=m[2]||'text',a=attributes(k,m[3]??m[4]),o={k,start:pos-m[1].length,end:pos,nodes:[]};
     if(a['font-size']!==undefined)need(num(a['font-size'])>0,'Invisible label.');
     if(['none','transparent'].includes(a.fill))need(a.stroke&&!['none','transparent'].includes(a.stroke)&&(!a['stroke-width']||num(a['stroke-width'])>0),'Invisible mark.');
     if(k==='polygon'){
       const p=list(a.points);need(p.length>=6&&p.length<=80&&p.length%2===0,'Malformed polygon.');
       o.pts=Array.from({length:p.length/2},(_,i)=>p.slice(2*i,2*i+2));Object.assign(o,bounds(o.pts));
       need(o.r>o.l&&o.b>o.t,'Polygon has zero area.')
     }else if(k==='circle'){
       const x=num(a.cx),y=num(a.cy),r=num(a.r);need(r>0,'Circle must have positive radius.');
       Object.assign(o,{l:x-r,r:x+r,t:y-r,b:y+r,rad:r})
     }else{
       const x=num(a.x),y=num(a.y);
       if(k==='text'){
         need(/^[a-zA-Z0-9_.$:+/-]{1,100}$/.test(m[5]),'A label holds one name or literal. Instructions are not allowed.');
         Object.assign(o,{l:x,t:y,r:x,b:y,value:m[5]})
       }else{
         const w=num(a.width),h=num(a.height);need(w>0&&h>0,'Frame must have positive size.');
         Object.assign(o,{l:x,t:y,r:x+w,b:y+h})
       }
     }
     if(box)need(o.l>=box.l&&o.r<=box.r&&o.t>=box.t&&o.b<=box.b,'A mark falls outside the viewBox.');
     o.x=(o.r+o.l)/2;o.y=(o.t+o.b)/2;nodes.push(o)
   }
   need(nodes.length,'No drawing.');return {source,nodes}
 }
 const contains=(a,b)=>a.l<b.l&&a.r>b.r&&a.t<b.t&&a.b>b.b;
 function partition(nodes){
   const top=[],open=[];
   nodes.sort((a,b)=>a.t-b.t||a.l-b.l);
   for(const o of nodes){
     let parent=null;
     for(let j=open.length-1;j>=0;j--){
       const a=open[j];if(a.b<o.t){open.splice(j,1);continue}
       if(o.l>a.r||o.r<a.l)continue;
       need(contains(a,o),'Touching or crossing frames. Separate the marks or enclose them completely.');
       if(!parent)parent=a
     }
     (parent?parent.nodes:top).push(o);
     if(o.k==='rect'||o.k==='circle')open.push(o);
     need(open.length<512,'Too many overlapping frames.')
   }
   need(top.every(t=>t.k==='rect'),'Every statement needs an outer rectangle.');
   for(let i=1;i<top.length;i++)need(top[i-1].b<top[i].t,'Separate the top-level statements vertically.');
   return top
 }
 const cores=glyphs.map(signature);
 function leaf(o,key){
   if(o.k==='text')return o.value;
   need(o.k==='circle'&&key,'This symbol needs its shared vocabulary key.');
   const core=o.nodes.filter(t=>t.k==='polygon'),dots=o.nodes.filter(t=>t.k==='circle');
   need(core.length===1&&dots.length+1===o.nodes.length,'Each ring needs one central shape and optional dots.');
   const v=core[0],i=cores.indexOf(signature(v.pts));
   need(i>=0&&Math.hypot(v.x-o.x,v.y-o.y)<o.rad*.15&&v.r-v.l<1.2*o.rad&&v.b-v.t<1.2*o.rad,'Unknown or displaced central sign.');
   let mask=0;
   for(const u of dots){
     const x=(u.x-o.x)/o.rad,y=(u.y-o.y)/o.rad;
     const j=satellites.findIndex(([a,b])=>Math.hypot(x-.75*a,y-.75*b)<.11);
     need(!u.nodes.length&&j!==-1&&u.rad<.2*o.rad&&!(mask&(1<<j)),'Ambiguous vocabulary mark.');mask|=1<<j
   }
   const value=key[i+mask*8];need(value!==undefined,'This shape has no entry in the selected key.');return value
 }
 function inspect(svg,key=null){
   if(key)validKey(key);
   const {source,nodes}=scan(svg),frames=partition(nodes),items=[];
   const rec=(o,path)=>{
     need(path.length<=130,'Too many levels of nesting.');
     const record={o,path};items.push(record);
     if(o.k!=='rect'){record.n=leaf(o,key);return record.n}
     const operators=o.nodes.filter(t=>t.k==='polygon'),args=o.nodes.filter(t=>t.k!=='polygon');
     need(operators.length===1,'Each frame needs precisely one operator polygon.');
     const op=operators[0],kind=code.get(signature(op.pts));
     need(kind,'Unrecognized operator silhouette.');const {k,flipped}=kind;
     if(k==='scope'){
       args.sort((a,b)=>a.y-b.y);need(args.length&&args.every((a,i)=>a.l>op.r&&(!i||a.t>args[i-1].b)),'A scope stacks its children vertically to the right of its mark.');
     }else{
       const all=[...o.nodes].sort((a,b)=>a.x-b.x);
       need(all.every((a,i)=>!i||all[i-1].r<a.l),'Ambiguous horizontal reading order.');
       args.sort((a,b)=>a.x-b.x);
       if(infix.has(k))need(args.length===2&&all[1]===op,'A binary connective belongs between two operands.');
       else need(all[0]===op,'The operator must precede its arguments.');
       if(k==='not')need(args.length===1,'A negation has one operand.');
       if(flipped)args.reverse()
     }
     Object.assign(record,{op,k,flipped});
     record.n=[k,...args.map((a,i)=>rec(a,path.concat(i+1)))];return record.n
   };
   const tree=frames.map((o,i)=>rec(o,[i]));return {tree,items,source}
 }
 const read=(svg,key=null)=>inspect(svg,key).tree;
 function reshape(svg,path,next,key=null){
   const {source,items}=inspect(svg,key),r=items.find(t=>t.path.join('.')===path.join('.'));
   need(r?.op,'Select an operator in the drawing.');
   const b=r.op;
   const shape=next==='turn'?(need(r.k==='implies','Select an implication arrow.'),r.flipped?shapes.implies:reflect(shapes.implies)):shapes[next];
   need(shape,'No shape for that operation.');
   const polygon='<polygon points="'+pts(shape.map(([a,v])=>[fraction(b.l+a*(b.r-b.l)/20),fraction(b.t+v*(b.b-b.t)/20)]))+'" fill="'+colors(next==='turn'?r.k:next)+'"/>';
   const output=source.slice(0,b.start)+polygon+source.slice(b.end);
   read(output,key);return output
 }
 const turn=(svg,path,key=null)=>reshape(svg,path,'turn',key);
 return Object.freeze({layout,draw,read,inspect,lexicon,icon,token,turn,reshape,ops:Object.freeze(Object.keys(shapes))})
})();

// Deliberately bounded metareasoning. No mutation of the accepted source.
// The trusted checks, evidence, priors, questions, decisions and context tree
// are held fixed. Every trial is a fresh evaluation of a single rule edit.
const Reflect10=(()=>{
 'use strict';
 const V=Verify, S=Syntax10, R=Recheck;
 const need=(b,m)=>{if(!b)throw Error(m)};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const sample=`lab Archive
agent Ada
agent Bo
coin Pass 3/4
coin Staff 1/2
cause Entry Pass | Staff
for Bo observe Closed !Staff
ask Access Entry
decide Visit Access ge 1/3

validate AccessRules
invariant Permit Entry -> Pass
invariant Supervision Entry -> Staff
for Ada expect Normal Access eq 3/8
for Bo expect Closure Access eq 0
possible Wait Staff & !Pass & !Entry
justify Trace Access`;
 const tie=`lab Access
agent Maia
coin Badge 1/2
coin Code 1/2
coin Escort 1/2
coin Permit 1/2
cause Enter (Badge & Code) | (Escort & Permit)
ask Admission Enter

validate Audit
expect Rate Admission eq 13/16
invariant Staff Escort & Permit -> Enter
invariant Members Badge & Code -> Enter
justify Explain Admission`;
 const threshold=`lab Wind
agent Ada
agent Bo
uniform Wind 0 10 mps
threshold Halt Wind gt 6
for Bo do Wind 6
ask Stop Halt

validate Trigger
for Ada expect Area Stop eq 2/5
for Bo expect Limit Stop eq 1
justify Trace Stop`;
 const vacuous=`lab Beacon
agent Jo
coin Power 1/2
coin Storm 1/2
cause Lit Power & Storm
observe Outage !Power
ask Lights Lit

validate Warning retained
invariant Trigger Storm & Power -> Lit
justify Trace Lights`;
 const label=(a,c)=>a+' / '+c.id;
 const val=x=>x===null?'?':typeof x==='boolean'?(x?'yes':'no'):String(x);
 const pop=(d,r)=>d.domain==='retained'?r.rows:r.all;
 const terms=c=>c.statement.replace(/^for \w+ /,'').split(' ').slice(2);
 const distinct=xs=>Array.from(new Set(xs));
 const names=x=>x.match(/[A-Za-z][A-Za-z_0-9]*/g)||[];
 const short=x=>x.length>90?x.slice(0,89)+'…':x;
 const limits=Object.freeze({variants:32,work:98304,atoms:8});
 function implicationWarnings(d){
   const list=[];
   for(const r of d.runs){
     const rows=pop(d,r);
     if(!rows.length)continue;
     for(const c of r.checks)if(c.op==='invariant'){
       const e=S.expression(terms(c).join(' '));
       if(!Array.isArray(e)||e[0]!=='implies')continue;
       const f=S.formula(e[1]),test=R.compile(f,r.events);
       if(!rows.some(x=>test(x.values))){
         const hidden=d.domain==='retained'&&r.all.some(x=>test(x.values));
         list.push({key:label(r.agent,c),message:label(r.agent,c)+' passes vacuously. '+short(f)+(hidden?' is excluded by observations.':' never holds in scope.')})
       }
     }
   }
   return list
 }
 // Search over unrestricted Boolean valuations. A clash here is independent
 // of the model's current probabilities, filtering and structural equations.
 function conflicts(r,diagnostics){
   const universals=[],existentials=[],atoms=new Set(),numbers=new Map(),out=[];
   for(const c of r.checks){
     const a=terms(c);
     if(['mean','expect'].includes(c.op)){
       const k=c.op+' '+a[0];
       if(!numbers.has(k))numbers.set(k,[]);
       numbers.get(k).push({id:c.id,op:a[1],x:R.read(a[2])});
       continue
     }
     if(!['invariant','possible','equivalent'].includes(c.op))continue;
     const i=a.indexOf('=='),lhs=(i<0?a:a.slice(0,i)).join(' '),rhs=i<0?null:a.slice(i+1).join(' ');
     for(const v of names(lhs+' '+(rhs||'')))atoms.add(v);
     const f=R.compile(lhs,r.events),g=rhs?R.compile(rhs,r.events):null;
     (c.op==='possible'?existentials:universals).push({id:c.id,test:g?v=>f(v)===g(v):f});
   }
   // One representative between successive thresholds suffices because all
   // predicates are scalar comparisons. Include the closed endpoints of [0,1].
   for(const [key,xs] of numbers){
     const probability=key.startsWith('expect ');
     const cuts=xs.map(x=>x.x).concat(probability?[R.read('0'),R.read('1')]:[])
       .sort((a,b)=>R.cmp('lt',a,b)?-1:R.cmp('gt',a,b)?1:0);
     const points=cuts.slice();
     for(let j=1;j<cuts.length;j++){
       const [a,b]=cuts[j-1],[c,d]=cuts[j];points.push([a*d+b*c,2n*b*d])
     }
     if(!probability){const [a,b]=cuts[0],[c,d]=cuts.at(-1);points.push([a-b,b],[c+d,d])}
     const unsat=group=>!points.some(p=>group.every(x=>R.cmp(x.op,p,x.x)));
     if(unsat(xs))out.push(minimal(xs,unsat).map(x=>x.id))
   }
   if(atoms.size>limits.atoms){
     diagnostics.push(r.agent+' / Logical conflict search skipped above '+limits.atoms+' check variables.');
   }else if(universals.length||existentials.length){
     const vars=[...atoms],worlds=Array.from({length:2**vars.length},(_,j)=>
       Object.fromEntries(vars.map((k,i)=>[k,!!(j&(1<<i))])));
     for(const item of universals.concat(existentials)){
       item.mask=0n;
       worlds.forEach((w,j)=>{if(item.test(w))item.mask|=1n<<BigInt(j)})
     }
     const all=(1n<<BigInt(worlds.length))-1n;
     const unsat=group=>!group.reduce((m,x)=>m&x.mask,all);
     if(unsat(universals))out.push(minimal(universals,unsat).map(x=>x.id));
     else for(const e of existentials){
       const group=universals.concat(e);
       if(unsat(group))out.push(minimal(group,unsat).map(x=>x.id))
     }
   }
   return out.map(ids=>({agent:r.agent,ids}))
 }
 function minimal(items,clashes){
   let group=items;
   for(const x of items){const rest=group.filter(y=>x!==y);if(clashes(rest))group=rest}
   return group
 }
 function diagnose(d){
   const diagnostics=[],warnings=[],vacuous=implicationWarnings(d),redundant=[],clashes=[];
   for(const r of d.runs){
     const who=r.agent+' / ';
     if(!r.checks.length)warnings.push(who+'No test covers this agent.');
     else if(r.checks.every(c=>c.op==='justify'))warnings.push(who+'Calculation checks alone cannot test the intended rule.');
     if(!r.all.length)warnings.push(who+'The structural rules admit no case.');
     else if(!r.rows.length)warnings.push(who+'The observations exclude every admissible case.');
     else if(r.queries.some(q=>q.p===null))warnings.push(who+'At least one question has zero eligible probability mass.');
     clashes.push(...conflicts(r,diagnostics));
     for(const c of r.checks)if(c.status!=='pass'){
       const w=c.witness;
       const evidence=w?' '+w.id+' · '+describe(w)+' · mass '+val(w.mass):'';
       diagnostics.push(label(r.agent,c)+' · '+c.status+'. '+c.message+evidence)
     }
   }
   if(d.mode==='ensemble'){
     for(const op of d.model.ops.filter(o=>o.k==='require')){
       if(d.model.all.every(r=>r.rejected.length!==1||r.rejected[0]!=='Constraint '+op.id)){
         redundant.push(op.id);
         diagnostics.push('Removing '+op.id+' alone would admit no new assignment under the other constraints.')
       }
     }
   }
   for(const c of clashes)warnings.push(c.agent+' / '+c.ids.join(' + ')+'. These checks cannot all pass on any nonempty population. Review their intended meanings.');
   for(const entry of vacuous)warnings.push(entry.message);
   return {warnings,diagnostics,conflicts:clashes,vacuous:vacuous.map(x=>x.key),redundant}
 }
 function describe(x){
   return Object.entries(x.ranges||{}).map(([k,v])=>k+' in '+v)
     .concat(Object.entries(x.values).map(([k,v])=>k+'='+val(v))).join(', ')
 }
 // Represent one edit by replacing a single operator in its original subtree.
 function* formulas(tree){
   if(!Array.isArray(tree))return;
   const [op,a,b]=tree;
   if(op==='implies')yield [['implies',b,a],'Reverse the implication.'];
   if(op==='and'||op==='or'){
     const next=op==='and'?'or':'and';
     yield [[next,a,b],'Change '+op.toUpperCase()+' to '+next.toUpperCase()+'.']
   }
   if(op==='not')yield [a,'Remove one negation.'];
   for(let i=1;i<tree.length;i++)for(const [branch,note] of formulas(tree[i])){
     const v=tree.slice();v[i]=branch;yield [v,note]
   }
 }
 function* edits(d){
   const rows=d.source.split('\n');
   for(const [i,before] of rows.entries()){
     const parts=before.split(' '),prefix=parts[0]==='for'?parts.splice(0,2):[];
     const [kind,name,...args]=parts;
     if(!(d.mode==='ensemble'?kind==='require':kind==='cause'||kind==='threshold'))continue;
     const make=(formula,note)=>({line:i+1,before,after:[...prefix,kind,name,formula].join(' '),note});
     if(kind==='threshold'){
       const [axis,comparison,cut]=args;
       const mirror={lt:'le',le:'lt',gt:'ge',ge:'gt',eq:'ne',ne:'eq'};
       for(const op of distinct([mirror[comparison],'lt','le','gt','ge','eq','ne']))if(op!==comparison)
         yield make([axis,op,cut].join(' '),'Compare the same measurement at the same cutoff with '+op+'.');
     }else{
       const tree=S.expression(args.join(' ')),seen=new Set();
       const variants=Array.isArray(tree)?formulas(tree):[[['not',tree],'Invert this literal.']];
       for(const [t,note] of variants){
         const key=JSON.stringify(t);
         if(seen.has(key)||same(t,tree))continue;
         seen.add(key);
         let v;
         try{v=S.formula(t)}catch{continue}
         yield make(v,note)
       }
     }
   }
 }
 function replace(d,x){
   const src=d.source.split('\n');
   need(src[x.line-1]===x.before,'The original rule has changed.');
   src[x.line-1]=x.after;
   const edited=V.parse(src.join('\n')+d.text.slice(d.source.length));
   need(edited.source===src.join('\n')&&same(edited.packet.checks,d.packet.checks)&&same(edited.packet.scope,d.packet.scope),'An edit would change another instruction.');
   return edited
 }
 function results(d){
   return d.runs.flatMap(r=>r.checks.map(c=>({name:label(r.agent,c),status:c.status})))
 }
 function changes(a,b){
   const delta=[];
   function update(k,x,y){if(x!==y)delta.push(k+' '+val(x)+' → '+val(y))}
   a.runs.forEach((r,j)=>{
     const q=b.runs[j],p=r.agent+' / ';
     update(p+'admissible',r.all.length,q.all.length);update(p+'retained',r.rows.length,q.rows.length);
     for(const x of Object.keys(r.mean))update(p+'mean '+x,r.mean[x],q.mean[x]);
     r.queries.forEach((t,i)=>update(p+t.id,t.p,q.queries[i].p));
     r.decisions.forEach((t,i)=>update(p+t.id,t.answer,q.decisions[i].answer))
   });
   if(a.mode==='ensemble')for(const x of a.model.vars)update('Belief '+x,a.model.beliefs[x],b.model.beliefs[x]);
   return delta
 }
 // The trial edits preserve the source variables and continuous cuts. Match
 // cells by source values and intervals, never by their enumeration order.
 function contrast(a,b,left,right,offer=()=>{}){
   for(const [i,r] of a.runs.entries()){
     const t=b.runs[i];
     if(a.mode==='ensemble'){
       const x=new Set(r.all.map(v=>v.id)),y=new Set(t.all.map(v=>v.id));
       const bit=a.model.all.find(v=>x.has(v.bits)!==y.has(v.bits))?.bits;
       if(bit)offer(r.agent,Object.fromEntries(r.events.map((k,j)=>[k,bit[j]==='1'])));
       if(bit)return r.agent+' / '+bit+' ('+r.events.join(', ')+'). '+(x.has(bit)?left:right)+' admits this world. '+(x.has(bit)?right:left)+' excludes it.';
       continue
     }
     const keys=r.graph.filter(e=>e.kind==='coin').map(e=>e.name).sort();
     const record=z=>({ranges:z.ranges,values:Object.fromEntries(keys.map(k=>[k,z.values[k]]))});
     const stamp=z=>JSON.stringify([keys.map(k=>z.values[k]),Object.keys(z.ranges).sort().map(k=>[k,z.ranges[k]])]);
     const rows=new Map(t.all.map(z=>[stamp(z),z]));
     for(const row of r.all){
       const z=rows.get(stamp(row));need(z,'Cannot align the trial cells.');
       const variable=r.events.find(k=>row.values[k]!==z.values[k]);
       if(variable)offer(r.agent,{...record(row).values,[variable]:row.values[variable]});
       if(variable)return r.agent+' / '+describe(record(row))+'. '+left+' gives '+variable+'='+val(row.values[variable])+'. '+right+' gives '+variable+'='+val(z.values[variable])+'.'
     }
   }
   return ''
 }
 // A proposed discriminating test is an experiment for the author to
 // consider. Neither predicted answer is assumed to describe reality.
 function discriminate(d,eligible,agent,values){
   const used=new Set(d.runs.flatMap(r=>r.checks.map(c=>c.id)));
   let id='Probe';while(used.has(id))id+='X';
   const formula=Object.entries(values).map(([k,v])=>(v?'':'!')+k).join(' & ');
   const line='for '+agent+' possible '+id+' '+formula;
   if(line.length>1024||id.length>28||!formula||d.packet.checks.length>=48)return null;
   const results=[];
   for(const item of eligible){
     const trial=replace(d,item);
     let test;
     try{test=V.edit(trial,{kind:'check',line})}catch{return null}
     const c=test.runs.find(r=>r.agent===agent).checks.find(c=>c.id===id);
     results.push({id:item.id,status:c.status})
   }
   return results[0].status!==results[1].status?{line,results}:null
 }
 function analyze(doc){
   const d=V.parse(doc.text);
   need(d.text===doc.text&&same(V.report(d),V.report(doc)),'Reopen the accepted source before analysis.');
   const findings=diagnose(d),base=results(d),candidates=[];
   const cells=d.model?d.model.all.length:d.runs.reduce((n,r)=>n+r.all.length,0);
   const limit=Math.min(limits.variants,Math.max(1,Math.floor(limits.work/cells)));
   let examined=0,truncated=false,skipped=0;
   for(const x of edits(d)){
     if(examined>=limit){truncated=true;break}
     examined++;
     let trial;
     try{trial=replace(d,x)}catch{skipped++;continue}
     const now=results(trial),gained=[],lost=[],remaining=[];
     now.forEach((z,i)=>{
       need(z.name===base[i].name,'The set of tests changed.');
       if(z.status==='pass'&&base[i].status!=='pass')gained.push(z.name);
       if(z.status!=='pass'&&base[i].status==='pass')lost.push(z.name);
       if(z.status!=='pass')remaining.push(z.name+' · '+z.status)
     });
     const vacuous=implicationWarnings(trial).map(z=>z.key);
     const safe=d.status!=='pass'&&trial.ok&&!vacuous.length&&!lost.length;
     const score=gained.length-lost.length;
     const witness=contrast(d,trial,'Current','Trial');
     const reason=lost.length?'Earlier checks regress.':vacuous.length?'An implication passes vacuously.':!trial.ok?'Some requirements remain unresolved.':d.ok?'The original already passes.':'All agents pass the protected tests.';
     candidates.push({...x,id:'R'+examined,status:trial.status,score,safe,gained,lost,remaining,vacuous,
       note:x.note+' '+reason,changes:changes(d,trial),witness})
   }
   candidates.sort((a,b)=>Number(b.safe)-Number(a.safe)||b.score-a.score||a.lost.length-b.lost.length||a.line-b.line||Number(a.id.slice(1))-Number(b.id.slice(1)));
   const eligible=candidates.filter(x=>x.safe),tied=eligible.length>1?eligible.map(x=>x.id):[];
   let distinguish='',probe=null;
   if(tied.length){
     const [a,b]=eligible;
     distinguish=contrast(replace(d,a),replace(d,b),a.id,b.id,(who,values)=>{probe=discriminate(d,eligible,who,values)})||a.id+' and '+b.id+' coincide on every enumerated case. Use additional evidence or an independent rule to choose.'
   }
   if(truncated)findings.warnings.push('Search stopped at the deterministic budget of '+limit+' single edits. Additional rules remain unexplored.');
   if(skipped)findings.warnings.push(skipped+' edits could not be fully rechecked. They are excluded.');
   const summary=findings.conflicts.length?'The checks themselves conflict. No rule change can satisfy all of them.':
     d.ok?findings.vacuous.length?'The model passes, but at least one implication has no triggering case.':'All current checks pass. No revision is proposed.':
     tied.length?tied.length+' alternatives pass. The existing tests cannot select a unique rule.':
     eligible.length?'One tested revision passes every check without a vacuous implication. Review the changed cases.':
     !examined?'No editable rule found. Check the assumptions, evidence and test coverage.':'No tested single edit resolves every check without vacuity.';
   return {source:d.text,status:d.status,summary,...findings,examined,limit,skipped,truncated,tied,distinguish,probe,candidates}
 }
 function select(d,report,id,adopt){
   need(report&&report.source===d.text,'The review is stale. Analyze the current model again.');
   const fresh=analyze(d);
   need(same(fresh,report),'The review has changed. Analyze again.');
   const x=fresh.candidates.find(c=>c.id===id);
   need(x,'Choose one of the tested edits.');
   if(adopt)need(x.safe,'Only a fully rechecked improvement with no vacuous implication can be adopted.');
   const result=replace(d,x);
   if(adopt)need(result.ok,'The final recheck failed.');
   return result
 }
 return Object.freeze({sample,tie,threshold,vacuous,limits,analyze,preview:(d,r,id)=>select(d,r,id,false),apply:(d,r,id)=>select(d,r,id,true)})
})();

// Meeting point of the parsers. Geometry10 can be detached from the rest of Pari.
const Mirror10=(()=>{
 'use strict';
 const G=Geometry10,S=Syntax10,V=Verify,R=Reflect10;
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const need=(b,m)=>{if(!b)throw Error(m)};
 const copy=x=>JSON.parse(JSON.stringify(x));
 const gate=V.edit(V.parse(V.gate),{kind:'reverse'}).text;
 function difference(a,b,path=[]){
   if(a===b)return null;
   if(Array.isArray(a)&&Array.isArray(b)){
     for(let i=0;i<Math.max(a.length,b.length);i++){const v=difference(a[i],b[i],path.concat(i));if(v)return v}
     return null
   }
   return {path,source:a??null,drawing:b??null}
 }
 function compare(text,svg,key=null){
   const a=S.parse(text),b=G.read(svg,key),first=difference(a,b),x=S.resolve(a),y=S.resolve(b);
   const results=d=>d.runs.map(r=>[r.agent,r.queries.map(q=>[q.id,q.p]),r.decisions.map(z=>[z.id,z.answer]),r.checks.map(c=>[c.id,c.status])]);
   return {same:!first,first,resultsAgree:same(results(x),results(y)),source:x.status,drawing:y.status}
 }
 function proof(text){
   const tree=S.parse(text),a=S.resolve(tree),vocab=G.lexicon(tree);
   const paths=[null];if(vocab.length<=2048)paths.push(vocab);
   const readings=paths.map(key=>{
     const svg=G.draw(tree,key),raw=G.read(svg,key),b=S.resolve(raw);
     need(same(tree,raw)&&same(V.report(a),V.report(b)),'The two readings gave different models or outcomes.');
     const regenerated=G.draw(S.parse(b.text),key);
     need(svg===regenerated,'The geometry did not regenerate.');
     const count=x=>(x.match(/<(?:rect|circle|polygon|text)\b/g)||[]).length;
     return {mode:key?'symbols':'labels',marks:count(svg),frames:svg.split('<rect ').length-1,labels:svg.split('<text ').length-1}
   });
   return {name:a.name,format:'Pari 0.10 comparison',clauses:tree.length,entries:vocab.length,readings,status:a.status,roundTrip:true}
 }
 function update(d,path,edit,key=null){
   const a=S.parse(d.text),k=a[path[0]]?.[0];
   need(['cause','threshold','require','if','for'].includes(k)&&path[0]<a.findIndex(t=>t[0]==='validate'),'Choose a rule above validate.');
   if(k==='for')need(['cause','threshold'].includes(a[path[0]][2][0]),'Choose a local mechanism.');
   const svg=G.reshape(G.draw(a,key),path,edit,key),b=G.read(svg,key);
   const out=S.resolve(b);
   const protectedPart=t=>t.slice(t.findIndex(q=>q[0]==='validate'));
   need(same(protectedPart(a),protectedPart(b)),'Check lock failed.');
   return out
 }
 function approval(d,review,id){
   const after=R.apply(d,review,id);
   need(same(after.packet.checks,d.packet.checks)&&same(after.packet.scope,d.packet.scope),'Check lock failed.');
   const tree=S.parse(after.text),recovered=S.resolve(G.read(G.draw(tree)));
   need(same(tree,S.parse(recovered.text))&&same(V.report(recovered),V.report(S.resolve(tree)))&&recovered.ok,'The revised model failed its diagram check.');
   return recovered
 }
 function receipt(d,review,id){
   const after=approval(d,review,id);
   return {format:'Pari 0.10 decision',source:d.text,review,id,accepted:after.text,comparison:proof(after.text),before:V.report(d),after:V.report(after)}
 }
 function replay(raw){
   const q=typeof raw==='string'?JSON.parse(raw):raw;
   need(q&&q.format==='Pari 0.10 decision','Expected a decision report.');
   const d=V.parse(q.source);
   need(same(receipt(d,q.review,q.id),q),'The submitted decision does not replay.');
   return V.parse(q.accepted)
 }
 // A small sketch can start with a single event. Each gesture encloses, turns
 // or connects visible geometry. Read the finished frame before using it.
 function sketch(form,move){
   let f=copy(form);
   const leaf=x=>{need(typeof x==='string'&&/^[a-zA-Z][a-zA-Z_0-9]{0,27}$/.test(x),'Select an event.');return x};
   if(move.kind==='start')f=leaf(move.event);
   else if(move.kind==='not')f=['not',f];
   else if(move.kind==='swap'){need(Array.isArray(f)&&f.length===3,'Connect two operands first.');f=[f[0],f[2],f[1]]}
   else if(move.kind==='turn'){
     need(f?.[0]==='implies','Connect two events with an arrow first.');
     f=G.read(G.turn(G.draw([f]),[0]))[0]
   }else{
     need(['and','or','implies'].includes(move.kind),'Unknown gesture.');
     const next=move.negative?['not',leaf(move.event)]:leaf(move.event);
     f=[move.kind,f,next]
   }
   const framed=G.draw([['invariant','Sketch',f]]),v=G.read(framed)[0][2];
   S.formula(v);return v
 }
 function add(d,f,mode,id){
   need(['possible','invariant','cause'].includes(mode),'Choose a check or mechanism.');
   need(/^[a-zA-Z][a-zA-Z0-9_]{0,27}$/.test(id),'Give the new clause a simple name.');
   const t=S.parse(d.text),pos=mode==='cause'?t.findIndex(c=>c[0]==='validate'):t.length;
   if(mode==='cause')need(d.mode==='lab','Use a Lab for new mechanisms.');
   t.splice(pos,0,[mode,id,f]);return S.resolve(G.read(G.draw(t)))
 }
 return Object.freeze({gate,compare,proof,update,approval,receipt,replay,sketch,add})
})();

const Demo11=(()=>{
 'use strict';
 const access=`lab Access
agent Ada
coin Badge 1/2
coin Trained 1/2
coin Suspended 1/4
coin Morning 1/2
coin Escort 1/2
cause Front Badge & Trained & !Suspended & Morning
cause Back Badge & Trained & !Suspended & !Morning
cause Archive Badge & Trained & !Suspended & Escort
cause Solo Badge & Trained & !Suspended & !Escort
ask Eligible Badge & Trained & !Suspended
ask InMorning Badge & Trained & !Suspended given Morning
ask InArchive Archive

validate DoorPolicy
invariant FrontGate Front -> Badge
invariant NoSuspension Archive -> !Suspended
possible CanEnter Front & !Escort
expect Rate Eligible eq 3/16
expect Chance InArchive eq 3/32
justify Trace Eligible`;
 const routes=`lab Signals
agent Ari
coin Permit 1/2
coin Override 1/4
coin Storm 1/3
coin North 1/2
coin South 1/2
coin West 1/2
coin East 1/2
coin Centre 1/2
cause N North & (Permit | Override) & !Storm
cause S South & (Permit | Override) & !Storm
cause W West & (Permit | Override) & !Storm
cause E East & (Permit | Override) & !Storm
cause C Centre & (Permit | Override) & !Storm
ask First N
ask Double N & S
ask Either N | W

validate Signals
invariant Protected N -> !Storm
possible SouthAlone S & !N
expect Two Double eq 5/48
justify Trace First`;
 const transfer=`lab Islands
agent Kim
coin Permit 1/2
coin Override 1/3
coin Storm 1/4
coin Reef 1/2
coin Headland 1/2
coin Cove 1/2
cause Near Reef & (Permit | Override) & !Storm
cause Far Headland & (Permit | Override) & !Storm
cause Inlet Cove & (Permit | Override) & !Storm
ask Trip Near & Far
ask Passage Inlet

validate Channels
expect Joint Trip eq 1/8
invariant Wind Far -> !Storm
justify Trace Trip`;
 const pair=`lab Rehearsal
agent Jo
coin Badge 1/2
coin Trained 1/2
coin Suspended 1/4
coin Power 3/4
coin Fault 1/5
coin Spare 1/2
coin Early 1/2
cause Keys Badge & Trained & !Suspended & Early
cause Entry Badge & Trained & !Suspended & !Early
ask Person Badge & Trained & !Suspended
ask Later Badge & Trained & !Suspended given !Early
cause Main (Power | Spare) & !Fault & Early
cause Late (Power | Spare) & !Fault & !Early
ask Stage (Power | Spare) & !Fault
ask Ready (Power | Spare) & !Fault given Early

validate Studio
expect Availability Stage eq 7/10
expect Access Person eq 3/16
invariant Protected Main -> !Fault
possible Lights Late & Entry`;
 const short=`lab Short
agent Ada
coin Rain 1/3
coin Cold 1/2
ask Both Rain & Cold
ask Still Rain & Cold given Cold

validate Small
expect Rate Both eq 1/6
justify Conditional Still`;
 const none=`lab Unique
agent Ada
coin Rain 1/3
coin Wind 1/2
ask Any Rain | Wind

validate Small
invariant Repetition (Rain | Wind) -> (Rain | Wind)
expect Rate Any eq 2/3`;
 const fail=access.replace('lab Access','lab Contradiction').replace('expect Rate Eligible eq 3/16','invariant TooStrong Front -> Escort');
 return Object.freeze({access,routes,transfer,pair,short,none,fail});
})();

// Frequent subtrees of a Pari 0.10 model. A definition is a one-step,
// capture-free abbreviation. Reconstruct the precise ordered tree on expansion.
const Mine11=(()=>{
 'use strict';
 const S=Syntax10;
 const limits=Object.freeze({params:4,candidates:64,selected:8,definitions:64,pairs:8192,perShape:128,patterns:2048});
 const need=(p,s)=>{if(!p)throw Error(s)};
 const isName=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(s);
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const seq=(a,b)=>a<b?-1:a>b?1:0;
 const names=new Set([...S.ops,'define','concept','use','end','in','given','extends']);
 const letters={not:'!',and:'&',or:'|',implies:'>'};
 const copy=a=>Array.isArray(a)?a.map(copy):a;
 function size(n){
   if(typeof n==='string')return 1;
   need(Array.isArray(n),'An operator or a name is required.');
   let c=0;for(const x of n)c+=size(x);
   return c
 }
 function vocabulary(tree){
   const seen=new Set(names);
   let count=0;
   function visit(n,d){
     need(++count<=200000&&d<=122,'The model is too large or deep.');
     if(typeof n==='string'){seen.add(n);if(n.startsWith('$'))seen.add(n.slice(1));return}
     need(Array.isArray(n),'Malformed model tree.');
     for(const child of n)visit(child,d+1)
   }
   visit(tree,0);return seen
 }
 function fresh(stem,used){
   const base=stem.slice(0,10);let name=base,i=1;
   while(used.has(name)){const suffix=String(++i);name=base.slice(0,10-suffix.length)+suffix}
   used.add(name);return name
 }
 // Return actual paths in the complete tree, independently of how lines were spelt.
 function positions(tree){
   need(Array.isArray(tree),'Pass an array of clauses.');
   const roots=[];let enabled=tree[0]?.[0]!=='context';
   for(let i=0;i<tree.length;i++){
     const row=tree[i];need(Array.isArray(row),'Expected a model clause.');
     if(row[0]==='validate')break;
     if(row[0]==='ensemble')enabled=true;
     if(!enabled)continue;
     const local=row[0]==='for',r=local?row[2]:row,k=r[0];
     if(!['cause','observe','ask','query','require','sense','report'].includes(k))continue;
     const j=k==='report'?3:2,p=local?[i,2,j]:[i,j];
     if(['ask','query'].includes(k)&&Array.isArray(r[j])&&r[j][0]==='given'){
       roots.push(p.concat(1),p.concat(2))
     }else roots.push(p)
   }
   return roots
 }
 const at=(t,p)=>p.reduce((a,i)=>a[i],t);
 const set=(t,p,v)=>{at(t,p.slice(0,-1))[p.at(-1)]=v};
 function index(tree){
   const used=vocabulary(tree),roots=positions(tree),groups=new Map();
   let sites=0;
   function visit(n,path){
     if(typeof n==='string'){need(isName(n),'Expected an event.');return {shape:'*',leaves:[n]}}
     need(Array.isArray(n)&&Object.hasOwn(letters,n[0])&&n.length===(n[0]==='not'?2:3),'Expected a Boolean expression.');
     const parts=n.slice(1).map((c,i)=>visit(c,path.concat(i+1)));
     const shape=letters[n[0]]+parts.map(t=>t.shape).join(''),leaves=parts.flatMap(t=>t.leaves);
     const item={shape,leaves,n,path};sites++;
     if(!groups.has(shape))groups.set(shape,[]);
     groups.get(shape).push(item);return item
   }
   for(const p of roots)visit(at(tree,p),p);
   return {used,groups,sites,roots,before:size(tree)}
 }
 function label(body,params){
   // Ordered lexical initials and short connective hints. Use spare
   // positions in left-to-right rounds, keeping up to three characters.
   const pieces=[],leaves=[];
   function take(n){
     if(typeof n==='string'){
       const i=params.indexOf(n);
       const word=i<0?n[0].toUpperCase()+n.slice(1,3):'XYZW'[i];
       leaves.push({word,at:pieces.length});pieces.push(word[0]);return
     }
     if(n[0]==='not'){pieces.push('No');take(n[1]);return}
     take(n[1]);pieces.push(({and:'',or:'Or',implies:'To'})[n[0]]);take(n[2])
   }
   take(body);
   let room=10-pieces.join('').length;
   if(room<0){
     const prefix=({and:'Both',or:'Any',implies:'Then',not:'Not'})[body[0]];
     return prefix+leaves.map(x=>x.word[0]).join('').slice(0,10-prefix.length)
   }
   for(let i=1;i<3;i++)for(const {word,at} of leaves)if(room&&word[i]){pieces[at]+=word[i];room--}
   return pieces.join('')
 }
 // Generalize across columns with the exact same sequence of connectives.
 // A constant column remains fixed. Varying columns with the same vector
 // share one formal parameter, so e.g. (X & !Y) | X retains both Xs.
 function generalize(examples,params){
   const bindings=new Map();let i=0;
   const visit=n=>{
     if(Array.isArray(n))return [n[0],...n.slice(1).map(visit)];
     const pos=i++;
     if(examples.every(t=>t.leaves[pos]===n))return n;
     const column=examples.map(t=>t.leaves[pos]).join(',');
     if(!bindings.has(column))bindings.set(column,params[bindings.size]);
     return bindings.get(column)
   };
   const body=visit(examples[0].n);
   if(!bindings.size||bindings.size>limits.params)return null;
   return {params:params.slice(0,bindings.size),body}
 }
 function validate(definitions){
   need(Array.isArray(definitions)&&definitions.length<=limits.definitions,'Use a flat list of up to 64 concepts.');
   const byName=new Map();
   for(const d of definitions){
     need(d&&isName(d.name)&&!names.has(d.name)&&!byName.has(d.name),'Choose distinct concept names outside the operator vocabulary.');
     byName.set(d.name,d)
   }
   for(const {body,params} of definitions){
     need(Array.isArray(params)&&params.length<=limits.params&&new Set(params).size===params.length&&params.every(p=>isName(p)&&!names.has(p)&&!byName.has(p)),'A concept needs distinct formal parameters.');
     need(Array.isArray(body),'Concepts must define a compound expression.');
     S.formula(body);
     const seen=new Set();
     function visit(n){
       if(Array.isArray(n)){for(let i=1;i<n.length;i++)visit(n[i]);return}
       need(!byName.has(n),'Definitions cannot refer to themselves or another concept.');
       seen.add(n)
     }
     visit(body);need(params.every(p=>seen.has(p)),'An unused formal parameter is ambiguous.')
   }
   return byName
 }
 function pattern(body){
   const leaves=[];
   function v(n){if(typeof n==='string'){leaves.push(n);return '*'}return letters[n[0]]+n.slice(1).map(v).join('')}
   return {shape:v(body),leaves}
 }
 function matchSites(idx,def,group=null){
   const {body,params}=def,{shape,leaves}=pattern(body);
   const slots=leaves.map(x=>params.indexOf(x)),uses=[],tuples=new Set(),lines=new Set();
   for(const x of group||idx.groups.get(shape)||[]){
     const args=Array(params.length);
     let ok=true;
     for(let j=0;j<leaves.length;j++){
       const k=slots[j],actual=x.leaves[j];
       if(k<0?actual!==leaves[j]:args[k]!==undefined&&args[k]!==actual){ok=false;break}
       if(k>=0)args[k]=actual
     }
     if(ok){uses.push({path:x.path.slice(),args});tuples.add(args.join(','));lines.add(x.path[0])}
   }
   if(!uses.length)return null;
   const support=uses.length,callCost=params.length?2+params.length:1,definitionCost=2+params.length+shape.length;
   const gain=support*(shape.length-callCost)-definitionCost;
   return {name:def.name,params:params.slice(),body:copy(body),kind:params.length?'template':'exact',uses,support,
     distinct:tuples.size,clauses:lines.size,gain,before:idx.before,after:idx.before-gain,size:shape.length,definitionCost,callCost}
 }
 function match(tree,definition){
   validate([definition]);const idx=index(tree);
   need(!idx.used.has(definition.name),'A concept name collides with the target vocabulary.');
   return matchSites(idx,definition)
 }
 const order=(a,b)=>b.gain-a.gain||b.clauses-a.clauses||b.support-a.support||a.params.length-b.params.length||
   b.size-a.size||seq(JSON.stringify(a.body),JSON.stringify(b.body));
 function analyze(tree){
   const idx=index(tree),used=new Set(idx.used),params=Array.from({length:limits.params},(_,i)=>fresh('Arg'+(i+1),used));
   let pairs=0,patterns=0,truncated=false,sites=idx.sites;
   const found=[],eligible=[...idx.groups.values()].filter(g=>g.length>=2)
     .sort((a,b)=>b.length*(b[0].shape.length-1)-a.length*(a[0].shape.length-1));
   for(const group of eligible){
     const exact=new Map();
     for(const x of group){
       const k=x.leaves.join(',');if(!exact.has(k))exact.set(k,[]);exact.get(k).push(x)
     }
     for(const sub of exact.values())if(sub.length>=2){
       if(patterns>=limits.patterns){truncated=true;break}
       patterns++;found.push(matchSites(idx,{params:[],body:sub[0].n},sub))
     }
     if(exact.size<2)continue;
     const unique=Array.from(exact.values(),g=>g[0]);
     const tried=new Set();
     function propose(x){
       if(!x)return;
       const id=JSON.stringify(x.body);if(tried.has(id))return;
       tried.add(id);
       if(patterns>=limits.patterns){truncated=true;return}
       patterns++;
       const c=matchSites(idx,x,group);
       if(c&&c.distinct>1)found.push(c)
     }
     propose(generalize(unique,params));
     let n=0;
     // Short gaps first spread the deterministic pair budget over the corpus.
     if(unique.length>2)outer:for(let gap=1;gap<unique.length;gap++)for(let j=gap;j<unique.length;j++){
       if(pairs>=limits.pairs||patterns>=limits.patterns||n>=limits.perShape){truncated=true;break outer}
       pairs++;n++;propose(generalize([unique[j-gap],unique[j]],params))
     }
   }
   found.sort(order);
   const candidates=found.slice(0,limits.candidates);
   for(const c of candidates)c.name=fresh(label(c.body,c.params),used);
   return {candidates,diagnostics:{clauses:new Set(idx.roots.map(p=>p[0])).size,sites,pairs,patterns,returned:candidates.length,
     truncated:truncated||found.length>limits.candidates,limits}}
 }
 function discover(tree){return analyze(tree).candidates}
 // A parent and a child cannot both be folded. Track every selected
 // path and all its prefixes to avoid quadratic pairwise comparisons.
 function occupancy(){
   const nodes=new Set(),parents=new Set();
   const clash=uses=>uses.some(({path})=>{
     if(parents.has(path.join('.')))return true;
     let k='';
     for(const j of path){k+=k?'.'+j:String(j);if(nodes.has(k))return true}
     return false
   });
   const add=uses=>{for(const {path} of uses){
     let k='';for(const j of path){k+=k?'.'+j:String(j);parents.add(k)}
     nodes.add(k)
   }};
   return {clash,add}
 }
 function select(candidates){
   const out=[],occupied=occupancy();
   for(const c of candidates.slice().sort(order)){
     if(c.gain<=0||occupied.clash(c.uses))continue;
     out.push(c);occupied.add(c.uses);if(out.length===limits.selected)break
   }
   return out
 }
 function fold(tree,candidateOrArray){
   const defs=Array.isArray(candidateOrArray)?candidateOrArray:[candidateOrArray];
   validate(defs);const idx=index(tree),out=copy(tree),occupied=occupancy();
   for(const d of defs){
     need(!idx.used.has(d.name),'Use a concept name outside the model vocabulary.');
     const c=matchSites(idx,d);
     need(c&&same(c.uses,d.uses),'The concept occurrences have changed. Discover or match again.');
     need(!occupied.clash(c.uses),'These concepts would cover overlapping subexpressions.');
     for(const {path,args} of c.uses)set(out,path,d.params.length?['use',d.name,...args]:d.name);
     occupied.add(c.uses)
   }
   need(same(expand(out,defs),tree),'Expansion failed the structural identity check.');
   return out
 }
 function expand(tree,defs){
   const byName=validate(defs);vocabulary(tree);const roots=positions(tree);
   const result=copy(tree);
   function invoke(d,args){
     need(d&&args.length===d.params.length&&args.every(x=>isName(x)&&!byName.has(x)),'Unknown concept, bad arguments or wrong call arity.');
     const sub=n=>{
       if(Array.isArray(n))return [n[0],...n.slice(1).map(sub)];
       const index=d.params.indexOf(n);
       return index<0?n:args[index]
     };
     return sub(d.body)
   }
   function walk(n){
     if(typeof n==='string')return byName.has(n)?invoke(byName.get(n),[]):n;
     need(Array.isArray(n),'Unknown expression node.');
     if(n[0]==='use'){
       need(n.length>=3,'Nullary concepts are bare names.');return invoke(byName.get(n[1]),n.slice(2))
     }
     need(Object.hasOwn(letters,n[0])&&n.length===(n[0]==='not'?2:3),'Invalid formula in the abbreviated model.');
     return [n[0],...n.slice(1).map(walk)]
   }
   for(const p of roots){
     const f=walk(at(result,p));S.formula(f);set(result,p,f)
   }
   function untouched(n){
     if(typeof n==='string'){need(!byName.has(n)&&!(n[0]==='$'&&byName.has(n.slice(1))),'Concept name collides with a declaration, a protected check or an unsupported context.');return}
     need(n[0]!=='use','A concept call falls outside an eligible expression.');
     n.forEach(untouched)
   }
   untouched(result);return result
 }
 return Object.freeze({limits,discover,analyze,match,fold,expand,select,size,positions});
})();

// Prediction is a separate, data-dependent experiment. A definition and its
// expansion have identical values. A learner limited to one split may benefit
// when it can test a whole learned concept in that split.
const Predict11=(()=>{
 'use strict';
 const limits=Object.freeze({rows:2048,columns:20,candidates:64,bindings:16,bytes:160000});
 const need=(v,m)=>{if(!v)throw Error(m)};
 const name=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(s);
 const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 const header='split,Badge,Trained,Suspended,outcome';
 function fixture(mode){
   const rows=[header];
   for(let rep=0;rep<4;rep++)for(let b=0;b<8;b++){
     const x=b>>2,y=(b>>1)&1,z=b&1,part=rep===3?'test':'train';
     const label=mode==='tie'||mode==='shift'&&part==='test'?x:Number(x&&y&&!z);
     rows.push([part,x,y,z,label].join(','))
   }
   return rows.join('\n')
 }
 // Route demonstrations reserve odd-parity rows to ensure the complete
 // input tuples are disjoint. The rule for the first route produces labels.
 function routeFixture(names){
   const labels=names.concat(['Permit','Override','Storm']);
   const lines=[['split',...labels,'outcome'].join(',')];
   for(let i=0;i<2**labels.length;i++){
     const v=labels.map((_,j)=>(i>>j)&1),[permit,override,storm]=v.slice(-3);
     const outcome=Number(!!(v[0]&&(permit||override)&&!storm));
     lines.push([v.reduce((a,b)=>a^b)?'test':'train',...v,outcome].join(','))
   }
   return lines.join('\n')
 }
 function parse(csv){
   need(typeof csv==='string'&&csv.length<=limits.bytes,'Use a plain CSV under 160,001 characters.');
   const rows=csv.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n');
   need(rows.length>=3&&rows.length<=limits.rows+1,'Use a header and 2–2,048 data rows.');
   const fields=s=>s.split(',').map(x=>x.trim());
   const labels=fields(rows.shift()),features=labels.slice(1,-1);
   need(labels[0]==='split'&&labels.at(-1)==='outcome','Use split as the first column and outcome as the last.');
   need(features.length>=1&&features.length<=limits.columns&&features.every(name),'Use 1–20 simple feature names of up to 28 characters.');
   need(new Set(labels).size===labels.length,'Use unique column names. Reserve split and outcome.');
   const train=[],test=[];
   rows.forEach((s,j)=>{
     const line=j+2,c=fields(s),part=c.shift();
     need(c.length===features.length+1,'Row '+line+' has the wrong number of columns.');
     need(part==='train'||part==='test','Row '+line+' must start with train or test.');
     need(c.every(x=>x==='0'||x==='1'),'Row '+line+' needs 0 or 1 in every feature and outcome column.');
     const y=+c.pop(),v=Object.fromEntries(features.map((k,i)=>[k,c[i]==='1']));
     (part==='train'?train:test).push({line,v,y})
   });
   need(train.length&&test.length,'Give at least one training row and one held-out row.');
   return {features,train,test}
 }
 // Brier totals are compared as rational numbers, including all tie breaks.
 const add=([a,b],[c,d])=>[a*d+b*c,b*d],mean=([a,b],n)=>[a,b*BigInt(n)];
 const less=([a,b],[c,d])=>a*d<b*c;
 const numeric=([a,b])=>Number(a)/Number(b);
 function exact([a,b]){
   let g=a<0n?-a:a,t=b;while(t)[g,t]=[t,g%t];
   return b===g?String(a/g):String(a/g)+'/'+String(b/g)
 }
 function loss(n,k,x,y){
   // n checks, k positive. The probability x/y uses training counts only.
   const p=BigInt(x),q=BigInt(y);return [BigInt(k)*(q-p)**2n+BigInt(n-k)*p*p,q*q]
 }
 const kinds=['and','or','implies','not'];
 function sensors(candidate,features){
   const {name:id,params,body,uses}=candidate;
   need(name(id)&&Array.isArray(params)&&params.length<=4&&params.every(name)&&new Set(params).size===params.length,'Invalid name or concept parameters.');
   need(Array.isArray(uses)&&uses.length<=195000,'Supply a list of concept uses.');
   const refs=new Set();let size=0;
   function check(t){
     need(++size<=96,'Concept formula exceeds 96 nodes.');
     if(name(t)){refs.add(t);return}
     need(Array.isArray(t)&&kinds.includes(t[0])&&t.length===(t[0]==='not'?2:3),'Malformed concept body.');
     t.slice(1).forEach(check)
   }
   check(body);
   need(params.every(x=>refs.has(x)),'Unused concept parameter.');
   const seen=new Set(),columns=[],missing=new Set();let omitted=0;
   for(const use of params.length?uses:[{args:[]}]){
     const args=use?.args;
     need(Array.isArray(args)&&args.length===params.length&&args.every(name),'Invalid concept binding for '+id+'.');
     const sig=args.join(',');if(seen.has(sig))continue;seen.add(sig);
     const replace=x=>params.includes(x)?args[params.indexOf(x)]:x;
     const leaves=Array.from(refs,replace),miss=leaves.filter(x=>!features.includes(x));
     if(miss.length){for(const x of miss)if(missing.size<10)missing.add(x);continue}
     if(columns.length>=limits.bindings){omitted++;continue}
     const substitute=e=>typeof e==='string'?replace(e):[e[0],...e.slice(1).map(substitute)];
     const expression=Syntax10.formula(substitute(body));
     // First path interprets the body inside an argument environment.
     // Second path substitutes all arguments, prints the expansion and
     // evaluates it independently with the older postfix checker.
     const env=new Map(params.map((p,i)=>[p,args[i]]));
     const compile=t=>{
       if(typeof t==='string'){const k=env.get(t)??t;return v=>v[k]}
       const a=compile(t[1]);if(t[0]==='not')return v=>!a(v);
       const b=compile(t[2]);return t[0]==='and'?v=>a(v)&&b(v):t[0]==='or'?v=>a(v)||b(v):v=>!a(v)||b(v)
     };
     const f=compile(body),expanded=Recheck.compile(expression,features);
     columns.push({label:id+(params.length?'('+sig+')':''),expression,concept:id,read:f,expanded})
   }
   const reasons=[];
   if(missing.size)reasons.push('Some bindings need other inputs ('+Array.from(missing).join(', ')+').');
   if(omitted)reasons.push('Only the first '+limits.bindings+' usable bindings were tested. '+omitted+' more were not evaluated.');
   if(!columns.length&&!reasons.length)reasons.push('No concrete binding was supplied.');
   return {name:id,columns,reason:reasons.join(' ')}
 }
 function leaf(rows){
   const n=rows.length,k=rows.reduce((s,r)=>s+r.y,0);
   need(n>0,'Empty training branch.');
   return {n,k,total:loss(n,k,k+1,n+2)}
 }
 function divide(rows,f){
   const a=[],b=[];for(const r of rows)(f.read(r.v)?b:a).push(r);return [a,b]
 }
 function branch(f,a,b){return {f,a,b,total:add(a.total,b.total)}}
 // Strict comparisons prioritize the prior-only estimate, then original
 // features in column order, then proposed concepts in their given order.
 function stump(rows,columns,start=leaf(rows)){
   let best=start;
   for(const f of columns){
     const [a,b]=divide(rows,f);if(!a.length||!b.length)continue;
     const model=branch(f,leaf(a),leaf(b));
     if(less(model.total,best.total))best=model
   }
   return best
 }
 function two(rows,primitives,initial){
   let best=initial;
   for(const x of primitives){
     const [a,b]=divide(rows,x);if(!a.length||!b.length)continue;
     const choices=primitives.filter(y=>y!==x);
     const trial=branch(x,stump(a,choices),stump(b,choices));
     if(less(trial.total,best.total))best=trial
   }
   return best
 }
 function choice(m,expanded){
   return m.f?(expanded?m.f.expression:m.f.label):'Prior only'
 }
 function score(m,train,test,expanded=false){
   // Score only after every model has been selected. Reconstruct all leaf
   // counts from training assignments routed via separately expanded formulas.
   const rows=train.concat(test),seen=new Map(),sums=new Map(),intervals=[];
   let errors=0,holdSum=0,fitSum=0,total=[0n,1n];
   const forecasts=[];
   for(const [i,r] of rows.entries()){
     let z=m;
     while(z.f){
       const direct=z.f.read(r.v),value=z.f.expanded(r.v);
       need(direct===value,'The expanded prediction differs from its concept.');
       z=(expanded?value:direct)?z.b:z.a
     }
     const fit=i<train.length,table=fit?seen:sums;
     if(!table.has(z))table.set(z,[0,0]);
     const counts=table.get(z);counts[0]++;counts[1]+=r.y;
     const p=(z.k+1)/(z.n+2);
     if(fit)fitSum+=(p-r.y)**2;
     else{
       holdSum+=(p-r.y)**2;errors+=Number((p>=0.5)!==!!r.y);
       forecasts.push(p)
     }
   }
   function trace(z,path){
     if(z.f){trace(z.a,path.concat('!'+choice(z,expanded)));trace(z.b,path.concat(choice(z,expanded)));return}
     need(same(seen.get(z),[z.n,z.k]),'Training leaf count mismatch.');
     const [n,k]=sums.get(z)||[0,0];
     total=add(total,loss(n,k,z.k+1,z.n+2));
     intervals.push({path,train:z.n,positive:z.k,test:n,probability:exact([BigInt(z.k+1),BigInt(z.n+2)])})
   }
   trace(m,[]);
   need(Math.abs(numeric(total)-holdSum)<1e-8&&Math.abs(numeric(m.total)-fitSum)<1e-8,'Independent Brier totals disagree.');
   const b=mean(total,test.length),f=mean(m.total,train.length);
   const brief={feature:choice(m,expanded),concept:expanded?null:(m.f?.concept||null),brier:numeric(b),exact:exact(b),errors,trainBrier:numeric(f),trainExact:exact(f),leaves:intervals};
   return {brief,forecasts,b}
 }
 function effect(a,b,available=true){
   if(!available)return {gain:null,gainExact:null,status:'unavailable'};
   const [x,y]=a.b,[u,v]=b.b,g=[x*v-y*u,v*y];
   return {gain:numeric(g),gainExact:exact(g),status:g[0]>0n?'improved':g[0]<0n?'worse':'tie'}
 }
 function evaluate(csv,candidates){
   need(Array.isArray(candidates)&&candidates.length<=limits.candidates,'Use up to 64 candidate definitions.');
   need(new Set(candidates.map(c=>c.name)).size===candidates.length,'Duplicate candidate name.');
   const {features,train,test}=parse(csv);
   const primitives=features.map(label=>({label,expression:label,read:v=>v[label],expanded:v=>v[label]}));
   const pool=candidates.map(c=>sensors(c,features)),extra=pool.flatMap(c=>c.columns);
   // Only training rows are passed to the fit routines. In
   // particular, never sort candidate definitions by their held-out gain.
   const baseline=stump(train,primitives),tree=two(train,primitives,baseline);
   const trials=pool.map(c=>c.columns.length?stump(train,c.columns,baseline):null);
   let winner=baseline;
   for(const m of trials)if(m&&less(m.total,winner.total))winner=m;
   const warnings=[];
   if(!extra.length)warnings.push('No proposed concept has a complete input binding in this table.');
   if(pool.some(c=>c.reason))warnings.push('Some candidate bindings were unavailable or outside the search budget. Inspect the candidate details.');
   if(test.length<8)warnings.push('Fewer than eight test rows. Results may be particularly unstable.');
   const pattern=r=>features.map(k=>r.v[k]?'1':'0').join('');
   const known=new Set(train.map(pattern)),repeat=test.filter(r=>known.has(pattern(r))).length;
   if(repeat)warnings.push(repeat+' of '+test.length+' test rows repeat training input combinations. This is not a test solely on new combinations.');
   if(train.every(r=>train[0].y===r.y))warnings.push('Training outcomes are constant.');
   for(const f of extra)for(const r of train.concat(test))need(f.read(r.v)===f.expanded(r.v),'Concept truth does not match its expansion.');
   const base=score(baseline,train,test),opt=score(winner,train,test),raw=score(winner,train,test,true),strong=score(tree,train,test);
   need(same(opt.forecasts,raw.forecasts)&&opt.brief.exact===raw.brief.exact,'Expansion changed a forecast.');
   const results=trials.map((model,i)=>{
     const q=pool[i],r=model?score(model,train,test):null;
     return {name:q.name,usable:!!r,reason:q.reason,bindings:q.columns.length,model:r?.brief||null,...effect(base,r,!!r)}
   });
   const predictions=test.map((r,i)=>({line:r.line,actual:r.y,baseline:base.forecasts[i],augmented:opt.forecasts[i],tree:strong.forecasts[i],expanded:raw.forecasts[i]}));
   return {train:train.length,test:test.length,features,repeat,baseline:base.brief,augmented:opt.brief,tree:strong.brief,expanded:raw.brief,
     ...effect(base,opt,extra.length>0),candidates:results,predictions,verified:true,warnings}
 }
 function replay(csv,candidates,report){
   try{return same(evaluate(csv,candidates),typeof report==='string'?JSON.parse(report):report)}catch{return false}
 }
 return Object.freeze({evaluate,parse,replay,limits,sample:fixture('sample'),shift:fixture('shift'),tie:fixture('tie'),
   routes:routeFixture(['North','South','West','East','Centre']),
   transfer:routeFixture(['Reef','Headland','Cove']),
   short:['split,Rain,Cold,outcome',...['train','train','train','test'].flatMap(x=>['0,0,0','0,1,0','1,0,0','1,1,1'].map(row=>x+','+row))].join('\n')})
})();

// Wordless concept bindings. The primitive reader is an independent extension
// of the 0.10 geometric grammar. A connector inside a rosette denotes a
// newly created concept. A call encloses that sign and its ordered inputs.
// Pure geometry. This closure does not call the text parser, the evaluator or a document cache.
// Outlines group by spatial containment. A polygon names a connective and its orientation.
// Leaf labels are ordinary vocabulary entries. A separate shape lexicon can replace every label.
const Glyph11=(()=>{
 'use strict';
 const need=(ok,msg)=>{if(!ok)throw Error(msg)};
 const infix=new Set('implies and or given lt le gt ge eq ne'.split(' '));
 const ink='#163d38',green='#006b59',blue='#25598c',purple='#714b93',orange='#a04423';
 const families=[
  'lab context roles frame type object allow scope at',
  'agent prior sample send trust withdraw take say edge',
  'uniform threshold coin cause observe do decide chance confidence',
  'ask query ensemble vary mass sense independent report require',
  'validate invariant possible equivalent expect mean justify for when',
  'if plan belief happens absent deny',
  'not and or implies given lt le eq ne ge gt'
 ].map(s=>s.split(' '));
 const own=(x,k)=>Object.hasOwn(x,k);
 const shapes=Object.create(null),paint=Object.create(null);
 // Six silhouettes with a different inner edge for each member of the family.
 const crown=[
 [[0,5],[5,0],[15,0],[20,5]],[[0,5],[10,0],[20,5]],
 [[0,0],[7,0],[10,5],[13,0],[20,0]],[[0,0],[20,0],[15,5],[20,10]],
 [[0,0],[6,4],[10,0],[14,4],[20,0]],[[0,0],[20,0],[20,5],[14,5],[14,9],[20,9]]
 ];
 const base=[
 [[20,20],[0,20]],[[20,15],[10,20],[0,15]],[[20,20],[13,20],[10,13],[7,20],[0,20]],
 [[20,20],[0,12]],[[20,15],[15,20],[5,20],[0,15]],
 [[20,20],[13,20],[13,12],[7,12],[7,20],[0,20]],[[20,12],[0,20]],
 [[20,20],[10,14],[0,20]],[[20,20],[0,20],[0,15],[6,15],[6,11],[0,11]]
 ];
 const put=(k,p)=>{shapes[k]=p};
 families.forEach((arr,i)=>arr.forEach((k,j)=>{
   if(i<6)put(k,crown[i].concat(base[j]));
   paint[k]=[blue,purple,green,blue,orange,purple,green][i]
 }));
 const p=(k,n)=>put(k,n.match(/\d+,\d+/g).map(x=>x.split(',').map(Number)));
 // A directed arrow is the same connective facing either way.
 p('implies','0,7 11,7 11,0 20,10 11,20 11,13 0,13');
 p('not','0,0 20,0 20,20 14,20 14,6 0,6');
 p('and','0,20 8,0 12,0 20,20 14,20 10,10 6,20');
 p('or','0,0 6,0 10,10 14,0 20,0 12,20 8,20');
 p('given','0,0 15,0 15,12 20,12 10,20 0,12 5,12 5,5 0,5');
 p('lt','0,10 20,0 20,6 11,10 20,14 20,20');
 p('eq','0,0 20,0 20,6 4,6 4,14 20,14 20,20 0,20');
 p('ne','0,2 12,2 13,0 18,0 17,2 20,2 20,7 15,7 12,13 20,13 20,18 10,18 9,20 4,20 5,18 0,18 0,13 7,13 10,7 0,7');
 p('le','0,7 20,0 20,5 11,8 20,11 20,14 4,14 4,16 20,16 20,20 0,20');
 const reflect=z=>z.map(([x,y])=>[20-x,y]);
 put('gt',reflect(shapes.lt));put('ge',reflect(shapes.le));
 p('invariant','0,0 5,0 8,8 12,8 15,0 20,0 12,20 8,20');
 p('possible','0,0 20,0 20,20 0,20 0,16 15,16 15,12 5,12 5,8 15,8 15,4 0,4');
 p('equivalent','0,0 20,0 20,4 3,4 3,8 20,8 20,12 3,12 3,16 20,16 20,20 0,20');
 p('validate','0,10 4,6 8,11 16,0 20,4 8,20');
 p('require','0,0 5,0 5,8 20,8 20,12 5,12 5,20 0,20');
 p('cause','0,0 9,0 20,10 9,20 0,20 11,10');
 p('observe','0,10 6,2 10,0 14,2 20,10 14,18 10,20 6,18');
 p('do','0,0 20,0 20,6 13,6 13,20 7,20 7,6 0,6');
 p('agent','0,20 2,14 7,11 4,7 4,3 8,0 12,0 16,3 16,7 13,11 18,14 20,20');
 p('send','0,0 20,10 0,20 4,12 13,10 4,8');
 p('ask','0,4 5,0 15,0 20,4 20,9 13,13 13,20 7,20 7,10 14,7 14,5 6,5 6,8 0,8');
 p('for','0,0 20,0 20,4 5,4 5,16 20,16 20,20 0,20 0,13 2,10 0,7');
 p('scope','0,0 20,0 20,5 5,5 5,15 20,15 20,20 0,20');
 p('plan','0,0 20,0 15,6 20,12 4,12 4,20 0,20');
 p('belief','0,10 5,5 5,0 15,0 15,5 20,10 10,20');
 p('define','0,0 8,0 10,3 12,0 20,0 20,17 13,17 10,20 7,17 0,17 0,5 3,5 3,14 7,14 7,4 0,4');
 paint.define='#734c92';
 paint.apply='#734c92';
 const colors=k=>paint[k]||green;
 const bounds=pts=>{const x=pts.map(p=>p[0]),y=pts.map(p=>p[1]);return {l:Math.min(...x),r:Math.max(...x),t:Math.min(...y),b:Math.max(...y)}};
 function signature(pts){
   const {l,r,t,b}=bounds(pts);need(r>l&&b>t,'Flat polygon.');
   const a=pts.map(([x,y])=>[Math.round((x-l)*20/(r-l)),Math.round((y-t)*20/(b-t))].join(','));
   if(a[0]===a.at(-1))a.pop();
   return [a,a.slice().reverse()].flatMap(v=>v.map((_,i)=>v.slice(i).concat(v.slice(0,i)).join(' '))).sort()[0]
 }
 const code=new Map();
 function index(k,pts,flipped=false){
   const s=signature(pts);need(!code.has(s),'Duplicated silhouette '+k+' and '+code.get(s)?.k);code.set(s,{k,flipped})
 }
 for(const [k,pts] of Object.entries(shapes))index(k,pts);
 index('implies',reflect(shapes.implies),true);
 const encode=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const pts=a=>a.map(v=>v.join(',')).join(' ');
 function motif(k,x,y,size=22,c=colors(k)){
   need(own(shapes,k),'Unknown figure '+k);
   return '<polygon points="'+pts(shapes[k].map(([u,v])=>[x+u*size/20,y+v*size/20]))+'" fill="'+c+'"/>'
 }
 function lexicon(tree){
   const vocab=new Set();
   const walk=n=>typeof n==='string'?vocab.add(n):n.slice(1).forEach(walk);
   tree.forEach(walk);return Array.from(vocab)
 }
 const glyphs=[[[0,0],[20,0],[20,20],[0,20]],[[0,10],[10,0],[20,10],[10,20]],[[0,20],[10,0],[20,20]],[[0,0],[10,20],[20,0]],[[0,0],[20,10],[0,20]],[[0,10],[20,0],[20,20]],[[0,7],[7,7],[7,0],[13,0],[13,7],[20,7],[20,13],[13,13],[13,20],[7,20],[7,13],[0,13]],[[0,0],[20,0],[12,10],[20,20],[0,20],[8,10]]];
 const satellites=[[0,-1],[.707,-.707],[1,0],[.707,.707],[0,1],[-.707,.707],[-1,0],[-.707,-.707]];
 const point=(x,y,r,fill,stroke)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.6"/>';
 const fraction=n=>Math.round(n*1000)/1000;
 function glyph(i,x,y){
   need(i>=0&&i<2048,'Use a key of up to 2,048 distinct vocabulary entries.');
   let s=point(x,y,20,'#fffefa',blue)+'<polygon points="'+pts(glyphs[i%8].map(([a,b])=>[x+(a-10)*.75,y+(b-10)*.75]))+'" fill="'+blue+'"/>';
   const mask=Math.floor(i/8);
   for(let k=0;k<8;k++)if(mask&(1<<k)){
     const [u,v]=satellites[k];s+=point(fraction(x+15*u),fraction(y+15*v),2.1,orange,orange)
   }
   return s
 }
 const validKey=a=>{need(Array.isArray(a)&&a.length>0&&a.length<=2048&&a.every(x=>typeof x==='string'&&x.length>0&&x.length<=160&&!/[\s<>]/.test(x))&&new Set(a).size===a.length,'Expected a vocabulary of distinct simple names or literal values.')};
 const rgb={and:'#066756',or:'#345e9b',not:'#9e432b',implies:'#71488c'};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const id=n=>typeof n==='string'&&/^[a-zA-Z][a-zA-Z_0-9]{0,27}$/.test(n);
 const simple=d=>({name:d.name,params:d.params,body:d.body});
 const fm=(u,v)=>[fraction(u),fraction(v)];
 const poly=(arr,c)=>'<polygon points="'+pts(arr)+'" fill="'+c+'"/>';
 // The inner connective gives the outermost operation, lobes summarise
 // formula size, and one extra satellite is drawn for each parameter.
 // Lobe depths and the starting compass bearing give a repeatable identity.
 function design(d){
   const roots=[],leaves=new Set();let count=0;
   function visit(t){
     need(++count<=96,'A concept formula has at most 96 nodes.');
     if(typeof t==='string'){need(id(t),'Expected an event or parameter.');leaves.add(t);return}
     need(Array.isArray(t)&&own(rgb,t[0])&&t.length===(t[0]==='not'?2:3),'Use a flat Boolean concept definition.');
     roots.push(t[0]);t.slice(1).forEach(visit)
   }
   need(d&&id(d.name)&&Array.isArray(d.params)&&d.params.length<=4&&d.params.every(id)&&new Set(d.params).size===d.params.length,'Use a name with at most four distinct parameters.');
   visit(d.body);
   need(roots.length&&d.params.every(t=>leaves.has(t)),'A concept needs a connective and a use of every parameter.');
   const root=roots[0],lobes=Math.min(8,roots.length+3);
   let stamp=47;
   const spelling=JSON.stringify([d.params,d.body,d.name]);
   for(let i=0;i<spelling.length;i++)stamp=(stamp*137+spelling.charCodeAt(i)+i)%2147483647;
   const start=stamp%8;
   const petals=[],tau=2*Math.PI;
   let n=Math.floor(stamp/8);
   for(let j=0;j<lobes;j++){
      const shape=n%5;n=Math.floor(n/5);
      const notch=[.51,.58,.47,.55,.50][shape];
      const arch=[.71,.69,.72,.64,.66][shape];
      const spread=[.17,.24,.105,.19,.11][shape];
      for(const [a,r] of [[-.5,notch],[-spread,arch-.025],[0,arch],[spread,arch-.025]]){
        const angle=tau*(j+a)/lobes;
        petals.push([Math.round(100*r*Math.sin(angle))/100,Math.round(-100*r*Math.cos(angle))/100])
      }
   }
   return {root,petals,start,arity:d.params.length,leaves}
 }
 function signatureOf(s){
   const curve=s.petals.map(([x,y])=>Math.round(100*x)+','+Math.round(100*y));
   const path=[curve,curve.slice().reverse()].flatMap(arr=>arr.map((_,i)=>arr.slice(i).concat(arr.slice(0,i)).join(' '))).sort()[0];
   return s.root+' '+s.start+' '+s.arity+' '+path
 }
 function library(defs){
   need(Array.isArray(defs)&&defs.length<=8,'Use at most eight definitions.');
   const names=new Map(),signed=new Map();
   for(const d of defs){
     const s=design(d);
     need(!names.has(d.name),'Duplicate concept name.');
     names.set(d.name,{...simple(d),seal:s});
   }
   for(const [name,d] of [...names.entries()].sort((a,b)=>a[0]<b[0]?-1:1)){
     for(const key of d.seal.leaves)need(!names.has(key),'Use primitive events, not another concept, in a definition.');
     while(signed.has(signatureOf(d.seal)))d.seal.start=(d.seal.start+1)%8;
     signed.set(signatureOf(d.seal),d)
   }
   return {names,signed}
 }
 function mark(s,x,y,r=21){
   const c=rgb[s.root],scale=([u,v])=>fm(x+r*u,y+r*v);
   let art=point(x,y,r,'#fffefa',c);
   art+=poly(s.petals.map(scale),c);
   art+=poly(shapes[s.root].map(([a,b])=>scale([(a-10)*.030,(b-10)*.030])),'#fffefa');
   for(let i=0;i<=s.arity;i++){
     const [u,v]=satellites[(s.start+i)%8];
     const [a,b]=scale([u*.835,v*.835]);
     art+=point(a,b,1.35,c,c)
   }
   return art
 }
 function decipher(o,core,dots){
   need(dots.length&&dots.length<=5&&o.nodes.length===dots.length+2,'Invalid satellite count on a concept.');
   const pos=v=>[(v.x-o.x)/o.rad,(v.y-o.y)/o.rad];
   const centered=v=>Math.hypot(...pos(v))<.09;
   core.sort((a,b)=>(a.r-a.l)-(b.r-b.l));
   const [inside,outer]=core;
   const root=code.get(signature(inside.pts));
   need(root&&own(rgb,root.k)&&!root.flipped&&centered(inside)&&Math.abs((inside.r-inside.l)/o.rad-.60)<.025&&Math.abs((inside.b-inside.t)/o.rad-.60)<.025,'Unknown center of a concept sign.');
   const petals=outer.pts.map(([x,y])=>[(x-o.x)/o.rad,(y-o.y)/o.rad]);
   if(same(petals[0],petals.at(-1)))petals.pop();
   need(petals.length>=16&&petals.length<=32&&!(petals.length%4)&&petals.every(v=>Math.hypot(...v)<.75),'Malformed concept rosette.');
   const seen=new Set();
   for(const dot of dots){
     const [x,y]=pos(dot);
     const k=satellites.findIndex(([u,v])=>Math.hypot(x-.835*u,y-.835*v)<.065);
     need(!dot.nodes.length&&dot.rad<o.rad*.15&&k>=0&&!seen.has(k),'Misplaced or extra concept satellite.');seen.add(k)
   }
   const start=Array.from(seen).find(n=>!seen.has((n+7)%8));
   need(start!==undefined&&dots.every((_,i)=>seen.has((start+i)%8)),'A concept needs one consecutive arc of satellites.');
   return {ink:signatureOf({root:root.k,petals,start,arity:dots.length-1})}
 }

 function layout(tree,key=null){
   need(Array.isArray(tree)&&tree.length,'A drawing needs at least one frame.');
   if(key)validKey(key);
   const build=(n,path)=>{
     if(n?.seal)return {path,n,w:46,h:46};
     if(typeof n==='string'){
       const i=key?key.indexOf(n):-1;
       need(!key||i>=0,'The key has no sign for '+n+'.');
       return {path,n,i,w:key?44:Math.max(32,Math.ceil(11*n.length)+16),h:key?44:32}
     }
     need(Array.isArray(n)&&(own(shapes,n[0])||n[0]==='apply'),'Unrecognised visual operation.');
     const k=n[0],kids=n.slice(1).map((v,i)=>build(v,path.concat(i+1)));
     let w=0,h=0;
     if(k==='scope'){
       w=Math.max(...kids.map(t=>t.w),44)+60;h=12;
       for(const t of kids){t.x=44;t.y=h;h+=t.h+9}
       return {path,n,k,kids,w,h,px:12,py:17}
     }
     h=Math.max(32,...kids.map(t=>t.h))+16;w=12;
     const mid=infix.has(k);let px=12;
     if(!mid&&k!=='apply')w+=34;
     for(const [i,t] of kids.entries()){
       if(mid&&i===1){px=w+1;w+=34}
       t.x=w;t.y=(h-t.h)/2;w+=t.w+10
     }
     return {path,n,k,kids,w:w+2,h,px,py:(h-22)/2}
   };
   const nodes=tree.map((n,i)=>build(n,[i])),items=[],body=[];
   let y=12,width=Math.max(...nodes.map(t=>t.w),100)+24;
   function render(o,x,y,d){
     const {n,k,w,h,path}=o;
     items.push({path,x,y,w,h,k:k||null,n,px:k?x+o.px:null,py:k?y+o.py:null});
     if(n?.seal){body.push(mark(n.seal,x+w/2,y+h/2));return}
     if(!k){
       body.push(key?glyph(o.i,x+w/2,y+h/2):'<text x="'+(x+w/2)+'" y="'+(y+h/2)+'" font-family="DejaVu Sans Mono,monospace" font-size="17" font-weight="600" text-anchor="middle" dominant-baseline="central" fill="'+ink+'">'+encode(n)+'</text>');return
     }
     const c=colors(k),shade=c===orange?'#fff3e8':c===green?'#eaf5ee':c===purple?'#f4effa':'#edf4fb';
     body.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+(d?12:8)+'" fill="'+(d%2?'#fffefa':shade)+'" stroke="'+c+'" stroke-width="'+(d?1.4:1.8)+'"/>');
     if(k!=='apply')body.push(motif(k,x+o.px,y+o.py));
     for(const child of o.kids)render(child,x+child.x,y+child.y,d+1)
   }
   for(const t of nodes){render(t,12,y,0);y+=t.h+12}
   const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+y+'" viewBox="0 0 '+width+' '+y+'">\n'+body.join('\n')+'\n</svg>';
   return {svg,items,width,height:y}
 }

 // Restricted SVG reader. Decode primitive coordinates only. Never insert imported XML into the DOM.
 const attrs={svg:'xmlns viewBox width height',rect:'x y width height rx ry',polygon:'points',circle:'cx cy r',text:'x y font-size font-family font-weight text-anchor dominant-baseline'};
 const style=['fill','stroke','stroke-width'];
 function attributes(k,s){
   const a={},ok=attrs[k].split(' ').concat(style);let pos=0;
   const re=/\s+([A-Za-z-]+)\s*=\s*(?:"([^"<>]*)"|'([^'<>]*)')/gy;
   while(pos<s.length&&s.slice(pos).trim()){
     re.lastIndex=pos;const m=re.exec(s);need(m&&ok.includes(m[1])&&!own(a,m[1]),'Unsupported or repeated attribute in '+k+'. Use absolute primitive geometry.');
     const v=m[2]??m[3];need(!/[;&<>]/.test(v)&&!/url\s*\(/i.test(v),'External references are not allowed.');
     a[m[1]]=v;pos=re.lastIndex
   }
   return a
 }
 const num=s=>{need(typeof s==='string'&&/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)&&Math.abs(+s)<=5000000,'Use finite SVG coordinates.');return +s};
 const list=s=>{need(typeof s==='string'&&s.length<=2000,'Invalid coordinate list.');return s.trim().split(/[\s,]+/).map(num)};
 function scan(svg){
   need(typeof svg==='string'&&svg.length<=12000000,'Use a drawing up to 12 MB.');
   const source=svg.trim(),head=/^<svg(\s[^<>]*|)>/.exec(source);
   need(head&&source.endsWith('</svg>'),'Use an SVG of rectangles, polygons, circles and labels.');
   const root=attributes('svg',head[1]),nodes=[];
   need(!root.xmlns||root.xmlns==='http://www.w3.org/2000/svg','Unexpected SVG namespace.');
   for(const k of ['width','height'])if(root[k]!=null)need(num(root[k])>0,'A drawing must have a positive viewport.');
   let box=null;
   if(root.viewBox){
     const a=list(root.viewBox);need(a.length===4&&a[2]>0&&a[3]>0,'Invalid viewBox.');
     box={l:a[0],t:a[1],r:a[0]+a[2],b:a[1]+a[3]}
   }
   let pos=head[0].length;
   const re=/\s*(<(rect|circle|polygon)\b([^<>]*?)\/\s*>|<text\b([^<>]*)>([^<>]*)<\/text>)/gy;
   while(pos<source.length-6){
     re.lastIndex=pos;const m=re.exec(source);
     if(!m){need(!source.slice(pos,-6).trim(),'Unknown SVG content. Use only flat geometry without metadata, transforms or scripts.');break}
     need(nodes.length<60000,'Too many marks.');
     pos=re.lastIndex;
     const k=m[2]||'text',a=attributes(k,m[3]??m[4]),o={k,start:pos-m[1].length,end:pos,nodes:[]};
     if(a['font-size']!==undefined)need(num(a['font-size'])>0,'Invisible label.');
     if(['none','transparent'].includes(a.fill))need(a.stroke&&!['none','transparent'].includes(a.stroke)&&(!a['stroke-width']||num(a['stroke-width'])>0),'Invisible mark.');
     if(k==='polygon'){
       const p=list(a.points);need(p.length>=6&&p.length<=80&&p.length%2===0,'Malformed polygon.');
       o.pts=Array.from({length:p.length/2},(_,i)=>p.slice(2*i,2*i+2));Object.assign(o,bounds(o.pts));
       need(o.r>o.l&&o.b>o.t,'Polygon has zero area.')
     }else if(k==='circle'){
       const x=num(a.cx),y=num(a.cy),r=num(a.r);need(r>0,'Circle must have positive radius.');
       Object.assign(o,{l:x-r,r:x+r,t:y-r,b:y+r,rad:r})
     }else{
       const x=num(a.x),y=num(a.y);
       if(k==='text'){
         need(/^[a-zA-Z0-9_.$:+/-]{1,100}$/.test(m[5]),'A label holds one name or literal. Instructions are not allowed.');
         Object.assign(o,{l:x,t:y,r:x,b:y,value:m[5]})
       }else{
         const w=num(a.width),h=num(a.height);need(w>0&&h>0,'Frame must have positive size.');
         Object.assign(o,{l:x,t:y,r:x+w,b:y+h})
       }
     }
     if(box)need(o.l>=box.l&&o.r<=box.r&&o.t>=box.t&&o.b<=box.b,'A mark falls outside the viewBox.');
     o.x=(o.r+o.l)/2;o.y=(o.t+o.b)/2;nodes.push(o)
   }
   need(nodes.length,'No drawing.');return {source,nodes}
 }
 const contains=(a,b)=>a.l<b.l&&a.r>b.r&&a.t<b.t&&a.b>b.b;
 function partition(nodes){
   const top=[],open=[];
   nodes.sort((a,b)=>a.t-b.t||a.l-b.l);
   for(const o of nodes){
     let parent=null;
     for(let j=open.length-1;j>=0;j--){
       const a=open[j];if(a.b<o.t){open.splice(j,1);continue}
       if(o.l>a.r||o.r<a.l)continue;
       need(contains(a,o),'Touching or crossing frames. Separate the marks or enclose them completely.');
       if(!parent)parent=a
     }
     (parent?parent.nodes:top).push(o);
     if(o.k==='rect'||(o.k==='circle'&&parent?.k!=='circle'))open.push(o);
     need(open.length<512,'Too many overlapping frames.')
   }
   need(top.every(t=>t.k==='rect'),'Every statement needs an outer rectangle.');
   for(let i=1;i<top.length;i++)need(top[i-1].b<top[i].t,'Separate the top-level statements vertically.');
   return top
 }
 const cores=glyphs.map(signature);
 function leaf(o,key){
   if(o.k==='text')return o.value;
   need(o.k==='circle','Expected an operand.');
   const core=o.nodes.filter(t=>t.k==='polygon'),dots=o.nodes.filter(t=>t.k==='circle');
   if(core.length===2)return decipher(o,core,dots);
   need(key,'This symbol needs its shared vocabulary key.');
   need(core.length===1&&dots.length+1===o.nodes.length,'Each ring needs one central shape and optional dots.');
   const v=core[0],i=cores.indexOf(signature(v.pts));
   need(i>=0&&Math.hypot(v.x-o.x,v.y-o.y)<o.rad*.15&&v.r-v.l<1.2*o.rad&&v.b-v.t<1.2*o.rad,'Unknown or displaced central sign.');
   let mask=0;
   for(const u of dots){
     const x=(u.x-o.x)/o.rad,y=(u.y-o.y)/o.rad;
     const j=satellites.findIndex(([a,b])=>Math.hypot(x-.75*a,y-.75*b)<.11);
     need(!u.nodes.length&&j!==-1&&u.rad<.2*o.rad&&!(mask&(1<<j)),'Ambiguous vocabulary mark.');mask|=1<<j
   }
   const value=key[i+mask*8];need(value!==undefined,'This shape has no entry in the selected key.');return value
 }
 function inspect(svg,key=null){
   if(key)validKey(key);
   const {source,nodes}=scan(svg),frames=partition(nodes),items=[];
   const rec=(o,path)=>{
     need(path.length<=130,'Too many levels of nesting.');
     const record={o,path};items.push(record);
     if(o.k!=='rect'){record.n=leaf(o,key);return record.n}
     const operators=o.nodes.filter(t=>t.k==='polygon'),args=o.nodes.filter(t=>t.k!=='polygon');
     need(operators.length<=1,'Each frame needs at most one operator polygon.');
     const op=operators[0],kind=op?code.get(signature(op.pts)):{k:'apply'};
     need(kind,'Unrecognized operator silhouette.');const {k,flipped}=kind;
     if(k==='scope'){
       args.sort((a,b)=>a.y-b.y);need(args.length&&args.every((a,i)=>a.l>op.r&&(!i||a.t>args[i-1].b)),'A scope stacks its children vertically to the right of its mark.');
     }else{
       const all=[...o.nodes].sort((a,b)=>a.x-b.x);
       need(all.every((a,i)=>!i||all[i-1].r<a.l),'Ambiguous horizontal reading order.');
       args.sort((a,b)=>a.x-b.x);
       if(infix.has(k))need(args.length===2&&all[1]===op,'A binary connective belongs between two operands.');
       else if(k!=='apply')need(all[0]===op,'The operator must precede its arguments.');
       if(k==='not')need(args.length===1,'A negation has one operand.');
       if(flipped)args.reverse()
     }
     Object.assign(record,{op,k,flipped});
     record.n=[k,...args.map((a,i)=>rec(a,path.concat(i+1)))];return record.n
   };
   const tree=frames.map((o,i)=>rec(o,[i]));return {tree,items,source}
 }
 const header=d=>['define',{seal:d.seal},d.name,...d.params,d.body];
 function rewrite(tree,names){
   need(Array.isArray(tree),'Expected a clause list.');
   const map=(n,depth=0)=>{
     need(depth<=125,'Too many levels of nesting.');
     if(typeof n==='string'){
       const d=names.get(n);if(!d)return n;
       need(!d.params.length,'An abstraction requires arguments.');return {seal:d.seal}
     }
     need(Array.isArray(n)&&n.length,'Expected a geometric expression.');
     if(n[0]==='use'){
       const d=names.get(n[1]);
       need(d&&d.params.length&&n.length===d.params.length+2&&n.slice(2).every(e=>id(e)&&!names.has(e)),'Unknown concept or wrong number of primitive arguments.');
       return ['apply',{seal:d.seal},...n.slice(2)]
     }
     need(n[0]!=='define'&&n[0]!=='apply','Reserved geometric frame.');
     return [n[0],...n.slice(1).map(t=>map(t,depth+1))]
   };
   return tree.map(n=>map(n))
 }
 function dictionary(tree,defs=[]){
   const all=defs.map(d=>['define',d.name,...d.params,d.body]);
   return lexicon(all.concat(tree))
 }
 function image(tree,defs=[],key=null,headers=true){
   const {names}=library(defs);
   const rows=headers?Array.from(names.values(),header):[];
   return layout(rows.concat(rewrite(tree,names)),key).svg
 }
 function draw(tree,defs=[],key=null){return image(tree,defs,key)}
 function read(svg,key=null){
   const all=inspect(svg,key).tree,definitions=[],signs=[];
   while(all[0]?.[0]==='define'){
     const v=all.shift();
     need(v.length>=4&&v[1]?.ink,'A concept must be declared with its visible sign.');
     const [,sign,name]=v;definitions.push({name,params:v.slice(3,-1),body:v.at(-1)});signs.push(sign.ink)
   }
   const {names,signed}=library(definitions);
   for(const [i,d] of definitions.entries()){
     need(signed.get(signs[i])?.name===d.name,'Definition and concept sign disagree.')
   }
   const map=n=>{
     if(typeof n==='string'){
       need(!names.has(n),'A concept reference must use its geometric sign.');
       return n
     }
     if(n?.ink){
       const d=signed.get(n.ink);
       need(d&&!d.params.length,'Unknown concept sign or missing parameters.');return d.name
     }
     need(Array.isArray(n)&&n[0]!=='define','A definition belongs in the header.');
     if(n[0]==='apply'){
       const d=signed.get(n[1]?.ink);
       need(d&&d.params.length&&n.length===2+d.params.length&&n.slice(2).every(x=>id(x)&&!names.has(x)),'Unknown application or wrong number of arguments.');
       return ['use',d.name,...n.slice(2)]
     }
     return [n[0],...n.slice(1).map(map)]
   };
   return {tree:all.map(map),defs:definitions}
 }
 function icon(d,defs=[d]){
   const lib=library(defs.some(e=>e.name===d.name)?defs:[d]),entry=lib.names.get(d.name);
   need(entry&&same(simple(d),simple(entry)),'A name and definition disagree.');
   return '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">'+mark(entry.seal,24,24)+'</svg>'
 }
 function definition(d,defs=[d],key=null){
   const lib=library(defs.some(e=>e.name===d.name)?defs:[d]),entry=lib.names.get(d.name);
   need(entry&&same(simple(d),simple(entry)),'A name and definition disagree.');
   return layout([header(entry)],key).svg
 }
 function figure(value,defs=[],key=null){
   const rows=Array.isArray(value)&&Array.isArray(value[0])?value:[value];
   return image(rows,defs,key,false)
 }
 return Object.freeze({read,draw,lexicon:dictionary,icon,definition,figure})

})();

// A small definition layer over the 0.10 language. Only Boolean expressions
// in eligible model clauses can refer to concepts. Tests remain independent.
const Book11=(()=>{
 'use strict';
 const M=Mine11,S=Syntax10;
 const need=(v,s)=>{if(!v)throw Error(s)};
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const id=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(s);
 const plain=d=>({name:d.name,params:d.params.slice(),body:JSON.parse(JSON.stringify(d.body))});
 const call=(name,args)=>name+(args.length?'('+args.join(',')+')':'');
 const definition=d=>'concept '+call(d.name,d.params)+' = '+S.formula(d.body);
 function header(line){
   const m=/^concept\s+([A-Za-z]\w*)(?:\(\s*([a-zA-Z]\w*(?:\s*,\s*[A-Za-z]\w*)*)\s*\))?\s*=\s*(.+)$/.exec(line);
   need(m,'Use concept Name = formula or concept Name(X) = formula.');
   return {name:m[1],params:m[2]?m[2].split(/\s*,\s*/):[],body:S.expression(m[3])}
 }
 function check(tree,defs){
   need(Array.isArray(defs)&&defs.length<=8,'Use at most eight concepts in one document.');
   need(Array.isArray(tree)&&tree.length&&tree.length<=2300,'Supply a complete model.');
   const expanded=M.expand(tree,defs),doc=S.resolve(expanded);
   const counts=new Map(defs.map(d=>[d.name,0]));
   const visit=n=>{
     if(typeof n==='string'){if(counts.has(n))counts.set(n,counts.get(n)+1);return}
     if(n[0]==='use'){need(counts.has(n[1]),'Unknown function '+n[1]);counts.set(n[1],counts.get(n[1])+1);return}
     for(let j=1;j<n.length;j++)visit(n[j])
   };
   tree.forEach(visit);
   for(const [name,count] of counts)need(count>0,'Unused concept '+name+'. Remove the definition or supply at least one use.');
   return {expanded,doc}
 }
 // Make a temporary, fresh atomic spelling only while using the older expression parser.
 function reservoir(used){
   let i=0;const values=new Map();
   function put(v){let k;do{k='Zr'+(++i)}while(used.has(k));values.set(k,v);return k}
   return {put,values}
 }
 function write(tree,defs=[]){
   check(tree,defs);
   if(!defs.length)return S.write(tree);
   const {put,values}=reservoir(new Set(Geometry10.lexicon(tree)));
   const spell=n=>{
     if(typeof n==='string')return n;
     if(n[0]==='use')return put(call(n[1],n.slice(2)));
     return [n[0],...n.slice(1).map(spell)]
   };
   const source=S.render(tree.map(spell)).replace(/\bZr\d+\b/g,k=>values.get(k)||k);
   const text=defs.map(definition).join('\n')+'\n\n'+source;
   need(text.length<=240000,'Concept document too long.');return text
 }
 function read(text){
   need(typeof text==='string'&&text.length<=240000,'Use a model under 240,001 characters.');
   const lines=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/).map(l=>l.split('#')[0].trim().replace(/\s+/g,' ')).filter(Boolean),defs=[];
   while(lines.length&&lines[0].startsWith('concept ')){
     need(defs.length<8,'At most eight concept definitions.');
     defs.push(header(lines.shift()))
   }
   if(!defs.length)return {tree:S.parse(text),defs};
   const raw=lines.join('\n'),known=new Map(defs.map(d=>[d.name,d]));
   const {put,values}=reservoir(new Set(raw.match(/[A-Za-z]\w*/g)||[]));
   const base=raw.replace(/\b([A-Za-z]\w*)\(\s*([A-Za-z]\w*(?:\s*,\s*[A-Za-z]\w*)*)\s*\)/g,(v,k,list)=>{
     if(!known.has(k))return v;
     const args=list.split(/\s*,\s*/);
     need(args.every(id)&&args.length===known.get(k).params.length,'Wrong number of arguments in '+k+'.');
     return put(['use',k,...args])
   });
   const restore=n=>typeof n==='string'?(values.get(n)||n):Array.isArray(n)?[n[0],...n.slice(1).map(restore)]:n;
   const parsed=S.clauses(base),tree=parsed.map(restore);
   check(tree,defs);
   // Structural identity catches discarded tail fields and unsupported call sites.
   const spelled=S.render(parsed);
   const compare=s=>s.replace(/[ \t]+/g,' ').split('\n').map(x=>x.trim()).filter(Boolean);
   const a=compare(base),b=compare(spelled);
   need(a.length===b.length,'Unexpected number of clauses.');
   for(let i=0;i<a.length;i++){
     const fields=a[i].split(' '), k=fields[0]==='for'?fields[2]:fields[0];
     if(!['cause','ask','query','invariant','observe','sense','report','require','equivalent','possible','for','concept'].includes(k)){
       need(a[i]===b[i],'Noncanonical or unrecognised fields at '+a[i].slice(0,72)+'.')
     }
   }
   need(eq(S.clauses(spelled),parsed),'Unstable concept syntax.');
   return {tree,defs}
 }
 function validate(tree,defs){
   const text=write(tree,defs),back=read(text);
   need(eq(tree,back.tree)&&eq(back.defs,defs.map(plain)),'The concept text did not preserve its meaning.');
   return text
 }
 return Object.freeze({definition,header,plain,call,read,write,check,validate})
})();

// A vocabulary must pay for its definition and survive reconstruction from both media.
// Prediction and communication are evaluated after discovery. Neither changes the search.
const Concept11=(()=>{
 'use strict';
 const S=Syntax10,B=Book11,M=Mine11,G=Glyph11,P=Predict11,V=Verify;
 const need=(b,s)=>{if(!b)throw Error(s)};
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),copy=x=>JSON.parse(JSON.stringify(x));
 const size=M.size;
 const at=(a,p)=>p.reduce((t,i)=>Array.isArray(t)&&t[0]!=='use'?t[i]:undefined,a);
 const compare=(before,after)=>({before,after,saved:before-after});
 const marks=svg=>(svg.match(/<(?:polygon|circle|rect|text)\b/g)||[]).length;
 const bytes=s=>encodeURIComponent(s).replace(/%[0-9A-F]{2}/g,'x').length;
 const symbolKey=(t,defs)=>G.lexicon(t,defs);
 const numeric=n=>Array.isArray(n)?n.slice(1).reduce((a,t)=>a+numeric(t),1):0;

 function ingredients(t,out=new Set()){
   if(typeof t==='string')out.add(t);
   else for(let i=1;i<t.length;i++)ingredients(t[i],out);
   return [...out]
 }
 const replacement=(n,params,args)=>typeof n==='string'?(params.includes(n)?args[params.indexOf(n)]:n):[n[0],...n.slice(1).map(x=>replacement(x,params,args))];
 function counts(full,short,def){
   const matched=M.match(full,def);
   need(matched,'Unused definition '+def.name+'.');
   const uses=matched.uses.filter(u=>{
     const want=u.args.length?['use',def.name,...u.args]:def.name;
     return eq(at(short,u.path),want)
   });
   need(uses.length,'No occurrence of '+def.name+' could be restored.');
   const clauses=new Set(uses.map(t=>t.path[0])),gain=uses.length*(matched.size-matched.callCost)-matched.definitionCost;
   return {...matched,uses,support:uses.length,distinct:new Set(uses.map(u=>u.args.join(','))).size,clauses:clauses.size,gain,after:matched.before-gain}
 }
 // Direct binding semantics is separate from expansion through the text interpreter.
 function truth(n,v,env){
   if(typeof n==='string')return v[env.get(n)??n];
   const l=truth(n[1],v,env);
   if(n[0]==='not')return !l;
   const r=truth(n[2],v,env);
   return n[0]==='and'?l&&r:n[0]==='or'?l||r:!l||r
 }
 // Find the smallest set of signed input facts sufficient for this truth value,
 // ignoring any extra assumptions in the world. An independent truth evaluator
 // certifies every completion. This makes the scope of the explanation explicit.
 function sufficient(expr,fields,example,expected){
   if(!example||fields.length>8)return null;
   const all=1<<fields.length, observed=fields.reduce((m,k,i)=>m|(example.values[k]?1<<i:0),0);
   const opposite=[],test=Hybrid.predicate(S.formula(expr),fields);
   for(let i=0;i<all;i++){
     const x=Object.fromEntries(fields.map((k,j)=>[k,!!(i&(1<<j))]));
     if(test(x)!==expected)opposite.push(i^observed)
   }
   const bits=i=>i.toString(2).split('1').length-1;
   const best=Array.from({length:all},(_,i)=>i).sort((a,b)=>bits(a)-bits(b)||a-b).find(m=>opposite.every(delta=>!!(delta&m)));
   need(best!==undefined,'No explanation matches this witness.');
   return {facts:Object.fromEntries(fields.flatMap((k,i)=>best&(1<<i)?[[k,example.values[k]]]:[])),completions:1<<(fields.length-bits(best)),tested:all}
 }
 function explain(full,c,doc){
   const bindings=new Map(),rows=new Set();
   let instances=0;
   for(const {path,args} of c.uses){
     const raw=at(full,path),row=full[path[0]],local=row[0]==='for'?row[1]:null;
     rows.add(path[0]);
     const x=replacement(c.body,c.params,args);
     need(eq(x,raw),'A binding did not reproduce the original subexpression.');
     const label=B.call(c.name,args);
     for(const r of doc.runs){
       if(local&&local!==r.agent)continue;
       const stamp=r.agent+' / '+label;
       if(bindings.has(stamp)){bindings.get(stamp).reused++;continue}
       const env=new Map(c.params.map((s,i)=>[s,args[i]]));
       const fields=ingredients(x),test=Recheck.compile(S.formula(raw),r.events);
       const b={agent:r.agent,label,args,fields,total:r.all.length,yes:0,reused:1,positive:null,negative:null};
       for(const world of r.all){
         const v=world.values,bit=truth(c.body,v,env);
         need(typeof bit==='boolean'&&bit===test(v),'The concept gives a different truth value in case '+world.id+'.');
         instances++;if(bit)b.yes++;
         const k=bit?'positive':'negative';
         if(!b[k])b[k]={id:world.id,values:Object.fromEntries(fields.map(f=>[f,v[f]]))};
       }
       if(bindings.size<16){
         b.sufficientTrue=sufficient(x,fields,b.positive,true);
         b.sufficientFalse=sufficient(x,fields,b.negative,false)
       }
       bindings.set(stamp,b)
     }
   }
   const contexts=Array.from(bindings.values());
   const per=numeric(c.body),calls=contexts.reduce((n,b)=>n+b.reused,0);
   const clauseNumbers=[...rows].map(i=>i+1);
   return {name:c.name,instances,contexts,clauseNumbers,operations:compare(calls*per,contexts.length*per),
     inputs:ingredients(c.body),constant:contexts.every(b=>!b.yes||b.yes===b.total)}
 }
 function build(full,tree,defs,csv=null,origin='authored',known=null){
   const base=S.write(full),formal=S.resolve(full);
   defs=defs.map(B.plain);
   const text=B.validate(tree,defs),back=B.read(text),reading=B.check(back.tree,back.defs);
   need(eq(reading.expanded,full),'The concept text changes the original tree.');
   const plain=G.draw(full,[]),svg=G.draw(tree,defs),key=symbolKey(tree,defs);
   const variants=[G.read(svg)];
   let symbols=null;
   if(key.length<=2048){
     const art=G.draw(tree,defs,key);
     need(!/<text\b|metadata|data-instruction/.test(art),'A symbol drawing contains an instruction.');
     if(art.length<=12000000&&marks(art)<=60000){variants.push(G.read(art,key));symbols=art}
   }
   for(const q of variants){
     need(eq(q.tree,tree)&&eq(q.defs,defs),'The geometric vocabulary changed a definition.');
     need(eq(M.expand(q.tree,q.defs),full),'Geometric reconstruction changed the source.');
   }
   const doc=reading.doc;
   need(eq(V.report(formal),V.report(doc)),'The expanded audit, evidence or queries have changed.');
   const result=known||M.analyze(full),active=defs.map(d=>counts(full,tree,d)),reasons=active.map(c=>explain(full,c,doc));
   const before=size(full),after=size(tree)+defs.reduce((n,d)=>n+size(['define',d.name,...d.params,d.body]),0);
   const clauses=[...new Set(active.flatMap(d=>d.uses.map(u=>u.path[0])))].sort((a,b)=>a-b);
   const repeat=active.reduce((n,c)=>n+c.support,0);
   need(before-after===active.reduce((n,c)=>n+c.gain,0),'The structural cost does not balance.');
   const proof={tree:true,text:true,geometry:true,symbols:!!symbols,report:true,protected:true,bindings:reasons.reduce((n,r)=>n+r.contexts.length,0),cases:reasons.reduce((n,r)=>n+r.instances,0)};
   const metrics={structure:compare(before,after),text:compare(bytes(base),bytes(text)),graphic:compare(marks(plain),marks(svg)),svgBytes:compare(bytes(plain),bytes(svg)),
     sourceNodes:compare(before,size(tree)),definitionNodes:after-size(tree),clauses:clauses.length,references:repeat,
     operations:compare(reasons.reduce((n,r)=>n+r.operations.before,0),reasons.reduce((n,r)=>n+r.operations.after,0))};
   const data=typeof csv==='string'&&csv.trim()?csv.trim():null;
   const prediction=data?P.evaluate(data,active):null;
   return {name:doc.name,origin,base,text,full,tree,defs,active,doc,proof,metrics,reasons,clauses,candidates:result.candidates,diagnostics:result.diagnostics,csv:data,prediction,svg,key,symbols}
 }
 function analyze(text,csv=null,selection='auto'){
   const full=S.parse(text),found=M.analyze(full),list=found.candidates;
   const chosen=selection==='auto'?M.select(list):Array.isArray(selection)?selection.map(name=>{
     const item=list.find(x=>x.name===name);need(item,'No current candidate named '+name+'.');return item
   }):null;
   need(chosen&&chosen.length<=8,'Choose at most eight candidates.');
   return build(full,M.fold(full,chosen),chosen,csv,selection==='auto'?'automatic':'selected',found)
 }
 function reopen(t,defs,csv,origin){
   return build(M.expand(t,defs),t,defs,csv,origin)
 }
 function read(text,csv=null){const q=B.read(text);return reopen(q.tree,q.defs,csv,'read')}
 function fromDrawing(svg,key=null,csv=null){const q=G.read(svg,key);return reopen(q.tree,q.defs,csv,'read')}
 function assess(d,csv){return build(d.full,d.tree,d.defs,csv,d.origin)}
 function rename(d,index,name){
   const old=d.defs[index];need(old,'Select an existing concept.');
   const defs=d.defs.map((q,i)=>i===index?{...q,name}:q);
   const change=n=>typeof n==='string'?(n===old.name?name:n):[n[0],...n.slice(1).map(change)];
   return build(d.full,d.tree.map(change),defs,d.csv,'renamed')
 }
 function transfer(d,target,csv=null){
   need(d.defs?.length,'Select one or more concepts before transfer.');
   const full=S.parse(target),matched=d.defs.map(z=>M.match(full,z)).filter(Boolean);
   need(matched.length,'No learned structure occurs in that model. The current dictionary is unchanged.');
   return build(full,M.fold(full,matched),matched,csv,'transferred')
 }
 function audit(d){
   return {format:'Pari 0.11 concept audit',base:d.base,compact:d.text,csv:d.csv,definitions:d.defs,selection:d.active.map(c=>({name:c.name,uses:c.uses,definitionCost:c.definitionCost,gain:c.gain})),proof:d.proof,metrics:d.metrics,explanation:d.reasons,
    checks:V.report(d.doc),prediction:d.prediction,diagnostics:d.diagnostics,automatic:M.select(d.candidates).map(B.plain)}
 }
 function replay(input){
   const a=typeof input==='string'?JSON.parse(input):input;
   need(a&&a.format==='Pari 0.11 concept audit','Select a concept audit.');
   const d=read(a.compact,a.csv);
   need(eq(a,audit(d)),'This audit does not agree with a fresh expansion, geometric reading or evaluation.');
   return d
 }
 function check(d){
   const a=audit(d),r=replay(a);
   need(eq(d.tree,r.tree)&&eq(d.full,r.full)&&d.svg===r.svg&&d.symbols===r.symbols&&eq(d.key,r.key),'The in-memory drawings or source changed.');
   return a.proof
 }
 return Object.freeze({analyze,read,fromDrawing,transfer,rename,assess,audit,replay,check})
})();

// Recursive, acyclic definitions with a unique primitive reading.
const Origin12=(()=>{
 'use strict';
 const S=Syntax10,M=Mine11,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),copy=x=>JSON.parse(JSON.stringify(x));
 const need=(b,s)=>{if(!b)throw Error(s)};
 const reserved=new Set([...S.ops,'concept','define','use','end','in','extends','given']);
 const isName=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(x)&&!reserved.has(x);
 const at=(t,p)=>p.reduce((v,i)=>v[i],t),put=(t,p,v)=>{at(t,p.slice(0,-1))[p.at(-1)]=v};
 const leaves=t=>typeof t==='string'?[t]:t.slice(1).flatMap(leaves);
 function map(n,fn,p=[]){
   if(typeof n==='string')return fn(n,p);
   return [n[0],...n.slice(1).map((x,i)=>map(x,fn,p.concat(i+1)))]
 }
 function amend(tree,fn){
   const out=copy(tree);
   for(const p of M.positions(tree))put(out,p,map(at(tree,p),fn,p));
   return out
 }
 function lex(defs){
   need(Array.isArray(defs)&&defs.length<=16,'Use at most sixteen definitions.');
   const names=new Set(),by=new Map(),levels=new Map(),expanded=[],nodes=[];
   for(const d of defs){
     need(d&&isName(d.name)&&!names.has(d.name),'Use distinct unreserved concept names of 1 to 28 characters.');
     names.add(d.name)
   }
   for(const {name,body} of defs){
     S.formula(body);
     const deps=[...new Set(leaves(body).filter(x=>names.has(x)))];
     for(const k of deps)need(by.has(k),'Definition '+name+' must follow '+k+'. Cycles and forward references are prohibited.');
     const level=1+Math.max(0,...deps.map(k=>levels.get(k)));
     // Bound expansion after every substitution, before any tree is copied.
     const raw=map(body,x=>by.get(x)??x);
     S.formula(raw);
     const fields=[...new Set(leaves(raw))];
     expanded.push({name,body:raw});levels.set(name,level);by.set(name,raw);
     nodes.push({name,body,deps,level,raw,fields})
   }
   return {expanded,nodes,by,names}
 }
 function expand(tree,defs){
   const lib=lex(defs);S.render(tree);
   let cost=0;
   const full=amend(tree,x=>{
     const n=lib.by.get(x)??x;cost+=M.size(n);need(cost<=180000,'Expansion is too large.');return n
   });
   const blocked=full.flat(Infinity).find(k=>lib.names.has(k)||k.startsWith('$')&&lib.names.has(k.slice(1)));
   need(!blocked,'Concept '+blocked+' collides with a declaration, check or unsupported position.');
   return full
 }
 const declare=d=>'concept '+d.name+' = '+S.formula(d.body);
 const write=(tree,defs)=>[defs.map(declare).join('\n'),S.render(tree)].filter(Boolean).join('\n\n');
 function parse(source){
   need(typeof source==='string'&&source.trim()&&source.length<=230000,'Use up to 230,000 characters of Pari source.');
   const lines=source.replace(/^\uFEFF/,'').split(/\r?\n/).map(l=>l.split('#')[0].trim().replace(/\s+/g,' ')).filter(Boolean);
   if(!lines[0]?.startsWith('concept '))return {tree:S.parse(source),defs:[]};
   const defs=[];
   while(lines[0]?.startsWith('concept ')){
     const h=Book11.header(lines.shift());need(h.params.length===0,'Use Concepts to specialise a parameterised term before importing.');
     defs.push({name:h.name,body:h.body})
   }
   lex(defs);
   const tree=S.clauses(lines.join('\n')),render=S.render(tree),norm=s=>s.trim().split(/\s+/).join(' ');
   const rows=render.split('\n').filter(Boolean);
   need(lines.length===rows.length&&eq(S.clauses(render),tree),'Unstable clause list.');
   for(let i=0;i<lines.length;i++){
     const fields=lines[i].split(' '), k=fields[0]==='for'?fields[2]:fields[0];
     if(!['cause','ask','query','invariant','observe','sense','report','require','equivalent','possible'].includes(k))
       need(norm(lines[i])===norm(rows[i]),'Check spelling and extra fields at '+lines[i].slice(0,60)+'.')
   }
   return {tree,defs}
 }
 const size=(tree,defs)=>M.size(tree)+defs.reduce((s,d)=>s+2+M.size(d.body),0);
 function check(tree,defs){
   const lib=lex(defs),full=expand(tree,defs),doc=S.resolve(full),text=write(tree,defs),back=parse(text);
   need(eq(back,{tree,defs}),'Language round trip failed.');
   const events=new Set(doc.runs.flatMap(r=>r.events));
   for(const d of lib.nodes)for(const x of d.fields)need(events.has(x),'Undefined model event '+x+' in '+d.name+'.');
   const refs=new Map(defs.map(d=>[d.name,0])),count=k=>{if(refs.has(k))refs.set(k,refs.get(k)+1);return k};
   amend(tree,count);for(const d of defs)map(d.body,count);
   for(const d of lib.nodes){
     d.references=refs.get(d.name);
     d.marginal=d.references*(M.size(d.body)-1)-M.size(d.body)-2;
     d.steps=[];
     let body=d.name;
     do{
       body=map(body,x=>lib.names.has(x)?lib.nodes.find(n=>n.name===x).body:x);
       d.steps.push(S.formula(body))
     }while(leaves(body).some(x=>lib.names.has(x)));
     need(eq(body,d.raw),'Unfolding and direct expansion disagree.')
   }
   return {tree,defs,full,doc,text,expanded:lib.expanded,nodes:lib.nodes}
 }
 const known=(tree,defs)=>new Set([...reserved,...tree.flat(Infinity),...defs.flatMap(d=>[d.name,...leaves(d.body)])]);
 function fresh(stem,used){
   const root=stem.slice(0,23);let id=root,j=1;
   while(used.has(id)||used.has('$'+id)||!isName(id)){need(j<10000,'Too many name collisions.');id=root+(++j)}
   used.add(id);return id
 }
 // One synchronous discovery step. No rule may use a peer born in the same step.
 function next(tree,defs){
   const used=known(tree,defs),found=new Map(),hints=new Map(),capacity=16-defs.length;
   const roots=M.positions(tree),seen=new Set(defs.map(d=>JSON.stringify(d.body)));
   for(const p of roots){
     const top=at(tree,p),line=tree[p[0]],q=line[0]==='for'?line[2]:line;
     if(['ask','query','cause'].includes(q[0])&&top===q[2]&&!hints.has(JSON.stringify(top)))hints.set(JSON.stringify(top),q[1]);
     function visit(n,path){
       if(typeof n==='string')return;
       if(n[0]!=='not'&&M.size(n)>=3){
         const k=JSON.stringify(n);
         if(!seen.has(k)){
           if(!found.has(k))found.set(k,{body:n,key:k,uses:[],size:M.size(n)});
           found.get(k).uses.push({path,args:[]})
         }
       }
       for(let i=1;i<n.length;i++)visit(n[i],path.concat(i))
     }
     visit(top,p)
   }
   const list=Array.from(found.values());
   for(const c of list)c.gain=c.uses.length*(c.size-1)-2-c.size;
   const pool=list.filter(c=>c.uses.length>=2&&c.gain>0);
   pool.sort((a,b)=>a.size-b.size||b.gain-a.gain||(a.key<b.key?-1:1));
   // Take the shortest profitable repeated subtrees first, reserving their ancestors.
   const accepted=[],blocked=new Set();
   for(const c of pool){
     if(accepted.length>=capacity)break;
     if(c.uses.some(u=>blocked.has(u.path.join('.'))))continue;
     for(const {path} of c.uses){
       for(let i=1;i<=path.length;i++)blocked.add(path.slice(0,i).join('.'));
     }
     const hint=hints.get(c.key),stem=hint?'Is'+hint:Mine11Name(c.body);
     accepted.push({...c,name:fresh(stem,used),params:[]})
   }
   const more=!!pool.length&&!capacity;
   if(!accepted.length)return {added:[],more,tree,defs};
   const t=copy(tree);
   for(const c of accepted)for(const {path} of c.uses)put(t,path,c.name);
   const out=defs.concat(accepted.map(({name,body})=>({name,body})));
   need(size(tree,defs)-size(t,out)===accepted.reduce((s,c)=>s+c.gain,0),'Inconsistent discovery cost.');
   return {tree:t,defs:out,added:accepted.map(c=>c.name),more:false}
 }
 function Mine11Name(body){
   const word=e=>typeof e==='string'?e.replace(/^Is(?=[A-Z])/,'').slice(0,4):e[0]==='not'?'No'+word(e[1]):word(e[1])+({and:'',or:'Or',implies:'To'}[e[0]])+word(e[2]);
   return 'Is'+word(body).slice(0,14)
 }
 function inline(tree,defs,name){
   const d=defs.find(c=>c.name===name);need(d,'Unknown definition '+name+'.');
   const replace=k=>k===name?d.body:k;
   return {tree:amend(tree,replace),defs:defs.filter(c=>c!==d).map(c=>({name:c.name,body:map(c.body,replace)}))}
 }
 // Specialise each 0.11 application to a concrete, zero-argument definition.
 function specialise(d){
   const uses=new Map(),defs=[],used=known(d.full,[]);
   for(const c of d.active){
     for(const {args} of c.uses){
       const key=JSON.stringify([c.name,...args]);if(uses.has(key))continue;
       const name=fresh(c.name+args.join(''),used);
       defs.push({name,body:map(c.body,x=>c.params.includes(x)?args[c.params.indexOf(x)]:x)});uses.set(key,name)
     }
   }
   need(defs.length<=16,'Imported template instances exceed the sixteen-definition limit.');
   const tree=copy(d.full);
   for(const c of d.active)for(const {args,path} of c.uses)put(tree,path,uses.get(JSON.stringify([c.name,...args])));
   need(eq(expand(tree,defs),d.full),'Specialisation changed a binding.');
   return write(tree,defs)
 }
 return Object.freeze({parse,write,lex,declare,amend,map,check,size,expand,next,inline,specialise,leaves})
})();

const Demo12=(()=>{
 const seed='Badge & Trained',clear=seed+' & !Suspended',day=clear+' & Morning',guide=day+' & Escort',solo=day+' & !Escort';
 const access=['lab Admissions','agent Ada','coin Badge 1/2','coin Trained 1/2','coin Suspended 1/4','coin Morning 1/2','coin Escort 1/2','coin Briefed 1/2',
   'cause Gate '+guide+' & Briefed','cause Desk '+guide+' & !Briefed','cause Door '+solo+' & Briefed','cause Hall '+solo+' & !Briefed',
   'ask Qualified '+seed,'ask Cleared '+clear,'ask DayPass '+day,'ask Guided '+guide,'ask Solo '+solo,'ask Exit Gate | Door',
   '','validate Admissions','invariant NeedsTraining Gate -> Trained','invariant Guarded Desk -> Escort','possible Alone Door & !Escort','expect DayRate DayPass eq 3/32','expect GuidedRate Guided eq 3/64','expect ExitRate Exit eq 3/64','justify Basis Guided'].join('\n');
 const aliases=`concept Cleared = Badge & !Banned
concept Ready = !Banned & Badge
concept Unless = !(Banned | !Badge)
concept Qualified = Ready & Trained
concept Admitted = Trained & Cleared
concept Lenient = Badge | !Banned
concept Barred = Badge & Banned

lab Distinctions
agent Bea
coin Badge 1/2
coin Banned 1/4
coin Trained 1/2
ask First Cleared
ask Second Ready
ask Third Unless
ask A Qualified
ask B Admitted
ask Soft Lenient
ask Rejected Barred

validate Compare
expect Same First eq 3/8
expect Both A eq 3/16
invariant Safe Badge & !Banned -> Badge`;
 const failing=access.replace('invariant Guarded Desk -> Escort','invariant Guarded Desk -> !Escort');
 return Object.freeze({access,aliases,failing})
})();

// Meaning in the finite Boolean fragment, after expanding all definitions.
// No sampled training row or recently observed world is used for a logical merge.
const Meaning12=(()=>{
 'use strict';
 const limits=Object.freeze({inputs:12,definitions:32,nodes:4096,depth:128});
 const need=(ok,msg)=>{if(!ok)throw Error(msg)};
 const id=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(s);
 const unique=xs=>Array.from(new Set(xs));
 const copy=x=>JSON.parse(JSON.stringify(x));
 const arity=Object.freeze({not:1,and:2,or:2,implies:2});
 function prepare(defs){
   need(Array.isArray(defs)&&defs.length<=limits.definitions,'Compare at most 32 expanded definitions at a time.');
   const names=new Set(),fields=new Set(),atoms=new Map(),rows=[];
   for(const d of defs){
     need(d&&id(d.name)&&!names.has(d.name),'Choose distinct definition names.');
     names.add(d.name)
   }
   for(const d of defs){
     let count=0;
     const leaves=new Set();
     function visit(n,depth){
       need(++count<=limits.nodes&&depth<=limits.depth,'The expanded logical expression exceeds the comparison budget.');
       if(typeof n==='string'){
         need(id(n)&&!names.has(n),'Expand concept references to primitive names before comparison.');
         leaves.add(n);fields.add(n);return
       }
       need(Array.isArray(n)&&typeof n[0]==='string'&&Object.hasOwn(arity,n[0])&&n.length===arity[n[0]]+1,'Malformed expanded Boolean formula.');
       for(let i=1;i<n.length;i++)visit(n[i],depth+1)
     }
     visit(d.body,0);atoms.set(d.name,[...leaves].sort());
     rows.push({name:d.name,body:copy(d.body)})
   }
   need(fields.size<=limits.inputs,'Exact ontology comparison supports at most 12 distinct primitive inputs per vocabulary. Separate independent domains first.');
   return {rows,atoms,inputs:[...fields].sort()}
 }
 // The earliest counterexample has the fewest true inputs. The least
 // significant bit refers to the first name in sorted input order.
 function space(inputs){
   const worlds=1<<inputs.length,n=inputs.length,columns=new Map();
   const counts=new Uint8Array(worlds),byWeight=Array.from({length:n+1},()=>[]);
   for(let mask=0;mask<worlds;mask++){
     counts[mask]=counts[mask>>>1]+(mask&1);
     byWeight[counts[mask]].push(mask)
   }
   for(let i=0;i<n;i++)columns.set(inputs[i],Uint8Array.from({length:worlds},(_,mask)=>(mask>>i)&1));
   function witness(mask){
     return mask<0?null:Object.fromEntries(inputs.map((key,i)=>[key,!!(mask&(1<<i))]))
   }
   return {columns,worlds,order:byWeight.flat(),witness}
 }
 // Agent L operates over whole truth columns. Agent R, below, evaluates
 // individual assignments by recursive short circuit in its own vocabulary.
 function column(n,s,map){
   if(typeof n==='string'){
     const x=s.columns.get(map?map.get(n):n);need(x,'Unaligned left-hand input.');return x
   }
   const l=column(n[1],s,map),r=n[0]==='not'?null:column(n[2],s,map),z=new Uint8Array(s.worlds);
   switch(n[0]){
     case 'not':for(let i=0;i<z.length;i++)z[i]=1-l[i];break;
     case 'and':for(let i=0;i<z.length;i++)z[i]=l[i]&r[i];break;
     case 'or':for(let i=0;i<z.length;i++)z[i]=l[i]|r[i];break;
     case 'implies':for(let i=0;i<z.length;i++)z[i]=l[i]<=r[i]?1:0
   }
   return z
 }
 function local(n,fields,map){
   if(typeof n==='string'){
     const bit=fields.indexOf(map?map.get(n):n);
     need(bit>=0,'Unaligned right-hand input.');
     return x=>!!(x&(1<<bit))
   }
   const a=local(n[1],fields,map);
   if(n[0]==='not')return x=>!a(x);
   const b=local(n[2],fields,map);
   if(n[0]==='and')return x=>a(x)&&b(x);
   if(n[0]==='or')return x=>a(x)||b(x);
   return x=>!a(x)||b(x)
 }
 const kind=(n,k)=>n===0?'contradiction':n===k?'tautology':'ordinary';
 const count=col=>col.reduce((a,b)=>a+b,0);
 function compare(a,b,left,right,s){
   const first=[-1,-1,-1,-1],freq=[0,0,0,0];
   for(const i of s.order){
     const j=left[i]*2+right[i];
     if(!freq[j]++)first[j]=i
   }
   const [neither,witnessBA,witnessAB,both]=first.map(s.witness);
   const relation=!witnessAB?(!witnessBA?'equivalent':'narrower'):
     !witnessBA?'broader':!both?'disjoint':'overlap';
   return {a,b,relation,witnessAB,witnessBA,both,neither,
     counts:{onlyA:freq[2],onlyB:freq[1],both:freq[3],neither:freq[0]}}
 }
 function classify(defs){
   const {rows,inputs}=prepare(defs),s=space(inputs),worlds=s.worlds;
   const table=rows.map(d=>column(d.body,s)),pairs=[],classes=[],edges=[];
   const all=new Map(),sub=new Map(rows.map(d=>[d.name,new Set()]));
   for(let i=0;i<rows.length;i++){
     const name=rows[i].name,pattern=table[i].join('');
     if(!all.has(pattern)){
       const trueCount=count(table[i]),group={name,members:[],kind:kind(trueCount,worlds),trueCount};
       all.set(pattern,group);classes.push(group)
     }
     all.get(pattern).members.push(name);
     for(let j=i+1;j<rows.length;j++){
       const r=compare(name,rows[j].name,table[i],table[j],s);pairs.push(r);
       if(r.relation==='narrower')sub.get(r.a).add(r.b);
       if(r.relation==='broader')sub.get(r.b).add(r.a)
     }
   }
   // Cover relation on the quotient by logical equivalence.
   for(const {name:child} of classes)for(const {name:parent} of classes){
     const greater=sub.get(child);
     if(greater.has(parent)&&!classes.some(({name})=>greater.has(name)&&sub.get(name).has(parent)))edges.push({child,parent})
   }
   return {inputs,worlds,classes,edges,pairs}
 }
 function negotiate(left,right,map={}){
   const l=prepare(left),r=prepare(right);
   need(map&&typeof map==='object'&&!Array.isArray(map)&&[null,Object.prototype].includes(Object.getPrototypeOf(map)),'Supply a primitive alignment as an object of right names mapped to left names.');
   const rl=new Map(),lr=new Map(),trace=[];
   const say=(speaker,message)=>trace.push({speaker,message});
   for(const key of Object.keys(map).sort()){
     const name=map[key];
     need(r.inputs.includes(key)&&l.inputs.includes(name),'Map only declared primitive inputs from right to left.');
     need(!lr.has(name),'Two right inputs cannot be collapsed into one left input.');
     rl.set(key,name);lr.set(name,key)
   }
   const unmapped=r.inputs.filter(x=>!rl.has(x)),unmappedLeft=l.inputs.filter(x=>!lr.has(x));
   const inputs=[...lr.keys()].sort(),rightInputs=[...rl.keys()].sort(),s=space(inputs),worlds=s.worlds;
   say('Left','I offer '+l.rows.length+' expanded definitions over '+l.inputs.length+' local inputs.');
   say('Right','I offer '+r.rows.length+' expanded definitions over '+r.inputs.length+' local inputs.');
   say('Both',inputs.length+' primitive pairs explicitly aligned. Unmapped names stay local.');
   // Separately construct the two truth tables. Right uses a different
   // coordinate order and exchanges the result via the agreed permutation.
   const shifts=inputs.map(x=>rightInputs.indexOf(lr.get(x)));
   const masks=s.order.map((_,mask)=>shifts.reduce((acc,bit,i)=>acc|(((mask>>i)&1)<<bit),0));
   const pendingLeft=new Map(),pendingRight=new Map();
   function check(d,isLeft){
     const input=isLeft?l:r,alignment=isLeft?lr:rl;
     const missing=input.atoms.get(d.name).filter(k=>!alignment.has(k)).map(x=>(isLeft?'Left.':'Right.')+x);
     if(missing.length)return {missing};
     const proposal=column(d.body,s,isLeft?null:rl),read=local(d.body,rightInputs,isLeft?lr:null);
     const response=Uint8Array.from(masks,mask=>+read(mask));
     need(proposal.every((v,k)=>v===response[k]),'A local reading disagrees with the translated truth table. No agreement.');
     return {missing,proposal,response}
   }
   for(const d of l.rows)pendingLeft.set(d.name,check(d,true));
   for(const d of r.rows)pendingRight.set(d.name,check(d,false));
   const pairs=[],unresolved=[],conflicts=[],agreements=new Map(),unsafe=new Set();
   for(const a of l.rows)for(const b of r.rows){
     const u=pendingLeft.get(a.name),v=pendingRight.get(b.name);
     if(u.missing.length||v.missing.length){
       unresolved.push({a:a.name,b:b.name,missing:u.missing.concat(v.missing)});
       if(a.name===b.name)unsafe.add(a.name);
       continue
     }
     const p=compare(a.name,b.name,u.proposal,v.proposal,s);pairs.push(p);
     const agrees=u.response.every((x,j)=>x===v.response[j]);
     need(agrees===(p.relation==='equivalent'),'Right agent rejected the proposed classification.');
     if(!agrees){
       if(a.name===b.name){
         unsafe.add(a.name);conflicts.push(p);
         say('Right','I reject a shared reading of '+a.name+'. A separating assignment exists.')
       }
       continue
     }
     const k=u.proposal.join('');
     if(!agreements.has(k)){
       const trueCount=count(u.proposal);
       agreements.set(k,{body:a.body,left:[],right:[],kind:kind(trueCount,worlds),trueCount})
     }
     const g=agreements.get(k);g.left.push(a.name);g.right.push(b.name)
   }
   const shared=[],reserved=new Set([...Syntax10.ops,'define','concept','use','given','end','extends','in',...l.inputs,...r.inputs,...unsafe]);
   const allWords=new Set([...reserved,...l.rows.map(d=>d.name),...r.rows.map(d=>d.name)]);
   let serial=0;
   for(const entry of agreements.values()){
     const left=unique(entry.left),right=unique(entry.right);
     let name=left.concat(right).find(x=>!reserved.has(x));
     if(!name){do{name='Shared'+(++serial)}while(allWords.has(name))}
     reserved.add(name);allWords.add(name);
     say('Left','I propose '+name+' for '+left.join(', ')+' and '+right.join(', ')+'.');
     say('Right','I confirm '+name+' on all '+worlds+' aligned assignments.');
     shared.push({name,body:copy(entry.body),left,right,kind:entry.kind,trueCount:entry.trueCount})
   }
   say('Both',shared.length+' shared meanings. '+conflicts.length+' label conflicts. '+unresolved.length+' comparisons await alignment.');
   return {left:l.rows,right:r.rows,map:Object.fromEntries(rl),inputs,worlds,unmapped,unmappedLeft,shared,conflicts,unresolved,pairs,trace,verified:true}
 }
 function replay(input){
   const record=typeof input==='string'?JSON.parse(input):input;
   need(record&&Array.isArray(record.left)&&Array.isArray(record.right),'Select a vocabulary negotiation.');
   const fresh=negotiate(record.left,record.right,record.map);
   need(JSON.stringify(fresh)===JSON.stringify(record),'The negotiation differs from independent recomputation.');return fresh
 }
 function demo(){
   const group=defs=>Object.entries(defs).map(([name,expr])=>({name,body:Syntax10.expression(expr)}));
   return {left:group({Clear:'Badge & !Ban',Pass:'!(Ban | !Badge)',Access:'Badge & !Ban & Trained',Late:'Night & Badge'}),
     right:group({Ready:'!Held & Card',Access:'Card & !Held',Entry:'Skilled & Card & !Held',Extra:'Card & Escort'}),
     map:{Card:'Badge',Held:'Ban',Skilled:'Trained'}}
 }
 return Object.freeze({classify,negotiate,replay,demo,limits})
})();

// The dictionary stays intact. Only the binding of a prediction task to
// a known meaning evolves. A batch is scored before any of its labels can
// influence the next decision. The same binding applies throughout a batch.
const Evidence12=(()=>{
 'use strict';
 const need=(v,msg)=>{if(!v)throw Error(msg)};
 const copy=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const id=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(x);
 const limits=Object.freeze({rows:4096,features:24,generations:64,definitions:16,characters:240000});
 // The finite window uses integer weights, so every decision can be made
 // without comparing floating-point estimates. Counts shown use newest-row units.
 const weights=Object.freeze([64,16,4,1]),scale=weights[0];
 const policy=Object.freeze({weights,minRows:8,minEach:2,margin:0.05});
 function parse(csv){
   need(typeof csv==='string'&&csv.length<=limits.characters,'Supply an evidence CSV of at most 240,000 characters.');
   const lines=csv.trim().replace(/\r\n?/g,'\n').split('\n'),n=lines.length-1;
   need(n>=1&&n<=limits.rows,'Supply a header and 1–4,096 evidence rows.');
   const split=line=>line.split(',').map(v=>v.trim());
   const header=split(lines.shift()),features=header.slice(1,-1);
   need(header[0]==='generation'&&header.at(-1)==='outcome','Use generation as the first column and outcome as the last.');
   need(features.length>=1&&features.length<=limits.features&&features.every(id),'Use 1–24 input names beginning with a letter, up to 28 characters.');
   need((new Set(header)).size===header.length,'All columns must be distinct. Reserve generation and outcome.');
   const batches=[];
   let batch=null;
   lines.forEach((s,i)=>{
     const parts=split(s),line=i+2;
     need(parts.length===header.length,'Evidence row '+line+' has the wrong number of columns.');
     const g=parts.shift();
     need(/^[1-9][0-9]{0,8}$/.test(g),'Generation on row '+line+' must be a positive integer of at most nine digits.');
     const generation=Number(g);
     need(!batch||generation>=batch.generation,'Keep evidence in generation order. Check row '+line+'.');
     if(batch?.generation!==generation){
       need(batches.length<limits.generations,'Use up to 64 generations.');
       batch={generation,rows:[]};batches.push(batch)
     }
     need(parts.every(z=>z==='0'||z==='1'),'Use 0 or 1 for each input and outcome on row '+line+'.');
     const y=Number(parts.pop()),v=Object.fromEntries(features.map((f,j)=>[f,parts[j]==='1']));
     batch.rows.push({line,v,y,key:parts.join('')})
   });
   return {features,batches,rows:n}
 }
 function candidates(defs,features){
   need(Array.isArray(defs)&&defs.length<=limits.definitions,'Use an array of up to 16 expanded definitions.');
   const names=new Set();
   for(const d of defs){
     need(d&&id(d.name)&&!names.has(d.name),'Use unique concept names.');
     names.add(d.name)
   }
   const skipped=[],usable=[];
   for(const d of defs){
     let size=0;
     const fields=new Set();
     function inspect(t){
       need(++size<=96,'Use up to 96 nodes in an expanded forecast condition.');
       if(id(t)){
         need(!names.has(t),'Expand every concept reference before evidence review.');
         fields.add(t);return v=>v[t]
       }
       need(Array.isArray(t)&&['and','or','not','implies'].includes(t[0])&&t.length===(t[0]==='not'?2:3),'Malformed Boolean condition for '+d.name+'.');
       const a=inspect(t[1]);if(t[0]==='not')return v=>!a(v);
       const b=inspect(t[2]);return t[0]==='and'?v=>a(v)&&b(v):t[0]==='or'?v=>a(v)||b(v):v=>!a(v)||b(v)
     }
     const direct=inspect(d.body),formula=Syntax10.formula(d.body);
     const missing=[...fields].filter(f=>!features.includes(f));
     if(missing.length){skipped.push({name:d.name,missing});continue}
     const independently=Recheck.compile(formula,features);
     const read=v=>{
       const a=direct(v);
       need(typeof a==='boolean'&&a===independently(v),'Truth readings differ for '+d.name+'.');
       return Number(a)
     };
     usable.push({name:d.name,body:copy(d.body),formula,size,read})
   }
   usable.sort((a,b)=>a.size-b.size||(a.name<b.name?-1:a.name>b.name?1:0));
   return {usable,skipped}
 }
 function stats(n,errors,baselineErrors){
   return {n,errors,baselineErrors,gain:baselineErrors-errors,accuracy:1-errors/n,baselineAccuracy:1-baselineErrors/n}
 }
 function run(defs,csv){
   const {features,batches,rows}=parse(csv),{usable,skipped}=candidates(defs,features);
   const warnings=skipped.map(x=>'Skipped '+x.name+'. Missing '+x.missing.join(', ')+'.');
   if(!usable.length)warnings.push('No eligible meanings have a complete set of inputs. Only the baseline is scored.');
   const generations=[],history=[],opened=[],ever=new Set(),seen=new Set();
   let active=null,baseline=0,repeated=0,gaps=false,errors=0,baseErrors=0;
   for(const batch of batches){
     const g=batch.generation,n=batch.rows.length,forecastVersion=active?opened.length:null;
     if(generations.length&&g!==generations.at(-1).generation+1)gaps=true;
     // Evaluate prior predictions and all candidate alternatives. Each
     // alternative is checked with an independent expression interpreter.
     const repeat=batch.rows.filter(x=>seen.has(x.key)).length;
     for(const r of batch.rows)seen.add(r.key);
     repeated+=repeat;
     const positives=batch.rows.reduce((a,r)=>a+r.y,0);
     const result=usable.map(c=>{
       let yes=0,bad=0;
       for(const r of batch.rows){
         const guess=c.read(r.v);yes+=guess;bad+=Number(guess!==r.y)
       }
       return {yes,bad}
     });
     const fallback=baseline?n-positives:positives;
     const mistakes=active?result[usable.indexOf(active)].bad:fallback;
     errors+=mistakes;baseErrors+=fallback;
     history.unshift({n,positives,result});if(history.length>weights.length)history.pop();
     const sum=f=>history.reduce((s,row,j)=>s+weights[j]*f(row),0);
     const total=sum(z=>z.n),trueUnits=sum(z=>z.positives);
     const constant=Math.min(trueUnits,total-trueUnits),nextBaseline=Number(trueUnits*2>total);
     const ranking=usable.map((c,i)=>{
       const yes=sum(z=>z.result[i].yes),bad=sum(z=>z.result[i].bad),support=Math.min(yes,total-yes);
       const margin=constant-bad,enough=total>=policy.minRows*scale&&support>=policy.minEach*scale;
       const viable=enough&&margin>0,eligible=viable&&20*margin>=total;
       const score={name:c.name,errors:result[i].bad,loss:bad/total,margin:margin/total,
         support:support/scale,yes:yes/scale,no:(total-yes)/scale,enough,viable,eligible};
       return {c,bad,score}
     });
     // Stable order gives tie priority to the smaller primitive expression,
     // then to the lexically earlier name. Keep a viable incumbent on ties.
     let best=null;
     for(const x of ranking)if(x.score.eligible&&(!best||x.bad<best.bad))best=x;
     const current=ranking.find(x=>x.c===active),sound=!!current?.score.viable;
     const keep=sound&&(!best||20*(current.bad-best.bad)<total);
     const chosen=keep?current:best,next=chosen?.c||null;
     const before=active?.name||null,after=next?.name||null;
     const action=before===after?(active?'retain':'wait'):!next?'retire':active?'revise':ever.has(after)?'reinstate':'adopt';
     const pp=x=>(100*x).toFixed(2)+' percentage points';
     const why=()=>{
       if(action==='wait'){
         if(!usable.length)return 'No complete input binding.';
         if(!ranking.some(x=>x.score.enough))return 'Insufficient weighted support for both truth values.';
         return 'No supported condition beats the best constant by five percentage points.'
       }
       if(action==='retire')return !current.score.enough?'Support has fallen below the minimum.':'The current condition no longer beats the best constant.';
       if(action==='retain')return 'The current condition still beats the best constant. No supported alternative improves on it by five percentage points.';
       if(action==='revise'&&sound)return after+' reduces weighted error by '+pp((current.bad-chosen.bad)/total)+' against '+before+'.';
       return (action==='revise'?before+' no longer qualifies. ':'')+after+' beats the best constant by '+pp(chosen.score.margin)+'.'
     };
     const reason=why();
     if(next&&active!==next){
       ever.add(after);
       opened.push({version:opened.length+1,name:after,body:copy(next.body),formula:next.formula,
         from:g,action,reason,predecessor:forecastVersion})
     }
     active=next;
     const version=active?opened.length:null;
     generations.push({generation:g,...stats(n,mistakes,fallback),before,after,forecastVersion,version,action,reason,
       baseline,nextBaseline,positives,repeat,effectiveRows:total/scale,constantLoss:constant/total,
       scores:ranking.map(x=>x.score)});
     baseline=nextBaseline
   }
   // An open version never changes its formula. Its interval of forecasts is
   // (from, until] because the generation's decision follows its evaluation.
   const versions=opened.map(x=>{
     const stop=generations.find(g=>g.forecastVersion===x.version&&g.version!==x.version);
     return {...x,until:stop?.generation??null,endReason:stop?.reason??null}
   });
   const states=defs.map(d=>{
     const name=d.name,latest=versions.filter(v=>v.name===name).at(-1)?.version??null;
     return {name,latest,state:name===active?.name?'active':latest?'retired':skipped.some(s=>s.name===name)?'unavailable':'candidate'}
   });
   if(repeated)warnings.push(repeated+' rows repeat input patterns from a previous generation.');
   if(gaps)warnings.push('The window counts supplied batches. Gaps between generation numbers add no decay.');
   if(batches.length===1)warnings.push('No later generation has tested this decision.');
   return {features,rows,policy,generations,versions,states,active:active?.name||null,skipped,
     totals:stats(rows,errors,baseErrors),warnings,repeated,verified:true}
 }
 function replay(defs,csv,record){
   try{return same(run(defs,csv),typeof record==='string'?JSON.parse(record):record)}catch{return false}
 }
 function demo(){
   const defs=['Badge & Trained','Badge & Trained & !Suspended','Badge & Trained & !Suspended & Morning',
      'Badge & Trained & !Suspended & Morning & Escort','Badge & Trained & !Suspended & Morning & !Escort']
     .map((s,i)=>({name:['Base','Cleared','DayPass','Guided','Solo'][i],body:Syntax10.expression(s)}));
   const lines=['generation,Badge,Trained,Suspended,Morning,Escort,Briefed,outcome'];
   for(let g=1;g<=8;g++)for(const [b,t,s] of [[1,1,0],[1,1,1],[1,0,0],[0,1,0]])for(let j=0;j<8;j++){
     const m=j>>2,e=(j>>1)&1,f=j&1,cleared=b&&t&&!s;
     const outcome=Number(g===5||g===6?false:g===3||g===4?cleared&&m:cleared);
     lines.push([g,b,t,s,m,e,f,outcome].join(','))
   }
   return {defs,csv:lines.join('\n')}
 }
 return Object.freeze({run,replay,demo,limits,policy})
})();

// Recursive, dependency-ordered concepts. The primitive reader is isolated:
// no formula parser, pre-existing dictionary, model cache or source metadata.
// In a definition, declare one sign and use earlier signs as ordinary operands.
// The sign centre shows the main connective (equality for a bare alias).
// Consecutive dots on the rim count dependency levels including the concept.
const Glyph12=(()=>{
 'use strict';
 const need=(ok,msg)=>{if(!ok)throw Error(msg)};
 const infix=new Set('implies and or given lt le gt ge eq ne'.split(' '));
 const ink='#163d38',green='#006b59',blue='#25598c',purple='#714b93',orange='#a04423';
 const families=[
  'lab context roles frame type object allow scope at',
  'agent prior sample send trust withdraw take say edge',
  'uniform threshold coin cause observe do decide chance confidence',
  'ask query ensemble vary mass sense independent report require',
  'validate invariant possible equivalent expect mean justify for when',
  'if plan belief happens absent deny',
  'not and or implies given lt le eq ne ge gt'
 ].map(s=>s.split(' '));
 const own=(x,k)=>Object.hasOwn(x,k);
 const shapes=Object.create(null),paint=Object.create(null);
 // Six silhouettes with a different inner edge for each member of the family.
 const crown=[
 [[0,5],[5,0],[15,0],[20,5]],[[0,5],[10,0],[20,5]],
 [[0,0],[7,0],[10,5],[13,0],[20,0]],[[0,0],[20,0],[15,5],[20,10]],
 [[0,0],[6,4],[10,0],[14,4],[20,0]],[[0,0],[20,0],[20,5],[14,5],[14,9],[20,9]]
 ];
 const base=[
 [[20,20],[0,20]],[[20,15],[10,20],[0,15]],[[20,20],[13,20],[10,13],[7,20],[0,20]],
 [[20,20],[0,12]],[[20,15],[15,20],[5,20],[0,15]],
 [[20,20],[13,20],[13,12],[7,12],[7,20],[0,20]],[[20,12],[0,20]],
 [[20,20],[10,14],[0,20]],[[20,20],[0,20],[0,15],[6,15],[6,11],[0,11]]
 ];
 const put=(k,p)=>{shapes[k]=p};
 families.forEach((arr,i)=>arr.forEach((k,j)=>{
   if(i<6)put(k,crown[i].concat(base[j]));
   paint[k]=[blue,purple,green,blue,orange,purple,green][i]
 }));
 const p=(k,n)=>put(k,n.match(/\d+,\d+/g).map(x=>x.split(',').map(Number)));
 // A directed arrow is the same connective facing either way.
 p('implies','0,7 11,7 11,0 20,10 11,20 11,13 0,13');
 p('not','0,0 20,0 20,20 14,20 14,6 0,6');
 p('and','0,20 8,0 12,0 20,20 14,20 10,10 6,20');
 p('or','0,0 6,0 10,10 14,0 20,0 12,20 8,20');
 p('given','0,0 15,0 15,12 20,12 10,20 0,12 5,12 5,5 0,5');
 p('lt','0,10 20,0 20,6 11,10 20,14 20,20');
 p('eq','0,0 20,0 20,6 4,6 4,14 20,14 20,20 0,20');
 p('ne','0,2 12,2 13,0 18,0 17,2 20,2 20,7 15,7 12,13 20,13 20,18 10,18 9,20 4,20 5,18 0,18 0,13 7,13 10,7 0,7');
 p('le','0,7 20,0 20,5 11,8 20,11 20,14 4,14 4,16 20,16 20,20 0,20');
 const reflect=z=>z.map(([x,y])=>[20-x,y]);
 put('gt',reflect(shapes.lt));put('ge',reflect(shapes.le));
 p('invariant','0,0 5,0 8,8 12,8 15,0 20,0 12,20 8,20');
 p('possible','0,0 20,0 20,20 0,20 0,16 15,16 15,12 5,12 5,8 15,8 15,4 0,4');
 p('equivalent','0,0 20,0 20,4 3,4 3,8 20,8 20,12 3,12 3,16 20,16 20,20 0,20');
 p('validate','0,10 4,6 8,11 16,0 20,4 8,20');
 p('require','0,0 5,0 5,8 20,8 20,12 5,12 5,20 0,20');
 p('cause','0,0 9,0 20,10 9,20 0,20 11,10');
 p('observe','0,10 6,2 10,0 14,2 20,10 14,18 10,20 6,18');
 p('do','0,0 20,0 20,6 13,6 13,20 7,20 7,6 0,6');
 p('agent','0,20 2,14 7,11 4,7 4,3 8,0 12,0 16,3 16,7 13,11 18,14 20,20');
 p('send','0,0 20,10 0,20 4,12 13,10 4,8');
 p('ask','0,4 5,0 15,0 20,4 20,9 13,13 13,20 7,20 7,10 14,7 14,5 6,5 6,8 0,8');
 p('for','0,0 20,0 20,4 5,4 5,16 20,16 20,20 0,20 0,13 2,10 0,7');
 p('scope','0,0 20,0 20,5 5,5 5,15 20,15 20,20 0,20');
 p('plan','0,0 20,0 15,6 20,12 4,12 4,20 0,20');
 p('belief','0,10 5,5 5,0 15,0 15,5 20,10 10,20');
 p('define','0,0 8,0 10,3 12,0 20,0 20,17 13,17 10,20 7,17 0,17 0,5 3,5 3,14 7,14 7,4 0,4');
 paint.define='#734c92';

 const colors=k=>paint[k]||green;
 const bounds=pts=>{const x=pts.map(p=>p[0]),y=pts.map(p=>p[1]);return {l:Math.min(...x),r:Math.max(...x),t:Math.min(...y),b:Math.max(...y)}};
 function signature(pts){
   const {l,r,t,b}=bounds(pts);need(r>l&&b>t,'Flat polygon.');
   const a=pts.map(([x,y])=>[Math.round((x-l)*20/(r-l)),Math.round((y-t)*20/(b-t))].join(','));
   if(a[0]===a.at(-1))a.pop();
   return [a,a.slice().reverse()].flatMap(v=>v.map((_,i)=>v.slice(i).concat(v.slice(0,i)).join(' '))).sort()[0]
 }
 const code=new Map();
 function index(k,pts,flipped=false){
   const s=signature(pts);need(!code.has(s),'Duplicated silhouette '+k+' and '+code.get(s)?.k);code.set(s,{k,flipped})
 }
 for(const [k,pts] of Object.entries(shapes))index(k,pts);
 index('implies',reflect(shapes.implies),true);
 const encode=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const pts=a=>a.map(v=>v.join(',')).join(' ');
 function motif(k,x,y,size=22,c=colors(k)){
   need(own(shapes,k),'Unknown figure '+k);
   return '<polygon points="'+pts(shapes[k].map(([u,v])=>[x+u*size/20,y+v*size/20]))+'" fill="'+c+'"/>'
 }
 function lexicon(tree){
   const vocab=new Set();
   const walk=n=>typeof n==='string'?vocab.add(n):n.slice(1).forEach(walk);
   tree.forEach(walk);return Array.from(vocab)
 }
 const glyphs=[[[0,0],[20,0],[20,20],[0,20]],[[0,10],[10,0],[20,10],[10,20]],[[0,20],[10,0],[20,20]],[[0,0],[10,20],[20,0]],[[0,0],[20,10],[0,20]],[[0,10],[20,0],[20,20]],[[0,7],[7,7],[7,0],[13,0],[13,7],[20,7],[20,13],[13,13],[13,20],[7,20],[7,13],[0,13]],[[0,0],[20,0],[12,10],[20,20],[0,20],[8,10]]];
 const satellites=[[0,-1],[.707,-.707],[1,0],[.707,.707],[0,1],[-.707,.707],[-1,0],[-.707,-.707]];
 const point=(x,y,r,fill,stroke)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.6"/>';
 const fraction=n=>Math.round(n*1000)/1000;
 function glyph(i,x,y){
   need(i>=0&&i<2048,'Use a key of up to 2,048 distinct vocabulary entries.');
   let s=point(x,y,20,'#fffefa',blue)+'<polygon points="'+pts(glyphs[i%8].map(([a,b])=>[x+(a-10)*.75,y+(b-10)*.75]))+'" fill="'+blue+'"/>';
   const mask=Math.floor(i/8);
   for(let k=0;k<8;k++)if(mask&(1<<k)){
     const [u,v]=satellites[k];s+=point(fraction(x+15*u),fraction(y+15*v),2.1,orange,orange)
   }
   return s
 }
 const validKey=a=>{need(Array.isArray(a)&&a.length>0&&a.length<=2048&&a.every(x=>typeof x==='string'&&x.length>0&&x.length<=160&&!/[\s<>]/.test(x))&&new Set(a).size===a.length,'Expected a vocabulary of distinct simple names or literal values.')};
 const rgb={and:'#066756',or:'#345e9b',not:'#9e432b',implies:'#71488c'};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const id=n=>typeof n==='string'&&/^[a-zA-Z][a-zA-Z_0-9]{0,27}$/.test(n);
 const simple=d=>({name:d.name,body:d.body});
 const fm=(u,v)=>[fraction(u),fraction(v)];
 const poly=(arr,c)=>'<polygon points="'+pts(arr)+'" fill="'+c+'"/>';
 // Vocabulary rings keep the original 8 possible bearings. Concept signs use
 // 16 bearings. One dot is a primitive-level definition, not a model fact.
 const rim=Array.from({length:16},(_,i)=>i%2?[Math.sin(Math.PI*i/8),-Math.cos(Math.PI*i/8)]:satellites[i/2]);
 function design(d,known,reserved){
   const roots=[],refs=new Set();let count=0,depth=1;
   function visit(t){
     need(++count<=96,'A concept formula has at most 96 nodes.');
     if(typeof t==='string'){
       need(id(t),'Expected an event or concept name.');
       if(reserved.has(t)){
         const e=known.get(t);
         need(e,'A definition may only use earlier concepts.');
         refs.add(e.seal.identity);
         depth=Math.max(depth,e.seal.depth+1)
       }
       return
     }
     need(Array.isArray(t)&&typeof t[0]==='string'&&own(rgb,t[0])&&t.length===(t[0]==='not'?2:3),'Expected a Boolean expression in this definition.');
     roots.push(t[0]);t.slice(1).forEach(visit)
   }
   visit(d.body);
   const root=roots[0]||'eq',lobes=Math.min(8,roots.length+3);
   // Preserve earlier zero-parameter signs at the first level. At later
   // levels the contour also depends on the identities of nested signs.
   let stamp=47;
   const spelling=JSON.stringify([[...refs],d.body,d.name]);
   for(let i=0;i<spelling.length;i++)stamp=(stamp*137+spelling.charCodeAt(i)+i)%2147483647;
   const start=depth===16?0:2*(stamp%8);
   const petals=[],tau=2*Math.PI;
   let n=Math.floor(stamp/8);
   for(let j=0;j<lobes;j++){
      const shape=n%5;n=Math.floor(n/5);
      const notch=[.51,.58,.47,.55,.50][shape];
      const arch=[.71,.69,.72,.64,.66][shape];
      const spread=[.17,.24,.105,.19,.11][shape];
      for(const [a,r] of [[-.5,notch],[-spread,arch-.025],[0,arch],[spread,arch-.025]]){
        const angle=tau*(j+a)/lobes;
        petals.push([Math.round(100*r*Math.sin(angle))/100,Math.round(-100*r*Math.cos(angle))/100])
      }
   }
   return {root,petals,start,depth}
 }
 function signatureOf(s){
   const curve=s.petals.map(([x,y])=>Math.round(100*x)+','+Math.round(100*y));
   const path=[curve,curve.slice().reverse()].flatMap(arr=>arr.map((_,i)=>arr.slice(i).concat(arr.slice(0,i)).join(' '))).sort()[0];
   return s.root+' '+s.start+' ' +s.depth+' '+path
 }
 function library(defs){
   need(Array.isArray(defs)&&defs.length<=16,'Use at most sixteen definitions.');
   const names=new Map(),signed=new Map(),reserved=new Set();
   for(const d of defs){
     need(d&&id(d.name)&&!reserved.has(d.name),'Each concept needs a distinct valid name.');
     need(d.params===undefined||(Array.isArray(d.params)&&!d.params.length),'Specialise the definition before drawing it.');
     reserved.add(d.name)
   }
   for(const d of defs){
     const seal=design(d,names,reserved);
     // A depth-16 definition occupies the last slot in a 16-level chain.
     // At every other depth, 16 bearings suffice even if all contours match.
     for(let i=0;i<16;i++){
       seal.identity=signatureOf(seal);
       if(!signed.has(seal.identity))break;
       seal.start=(seal.start+1)%16
     }
     need(!signed.has(seal.identity),'Ambiguous concept signs.');
     const entry={...simple(d),seal};
     names.set(d.name,entry);signed.set(seal.identity,entry)
   }
   return {names,signed}
 }
 function mark(s,x,y,r=21){
   const c=rgb[s.root]||purple,scale=([u,v])=>fm(x+r*u,y+r*v);
   let art=point(x,y,r,'#fffefa',c);
   art+=poly(s.petals.map(scale),c);
   art+=poly(shapes[s.root].map(([a,b])=>scale([(a-10)*.030,(b-10)*.030])),'#fffefa');
   for(let i=0;i<s.depth;i++){
     const [u,v]=rim[(s.start+i)%16];
     const [a,b]=scale([u*.835,v*.835]);
     art+=point(a,b,1.35,c,c)
   }
   return art
 }
 function decipher(o,core,dots){
   need(dots.length&&dots.length<=16&&o.nodes.length===dots.length+2,'Invalid satellite count on a concept.');
   const pos=v=>[(v.x-o.x)/o.rad,(v.y-o.y)/o.rad];
   const centered=v=>Math.hypot(...pos(v))<.09;
   core.sort((a,b)=>(a.r-a.l)-(b.r-b.l));
   const [inside,outer]=core;
   const root=code.get(signature(inside.pts));
   need(root&&(own(rgb,root.k)||root.k==='eq')&&!root.flipped&&centered(inside)&&Math.abs((inside.r-inside.l)/o.rad-.60)<.025&&Math.abs((inside.b-inside.t)/o.rad-.60)<.025,'Unknown center of a concept sign.');
   const petals=outer.pts.map(([x,y])=>[(x-o.x)/o.rad,(y-o.y)/o.rad]);
   if(same(petals[0],petals.at(-1)))petals.pop();
   need(petals.length>=12&&petals.length<=32&&!(petals.length%4)&&petals.every(v=>Math.hypot(...v)<.75),'Malformed concept rosette.');
   const seen=new Set();
   for(const dot of dots){
     const [x,y]=pos(dot);
     const k=rim.findIndex(([u,v])=>Math.hypot(x-.835*u,y-.835*v)<.065);
     need(!dot.nodes.length&&dot.rad<o.rad*.15&&k>=0&&!seen.has(k),'Misplaced or extra concept satellite.');seen.add(k)
   }
   const start=seen.size===16?0:Array.from(seen).find(n=>!seen.has((n+15)%16));
   need(start!==undefined&&dots.every((_,i)=>seen.has((start+i)%16)),'A concept needs one consecutive arc of satellites.');
   return {ink:signatureOf({root:root.k,petals,start,depth:dots.length})}
 }

 function layout(tree,key=null){
   need(Array.isArray(tree)&&tree.length,'A drawing needs at least one frame.');
   if(key)validKey(key);
   const build=(n,path)=>{
     if(n?.seal)return {path,n,w:46,h:46};
     if(typeof n==='string'){
       const i=key?key.indexOf(n):-1;
       need(!key||i>=0,'The key has no sign for '+n+'.');
       return {path,n,i,w:key?44:Math.max(32,Math.ceil(11*n.length)+16),h:key?44:32}
     }
     need(Array.isArray(n)&&own(shapes,n[0]),'Unrecognised visual operation.');
     const k=n[0],kids=n.slice(1).map((v,i)=>build(v,path.concat(i+1)));
     let w=0,h=0;
     if(k==='scope'){
       w=Math.max(...kids.map(t=>t.w),44)+60;h=12;
       for(const t of kids){t.x=44;t.y=h;h+=t.h+9}
       return {path,n,k,kids,w,h,px:12,py:17}
     }
     h=Math.max(32,...kids.map(t=>t.h))+16;w=12;
     const mid=infix.has(k);let px=12;
     if(!mid)w+=34;
     for(const [i,t] of kids.entries()){
       if(mid&&i===1){px=w+1;w+=34}
       t.x=w;t.y=(h-t.h)/2;w+=t.w+10
     }
     return {path,n,k,kids,w:w+2,h,px,py:(h-22)/2}
   };
   const nodes=tree.map((n,i)=>build(n,[i])),items=[],body=[];
   let y=12,width=Math.max(...nodes.map(t=>t.w),100)+24;
   function render(o,x,y,d){
     const {n,k,w,h,path}=o;
     items.push({path,x,y,w,h,k:k||null,n,px:k?x+o.px:null,py:k?y+o.py:null});
     if(n?.seal){body.push(mark(n.seal,x+w/2,y+h/2));return}
     if(!k){
       body.push(key?glyph(o.i,x+w/2,y+h/2):'<text x="'+(x+w/2)+'" y="'+(y+h/2)+'" font-family="DejaVu Sans Mono,monospace" font-size="17" font-weight="600" text-anchor="middle" dominant-baseline="central" fill="'+ink+'">'+encode(n)+'</text>');return
     }
     const c=colors(k),shade=c===orange?'#fff3e8':c===green?'#eaf5ee':c===purple?'#f4effa':'#edf4fb';
     body.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+(d?12:8)+'" fill="'+(d%2?'#fffefa':shade)+'" stroke="'+c+'" stroke-width="'+(d?1.4:1.8)+'"/>');
     body.push(motif(k,x+o.px,y+o.py));
     for(const child of o.kids)render(child,x+child.x,y+child.y,d+1)
   }
   for(const t of nodes){render(t,12,y,0);y+=t.h+12}
   const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+y+'" viewBox="0 0 '+width+' '+y+'">\n'+body.join('\n')+'\n</svg>';
   return {svg,items,width,height:y}
 }

 // Restricted SVG reader. Decode primitive coordinates only. Never insert imported XML into the DOM.
 const attrs={svg:'xmlns viewBox width height',rect:'x y width height rx ry',polygon:'points',circle:'cx cy r',text:'x y font-size font-family font-weight text-anchor dominant-baseline'};
 const style=['fill','stroke','stroke-width'];
 function attributes(k,s){
   const a={},ok=attrs[k].split(' ').concat(style);let pos=0;
   const re=/\s+([A-Za-z-]+)\s*=\s*(?:"([^"<>]*)"|'([^'<>]*)')/gy;
   while(pos<s.length&&s.slice(pos).trim()){
     re.lastIndex=pos;const m=re.exec(s);need(m&&ok.includes(m[1])&&!own(a,m[1]),'Unsupported or repeated attribute in '+k+'. Use absolute primitive geometry.');
     const v=m[2]??m[3];need(!/[;&<>]/.test(v)&&!/url\s*\(/i.test(v),'External references are not allowed.');
     a[m[1]]=v;pos=re.lastIndex
   }
   return a
 }
 const num=s=>{need(typeof s==='string'&&/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)&&Math.abs(+s)<=5000000,'Use finite SVG coordinates.');return +s};
 const list=s=>{need(typeof s==='string'&&s.length<=2000,'Invalid coordinate list.');return s.trim().split(/[\s,]+/).map(num)};
 function scan(svg){
   need(typeof svg==='string'&&svg.length<=12000000,'Use a drawing up to 12 MB.');
   const source=svg.trim(),head=/^<svg(\s[^<>]*|)>/.exec(source);
   need(head&&source.endsWith('</svg>'),'Use an SVG of rectangles, polygons, circles and labels.');
   const root=attributes('svg',head[1]),nodes=[];
   need(!root.xmlns||root.xmlns==='http://www.w3.org/2000/svg','Unexpected SVG namespace.');
   for(const k of ['width','height'])if(root[k]!=null)need(num(root[k])>0,'A drawing must have a positive viewport.');
   let box=null;
   if(root.viewBox){
     const a=list(root.viewBox);need(a.length===4&&a[2]>0&&a[3]>0,'Invalid viewBox.');
     box={l:a[0],t:a[1],r:a[0]+a[2],b:a[1]+a[3]}
   }
   let pos=head[0].length;
   const re=/\s*(<(rect|circle|polygon)\b([^<>]*?)\/\s*>|<text\b([^<>]*)>([^<>]*)<\/text>)/gy;
   while(pos<source.length-6){
     re.lastIndex=pos;const m=re.exec(source);
     if(!m){need(!source.slice(pos,-6).trim(),'Unknown SVG content. Use only flat geometry without metadata, transforms or scripts.');break}
     need(nodes.length<60000,'Too many marks.');
     pos=re.lastIndex;
     const k=m[2]||'text',a=attributes(k,m[3]??m[4]),o={k,start:pos-m[1].length,end:pos,nodes:[]};
     if(a['font-size']!==undefined)need(num(a['font-size'])>0,'Invisible label.');
     if(['none','transparent'].includes(a.fill))need(a.stroke&&!['none','transparent'].includes(a.stroke)&&(!a['stroke-width']||num(a['stroke-width'])>0),'Invisible mark.');
     if(k==='polygon'){
       const p=list(a.points);need(p.length>=6&&p.length<=80&&p.length%2===0,'Malformed polygon.');
       o.pts=Array.from({length:p.length/2},(_,i)=>p.slice(2*i,2*i+2));Object.assign(o,bounds(o.pts));
       need(o.r>o.l&&o.b>o.t,'Polygon has zero area.')
     }else if(k==='circle'){
       const x=num(a.cx),y=num(a.cy),r=num(a.r);need(r>0,'Circle must have positive radius.');
       Object.assign(o,{l:x-r,r:x+r,t:y-r,b:y+r,rad:r})
     }else{
       const x=num(a.x),y=num(a.y);
       if(k==='text'){
         need(/^[a-zA-Z0-9_.$:+/-]{1,100}$/.test(m[5]),'A label holds one name or literal. Instructions are not allowed.');
         Object.assign(o,{l:x,t:y,r:x,b:y,value:m[5]})
       }else{
         const w=num(a.width),h=num(a.height);need(w>0&&h>0,'Frame must have positive size.');
         Object.assign(o,{l:x,t:y,r:x+w,b:y+h})
       }
     }
     if(box)need(o.l>=box.l&&o.r<=box.r&&o.t>=box.t&&o.b<=box.b,'A mark falls outside the viewBox.');
     o.x=(o.r+o.l)/2;o.y=(o.t+o.b)/2;nodes.push(o)
   }
   need(nodes.length,'No drawing.');return {source,nodes}
 }
 const contains=(a,b)=>a.l<b.l&&a.r>b.r&&a.t<b.t&&a.b>b.b;
 function partition(nodes){
   const top=[],open=[];
   nodes.sort((a,b)=>a.t-b.t||a.l-b.l);
   for(const o of nodes){
     let parent=null;
     for(let j=open.length-1;j>=0;j--){
       const a=open[j];if(a.b<o.t){open.splice(j,1);continue}
       if(o.l>a.r||o.r<a.l)continue;
       need(contains(a,o),'Touching or crossing frames. Separate the marks or enclose them completely.');
       if(!parent)parent=a
     }
     (parent?parent.nodes:top).push(o);
     if(o.k==='rect'||(o.k==='circle'&&parent?.k!=='circle'))open.push(o);
     need(open.length<512,'Too many overlapping frames.')
   }
   need(top.every(t=>t.k==='rect'),'Every statement needs an outer rectangle.');
   for(let i=1;i<top.length;i++)need(top[i-1].b<top[i].t,'Separate the top-level statements vertically.');
   return top
 }
 const cores=glyphs.map(signature);
 function leaf(o,key){
   if(o.k==='text')return o.value;
   need(o.k==='circle','Expected an operand.');
   const core=o.nodes.filter(t=>t.k==='polygon'),dots=o.nodes.filter(t=>t.k==='circle');
   if(core.length===2)return decipher(o,core,dots);
   need(key,'This symbol needs its shared vocabulary key.');
   need(core.length===1&&dots.length+1===o.nodes.length,'Each ring needs one central shape and optional dots.');
   const v=core[0],i=cores.indexOf(signature(v.pts));
   need(i>=0&&Math.hypot(v.x-o.x,v.y-o.y)<o.rad*.15&&v.r-v.l<1.2*o.rad&&v.b-v.t<1.2*o.rad,'Unknown or displaced central sign.');
   let mask=0;
   for(const u of dots){
     const x=(u.x-o.x)/o.rad,y=(u.y-o.y)/o.rad;
     const j=satellites.findIndex(([a,b])=>Math.hypot(x-.75*a,y-.75*b)<.11);
     need(!u.nodes.length&&j!==-1&&u.rad<.2*o.rad&&!(mask&(1<<j)),'Ambiguous vocabulary mark.');mask|=1<<j
   }
   const value=key[i+mask*8];need(value!==undefined,'This shape has no entry in the selected key.');return value
 }
 function inspect(svg,key=null){
   if(key)validKey(key);
   const {source,nodes}=scan(svg),frames=partition(nodes),items=[];
   const rec=(o,path)=>{
     need(path.length<=130,'Too many levels of nesting.');
     const record={o,path};items.push(record);
     if(o.k!=='rect'){record.n=leaf(o,key);return record.n}
     const operators=o.nodes.filter(t=>t.k==='polygon'),args=o.nodes.filter(t=>t.k!=='polygon');
     need(operators.length===1,'Each frame needs one operator polygon.');
     const op=operators[0],kind=code.get(signature(op.pts));
     need(kind,'Unrecognized operator silhouette.');const {k,flipped}=kind;
     if(k==='scope'){
       args.sort((a,b)=>a.y-b.y);need(args.length&&args.every((a,i)=>a.l>op.r&&(!i||a.t>args[i-1].b)),'A scope stacks its children vertically to the right of its mark.');
     }else{
       const all=[...o.nodes].sort((a,b)=>a.x-b.x);
       need(all.every((a,i)=>!i||all[i-1].r<a.l),'Ambiguous horizontal reading order.');
       args.sort((a,b)=>a.x-b.x);
       if(infix.has(k))need(args.length===2&&all[1]===op,'A binary connective belongs between two operands.');
       else need(all[0]===op,'The operator must precede its arguments.');
       if(k==='not')need(args.length===1,'A negation has one operand.');
       if(flipped)args.reverse()
     }
     Object.assign(record,{op,k,flipped});
     record.n=[k,...args.map((a,i)=>rec(a,path.concat(i+1)))];return record.n
   };
   const tree=frames.map((o,i)=>rec(o,[i]));return {tree,items,source}
 }
 // Bind a geometric sign at every reference, including nested definitions.
 function encodeNode(n,names,depth=0){
   need(depth<=125,'Too many levels of nesting.');
   if(typeof n==='string'){
     const d=names.get(n);return d?{seal:d.seal}:n
   }
   need(Array.isArray(n)&&typeof n[0]==='string'&&own(shapes,n[0])&&n[0]!=='define','Expected a geometric model expression.');
   return [n[0],...n.slice(1).map(t=>encodeNode(t,names,depth+1))]
 }
 const header=(d,names)=>['define',{seal:d.seal},d.name,encodeNode(d.body,names)];
 function dictionary(tree,defs=[]){
   const all=defs.map(d=>['define',d.name,d.body]);
   return lexicon(all.concat(tree))
 }
 function image(tree,defs=[],key=null,headers=true){
   need(Array.isArray(tree),'Expected a list of statements.');
   const {names}=library(defs);
   const rows=headers?Array.from(names.values(),d=>header(d,names)):[];
   return layout(rows.concat(tree.map(n=>encodeNode(n,names))),key).svg
 }
 function draw(tree,defs=[],key=null){return image(tree,defs,key)}
 function read(svg,key=null){
   const rows=inspect(svg,key).tree,definitions=[],declared=new Set(),seen=new Map();
   let n=0;
   while(rows[n]?.[0]==='define'){
     const v=rows[n++];
     need(n<=16&&v.length===4&&v[1]?.ink&&id(v[2])&&!declared.has(v[2]),'Expected up to sixteen distinct, signed definitions.');
     declared.add(v[2])
   }
   function decode(v){
     if(typeof v==='string'){
       need(!declared.has(v),'A concept name must be replaced by its sign.');
       return v
     }
     if(v?.ink){
       const name=seen.get(v.ink);
       need(name,'A concept sign must be declared before use.');
       return name
     }
     need(Array.isArray(v)&&v[0]!=='define','A definition belongs in the header.');
     return [v[0],...v.slice(1).map(decode)]
   }
   for(let i=0;i<n;i++){
     const [,mark,name,expr]=rows[i];
     need(!seen.has(mark.ink),'Repeated concept sign.');
     const body=decode(expr);
     definitions.push({name,body});seen.set(mark.ink,name)
   }
   // The visible dictionary determines the names of prior signs. Regenerate
   // each expected contour and depth before accepting the reconstructed model.
   const {signed}=library(definitions);
   for(const [sign,name] of seen)need(signed.get(sign)?.name===name,'Definition and concept sign disagree.');
   return {tree:rows.slice(n).map(decode),defs:definitions}
 }
 function entryFor(d,defs){
   const {names}=library(defs.some(e=>e.name===d.name)?defs:[...defs,d]),entry=names.get(d.name);
   need(entry&&same(simple(d),simple(entry)),'A name and definition disagree.');return {entry,names}
 }
 function icon(d,defs=[d]){
   const {entry}=entryFor(d,defs);
   return '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">'+mark(entry.seal,24,24)+'</svg>'
 }
 function definition(d,defs=[d],key=null){
   const {entry,names}=entryFor(d,defs);
   return layout([header(entry,names)],key).svg
 }
 function figure(value,defs=[],key=null){
   const rows=Array.isArray(value)&&Array.isArray(value[0])?value:[value];
   return image(rows,defs,key,false)
 }
 return Object.freeze({read,draw,lexicon:dictionary,icon,definition,figure})

})();

// A reversible dictionary, a separate logical quotient, and a revisable forecast.
const Ontology12=(()=>{
 'use strict';
 const O=Origin12,S=Syntax10,V=Verify,M=Meaning12,E=Evidence12,G=Glyph12;
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),copy=x=>JSON.parse(JSON.stringify(x));
 const need=(v,m)=>{if(!v)throw Error(m)};
 const marks=s=>(s.match(/<(?:polygon|circle|rect|text)\b/g)||[]).length;
 const bytes=s=>encodeURIComponent(s).replace(/%[0-9A-F]{2}/g,'x').length;
 const isDef=d=>({name:d.name,body:d.body});
 const predicate=(e,bits)=>{
   if(typeof e==='string'){need(bits.has(e),'Missing event '+e+'.');return bits.get(e)}
   const a=predicate(e[1],bits);
   if(e[0]==='not')return !a;
   const b=predicate(e[2],bits);
   return e[0]==='and'?a&&b:e[0]==='or'?a||b:!a||b
 };
 // Validate the meaning of nested references using a direct, stepwise
 // interpreter, then compare with the older postfix evaluator on every input.
 function verifyDefinitions(defs,expanded,inputs){
   const tests=expanded.map(d=>Recheck.compile(S.formula(d.body),inputs));
   const n=1<<inputs.length;
   for(let i=0;i<n;i++){
     const values=Object.fromEntries(inputs.map((x,j)=>[x,!!(i&(1<<j))])),bits=new Map(Object.entries(values));
     for(const [j,d] of defs.entries()){
       const value=predicate(d.body,bits);
       need(tests[j](values)===value,'A nested definition disagrees with its expansion.');
       bits.set(d.name,value)
     }
   }
   return n*defs.length
 }
 // The quotient has a single representative per truth column. The inverse
 // patch keeps all original spellings and operand positions, even on aliases
 // whose bodies are equivalent only by a Boolean identity.
 function restore(q){
   const tree=copy(q.tree),defs=copy(q.defs);
   for(const {i,d} of q.removed)defs.splice(i,0,copy(d));
   for(const p of q.patches){
     const obj=p.i<0?tree:defs[p.i],path=p.i<0?p.path:['body',...p.path];
     let t=obj;for(const j of path.slice(0,-1))t=t[j];
     need(t[path.at(-1)]===p.after,'Alias ledger does not match this entry.');
     t[path.at(-1)]=p.before
   }
   return {tree,defs}
 }
 function quotient(data,meaning){
   const {tree,defs}=data,dict=new Map(),patches=[],removed=[];
   for(const group of meaning.classes)for(const x of group.members)dict.set(x,group.name);
   const patch=i=>(x,path)=>{
     const y=dict.get(x)??x;if(x!==y)patches.push({i,path,before:x,after:y});return y
   };
   const t=O.amend(tree,patch(-1)),out=[];
   defs.forEach((d,i)=>{
     if(d.name!==dict.get(d.name)){removed.push({i,d});return}
     out.push({name:d.name,body:O.map(d.body,patch(i))})
   });
   const q={tree:t,defs:out,removed,patches};
   need(eq(restore(q),{tree,defs}),'Alias merger lost an original spelling.');
   // Re-evaluate canonical definitions even when an earlier equivalent
   // spelling uses more operators than the larger definition can expand to.
   const rows=data.expanded.filter(x=>dict.get(x.name)===x.name);
   verifyDefinitions(out,rows,meaning.inputs);
   return q
 }
 function frame(tree,defs,anchor,action,changed,index){
   const a=O.check(tree,defs),report=V.report(a.doc);
   if(anchor){
     need(eq(a.full,anchor.full),'A transformation changed the original ordered model.');
     need(eq(report,anchor.report),'A transformation changed the validation record.')
   }
   const meaning=M.classify(a.expanded);
   const comparisons=verifyDefinitions(defs,a.expanded,meaning.inputs);
   const q=quotient(a,meaning),svg=G.draw(tree,defs),key=G.lexicon(tree,defs);
   const back=G.read(svg);
   need(eq(back,{tree,defs})&&eq(O.expand(back.tree,back.defs),a.full),'Named drawing differs from text.');
   let symbols=null;
   if(key.length<=2048){
     const art=G.draw(tree,defs,key);
     if(art.length<=12000000&&marks(art)<=60000){
       need(!/<text\b|metadata|data-instruction/.test(art),'Unexpected source in symbol geometry.');
       const x=G.read(art,key);
       need(eq(x,{tree,defs})&&eq(O.expand(x.tree,x.defs),a.full),'Symbol dictionary reconstruction failed.');
       symbols=art
     }
   }
   const levels=Math.max(0,...a.nodes.map(n=>n.level)),nodes=O.size(tree,defs);
   const metrics={index,action,changed,terms:defs.length,depth:levels,classes:meaning.classes.length,edges:meaning.edges.length,
    nodes,saved:O.size(a.full,[])-nodes,bytes:bytes(a.text),marks:marks(svg),worlds:meaning.worlds,comparisons,status:a.doc.status};
   const proof={grammar:true,geometry:true,symbols:!!symbols,expansion:true,report:true,ledger:true,comparisons};
   return {...a,base:S.write(a.full),report,meaning,quotient:q,svg,key,symbols,metrics,proof}
 }
 function renderVersion(v,defs){
   let name='ForecastV'+v.version;
   const names=new Set(defs.flatMap(d=>[d.name,...O.leaves(d.body)]));
   while(names.has(name))name='P'+name;
   const d={name,body:v.name};
   // The version is a separate reversible term in the forecasting vocabulary.
   const required=new Set([v.name]);
   for(const z of defs.slice().reverse())if(required.has(z.name))O.leaves(z.body).forEach(k=>required.add(k));
   const family=defs.filter(z=>required.has(z.name));
   if(family.length>=16)return {name,definition:O.declare({name,body:v.body}),defs:[{name,body:v.body}]};
   const lib=family.concat(d);
   need(eq(O.lex(lib).expanded.at(-1).body,v.body),'An archived predictor cannot expand to the old formula.');
   return {name,definition:O.declare(d),defs:lib}
 }
 function run(source,csv=null,limit=16,prune=false){
   need(Number.isInteger(limit)&&limit>=0&&limit<=16,'Use zero to sixteen discovery rounds.');
   need(typeof prune==='boolean','Invalid retirement policy.');
   need(csv===null||typeof csv==='string','Expected a plain evidence CSV.');
   csv=csv?.trim()||null;
   const initial=O.parse(source),history=[];
   function record(f){
     const scores=csv?E.run(f.expanded,csv):null;
     f.metrics.errors=scores?scores.totals.errors:null;
     f.metrics.baseline=scores?scores.totals.baselineErrors:null;
     history.push(f.metrics);
     return scores
   }
   let a=frame(initial.tree,initial.defs,null,'source',initial.defs.map(d=>d.name),0);
   const root=a.text,anchor={full:a.full,report:a.report};
   let trial=record(a);
   const step=(t,defs,action,names)=>{
     a=frame(t,defs,anchor,action,names,history.length);trial=record(a)
   };
   let n=0;
   while(n<limit){
     const r=O.next(a.tree,a.defs);
     if(!r.added.length)break;
     step(r.tree,r.defs,'form',r.added);n++
   }
   const pending=O.next(a.tree,a.defs),blocked=pending.more;
   const before=a,archive=[];
   // Evidence is sealed before structural pruning. Earlier prediction
   // scores and predictor versions must never be refitted by a later edit.
   const evidence=trial;
   const versions=evidence?evidence.versions.map(v=>({...v,...renderVersion(v,before.defs),binding:v.name})):[];
   if(prune){
     for(;;){
       const pick=a.nodes.filter(x=>x.marginal<0&&x.name!==evidence?.active).sort((x,y)=>x.marginal-y.marginal)[0];
       if(!pick)break;
       const old=a.metrics.nodes,r=O.inline(a.tree,a.defs,pick.name);
       archive.push({name:pick.name,body:pick.body,raw:pick.raw,step:history.length,reason:'Inlining saves '+(-pick.marginal)+' nodes.'});
       step(r.tree,r.defs,'retire',[pick.name]);
       need(a.metrics.nodes===old+pick.marginal,'Retirement cost mismatch.')
     }
   }
   if(evidence?.active){
     const match=a.expanded.find(d=>d.name===evidence.active);
     need(eq(match?.body,versions.at(-1)?.body),'The current forecasting meaning changed during retirement.')
   }
   const growth={rounds:n,limit,prune,blocked,more:!!pending.added.length,retired:archive.length};
   const measures=csv?['nodes','bytes','marks','errors']:['nodes','bytes','marks'];
   const frontier=history.filter(t=>!history.some(x=>measures.every(k=>x[k]<=t[k])&&measures.some(k=>x[k]<t[k]))).map(x=>x.index);
   const review={measures,frontier,minimum:Object.fromEntries(measures.map(k=>[k,Math.min(...history.map(x=>x[k]))])),
    earliestBest:csv?history.find(t=>t.errors===Math.min(...history.map(x=>x.errors))).index:null};
   return {...a,source:root,history,review,growth,csv,evidence,versions,archive,forecastVocabulary:before.expanded}
 }
 function read(text,csv=null){return run(text,csv,0)}
 function fromDrawing(svg,key=null,csv=null){
   const {tree,defs}=G.read(svg,key),a=read(O.write(tree,defs),csv);
   need(eq({tree,defs},{tree:a.tree,defs:a.defs}),'Drawing cannot be written in the language.');return a
 }
 function fromConcept(d,csv=null){return run(O.specialise(d),csv)}
 function assess(d,csv){return run(d.source,csv,d.growth.limit,d.growth.prune)}
 function append(d,rows){
   need(d.csv&&d.evidence,'Attach initial observations first.');
   need(typeof rows==='string'&&rows.trim(),'Supply rows for later generations.');
   const a=assess(d,d.csv+'\n'+rows.trim());
   need(a.evidence.generations.length>d.evidence.generations.length&&eq(a.evidence.generations.slice(0,d.evidence.generations.length),d.evidence.generations),'New observations must begin after the last closed batch.');
   return a
 }
 function audit(d){
   return {format:'Pari 0.12 ontology',source:d.source,limit:d.growth.limit,prune:d.growth.prune,csv:d.csv,
    expanded:d.base,text:d.text,history:d.history,review:d.review,growth:d.growth,archive:d.archive,nodes:d.nodes,meaning:d.meaning,quotient:d.quotient,
    proof:d.proof,checks:d.report,forecastVocabulary:d.forecastVocabulary,evidence:d.evidence,versions:d.versions}
 }
 function replay(input){
   const x=typeof input==='string'?JSON.parse(input):input;
   need(x?.format==='Pari 0.12 ontology','Select a Pari ontology record.');
   const d=run(x.source,x.csv,x.limit,x.prune);
   need(eq(audit(d),x),'The record disagrees with a fresh reconstruction.');return d
 }
 function check(d){
   const a=replay(audit(d));
   for(const k of ['tree','defs','full','svg','symbols','key','metrics','expanded'])need(eq(a[k],d[k]),'Changed '+k+' failed replay.');
   need(eq(V.report(d.doc),a.report),'The active model no longer matches its report.');
   return a.proof
 }
 // Exchange expands the local ontologies before making any offer. Both
 // complete ordered dictionaries survive in the agreement for independent replay.
 function negotiate(left,right,map){
   const l=O.lex(left),r=O.lex(right),result=M.negotiate(l.expanded,r.expanded,map);
   const common=result.shared.map(isDef);
   need(common.length<=16,'Use no more than sixteen agreed concepts.');
   const svg=common.length?G.draw([],common):null;
   if(svg)need(eq(G.read(svg),{tree:[],defs:common}),'The shared signs do not reproduce their meanings.');
   return {format:'Pari 0.12 agreement',left,right,map,result,common,svg}
 }
 function agreement(input){
   const x=typeof input==='string'?JSON.parse(input):input;
   need(x?.format==='Pari 0.12 agreement','Choose an agreement file.');
   const z=negotiate(x.left,x.right,x.map);need(eq(x,z),'The agreement disagrees with the two local evaluations.');return z
 }
 return Object.freeze({analyze:run,read,fromDrawing,fromConcept,assess,append,audit,replay,check,restore,negotiate,agreement})
})();

// Explanatory layout. Only the complete geometry document is an interchange form.
const Lens12=(()=>{
 'use strict';
 const clean=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 function graph(d,mode='uses',selected=''){
   const sem=mode==='implies';
   const names=sem?d.meaning.classes.map(c=>c.name):d.defs.map(x=>x.name);
   const edges=sem?d.meaning.edges:d.nodes.flatMap(x=>x.deps.map(parent=>({parent,child:x.name})));
   const ancestors=new Map(names.map(x=>[x,edges.filter(e=>e.child===x).map(e=>e.parent)]));
   const r=new Map();
   function rank(x){
     if(!r.has(x))r.set(x,1+Math.max(0,...ancestors.get(x).map(rank)));
     return r.get(x)
   }
   const depth=Math.max(1,...names.map(rank)),rows=Array.from({length:depth},(_,i)=>names.filter(x=>rank(x)===i+1));
   const col=Math.max(196,Math.max(0,...names.map(n=>n.length))*9.6+78);
   const w=Math.max(452,Math.ceil(Math.max(...rows.map(a=>a.length))*(col+20)+16)),h=depth*107+5;
   const positions=new Map(),by=new Map(d.defs.map(x=>[x.name,x]));
   const base=sem?'#7b478c':'#06654e';
   let s='<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+(sem?'Strict implication, from specific to general':'Construction, from parts to compounds')+'" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><rect width="'+w+'" height="'+h+'" rx="12" fill="#f3f6f0"/>';
   rows.forEach((a,i)=>a.forEach((n,j)=>positions.set(n,[w/2+(j-(a.length-1)/2)*(col+20),54+i*107])));
   for(const {child,parent} of edges){
     const [x,t]=positions.get(parent),[y,u]=positions.get(child);
     const c=child===selected||parent===selected?base:'#769389';
     const a=t+32,b=u-32,mid=(a+b)/2;
     s+='<path d="M '+x+' '+a+' C '+x+' '+mid+' '+y+' '+mid+' '+y+' '+b+'" stroke="'+c+'" fill="none" stroke-width="2.2"/>';
     let f=sem?x:y,g=sem?a:b,p=sem?1:-1;
     s+='<path d="M '+f+' '+g+' l -5 '+p*9+' h 10 z" fill="'+c+'"/>'
   }
   for(const [n,[x,y]] of positions){
     const icon=Glyph12.icon(by.get(n),d.defs),active=selected===n;
     const a=d.nodes.find(v=>v.name===n),q=d.meaning.classes.find(v=>v.name===n);
     const label=sem?(q.members.length>1?q.members.length+' names':q.trueCount+' / '+d.meaning.worlds+' cases'):'Level '+a.level+'   ·   '+a.references+' '+(a.references===1?'use':'uses');
     s+='<g transform="translate('+(x-col/2)+' '+(y-32)+')"><rect x="0" y="0" rx="10" width="'+col+'" height="64" fill="'+(active?(sem?'#f6edfc':'#d9efdf'):'#ffffff')+'" stroke="'+(active?base:'#aac7ba')+'" stroke-width="'+(active?2.7:1.3)+'"/><g transform="translate(8 8)">'+icon.slice(icon.indexOf('>')+1,icon.lastIndexOf('</svg>'))+'</g><text x="64" y="28" font-family="DejaVu Sans Mono, monospace" font-size="15" font-weight="bold" fill="#133c36">'+clean(n)+'</text><text x="64" y="48" font-family="DejaVu Sans, sans-serif" font-size="13" fill="'+base+'">'+label+'</text></g>'
   }
   return s+'</svg>'
 }
 return Object.freeze({graph})
})();

// One ordered stream, two private dialects, and an external binary observation.
const Stream13=(()=>{
 'use strict';
 const need=(ok,msg)=>{if(!ok)throw Error(msg)},order=['controls','left','right'];
 const fields=['controls','l','r'];
 const keys=['control','left','right'];
 const limits=Object.freeze({rows:512,batches:8,bytes:125000,inputs:6});
 const column=(k,x)=>keys[k]+'.'+x;
 const labels=x=>Object.fromEntries(x);
 function parse(csv){
   need(typeof csv==='string'&&csv.trim()&&csv.length<=limits.bytes,'Supply a plain CSV of up to 125,000 characters.');
   const lines=csv.trim().split(/\r?\n/),cells=s=>s.split(',').map(x=>x.trim());
   const header=cells(lines.shift()),meta={controls:[],left:[],right:[]};
   need(header.shift()==='batch'&&header.shift()==='kind'&&header.pop()==='outcome','Start with batch,kind and end with outcome.');
   let prior=0;
   for(const s of header){
     const m=/^(control|left|right)\.([a-zA-Z]\w{0,23})$/.exec(s);
     need(m,'Use control.Name, left.Name and right.Name with simple names of 1 to 24 characters.');
     const k=keys.indexOf(m[1]),name=m[2];
     need(k>=prior,'Keep controls, left channels, then right channels in blocks.');
     prior=k;
     const list=meta[order[k]];
     need(!list.includes(name)&&!['constructor','prototype','toString','hasOwnProperty','given'].includes(name)&&!/^Pari(Agent|Source|Check|Read|Rule|Truth|Space|Term|Shared|Task)\d*$/.test(name),'Reserved or duplicate field '+s+'.');
     list.push(name)
   }
   const n=meta.controls.length;
   need(n>=1&&n<=limits.inputs&&meta.left.length===n&&meta.right.length===n,'Use one to six controls and the same number of channels for each observer.');
   need(lines.length&&lines.length<=limits.rows,'Use one to 512 observation rows.');
   const batches=[],rows=[];
   lines.forEach((s,i)=>{
     const a=cells(s),id='E'+(i+1),k=a.shift(),kind=a.shift();
     need(/^[1-9]\d{0,5}$/.test(k)&&['see','probe','test'].includes(kind),'Use a positive batch number and see, probe or test at '+id+'.');
     need(a.length===3*n+1&&a.every(x=>x==='0'||x==='1'),'Use a 0 or 1 for every bit and outcome at '+id+'.');
     const batch=Number(k);
     if(batch!==batches.at(-1)?.batch){
       need(batch>(batches.at(-1)?.batch||0)&&batches.length<limits.batches,'Use up to eight batches in increasing order.');
       batches.push({batch,fit:[],test:[]})
     }
     const b=batches.at(-1);
     need(kind==='test'||b.test.length===0,'A closed test block cannot be used for learning. Begin a later batch.');
     const row={id,batch,kind,intervention:kind==='probe'};
     for(let j=0;j<3;j++)row[fields[j]]=labels(meta[order[j]].map(x=>[x,Number(a.shift())]));
     row.y=Number(a[0]);rows.push(row);b[kind==='test'?'test':'fit'].push(row)
   });
   need(batches.every(b=>b.fit.length),'Each batch needs at least one learning row before its test rows.');
   return {meta,rows,batches}
 }
 function write(meta,rows){
   const head=['batch','kind',...order.flatMap((v,i)=>meta[v].map(s=>column(i,s))),'outcome'].join(',');
   return [head,...rows.map(r=>[r.batch,r.kind,...order.flatMap((v,i)=>meta[v].map(s=>r[fields[i]][s])),r.y].join(','))].join('\n')
 }
 const values=(names,k)=>Object.fromEntries(names.map((name,i)=>[name,(k>>i)&1]));
 const all=names=>Array.from({length:1<<names.length},(_,k)=>values(names,k));
 const word=(names,v)=>names.map(n=>v[n]).join('');
 return Object.freeze({parse,write,all,word,limits})
})();

// The simulator is separate from the observer. Grounding reads only named input
// channels, experimental provenance and settings. It never consults the outcome.
const Experiment13=(()=>{
 'use strict';
 const meta=Object.freeze({
   controls:Object.freeze(['Lamp','Open','Screen','Bypass']),
   left:Object.freeze(['A','B','C','D']),
   right:Object.freeze(['U','V','W','Z'])
 });
 const limits=Object.freeze({controls:6,channels:6,rows:4096});
 const need=(v,msg)=>{if(!v)throw Error(msg)};
 const validID=x=>typeof x==='string'&&x.length<=120&&!!x.trim()&&!/[\x00-\x1f\x7f]/.test(x);
 const validName=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(s);
 function names(a){
   need(Array.isArray(a)&&a.length>0&&a.length<=6&&a.every(validName)&&new Set(a).size===a.length,
     'Each vocabulary needs one to six unique identifiers.')
 }
 function bits(ns,v){
   need(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ns.length&&
     ns.every(k=>Object.hasOwn(v,k)&&(v[k]===0||v[k]===1)),'Supply a binary value for every declared setting or sensor.');
   return ns.map(k=>v[k]).join('')
 }
 const vector=(ns,s)=>Object.fromEntries(ns.map((n,i)=>[n,+s[i]]));
 const flip=(s,i)=>s.slice(0,i)+(s[i]==='1'?'0':'1')+s.slice(i+1);
 function observe(controls,regime=1,id){
   const word=bits(meta.controls,controls);
   need([1,2,3].includes(regime),'Select a relay setting from 1 to 3.');
   if(id===undefined)id='Trial'+regime+word;
   need(validID(id),'Use a nonempty observation identifier.');
   const [A,B,C,D]=word.split('').map(Number);
   return {id,controls:vector(meta.controls,word),l:{A,B,C,D},
     r:{U:regime===3?D:C,V:1-A,W:regime===3?C:D,Z:B},
     y:A*B*Number(C===0||(regime!==1&&D===1)),intervention:true}
 }
 const channelsOf=m=>['left','right'].flatMap(side=>m[side].map(name=>({side,name,key:side==='left'?'l':'r'})));
 function collect(m,rows){
   need(m&&typeof m==='object','Declare the two sensor vocabularies and controls.');
   names(m.controls);names(m.left);names(m.right);
   need(Array.isArray(rows)&&rows.length<=limits.rows,'Use at most 4096 episodes.');
   const groups=new Map(),indices=new Map(),conflicts=[],seenConflict=new Set(),fields=channelsOf(m);
   for(const [i,row] of rows.entries()){
     need(row&&validID(row.id)&&!indices.has(row.id),'Use distinct episode identifiers of up to 120 characters.');
     need(row.intervention===undefined||typeof row.intervention==='boolean','Mark controlled probes with a Boolean intervention flag.');
     indices.set(row.id,i);
     const word=bits(m.controls,row.controls);
     bits(m.left,row.l);bits(m.right,row.r);
     if(!groups.has(word))groups.set(word,{first:row,probe:null});
     const g=groups.get(word);
     if(row.intervention&&!g.probe)g.probe=row;
     if(g.first!==row)for(const {side,name,key} of fields){
       const stamp=word+':'+side+':'+name;
       if(g.first[key][name]!==row[key][name]&&!seenConflict.has(stamp)){
         conflicts.push({side,name,settings:vector(m.controls,word),first:g.first.id,second:row.id});seenConflict.add(stamp)
       }
     }
   }
   return {groups,indices,fields,conflicts}
 }
 // For each edge of the control cube retain the first available contrast
 // containing at least one experimental probe. Passive coincidences cannot suffice.
 function contrastsFor(m,groups,indices){
   const out=[];
   for(const [word,g] of groups)for(const [i,control] of m.controls.entries()){
     if(word[i]!=='0')continue;
     const h=groups.get(flip(word,i));if(!h||!g.probe&&!h.probe)continue;
     let off=g.first,on=h.first;
     if(!off.intervention&&!on.intervention){
       if(!h.probe||g.probe&&indices.get(g.probe.id)<indices.get(h.probe.id))off=g.probe;
       else on=h.probe
     }
     out.push({control,off:off.id,on:on.id})
   }
   const at=x=>Math.max(indices.get(x.off),indices.get(x.on));
   return out.sort((a,b)=>at(a)-at(b))
 }
 function analyze(m,rows){
   const {groups,indices,fields,conflicts}=collect(m,rows),contrasts=contrastsFor(m,groups,indices);
   const channels=fields.map(({side,name,key})=>{
     const candidates=[],counterexamples=[];
     let lastElimination=-1;
     for(const control of m.controls)for(const inverted of [false,true]){
       const literal={control,inverted,formula:(inverted?'!':'')+control};
       const row=rows.find(r=>(r.controls[control]^Number(inverted))!==r[key][name]);
       if(row){
         counterexamples.push({...literal,id:row.id,expected:row.controls[control]^Number(inverted),observed:row[key][name]});
         lastElimination=Math.max(lastElimination,indices.get(row.id))
       }else candidates.push(literal)
     }
     const only=candidates.length===1?candidates[0]:null;
     const pairs=only?contrasts.filter(x=>x.control===only.control):[];
     const status=!rows.length?'unseen':!candidates.length?'refuted':!only?'ambiguous':!pairs.length?'untested':'grounded';
     let origin=null;
     if(status==='grounded'){
       const first=pairs[0],i=Math.max(lastElimination,indices.get(first.off),indices.get(first.on));
       origin=rows[i].id
     }
     const match=status==='grounded'?only:{formula:null,control:null,inverted:null};
     return {side,name,status,...match,candidates,pairs,counterexamples,origin,
       refutedAt:status==='refuted'?rows[lastElimination].id:null}
   });
   const seen=groups.size,possible=2**m.controls.length;
   return {groups,report:{left:channels.filter(c=>c.side==='left'),right:channels.filter(c=>c.side==='right'),
     channels,grounded:channels.filter(c=>c.status==='grounded').length,total:channels.length,
     seen,possible,contrasts,complete:seen===possible,conflicts}}
 }
 const ground=(m,rows)=>analyze(m,rows).report;
 // Plan over available interventions only. The score is lexicographic, with a
 // number for display. Each lower priority term fits below one higher unit.
 function next(m,rows){
   const {groups,report:r}=analyze(m,rows);
   if(r.complete)return null;
   const tested=new Set(r.contrasts.map(x=>x.control));
   let best=null;
   for(let j=0;j<r.possible;j++){
     const word=j.toString(2).padStart(m.controls.length,'0');
     if(groups.has(word))continue;
     const controls=vector(m.controls,word),contrasts=[];
     for(const [i,control] of m.controls.entries()){
       const g=groups.get(flip(word,i));
       if(g)contrasts.push({control,against:g.first.id})
     }
     const fresh=contrasts.filter(x=>!tested.has(x.control)).map(x=>x.control);
     let splits=0;
     for(const {candidates} of r.channels){
       const yes=candidates.filter(x=>controls[x.control]^Number(x.inverted)).length;
       splits+=yes*(candidates.length-yes)
     }
     // At most 12 channels with 12 signed candidates, giving 432 split
     // pairs. A setting has at most six neighbours in this fragment.
     const score=fresh.length*4096+splits*8+contrasts.length;
     if(!best||best.score<score){
       const reason=fresh.length?'Add the first isolated contrasts for '+fresh.join(' and ')+'.':
         splits?'Separate '+splits+' pairs of remaining sensor hypotheses.':
         contrasts.length?'Cross-check '+contrasts.length+' isolated control changes at a new setting.':
         'Observe an untested combination of controls.';
       best={controls,score,reason,contrasts,fresh,splits}
     }
   }
   return best
 }
 function demo(steps=12,regime=1){
   need(Number.isInteger(steps)&&steps>=0&&steps<=12,'Select zero to twelve active probes.');
   const rows=['0000','0011','1100','1111'].map((word,i)=>({
     ...observe(vector(meta.controls,word),regime,'P'+(i+1)),intervention:false
   }));
   const plans=[];
   for(let i=1;i<=steps;i++){
     const plan=next(meta,rows);plans.push(plan);rows.push(observe(plan.controls,regime,'X'+i))
   }
   return {meta,rows,plans,passive:4}
 }
 return Object.freeze({meta,limits,observe,ground,next,demo})
})();

// Induction from labelled binary observations. The only cached objects are
// nameless truth functions, independent of observations and of their order.
const Induction13=(()=>{
 'use strict';
 const S=Syntax10;
 const limits=Object.freeze({fields:6,rows:4096,leaves:4,rivals:4});
 const need=(v,msg)=>{if(!v)throw Error(msg)};
 const id=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(x);
 const bit=x=>x===0||x===1;
 const data=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const cache=new Map();
 const byCost=(a,b)=>a.leaves-b.leaves||a.neg-b.neg||a.parens-b.parens||(a.key<b.key?-1:a.key>b.key?1:0);
 // A column is a BigInt bit set. Bit i describes the assignment with
 // input j = (i >> j) & 1. Keep one shortest representative per column.
 // Any larger subterm of the same truth function can be replaced inside
 // an AND or OR without changing the parent on any input.
 function grammar(n){
   if(cache.has(n))return cache.get(n);
   const worlds=1<<n,all=(1n<<BigInt(worlds))-1n;
   const bits=Array.from({length:worlds},(_,i)=>1n<<BigInt(i));
   const weights=bits.map((_,i)=>i.toString(2).split('1').length-1);
   const order=bits.map((_,i)=>i).sort((a,b)=>weights[a]-weights[b]||a-b);
   const layers=[[],[]],seen=new Set();
   for(let j=0;j<n;j++){
     const col=bits.reduce((s,b,i)=>i&(1<<j)?s|b:s,0n);
     for(const neg of [0,1]){
       const value=neg?all^col:col;
       layers[1].push({value,ast:neg?['not',j]:j,leaves:1,neg,parens:0,priority:3,key:String(j)+(neg?'n':'p')});
       seen.add(value)
     }
   }
   for(let k=2;k<=limits.leaves;k++){
     const next=new Map();
     function add(op,priority,value,a,b){
       if(seen.has(value))return;
       const prev=next.get(value);
       const neg=a.neg+b.neg,parens=a.parens+b.parens+(a.priority<priority)+(b.priority<=priority);
       if(prev&&(neg>prev.neg||(neg===prev.neg&&parens>prev.parens)))return;
       const key=a.key+b.key+(priority===2?'a':'o');
       const f={value,ast:[op,a.ast,b.ast],leaves:k,priority,neg,parens,key};
       if(!prev||byCost(f,prev)<0)next.set(value,f)
     }
     for(let j=1;j<=Math.floor(k/2);j++){
       const x=layers[j],y=layers[k-j];
       for(let u=0;u<x.length;u++)for(let v=x===y?u:0;v<y.length;v++){
         const a=x[u],b=y[v],prod=a.value&b.value,sum=a.value|b.value;
         add('and',2,prod,a,b);add('and',2,prod,b,a);
         add('or',1,sum,a,b);add('or',1,sum,b,a)
       }
     }
     layers.push([...next.values()]);
     for(const v of next.keys())seen.add(v)
   }
   const guesses=layers.flat().sort(byCost);
   const g={worlds,bits,order,guesses};cache.set(n,g);return g
 }
 function predict(body,v){
   need(data(v),'Supply input values.');
   let nodes=0;
   function test(t){
     need(++nodes<=96,'Oversized forecast condition.');
     if(id(t)){
       need(Object.hasOwn(v,t)&&bit(v[t]),'Expected binary input '+t+'.');
       return v[t]
     }
     need(Array.isArray(t)&&['and','or','not','implies'].includes(t[0])&&t.length===(t[0]==='not'?2:3),'Invalid prediction expression.');
     const a=test(t[1]);if(t[0]==='not')return 1-a;
     const b=test(t[2]);return t[0]==='and'?a&b:t[0]==='or'?a|b:Number(a<=b)
   }
   return test(body)
 }
 function proposedName(body,fields){
   const word=n=>typeof n==='string'?n[0].toUpperCase()+n.slice(1,3):n[0]==='not'?'No'+word(n[1]):word(n[1])+(n[0]==='or'?'Or':'')+word(n[2]);
   const base='Seen'+word(body).slice(0,20);
   let s=base,i=1;
   while(fields.includes(s))s=base+(++i);
   return s
 }
 function learn(fields,rows){
   need(Array.isArray(fields)&&fields.length>=1&&fields.length<=limits.fields&&Array.from(fields).every(id)&&new Set(fields).size===fields.length,'Use one to six distinct input names.');
   need(Array.isArray(rows)&&rows.length<=limits.rows,'Use up to 4096 observations.');
   const ids=new Set(),byMask=new Map(),masks=[];
   let positives=0,yesMask=0n,noMask=0n;
   for(const row of rows){
     need(data(row)&&typeof row.id==='string'&&row.id.trim()&&row.id.length<=160&&!ids.has(row.id),'Every observation needs a distinct identifier of at most 160 characters.');
     need(data(row.v)&&Object.keys(row.v).length===fields.length&&fields.every(f=>Object.hasOwn(row.v,f)&&bit(row.v[f]))&&bit(row.y),'Each observation needs exactly the declared inputs and a binary outcome.');
     const m=fields.reduce((s,k,j)=>s|(row.v[k]<<j),0);
     ids.add(row.id);masks.push(m);positives+=row.y;
     if(!byMask.has(m))byMask.set(m,[[],[]]);
     byMask.get(m)[row.y].push(row.id);
     if(row.y)yesMask|=1n<<BigInt(m);else noMask|=1n<<BigInt(m)
   }
   const {guesses,worlds,bits,order}=grammar(fields.length);
   const assignment=i=>Object.fromEntries(fields.map((f,j)=>[f,(i>>j)&1]));
   const output=(candidate,i)=>Number(!!(candidate.value&bits[i]));
   const fits=guesses.filter(x=>(x.value&yesMask)===yesMask&&!(x.value&noMask));
   const conflicts=[];
   for(const i of order){
     const p=byMask.get(i);
     if(p&&p[0].length&&p[1].length)conflicts.push({v:assignment(i),zero:p[0],one:p[1]})
   }
   // A suggested query can only use a previously unseen assignment. Maximise
   // the smaller branch of the split, then prefer fewer true inputs.
   let probe=null,cut=0;
   if(fits.length>1)for(const i of order){
     if(byMask.has(i))continue;
     let yes=0;for(const f of fits)yes+=output(f,i);
     const no=fits.length-yes,score=Math.min(yes,no);
     if(score>cut){cut=score;probe={v:assignment(i),yes,no}}
   }
   need((fits.length>1)===!!probe,'Inconsistent truth signatures.');
   const names=n=>typeof n==='number'?fields[n]:[n[0],...n.slice(1).map(names)];
   // Check only displayed candidates, but check them on all assignments.
   // The independent postfix evaluator does not use the generator's bit sets.
   function read(candidate){
     const body=names(candidate.ast),formula=S.formula(body),fn=Recheck.compile(formula,fields);
     let signature='';
     for(let i=0;i<worlds;i++){
       const v=assignment(i),ans=output(candidate,i);
       const b=Object.fromEntries(fields.map(f=>[f,!!v[f]]));
       need(Number(fn(b))===ans&&predict(body,v)===ans,'The hypothesis disagrees with a reconstructed reading.');
       signature+=ans
     }
     return {body,formula,signature,leaves:candidate.leaves}
   }
   const out={status:'insufficient',name:null,body:null,formula:null,signature:null,fields:fields.slice(),reason:'',rows:rows.length,positives,negatives:rows.length-positives,distinct:byMask.size,worlds,guesses:guesses.length,consistent:fits.length,shortest:fits.filter(x=>x.leaves===fits[0].leaves).length,leaves:null,used:[],origin:[...ids],rivals:[],probe,conflicts,closest:null,verified:true};
   if(!fits.length){
     // With conflicting outcomes no deterministic function can fit. The
     // minimum-error diagnosis is a counterexample report, never an adoption.
     let closest=null,loss=Infinity;
     for(const f of guesses){
       let errors=0;
       for(const [m,p] of byMask){
         errors+=p[1-output(f,m)].length;if(errors>=loss)break
       }
       if(errors<loss){closest=f;loss=errors}
     }
     const missed=rows.filter((r,j)=>output(closest,masks[j])!==r.y).map(r=>r.id);
     need(missed.length===loss,'Counterexamples do not reconcile.');
     out.closest={...read(closest),errors:loss,missed};
     out.status=conflicts.length?'conflict':'unexplained';
     out.reason=conflicts.length?'Identical inputs have opposing outcomes. Review the observation IDs.':'No condition with at most four signed leaves explains every observation.';
     return out
   }
   if(!positives||positives===rows.length){
     out.reason='An observed yes and an observed no are both required before naming a concept.';
     return out
   }
   const first=fits[0],term=read(first);
   out.status=fits.length===1?'unique':'ambiguous';
   out.reason=fits.length===1?'One truth function fits within the four-leaf language.':'Several meanings agree on the observed cases. Treat the shortest proposal as tentative.';
   out.name=proposedName(term.body,fields);
   Object.assign(out,term);
   const refs=n=>typeof n==='string'?[n]:n.slice(1).flatMap(refs);
   const used=new Set(refs(term.body));out.used=fields.filter(x=>used.has(x));
   for(const c of fits.slice(1,limits.rivals+1)){
     const i=order.find(m=>output(first,m)!==output(c,m));
     need(i!==undefined&&!byMask.has(i),'Rival has no untested separating assignment.');
     out.rivals.push({...read(c),witness:{v:assignment(i),chosen:output(first,i),rival:output(c,i)}})
   }
   need(rows.every(r=>predict(term.body,r.v)===r.y),'Provenance and formula disagree.');
   return out
 }
 function replay(fields,rows,report){
   try{return JSON.stringify(learn(fields,rows))===JSON.stringify(typeof report==='string'?JSON.parse(report):report)}catch{return false}
 }
 return Object.freeze({learn,predict,replay,limits})
})();

// The only evidence supplied to this learner is the paired local readings.
// No action names, world definitions, output labels or private maps are read.
const Alignment13=(()=>{
 'use strict';
 const need=(x,s)=>{if(!x)throw Error(s)};
 const id=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(s);
 const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const bit=x=>x===0||x===1;
 const limits=Object.freeze({names:6,rows:4096});
 function vocabulary(xs){
   need(Array.isArray(xs)&&xs.length>=1&&xs.length<=limits.names&&xs.every(id)&&new Set(xs).size===xs.length,'Choose one to six unique local event names.');
   return xs.slice()
 }
 function including(xs,v){
   need(object(v)&&xs.every(x=>Object.hasOwn(v,x)&&bit(v[x])),'Each matched event needs an explicit 0 or 1.');
 }
 function episodes(rows,left,right){
   need(Array.isArray(rows)&&rows.length<=limits.rows,'Use at most 4,096 paired readings.');
   const used=new Set();
   for(const t of rows){
     need(object(t)&&typeof t.id==='string'&&t.id.trim()&&t.id.length<=128&&!used.has(t.id),'Supply a distinct episode identifier for each pair.');
     used.add(t.id);including(left,t.l);including(right,t.r)
   }
   return [...used]
 }
 function entries(map){
   need(object(map)&&Object.keys(map).length<=limits.names,'Supply up to six signed matches.');
   const list=Object.entries(map),used=new Set();
   for(const [k,z] of list){
     need(id(k)&&object(z)&&id(z.name)&&typeof z.inverted==='boolean'&&!used.has(z.name),'A translation needs distinct left names and explicit Boolean signs.');
     used.add(z.name)
   }
   return list
 }
 function apply(map,leftValues){
   const links=entries(map);
   including(links.map(([,z])=>z.name),leftValues);
   return Object.fromEntries(links.map(([k,z])=>[k,leftValues[z.name]^Number(z.inverted)]))
 }
 function translate(body,map){
   const links=new Map(entries(map));
   Syntax10.formula(body);
   function visit(t){
     if(typeof t==='string'){
       need(links.has(t),'No supported correspondence for '+t+'.');
       const x=links.get(t);return x.inverted?['not',x.name]:x.name
     }
     return [t[0],...t.slice(1).map(visit)]
   }
   const translated=visit(body);Syntax10.formula(translated);
   return translated
 }
 // Score a frozen map even when it is only a partial agreement.
 function check(map,rows){
   const links=entries(map),left=links.map(([,z])=>z.name),right=links.map(([k])=>k);
   const ids=episodes(rows,left,right),comparisons=rows.length*links.length;
   let errors=0,witness=null;
   const complete=!!comparisons&&rows.every(t=>Object.keys(t.l).length===left.length&&Object.keys(t.r).length===right.length);
   for(const {id,l,r} of rows)for(const [k,z] of links){
     const expected=z.inverted?1-l[z.name]:l[z.name],actual=r[k];
     if(expected!==actual){
       errors++;witness??={id,right:k,left:z.name,inverted:z.inverted,expected,actual}
     }
   }
   return {ok:comparisons>0&&!errors,errors,comparisons,rows:rows.length,complete,witness,ids}
 }
 // Reject the reuse of discovery episode IDs as tests. New IDs do not
 // themselves guarantee new input patterns or statistically independent data.
 function holdout(result,rows){
   need(result&&Array.isArray(result.ids),'Choose a discovered correspondence first.');
   const left=vocabulary(result.left),right=vocabulary(result.right);
   const ids=episodes(rows,left,right),used=new Set(result.ids);
   need(ids.every(k=>!used.has(k)),'Test episode identifiers must be new.');
   return check(result.map,rows)
 }
 const code=(i,inv)=>2*i+Number(inv);
 const decode=(left,c)=>({name:left[c>>1],inverted:!!(c&1)});
 function infer(left,right,rows){
   left=vocabulary(left);right=vocabulary(right);
   need(left.length===right.length,'Use equally many events on each side of a signed bijection.');
   const ids=episodes(rows,left,right),n=left.length;
   // Cost is the total number of disagreeing bits. Both possible polarities
   // are evaluated independently of whether the words look alike.
   const costs=right.map(k=>left.flatMap(x=>{
     let different=0;for(const t of rows)different+=t.l[x]^t.r[k];
     return [different,rows.length-different]
   }));
   const opts=right.map(()=>new Set()),examples=[],permutation=[];
   const asMap=p=>Object.fromEntries(right.map((k,i)=>[k,decode(left,p[i])]));
   let minimumErrors=Infinity,closest=null,closestCount=0,count=0,hypotheses=0;
   // Signed permutations use each left column exactly once, even on ties.
   function visit(i,used,cost){
     if(i===n){
       hypotheses++;
       if(cost<minimumErrors){minimumErrors=cost;closest=asMap(permutation);closestCount=0}
       if(cost===minimumErrors)closestCount++;
       if(!cost){
         count++;
         for(let j=0;j<n;j++)opts[j].add(permutation[j]);
         if(examples.length<2)examples.push(asMap(permutation))
       }
       return
     }
     for(let j=0;j<n;j++)if(!(used&(1<<j)))for(let p=0;p<2;p++){
       permutation[i]=code(j,p);
       visit(i+1,used|(1<<j),cost+costs[i][permutation[i]])
     }
   }
   visit(0,0,0);
   const details=right.map((k,i)=>{
     const options=[...opts[i]].sort((a,b)=>a-b).map(x=>decode(left,x));
     const seen=[0,0],first=[null,null];
     for(const t of rows){const x=t.r[k];seen[x]++;first[x]??=t.id}
     const decision=!count?'conflict':!seen[0]||!seen[1]?'insufficient':options.length===1?'matched':'ambiguous';
     return {right:k,seen,zero:first[0],one:first[1],decision,match:decision==='matched'?options[0]:null,options}
   });
   const possible=Object.fromEntries(details.map(x=>[x.right,x.options]));
   const forced=Object.fromEntries(details.filter(x=>x.options.length===1).map(x=>[x.right,x.options[0]]));
   const map=Object.fromEntries(details.filter(x=>x.match).map(x=>[x.right,x.match]));
   const unresolved=details.filter(x=>!x.match).map(x=>x.right);
   const status=!count?'conflict':!unresolved.length?'aligned':details.some(x=>x.decision==='ambiguous')?'ambiguous':'insufficient';
   const reason={
     conflict:'No signed bijection explains every paired reading. The closest fit is diagnostic only.',
     ambiguous:'Several complete translations fit. Only forced matches observed at both values may be used.',
     insufficient:'A constant or unobserved reading cannot establish a match. Vary the remaining inputs.',
     aligned:'Exactly one signed bijection fits these episodes and every local event took both values.'
   }[status];
   const checked=check(closest,rows);need(checked.errors===minimumErrors,'The proposed correspondence failed independent scoring.');
   need(check(map,rows).errors===0,'A released mapping disagrees with observed readings.');
   return {left,right,ids,rows:rows.length,status,count,hypotheses,map,forced,possible,examples,minimumErrors,closest,closestCount,
     witness:checked.witness,unresolved,details,reason}
 }
 // Proposed probes are assignments in the left agent's local coordinates.
 // Minimise pairs of remaining hypotheses that predict identical right rows.
 // Break ties by observing previously missing bit values, then input order.
 function suggest(result){
   const l=vocabulary(result.left),r=vocabulary(result.right),n=l.length;
   if(result.status==='aligned'||result.status==='conflict')return null;
   const assignment=x=>Object.fromEntries(l.map((k,i)=>[k,(x>>i)&1]));
   if(!result.rows)return assignment(0);
   const masks=[],p=[];
   function add(i,used){
     if(i===n){masks.push(p.slice());return}
     for(const z of result.possible[r[i]]){
       const j=l.indexOf(z.name);need(j>=0,'Candidate uses an unknown input.');
       if(!(used&(1<<j))){p[i]=code(j,z.inverted);add(i+1,used|(1<<j))}
     }
   }
   add(0,0);
   need(masks.length===result.count&&result.count>0,'Candidate count does not match the available options.');
   let best=0,min=Infinity,novel=-1;
   for(let x=0;x<1<<n;x++){
     const counts=new Uint32Array(1<<n);let pairs=0,missing=0;
     for(const m of masks){
       let b=0;
       for(let i=0;i<n;i++){
         const z=((x>>(m[i]>>1))^m[i])&1;
         b|=z<<i;missing+=Number(!result.details[i].seen[z])
       }
       pairs+=counts[b]++
     }
     if(pairs<min||pairs===min&&missing>novel){min=pairs;novel=missing;best=x}
   }
   return assignment(best)
 }
 function replay(result,rows){
   const fresh=infer(result.left,result.right,rows);
   need(JSON.stringify(fresh)===JSON.stringify(result),'The alignment differs from a fresh reading of the paired episodes.');
   return fresh
 }
 return Object.freeze({infer,translate,apply,check,holdout,suggest,replay,limits})
})();

// Evolving control-language dictionary. Version identities refer to functions,
// not to one expression ordering. Every refactor is checked before publication.
const Evolve13=(()=>{
 'use strict';
 const S=Syntax10,T=Stream13,I=Induction13,O=Ontology12,A=Alignment13;
 const need=(b,m)=>{if(!b)throw Error(m)};
 const terms=x=>typeof x==='string'?[x]:x.slice(1).flatMap(terms);
 function fresh(base,taken){let n=0,x=base;while(taken.has(x))x=base+(++n);taken.add(x);return x}
 function neg(x){return typeof x==='boolean'?!x:x[0]==='not'?x[1]:['not',x]}
 function reduce(e,fixed={}){
   if(typeof e==='string')return Object.hasOwn(fixed,e)?!!fixed[e]:e;
   const a=reduce(e[1],fixed);if(e[0]==='not')return neg(a);
   const b=reduce(e[2],fixed),isAnd=e[0]==='and';
   if(e[0]==='implies'){if(typeof a==='boolean')return a?b:true;if(typeof b==='boolean')return b?true:neg(a);return ['implies',a,b]}
   if(typeof a==='boolean')return isAnd?(a?b:false):(a?true:b);
   if(typeof b==='boolean')return isAnd?(b?a:false):(b?true:a);
   return [e[0],a,b]
 }
 const signature=(vars,e)=>T.all(vars).map(v=>I.predict(e,v)).join('');
 function name(body,taken){
   const part=x=>typeof x==='string'?x[0].toUpperCase()+x.slice(1,3):x[0]==='not'?'No'+part(x[1]):part(x[1])+(x[0]==='or'?'Or':'')+part(x[2]);
   return fresh('Is'+part(body).slice(0,19),taken)
 }
 function compare(fields,a,b){
   const space=T.all(fields),added=[],lost=[],both=[],neither=[];
   for(const v of space){
     const x=I.predict(a,v),y=I.predict(b,v);
     (x?y?both:lost:y?added:neither).push(v)
   }
   const relation=added.length?lost.length?'changed':'broader':lost.length?'narrower':'equivalent';
   return {relation,added,lost,shared:both.length,neither:neither.length}
 }
 function bridge(meta,gate,match,left,right){
   if(!left.body||!right.body||match.status!=='aligned'||gate.grounded!==gate.total)return null;
   function links(channels){
     const table=Object.fromEntries(channels.map(c=>[c.name,{name:c.control,inverted:c.inverted}]));
     return new Set(Object.values(table).map(c=>c.name)).size===channels.length?table:null
   }
   const l=links(gate.left),r=links(gate.right);
   if(!l||!r)return null;
   const L=reduce(A.translate(left.body,l)),R=reduce(A.translate(right.body,r));
   const rightInLeft=reduce(A.translate(right.body,match.map));
   const checks=T.all(meta.controls),cases=[];
   let wiring=true,same=true;
   for(const v of checks){
     const x=A.apply(l,v),y=A.apply(r,v),z=A.apply(match.map,x);
     const a=I.predict(left.body,x),b=I.predict(right.body,y),c=I.predict(rightInLeft,x);
     const wire=meta.right.every(f=>y[f]===z[f]);
     need(a===I.predict(L,v)&&b===I.predict(R,v)&&c===I.predict(right.body,z),'A dialect changed in translation.');
     wiring&&=wire;same&&=a===b;
     if(!wire||a!==b)cases.push({v,left:a,right:b,wire})
   }
   const ok=same&&wiring;
   return {left:L,right:R,rightInLeft,wiring,same,ok,worlds:checks.length,disagreements:cases,
     body:!ok?null:Mine11.size(L)<=Mine11.size(R)?L:R,source:!ok?null:Mine11.size(L)<=Mine11.size(R)?'left':'right',links:{left:l,right:r}}
 }
 // Competing protocols issue the same repeated predicate. The comparison
 // charges for declarations as well as subsequent references in UTF-8.
 function communication(body,label,repeats=8){
   need(Number.isInteger(repeats)&&repeats>=1&&repeats<=10000,'Choose 1 to 10,000 references.');
   const formula=S.formula(body),declaration='concept '+label+' = '+formula;
   const bytes=s=>encodeURIComponent(s).replace(/%[0-9A-F]{2}/g,'x').length;
   const size=bytes(formula),word=bytes(label),teach=bytes(declaration)+1;
   const expanded=size*repeats+repeats-1,shared=teach+word*repeats+repeats-1;
   return {formula,label,repeats,expanded,shared,saved:expanded-shared,teach,breakEven:size<=word?null:Math.floor(teach/(size-word))+1,preferred:shared<expanded?'shared':shared>expanded?'expanded':'tie'}
 }
 function publish(meta,archive){
   if(!archive.length)return null;
   const fields=meta.controls,space=T.all(fields),used=new Set([...fields,...archive.map(x=>x.name)]);
   const common={},defs=[],proof=[],queries=[],changes=[];
   const accepted=space.filter(v=>archive.some(t=>I.predict(t.body,v)));
   if(archive.length>1&&accepted.length)for(const x of fields)if(accepted.every(v=>v[x]===accepted[0][x]))common[x]=accepted[0][x];
   let core=null;
   if(Object.keys(common).length>1){
     const body=Object.entries(common).map(([k,b])=>b?k:['not',k]).reduce((a,b)=>['and',a,b]);
     core={name:fresh('Base'+name(body,new Set()).slice(2),used),body};
     defs.push(core)
   }
   for(const t of archive){
     const reduced=core?reduce(t.body,common):t.body;
     need(reduced!==false,'Contradiction in the factored family.');
     const value=!core?t.body:reduced===true?core.name:['and',core.name,reduced];
     defs.push({name:t.name,body:value});
     queries.push('ask PariRead'+t.version+' '+t.name);
     proof.push('equivalent PariCheck'+t.version+' '+S.formula(t.body)+' == '+S.formula(Origin12.lex(defs).expanded.at(-1).body))
   }
   for(let j=1;j<archive.length;j++){
     const a=archive[j-1],b=archive[j],change=compare(fields,a.body,b.body);
     const body=change.relation==='broader'?['and',b.name,['not',a.name]]:
       change.relation==='narrower'?['and',a.name,['not',b.name]]:['or',['and',a.name,['not',b.name]],['and',b.name,['not',a.name]]];
     const word=fresh('Delta'+a.version+'To'+b.version,used);
     defs.push({name:word,body});changes.push({from:a.name,to:b.name,name:word,...change})
   }
   const expanded=Origin12.lex(defs).expanded;
   for(const entry of archive){
     const e=expanded.find(x=>x.name===entry.name);
     need(signature(fields,e.body)===entry.signature,'Refactoring changed an earlier extension.')
   }
   for(const change of changes){
     const e=expanded.find(x=>x.name===change.name);
     const difference=change.added.concat(change.lost).map(v=>T.word(fields,v));
     need(space.every(v=>I.predict(e.body,v)===+difference.includes(T.word(fields,v))),'An exception term covers the wrong cases.')
   }
   const program=[...defs.map(Origin12.declare),'','lab PariSpace','agent PariAgent',...fields.map(f=>'coin '+f+' 1/2'),...queries,'','validate PariTruth',...proof].join('\n');
   const doc=O.read(program);need(doc.doc.ok,'The reconstructed ontology failed an equivalence claim.');
   return {core,common:core?common:{},changes,terms:archive.length,depth:doc.metrics.depth,
     comparisons:doc.proof.comparisons,text:doc.text,defs:doc.defs,classes:doc.meaning.classes,edges:doc.meaning.edges}
 }
 return Object.freeze({reduce,name,compare,signature,bridge,communication,publish})
})();

// A local communication game. A rule is sent in the receiver's language.
// A reusable word is cheaper only after charging for the missing definitions.
const Dialogue13=(()=>{
 'use strict';
 const T=Stream13,I=Induction13,A=Alignment13,V=Evolve13,S=Syntax10,G=Glyph12;
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const need=(v,s)=>{if(!v)throw Error(s)};
 const bytes=s=>encodeURIComponent(s).replace(/%[0-9A-F]{2}/g,'x').length;
 function play(meta,rounds,book,repeats=8){
   need(Number.isInteger(repeats)&&repeats>0&&repeats<=1000,'Use one to 1,000 exchanges each way.');
   const names=new Set([...meta.left,...meta.right,...meta.controls,...S.ops]);
   const keys=new Map();
   let serial=0;
   const aliases=book.map(t=>{
     let x;do{x='Q'+(++serial)}while(names.has(x));
     names.add(x);return x
   });
   const timeline=[],space=T.all(meta.controls);
   let traffic=0,uncompressed=0,last=null;
   for(const q of rounds){
     if(!q.certified){timeline.push({batch:q.batch,choice:'abstain',reason:q.message});continue}
     const entry=book[q.version-1],word=aliases[q.version-1],map=q.match.map;
     const reverse=Object.fromEntries(Object.entries(map).map(([r,z])=>[z.name,{name:r,inverted:z.inverted}]));
     const sent={left:V.reduce(A.translate(q.right.body,map)),right:V.reduce(A.translate(q.left.body,reverse))};
     const installed=keys.get(word);
     const report=(side,b)=>{
       const errors=[];
       for(const v of space){
         const local=A.apply(q.bridge.links[side],v),expected=I.predict(entry.body,v),actual=I.predict(b,local);
         if(actual!==expected)errors.push({v,local,expected,actual})
       }
       return {errors:errors.length,first:errors[0]||null}
     };
     const delivery={},updates=[];
     let literal=0,teach=0,carryErrors=0;
     for(const side of ['left','right']){
       const formula=S.formula(sent[side]),old=installed?.[side],oldTest=old?report(side,old):null;
       const result=report(side,sent[side]);need(!result.errors,'The recipient decoded a different rule.');
       const refresh=!old||oldTest.errors>0;
       if(refresh)updates.push(side);
       if(oldTest)carryErrors+=oldTest.errors;
       const body=refresh?sent[side]:old,def={name:word,body},declaration=Origin12.declare(def);
       const art=G.draw([],[def]);
       need(eq(G.read(art),{tree:[],defs:[def]}),'A taught word changes on geometric reconstruction.');
       need(eq(Book11.header(declaration).body,body),'A taught word changes in the text language.');
       const literalBytes=(bytes(formula)+1)*repeats,lesson=refresh?bytes(declaration)+1:0;
       literal+=literalBytes;teach+=lesson;
       delivery[side]={formula,def,declaration,old:old?S.formula(old):null,oldTest,refresh,literalBytes,lesson,checks:space.length}
     }
     const references=2*repeats*(bytes(word)+1),shared=references+teach;
     const choice=shared<literal?(updates.length?(installed?'repair':'teach'):'reuse'):'spell';
     const previous=last?Object.fromEntries(['left','right'].map(side=>[side,report(side,last[side])])):null;
     if(choice!=='spell')keys.set(word,{left:delivery.left.def.body,right:delivery.right.def.body});
     last=choice==='spell'?sent:keys.get(word);
     traffic+=Math.min(literal,shared);uncompressed+=literal;
     timeline.push({batch:q.batch,choice,name:q.label,word,delivery,previous,updates,carryErrors,checks:2*space.length,
       literal,teach,references,shared,sent:Math.min(literal,shared),saved:Math.max(0,literal-shared)})
   }
   return {repeats,timeline,traffic,uncompressed,saved:uncompressed-traffic}
 }
 return Object.freeze({play})
})();

// No simulator is accessible through this interface. Replaying an external
// record requires only the declared channels, settings and observed labels.
const Ground13=(()=>{
 'use strict';
 const T=Stream13,I=Induction13,X=Experiment13,A=Alignment13,V=Evolve13,S=Syntax10;
 const need=(v,s)=>{if(!v)throw Error(s)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function predict(meta,rows){
   need(Array.isArray(rows)&&rows.every(r=>r&&(r.kind==null||r.kind==='see'||r.kind==='probe'))&&new Set(rows.flatMap(r=>r.batch==null?[]:[r.batch])).size<=1,'Use only learning observations from one batch when planning.');
   const gate=X.ground(meta,rows),match=A.infer(meta.left,meta.right,rows);
   const fit=(fields,k)=>I.learn(fields,rows.map(r=>({id:r.id,v:r[k],y:r.y})));
   const left=fit(meta.left,'l'),right=fit(meta.right,'r');
   const bridge=V.bridge(meta,gate,match,left,right);
   const ready=!!(bridge?.ok&&left.status==='unique'&&right.status==='unique');
   let plan=null;
   if(!ready&&!gate.complete){
     const probe=left.probe;
     if(bridge&&probe){
       const controls=Object.fromEntries(gate.left.map(c=>[c.control,probe.v[c.name]^Number(c.inverted)]));
       const key=T.word(meta.controls,controls);
       if(!rows.some(r=>T.word(meta.controls,r.controls)===key))plan={controls,kind:'separate',yes:probe.yes,no:probe.no,
         reason:'The surviving left rules split here. '+probe.yes+' predict yes and '+probe.no+' predict no.'}
     }
     if(!plan){const p=X.next(meta,rows);if(p)plan={...p,kind:'contrast'}}
   }
   if(!ready&&!plan&&gate.grounded<gate.total&&gate.complete&&!gate.conflicts.length){
     const v=gate.channels.find(c=>c.status==='untested');
     if(v){
       const first=rows[0].controls,c=v.candidates[0].control;
       plan={controls:{...first,[c]:1-first[c]},kind:'contrast',reason:'All settings were seen. Intervene on '+c+' to confirm an isolated contrast.'}
     }
   }
   const conflict=gate.conflicts[0],refuted=gate.channels.find(c=>c.status==='refuted');
   const reason=ready?'Both agents independently identified a single function in the bounded grammar. Their translations agree on every control assignment.':
     conflict?'The same controls give different readings for '+conflict.side+' '+conflict.name+' at '+conflict.first+' and '+conflict.second+'.':
     refuted?'No single direct or inverted control explains '+refuted.side+' '+refuted.name+' by '+refuted.refutedAt+'.':
     [left,right].some(f=>['conflict','unexplained'].includes(f.status))?'A local learner cannot explain every row. Inspect the conflicting evidence.':
     match.status==='conflict'?'No fixed channel dictionary fits these pairs.':
     gate.grounded<gate.total?'Interventions have yet to identify every channel.':
     !bridge?'Both agents need usable rules and a complete bijective grounding.':
     left.status!=='unique'||right.status!=='unique'?'The observations leave multiple possible outcome functions.':
     'The two translations disagree on an assignment.';
   return {gate,match,left,right,bridge,ready,reason,plan}
 }
 function score(rows,k,body){
   if(!body)return null;
   const misses=[];
   for(const row of rows){
     const predicted=I.predict(body,row[k]);
     if(predicted!==row.y)misses.push({id:row.id,controls:row.controls,predicted,actual:row.y})
   }
   return {rows:rows.length,errors:misses.length,misses}
 }
 function tournament(meta,fit,test,old,q){
   const make=(label,k,body)=>({label,body,formula:S.formula(body),fit:score(fit,k,body),test:score(test,k,body),nodes:Mine11.size(body)});
   let baseline=null;
   for(const x of meta.left)for(const b of [x,['not',x]]){
     const m=make('One sensor','l',b);
     if(!baseline||m.fit.errors<baseline.fit.errors)baseline=m
   }
   const items=[baseline];
   if(old)items.push(make('Inherited','controls',old.body));
   if(q.left.body)items.push(make('Left','l',q.left.body));
   if(q.right.body)items.push(make('Right','r',q.right.body));
   if(q.ready)items.push(make('Shared','controls',q.bridge.body));
   const pool=items.filter(m=>m.label==='Shared'||(m.label==='Inherited'&&q.ready&&!m.fit.errors&&V.signature(meta.controls,m.body)===V.signature(meta.controls,q.bridge.body)));
   pool.sort((x,y)=>x.fit.errors-y.fit.errors||x.nodes-y.nodes);
   return {items,selected:pool[0]?.label||null,chosen:pool[0]?.body||null}
 }
 function cycle(meta,b,old,last,book,taken){
   const q=predict(meta,b.fit),{gate,match,bridge,ready}=q;
   const known=new Set(b.fit.map(x=>T.word(meta.controls,x.controls)));
   const novel=new Set(b.test.map(r=>T.word(meta.controls,r.controls)).filter(k=>!known.has(k))).size;
   const covered=new Set([...known,...b.test.map(r=>T.word(meta.controls,r.controls))]);
   const missing=T.all(meta.controls).filter(v=>!covered.has(T.word(meta.controls,v)));
   const contest=tournament(meta,b.fit,b.test,old,q);
   const prior=old?score(b.fit,'controls',old.body):null;
   const oldMap=last?A.check(last.match.map,b.fit):null;
   const bindings=g=>g.channels.map(c=>[c.side,c.name,c.control,c.inverted]);
   const reGrounded=!!(last&&gate.grounded===gate.total&&!eq(bindings(last.gate),bindings(gate)));
   const oldDialect=last?score(b.fit,'r',last.right.body):null;
   const held= b.test.length?A.holdout(match,b.test):null;
   const checks=gate.channels.filter(c=>c.status==='grounded').flatMap(c=>b.test.filter(t=>(t.controls[c.control]^Number(c.inverted))!==t[c.side==='left'?'l':'r'][c.name]).map(t=>({id:t.id,side:c.side,name:c.name,control:c.control})));
   const heldRows=contest.items.filter(m=>['Left','Right','Shared','Inherited'].includes(m.label)&&
     (m.label!=='Inherited'||contest.selected==='Inherited')).map(m=>m.test.errors);
   const failure=!!(ready&&b.test.length&&(!held.ok||!held.complete||checks.length||heldRows.some(n=>n>0)));
   const fitIDs=b.fit.map(r=>r.id),tests=b.test.map(r=>r.id);
   const record={batch:b.batch,fitIDs,tests,novel,missing,...q,contest,prior,oldMap,reGrounded,oldDialect,held,checks,failure};
   let action='defer',label=null,version=null,change=null,message=q.reason;
   if(failure){
     action='quarantine';message='A frozen rule or channel failed a reserved test. Keep the failure and collect a fresh batch.'
   }else if(ready&&missing.length){
     action='provisional';
     message='A unique candidate fits the grammar. Withholding publication until all '+gate.possible+' settings are covered. Still untested: '+missing.length+'.'
   }else if(ready){
     const body=contest.chosen,sig=V.signature(meta.controls,body);
     if(old)change=V.compare(meta.controls,old.body,body);
     let proposal=book.find(x=>x.signature===sig);
     if(!proposal){
       const name=V.name(body,taken);
       proposal={name,version:book.length+1,batch:b.batch,body,signature:sig,formula:S.formula(body),ids:fitIDs,
         source:contest.selected,aliases:[q.left.name,q.right.name],tested:tests};
       book.push(proposal);action=old?'revise':'invent'
     }else action=proposal.name!==old?.name?'reinstate':(oldMap?.errors||reGrounded)?'remap':'retain';
     label=proposal.name;version=proposal.version;
     if(action==='revise')message='The inherited meaning missed '+prior.errors+' learning rows. The replacement is '+change.relation+' across the control space.';
     if(action==='remap')message='The outcome rule still holds. At least one sensor has a different grounded meaning. Keep the meaning and update its translations.';
     if(action==='retain')message='The new evidence supports the existing control-language meaning.';
     if(action==='reinstate')message='The new evidence supports an archived function again.'
   }else if(old)action='suspend';
   const certified=!!label;
   const snapshots=certified?V.publish(meta,book):null;
   const code=certified?V.communication(book[version-1].body,label):null;
   return {...record,action,label,version,message,change,code,certified,
     proof:{reserved:b.test.length,groundFaults:checks.length,translationFaults:held?.errors??null,cases:bridge?.worlds??0,proofs:snapshots?.comparisons??0},
     ontology:snapshots?{core:snapshots.core,depth:snapshots.depth,edges:snapshots.edges,terms:snapshots.terms}:null}
 }
 function run(csv){
   const {meta,rows,batches}=T.parse(csv),rounds=[],book=[],taken=new Set([...meta.controls,...meta.left,...meta.right,...S.ops]);
   let last=null,old=null;
   for(const b of batches){
     const t=cycle(meta,b,old,last,book,taken);
     if(t.certified){last=t;old=book[t.version-1]}
     rounds.push(t)
   }
   const dictionary=V.publish(meta,book),current=rounds.at(-1);
   const dialogue=Dialogue13.play(meta,rounds,book);
   const snapshot={format:'Pari 0.13 grounding',csv:T.write(meta,rows),rounds,book,dictionary,dialogue};
   return {meta,rows,rounds,book,dictionary,dialogue,current,csv:snapshot.csv,snapshot}
 }
 function append(d,rows){
   const x=run(d.csv+'\n'+rows.trim());
   need(x.rounds.length>d.rounds.length&&eq(x.rounds.slice(0,d.rounds.length),d.rounds),'Append only new batches, leaving earlier evidence unchanged.');
   return x
 }
 function replay(record){
   const a=typeof record==='string'?JSON.parse(record):record;
   need(a?.format==='Pari 0.13 grounding','Choose a Pari grounding audit.');
   const x=run(a.csv);
   need(eq(x.snapshot,a),'A replayed discovery, pairing, outcome or definition disagrees with this record.');
   return x
 }
 function verify(d){
   const x=replay(d.snapshot);
   need(eq(x,d),'The current session differs from the replay.');
   return true
 }
 return Object.freeze({run,append,predict,replay,verify})
})();

// Only this driver can request simulator outcomes. The planner first sees
// past episodes, then commits to one setting before observation.
const Relay13=(()=>{
 'use strict';
 const X=Experiment13,T=Stream13,G=Ground13,m=X.meta;
 const need=(x,s)=>{if(!x)throw Error(s)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function perform(actions){
   need(Array.isArray(actions)&&actions.length>=1&&actions.length<=120,'Limit the relay record to 120 actions.');
   let regime=0,batch=0,fit=[],plans=[],closed=false;
   const rows=[];
   function emit(kind,controls,plan=null){
     const id='E'+(rows.length+1),r=X.observe(controls,regime,id);
     const t={...r,kind,batch,intervention:kind==='probe'};
     if(kind!=='test')fit.push(t);rows.push(t);
     if(plan)plans.push({id,batch,controls:t.controls,kind:plan.kind,reason:plan.reason})
   }
   for(const a of actions){
     need(a&&typeof a==='object','Invalid relay action.');
     if(a.type==='begin'){
       need([1,2,3].includes(a.regime)&&eq(a,{type:'begin',regime:a.regime})&&batch<8,'Choose up to eight valid relay regimes.');
       regime=a.regime;batch++;fit=[];closed=false;
       for(const r of X.demo(0,regime).rows)emit('see',r.controls)
     }else{
       need(batch&&!closed,'Begin an open batch first.');
       if(a.type==='manual'){
         need(eq(a,{type:'manual',controls:a.controls}),'Malformed manual trial.');emit('probe',a.controls)
       }else if(a.type==='next'){
         need(eq(a,{type:'next'}),'Invalid automatic trial.');
         const p=G.predict(m,fit).plan;need(p,'No further probe was proposed.');
         emit('probe',p.controls,p)
       }else if(a.type==='test'){
         need(eq(a,{type:'test'}),'Invalid test operation.');
         const seen=new Set(fit.map(x=>T.word(m.controls,x.controls)));
         const left=T.all(m.controls).filter(v=>!seen.has(T.word(m.controls,v)));
         need(left.length,'No unobserved configuration remains.');
         for(const v of left)emit('test',v);closed=true
       }else throw Error('Unknown experiment action.')
     }
   }
   const data=G.run(T.write(m,rows)),snapshot={format:'Pari 0.13 relay',actions,plans,audit:data.snapshot};
   return {actions,plans,batch,regime,closed,data,snapshot}
 }
 const start=(regime=1)=>perform([{type:'begin',regime}]);
 const step=(x,a)=>perform(x.actions.concat(a));
 function finish(x,test=true){
   need(!x.closed,'Begin a new batch to continue.');
   let q=x.data.current,p=q.plan;
   const fit=x.data.rows.filter(r=>r.batch===x.batch&&r.kind!=='test'),a=x.actions.slice();
   for(let n=0;p&&n<16;n++){
     a.push({type:'next'});
     fit.push(X.observe(p.controls,x.regime,'Auto'+n));
     p=G.predict(m,fit).plan
   }
   if(test&&new Set(fit.map(r=>T.word(m.controls,r.controls))).size<16)a.push({type:'test'});
   return perform(a)
 }
 function demo(n=3){
   need(Number.isInteger(n)&&n>=1&&n<=3,"Choose one to three simulated regimes.");
   let x=finish(start());
   for(let i=2;i<=n;i++)x=finish(step(x,{type:'begin',regime:i}));
   return x
 }
 function replay(record){
   const a=typeof record==='string'?JSON.parse(record):record;
   need(a?.format==='Pari 0.13 relay','Choose a relay history.');
   const x=perform(a.actions);need(eq(x.snapshot,a),'The replayed intervention history disagrees with the evidence.');return x
 }
 return Object.freeze({perform,start,step,finish,demo,replay})
})();

// Instrument readout. This illustration shows only recorded switches and bits,
// and makes no assumption about the path between the controls and the lamp.
const Optics13=(()=>{
 'use strict';
 function panel(row,meta){
   const word=(ns,a)=>ns.map(k=>k+' '+a[k]).join('    ');
   const light=row.y===1;
   const c=light?'#ffe697':'#7ea39b',on='#aff1cd';
   const p=(x,y,t,size=17,col='#ecfaf3',f='DejaVu Sans',w='normal')=>'<text x="'+x+'" y="'+y+'" fill="'+col+'" font-family="'+f+'" font-size="'+size+'" font-weight="'+w+'">'+t+'</text>';
   const box=(x,y,w,h,col,r=0,stroke='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+col+'" stroke="'+stroke+'" stroke-width="1.5"/>';
   const circle=(x,y,r,col,s='none',width=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+col+'" stroke="'+s+'" stroke-width="'+width+'"/>';
   let svg='<svg xmlns="http://www.w3.org/2000/svg" width="610" height="314" viewBox="0 0 610 314" role="img" aria-label="Recorded controls and observed channels">'+box(0,0,610,314,'#113831',16);
   svg+=p(24,34,'CONTROL SETTINGS',14,on,'DejaVu Sans','bold')+p(464,34,'RECEIVER',14,on,'DejaVu Sans','bold');
   const unit=390/meta.controls.length;
   for(const [i,k] of meta.controls.entries()){
     const x=26+unit*i,b=!!row.controls[k];
     svg+=box(x,56,unit-9,105,'#20463f',10,'#4b7166')+box(x+(unit-9)/2-12,71,24,52,'#092b26',12)+circle(x+(unit-9)/2,b?83:111,10,b?on:'#92b3aa');
     svg+=p(x+9,146,k.length>9?k.slice(0,7)+'…':k,Math.min(15,(unit-20)/(.63*Math.min(k.length,8))),b?on:'#d1e2dc');
   }
   svg+=circle(510,102,57,'#0b2c26','#62897d',2)+circle(510,102,45,light?'#77683d':'#1e433c')+circle(510,102,33,light?'#f6d369':'#193e37',c,2)+circle(510,102,22,light?'#ffefb2':'#254e45')+
    p(497,109,light?'ON':'OFF',16,light?'#77500b':c,'DejaVu Sans','bold')+box(23,186,564,1,'#608477');
   ['left','right'].forEach((side,i)=>{
     let y=222+i*54;svg+=p(24,y,i?'RIGHT':'LEFT',14,on,'DejaVu Sans','bold');
     const bits=meta[side],w=485/bits.length;
     bits.forEach((k,j)=>{
       const x=102+j*w,b=row[i?'r':'l'][k];
       svg+=box(x,y-25,w-7,40,b?'#d6f6e2':'#234d46',8)+p(x+10,y,(k.length>6?k.slice(0,4)+'…':k)+'  '+b,Math.min(17,(w-23)/(.63*(Math.min(6,k.length)+3))),b?'#0b503d':'#d2e7df','DejaVu Sans Mono','bold')
     })
   });
   return svg+'</svg>'
 }
 return Object.freeze({panel})
})();

// An operator is identified by its outputs on 00, 01, 10, 11.
// Names are conventional glosses attached *after* choosing a truth table.
// A proposed gate is a local abbreviation within a four-occurrence language.
const Logic14=(()=>{
 'use strict';
 const I=Induction13,S=Syntax10;
 const limits=Object.freeze({fields:5,rows:4096,leaves:4});
 const need=(v,m)=>{if(!v)throw Error(m)};
 const equal=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 const id=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(x);
 const names=Object.freeze(Object.fromEntries([
   'False','And','LeftOnly','Left','RightOnly','Right','Xor','Or',
   'Nor','Xnor','NotRight','IfRight','NotLeft','IfLeft','Nand','True'
 ].map((s,i)=>[i.toString(2).padStart(4,'0'),s])));
 const name=t=>{need(typeof t==='string'&&Object.hasOwn(names,t),'Use four output bits in order 00, 01, 10, 11.');return names[t]};
 const both=t=>(t[0]!==t[2]||t[1]!==t[3])&&(t[0]!==t[1]||t[2]!==t[3]);
 const tables=Object.freeze(Object.keys(names).filter(t=>both(t)&&t!=='0001'&&t!=='0111').sort());
 function validate(body,table){
   need(tables.includes(table),'Select a new two-input Boolean operation.');
   let nodes=0,leaves=0,uses=0;
   function visit(t){
     need(++nodes<=3*limits.leaves-1,'Oversized operator expression.');
     if(id(t)){need(++leaves<=limits.leaves,'At most four sensor occurrences.');return}
     need(Array.isArray(t),'Expected a signed input or an operator node.');
     if(t[0]==='not'){
       need(t.length===2&&id(t[1]),'Sign only a single sensor.');
       visit(t[1]);return
     }
     need(['op','and','or'].includes(t[0])&&t.length===3,'Use AND, OR or the proposed binary operation.');
     if(t[0]==='op')uses++;
     visit(t[1]);visit(t[2])
   }
   visit(body);need(uses,'The operator expression must use the proposed operation.');
   return {leaves,uses}
 }
 function predict(body,table,v){
   validate(body,table);
   need(v&&typeof v==='object'&&!Array.isArray(v),'Expected an input assignment.');
   function value(t){
     if(typeof t==='string'){
       need(Object.hasOwn(v,t)&&(v[t]===0||v[t]===1),'Use a bit for '+t+'.');return v[t]
     }
     const a=value(t[1]);
     if(t[0]==='not')return 1-a;
     const b=value(t[2]);
     return t[0]==='and'?a&b:t[0]==='or'?a|b:Number(table[2*a+b])
   }
   return value(body)
 }
 // Expand a gate with at most two minterms, or one negated minterm.
 // Only two nontrivial 2-of-4 tables depend on both inputs.
 function expand(body,table){
   validate(body,table);
   const flip=t=>Array.isArray(t)&&t[0]==='not'?t[1]:['not',t];
   const ones=[0,1,2,3].filter(i=>table[i]==='1');
   function lower(t){
     if(typeof t==='string')return t;
     if(t[0]==='not')return ['not',t[1]];
     const a=lower(t[1]),b=lower(t[2]);
     if(t[0]!=='op')return [t[0],a,b];
     const term=i=>['and',i&2?a:flip(a),i&1?b:flip(b)];
     if(ones.length===3)return flip(term(table.indexOf('0')));
     return ones.length===1?term(ones[0]):['or',term(ones[0]),term(ones[1])]
   }
   // Repeated operands must have independent editable occurrences.
   return JSON.parse(JSON.stringify(lower(body)))
 }
 function print(body,table){
   validate(body,table);
   const word=name(table);
   function render(t){
     if(typeof t==='string')return t;
     if(t[0]==='not')return '!'+t[1];
     const a=render(t[1]),b=render(t[2]);
     return t[0]==='op'?word+'('+a+', '+b+')':'('+a+(t[0]==='and'?' & ':' | ')+b+')'
   }
   return render(body)
 }
 // This small local syntax deliberately requires parentheses around every
 // native binary operand pair. A field may itself be called Xor.
 function read(text,table){
   const word=name(table);
   need(typeof text==='string'&&text.length>0&&text.length<=1024,'Expected a short operator expression.');
   const toks=text.match(/[A-Za-z][A-Za-z0-9_]*|\S/g)||[];
   need(toks.length<=40,'Oversized operator expression.');
   let i=0;
   const take=x=>need(toks[i++]===x,'Expected '+x+'.');
   function parse(){
     const t=toks[i++];
     if(t==='!'){const k=toks[i++];need(id(k),'Expected a sensor after !.');return ['not',k]}
     if(t==='('){
       const a=parse(),sign=toks[i++];need(sign==='&'||sign==='|','Expected & or |.');
       const b=parse();take(')');return [sign==='&'?'and':'or',a,b]
     }
     need(id(t),'Expected a sensor or '+word+'.');
     if(t===word&&toks[i]==='('){
       i++;const a=parse();take(',');const b=parse();take(')');return ['op',a,b]
     }
     return t
   }
   const body=parse();
   need(i===toks.length,'Trailing content after the operator expression.');
   validate(body,table);
   return body
 }
 // Compact program code uses a ... j for the ten possible signed sensors.
 // The bit columns have at most 32 entries, stored as signed JS integers
 // throughout. A local cache contains only nameless, unlabelled grammars.
 const cache=new Map();
 const compare=(a,b)=>a.leaves-b.leaves||a.uses-b.uses||a.neg-b.neg||
   (a.code<b.code?-1:a.code>b.code?1:0);
 function grammar(n,table){
   const key=n+'-'+table;
   if(cache.has(key))return cache.get(key);
   const worlds=1<<n,all=worlds===32?-1:(1<<worlds)-1;
   const seen=new Map(),layers=[[],[]];
   for(let j=0;j<n;j++){
     let col=0;
     for(let i=0;i<worlds;i++)if(i&(1<<j))col|=1<<i;
     for(const neg of [0,1]){
       const value=neg?col^all:col;
       const item={value,leaves:1,neg,uses:0,code:String.fromCharCode(97+2*j+neg)};
       layers[1].push(item);seen.set(value,item)
     }
   }
   const [p,q,r,s]=Array.from(table,c=>c==='1'?all:0);
   // A function that needs the extended grammar cannot lose its final
   // use of the new gate under substitution by an equal, cheaper subtree.
   // This permits exact truth-column deduplication at every layer.
   for(let k=2;k<=limits.leaves;k++){
     const layer=new Map();
     function add(value,mark,x,y){
       if(seen.has(value))return;
       const prev=layer.get(value);
       const uses=x.uses+y.uses+Number(mark==='x'),neg=x.neg+y.neg;
       if(prev&&(uses>prev.uses||uses===prev.uses&&neg>prev.neg))return;
       const item={value,leaves:k,uses,neg,code:mark+x.code+y.code};
       if(!prev||compare(item,prev)<0)layer.set(value,item)
     }
     for(let j=1;j<k;j++)for(const x of layers[j])for(const y of layers[k-j]){
       const a=x.value,b=y.value;
       add(a&b,'u',x,y);add(a|b,'v',x,y);
       add((p&~a&~b)|(q&~a&b)|(r&a&~b)|(s&a&b),'x',x,y)
     }
     layers[k]=Array.from(layer.values());
     for(const item of layers[k])seen.set(item.value,item)
   }
   cache.set(key,seen);return seen
 }
 function decode(code,fields){
   let pos=0;
   function branch(){
     const token=code[pos++];
     if(token<'u'){
       const n=token.charCodeAt(0)-97,k=fields[n>>1];
       return n&1?['not',k]:k
     }
     return [token==='u'?'and':token==='v'?'or':'op',branch(),branch()]
   }
   const tree=branch();need(pos===code.length,'Malformed internal expression.');return tree
 }
 function learn(fields,rows){
   need(Array.isArray(fields)&&fields.length>0&&fields.length<=limits.fields,'Use one to five distinct input names.');
   const phases=['study','discover','discovery','fit','train','see','probe'];
   need(Array.isArray(rows)&&rows.length<=limits.rows&&rows.every(r=>r&&
     ['kind','phase','split','stage'].every(k=>!Object.hasOwn(r,k)||phases.includes(r[k]))),
     'Use at most 4096 discovery observations. Keep reserved tests separate.');
   const base=I.learn(fields,rows);
   const space=Array.from({length:1<<fields.length},(_,i)=>Object.fromEntries(fields.map((k,j)=>[k,(i>>j)&1])));
   const index=v=>fields.reduce((m,k,j)=>m|v[k]<<j,0);
   const observed=new Set(rows.map(r=>index(r.v)));
   const missing=space.filter((v,i)=>!observed.has(i));
   const out={status:'',reason:'',base,proposal:null,alternatives:[],search:[],missing,checks:0};
   const finish=(status,reason)=>{out.status=status;out.reason=reason;return out};
   if(base.conflicts.length)return finish('conflict','Identical inputs carry both outcomes. No deterministic operator over these inputs can resolve this.');
   if(missing.length)return finish('incomplete','Record the remaining settings before proposing a larger language.');
   if(base.consistent)return finish('adequate','A four-occurrence ordinary expression already fits. No extension is needed.');
   let target=0;
   for(const r of rows)if(r.y)target|=1<<index(r.v);
   const hits=[];
   for(const table of tables){
     const pool=grammar(fields.length,table),hit=pool.get(target);
     out.search.push({table,name:name(table),considered:pool.size,consistent:hit?1:0});
     if(hit){need(hit.uses>0,'A new operator must occur in the proposed rule.');hits.push({...hit,table})}
   }
   if(!hits.length)return finish('unsupported','None of the eight additional two-input truth tables fits the four-occurrence limit.');
   hits.sort((a,b)=>a.leaves-b.leaves||a.uses-b.uses||a.neg-b.neg||Number(a.table)-Number(b.table)||compare(a,b));
   function verify(hit){
     const {table,leaves,uses}=hit,body=decode(hit.code,fields);
     const counts=validate(body,table);
     need(leaves===counts.leaves&&uses===counts.uses,'Expression costs disagree with the search.');
     const formula=print(body,table);
     need(equal(read(formula,table),body),'The operator formula changed on reading.');
     const expanded=expand(body,table),expandedFormula=S.formula(expanded);
     const checked=Recheck.compile(expandedFormula,fields);
     const size=t=>typeof t==='string'?1:t[0]==='not'?size(t[1]):size(t[1])+size(t[2]);
     const expandedLeaves=size(expanded);
     let signature='';
     for(const [i,v] of space.entries()){
       const answer=predict(body,table,v);
       const bools=Object.fromEntries(fields.map(k=>[k,!!v[k]]));
       need(answer===((target>>>i)&1)&&I.predict(expanded,v)===answer&&Number(checked(bools))===answer,
         'A proposed gate disagrees with its recorded outcome or independent expansion.');
       signature+=answer;out.checks++
     }
     need(rows.every(r=>Number(signature[index(r.v)])===r.y),'A proposal lost an observation.');
     return {table,name:name(table),body,formula,expanded,expandedFormula,leaves,expandedLeaves,uses,signature}
   }
   const [proposal,...alternatives]=hits.map(verify);
   out.proposal=proposal;out.alternatives=alternatives;
   return finish('propose','The current four-occurrence limit excludes this function. The proposed abbreviation fits that budget. Its ordinary expansion has the same truth table.');
 }
 function replay(fields,rows,report){
   try{return equal(learn(fields,rows),typeof report==='string'?JSON.parse(report):report)}catch{return false}
 }
 return Object.freeze({learn,predict,expand,print,read,replay,name,names,tables,limits})
})();

// A deterministic rule cannot distinguish two identical inputs. This module
// asks whether one measured distinction can separate their outcomes. A latent
// bit gives countermodels to identification, never a measurement or a cause.
const Features14=(()=>{
 'use strict';
 const I=Induction13,S=Syntax10;
 const limits=Object.freeze({fields:5,probes:4,rows:512,values:32});
 const need=(ok,text)=>{if(!ok)throw Error(text)};
 const bit=x=>x===0||x===1;
 const rec=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const name=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,27}$/.test(x);
 const object=(fields,fn)=>Object.fromEntries(fields.map(k=>[k,fn(k)]));
 const word=(fields,v)=>fields.map(k=>v[k]).join('');
 const settings=fields=>Array.from({length:1<<fields.length},(_,m)=>object(fields,f=>(m>>fields.indexOf(f))&1));
 function checked(meta,rows){
   need(rec(meta),'Provide field names before testing the representation.');
   const {fields,categories=[],probes=[]}=meta;
   for(const list of [fields,categories,probes])need(Array.isArray(list)&&Array.from(list).every(name)&&new Set(list).size===list.length,'Each list needs distinct field names.');
   need(fields.length>0&&fields.length<=limits.fields&&probes.length<=limits.probes,'Supply one to five fields and at most four auxiliary readings.');
   need(categories.every(f=>fields.includes(f))&&probes.every(f=>!fields.includes(f)),'Categories must name original fields. Auxiliary readings need separate names.');
   need(Array.isArray(rows)&&rows.length&&rows.length<=limits.rows,'Supply one to 512 discovery observations.');
   function block(v,names,test){
     if(v===undefined&&!names.length)return true;
     return rec(v)&&Object.keys(v).length===names.length&&names.every(k=>Object.hasOwn(v,k)&&test(v[k]))
   }
   for(const r of rows){
     need(rec(r)&&['kind','phase','split','stage'].every(k=>!Object.hasOwn(r,k)||['study','discover','discovery','fit','train','see','probe'].includes(r[k])),'Use only discovery observations to learn distinctions.');
     need(block(r.v,fields,bit)&&bit(r.y),'Use every declared binary field and a binary outcome.');
     need(block(r.raw,categories,Number.isFinite),'Include one finite, numeric raw measurement per category.');
     need(block(r.extra,probes,bit),'Include one binary reading per auxiliary field.')
   }
   const levels=object(categories,f=>[...new Set(rows.map(r=>r.raw[f]))].sort((a,b)=>a-b));
   need(categories.every(f=>levels[f].length<=limits.values),'Use at most 32 distinct measurements per category.');
   return {fields:[...fields],categories:[...categories],probes:[...probes],levels}
 }
 function vector(c,r){
   need(rec(r)&&rec(r.v)&&rec(c)&&Array.isArray(c.fields)&&c.fields.includes(c.field)&&['extra','threshold'].includes(c.kind),'Supply a measured trial and its readings.');
   need(c.kind==='threshold'?Number.isFinite(c.cut)&&Number.isFinite(r.raw?.[c.field]):bit(r.extra?.[c.field]),'Supply the trial measurement.');
   return object(c.fields,k=>{
     if(k===c.field)return c.kind==='extra'?r.extra[k]:Number(r.raw[k]>=c.cut);
     need(Object.hasOwn(r.v,k)&&bit(r.v[k]),'A binary field is missing.');return r.v[k]
   })
 }
 function predict(c,r){
   need(c?.body&&c.status==='unique'&&c.consistent===1,'A prediction requires a unique fitted trial.');
   return I.predict(c.body,vector(c,r))
 }
 // Compare settings only if every binary context has both levels and all
 // duplications agree. The claim is scoped to this table and this outcome.
 function paired(fields,rows){
   const seen=new Map(),result=[];
   for(const r of rows){
     const k=word(fields,r.v);
     if(seen.has(k)&&seen.get(k).y!==r.y)return [];
     if(!seen.has(k))seen.set(k,r)
   }
   if(seen.size!==2**fields.length)return [];
   for(const field of fields){
     const pairs=[];
     for(const r of seen.values())if(!r.v[field]){
       const other=seen.get(word(fields,{...r.v,[field]:1}));
       if(other.y!==r.y)break;
       pairs.push({zero:r.id,one:other.id,y:r.y})
     }
     if(pairs.length===2**(fields.length-1))result.push({field,pairs})
   }
   return result
 }
 function latent(meta,rows,conflicts){
   const {fields,probes}=meta;
   let field='H',j=0;
   while(fields.includes(field)||probes.includes(field))field='H'+(++j);
   const pivot=fields.find(f=>rows.some(r=>r.v[f]!==rows[0].v[f]))||fields[0];
   // A second possible generating function changes the role of the hidden
   // bit when a visible input changes. When the observed pivot is always
   // zero, flip its coding so the inferred histories can still differ.
   const inverse=!rows.some(r=>r.v[pivot]);
   const mask=inverse?['not',pivot]:pivot,notMask=inverse?pivot:['not',pivot];
   const bodies=[field,['or',['and',field,notMask],['and',['not',field],mask]]];
   const models=bodies.map(body=>{
     const assignments=rows.map(r=>{
       const hs=[0,1].filter(h=>I.predict(body,{...r.v,[field]:h})===r.y);
       need(hs.length===1,'Each latent model must account for every recorded row.');
       return {id:r.id,h:hs[0]}
     });
     return {formula:S.formula(body),body,assignments}
   });
   const v={...conflicts[0].v,[pivot]:inverse?0:1},h=0;
   const predictions=bodies.map(b=>I.predict(b,{...v,[field]:h}));
   need(predictions[0]!==predictions[1],'The follow-up must separate the two countermodels.');
   return {field,pivot,models,experiment:{v,h,predictions},
     question:'Identify an independent, pre-outcome measurement for '+field+'. Repeat the setting with '+pivot+' = '+v[pivot]+' and '+field+' = 0. The models predict '+predictions[0]+' and '+predictions[1]+'.',
     warning:'Both histories assign '+field+' after seeing the outcomes. They show why a hidden distinction is possible. Neither its existence nor its cause follows. Check for noise, coding errors and changes over time.'}
 }
 function trial(meta,rows,c){
   const {kind,field}=c;
   const fields=kind==='extra'?meta.fields.concat(field):meta.fields.slice();
   const t={...c,fields};
   const converted=rows.map(r=>({id:r.id,v:vector(t,r),y:r.y}));
   const fit=I.learn(fields,converted);
   const column=converted.map(r=>r.v[field]).join('');
   const changed=converted.filter((r,i)=>kind==='extra'||r.v[field]!==rows[i].v[field]).map(r=>r.id);
   const missed=fit.closest?.missed||[];
   const bounds=kind==='threshold'?{below:rows.find(r=>r.raw[field]===c.lower).id,at:rows.find(r=>r.raw[field]===c.cut).id}:null;
   return {...t,bounds,column,changed,errors:missed.length,missed,status:fit.status,consistent:fit.consistent,
     distinct:fit.distinct,worlds:fit.worlds,body:fit.body,formula:fit.formula,signature:fit.signature,
     closest:fit.closest,probe:fit.probe,rivals:fit.rivals,irrelevant:fit.status==='unique'?paired(fields,converted):[]}
 }
 // Compare two admissible readings by varying only measurements needed
 // by the pair. Each raw value must have occurred with that category code.
 // Other combinations are hypotheses about what could be measured next.
 function distinguish(meta,rows,trials){
   const {fields,categories,probes}=meta;
   const a=trials[0];
   if(!a)return null;
   const b=trials.length>1?trials[1]:a.rivals.length?{...a,...a.rivals[0]}:null;
   if(!b)return null;
   const focus=new Set([a.field,b.field]);
   const values=object(categories,k=>[0,1].map(bit=>[...new Set(rows.filter(r=>r.v[k]===bit).map(r=>r.raw[k]))]));
   for(const v of settings(fields)){
     const r={v,raw:object(categories,k=>values[k][v[k]][0]),extra:object(probes,()=>0)};
     if(categories.some(k=>r.raw[k]===undefined))continue;
     const axes=[
       ...categories.filter(k=>focus.has(k)).map(k=>['raw',k,values[k][v[k]]]),
       ...probes.filter(k=>focus.has(k)).map(k=>['extra',k,[0,1]])
     ];
     function walk(i){
       if(i===axes.length){
         const predictions=[a,b].map(z=>I.predict(z.body,vector(z,r)));
         if(predictions[0]!==predictions[1])return {...r,predictions,formulas:[a.formula,b.formula]};
         return null
       }
       const [kind,k,range]=axes[i];
       for(const x of range){r[kind][k]=x;const hit=walk(i+1);if(hit)return hit}
       return null
     }
     const witness=walk(0);
     if(witness)return witness
   }
   return null
 }
 function learn(input,rows){
   const meta=checked(input,rows);
   const {fields,categories,probes,levels}=meta;
   const base=I.learn(fields,rows.map(({id,v,y})=>({id,v,y})));
   const conflicts=base.conflicts,irrelevant=paired(fields,rows);
   let status='unresolved',reason='',next='',hidden=null,candidate=null,separate=null;
   const trials=[];
   if(conflicts.length){
     hidden=latent(meta,rows,conflicts);
     for(const field of probes)trials.push(trial(meta,rows,{kind:'extra',field,lower:null,cut:null}));
     for(const field of categories){
       const x=levels[field];
       for(let i=1;i<x.length;i++)trials.push(trial(meta,rows,{kind:'threshold',field,lower:x[i-1],cut:x[i]}))
     }
     const fits=trials.filter(t=>t.consistent>0);
     if(fits.length===1&&fits[0].status==='unique'){
       candidate=fits[0];status='candidate';
       const {kind,field,lower,cut}=candidate;
       reason=kind==='extra'?'Adding '+field+' separates every conflict and leaves one fitted function.':
        'Recoding '+field+' at '+cut+' separates every conflict. Any threshold above '+lower+' through '+cut+' gives the same observed split.';
       next=kind==='extra'?'Measure '+field+' before the outcome in new crossed settings. Check for proxies and recording leakage.':
        'Freeze the inclusive cut and check fresh readings at both sides and within the gap if possible.'
     }else if(fits.length){
       status='ambiguous';separate=distinguish(meta,rows,fits);
       reason=fits.length+' measured changes fit, with '+fits.reduce((n,x)=>n+x.consistent,0)+' candidate functions counted across changes.';
       next=separate?'Seek the proposed disagreement in a fresh observation if the combination is feasible. Keep the readings separate until then.':
        'Collect independent variations of the competing measurements. Current observations leave the alternatives unresolved.'
     }else{
       status='hidden';
       reason=trials.length?'No tested single change explains all conflicting reports in the current grammar.':'Identical visible settings have opposing outcomes. No auxiliary measurement or usable cut is available.';
       next=hidden.question
     }
   }else if(base.status==='unique'){
     status='adequate';
     reason='A single rule in the existing vocabulary fits the discovery observations.';
     next=irrelevant.length?'Check whether dropping the matched distinctions preserves predictions in a fresh sample.':'Test the existing rule on new observations.'
   }else{
     reason=base.reason;
     next=base.status==='unexplained'?'Test whether a different rule language can express the observations.':'Seek more outcomes at distinguishing settings before changing the vocabulary.'
   }
   return {status,reason,base,conflicts,hidden,trials,candidate,irrelevant,separate,next}
 }
 return Object.freeze({learn,vector,predict,limits})
})();

// An operator declaration is a four-place truth vector. The two readers work
// independently. The drawing has no encoded source, node IDs or hidden key.
const Sign14=(()=>{
 'use strict';
 const need=(v,t)=>{if(!v)throw Error(t)};
 const id=s=>typeof s==='string'&&/^[a-zA-Z][a-zA-Z_0-9]{0,27}$/.test(s);
 const fail='Use a binary operator and a rule with up to four signed inputs.';
 const bad='The visible operator diagram is incomplete, changed or outside the supported drawing format.';
 const badText='Use the fields, operator and rule lines of a Pari operator definition.';
 function check(fields,p){
   need(Array.isArray(fields)&&fields.length&&fields.length<=5&&Array.from(fields).every(id)&&new Set(fields).size===fields.length,'Use one to five distinct input names.');
   need(p&&id(p.name)&&typeof p.table==='string'&&/^[01]{4}$/.test(p.table),'Name the operator and give its four results for 00, 01, 10 and 11.');
   let count=0;
   function visit(t,k){
     need(k<=3,fail);
     if(typeof t==='string'||(Array.isArray(t)&&t[0]==='not')){
       const s=typeof t==='string'?t:t.length===2?t[1]:null;
       need(id(s)&&fields.includes(s)&&++count<=4,fail);return s===t?s:['not',s]
     }
     need(Array.isArray(t)&&t.length===3&&['and','or','op'].includes(t[0]),fail);
     return [t[0],visit(t[1],k+1),visit(t[2],k+1)]
   }
   return {fields:fields.slice(),name:p.name,table:p.table,body:visit(p.body,0)}
 }
 function text({fields,name,table,body}){
   function f(t){
     if(typeof t==='string')return t;
     if(t[0]==='not')return '!'+t[1];
     if(t[0]==='op')return name+'('+f(t[1])+', '+f(t[2])+')';
     return '('+f(t[1])+(t[0]==='or'?' | ':' & ')+f(t[2])+')'
   }
   return ['fields '+fields.join(' '),'operator '+name+' 00='+table[0]+' 01='+table[1]+' 10='+table[2]+' 11='+table[3],'rule '+f(body)].join('\n')
 }
 function readText(input){
   need(typeof input==='string'&&input.length<=2048,badText);
   const lines=input.trim().split(/\r?\n/),head=lines[0].split(/\s+/);
   need(lines.length===3&&head.shift()==='fields',badText);
   const def=/^operator[ \t]+(\w+)[ \t]+00=([01])[ \t]+01=([01])[ \t]+10=([01])[ \t]+11=([01])$/.exec(lines[1].trim());
   need(def&&/^rule[ \t]/.test(lines[2]),badText);
   const name=def[1],table=def.slice(2).join(''),words=lines[2].slice(4).match(/[A-Za-z]\w*|\S/g)||[];
   let i=0;
   function take(v){const w=words[i++];need(w&&(v===undefined||v===w),badText);return w}
   function parse(k){
     need(k<=3,badText);
     const t=take();
     if(t==='('){
       const left=parse(k+1),op=take();need(op==='&'||op==='|',badText);
       const right=parse(k+1);take(')');return [op==='&'?'and':'or',left,right]
     }
     if(t==='!')return ['not',take()];
     if(t===name&&words[i]==='('){
       take('(');const left=parse(k+1);take(',');const right=parse(k+1);take(')');
       return ['op',left,right]
     }
     return t
   }
   const body=parse(0);need(i===words.length,badText);
   return check(head,{name,table,body})
 }

 // The declaration and every application use the same grid. The left argument
 // selects the row. The right selects the column. A filled disc means one.
 const dark='#123d36',ink='#103f36',green='#006952',mint='#bdedcd',muted='#47665e',paper='#fbfaf5',border='#bacfc4';
 const h=(x,y,t,size,col=ink,anchor='middle',font='DejaVu Sans',weight='normal',gap=0)=>'<text x="'+x+'" y="'+y+'" fill="'+col+'" font-family="'+font+'" font-size="'+size+'" font-weight="'+weight+'" text-anchor="'+anchor+'" letter-spacing="'+gap+'">'+t+'</text>';
 const cap=(x,y,t,col=green)=>h(x,y,t,14,col,'start','DejaVu Sans','bold',1.8);
 const mono=(x,y,t,size=18,col=ink)=>h(x,y,t,size,col,'middle','DejaVu Sans Mono','bold');
 const rect=(x,y,w,z,c,r=0,line='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+z+'" rx="'+r+'" fill="'+c+'" stroke="'+line+'" stroke-width="1.5"/>';
 const disk=(x,y,r,c,s='none',w=2)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+w+'"/>';
 const and='-11,11 -2,-11 2,-11 11,11 5,11 0,0 -5,11';
 const or='-11,-11 -5,-11 0,0 5,-11 11,-11 2,11 -2,11';
 const poly=(coords,col)=>'<polygon points="'+coords+'" fill="'+col+'"/>';
 const pos=i=>[141+(i%2)*72,185+(i>>1)*68];
 function draw({fields,name,table,body}){
   let n=0,depth=0,longest=0;
   const nodes=[],edges=[];
   function layout(t,k){
     const leaf=typeof t==='string'||t[0]==='not',node={t,k,leaf};
     const first=n;
     if(leaf){
       node.label=typeof t==='string'?t:t[1];n++;
       node.neg=typeof t!=='string';
       node.width=Math.max(100,node.label.length*12+34+(node.neg?28:0));
       longest=Math.max(longest,node.width);depth=Math.max(depth,k)
     }else{
       const a=layout(t[1],k+1),b=layout(t[2],k+1);
       edges.push([node,a],[node,b])
     }
     node.middle=(first+n)/2;nodes.push(node);return node
   }
   layout(body,0);
   const chips=fields.map(s=>Math.max(68,s.length*11+30)),legend=chips.reduce((x,y)=>x+y+12,-12);
   const area=Math.max(684,n*(longest+30),legend+60),W=304+area,H=Math.max(422,242+depth*88);
   const top=99,bottom=H-151;
   for(const o of nodes){
     o.x=Math.round(304+area*o.middle/n);
     o.y=depth?Math.round(top+(bottom-top)*o.k/depth):Math.round((top+bottom)/2)
   }
   let s='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Binary operator and ordered expression">'+rect(1,1,W-2,H-2,paper,15,border)+rect(0,0,304,H,dark,15)+rect(284,0,20,H,dark);
   const dy=Math.floor((H-422)/2);
   s+=cap(27,37,'OPERATOR',mint)+mono(152,82,name,Math.min(32,Math.floor(402/name.length)),'#ffffff');
   s+=h(177,118,'Right input',16,mint)+mono(141,146,'0',18,'#ffffff')+mono(213,146,'1',18,'#ffffff');
   s+=h(43,212,'Left',16,mint)+h(43,231,'input',16,mint)+mono(87,191,'0',18,'#ffffff')+mono(87,259,'1',18,'#ffffff');
   for(let i=0;i<4;i++){
     const [x,y]=pos(i),on=table[i]==='1';
     s+=rect(x-32,y-30,64,60,'#214e46',9,'#487068')+disk(x,y,on?16:13,on?mint:'none',on?mint:'#cfdfda',3)
   }
   s+=rect(26,312+dy,252,1,'#538075')+disk(54,347+dy,9,mint,mint)+h(76,353+dy,'True',17,'#ffffff','start')+
     disk(179,347+dy,8,'none','#cfdfda')+h(200,353+dy,'False',17,'#ffffff','start')+
     h(152,391+dy,'Row first, then column',16,mint);
   s+=cap(334,37,'EXPRESSION')+h(W-30,37,'Read branches from left to right',16,muted,'end');
   for(const [p,q] of edges)s+='<line x1="'+p.x+'" y1="'+p.y+'" x2="'+q.x+'" y2="'+q.y+'" stroke="#759f91" stroke-width="3"/>';
   for(const o of nodes){
     s+='<g transform="translate('+o.x+' '+o.y+')">';
     if(o.leaf){
       const width=o.width,xx=-width/2;
       s+=rect(xx,-23,width,46,'#e2f2e7',10,'#74af93');
       if(o.neg)s+=poly((xx+14)+',-9 '+(xx+32)+',-9 '+(xx+32)+',9 '+(xx+26)+',9 '+(xx+26)+',-3 '+(xx+14)+',-3','#984629');
       s+=mono(o.neg?14:0,7,o.label,19)
     }else if(o.t[0]==='op'){
       s+=disk(0,0,28,dark,dark);
       for(let j=0;j<4;j++){
         const on=table[j]==='1';s+=disk(j%2?9:-9,j>>1?9:-9,on?5.5:5,on?mint:'none',on?mint:'#cfdfda',2)
       }
     }else s+=disk(0,0,26,'#ffffff','#6a9f91')+poly(o.t[0]==='and'?and:or,green);
     s+='</g>'
   }
   s+=rect(334,H-105,area-60,1,border)+cap(334,H-78,'INPUTS');
   let x=334;
   for(const [i,name] of fields.entries()){
     const w=chips[i];
     s+=rect(x,H-60,w,38,'#ffffff',8,border)+mono(x+w/2,H-35,name,17,muted);
     x+=w+12
   }
   return s+'</svg>'
 }
 function readSVG(input){
   need(typeof input==='string'&&input.length<=40000,bad);
   const s=input.trim();
   const frame=/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="(\d{3,4})" height="(\d{3})"/.exec(s);need(frame,bad);
   const H=Number(frame[2]);
   // All labels are visible. Only the name and the vocabulary are read from
   // ungrouped text. The drawing of the actual rule uses edge endpoints.
   const labels=Array.from(s.matchAll(/<text x="([\d.]+)" y="(\d+)" [^<>]*>(\w+)<\/text>/g),m=>({x:+m[1],y:+m[2],s:m[3]}));
   const name=labels.find(o=>o.x===152&&o.y===82)?.s;
   const fields=labels.filter(o=>o.y===H-35).sort((a,b)=>a.x-b.x).map(o=>o.s);
   let table='';
   for(let j=0;j<4;j++){
     const [x,y]=pos(j);
     const spot=new RegExp('<circle cx="'+x+'" cy="'+y+'" r="(16|13)" fill="([^"]+)"').exec(s);
     need(spot,bad);
     table+=spot[1]==='16'&&spot[2]===mint?'1':spot[1]==='13'&&spot[2]==='none'?'0':'?'
   }
   const nodes=new Map(),key=(x,y)=>x+','+y;
   for(const m of s.matchAll(/<g transform="translate\((\d+) (\d+)\)">([^]*?)<\/g>/g)){
     const x=Number(m[1]),y=Number(m[2]),drawing=m[3],k=key(x,y);
     need(nodes.size<7&&!nodes.has(k),bad);
     const leaf=/<text [^<>]*>(\w+)<\/text>/.exec(drawing),poly=/<polygon points="([^"]+)"/.exec(drawing);
     const node={x,y,children:[],parent:null};
     if(leaf)node.input=poly?['not',leaf[1]]:leaf[1];
     else if(poly)node.op=poly[1]===and?'and':poly[1]===or?'or':null;
     else if((drawing.match(/<circle /g)||[]).length===5)node.op='op';
     need(node.input||node.op,bad);nodes.set(k,node)
   }
   for(const m of s.matchAll(/<line x1="(\d+)" y1="(\d+)" x2="(\d+)" y2="(\d+)" /g)){
     const a=nodes.get(key(+m[1],+m[2])),b=nodes.get(key(+m[3],+m[4]));
     need(a&&b&&a.op&&!b.parent&&a.y<b.y&&a.children.length<2,bad);
     b.parent=a;a.children.push(b)
   }
   const roots=[...nodes.values()].filter(n=>!n.parent);need(roots.length===1,bad);
   function recover(node){
     if(node.input)return node.input;
     const [a,b]=node.children.sort((a,b)=>a.x-b.x);
     need(a&&b&&a.x<node.x&&node.x<b.x,bad);
     return [node.op,recover(a),recover(b)]
   }
   const result=check(fields,{name,table,body:recover(roots[0])});
   // Require the whole visible document to agree, including every copy of the
   // four-place motif. Never display unvalidated input or parse it as markup.
   need(draw(result)===s,bad);return result
 }
 function write(fields,proposal){
   const d=check(fields,proposal);
   return {text:text(d),svg:draw(d)}
 }
 return Object.freeze({write,readText,readSVG})
})();

// Integer category boundary. The last excluded integer and the first included
// integer appear on a directed axis. The closed point includes the boundary.
const Bound14=(()=>{
 'use strict';
 const need=(ok,s)=>{if(!ok)throw Error(s)};
 const bad='Expected a complete integer boundary drawing with adjacent labels and an included right endpoint.';
 function check(field,cut){
   need(typeof field==='string'&&/^[A-Za-z]\w{0,27}$/.test(field),'Use a simple field name of one to 28 characters.');
   need(Number.isSafeInteger(cut)&&Math.abs(cut)<=999999,'Use an integer threshold from -999999 through 999999.');
   return {field,cut:cut===0?0:cut}
 }
 function readText(text){
   need(typeof text==='string'&&text.length<=256,'Expected an integer boundary line.');
   const m=/^threshold[ \t]+(\w+)[ \t]*>=[ \t]*(0|-?[1-9]\d{0,5})$/.exec(text.trim());
   need(m,'Use threshold, a field and an inclusive lower bound such as Heat >= 21.');
   return check(m[1],+m[2])
 }
 const ink='#123d36',green='#006952',muted='#47665e',mint='#bdedcd',border='#bacfc4';
 const label=(x,y,t,size,color=ink,font='DejaVu Sans',bold='bold',gap=0)=>
   '<text x="'+x+'" y="'+y+'" fill="'+color+'" font-family="'+font+'" font-weight="'+bold+'" font-size="'+size+'" text-anchor="middle" letter-spacing="'+gap+'">'+t+'</text>';
 const rect=(x,y,w,h,fill,r=0,s='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" rx="'+r+'" stroke="'+s+'" stroke-width="1.5"/>';
 const axis=(a,b,c,width)=>'<line x1="'+a+'" y1="83" x2="'+b+'" y2="83" stroke="'+c+'" stroke-width="'+width+'"/>';
 const mark=(x,on)=>'<circle cx="'+x+'" cy="83" r="13" fill="'+(on?green:'#fbfaf5')+'" stroke="'+(on?green:muted)+'" stroke-width="4"/>';
 const number=(x,k,c)=>label(x,139,k,21,c,'DejaVu Sans Mono');
 function draw({field,cut}){
   return '<svg xmlns="http://www.w3.org/2000/svg" width="780" height="165" viewBox="0 0 780 165" role="img" aria-label="Inclusive integer boundary">'+
     rect(1,1,778,163,'#fbfaf5',14,border)+rect(0,0,264,165,ink,14)+rect(244,0,20,165,ink)+
     label(132,37,'THRESHOLD',14,mint,'DejaVu Sans','bold',1.8)+label(132,91,field,Math.min(31,Math.floor(375/field.length)),'#ffffff','DejaVu Sans Mono')+
     label(132,134,'Integer readings',16,mint,'DejaVu Sans','normal')+
     rect(519,15,237,135,'#e2f2e7',10)+
     label(426,46,'OFF',16,muted,'DejaVu Sans','bold',1.6)+label(612,46,'ON',16,green,'DejaVu Sans','bold',1.6)+
     axis(311,612,muted,3)+axis(612,730,green,6)+
     '<polygon points="296,83 314,74 314,92" fill="'+muted+'"/><polygon points="746,83 727,73 727,93" fill="'+green+'"/>'+
     mark(426,false)+mark(612,true)+number(426,cut-1,muted)+number(612,cut,green)+'</svg>'
 }
 function readSVG(svg){
   need(typeof svg==='string'&&svg.length<=12000,bad);
   const s=svg.trim(),field=/<text x="132" y="91" [^<>]*>(\w+)<\/text>/.exec(s)?.[1];
   const points=Array.from(s.matchAll(/<circle cx="(\d{1,4})" cy="83" r="13" fill="(#[0-9a-f]{6})" stroke="(#[0-9a-f]{6})"/g),m=>({x:+m[1],closed:m[2]===m[3]})).sort((a,b)=>a.x-b.x);
   const values=Array.from(s.matchAll(/<text x="(\d{1,4})" y="139" [^<>]*>(-?\d{1,7})<\/text>/g),m=>({x:+m[1],value:Number(m[2])})).sort((a,b)=>a.x-b.x);
   need(field&&points.length===2&&values.length===2&&points.every((p,i)=>p.x===values[i].x&&p.closed===Boolean(i))&&
     points[0].x<points[1].x&&values[0].value+1===values[1].value,bad);
   const d=check(field,values[1].value);
   need(draw(d)===s,bad);return d
 }
 function write(field,cut){
   const d=check(field,cut);return {text:'threshold '+d.field+' >= '+d.cut,svg:draw(d)}
 }
 return Object.freeze({write,readText,readSVG})
})();

// Additional safeguards are learned on designed validation histories.
// The simulation's complete outcomes are never visible to guard predicates.
const Policy14=(()=>{
 'use strict';
 const labels=[
  ['check','Every setting has a later check'],
  ['repeat','Every setting has a repeat'],
  ['sources','Study, check and repeat have different source labels'],
  ['volume','At least two panels of observations'],
  ['balanced','Later readings include both outcomes'],
  ['distinct','No repeated setting in either later panel']
 ];
 const keys=labels.map(v=>v[0]),unique=a=>new Set(a).size;
 function inspect(size,rows){
   const groups=['study','check','repeat'].map(s=>rows.filter(t=>t.phase===s));
   const [study,check,repeat]=groups,observed=check.concat(repeat);
   const count=g=>unique(g.map(t=>t.key)),owners=new Map(),shared=[];
   for(const t of rows){
     if(owners.has(t.source)&&owners.get(t.source)!==t.phase&&!shared.includes(t.source))shared.push(t.source);
     owners.set(t.source,t.phase)
   }
   const signals={check:count(check)===size,repeat:count(repeat)===size,sources:!shared.length,
     volume:observed.length>=2*size,balanced:unique(observed.map(t=>t.y))===2,
     distinct:count(check)===check.length&&count(repeat)===repeat.length};
   const misses=rows.filter(t=>t.predicted!==t.y);
   return {base:count(study)===size&&!misses.length,signals,shared,misses,
    coverage:groups.map(g=>({rows:g.length,settings:count(g),errors:g.filter(t=>t.y!==t.predicted).length}))}
 }
 function history(n){
   const space=Array.from({length:2**n},(_,i)=>i),f=x=>n===2?Number(x===3):((x&1)^((x>>1)&1)^((x>>2)&1));
   const runs=[];
   function run(label,where,mode,target){
     const rows=[],oracle=[];
     for(const phase of ['study','check','repeat']){
       const panel=[];
       for(const x of space){
         const affected=phase===where&&x===target;
         const actual=f(x)^+affected;
         if(affected)oracle.push({phase,key:x,predicted:f(x),actual});
         if(affected&&mode==='omit')continue;
         const copied=phase===where&&mode==='copy';
         panel.push({phase,key:x,source:copied?'study':phase,predicted:f(x),y:copied?f(x):actual})
       }
       if(phase===where&&['omit','duplicate'].includes(mode))panel.push({...panel[0]});
       rows.push(...panel)
     }
     const report=inspect(space.length,rows);
     runs.push({label,where,mode,target,truth:!oracle.length,oracle,report})
   }
   run('Stable panels','none','clean',null);
   run('Harmless duplicate','check','duplicate',null);
   for(const phase of ['check','repeat']){
     run('Recorded error',phase,'visible',space.at(-1));
     for(const mode of ['omit','copy'])for(const x of space){
       run(mode==='omit'?'Fault at a missing setting':'Earlier panel copied',phase,mode,x)
     }
   }
   return runs
 }
 const allows=(r,rule)=>r.base&&rule.every(k=>r.signals[k]);
 function score(cases,rule){
   let accepted=0,missed=0,blocked=0;
   const decisions=cases.map(c=>{
     const pass=allows(c.report,rule);
     if(pass)accepted++;
     if(pass&&!c.truth)missed++;
     if(!pass&&c.truth)blocked++;
     return pass
   });
   return {rule,accepted,missed,blocked,decisions}
 }
 function fit(cases){
   if(!Array.isArray(cases)||!cases.length||!cases.some(c=>c.truth)||!cases.some(c=>!c.truth))throw Error('Supply both valid and failed histories.');
   const variants=[];
   for(let i=0;i<(1<<keys.length);i++){
     const rule=keys.filter((k,j)=>i&(1<<j));variants.push(score(cases,rule))
   }
   const before=variants[0];
   // No refinement may trade an additional false rejection for a shorter test.
   const viable=variants.filter(x=>!x.missed&&x.blocked<=before.blocked).sort((a,b)=>a.rule.length-b.rule.length);
   const best=viable[0]||null;
   const ties=viable.filter(v=>v.rule.length===best?.rule.length).length;
   return {before,best,variants:variants.length,ties,changes:best?best.rule.map(key=>{
     const ablated=score(cases,best.rule.filter(k=>k!==key));
     return {key,missed:ablated.missed,witness:cases.findIndex((c,i)=>!c.truth&&ablated.decisions[i])}
   }):[]}
 }
 function develop(){
   const calibration=history(2),selection=fit(calibration),audit=history(3);
   const rule=selection.best?.rule||[],original=score(audit,[]),refined=score(audit,rule);
   const qualified=!!selection.best&&selection.ties===1&&!refined.missed&&!refined.blocked&&original.missed>refined.missed;
   return {labels:labels.map(([key,text])=>({key,text})),calibration,selection,audit,original,refined,qualified,rule}
 }
 function apply(p,size,rows){
   if(JSON.stringify(p)!==JSON.stringify(develop()))throw Error('The learned safeguards differ from the independent replay.');
   if(![2,4,8,16,32,64].includes(size)||!Array.isArray(rows)||!rows.length||rows.length>512||!rows.every(r=>
     r&&typeof r.key==='string'&&/^[01]+$/.test(r.key)&&r.key.length===Math.log2(size)&&['study','check','repeat'].includes(r.phase)
     &&typeof r.source==='string'&&r.source.trim()&&[0,1].includes(r.predicted)&&[0,1].includes(r.y)))throw Error('Use complete, labelled evidence with binary keys for each control setting.');
   const frozen=new Map();
   for(const r of rows){
     if(frozen.has(r.key)&&frozen.get(r.key)!==r.predicted)throw Error('Predictions changed for the same setting.');
     frozen.set(r.key,r.predicted)
   }
   const report=inspect(size,rows),blocked=p.rule.filter(k=>!report.signals[k]);
   return {...report,blocked,pass:p.qualified&&allows(report,p.rule)}
 }
 return Object.freeze({develop,fit,apply,inspect,score})
})();

// Preserve original labels and separate the discovery block from later checks.
const Evidence14=(()=>{
 'use strict';
 const need=(v,s)=>{if(!v)throw Error(s)};
 const phases=['study','check','repeat'],types=['field','raw','extra'],attrs=['fields','categories','probes'],props=['v','raw','extra'];
 const token=/^[A-Za-z][A-Za-z0-9_]{0,23}$/;
 const reserved=new Set([...Syntax10.ops,'concept','define','use','end','in','extends','given','prototype','constructor',...Object.getOwnPropertyNames(Object.prototype)]);
 function write(m,rows){
   return [['id','phase','source',...attrs.flatMap((k,i)=>m[k].map(x=>types[i]+'.'+x)),'outcome'].join(','),
     ...rows.map(r=>[r.id,r.phase,r.source,...attrs.flatMap((k,i)=>m[k].map(x=>r[props[i]][x])),r.y].join(','))].join('\n')
 }
 function parse(csv){
   need(typeof csv==='string'&&csv.trim()&&csv.length<=180000,'Use up to 180,000 characters of plain CSV.');
   const lines=csv.trim().split(/\r?\n/),parts=x=>x.split(',').map(t=>t.trim()),head=parts(lines.shift());
   need(head.splice(0,3).join(',')==='id,phase,source'&&head.pop()==='outcome','Use id,phase,source then field columns and finish with outcome.');
   const meta={fields:[],categories:[],probes:[]};
   let block=0;
   for(const col of head){
     const v=col.split('.'),i=types.indexOf(v[0]),name=v[1];
     need(v.length===2&&i>=block&&token.test(name)&&!reserved.has(name)&&!/^Pari/.test(name),'Use simple names in field, raw and extra column blocks. Check '+col+'.');
     block=i;
     const a=meta[attrs[i]];
     need(!a.includes(name)&&(!i||meta.fields.includes(name)===(i===1)),'Use distinct fields. Only raw names repeat their field. Check '+col+'.');
     a.push(name)
   }
   need(meta.fields.length>=1&&meta.fields.length<=5&&meta.probes.length<=4,'Use 1 to 5 fields and at most 4 extra readings.');
   need(lines.length>0&&lines.length<=512,'Use 1 to 512 observations.');
   const ids=new Set();let step=0;
   const rows=lines.map((line,j)=>{
     const a=parts(line),id=a.shift(),phase=a.shift(),source=a.shift(),p=phases.indexOf(phase);
     need(token.test(id)&&token.test(source)&&!ids.has(id),'Use unique row names and simple source labels starting with letters at observation '+(j+1)+'.');
     ids.add(id);need(p>=step&&a.length===head.length+1,'Use study, check and repeat blocks in order and complete every field at '+id+'.');step=p;
     const row={id,phase,source},bit=x=>{need(x==='0'||x==='1','Use 0 or 1 at '+id+'.');return +x};
     attrs.forEach((k,i)=>{row[props[i]]=Object.fromEntries(meta[k].map(name=>{
       const s=a.shift();if(i!==1)return [name,bit(s)];
       need(/^-?(0|[1-9][0-9]{0,5})$/.test(s)&&s!=='-0','Use raw integer readings from -999999 to 999999 at '+id+'.');
       return [name,Number(s)]
     }))});
     row.y=bit(a[0]);return row
   });
   need(rows[0].phase==='study','Begin with study observations.');
   for(const field of meta.categories)need(new Set(rows.filter(r=>r.phase==='study').map(r=>r.raw[field])).size<=32,'Use at most 32 discovery levels per numeric field.');
   const study=rows.filter(r=>r.phase==='study').map(({id,v,raw,extra,y})=>({id,v,raw,extra,y}));
   return {meta,rows,study,csv:write(meta,rows)}
 }
 function fromGround(a,batch){
   const g=a.format==='Pari 0.13 relay'?Relay13.replay(a).data:Ground13.replay(a);
   const t=g.rounds.find(x=>x.batch===(batch??g.current.batch));
   need(t&&g.meta.controls.length<=5,'Choose a grounding batch with up to five controls.');
   const rows=g.rows.filter(x=>x.batch===t.batch).map(t=>({id:t.id,phase:'study',source:'Earlier',v:t.controls,y:t.y}));
   const shared=t.contest.items.find(k=>k.label==='Shared');
   const prior={batch:t.batch,action:t.action,formerTests:t.tests,formula:shared?.formula??null,failures:shared?.test.misses??[],ready:t.ready};
   const csv=write({fields:g.meta.controls,categories:[],probes:[]},rows);
   parse(csv);
   return {prior,csv,origin:{snapshot:a,batch:t.batch}}
 }
 return Object.freeze({write,parse,fromGround})
})();

// Public interface. Candidate generation gets discovery rows only. The
// acceptance gate cannot rerank or substitute a candidate after later data.
const Review14=(()=>{
 'use strict';
 const T=Stream13,I=Induction13,E=Evidence14,P=Policy14,F=Features14,L=Logic14,S=Sign14,O=Ontology12;
 const need=(v,s)=>{if(!v)throw Error(s)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const nameOf=(head,fields)=>{let key=head,n=0;while(fields.includes(key))key=head+(++n);return key};
 const phases=['study','check','repeat'];
 function dictionary(fields,body){
   const word=nameOf('PariProposed',fields),def={name:word,body};
   const domain=T.all(fields),positive=domain.filter(v=>I.predict(body,v)).length;
   const source=[Origin12.declare(def),'','lab PariStudy','agent PariObserver',...fields.map(k=>'coin '+k+' 1/2'),'ask PariQuestion '+word,'','validate PariReading','expect PariCount PariQuestion eq '+positive+'/'+domain.length].join('\n');
   const doc=O.read(source);
   need(eq(doc.defs,[def])&&doc.doc.ok&&doc.proof.comparisons===2**fields.filter(k=>JSON.stringify(body).includes(JSON.stringify(k))).length,'Ordinary dictionary could not be recovered.');
   return {word,text:doc.text,comparisons:doc.proof.comparisons}
 }
 function forms(plan){
   const {kind,fields,body,op,field,cut}=plan,dict=dictionary(fields,body);
   const sign=op?S.write(fields,op):null;
   if(op){
     const ref={fields,name:op.name,table:op.table,body:op.body};
     const x=S.readText(sign.text),y=S.readSVG(sign.svg);
     need(eq(x,ref)&&eq(y,ref),'The operator changed between its two forms.');
     for(const v of T.all(fields)){
       const z=I.predict(body,v);
       need(z===L.predict(x.body,x.table,v)&&z===L.predict(y.body,y.table,v),'The geometric reading changed a prediction.')
     }
   }
   const bound=kind==='threshold'?Bound14.write(field,cut):null;
   if(bound){
     const ref={field,cut};
     need(eq(Bound14.readSVG(bound.svg),ref)&&eq(Bound14.readText(bound.text),ref),'The category endpoint changed on decoding.')
   }
   return {dict,sign,bound}
 }
 function study(meta,rows){
   const feature=F.learn(meta,rows),logic=L.learn(meta.fields,rows),base=feature.base;
   need(eq(base,logic.base),'The two analyses disagree on the original vocabulary.');
   let choice=null,reason=feature.reason,next=feature.next,diagnosis=feature.status;
   const c=feature.candidate,p=logic.proposal;
   if(c){
     choice={kind:c.kind,field:c.field,lower:c.lower,cut:c.cut,fields:c.fields,body:c.body,formula:c.formula};
     diagnosis=c.kind
   }else if(p){
     choice={kind:'operator',fields:meta.fields,op:p,body:p.expanded,formula:p.formula};
     diagnosis='operator';reason=logic.reason;
     next='Keep the selected table fixed. Predict a fresh panel and its replication before authorising the abbreviation.'
   }else if(feature.status==='adequate'){
     choice={kind:'retain',fields:meta.fields,body:base.body,formula:base.formula};
     diagnosis='retain'
   }else if(!feature.conflicts.length&&logic.status==='unsupported'){
     diagnosis='unsupported';reason=logic.reason;
     next='Preserve the failed search. A longer rule or another class of operations would need a separate experiment.'
   }else if(!feature.conflicts.length&&logic.missing.length){
     diagnosis='incomplete';reason=logic.reason
   }
   let previous=null;
   if(c&&rows.length>1){
     const before=F.learn(meta,rows.slice(0,-1)),last=rows.at(-1),z=before.separate;
     if(z)previous={id:last.id,before:before.status,proposed:z,matched:eq(z.v,last.v)&&eq(z.extra,last.extra)&&eq(z.raw,last.raw),observed:last.y}
   }
   const proposal=choice?{...choice,ids:rows.map(r=>r.id),proof:forms(choice)}:null;
   return {diagnosis,reason,next,feature,logic,proposal,previous}
 }
 function test(d,rows,policy){
   const p=d.proposal;
   if(!p)return {state:'withheld',explanation:d.next,certified:false,readings:[],report:null,missing:[],boundary:[],redundant:[]};
   const measured=p.kind==='extra'||p.kind==='threshold';
   const readings=rows.map(r=>{
     const v=measured?F.vector(p,r):r.v;
     const key=T.word(p.fields,v),predicted=I.predict(p.body,v);
     if(p.op)need(L.predict(p.op.body,p.op.table,v)===predicted,'The learned operator failed its expansion check.');
     return {id:r.id,source:r.source,phase:r.phase,v,key,predicted,y:r.y}
   });
   const space=T.all(p.fields),report=P.apply(policy,space.length,readings),missing=[],boundary=[];
   for(const phase of phases){
     const panel=readings.filter(t=>t.phase===phase);
     const seen=new Set(panel.map(t=>t.key));
     for(const v of space)if(!seen.has(T.word(p.fields,v)))missing.push({phase,v});
     if(phase!=='study'&&p.kind==='threshold'){
       const other=p.fields.filter(k=>k!==p.field);
       for(const v of T.all(other))for(const level of [p.cut-1,p.cut]){
         if(!rows.some(r=>r.phase===phase&&r.raw[p.field]===level&&other.every(k=>v[k]===r.v[k])))boundary.push({phase,field:p.field,level,v})
       }
     }
   }
   const redundant=[];
   for(const field of p.fields){
     const pairs=space.filter(v=>!v[field]).map(v=>{
       const high={...v,[field]:1},a=I.predict(p.body,v),b=I.predict(p.body,high);
       return {zero:T.word(p.fields,v),one:T.word(p.fields,high),a,b}
     });
     if(pairs.every(t=>t.a===t.b))redundant.push({field,pairs})
   }
   const certified=report.pass&&!boundary.length&&!missing.length;
   let state=certified?(p.kind==='retain'?'retain':'adopt'):'provisional';
   let explanation=certified?'All three panels cover every setting, the later sources are separate and the predictions agree. The decision is local to this evidence.':
    'Collect the missing settings in separate panels before accepting this proposal.';
   if(report.misses.length){
     state='quarantine';const z=report.misses[0];
     explanation='At '+z.id+' the frozen rule predicted '+z.predicted+' and the record gives '+z.y+'. Preserve this failure. No alternative is fitted to the later panels.'
   }else if(report.shared.length){
     state='withheld';explanation='Source '+report.shared[0]+' was reused across phases. Obtain separately recorded evidence.'
   }else if(missing.some(m=>m.phase==='study')){
     explanation='The development data omit a setting. Begin a new review with a complete study and collect fresh checks. Later observations cannot fill a gap in a frozen study.'
   }else if(boundary.length){
     explanation='The two neighbouring integer levels must be tested in every context on each later panel.'
   }
   return {state,certified,explanation,readings,report,missing,boundary,redundant}
 }
 function run(csv,origin=null){
   const a=E.parse(csv);
   let prior=null;
   if(origin){
     const old=E.fromGround(origin.snapshot,origin.batch);
     need(eq(origin,old.origin)&&old.csv===E.write(a.meta,a.rows.filter(t=>t.phase==='study')),'The historical observations no longer agree with their grounding audit.');
     prior=old.prior
   }
   const discovery=study(a.meta,a.study);
   const policy=P.develop();need(policy.qualified,'No guard passed the policy challenge.');
   const verdict=test(discovery,a.rows,policy);
   const log=[
     {step:'record',ids:a.study.map(t=>t.id),prior:prior?.action??null},
     {step:'diagnose',status:discovery.diagnosis,reason:discovery.reason},
     {step:'freeze',rule:discovery.proposal?.formula??null},
     {step:'review safeguards',rule:policy.rule,failures:policy.refined.missed},
     ...phases.slice(1).map(phase=>({step:phase,ids:a.rows.filter(t=>t.phase===phase).map(t=>t.id),errors:verdict.report?.misses.filter(t=>t.phase===phase).map(t=>t.id)??null})),
     {step:'decide',status:verdict.state,reason:verdict.explanation}
   ];
   const snapshot={format:'Pari 0.14 review',csv:a.csv,origin,prior,discovery,policy,verdict,log};
   return {...a,origin,prior,discovery,policy,verdict,log,snapshot}
 }
 function replay(raw){
   const s=typeof raw==='string'?JSON.parse(raw):raw;
   need(s?.format==='Pari 0.14 review','Choose a language review audit.');
   const x=run(s.csv,s.origin);need(eq(x.snapshot,s),'Recomputed evidence, proposal, guard or verdict differs from the saved record.');return x
 }
 function verify(d){const x=replay(d.snapshot);need(eq(x,d),'The active review no longer matches its replay.');return true}
 function append(d,text){
   verify(d);
   const x=run(d.csv+'\n'+text.trim(),d.origin);
   need(eq(x.study,d.study)&&eq(x.discovery,d.discovery)&&eq(x.policy,d.policy),'Append only later observations. The frozen proposal and policy must be unchanged.');
   return x
 }
 function fromGround(record,batch){
   const old=E.fromGround(typeof record==='string'?JSON.parse(record):record,batch);
   return run(old.csv,old.origin)
 }
 function compare(d,raw){
   const p=d.discovery.proposal;
   need(p,'No frozen candidate to compare.');
   const t=raw.trim(),svg=t.startsWith('<');
   if(p.kind==='operator'){
     const x=svg?S.readSVG(t):S.readText(t);
     const ref=S.readText(p.proof.sign.text);
     need(eq(x.fields,ref.fields),'The input lists differ.');
     const misses=[];
     function calculate(body,v){
       if(typeof body==='string')return v[body];
       const a=calculate(body[1],v);if(body[0]==='not')return 1-a;
       const b=calculate(body[2],v);return body[0]==='and'?a&b:body[0]==='or'?a|b:Number(x.table[2*a+b])
     }
     for(const v of T.all(p.fields))if(calculate(x.body,v)!==I.predict(p.body,v))misses.push(v);
     return {same:eq(ref,x),equivalent:!misses.length,operation:x.table===ref.table,misses,forms:S.write(x.fields,x)}
   }
   if(p.kind==='threshold'){
     const x=svg?Bound14.readSVG(t):Bound14.readText(t);
     need(x.field===p.field,'The threshold fields differ.');
     const same=x.cut===p.cut;
     return {same,equivalent:same,operation:same,misses:same?[]:[{field:p.field,level:Math.min(p.cut,x.cut)}],forms:Bound14.write(x.field,x.cut)}
   }
   throw Error('Choose an operator or boundary proposal for the two-form comparison.')
 }
 function publish(d){
   verify(d);need(d.verdict.certified,'Only an accepted proposal may be installed.');
   const p=d.discovery.proposal;
   return {kind:p.kind,fields:p.fields,rule:p.body,proof:p.proof,audit:d.snapshot}
 }
 return Object.freeze({run,append,replay,verify,fromGround,compare,publish})
})();

// Separate local apparatus for exercising a frozen review. Imported CSV is
// never evaluated with these response functions.
const Cases14=(()=>{
 'use strict';
 const E=Evidence14,T=Stream13,R=Review14;
 const history="batch,kind,control.Pump,control.Heat,control.Drain,control.Vent,left.L1,left.L2,left.L3,left.L4,right.R1,right.R2,right.R3,right.R4,outcome\n1,see,0,0,0,0,0,0,0,0,1,0,0,0,0\n1,see,1,1,1,1,1,1,1,1,0,1,1,1,1\n1,probe,0,0,0,1,0,1,0,0,1,0,1,0,0\n1,probe,0,0,1,0,0,0,1,0,1,1,0,0,1\n1,probe,0,1,0,0,0,0,0,1,0,0,0,0,1\n1,probe,0,1,1,1,0,1,1,1,0,1,1,0,0\n1,probe,1,0,0,0,1,0,0,0,1,0,0,1,1\n1,test,1,1,0,0,1,0,0,1,0,0,0,1,0\n1,test,1,0,1,0,1,0,1,0,1,1,0,1,0\n1,test,0,1,1,0,0,0,1,1,0,1,0,0,0\n1,test,1,1,1,0,1,0,1,1,0,1,0,1,1\n1,test,1,0,0,1,1,1,0,0,1,0,1,1,1\n1,test,0,1,0,1,0,1,0,1,0,0,1,0,1\n1,test,1,1,0,1,1,1,0,1,0,0,1,1,0\n1,test,0,0,1,1,0,1,1,0,1,1,1,0,1\n1,test,1,0,1,1,1,1,1,0,1,1,1,1,0";
 const labels=[
   ['odd','The earlier failed rule'],['hidden','Unmeasured distinction'],['wind','Measure a new input'],
   ['twins','Two indistinguishable sensors'],['split','Separate the two sensors'],['cut','A misplaced boundary'],
   ['move','A threshold that fails later'],['copy','Reused evidence'],['late','A change on repetition'],
   ['plain','An adequate language'],['beyond','Beyond four occurrences']
 ];
 const choices=()=>labels.map(([id,name])=>({id,name}));
 function make(id,stage=2){
   if(!labels.some(z=>z[0]===id)||!Number.isInteger(stage)||stage<0||stage>2)throw Error('Choose a named task and stage 0, 1 or 2.');
   const names=['study','check','repeat'],sources=['Earlier','Second','Third'];
   const meta={fields:['Heat','Dry'],categories:[],probes:[]};
   const rows=[];let origin=null;
   function add(j,v,y,extra={},raw={}){
     const phase=names[j],source=id==='copy'&&j===1?sources[0]:sources[j];
     rows.push({id:'E'+(rows.length+1),phase,source,v,raw,extra,y})
   }
   if(['odd','copy','late'].includes(id)){
     const old=Ground13.run(history),ref=E.fromGround(old.snapshot);
     meta.fields=old.meta.controls;origin=ref.origin;
     rows.push(...E.parse(ref.csv).rows);
     for(let j=1;j<=stage;j++){
       const inputs=T.all(meta.fields);if(j===1)inputs.reverse();
       for(const v of inputs){
         const sum=v.Pump+v.Heat+v.Drain;
         add(j,v,(sum%2)^Number(id==='late'&&j===2&&sum===3&&v.Vent===0))
       }
     }
   }else if(id==='cut'||id==='move'){
     meta.categories=['Heat'];
     for(let j=0;j<=stage;j++)for(const Heat of [[10,20,30,40],[29,30,10,40],[40,10,30,29]][j])for(const Dry of [0,1]){
       const limit=id==='move'&&j===2?29:30;
       add(j,{Heat:+(Heat>=20),Dry},+(Heat>=limit&&Dry===1),{},{Heat})
     }
   }else if(['wind','twins','split','hidden'].includes(id)){
     const paired=id==='twins'||id==='split';
     meta.probes=paired?['Wind','Load']:id==='wind'?['Wind']:[];
     const response=(v,x)=>+(x.Wind||v.Heat&&v.Dry);
     for(let j=0;j<=stage;j++){
       if(j&&['hidden','twins'].includes(id))break;
       for(const v of T.all(meta.fields))for(const Wind of [0,1]){
         const x=paired?{Wind,Load:j?1-Wind:Wind}:id==='wind'?{Wind}:{};
         add(j,v,response(v,{Wind}),x)
       }
       if(id==='split'&&!j){
         const prefix=E.parse(E.write(meta,rows));
         const z=Features14.learn(meta,prefix.study).separate;
         if(!z)throw Error('No separating intervention was proposed.');
         add(0,z.v,response(z.v,z.extra),z.extra)
       }
     }
   }else{
     if(id==='beyond')meta.fields=['A','B','C','D','E'];
     for(let j=0;j<=stage;j++)for(const v of T.all(meta.fields))add(j,v,id==='plain'?v.Heat:Object.values(v).reduce((a,b)=>a^b))
   }
   return {csv:E.write(meta,rows),origin}
 }
 function run(id,stage=2){
   const {csv,origin}=make(id,stage);return R.run(csv,origin)
 }
 return Object.freeze({choices,make,run})
})();

// Discovery sees only ordered pairs and existing bits. The outcome is not
// read, even to break ties. Proposals keep their executable measurement rule.
const Axes15=(()=>{
 'use strict';
 const limits=Object.freeze({rows:512,fields:5,channels:3,perNumeric:5,max:99999});
 const need=(ok,msg)=>{if(!ok)throw Error(msg)};
 const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 const identifier=t=>typeof t==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,19}$/.test(t);
 const range=t=>Number.isInteger(t)&&Math.abs(t)<=limits.max;
 const numeric=['lt','eq','gt','near'],roles=['space','time','context'];
 function valid(d){
   need(obj(d)&&identifier(d.name)&&identifier(d.channel)&&roles.includes(d.role),'Name the axis and its source channel.');
   need(d.role==='context'?d.op==='same':numeric.includes(d.op),'Use a predicate allowed by the channel type.');
   need(d.op==='near'?Number.isInteger(d.cut)&&d.cut>0&&d.cut<2*limits.max:d.cut===null,
     'Only near uses a cut. Use a positive integer below the largest possible gap.');
 }
 function write(d){
   valid(d);
   return ['axis',d.name,d.role,d.channel,d.op,...(d.op==='near'?[d.cut]:[])].join(' ')
 }
 function read(text){
   need(typeof text==='string'&&text.length<=120,'Supply one axis declaration.');
   const words=text.split(' '),[,name,role,channel,op,number]=words;
   const d={name,role,channel,op,cut:number===undefined?null:Number(number)};
   need(write(d)===text,'Use the canonical axis declaration with one space between fields.');
   return d
 }
 function describe(d){
   valid(d);
   const c=d.channel;
   if(d.op==='same')return 'Both '+c+' labels match';
   const unit=d.role==='time'?'time':'coordinate';
   if(d.op==='near')return c+' absolute '+unit+' gap ≤ '+d.cut;
   const word=d.role==='time'?['earlier than','the same as','later than']:['less than','equal to','greater than'];
   return 'First '+c+' '+unit+' is '+word[numeric.indexOf(d.op)]+' the second'
 }
 function checkedPair(row,d){
   const k=d.channel;
   need(obj(row)&&obj(row.pairs)&&Object.hasOwn(row.pairs,k),'Missing paired readings for '+k+'.');
   const p=row.pairs[k],check=d.role==='context'?identifier:range;
   need(Array.isArray(p)&&p.length===2&&check(p[0])&&check(p[1]),
     'Use a pair of '+(d.role==='context'?'simple label names':'integer readings from -99999 through 99999')+' for '+k+'.');
   return p
 }
 function value(d,[a,b]){
   if(d.op==='near')return +(Math.abs(a-b)<=d.cut);
   if(d.op==='lt')return +(a<b);
   if(d.op==='gt')return +(a>b);
   return +(a===b)
 }
 function apply(d,row){
   valid(d);return value(d,checkedPair(row,d))
 }
 function validate(meta,rows){
   need(obj(meta)&&Array.isArray(meta.base)&&Array.isArray(meta.channels),'Declare the base bits and paired channels.');
   const {base,channels}=meta;
   need(base.length>0&&channels.length<=limits.channels&&base.length+channels.length<=limits.fields,'Use one to five base bits and up to three paired channels, with at most five inputs in total.');
   need(Array.from(channels).every(c=>obj(c)&&roles.includes(c.role)),'Use space, time or context for each paired channel.');
   const all=[...base,...channels.map(c=>c.name)];
   need(all.every(identifier)&&new Set(all).size===all.length,'Use distinct names of at most twenty letters, digits or underscores beginning with a letter.');
   need(Array.isArray(rows)&&rows.length>0&&rows.length<=limits.rows,'Use one to 512 study records.');
   const ids=new Set();
   for(const row of rows){
     need(obj(row)&&['kind','phase','stage','split'].every(k=>!Object.hasOwn(row,k)||row[k]==='study'),'Use study rows only when constructing axes.');
     need(typeof row.id==='string'&&row.id.length<=120&&row.id.trim()&&!/[\x00-\x1f\x7f]/.test(row.id)&&!ids.has(row.id),'Each study record needs a distinct identifier.');
     ids.add(row.id);
     need(obj(row.v)&&Object.keys(row.v).length===base.length&&base.every(k=>Object.hasOwn(row.v,k)&&(row.v[k]===0||row.v[k]===1)),'Supply every base bit as 0 or 1.');
     need((channels.length===0&&row.pairs===undefined)||(obj(row.pairs)&&Object.keys(row.pairs).length===channels.length),'Supply exactly the declared paired readings.');
     for(const {name,role} of channels)checkedPair(row,{channel:name,role})
   }
   return new Set(all)
 }
 // Keep a dimension name within the same grammar as the original field
 // names. Truncate only the channel prefix, preserving the cut and a tie ID.
 function reserve(used,channel,op,cut){
   const tail=op.charAt(0).toUpperCase()+op.slice(1)+(cut??'');
   for(let i=0;;i++){
     const suffix=tail+(i?'_'+i:'');
     const name=channel.slice(0,20-suffix.length)+suffix;
     if(!used.has(name)){used.add(name);return name}
   }
 }
 // Enumerate the distinct gap splits. Exclude the constant upper cut and
 // zero (already tested as equality). Use all remaining cuts if there are
 // at most two. Otherwise choose the gaps just below the two tertiles.
 function choose(levels){
   const positive=levels.filter(x=>x>0),n=positive.length;
   if(n<=3)return positive.slice(0,-1);
   return [positive[Math.ceil(n/3)-1],positive[Math.ceil(2*n/3)-1]]
 }
 // A direct or inverted alias on the study can hide a different predicate.
 // Construct a legal pair assignment that breaks that particular relation.
 function distinguish(a,b,inverted,rows){
   const u=a.def,w=b.def,k=u.channel,l=w.channel;
   const pairs=Object.fromEntries(Object.entries(rows[0].pairs).map(([n,p])=>[n,p.slice()]));
   if(k!==l){
     const zero=rows[a.column.indexOf('0')],target=rows[b.column.indexOf(inverted?'0':'1')];
     pairs[k]=zero.pairs[k].slice();pairs[l]=target.pairs[l].slice()
   }else{
     need(u.role!=='context','Repeated context comparison.');
     // Within a fixed ordering the Boolean values change only at zero
     // and at the first integer above each inclusive gap threshold.
     const gaps=[...new Set([0,1,...[u,w].filter(d=>d.op==='near').map(d=>d.cut+1)])].sort((a,b)=>a-b);
     search:for(const g of gaps)for(const s of [1,-1]){
       const lo=-Math.floor(g/2)||0,hi=lo+g,p=s===1?[lo,hi]:[hi,lo];
       if((value(u,p)^value(w,p))!==+inverted){pairs[k]=p;break search}
     }
   }
   const answer={pairs,a:apply(u,{pairs}),b:apply(w,{pairs})};
   need((answer.a^answer.b)!==+inverted,'The candidate pair failed to separate the observed aliases.');
   return answer
 }
 function discover(meta,rows){
   const used=validate(meta,rows);
   const trials=[],axes=[],cuts=[],aliases=[],separations=[],againstBase=[];
   function record(c,op,cut=null){
     const channel=c.name,name=reserve(used,channel,op,cut);
     const def={name,role:c.role,channel,op,cut};
     const restored=read(write(def));
     const column=rows.map(r=>value(restored,r.pairs[channel])).join('');
     const zero=column.indexOf('0'),one=column.indexOf('1');
     const constant=zero<0?1:one<0?0:null;
     const test={def,constant,firstZero:rows[zero]?.id??null,firstOne:rows[one]?.id??null,column};
     trials.push(test);
     if(constant===null)axes.push(test)
   }
   for(const c of meta.channels){
     if(c.role==='context'){record(c,'same');continue}
     for(const op of ['lt','eq','gt'])record(c,op);
     const gaps=rows.map(r=>Math.abs(r.pairs[c.name][0]-r.pairs[c.name][1]));
     const levels=[...new Set(gaps)].sort((a,b)=>a-b),selected=choose(levels);
     cuts.push({channel:c.name,levels,selected,skipped:levels.slice(0,-1).filter(x=>x>0&&!selected.includes(x)),
       bounds:selected.map(x=>{
         const next=levels[levels.indexOf(x)+1];
         return {cut:x,next,at:rows[gaps.indexOf(x)].id,above:rows[gaps.indexOf(next)].id}
       })});
     for(const gap of selected)record(c,'near',gap)
   }
   for(let i=0;i<axes.length;i++){
     const first=axes[i],a=first.def.name;
     for(const k of meta.base){
       const inv=Number(first.column[0])^rows[0].v[k];
       if(rows.every((r,j)=>(Number(first.column[j])^r.v[k])===inv))againstBase.push({a,b:k,inverted:!!inv})
     }
     for(const second of axes.slice(i+1)){
       const b=second.def.name;
       const same=rows.findIndex((r,j)=>first.column[j]===second.column[j]);
       const diff=rows.findIndex((r,j)=>first.column[j]!==second.column[j]);
       if(same===-1||diff===-1){
         const inverted=same===-1;
         aliases.push({a,b,inverted,witness:distinguish(first,second,inverted,rows)})
       }else separations.push({a,b,different:rows[diff].id,matching:rows[same].id})
     }
   }
   return {defs:axes.map(t=>t.def),trials,aliases,separations,againstBase,cuts,limits}
 }
 return Object.freeze({discover,write,read,describe,apply,limits})
})();

// Translate and compare small finite frameworks. An axis means the same
// named binary question in the same role. All averages use equal cell mass.
// Frequencies of observations play no part in a translation certificate.
const Bridge15=(()=>{
 'use strict';
 const need=(ok,msg)=>{if(!ok)throw Error(msg)};
 const roles=['base','space','time','context'];
 function gcd(a,b){while(b){const r=a%b;a=b;b=r}return a}
 function fraction(a,b){
   const g=gcd(a,b);return [a/g,b/g]
 }
 const show=([a,b])=>b===1n?String(a):a+'/'+b;
 const add=([a,b],[c,d])=>fraction(a*d+b*c,b*d);
 const distance=([a,b],[c,d])=>a*d>b*c?fraction(a*d-b*c,b*d):fraction(b*c-a*d,b*d);
 const square=([a,b])=>[a*a,b*b];
 const more=([a,b],[c,d])=>a*d>b*c;
 const decision=([a,b])=>Number(2n*a>=b);
 const mean=xs=>{
   const [a,b]=xs.reduce(add,[0n,1n]);
   return fraction(a,b*BigInt(xs.length))
 };
 // A projected mean can have a larger denominator than its source cells.
 function parse(x){
   need(typeof x==='string'&&/^(?:0|1|[1-9][0-9]{0,219}\/[1-9][0-9]{0,219})$/.test(x),'Use exact fractions or endpoints 0 and 1.');
   if(x==='1'||x==='0')return [BigInt(x),1n];
   const [a,b]=x.split('/').map(BigInt);
   need(a<b&&gcd(a,b)===1n,'Fractions must be reduced and strictly between 0 and 1.');
   return [a,b]
 }
 function axesOf(xs){
   need(Array.isArray(xs)&&xs.length>=1&&xs.length<=5,'Use one to five binary axes.');
   const used=new Set();
   return Array.from(xs,x=>{
     need(x&&typeof x.name==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,19}$/.test(x.name)&&roles.includes(x.role)&&!used.has(x.name),'Use distinct named axes with a declared role.');
     used.add(x.name);return {name:x.name,role:x.role}
   })
 }
 function type(task,kind){
   need((task==='event'||task==='degree')&&(kind==='binary'||kind===(task==='event'?'chance':'grade')),'Use probability for an event and grade for a measured degree.')
 }
 function read(m){
   need(m&&typeof m==='object','Supply a framework.');type(m.task,m.kind);
   const axes=axesOf(m.axes);
   need(Array.isArray(m.values)&&m.values.length===2**axes.length,'Supply exactly one value per setting.');
   const values=Array.from(m.values,s=>{
     const q=parse(s);need(m.kind!=='binary'||q[1]===1n,'A binary framework uses only endpoints.');return q
   });
   return {task:m.task,kind:m.kind,axes,values}
 }
 function combine(a,b){
   const out=a.map(x=>({...x}));
   for(const axis of b){
     const earlier=out.find(x=>x.name===axis.name);
     if(earlier)need(earlier.role===axis.role,'The shared axis '+axis.name+' has different roles.');
     else out.push({...axis})
   }
   need(out.length<=5,'The joint comparison can contain at most five axes.');return out
 }
 const key=(axes,i)=>i.toString(2).padStart(axes.length,'0');
 const space=axes=>Array.from({length:2**axes.length},(_,i)=>{
   const word=key(axes,i);
   return {key:word,v:Object.fromEntries(axes.map(({name},j)=>[name,Number(word[j])]))}
 });
 function lookup(m,v){
   let i=0;
   for(const {name} of m.axes){
     need(v&&Object.hasOwn(v,name)&&(v[name]===0||v[name]===1),'Supply a binary value for '+name+'.');
     i=2*i+v[name]
   }
   return m.values[i]
 }
 const predict=(m,v)=>show(lookup(read(m),v));
 // Split partial assignments on any remaining axis. Each branch is
 // exhaustive and disjoint. Keep a tree with the fewest positive leaves,
 // breaking ties by number of literals and then by axis order.
 function region(axes,mask){
   const memo=new Map(),n=axes.length;
   function split(pattern,indices){
     if(memo.has(pattern))return memo.get(pattern);
     const hits=indices.reduce((a,i)=>a+Number(mask[i]),0);
     let best=null;
     if(!hits)best={parts:[],literals:0};
     else if(hits===indices.length)best={parts:[pattern],literals:pattern.replace(/[*]/g,'').length};
     else for(let j=0;j<n;j++)if(pattern[j]==='*'){
       const q=[[],[]];
       for(const i of indices)q[(i>>(n-1-j))&1].push(i);
       const branch=b=>split(pattern.slice(0,j)+b+pattern.slice(j+1),q[b]);
       const left=branch(0),right=branch(1),count=left.parts.length+right.parts.length,literals=left.literals+right.literals;
       if(!best||count<best.parts.length||count===best.parts.length&&literals<best.literals)
         best={parts:left.parts.concat(right.parts),literals}
     }
     memo.set(pattern,best);return best
   }
   const constant=b=>{
     const label=b?'always':'never';
     return axes.some(a=>a.name===label)?axes[0].name+(b?' | !':' & !')+axes[0].name:label
   };
   const cubes=split('*'.repeat(n),mask.map((_,i)=>i)).parts.map(pattern=>{
     const terms=axes.flatMap(({name},i)=>pattern[i]==='*'?[]:[(pattern[i]==='0'?'!':'')+name]);
     return {pattern,formula:terms.join(' & ')||constant(true),count:2**(n-terms.length)}
   });
   const count=cubes.reduce((s,q)=>s+q.count,0);
   // Read the cover in the other direction before reporting it.
   mask.forEach((hit,i)=>{
     const word=key(axes,i);
     const covers=cubes.filter(c=>[...c.pattern].every((x,j)=>x==='*'||x===word[j])).length;
     need(covers===+hit,'The reconstructed region does not partition the agreed settings.')
   });
   return {count,formula:cubes.map(c=>c.formula).join(' | ')||constant(false),cubes}
 }
 function compare(from,to){
   const a=read(from),b=read(to);
   need(a.task===b.task,'An event probability and a measured degree have different interpretations.');
   const axes=combine(a.axes,b.axes),distances=[];
   const rows=space(axes).map(({key,v})=>{
     const x=lookup(a,v),y=lookup(b,v),err=distance(x,y),u=decision(x),w=decision(y);
     distances.push(err);
     return {key,v,from:show(x),to:show(y),same:err[0]===0n,fromDecision:u,toDecision:w,decisionSame:u===w,error:show(err)}
   });
   const exactMask=rows.map(r=>r.same),actionMask=rows.map(r=>r.decisionSame);
   const valid=region(axes,exactMask),lost=region(axes,exactMask.map(x=>!x));
   const decisionValid=region(axes,actionMask),decisionLost=region(axes,actionMask.map(x=>!x));
   const total=rows.length,same=valid.count,changed=lost.count,decisionSame=decisionValid.count,decisionChanged=decisionLost.count;
   need(same+changed===total&&decisionSame+decisionChanged===total&&same<=decisionSame,'Comparison counts do not reconcile.');
   return {axes,rows,total,same,changed,decisionSame,decisionChanged,exact:!changed,decisionExact:!decisionChanged,
     valid,decisionValid,lost,decisionLost,first:rows.find(r=>!r.same)||null,firstDecision:rows.find(r=>!r.decisionSame)||null,
     mae:show(mean(distances)),mse:show(mean(distances.map(square))),maxError:show(distances.reduce((x,y)=>more(x,y)?x:y))}
 }
 function project(model,axes,kind=model?.kind){
   const a=read(model),b=axesOf(axes);
   type(a.task,kind);combine(a.axes,b);
   const names=xs=>xs.map(x=>x.name),left=names(a.axes),right=names(b),retained=left.filter(x=>right.includes(x));
   const added=right.filter(x=>!left.includes(x)),removed=left.filter(x=>!right.includes(x));
   const source=space(a.axes),means=[],rounding=[],pooling=[];
   const cells=space(b).map(({key,v})=>{
     const group=source.filter(r=>retained.every(k=>r.v[k]===v[k]));
     need(group.length===2**removed.length,'A translation group is missing source settings.');
     const points=group.map(r=>lookup(a,r.v)),m=mean(points);
     const y=kind==='binary'?[BigInt(decision(m)),1n]:m;
     means.push(m);pooling.push(mean(points.map(x=>square(distance(x,m)))));rounding.push(square(distance(m,y)));
     const values=points.map(show);
     return {key,source:group.map(r=>r.key),mean:show(m),value:show(y),mixed:new Set(values).size>1,rounded:show(y)!==show(m)}
   });
   const out={task:a.task,kind,axes:b,values:cells.map(r=>r.value)},report=compare(model,out);
   const groupLoss=mean(pooling),thresholdLoss=mean(rounding);
   need(show(mean(means))===show(mean(a.values)),'Uniform projection changed the overall mean.');
   need(show(add(groupLoss,thresholdLoss))===report.mse,'Projection losses do not sum to total squared error.');
   return {model:out,report,cells,removed,added,mixed:cells.filter(c=>c.mixed).length,rounded:cells.filter(c=>c.rounded).length,
     lossless:report.exact,decisionLossless:report.decisionExact,averagingMse:show(groupLoss),roundingMse:show(thresholdLoss)}
 }
 return Object.freeze({compare,project,predict})
})();

// Compare the two measurement procedures, not just the names of their bits.
// Equalities and order are constant on each side of zero. For a fixed sign,
// near predicates can change only at the first integer beyond a cut.
const Contrast15=(()=>{
 'use strict';
 const A=Axes15,B=Bridge15;
 const need=(ok,message)=>{if(!ok)throw Error(message)};
 const decide=x=>{const [p,q='1']=x.split('/');return +(BigInt(p)*2n>=BigInt(q))};
 function frame(f){
   const m=f?.model;
   need(m&&Array.isArray(m.axes)&&m.axes.length>=1&&m.axes.length<=5&&Array.isArray(f.defs)&&f.defs.length<m.axes.length,'Supply a framework with declared measurements and at least one base field.');
   // Validate the complete table, including cells that may be unreachable.
   B.predict(m,Object.fromEntries(Array.from(m.axes,a=>[a?.name,0])));
   const base=m.axes.filter(a=>a.role==='base').map(a=>a.name);
   const declared=Array.from(f.defs,d=>A.read(A.write(d)));
   need(base.length+declared.length===m.axes.length&&new Set(declared.map(d=>d.name)).size===declared.length,
     'Each derived axis must have exactly one definition.');
   const defs=m.axes.filter(a=>a.role!=='base').map(a=>{
     const d=declared.find(z=>z.name===a.name);
     need(d&&a.role===d.role,'The measurements do not match the recorded axes.');
     need(!m.axes.some(a=>a.name===d.channel),'A raw channel needs a distinct name.');
     return d
   });
   return {base,defs,m}
 }
 function channel(name,role,a,b){
   const from=a.filter(d=>d.channel===name),to=b.filter(d=>d.channel===name);
   const all=from.concat(to);
   need(all.every(d=>d.role===role),'The shared channel '+name+' has inconsistent roles.');
   const candidates=[];
   if(role==='context')candidates.push(['Red','Red'],['Red','Blue']);
   else{
     const starts=new Set([0,1,...all.filter(d=>d.op==='near').map(d=>d.cut+1)]);
     for(const gap of Array.from(starts).sort((x,y)=>x-y)){
       const lo=-Math.floor(gap/2)||0,hi=lo+gap;
       candidates.push([lo,hi]);
       if(gap)candidates.push([hi,lo])
     }
   }
   const seen=new Set(),patterns=[];
   for(const pair of candidates){
     const r={pairs:{[name]:pair}};
     const word=ds=>ds.map(d=>A.apply(d,r)).join('');
     const x=word(from),y=word(to),id=x+':'+y;
     if(seen.has(id))continue;
     seen.add(id);patterns.push({from:x,to:y,pair})
   }
   return {name,role,from:from.map(d=>d.name),to:to.map(d=>d.name),patterns}
 }
 function evaluate(f,v,pairs){
   const values=new Map(Object.entries(v));
   for(const d of f.defs)values.set(d.name,A.apply(d,{pairs}));
   const key=f.m.axes.map(a=>values.get(a.name)).join('');
   need(key.length===f.m.axes.length,'An axis has no measured value.');
   const value=f.m.values[parseInt(key,2)];
   return {key,value,decision:decide(value)}
 }
 function compare(from,to){
   const a=frame(from),b=frame(to),base=a.base;
   need(a.m.task===b.m.task,'An event and a degree require separate target interpretations.');
   need(base.length===b.base.length&&base.every(x=>b.base.includes(x)),'The two frameworks need the same base fields.');
   const names=new Map(a.defs.concat(b.defs).map(d=>[d.channel,d.role]));
   need(names.size+base.length<=5,'Use at most five independent base fields and raw channels combined.');
   const channels=Array.from(names,([k,role])=>channel(k,role,a.defs,b.defs));
   const rows=[],seen=new Set();
   function visit(v,j,pairs){
     if(j<channels.length){
       const c=channels[j];
       for(const p of c.patterns)visit(v,j+1,{...pairs,[c.name]:p.pair.slice()});
       return
     }
     const x=evaluate(a,v,pairs),y=evaluate(b,v,pairs),key=x.key+':'+y.key;
     need(!seen.has(key),'A feasible combination was counted twice.');seen.add(key);
     rows.push({v:{...v},pairs,fromKey:x.key,toKey:y.key,from:x.value,to:y.value,
       same:x.value===y.value,fromDecision:x.decision,toDecision:y.decision,decisionSame:x.decision===y.decision})
   }
   for(let i=0;i<2**base.length;i++){
     const word=i.toString(2).padStart(base.length,'0');
     visit(Object.fromEntries(base.map((k,j)=>[k,Number(word[j])])),0,{})
   }
   const total=rows.length,same=rows.filter(t=>t.same).length,decisionSame=rows.filter(t=>t.decisionSame).length;
   need(total===channels.reduce((n,c)=>n*c.patterns.length,2**base.length),'A feasible combination was omitted.');
   return {base,channels,total,same,changed:total-same,decisionSame,decisionChanged:total-decisionSame,
     exact:same===total,decisionExact:decisionSame===total,first:rows.find(t=>!t.same)||null,
     firstDecision:rows.find(t=>!t.decisionSame)||null,rows}
 }
 return Object.freeze({compare})
})();

// Two reversible grammars for the same finite model. Ordered input bits
// select a row and column in one, and a path of forks in the other.
// The decoders use visible geometry and exact labels. No embedded source.
const Glyph15=(()=>{
 'use strict';
 const need=(ok,msg)=>{if(!ok)throw Error(msg)};
 const malformed='Choose an unmodified Pari framework matrix or tree.';
 const record=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
 const styles=['matrix','tree'],roles=['base','space','time','context'];
 const headings={'event/binary':'Binary event','degree/binary':'Binary degree','event/chance':'Event probability','degree/grade':'Measured degree'};
 const gcd=(a,b)=>{while(b){const r=a%b;a=b;b=r}return a};
 function validate(model,style){
   need(styles.includes(style),'Select matrix or tree.');
   need(record(model,['task','kind','axes','values']),'Supply task, kind, axes and values.');
   const {task,kind,axes,values}=model;
   need(['event','degree'].includes(task)&&['binary','grade','chance'].includes(kind)&&headings[task+'/'+kind],'Use binary for either task, chance for an event, or grade for a degree.');
   need(Array.isArray(axes)&&axes.length>=1&&axes.length<=5,'Declare one to five input axes.');
   const seen=new Set();
   for(const axis of axes){
     need(record(axis,['name','role'])&&typeof axis.name==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,19}$/.test(axis.name)&&!seen.has(axis.name)&&roles.includes(axis.role),
       'Use distinct names of up to 20 characters and a valid role per axis.');
     seen.add(axis.name)
   }
   need(Array.isArray(values)&&values.length===(1<<axes.length),'Give one output per complete bit setting.');
   for(const s of values){
     if(s==='0'||s==='1')continue;
     need(kind!=='binary'&&typeof s==='string'&&/^[1-9][0-9]{0,5}\/[1-9][0-9]{0,6}$/.test(s),'Write 0, 1 or an exact proper fraction.');
     const [a,b]=s.split('/').map(Number);
     need(a<b&&b<=1000000&&gcd(a,b)===1,'Use a reduced proper fraction with denominator at most 1,000,000.')
   }
 }
 const ink='#113e36',green='#006751',mint='#bceacb',pale='#e7f2e9',paper='#fbfaf5',grey='#4a685e',stroke='#bdcec4',teal='#026b73',rust='#a04218';
 const sans='DejaVu Sans, sans-serif',fixed='DejaVu Sans Mono, monospace';
 const text=(x,y,s,size=16,c=ink,anchor='middle',font=sans,weight='normal',spacing=0)=>'<text x="'+x+'" y="'+y+'" font-family="'+font+'" font-size="'+size+'" font-weight="'+weight+'" text-anchor="'+anchor+'" fill="'+c+'" letter-spacing="'+spacing+'">'+s+'</text>';
 const mono=(x,y,s,size=17,c=ink,anchor='middle')=>text(x,y,s,size,c,anchor,fixed,'bold');
 const cap=(x,y,s,c=green,anchor='start',size=12)=>text(x,y,s,size,c,anchor,sans,'bold',1.35);
 const rect=(x,y,w,h,c,r=0,line='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" stroke="'+line+'" fill="'+c+'"/>';
 const disk=(x,y,r,c,line='none',w=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+line+'" stroke-width="'+w+'"/>';
 const group=(x,y,s)=>'<g transform="translate('+x+' '+y+')">'+s+'</g>';
 const path=(d,c,w=2,more='')=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"'+more+'/>';
 const even=n=>2*Math.ceil(n/2);
 const bits=(i,k)=>k?i.toString(2).padStart(k,'0'):'';
 const shapes={base:'-8,-8 8,-8 8,8 -8,8',space:'0,-11 11,0 0,11 -11,0',time:'-7,-10 11,0 -7,10',context:'-10,0 -5,-9 5,-9 10,0 5,9 -5,9'};
 const colors={base:green,space:teal,time:rust,context:'#70509a'};
 function axis(t,x,y,tree){
   const {name,role}=t;
   const p='<polygon points="'+shapes[role]+'" fill="'+colors[role]+'"/>';
   const nameplate=tree?mono(0,32,name,16):mono(21,-1,name,17,ink,'start');
   const tag=tree?cap(0,56,role.toUpperCase(),colors[role],'middle',11):cap(21,19,role.toUpperCase(),colors[role],'start',11);
   return group(x,y,p+nameplate+tag)
 }
 function start(model,style,W,H){
   let s='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Framework diagram">';
   s+=rect(1,1,W-2,H-2,paper,15,stroke)+rect(0,0,W,62,ink,15)+rect(0,34,W,28,ink);
   s+=cap(24,37,style.toUpperCase(),mint,'start',14)+rect(112,15,1,32,'#75a599');
   s+=text(132,39,headings[model.task+'/'+model.kind],21,'#ffffff','start',sans,'bold');
   const hint=style==='tree'?'Upper branch 0   /   Lower branch 1':model.axes.length===1?'Select the input row':'Read the row, then the column';
   return s+text(W-22,37,hint,15,mint,'end')
 }
 function mark(kind,value,x,y){
   const [a,b=1]=value.split('/').map(Number);
   if(kind==='binary')return disk(x,y,11,value==='1'?green:'#ffffff',green,2.5);
   if(kind==='chance'){
     // Circle circumference for radius 13. Exact fraction labels preserve
     // distinctions finer than the available pixels.
     const extent=(81.681409*a/b).toFixed(6);
     const rail=disk(x,y,13,'none','#d0e0d7',6);
     const arc='<circle cx="'+x+'" cy="'+y+'" r="13" fill="none" stroke="'+green+'" stroke-width="6" stroke-dasharray="'+extent+' 82" transform="rotate(-90 '+x+' '+y+')"/>';
     return rail+arc
   }
   const extent=(52*a/b).toFixed(6);
   return rect(x-26,y-7,52,14,'#eadccd',2)+rect(x-26,y-7,extent,14,rust,1)+path('M '+(x-26)+' '+(y-10)+' v 20 M '+(x+26)+' '+(y-10)+' v 20','#975b39',1.6)
 }
 function cell(kind,value,x,y,w,h){
   const font=17,offset=kind==='binary'?19:kind==='grade'?34:24;
   const label=even(value.length*11),mid=offset+label/2+5;
   return group(x,y,rect(-w/2,-h/2,w,h,'#ffffff',9,'#d2dfd7')+mark(kind,value,-mid+offset,0)+mono(-mid+2*offset+10,6,value,font,ink,'start'))
 }
 const cellWidth=m=>even(Math.max(...m.values.map(s=>s.length*11))+(m.kind==='grade'?108:84));
 function matrix(m){
   const n=m.axes.length,rb=Math.ceil(n/2),cb=n-rb,nr=1<<rb,nc=1<<cb;
   const key=even(Math.max(186,...m.axes.map(t=>t.name.length*11+76)));
   const w=even(Math.max(cellWidth(m),nc===1?330:nc===2?208:136));
   const W=Math.max(690,key+116+w*nc),x0=key+95,cw=even((W-x0-24)/nc);
   const h=nr===2?82:nr===4?68:60;
   const body=Math.max(nr*h+57,n*56+(cb?94:58));
   const H=body+104,left=20;
   let s=start(m,'matrix',W,H);
   s+=rect(left,82,key,body,pale,10);
   let y=110;
   for(let i=0;i<n;i++){
     if(i===0||i===rb){
       if(i===rb){s+=rect(36,y-18,key-32,1,stroke);y+=10}
       s+=cap(38,y,i===0?'ROW BITS':'COLUMN BITS');
       y+=34
     }
     s+=axis(m.axes[i],48,y,false);y+=56
   }
   const first=82+(body-(nr*h+48))/2+48;
   for(let j=0;j<nc;j++){
     const x=x0+j*cw+cw/2;
     s+=rect(x-cw/2+4,first-44,cw-8,36,pale,8);
     s+=cb?mono(x,first-20,bits(j,cb),18,green):cap(x,first-21,'OUTPUT',green,'middle')
   }
   for(let i=0;i<nr;i++){
     const y=first+i*h+h/2;
     s+=rect(key+30,y-h/2+4,56,h-8,ink,9)+mono(key+58,y+6,bits(i,rb),17,'#ffffff');
     for(let j=0;j<nc;j++)s+=cell(m.kind,m.values[i*nc+j],x0+j*cw+cw/2,y,cw-8,h-8)
   }
   return s+'</svg>'
 }
 function tree(m){
   const n=m.axes.length,N=1<<n,h=N<=4?72:N<=8?56:48;
   const leaf=Math.max(132,cellWidth(m)),w=even(Math.max(118,...m.axes.map(t=>t.name.length*10+36),Math.ceil((700-leaf-88)/n)));
   const H=192+N*h,W=48+n*w+leaf;
   const top=173,first=24+w/2,end=W-24-leaf/2;
   let s=start(m,'tree',W,H);
   for(const [i,t] of m.axes.entries()){
     const x=first+i*w;
     s+=rect(x-w/2+4,77,w-8,82,pale,9)+axis(t,x,94,true);
     s+=path('M '+x+' 165 V '+(H-20),'#ccdcd1',1,' stroke-dasharray="3 6"')
   }
   s+=cap(end,124,'OUTPUT',green,'middle',13);
   const q=(d,i)=>({x:d<n?first+d*w:end,y:top+(i+.5)*h*(N>>d)});
   let edges='',marks='';
   for(let d=0;d<n;d++){
     for(let j=0;j<(1<<d);j++){
       const a=q(d,j);
       marks+=disk(a.x,a.y,5,ink);
       for(const b of [0,1]){
         const t=q(d+1,j*2+b),xx=t.x-(d+1===n?leaf/2:0),label=xx-21;
         const middle=Math.round((a.x+label)/2);
         const route='M '+a.x+' '+a.y+' C '+middle+' '+a.y+' '+middle+' '+t.y+' '+label+' '+t.y+' H '+xx;
         edges+=path(route,b?green:'#709a87',2.4);
         marks+=disk(label,t.y,10,b?green:'#ffffff',green,1.5)+mono(label,t.y+5,String(b),14,b?'#ffffff':green)
       }
     }
   }
   s+=edges+marks;
   for(let i=0;i<N;i++)s+=cell(m.kind,m.values[i],end,q(n,i).y,leaf,h-6);
   return s+'</svg>'
 }
 function write(model,style){
   validate(model,style);
   return style==='tree'?tree(model):matrix(model)
 }
 function read(input){
   need(typeof input==='string'&&input.length<=150000,malformed);
   const s=input.trim(),top=/^<svg [^<>]+>/.test(s);
   need(top,malformed);
   const get=(x,y)=>new RegExp('<text x="'+x+'" y="'+y+'" [^<>]*>([^<>]+)</text>').exec(s)?.[1];
   const style=get(24,37)?.toLowerCase(),heading=get(132,39);
   const status=Object.keys(headings).find(k=>headings[k]===heading);
   need(styles.includes(style)&&status,malformed);
   const [task,kind]=status.split('/'),axes=[],cells=[];
   for(const found of s.matchAll(/<g transform="translate\(([0-9.]+) ([0-9.]+)\)">([^]*?)<\/g>/g)){
     const x=Number(found[1]),y=Number(found[2]),content=found[3];
     const poly=/<polygon points="([^"]+)"/.exec(content);
     const label=/<text [^<>]+>([^<>]+)<\/text>/.exec(content)?.[1];
     need(label&&Number.isFinite(x)&&Number.isFinite(y),malformed);
     if(poly){
       const role=roles.find(k=>shapes[k]===poly[1]);
       need(role&&axes.length<5,malformed);
       axes.push({x,y,name:label,role})
     }else{
       const size=/<rect x="[-.0-9]+" y="[-.0-9]+" width="(\d+)"/.exec(content);
       need(size&&cells.length<32,malformed);
       const [a,b=1]=label.split('/').map(Number);
       const dot=/<circle [^<>]+r="11" fill="([^"]+)"/.exec(content);
       const gauge=/stroke-dasharray="([0-9.]+) 82"/.exec(content);
       const bar=/<rect x="[-.0-9]+" y="-7" width="([0-9.]+)" height="14" rx="1"/.exec(content);
       // Cross-check geometry against the exact, visible numeric value.
       if(kind==='binary')need(dot&&label===(dot[1]===green?'1':'0'),malformed);
       if(kind==='chance')need(gauge&&gauge[1]===(81.681409*a/b).toFixed(6),malformed);
       if(kind==='grade')need(bar&&bar[1]===(52*a/b).toFixed(6),malformed);
       cells.push({x,y,left:x-Number(size[1])/2,value:label})
     }
   }
   need(axes.length&&cells.length===(1<<axes.length),malformed);
   axes.sort(style==='matrix'?(a,b)=>a.y-b.y:(a,b)=>a.x-b.x);
   let values=[];
   if(style==='matrix'){
     // Order is read from the positions, independent of SVG paint order.
     const xs=[...new Set(cells.map(t=>t.x))].sort((a,b)=>a-b);
     const ys=[...new Set(cells.map(t=>t.y))].sort((a,b)=>a-b);
     need(xs.length===2**Math.floor(axes.length/2)&&ys.length===2**Math.ceil(axes.length/2),malformed);
     for(const y of ys)for(const x of xs){
       const at=cells.find(t=>t.x===x&&t.y===y);need(at,malformed);values.push(at.value)
     }
   }else{
     // Recover paths from the coordinates connecting each fork. The top
     // edge contributes bit 0, the bottom edge bit 1.
     const edges=new Map(),incoming=new Set(),leaf=new Map(),key=(x,y)=>x+','+y;
     for(const c of cells)leaf.set(key(c.left,c.y),c);
     for(const m of s.matchAll(/<path d="M (\d+) (\d+) C \d+ \d+ \d+ \d+ \d+ (\d+) H (\d+)"/g)){
       const a=key(m[1],m[2]),b=key(m[4],m[3]);
       need(+m[1]<+m[4]&&!incoming.has(b),malformed);
       incoming.add(b);
       const list=edges.get(a)||[];
       list.push({k:b,y:+m[3]});edges.set(a,list)
     }
     const roots=[...edges.keys()].filter(k=>!incoming.has(k));
     need(roots.length===1&&edges.size===cells.length-1,malformed);
     function visit(k,i){
       if(i===axes.length){
         need(leaf.has(k),malformed);
         values.push(leaf.get(k).value);return
       }
       const [x,y]=k.split(',').map(Number),links=edges.get(k);
       need(links?.length===2&&x===axes[i].x,malformed);
       const [a,b]=links.sort((l,r)=>l.y-r.y);
       need(a.y<y&&b.y>y,malformed);
       visit(a.k,i+1);visit(b.k,i+1)
     }
     visit(roots[0],0)
   }
   const model={task,kind,axes:axes.map(({name,role})=>({name,role})),values};
   // A strict profile also checks the visible bit labels and rejects changes
   // to range, wiring, gauges, styles, clipping or undeclared content.
   need(write(model,style)===s,malformed);
   return {model,style}
 }
 return Object.freeze({write,read})
})();

// The target type is an observation contract. Outcomes for events are
// individual bits. Degrees are measurements, never repeated-event counts.
const Stream15=(()=>{
 'use strict';
 const need=(ok,msg)=>{if(!ok)throw Error(msg)};
 const phases=['study','choose','check','repeat'],roles=['space','time','context'];
 const token=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,19}$/.test(s);
 const rowID=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,23}$/.test(s);
 const valid=s=>token(s)&&!['always','never','prototype','constructor','given',...Object.getOwnPropertyNames(Object.prototype)].includes(s);
 function gcd(a,b){while(b){const t=a%b;a=b;b=t}return a}
 function reduce(a,b){const g=gcd(a,b);return b===g?String(a/g):a/g+'/'+(b/g)}
 function parts(x){const [a,b='1']=x.split('/');return [Number(a),Number(b)]}
 function scale(x){const [a,b]=parts(x);return a*1000/b}
 function raw(x){
   if(x==='0'||x==='1')return x;
   if(/^0\.\d{1,3}$/.test(x))return reduce(Number(x.slice(2)),10**(x.length-2));
   need(/^\d{1,4}\/\d{1,4}$/.test(x),'Use a degree from 0 to 1 with up to three decimal places or a fraction of thousandths.');
   const [a,b]=parts(x);need(b>0&&a<=b&&a*1000%b===0,'Specify a value in [0,1] representable in thousandths.');
   return reduce(a,b)
 }
 function write(m,rows){
   const header=['id','phase','source',...m.base.map(f=>'base.'+f),...m.channels.flatMap(x=>['a','b'].map(k=>x.role+'.'+x.name+'.'+k)),m.task];
   return [header.join(','),...rows.map(r=>[r.id,r.phase,r.source,...m.base.map(k=>r.v[k]),...m.channels.flatMap(x=>r.pairs[x.name]),r.y].join(','))].join('\n')
 }
 function parse(csv){
   need(typeof csv==='string'&&csv.trim()&&csv.length<=170000,'Use a plain observation CSV up to 170,000 characters.');
   const lines=csv.trim().split(/\r?\n/),cells=line=>line.split(',').map(z=>z.trim()),head=cells(lines.shift());
   const size=head.length,task=head.pop(),base=[],channels=[],names=new Set();
   need(head.splice(0,3).join(',')==='id,phase,source'&&['event','degree'].includes(task),'Start with id,phase,source and end with event or degree.');
   while(head.length){
     const field=head.shift(),[role,name]=field.split('.');
     need(valid(name)&&!names.has(name),'Use distinct simple input names. Check '+field+'.');names.add(name);
     if(role==='base'){
       need(!channels.length&&field==='base.'+name,'List base.Name fields first.');base.push(name)
     }else{
       need(roles.includes(role)&&field===role+'.'+name+'.a'&&head.shift()===role+'.'+name+'.b','Use paired space, time or context fields ending in .a and .b.');channels.push({name,role})
     }
   }
   need(base.length&&channels.length<=3&&names.size<=5,'Declare at least one base field, up to three paired channels and five inputs in total.');
   need(lines.length&&lines.length<=512,'Use 1 to 512 observations.');
   let last=0;const ids=new Set();
   const rows=lines.map((line,i)=>{
     const t=cells(line);need(t.length===size,'Incorrect number of values in observation '+(i+1)+'.');
     const id=t.shift(),phase=t.shift(),source=t.shift(),p=phases.indexOf(phase);
     need(rowID(id)&&!ids.has(id)&&rowID(source),'Use unique observation IDs and simple source labels at row '+(i+1)+'.');ids.add(id);
     need(p>=last,'Order phases as study, choose, check, repeat. See '+id+'.');last=p;
     const bit=s=>{need(['0','1'].includes(s),'Use 0 or 1 at '+id+'.');return Number(s)};
     const v=Object.fromEntries(base.map(k=>[k,bit(t.shift())])),pairs={};
     for(const {name,role} of channels)pairs[name]=t.splice(0,2).map(s=>{
       if(role==='context'){need(token(s),'Use simple context tags at '+id+'.');return s}
       need(/^-?(0|[1-9]\d{0,4})$/.test(s)&&s!=='-0','Use integer positions or times from -99999 to 99999 at '+id+'.');return Number(s)
     });
     const y=task==='event'?String(bit(t[0])):raw(t[0]);
     return {id,phase,source,v,pairs,y}
   });
   need(rows[0].phase==='study','Start with study rows.');
   const blocks=Object.fromEntries(phases.map(k=>[k,rows.filter(r=>r.phase===k)]));
   let skipped=false;
   for(const k of phases){need(!skipped||!blocks[k].length,'Complete the phases in order.');if(!blocks[k].length)skipped=true}
   const meta={task,base,channels};return {meta,rows,blocks,csv:write(meta,rows)}
 }
 function fromReview(snapshot){
   const d=Review14.replay(snapshot),p=d.discovery.proposal;
   const accepted=d.verdict.certified;
   const base=accepted?p.fields:d.meta.fields;
   need(base.length<=5&&base.every(valid),'Choose a review with at most five input names of up to 20 characters.');
   const meta={base,channels:[],task:'event'};
   const rows=d.rows.map((r,i)=>({id:r.id,phase:'study',source:r.source,v:accepted?d.verdict.readings[i].v:r.v,pairs:{},y:String(r.y)}));
   return {csv:write(meta,rows),prior:{decision:d.verdict.state,formula:accepted?p.formula:null,ids:d.rows.map(t=>t.id),binding:accepted?p.proof.bound?.text??null:null},body:accepted?p.body:null}
 }
 return Object.freeze({parse,write,fromReview,parts,scale,reduce,phases,valid})
})();

// A framework has an ordered table and explicit bindings to measurements.
// Two layouts may independently permute the displayed axes. The visible key
// restores the reference order as well as the predicates used to set the bits.
const Grammar15=(()=>{
 'use strict';
 const A=Axes15,B=Bridge15,G=Glyph15,T=Stream15;
 const need=(ok,msg)=>{if(!ok)throw Error(msg)};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function permutation(m,axes){
   const order=m.axes.map(k=>axes.findIndex(x=>x.name===k.name&&x.role===k.role));
   need(order.length===axes.length&&order.every(i=>i>=0)&&new Set(order).size===order.length,'The measured axes in the key and drawing differ.');
   const values=m.values.map((_,i)=>{
     const bits=i.toString(2).padStart(axes.length,'0');return m.values[parseInt(order.map(j=>bits[j]).join(''),2)]
   });
   return {task:m.task,kind:m.kind,axes,values}
 }
 function key(frame){
   const {model:m,defs}=frame;
   need(Array.isArray(defs)&&defs.length<=3&&m.axes.length>defs.length&&m.axes.length<=5,'Use at least one base axis and at most three paired channels.');
   const base=m.axes.slice(0,m.axes.length-defs.length);
   need(base.every(x=>x.role==='base'&&T.valid(x.name))&&defs.every((d,i)=>d.name===m.axes[i+base.length].name&&d.role===m.axes[i+base.length].role&&T.valid(d.name)&&T.valid(d.channel)),'Axis roles do not match their declarations.');
   need(new Set([...m.axes.map(x=>x.name),...defs.map(d=>d.channel)]).size===m.axes.length+defs.length,'The vocabulary must be unambiguous.');
   return ['base '+base.map(a=>a.name).join(' '),...defs.map(A.write)]
 }
 function binding(lines){
   const [h,...fields]=lines[0].split(' ');need(h==='base'&&fields.length>0&&fields.every(T.valid),'Declare the base axes.');
   const defs=lines.slice(1).map(A.read);
   const axes=fields.map(name=>({name,role:'base'})).concat(defs.map(({name,role})=>({name,role})));
   return {axes,defs}
 }
 function write(f){
   const m=f.model;
   B.predict(m,Object.fromEntries(m.axes.map(a=>[a.name,0])));
   need(m.values.every(x=>T.parts(x)[1]<=1000000),'The display supports reduced denominators up to one million.');
   return ['frame '+m.task+' '+m.kind,...key(f),'values '+m.values.join(' ')].join('\n')
 }
 function read(text){
   need(typeof text==='string'&&text.length<=8192,'Supply a short canonical framework.');
   const lines=text.trim().split(/\r?\n/),[h,task,kind]=lines.shift().split(' '),[k,...values]=lines.pop().split(' ');
   need(h==='frame'&&k==='values'&&lines.length>0,'Use a frame header, axes and values.');
   const {axes,defs}=binding(lines),model={task,kind,axes,values},f={model,defs};
   G.write(model,'matrix');
   need(write(f)===linesFrom(text),'Noncanonical framework source.');return f
 }
 const linesFrom=t=>t.trim().replace(/\r\n/g,'\n');
 function orders(axes){return axes.length?axes.flatMap((x,i)=>orders(axes.filter((_,j)=>j!==i)).map(a=>[x,...a])):[[]]}
 // Count changes of symbol value along the reading paths. A secondary
 // score sums jumps in value. Costs are within-layout comparisons only.
 function cost(m,style){
   const b=m.values.map(s=>{const [a,b]=T.parts(s);return a/b});
   let steps=0,changes=0,jump=0;
   function add(i,j){steps++;if(m.values[i]!==m.values[j])changes++;jump+=Math.abs(b[i]-b[j])}
   const width=1<<Math.floor(m.axes.length/2);
   for(let j=1;j<b.length;j++){
     if(style==='tree')add(j-1,j);
     else{if(j%width)add(j-1,j);if(j>=width)add(j-width,j)}
   }
   return {changes,steps,jump:+jump.toFixed(9)}
 }
 function draw(f,style,axes){
   const m=permutation(f.model,axes),svg=G.write(m,style),[_,w,h]=svg.match(/width="(\d+)" height="(\d+)"/);
   const lines=key(f),W=Math.max(+w,...lines.map(x=>x.length*9+48)),H=+h+50+24*lines.length;
   const line=(s,y)=>'<text x="22" y="'+y+'" fill="#154b41" font-family="DejaVu Sans Mono, monospace" font-size="14">'+s+'</text>';
   return '<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><rect width="'+W+'" height="'+H+'" fill="#f2f6ef"/>'+svg+
    '<g><text x="22" y="'+(+h+24)+'" fill="#506a63" font-family="DejaVu Sans, sans-serif" font-size="12" font-weight="bold" letter-spacing="1.5">MEASUREMENT KEY · SOURCE ORDER</text>'+
    lines.map((s,i)=>line(s,+h+49+i*24)).join('')+'</g></svg>'
 }
 function fromSVG(s){
   need(typeof s==='string'&&s.length<850000,'Supply an exported SVG framework.');
   s=s.trim();
   const i=s.indexOf('<svg ',1),j=s.indexOf('</svg>')+6;
   need(i>0&&j>i,'Missing visible framework.');
   const {model:m,style}=G.read(s.slice(i,j));
   const lines=[...s.slice(j).matchAll(/<text [^>]*>([^<>]+)<\/text>/g)].slice(1).map(x=>x[1]);
   need(lines.length&&lines.length<=4,'Supply a visible measurement key.');
   const {axes,defs}=binding(lines),f={model:permutation(m,axes),defs};
   need(draw(f,style,m.axes)===s,'The picture or measurement key differs from the declared geometry.');
   return {frame:f,style,order:m.axes.map(x=>x.name)}
 }
 function construct(f){
   const text=write(f),variants=orders(f.model.axes),out={text};
   need(same(read(text),f),'The semantic form changed on reading.');
   for(const style of ['matrix','tree']){
     const ranked=variants.map(axes=>({axes,...cost(permutation(f.model,axes),style)}));
     const initial=ranked[0],best=ranked.slice().sort((a,b)=>a.changes-b.changes||a.jump-b.jump)[0];
     const svg=draw(f,style,best.axes),recovered=fromSVG(svg);
     need(same(recovered.frame,f)&&recovered.style===style,'Reordering the diagram changed its meaning.');
     const witness=B.compare(f.model,recovered.frame.model);need(witness.exact,'Disagreement across forms.');
     out[style]={svg,order:recovered.order,tried:ranked.length,initial:initial.changes,changes:best.changes,steps:best.steps,jump:best.jump,checks:witness.total}
   }
   return out
 }
 function inspect(file){
   const f=file.trim().startsWith('<')?fromSVG(file).frame:read(file);
   return {frame:f,forms:construct(f)}
 }
 function compare(x,y){return Contrast15.compare(x,y)}
 return Object.freeze({write,read,fromSVG,inspect,construct,compare})
})();

// Each table is estimated on study evidence, then frozen. All comparisons
// use reduced rational losses. Rounding in the user interface is for display.
const Search15=(()=>{
 'use strict';
 const A=Axes15,T=Stream15,G=Grammar15;
 const need=(ok,s)=>{if(!ok)throw Error(s)};
 function ratio(a,b){
   if(!a)return '0';let p=a,q=b;while(q){const r=p%q;p=q;q=r}
   return b===p?String(a/p):a/p+'/'+(b/p)
 }
 const parts=x=>{const [a,b='1']=x.split('/');return [BigInt(a),BigInt(b)]};
 function cmp(x,y){
   const [a,b]=parts(x),[c,d]=parts(y),z=a*d-c*b;return z>0n?1:z<0n?-1:0
 }
 function index(base,defs,r){
   let k=0;for(const x of base){need(r.v&&[0,1].includes(r.v[x]),"Supply every binary base setting.");k=2*k+r.v[x]}for(const d of defs)k=2*k+A.apply(d,r);
   return k
 }
 function group(base,defs,rows){
   const n=base.length+defs.length,groups=Array.from({length:1<<n},(_,i)=>({key:i.toString(2).padStart(n,'0'),n:0,sum:0,square:0}));
   for(const r of rows){
     const g=groups[index(base,defs,r)],x=T.scale(r.y);
     g.sum+=x;g.square+=x*x;g.n++
   }
   return groups
 }
 function score(values,groups){
   let p=0n,q=1n,count=0,wrong=0,smallest=Infinity;
   for(const [i,g] of groups.entries()){
     count+=g.n;smallest=Math.min(smallest,g.n);
     const [a,b]=parts(values[i]),x=1000n*a;
     const errors=BigInt(g.square)*b*b-2n*BigInt(g.sum)*b*x+BigInt(g.n)*x*x;
     if(errors)wrong++;
     p=p*b*b+q*errors;q=q*b*b
   }
   return {loss:count?ratio(p,q*BigInt(count)*1000000n):null,count,covered:groups.filter(g=>g.n).length,smallest,imperfect:wrong}
 }
 function panel(c,rows){
   const {defs,model}=c.frame,base=model.axes.filter(x=>x.role==='base').map(x=>x.name);
   validate(model.task,rows);
   const grouped=group(base,defs,rows);
   return score(model.values,grouped)
 }
 function validate(task,rows){
   need(['event','degree'].includes(task)&&Array.isArray(rows)&&rows.length<=512,'Use at most 512 event or degree rows.');
   for(const r of rows){
     const s=r.y;
     need(typeof s==='string'&&(/^[01]$/.test(s)||task==='degree'&&/^[1-9][0-9]{0,3}\/[1-9][0-9]{0,3}$/.test(s)&&T.scale(s)<=1000&&Number.isInteger(T.scale(s))),'Use binary events or normalized measured degrees.');
   }
 }
 function fit(meta,study){
   validate(meta.task,study);
   need(study.length&&study.every(r=>r.phase==='study'),'Fit on study observations only.');
   const axes=A.discover(meta,study),candidates=[],skipped=[];
   const options=meta.channels.map(c=>[null,...axes.defs.filter(t=>t.channel===c.name)]);
   function walk(i,defs){
     if(i<options.length){for(const d of options[i])walk(i+1,d?[...defs,d]:defs);return}
     const groups=group(meta.base,defs,study);
     const absent=groups.filter(g=>!g.n).map(g=>g.key);
     if(absent.length){skipped.push({axes:defs.map(x=>x.name),absent});return}
     const inputs=meta.base.map(name=>({name,role:'base'})).concat(defs.map(({name,role})=>({name,role})));
     for(const kind of ['binary',meta.task==='event'?'chance':'grade']){
       const values=groups.map(g=>kind==='binary'?String(+(g.sum>=500*g.n)):T.reduce(g.sum,1000*g.n));
       const frame={model:{task:meta.task,kind,axes:inputs,values},defs};
       const cost=G.write(frame).length;
       candidates.push({id:'F'+(candidates.length+1),frame,cells:values.length,bytes:cost,study:score(values,groups)})
     }
   }
   walk(0,[]);
   need(candidates.length,'The study needs at least one observation for every base setting. Missing '+skipped[0]?.absent.join(', ')+'.');
   return {axes,candidates,skipped}
 }
 function prediction(c,r){
   const {model,defs}=c.frame,base=model.axes.filter(t=>t.role==='base').map(t=>t.name),i=index(base,defs,r);
   return {key:i.toString(2).padStart(model.axes.length,'0'),value:model.values[i]}
 }
 function select(learned,rows){
   need(rows.every(r=>r.phase==='choose'),'Only the choice panel may rank frozen candidates.');
   const scored=learned.candidates.map(c=>({...c,choose:panel(c,rows)}));
   const primary=c=>c.choose.loss??c.study.loss;
   const simple=c=>c.frame.model.kind==='binary'?0:1;
   const rank=(a,b)=>cmp(primary(a),primary(b))||a.cells-b.cells||simple(a)-simple(b)||cmp(a.study.loss,b.study.loss);
   const ranked=scored.slice().sort((a,b)=>rank(a,b)||a.bytes-b.bytes);
   const winner=ranked[0],ties=ranked.filter(c=>!rank(c,winner)).map(c=>c.id);
   const dominates=(a,b)=>{
     const z=[cmp(a.study.loss,b.study.loss),cmp(primary(a),primary(b)),a.cells-b.cells,simple(a)-simple(b),a.bytes-b.bytes];
     return z.every(t=>t<=0)&&z.some(t=>t<0)
   };
   const frontier=ranked.filter(c=>!scored.some(x=>dominates(x,c))).map(c=>c.id);
   let ambiguity=null;
   for(const c of ranked.slice(1,ties.length)){
     const diff=Contrast15.compare(winner.frame,c.frame);
     if(!diff.exact){ambiguity={ids:[winner.id,c.id],witness:diff.first,changed:diff.changed,total:diff.total};break}
   }
   return {phase:rows.length?'choose':'study',winner:winner.id,ranking:ranked.map(c=>c.id),ties,ambiguity,frontier,scores:scored.map(c=>c.choose)}
 }
 function account(c,rows){
   const {model,defs}=c.frame,base=model.axes.filter(k=>k.role==='base').map(k=>k.name);
   return group(base,defs,rows).map((g,i)=>{
     const evidence=rows.filter(r=>index(base,defs,r)===i);
     const z=evidence[0],u=evidence.find(r=>r.y!==z.y);
     return {key:g.key,n:g.n,mean:g.n?T.reduce(g.sum,g.n*1000):null,forecast:model.values[i],ids:evidence.map(r=>r.id),conflict:u?[z.id,u.id]:null}
   })
 }
 return Object.freeze({fit,select,panel,account,prediction,cmp})
})();

// Fit on study. Select on choose. Never use check or repeat observations
// to pick an alternative, alter the bindings, or repair a failed prediction.
const Frame15=(()=>{
 'use strict';
 const T=Stream15,H=Search15,B=Bridge15,G=Grammar15;
 const need=(ok,s)=>{if(!ok)throw Error(s)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function assess(a,winner,old,scores,selection){
   const phases=T.phases,shared=[],seen=new Map();
   const mean=T.reduce(a.blocks.study.reduce((n,r)=>n+T.scale(r.y),0),1000*a.blocks.study.length);
   const constant={frame:{defs:[],model:{...old.frame.model,kind:a.meta.task==='event'?'chance':'grade',values:old.frame.model.values.map(()=>mean)}}};
   const panels=phases.map(k=>{
     const rows=a.blocks[k],sources=[...new Set(rows.map(r=>r.source))];
     for(const s of sources){
       if(seen.has(s))shared.push({source:s,first:seen.get(s),later:k});else seen.set(s,k)
     }
     const before=scores[0][k],after=scores[+winner.id.slice(1)-1][k];
     const needed=winner.frame.model.kind==='chance'?2:1;
     const detail=H.account(winner,rows);
     const gaps=detail.filter(v=>v.n<needed).map(v=>({key:v.key,need:needed-v.n}));
     const better=rows.length?H.cmp(after.loss,before.loss):null;
     const beaten=rows.length?scores.find(z=>H.cmp(z[k].loss,after.loss)<0)?.id??null:null;
     const misses=rows.filter(r=>H.prediction(winner,r).value!==r.y);
     const first=misses.length?{id:misses[0].id,prediction:H.prediction(winner,misses[0]).value,actual:misses[0].y}:null;
     return {phase:k,sources,before,after,constant:H.panel(constant,rows),gaps,better,beaten,detail,first}
   });
   const binary=winner.frame.model.kind==='binary',changed=winner.id!==old.id;
   const noSupport=panels.find(z=>z.gaps.length),loss=panels.find(z=>z.after.count&&binary&&z.after.loss!=='0');
   const failed=panels.slice(2).find(z=>z.after.count&&(z.beaten||(changed&&z.better>=0)));
   const blind=panels.slice(2).find(z=>z.after.count&&H.cmp(z.after.loss,z.constant.loss)>0);
   let state='provisional',reason='';
   if(shared.length){state='withheld';reason='The source '+shared[0].source+' appears in more than one phase. Verify separate observations.'}
   else if(selection.ambiguity){state='ambiguous';reason='Equally ranked frameworks disagree in a feasible context. Test that setting before committing to one.'}
   else if(blind){state='quarantine';reason='On '+blind.phase+', always predicting the study mean '+mean+' has lower loss ('+blind.constant.loss+') than the frozen framework ('+blind.after.loss+').'}
   else if(failed){state='quarantine';reason='The '+failed.phase+' panel challenges the frozen choice. '+(failed.beaten?failed.beaten+' has lower loss.':'Its advantage over the earlier binary model disappeared.')+' No replacement has been selected.'}
   else if(loss){
     state='quarantine';reason='The deterministic prediction fails at '+loss.first.id+'. A binary rule needs exact outcomes throughout.'
   }else if(noSupport)reason='More observations are needed for '+noSupport.phase+'. '+(winner.frame.model.kind==='chance'?'A probability needs at least two events per setting in each panel.':'Every setting must be observed in all four panels.');
   else if(changed&&panels.slice(0,2).some(r=>r.better>=0)){
     state='withheld';reason='The richer model did not improve both study and choice losses over the original.'
   }else{
     state=!changed?'retain':winner.frame.defs.length?'extend':'generalise';
     reason=changed?'The frozen candidate improved on the binary baseline in all four panels. No alternative beat it on either later panel.':'The original binary description remains exact. A larger framework has not earned its additional cost.'
   }
   const accepted=['retain','extend','generalise'].includes(state);
   return {state,accepted,reason,panels,shared,mean}
 }
 function recycle(x){
   need(x.blocks.repeat.length>0,'A completed repeat panel is required before a new generation.');
   return T.write(x.meta,x.blocks.repeat.map(r=>({...r,phase:'study'})))
 }
 function run(csv,origin=null){
   let link=origin,depth=0;
   while(link?.format==='Pari 0.15 framework review'){need(++depth<=3,'Keep up to four linked generations.');link=link.origin}
   const a=T.parse(csv);
   let prior=null;
   let parent=null;
   if(origin?.format==='Pari 0.15 framework review'){
     parent=replay(origin);
     need(recycle(parent)===T.write(a.meta,a.blocks.study),'The new study must preserve the preceding repeat panel exactly.');
     const ids=new Set(),sources=new Set();
     for(let h=origin;h?.format==='Pari 0.15 framework review';h=h.origin){
       for(const r of T.parse(h.csv).rows){ids.add(r.id);sources.add(r.source)}
     }
     need(a.rows.filter(r=>r.phase!=='study').every(t=>!ids.has(t.id)&&!sources.has(t.source)),'Use fresh IDs and source labels after a previous review.');
     prior={decision:parent.verdict.state,formula:G.write(parent.winning.frame),ids:parent.blocks.repeat.map(t=>t.id)}
   }else if(origin){
     const r=T.fromReview(origin);
     need(r.csv===T.write(a.meta,a.blocks.study),'The archived development observations disagree with the review.');
     prior=r.prior
   }
   const discovery=H.fit(a.meta,a.blocks.study),choice=H.select(discovery,a.blocks.choose);
   const pool=discovery.candidates,old=pool[0],winning=pool.find(c=>c.id===choice.winner);
   const scores=pool.map((c,i)=>({id:c.id,study:c.study,choose:choice.scores[i],check:H.panel(c,a.blocks.check),repeat:H.panel(c,a.blocks.repeat)}));
   const verdict=assess(a,winning,old,scores,choice);
   const forms=G.construct(winning.frame),model=winning.frame.model,base=old.frame.model;
   const validity=B.compare(base,model);
   const projection=B.project(model,base.axes,'binary');
   const lift=B.project(base,model.axes,model.kind);
   const restored=B.project(projection.model,model.axes,model.kind);
   const roundtrip=B.compare(model,restored.model);
   need(lift.lossless&&roundtrip.mse===projection.report.mse,'Loss calculation changed after restoring the axes.');
   const hints=winning.frame.defs.map(d=>{
     const sub=pool.find(c=>c.frame.model.kind===model.kind&&eq(c.frame.defs,winning.frame.defs.filter(z=>z.name!==d.name)));
     const rows=a.blocks.study;
     let witness=null;
     const reduced=H.account(sub,rows);
     for(const z of reduced){
       const group=verdict.panels[0].detail.filter(k=>k.ids.some(id=>z.ids.includes(id)));
       if(group.length===2&&group[0].mean!==group[1].mean){
         witness=group.map(x=>({key:x.key,mean:x.mean,n:x.n,ids:x.ids}));break
       }
     }
     return {name:d.name,without:sub.id,witness}
   });
   const transition=parent?Contrast15.compare(parent.winning.frame,winning.frame):null;
   const translations={validity,projection,lift,roundtrip,transition};
   let probe=null;
   if(a.blocks.choose.length>1&&!choice.ambiguity){
     const before=H.select(discovery,a.blocks.choose.slice(0,-1)),row=a.blocks.choose.at(-1);
     if(before.ambiguity){
       const guesses=before.ambiguity.ids.map(id=>H.prediction(pool.find(c=>c.id===id),row).value);
       if(guesses[0]!==guesses[1])probe={before:before.ambiguity,id:row.id,guesses,observed:row.y}
     }
   }
   const manifest={generation:depth+1,probe,selected:winning.id,baseline:old.id,ids:Object.fromEntries(T.phases.map(k=>[k,a.blocks[k].map(r=>r.id)])),prior};
   const snapshot={format:'Pari 0.15 framework review',csv:a.csv,origin,manifest,discovery,choice,scores,verdict,forms,translations,hints};
   return {...a,origin,prior,manifest,discovery,choice,scores,verdict,forms,translations,hints,winning,old,snapshot}
 }
 function fromReview(input){
   const origin=typeof input==='string'?JSON.parse(input):input;return run(T.fromReview(origin).csv,origin)
 }
 function replay(input){
   const s=typeof input==='string'?JSON.parse(input):input;
   need(s?.format==='Pari 0.15 framework review','Choose a framework review audit.');
   const d=run(s.csv,s.origin);need(eq(s,d.snapshot),'Evidence, search, geometry, scores, translation or verdict differs from the replay.');return d
 }
 function verify(d){need(eq(d,replay(d.snapshot)),'The current review differs from the replay.');return true}
 function append(d,raw){
   verify(d);need(typeof raw==='string'&&raw.trim(),'Supply later rows without a header.');
   const r=run(d.csv+'\n'+raw.trim(),d.origin);
   need(eq(d.blocks.study,r.blocks.study)&&eq(d.discovery,r.discovery),'Appending cannot change the study or the fitted candidates.');
   if(r.blocks.check.length)need(d.blocks.choose.length&&eq(r.choice,d.choice),'The selection must be frozen before checking it. Append choice rows separately.');
   return r
 }
 function reopen(d){verify(d);return run(recycle(d),d.snapshot)}
 function publish(d){
   verify(d);need(d.verdict.accepted,'Acceptance requires all four phases and a passing verdict.');
   return {frame:d.winning.frame,forms:d.forms,previous:d.old.frame,scope:d.translations.validity,audit:d.snapshot}
 }
 function compare(d,raw){
   const incoming=G.inspect(raw);
   return {...incoming,report:Contrast15.compare(d.winning.frame,incoming.frame)}
 }
 return Object.freeze({run,replay,verify,append,reopen,publish,fromReview,compare})
})();

// The apparatus supplies observations only. Neither the raw response
// function nor the scenario identifier is a fitting or selection input.
const Cases15=(()=>{
 'use strict';
 const E=Stream15,F=Frame15;
 const titles=[
   ['beacon','Beacon · distance and probability'],['dimmer','Brightness · measured degree'],
   ['chance','Flashes · event probability'],['space','Distance between stations'],['time','Which signal came first?'],
   ['context','Shared context'],['joint','Three dimensions together'],['twins','Two indistinguishable axes'],
   ['probe','Separate the axes'],['retain','An adequate binary rule'],['shift','A reversal on repetition'],
   ['copied','Reused evidence'],['prior','Revisit a 0.14 hidden distinction']
 ];
 const choices=()=>titles.map(([id,name])=>({id,name}));
 const pair=(name,role)=>({name,role}),bits=[0,1];
 function make(id,stage=3){
   if(!titles.some(t=>t[0]===id)||!Number.isInteger(stage)||stage<0||stage>3)throw Error('Use a listed experiment and a stage from 0 through 3.');
   let meta={base:['Lamp'],task:'event',channels:[]},origin=null;
   const rows=[],sources=['First','Second','Third','Fourth'];
   const place=pair('East','space'),time=pair('Pulse','time'),tag=pair('Team','context');
   if(['beacon','space','shift','copied'].includes(id))meta.channels=[place];
   if(id==='dimmer')meta.task='degree';
   if(id==='time')meta.channels=[time];
   if(id==='context')meta.channels=[tag];
   if(id==='joint')meta.channels=[place,time,tag];
   if(['twins','probe'].includes(id))meta.channels=[place,time];
   if(id==='prior'){
     origin=Cases14.run('hidden').snapshot;
     const x=E.parse(E.fromReview(origin).csv);meta=x.meta;rows.push(...x.rows)
   }
   for(let j=origin?1:0;j<=stage;j++){
     const base=10+13*j;
     const emit=(v,pairs,y)=>rows.push({id:'S'+(1+rows.length),phase:E.phases[j],source:sources[id==='copied'&&j===3?2:j],v,pairs,y:String(y)});
     const east=g=>[base,base+g],pulse=g=>[base*10,base*10+g],team=b=>b?['A'+j,'A'+j]:['A'+j,'B'+j];
     if(id==='prior'){
       for(const Heat of bits)for(const Dry of bits)for(const z of bits)emit({Heat,Dry},{},(Heat&&Dry)||z);
       continue
     }
     if(['twins','probe'].includes(id)){
       const response=r=>+(r.v.Lamp&&r.pairs.Pulse[0]<r.pairs.Pulse[1]);
       for(const Lamp of bits)for(const x of [-2,0,2])for(const t of j<2?[x]:[-2,0,2]){
          const v={Lamp},pairs={East:east(x),Pulse:pulse(t)};emit(v,pairs,response({v,pairs}))
       }
       if(id==='probe'&&j===1){
          const z=F.run(E.write(meta,rows)).choice.ambiguity?.witness;
          if(!z)throw Error('A discriminating observation is unavailable.');
          emit(z.v,z.pairs,response(z))
       }
       continue
     }
     for(const Lamp of bits){
       const v={Lamp};
       if(id==='dimmer')emit(v,{},Lamp?'3/4':'1/4');
       if(id==='chance')for(let i=0;i<4;i++)emit(v,{},+((i+j)%4<(Lamp?3:1)));
       if(id==='retain')emit(v,{},Lamp);
       if(['beacon','shift','copied'].includes(id)){
         for(const [near,gaps] of [[0,[-6,-4,4,6]],[1,[-1,0,1,0]]]){
           const successes=[0,2,2,8][Lamp*2+near];
           for(let i=0;i<8;i++)emit(v,{East:east(gaps[i%4])},id==='shift'&&j===3?Lamp:+((i+2*j)%8<successes))
         }
       }
       if(id==='space')for(const x of [-6,-4,-1,0,1,4,6])emit(v,{East:east(x)},+(Lamp&&Math.abs(x)<=1));
       if(id==='time')for(const x of [-5,0,2,5])emit(v,{Pulse:pulse(x)},+(Lamp&&x>0));
       if(id==='context')for(const m of bits)emit(v,{Team:team(m)},Lamp&&m);
       if(id==='joint')for(const x of [-4,-1,0,1,4])for(const t of [-3,0,3])for(const m of bits)
         emit(v,{East:east(x),Pulse:pulse(t),Team:team(m)},+(Lamp&&m&&(Math.abs(x)<=1||t>0)))
     }
   }
   return {csv:E.write(meta,rows),origin}
 }
 function run(id,stage=3){
   const x=make(id,stage);return F.run(x.csv,x.origin)
 }
 function recovery(stage=3){
   const d=F.reopen(run('shift'));
   if(stage===0)return d;
   if(![1,2,3].includes(stage))throw Error('Choose a recovery stage.');
   const rows=d.rows.slice();
   for(let j=1;j<=stage;j++)for(const Lamp of bits)for(const x of [-4,-1,0,1,4]){
     rows.push({id:'Future'+rows.length,source:'Later'+j,phase:E.phases[j],v:{Lamp},pairs:{East:[100+j,100+j+x]},y:String(Lamp)})
   }
   return F.run(E.write(d.meta,rows),d.origin)
 }
 return Object.freeze({make,run,choices,recovery})
})();

// Bounded search over programs for a pair of points. Only study observations
// can fit coefficients, propose thresholds or justify skipping a program.
// IDs describe grammar positions and never depend on measured outcomes.
const Metric16=(()=>{
 'use strict';
 const limits=Object.freeze({rows:512,coordinate:1000,coefficient:99999,places:8,minPeriod:4,maxPeriod:24});
 const kinds=Object.freeze(['constant','cut','x','y','plane','taxi','circle','cylinder']);
 const need=(p,s)=>{if(!p)throw Error(s)};
 const finite=Number.isFinite;
 const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const rounded=x=>Number(x.toFixed(limits.places))||0;
 const periodic=k=>k==='circle'||k==='cylinder';
 const periodOk=p=>Number.isInteger(p)&&p>=limits.minPeriod&&p<=limits.maxPeriod;
 const inRange=x=>finite(x)&&Math.abs(x)<=limits.coefficient;
 function check(m){
   need(object(m)&&Object.keys(m).length===5&&['kind','a','b','cut','period'].every(k=>Object.hasOwn(m,k))&&kinds.includes(m.kind),'Supply kind, a, b, cut and period for a supported geometry.');
   need(![m.a,m.b,m.cut].some(x=>Object.is(x,-0)),'Use ordinary zero in canonical model parameters.');
   need(inRange(m.a)&&inRange(m.b),'Use finite coefficients with magnitude at most 99999.');
   need(rounded(m.a)===m.a&&rounded(m.b)===m.b,'Use at most eight decimal places for the coefficients.');
   need(m.kind!=='constant'||m.b===0,'The constant model has no slope.');
   need(periodic(m.kind)?periodOk(m.period):m.period===null,'Only a loop has a period. Use an integer from 4 through 24.');
   need(m.kind==='cut'?finite(m.cut)&&m.cut>=0&&m.cut<2*limits.coordinate&&rounded(m.cut)===m.cut:m.cut===null,'Only the near/far model has a cut. Use a gap from 0 up to, but excluding, 2000.');
 }
 function inputs(r){
   need(object(r)&&[r.ax,r.ay,r.bx,r.by].every(x=>finite(x)&&Math.abs(x)<=limits.coordinate),'Supply two pairs of coordinates from -1000 to 1000.');
 }
 function panel(rows,study){
   need(Array.isArray(rows)&&rows.length<=limits.rows&&(!study||rows.length),'Use at most 512 rows and a nonempty study.');
   if(study){
     const seen=new Set();
     for(const r of rows){
       need(object(r)&&r.phase==='study'&&['stage','split'].every(k=>!Object.hasOwn(r,k)||r[k]==='study'),'Only study observations can construct a metric.');
       need(typeof r.id==='string'&&r.id.trim()&&r.id.length<=120&&!/[\x00-\x1f\x7f]/.test(r.id)&&!seen.has(r.id),'Give each study row a distinct identifier.');
       seen.add(r.id)
     }
   }
   for(const r of rows){
     inputs(r);
     need(finite(r.y)&&r.y>=0&&r.y<=1,'Measured strength must be a number from 0 to 1.')
   }
 }
 // Abstract syntax of the generated distance programs. L2 with two gaps
 // measures planar distance. Insert a loop on its first argument to obtain
 // intrinsic distance on a cylinder, with an unbounded second direction.
 function build({kind,cut,period}){
   const x={op:'gap',axis:'x'},y={op:'gap',axis:'y'};
   if(kind==='constant')return {op:'zero'};
   if(kind==='cut')return {op:'above',x,cut};
   if(kind==='y')return y;
   const u=periodic(kind)?{op:'loop',x,period}:x;
   return kind==='x'||kind==='circle'?u:{op:'norm',x:u,y,metric:kind==='taxi'?'L1':'L2'}
 }
 function recipe(m){check(m);return build(m)}
 function read(t,r){
   switch(t.op){
     case 'zero':return 0;
     case 'gap':return t.axis==='x'?Math.abs(r.ax-r.bx):Math.abs(r.ay-r.by);
     case 'above':return +(read(t.x,r)>t.cut);
     case 'loop':{const rem=read(t.x,r)%t.period;return Math.min(rem,t.period-rem)}
     case 'norm':{const u=read(t.x,r),v=read(t.y,r);return t.metric==='L1'?u+v:Math.sqrt(u*u+v*v)}
     default:throw Error('Unknown measurement operator.')
   }
 }
 // Complexity units express a declared prior, not bits or measured effort.
 // 1 intercept, 1 nonconstant slope, 1 cut, 2 for another axis and a norm,
 // 3 for a period, a remainder, and a shorter-arc comparison.
 function cost(t){
   switch(t.op){
     case 'zero':return 1;
     case 'gap':return 2;
     case 'above':return cost(t.x)+1;
     case 'loop':return cost(t.x)+3;
     case 'norm':return cost(t.x)+2;
   }
 }
 const complexity=m=>cost(recipe(m));
 function distance(m,r){inputs(r);return read(recipe(m),r)}
 const response=(m,d)=>Math.max(0,Math.min(1,m.a+m.b*d));
 function predict(m,r){return response(m,distance(m,r))}
 function describe(t){
   switch(t.op){
     case 'zero':return '0';
     case 'gap':return '|Δ'+t.axis+'|';
     case 'above':return '1['+describe(t.x)+' > '+t.cut+']';
     case 'loop':return 'arc('+describe(t.x)+', '+t.period+')';
     case 'norm':return t.metric==='L1'?'('+describe(t.x)+' + '+describe(t.y)+')':'√('+describe(t.x)+'² + '+describe(t.y)+'²)';
   }
 }
 function formula(m){
   const expr=describe(recipe(m));
   return 'clamp('+m.a+(m.kind==='constant'?'':(m.b<0?' − ':' + ')+Math.abs(m.b)+' × '+expr)+', 0, 1)'
 }
 function explain(m){
   check(m);
   return {
     constant:'Ignore both coordinates and use the study mean.',
     cut:'Use one mean up to an absolute x gap of '+m.cut+' and another above it.',
     x:'Measure horizontal separation along an open line.',
     y:'Measure vertical separation along an open line.',
     plane:'Measure straight-line separation in two dimensions.',
     taxi:'Add the two absolute gaps, as on a rectangular street grid.',
     circle:'Wrap x every '+m.period+' units and take the shorter arc.',
     cylinder:'Wrap x every '+m.period+' units. Unroll the shorter arc and take its diagonal with the vertical gap.'
   }[m.kind]
 }
 function evaluate(m,t,rows){
   let square=0,total=0,max=0;
   for(const r of rows){
     const err=Math.abs(r.y-response(m,read(t,r)));
     square+=err*err;total+=err;max=Math.max(max,err)
   }
   const n=rows.length;
   return {n,mse:n?square/n:null,mae:n?total/n:null,max:n?max:null}
 }
 function score(m,rows){panel(rows,false);return evaluate(m,recipe(m),rows)}
 // The observation showing the largest shortening of x is a useful audit
 // example. For open geometries choose the most distant observation.
 function witness(m,t,rows){
   let best=-Infinity,record;
   for(const r of rows){
     const dx=Math.abs(r.ax-r.bx),dy=Math.abs(r.ay-r.by),d=read(t,r);
     const advantage=periodic(m.kind)?dx-read(m.kind==='circle'?t:t.x,r):d;
     if(advantage>best){
       best=advantage;
       record={id:r.id,dx,dy,d,predicted:response(m,d),observed:r.y}
     }
   }
   return record
 }
 const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;
 // Every representable division between adjacent x gaps. A midpoint can
 // round to the upper endpoint, in which case try the first legal tick.
 function thresholds(rows){
   const sorted=rows.map(r=>({x:Math.abs(r.ax-r.bx),y:r.y})).sort((a,b)=>a.x-b.x);
   const total=sorted.reduce((s,r)=>s+r.y,0),splits=[];
   let sum=0;
   for(let i=1;i<sorted.length;i++){
     sum+=sorted[i-1].y;
     const low=sorted[i-1].x,high=sorted[i].x;
     if(low===high)continue;
     let cut=rounded((low+high)/2);
     if(cut<low||cut>=high){cut=rounded(low);if(cut<low)cut=rounded(cut+1e-8)}
     if(cut<low||cut>=high)continue;
     const near=i,far=sorted.length-i,a=rounded(sum/near),b=rounded((total-sum)/far)-a;
     const m={kind:'cut',a,b:rounded(b),cut,period:null};
     splits.push({cut,a,b:m.b,near,far,mse:evaluate(m,build(m),rows).mse})
   }
   return splits
 }
 function fit(study){
   panel(study,true);
   const rows=study.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
   const yMean=mean(rows.map(r=>r.y)),splits=thresholds(rows),candidates=[],skipped=[];
   function propose(kind,period=null){
     const id='M'+(kind==='circle'?period+3:kind==='cylinder'?period+24:kinds.indexOf(kind)+1);
     const skip=reason=>skipped.push({id,kind,period,reason});
     const m={kind,a:rounded(yMean),b:0,cut:null,period};
     if(kind==='cut'){
       if(!splits.length)return skip('No representable threshold separates two observed x gaps.');
       const best=splits.reduce((u,v)=>v.mse<u.mse?v:u);
       m.a=best.a;m.b=best.b;m.cut=best.cut
     }else if(kind!=='constant'){
       // Centered least squares before clipping. Keep both signs of slope.
       const t=build(m),gaps=rows.map(r=>read(t,r)),mid=mean(gaps);
       if(Math.max(...gaps)-Math.min(...gaps)<=1e-12*Math.max(1,mid))return skip('Insufficient variation in measured distance.');
       let cross=0,energy=0;
       for(let i=0;i<rows.length;i++){
         const u=gaps[i]-mid;
         cross+=u*(rows[i].y-yMean);energy+=u*u
       }
       const b=cross/energy,a=yMean-mid*b;
       if(!inRange(a)||!inRange(b))return skip('Fitted coefficient outside the supported range.');
       m.a=rounded(a);m.b=rounded(b)
     }
     const t=recipe(m);
     candidates.push({id,model:m,recipe:t,complexity:cost(t),formula:formula(m),explanation:explain(m),
       study:evaluate(m,t,rows),witness:witness(m,t,rows)})
   }
   for(const kind of kinds){
     if(periodic(kind))for(let p=limits.minPeriod;p<=limits.maxPeriod;p++)propose(kind,p);
     else propose(kind)
   }
   return {candidates,skipped,splits}
 }
 // Deterministic apparatus independent of the fitter. Each panel contains
 // eight near/far pairs about the half-width. A fresh offset and direction
 // test transfer, with observations spanning the seam of the x interval.
 function sample(kind='circle',period=12){
   need((kinds.includes(kind)||['alias','probe','drift'].includes(kind))&&periodOk(period),'Choose a known geometry and an integer period from 4 through 24.');
   const wrap=periodic(kind)||kind==='drift',span=wrap?period:18;
   const near=[1,2,3,4,5,5.5,0.5,3.5];
   const heights=[0,0,4.5,1,0.5,5.5,3,2.5,1.5,5,4,2,5.75,1.25,2.75,0.25];
   const rows=[];
   for(const [j,phase] of ['study','choose','check','repeat'].entries()){
     for(let i=0;i<16;i++){
       const arc=(near[i>>1]+j*0.07)*span/12;
       const gap=i%2?arc:span-arc;
       const low=rounded((span-gap)*(0.5+((i+2*j)%5)*0.07));
       const high=rounded(low+gap),reverse=(i+j)%2;
       const ax=reverse?high:low,bx=reverse?low:high;
       const coupled=kind==='alias'||(kind==='probe'&&j===0);
       const ay=coupled?ax:rounded((i%5)*0.25-j*0.45);
       // Reassign heights in later panels so an accidental correlation
       // with x in the design cannot stand in for a stable dependence.
       const h=(heights[(i+[0,0,5,11][j])%16]+0.05*j)*(wrap?period/12:2);
       const by=coupled?bx:rounded(ay+((i+j)%3===0?-h:h));
       const dx=Math.abs(ax-bx),dy=Math.abs(ay-by),short=Math.min(dx,span-dx);
       const arcResponse=0.96-1.44*short/span;
       const y={
         constant:0.5,cut:dx>9?0.2:0.8,x:0.96-0.04*dx,y:0.96-0.07*dy,
         plane:0.96-0.04*Math.hypot(dx,dy),taxi:0.96-0.03*(dx+dy),
         circle:arcResponse,cylinder:0.96-1.08*Math.hypot(short,dy)/span,
         alias:0.96-0.04*dx,probe:0.96-0.04*dx,drift:j===3?1-arcResponse:arcResponse
       }[kind];
       const id='R'+String(rows.length+1).padStart(2,'0');
       rows.push({id,phase,source:'Pair'+id,ax,ay,bx,by,y:rounded(y)})
     }
   }
   return rows
 }
 return Object.freeze({limits,kinds,recipe,complexity,distance,predict,formula,explain,score,fit,sample})
})();

// A reversible sign calculus for paired measurements. Geometry contains the
// whole model. Labels are redundant and must agree in the exchange profile.
const Glyph16=(()=>{
 'use strict';
 const need=(ok,msg)=>{if(!ok)throw Error(msg||'Invalid Pari 0.16 distance sign.')};
 const kinds=['constant','x','y','cut','plane','taxi','circle','cylinder'];
 const names=['Fixed','Horizontal','Vertical','Two bands','Straight line','Grid path','Shortest arc','Wrapped plane'];
 const number=n=>n.toFixed(8).replace(/0+$/,'').replace(/\.$/,'');
 const ok=n=>Number.isFinite(n)&&!Object.is(n,-0)&&Math.abs(n)<=99999&&+number(n)===n;
 function valid(m){
   need(m&&typeof m==='object'&&!Array.isArray(m)&&Object.keys(m).length===5&&
     ['kind','a','b','cut','period'].every(k=>Object.hasOwn(m,k)),'Supply kind, a, b, cut and period.');
   const {kind:k,a,b,period:p,cut:c}=m;
   need(kinds.includes(k)&&ok(a)&&ok(b)&&!(k==='constant'&&b!==0),'Check the distance family and the two coefficients.');
   need(k==='cut'?ok(c)&&c>=0&&c<2000:c===null,'Only a gate takes a cut from 0 up to but excluding 2000.');
   need(k==='circle'||k==='cylinder'?Number.isInteger(p)&&p>=4&&p<=24:p===null,'Only a loop takes a period from 4 to 24.');
 }
 function expr(m){
   const {kind:k,period:p,cut:c}=m;
   const x=p===null?'gap(x)':'loop(x,'+p+')';
   if(k==='constant')return '0';
   if(k==='cut')return 'above('+x+','+number(c)+')';
   if(k==='x'||k==='circle')return x;
   if(k==='y')return 'gap(y)';
   return (k==='taxi'?'L1':'L2')+'('+x+',gap(y))'
 }
 function words(m){
   return 'distance = '+expr(m)+'\nstrength = clip('+number(m.a)+(m.b<0?' - ':' + ')+number(Math.abs(m.b))+' * distance,0,1)'
 }
 function readText(input){
   need(typeof input==='string'&&input.length<=512);
   const s=input.trim().replace(/\r\n/g,'\n');
   const parts=/^distance = ([^\n]+)\nstrength = clip\((-?[0-9.]+) ([+-]) ([0-9.]+) \* distance,0,1\)$/.exec(s);
   need(parts,'Use distance and strength on two lines with canonical decimals.');
   const [,d,v,op,w]=parts;
   let kind,period=null,cut=null;
   if(d==='0')kind='constant';
   else if(d==='gap(x)')kind='x';
   else if(d==='gap(y)')kind='y';
   else if(d==='L2(gap(x),gap(y))')kind='plane';
   else if(d==='L1(gap(x),gap(y))')kind='taxi';
   else if(d.startsWith('above(gap(x),')){kind='cut';cut=Number(d.slice(13,-1))}
   else {
     const loop=/loop\(x,(\d+)\)/.exec(d);need(loop);
     period=+loop[1];kind=d.startsWith('L2')?'cylinder':'circle'
   }
   const m={kind,a:+v,b:op==='-'?-Number(w):Number(w),cut,period};
   valid(m);need(words(m)===s,'The distance formula or coefficient format is not canonical.');return m
 }
 const ink='#113e36',green='#006751',mint='#bceacb',pale='#e4f0ea',paper='#fbfaf5',grey='#4a685e',stroke='#bdcec4',teal='#026b73',rust='#a1441e';
 const sans='DejaVu Sans, sans-serif',mono='DejaVu Sans Mono, monospace';
 const text=(x,y,s,size,c=ink,anchor='start',font=sans,weight='normal',sp=0)=>'<text x="'+x+'" y="'+y+'" font-family="'+font+'" font-size="'+size+'" font-weight="'+weight+'" text-anchor="'+anchor+'" fill="'+c+'" letter-spacing="'+sp+'">'+s+'</text>';
 const cap=(x,y,s,c=green,center=false)=>text(x,y,s,12,c,center?'middle':'start',sans,'bold',1.2);
 const rect=(x,y,w,h,c,r=0,line='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" stroke="'+line+'" fill="'+c+'"/>';
 const disk=(x,y,r,c,line='none',w=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+line+'" stroke-width="'+w+'"/>';
 const path=(d,c,w=2,extra='')=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"'+extra+'/>';
 const dash=d=>path(d,'#92b2a6',2,' stroke-dasharray="4 6"');
 const point=(x,y)=>disk(x,y,8,'white',ink,4);
 function loop(p,rise){
   // Each radial stroke is one unit of period. With a second dimension
   // the ring is projected and lifted. Keep its tally on the unobscured
   // front rim for legibility, without implying a second period.
   let ticks='';
   for(let i=0;i<p;i++)ticks+=path('M 0 -91 V -102',green,3.25,' transform="rotate('+Number((rise?90+180*(i+0.5)/p:360*i/p).toFixed(5))+')"');
   const rail=disk(0,0,75,'none','#91b9ac',4);
   const arc=path('M -53 -53 A 75 75 0 0 1 53 -53',rise?teal:rust,rise?6:8);
   if(!rise)return '<g transform="translate(146 167)">'+rail+arc+ticks+'</g>'+point(93,114)+point(199,114)+
     cap(146,163,'PERIOD',grey,true)+text(146,192,p,25,ink,'middle',mono,'bold');
   const ring=(y,v)=>'<g transform="translate(146 '+y+') scale(1 0.4)">'+rail+v+'</g>';
   return dash('M 71 124 V 214 M 221 124 V 214')+ring(124,'')+ring(214,arc+ticks)+
     path('M 199 193 V 103',teal,4)+path('M 93 193 C 122 150 170 110 199 103',rust,7)+
     point(93,193)+point(199,103)+text(231,155,'y',17,teal,'start',mono,'bold')+
     text(146,225,'P = '+p,16,ink,'middle',mono,'bold')
 }
 function sign(m){
   const {period:p,cut:c,kind:k}=m;
   let s='',caption;
   if(p!==null){
     s=loop(p,k==='cylinder');
     caption=k==='circle'?'Shorter way around x':'Short arc and rise in y'
   }else if(k==='constant'){
     s=disk(146,168,48,pale)+disk(146,168,18,'white',green,5)+disk(146,168,6,rust);
     caption='Distance is always zero'
   }else if(k==='x'||k==='cut'){
     s=path('M 64 168 H 228',rust,7)+point(64,168)+point(228,168);
     if(c!==null)s+=rect(135,122,22,92,paper)+path('M 140 126 V 210 M 152 126 V 210',teal,4)+
       text(100,143,'0',19,ink,'middle',mono,'bold')+text(192,143,'1',19,ink,'middle',mono,'bold');
     caption=c!==null?'1 if the x gap exceeds the cut':'Absolute gap in x'
   }else if(k==='y'){
     s=path('M 146 100 V 236',rust,7)+point(146,100)+point(146,236);
     caption='Absolute gap in y'
   }else{
     const taxi=k==='taxi';
     s=dash('M 67 103 H 225 V 231 H 67 Z')+
       path('M 67 231 H 225 V 103',taxi?rust:teal,taxi?7:3)+
       (taxi?'':path('M 67 231 L 225 103',rust,7))+point(67,231)+point(225,103)+
       text(146,254,'x',17,teal,'middle',mono,'bold')+text(239,172,'y',17,teal,'start',mono,'bold');
     caption=taxi?'Sum of the two gaps':'Length of the diagonal'
   }
   return s+text(146,291,caption,15,ink,'middle')
 }
 // A digit is a peg on a vertical track. The decimal gap lies between
 // tracks five and six. The direction of the triangle carries the sign.
 const xpos=i=>501+23*i+(i<5?0:13);
 function strip(v,label,base,color){
   const digits=Math.abs(v).toFixed(8).replace('.','').padStart(13,'0');
   let s=cap(318,base-23,label,color)+text(318,base+4,number(v),16,ink,'start',mono,'bold');
   s+='<polygon points="'+(v<0?'470,'+(base-23)+' 484,'+(base-23)+' 477,'+(base-10):'470,'+(base-10)+' 484,'+(base-10)+' 477,'+(base-23))+'" fill="'+color+'"/>';
   let rails='',trace='',pegs='';
   for(let i=0;i<13;i++){
     const x=xpos(i),d=Number(digits[i]),y=base-4*d;
     rails+=path('M '+x+' '+(base-36)+' V '+base,'#d4e2db',2);
     trace+=(i?' L ':'M ')+x+' '+y;
     pegs+=disk(x,y,4,color)+text(x,base+20,d,14,grey,'middle',mono)
   }
   return s+rails+path(trace,color,1.6)+pegs+text(611,base+20,'.',17,ink,'middle',mono,'bold')
 }
 function draw(m){
   let s='<svg xmlns="http://www.w3.org/2000/svg" width="820" height="320" viewBox="0 0 820 320" role="img" aria-label="Distance and measured strength">';
   s+=rect(1,1,818,318,paper,16,stroke)+rect(1,1,818,59,ink,15)+rect(1,31,818,29,ink)+
      rect(292,60,1,259,stroke)+cap(19,36,'DISTANCE',mint)+text(112,38,names[kinds.indexOf(m.kind)],18,'white','start',sans,'bold')+
      cap(317,36,'STRENGTH',mint)+text(794,38,'clip(a + b × distance, 0, 1)',19,'white','end',mono);
   const cut=m.cut!==null;
   s+=sign(m)+strip(m.a,'a   /   OFFSET',cut?114:134,green)+rect(316,cut?150:178,484,1,stroke)+
      strip(m.b,'b   /   SLOPE',cut?192:240,rust);
   if(cut)s+=rect(316,227,484,1,stroke)+strip(m.cut,'CUT',270,teal);
   else s+=text(319,294,'Triangle gives sign. Dot height gives each digit from 0 to 9.',15,grey);
   return s+'</svg>'
 }
 function write(m){valid(m);return {text:words(m),svg:draw(m)}}
 // This extraction step reads positions alone, even without text elements.
 // It does not authorise an input file for display. Use readSVG for imports.
 function readGeometry(input){
   need(typeof input==='string'&&input.length<=40000);
   const s=input.replace(/<text\b[^>]*>[^<]*<\/text>/g,'');
   const ticks=(s.match(/d="M 0 -91 V -102"/g)||[]).length;
   const has=d=>s.includes('d="'+d+'"');
   const k=ticks?(s.includes('scale(1 0.4)')?'cylinder':'circle'):
     has('M 140 126 V 210 M 152 126 V 210')?'cut':
     has('M 64 168 H 228')?'x':has('M 146 100 V 236')?'y':
     has('M 67 231 L 225 103')?'plane':has('M 67 231 H 225 V 103')?'taxi':
     s.includes('cx="146" cy="168" r="18"')?'constant':null;
   const dots=Array.from(s.matchAll(/<circle cx="(\d+)" cy="(\d+)" r="4"/g),p=>[+p[1],+p[2]]);
   const signs=Array.from(s.matchAll(/<polygon points="470,(\d+) 484,(\d+) 477,(\d+)"/g),p=>[+p[1],+p[2],+p[3]]);
   need(signs.length===(k==='cut'?3:2)&&dots.length===13*signs.length);
   const value=base=>{
     const sign=signs.filter(([a,b,c])=>a===b&&Math.min(a,c)===base-23&&Math.max(a,c)===base-10);
     need(sign.length===1);
     const places=dots.filter(([x,y])=>base-36<=y&&y<=base).sort((a,b)=>a[0]-b[0]);
     need(places.length===13);
     let digits='';
     for(let i=0;i<13;i++){
       const [x,y]=places[i];need(x===xpos(i)&&(base-y)%4===0);
       digits+=(base-y)/4
     }
     return Number(digits.slice(0,5)+'.'+digits.slice(5))*(sign[0][0]<sign[0][2]?-1:1)
   };
   const gate=k==='cut';
   const result={kind:k,a:value(gate?114:134),b:value(gate?192:240),cut:gate?value(270):null,period:ticks||null};
   valid(result);return result
 }
 function readSVG(input){
   need(typeof input==='string'&&input.length<=40000);
   const s=input.trim(),m=readGeometry(s);
   need(draw(m)===s,'Geometry, labels or SVG structure differ from the canonical sign.');
   return m
 }
 return Object.freeze({write,readText,readSVG,readGeometry})
})();

// Finite ontology experiment. Learn projections on sets of receipts, then
// translate only the symbols actually sent. No row order or hidden row keys.
const Roles16=(()=>{
 'use strict';
 const columns=['source','target','level','time','id'];
 const stages=['study','choose','check','repeat'];
 const questions={
  stations:['source'],strength:['source','level'],link:['source','target','level'],
  timeline:['source','target','time','level'],count:['source','target'],activity:['source']
 };
 // Declared alignment and word order. The choice of slots is learned.
 const words={
  A:{source:'sender',target:'receiver',level:'strength',time:'tick',id:'receipt'},
  B:{id:'occurrence',time:'when',level:'reading',target:'to',source:'from'},
  shared:Object.fromEntries(columns.map(k=>[k,k]))
 };
 const failUnless=(ok,msg)=>{if(!ok)throw Error(msg)};
 const own=(obj,k)=>Object.prototype.hasOwnProperty.call(obj,k);
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>own(x,k));
 const name=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,32}$/.test(x);
 function valid(k,v){
  return k==='time'?Number.isSafeInteger(v)&&v>=0:k==='level'?Number.isFinite(v)&&v>=0&&v<=1:name(v)
 }
 function validate(rows){
  failUnless(Array.isArray(rows)&&rows.length>=1&&rows.length<=512,'Supply 1 to 512 receipt rows.');
  const seen=new Set();
  for(const r of rows){
   failUnless(shape(r,[...columns,'phase'])&&stages.includes(r.phase)&&columns.every(k=>valid(k,r[k])),'Invalid receipt. Use a nonnegative integer time, a level in [0,1] and simple identifiers.');
   failUnless(!seen.has(r.id),'Each receipt requires a distinct id.');
   seen.add(r.id)
  }
 }
 function know(goal){
  failUnless(typeof goal==='string'&&own(questions,goal),'Unknown receipt question.')
 }
 function schema(agent,fields){
  failUnless(typeof agent==='string'&&own(words,agent),'Unknown agent.');
  failUnless(Array.isArray(fields)&&fields.length>0&&fields.length<=columns.length&&new Set(fields).size===fields.length&&Array.from(fields).every(k=>columns.includes(k)),'Invalid or repeated slot.');
  const keys=Object.keys(words[agent]).filter(k=>fields.includes(k));
  return {keys,terms:keys.map(k=>words[agent][k])}
 }
 function role(f){
  if(f.includes('time')||f.includes('id'))return 'event';
  if(f.includes('source')&&f.includes('target'))return 'relation';
  if(f.includes('level'))return 'property';
  return 'object'
 }
 const subset=(small,big)=>small.every(k=>big.includes(k));
 const tuple=(r,keys)=>keys.map(k=>r[k]);
 function compare(a,b){
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]<b[i]?-1:1;
  return 0
 }
 function setOf(rows,keys){
  const m=new Map();
  for(const row of rows){
   const xs=tuple(row,keys);
   m.set(JSON.stringify(xs),xs)
  }
  return [...m.values()].sort(compare)
 }
 function write(rows,agent,fields){
  const {keys,terms}=schema(agent,fields);
  return {agent,terms,facts:setOf(rows,keys)}
 }
 function encode(rows,agent,fields){
  validate(rows);
  failUnless(rows.every(r=>r.phase===rows[0].phase),'Use one observation window per message.');
  return write(rows,agent,fields)
 }
 // Only the declared columns and their values go onto the wire. A canonical
 // set prevents duplicates or ordering from leaking multiplicity.
 function read(packet){
  failUnless(shape(packet,['agent','terms','facts']),'Invalid receipt message.');
  const {agent,terms,facts}=packet;
  failUnless(typeof agent==='string'&&own(words,agent)&&Array.isArray(terms)&&terms.length>0&&terms.length<=5,'Unknown vocabulary.');
  const keys=Object.keys(words[agent]).filter(k=>terms.includes(words[agent][k]));
  failUnless(same(keys.map(k=>words[agent][k]),terms),'Invalid or unordered terms.');
  failUnless(Array.isArray(facts)&&facts.length>0&&facts.length<=512,'Invalid facts.');
  const rows=[],ids=new Set();
  for(const xs of facts){
   failUnless(Array.isArray(xs)&&xs.length===keys.length&&keys.every((k,i)=>valid(k,xs[i])),'Invalid local tuple.');
   const r=Object.fromEntries(keys.map((k,i)=>[k,xs[i]]));
   if(keys.includes('id')){
    failUnless(!ids.has(r.id),'Conflicting receipt id.');
    ids.add(r.id)
   }
   rows.push(r)
  }
  failUnless(same(facts,setOf(rows,keys)),'Facts must be a sorted set.');
  return {keys,rows}
 }
 function translate(packet,to,fields){
  const {keys,rows}=read(packet);
  schema(to,fields);
  const missing=fields.filter(k=>!keys.includes(k)),dropped=keys.filter(k=>!fields.includes(k));
  const retained=columns.filter(k=>keys.includes(k)&&fields.includes(k));
  return {status:missing.length?'abstain':dropped.length?'projection':'exact',
   missing,dropped,retained,common:retained.length?write(rows,'shared',retained):null,
   packet:missing.length?null:write(rows,to,fields)}
 }
 // Counting a projected set assumes that the retained tuple distinguishes
 // receipts. This is exactly the premise the two later windows can falsify.
 function query(rows,goal){
  const keys=questions[goal];
  if(goal==='count'||goal==='activity'){
   const counts=new Map();
   for(const r of rows){
    const xs=tuple(r,keys),key=JSON.stringify(xs);
    if(!counts.has(key))counts.set(key,[...xs,0]);
    counts.get(key)[keys.length]++
   }
   return [...counts.values()].sort(compare)
  }
  const values=setOf(rows,keys);
  return goal==='timeline'?values.sort((a,b)=>a[2]-b[2]||compare(a,b)):values
 }
 function answer(packet,goal){
  know(goal);
  const {keys,rows}=read(packet);
  return subset(questions[goal],keys)?query(rows,goal):null
 }
 function collision(rows,fields,missing){
  const prior=new Map();
  for(const r of rows){
   const key=JSON.stringify(tuple(r,fields));
   if(prior.has(key)){
    const first=prior.get(key),field=missing.find(k=>first[k]!==r[k]);
    if(field)return {kind:'observed',field,first,second:r}
   }else prior.set(key,r)
  }
  return null
 }
 // In the absence of an observed collision, exhibit two possible single-row
 // worlds that agree on every sent fact. They do not coexist in the ledger.
 function witness(batches,fields,missing){
  if(!missing.length)return null;
  for(const rows of batches){
   const found=collision(rows,fields,missing);
   if(found)return found
  }
  const first=batches[0][0],field=missing[0],second={...first};
  second[field]=field==='time'||field==='level'?(first[field]===0?1:0):(first[field]==='X'?'Y':'X');
  return {kind:'constructed',field,first,second}
 }
 function assess(rows,packet,goal,fields){
  const expected=query(rows,goal),actual=answer(packet,goal),ok=same(expected,actual);
  return {phase:rows[0].phase,ok,expected,actual,witness:ok?null:collision(rows,fields,['id'])}
 }
 const alternatives=Array.from({length:31},(_,i)=>({mask:i+1,fields:columns.filter((k,j)=>(i+1)&(1<<j))}))
  .sort((a,b)=>a.fields.length-b.fields.length||a.mask-b.mask);
 function fit(agent,goal,development){
  const trials=alternatives.map(({fields})=>{
   const missing=questions[goal].filter(k=>!fields.includes(k));
   const [study,choose]=development.map(rows=>!missing.length&&same(query(rows,goal),answer(write(rows,agent,fields),goal)));
   return {fields:fields.slice(),category:role(fields),missing,study,choose}
  });
  // All five fields always suffice because receipt identifiers are unique.
  const winners=trials.filter(t=>t.study&&t.choose),fields=winners[0].fields;
  return {name:agent,goal,category:role(fields),fields,terms:schema(agent,fields).terms,
   ties:winners.filter(t=>t.fields.length===fields.length).map(t=>t.fields),trials}
 }
 function direct(source,target,tests){
  const checks=tests.map(rows=>{
   const sent=write(rows,source.name,source.fields);
   const t=translate(sent,target.name,target.fields);
   const ok=t.packet!==null&&same(t.packet,write(rows,target.name,target.fields));
   return {phase:rows[0].phase,sent,...t,ok}
  });
  const {status,missing,dropped,retained}=checks[0];
  return {from:source.name,to:target.name,status,missing,dropped,retained,checks,
   witness:witness(tests,source.fields,missing)}
 }
 function run(rows,goals){
  validate(rows);
  failUnless(Array.isArray(goals)&&goals.length===2,'Choose two questions.');
  know(goals[0]);know(goals[1]);
  const batches=stages.map(p=>rows.filter(r=>r.phase===p).map(r=>({
   id:r.id,phase:p,source:r.source,target:r.target,time:r.time,level:r.level
  })).sort((a,b)=>compare([a.id],[b.id])));
  failUnless(batches.every(b=>b.length),'Each of study, choose, check and repeat needs observations.');
  const study={candidates:alternatives.length,...Object.fromEntries(stages.map((p,i)=>[p,batches[i].length]))};
  const plans=goals.map((g,i)=>fit(i?'B':'A',g,batches.slice(0,2)));
  // Negotiate before testing. The union is the unique least schema supporting
  // projection into both frozen proposals with no external dictionaries of facts.
  const fields=columns.filter(k=>plans.some(p=>p.fields.includes(k)));
  const tests=batches.slice(2);
  const agents=plans.map(plan=>{
   const checks=tests.map(rs=>assess(rs,write(rs,plan.name,plan.fields),plan.goal,plan.fields));
   return {...plan,checks,passed:checks.every(c=>c.ok)}
  });
  const translations=[direct(agents[0],agents[1],tests),direct(agents[1],agents[0],tests)];
  const checks=tests.map(rs=>{
   const sent=write(rs,'shared',fields);
   const recipients=agents.map(p=>{
    const local=translate(sent,p.name,p.fields).packet;
    return {name:p.name,local,reproduced:same(local,write(rs,p.name,p.fields)),...assess(rs,local,p.goal,p.fields)}
   });
   const reproduced=recipients.every(r=>r.reproduced);
   return {phase:rs[0].phase,sent,recipients,reproduced,ok:reproduced&&recipients.every(r=>r.ok),
    witness:(recipients.find(r=>!r.ok)||{}).witness||null}
  });
  const agreement={fields,category:role(fields),checks,passed:checks.every(c=>c.ok),
   dropped:columns.filter(k=>!fields.includes(k)),reproduced:checks.every(c=>c.reproduced)};
  const passed=agreement.passed&&agents.every(p=>p.passed);
  return {status:passed?'pass':'abstain',rows:batches.flat(),goals:goals.slice(),study,agents,translations,agreement}
 }
 function example(mode='mixed'){
  const control=['object','attribute','relation','event'].includes(mode);
  failUnless(control||['mixed','aligned','property','time','drift'].includes(mode),'Unknown category exercise.');
  const goals=control?['activity','stations']:mode==='property'?['stations','strength']:[mode==='time'?'timeline':'link','count'];
  const rows=[];
  stages.forEach((phase,i)=>{
   const [x,y,z]=['Oak','Bay','Fir'].map(k=>k+(i+1));
   const add=(source,target,time,level)=>rows.push({id:'R'+(100+rows.length),phase,source,target,time:10*i+time,level});
   add(x,y,1,.25);
   add(y,z,2,.5);
   add(z,x,3,.75);
   if(control){
    if(mode!=='object')add(x,mode==='relation'?z:y,1,mode==='attribute' ? .75 : .25)
   }else{
    add(x,z,2,.5);
    if(mode!=='drift'||i>=2){
     add(x,y,1,mode==='aligned' ? .75 : .25);
     add(y,z,3,.75)
    }
   }
  });
  return {rows,goals}
 }
 function demo(mode){const {rows,goals}=example(mode);return run(rows,goals)}
 function verify(report){
  try{return same(run(report.rows,report.goals),report)}catch(e){return false}
 }
 return Object.freeze({run,example,demo,encode,translate,answer,verify})
})();

// Preference induction. All components are costs. The only target used by
// this module is an independently supplied left/right comparison.
const Aim16=(()=>{
 'use strict';
 const phases=['study','choose','check','repeat'],need=(b,s)=>{if(!b)throw Error(s)};
 const header='id,phase,source,context,left_explain,left_size,left_bytes_cost,left_residuals,right_explain,right_size,right_bytes_cost,right_residuals,prefer';
 const token=/^[A-Za-z][A-Za-z0-9_-]{0,39}$/;
 const avg=xs=>xs.reduce((s,x)=>s+x,0)/xs.length,round=x=>Math.round(x*1e8)/1e8||0;
 const references=Object.freeze(['Contrast error','Mean absolute error','Description cost','Message cost']);
 const rel=(s,x)=>s==='abs'?Math.abs(x):Math.max(0,s==='shortfall'?x:-x);
 const features=[null];
 for(const reduce of ['max','mean'])for(const sign of ['abs','shortfall','excess'])for(const floor of [0,20,40]){
   if(reduce==='mean'&&floor===0&&sign==='abs')continue;
   features.push({reduce,sign,floor,formula:reduce+'('+(floor?'positive('+sign+'(r) − '+floor+')':sign+'(r)')+')'})
 }
 function extra(f,residuals){
   if(!f)return 0;
   const z=residuals.map(r=>Math.max(0,rel(f.sign,r)-f.floor));
   return f.reduce==='max'?Math.max(...z):avg(z)
 }
 const shares=[];
 // Integer simplex, including the original family as the face w[4] = 0.
 function emit(w,left){if(w.length===4){shares.push(w.concat(left));return}for(let x=0;x<=left;x++)emit(w.concat(x),left-x)}
 emit([],4);
 const space=features.flatMap((f,i)=>shares.filter(w=>!!w[4]===!!i).map(w=>({id:'P'+i+'-'+w.join(''),feature:f,idx:i,weights:w,parts:w.filter(Boolean).length+(f?1+(f.floor>0):0)})));
 const vector=o=>[o.e,avg(o.r.map(Math.abs)),o.s,o.c];
 function score(rule,offer){
   const v=vector(offer).concat(extra(rule.feature,offer.r));
   return round(v.reduce((n,x,j)=>n+x*rule.weights[j],0)/4)
 }
 function decision(rule,r){const gap=score(rule,r.left)-score(rule,r.right);return gap===0?'tie':gap<0?'L':'R'}
 const fnum=x=>{need(/^-?(?:0|[1-9]\d*)(?:\.\d{1,8})?$/.test(x),'Use plain decimal costs and residuals with at most eight decimal places.');return Number(x)};
 function parse(csv){
   need(typeof csv==='string'&&csv.length<=600000,'Limit the preference file to 600,000 characters.');
   let [h,...lines]=csv.trim().split(/\r?\n/);
   need(h===header&&lines.length>0&&lines.length<=512,'Use the supplied preference header and up to 512 comparison rows.');
   const ids=new Set(),sources=new Map(),pairs=new Set(),context=lines[0].split(',')[3];
   function opt([e,s,c,rr]){
     const r=rr.split('|').map(fnum);e=fnum(e);s=fnum(s);c=fnum(c);
     need(r.length<=512&&r.every(x=>Math.abs(x)<=100)&&[e,s,c].every(x=>0<=x&&x<=100),'Costs range from 0 to 100. Give up to 512 signed residuals from −100 to 100.');
     return {e,s,c,r}
   }
   const rows=lines.map(line=>{
     const z=line.split(','),[id,phase,source,k]=z,prefer=z[12];
     need(z.length===13&&[id,source,k].every(x=>token.test(x))&&k===context&&phases.includes(phase)&&['L','R'].includes(prefer),'Each row needs 13 fields, plain identifiers, one common context and a choice L or R.');
     need(!ids.has(id)&&(!sources.has(source)||sources.get(source)===phase),'Repeated preference ID or a source reused across panels.');
     ids.add(id);sources.set(source,phase);
     const left=opt(z.slice(4,8)),right=opt(z.slice(8,12));
     need(left.r.length===right.r.length,'Each pair needs equally many residuals on the two sides.');
     const canon=o=>JSON.stringify([o.e,o.s,o.c,o.r.slice().sort((a,b)=>a-b)]);
     const pair=[canon(left),canon(right)].sort();
     need(pair[0]!==pair[1]&&!pairs.has(pair.join('/')),'Use distinct offers and unique comparisons, including reversals.');
     pairs.add(pair.join('/'));return {id,phase,source,context,left,right,prefer}
   });
   const complete=rows.some(r=>r.phase==='check'||r.phase==='repeat');
   for(const ph of phases.slice(0,complete?4:2))need(rows.filter(r=>r.phase===ph).length>=8,'Each preference panel needs at least eight decisions.');
   return rows
 }
 function csv(rows){
   const fixed=x=>String(x).includes('e')?x.toFixed(8):x;
   const offer=o=>[fixed(o.e),fixed(o.s),fixed(o.c),o.r.map(fixed).join('|')];
   return [header,...rows.map(r=>[r.id,r.phase,r.source,r.context,...offer(r.left),...offer(r.right),r.prefer].join(','))].join('\n')
 }
 function points(rule,rows){return rows.reduce((n,row)=>n+(decision(rule,row)===row.prefer),0)}
 function fit(study,choose){
   need(study.length&&choose.length&&study.every(x=>x.phase==='study')&&choose.every(x=>x.phase==='choose'),'Priority selection uses study and choice decisions only.');
   const by=rows=>rows.map(r=>{
     const v=[r.left,r.right].map(o=>vector(o).concat(features.map(f=>extra(f,o.r))));
     return r.prefer==='L'?v:v.reverse()
   });
   const a=by(study),b=by(choose);
   function hits({idx,weights:w},data){
     const cost=x=>round((x[0]*w[0]+x[1]*w[1]+x[2]*w[2]+x[3]*w[3]+x[4+idx]*w[4])/4);
     return data.reduce((s,x)=>s+(cost(x[0])<cost(x[1])),0)
   }
   const sort=(x,y)=>y.study-x.study||y.choose-x.choose||x.parts-y.parts||(x.id<y.id?-1:1);
   const ranked=space.map(t=>({...t,study:hits(t,a),choose:hits(t,b)})).sort(sort);
   const base=ranked.find(t=>!t.feature),winner=ranked[0];
   const ties=ranked.filter(x=>x.study===winner.study&&x.choose===winner.choose&&x.parts===winner.parts).map(x=>x.id);
   const witness=study.find(x=>vector(x.left).every((n,j)=>n===vector(x.right)[j])&&decision(winner,x)===x.prefer);
   return JSON.parse(JSON.stringify({winner,base,ties,witness:witness||null,ranked}))
 }
 // Charge no points for an unanswered probe. Prefer two opposite strict
 // predictions over a difference that consists only of a tie.
 function challenge(one,two){
   const grid=[-80,-60,-45,-35,-30,-25,-15,0,15,25,30,35,45,60,80];
   const offers=[];
   for(const i of grid)for(const j of [0,-15,15])offers.push({e:25,s:25,c:25,r:[i,j,0]});
   for(const k of ['e','s','c'])for(const a of [5,45,75])offers.push({e:25,s:25,c:25,r:[15,0,0],[k]:a});
   let best=null;
   for(const [i,left] of offers.entries())for(const right of offers.slice(i+1)){
     const a=score(one,left)-score(one,right),b=score(two,left)-score(two,right);
     if(a*b>=0)continue;
     const margin=Math.min(Math.abs(a),Math.abs(b));
     if(!best||margin>best.margin)best={left,right,margin,first:one.id,second:two.id,firstChoice:a<0?'L':'R',secondChoice:b<0?'L':'R'}
   }
   return best
 }
 function run(s){
   const rows=parse(s),sets=phases.map(k=>rows.filter(x=>x.phase===k));
   const {winner,base,ties,witness,ranked}=fit(sets[0],sets[1]);
   const probe=ties.length>1?challenge(winner,ranked[1]):null;
   const panels=sets.filter(x=>x.length).map((a,i)=>({phase:phases[i],n:a.length,base:points(base,a),hit:points(winner,a)}));
   const reasons=[];
   if(panels.length<4)reasons.push('Awaiting independent check and repeat decisions.');
   if(ties.length>1)reasons.push('Equally simple priority rules tie on both early panels.');
   if(panels.some(t=>t.hit<0.8*t.n))reasons.push('Agreement is below 80% in at least one panel.');
   if(winner.feature&&panels.slice(2).some(t=>t.hit<t.base+2))reasons.push('The extra criterion must add at least two correct choices on each later panel.');
   return JSON.parse(JSON.stringify({context:rows[0].context,winner,base,ties,probe,panels,witness,ranked,reasons,passed:!reasons.length,
     decisions:rows.map(r=>({id:r.id,phase:r.phase,preferred:r.prefer,base:decision(base,r),predicted:decision(winner,r),left:score(winner,r.left),right:score(winner,r.right)}))}))
 }
 // Simulated raters. No call to the search or the evaluator. Observed preferences
 // below are a designed benchmark, never a claim about human or ethical priorities.
 function sample(context='Watch'){
   need(['Survey','Relay','Watch','Archive','Reversal','Floor'].includes(context),'Unknown simulated context.');
   let seed=491,rows=[];
   const draw=n=>{seed=seed*16807%2147483647;return seed%n};
   const offer=()=>({e:draw(101),s:draw(101),c:draw(101),r:Array.from({length:5},()=>draw(191)-95)});
   for(const ph of phases){
     const shifted=context==='Reversal'&&ph==='repeat';
     const judge=o=>{
       const mean=o.r.reduce((s,x)=>s+Math.abs(x),0)/o.r.length;
       if(context==='Survey')return o.e+3*mean;
       if(context==='Relay')return mean+3*o.c;
       if(context==='Archive')return mean+2*o.s+o.c;
       if(context==='Floor')return mean+3*o.r.reduce((s,x)=>s+Math.max(0,-x-20),0)/o.r.length;
       return mean+3*Math.max(0,...o.r.map(x=>shifted?-x:x))
     };
     for(let i=0;i<(ph==='study'?80:ph==='choose'?48:32);){
       const left=offer(),right=offer();
       if(i%4===0&&!['Relay','Survey','Archive'].includes(context)){
         left.r=[50+draw(46),-draw(41),draw(6),-draw(16),draw(20)];
         Object.assign(right,left,{r:left.r.map(x=>-x)});
         if(draw(2))[left.r,right.r]=[right.r,left.r]
       }
       const d=judge(left)-judge(right);if(Math.abs(d)<.01)continue;
       const id='D'+(rows.length+1);
       rows.push({id,phase:ph,source:'Rater'+id,context,left,right,prefer:d<0?'L':'R'});i++
     }
   }
   return csv(rows)
 }
 return Object.freeze({sample,csv,parse,run,fit,score,decision,extra,vector,references,header})
})();

// Three experiments with separate targets. Preparation is deliberately unable
// to inspect late strengths or late choices. Receipt trials are independent.
const Frame16=(()=>{
 'use strict';
 const M=Metric16,G=Glyph16,A=Aim16,R=Roles16;
 const format='Pari 0.16 primitives',header='id,phase,source,ax,ay,bx,by,strength',phases=['study','choose','check','repeat'];
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 const need=(b,s)=>{if(!b)throw Error(s)};
 const copy=x=>JSON.parse(JSON.stringify(x)),token=/^[A-Za-z][A-Za-z0-9_-]{0,39}$/;
 const early=r=>r.phase==='study'||r.phase==='choose',r8=x=>Math.round(x*1e8)/1e8||0;
 function csv(rows){return [header,...rows.map(r=>[r.id,r.phase,r.source,r.ax,r.ay,r.bx,r.by,r.y].map(n=>typeof n==='number'?String(r8(n)).includes('e')?n.toFixed(8):r8(n):n).join(','))].join('\n')}
 function parse(raw){
   need(typeof raw==='string'&&raw.length<=500000,'Limit measurements to 500,000 characters.');
   const [h,...lines]=raw.trim().split(/\r?\n/),ids=new Set(),sources=new Map();
   need(h===header&&lines.length>0&&lines.length<=2048,'Use the eight-column strength CSV with up to 2,048 rows.');
   const rows=lines.map(line=>{
     const [id,phase,source,...ns]=line.split(',');
     need(ns.length===5&&token.test(id)&&token.test(source)&&phases.includes(phase),'Check the identifiers, phase and column count in the strength CSV.');
     need(!ids.has(id)&&(!sources.has(source)||sources.get(source)===phase),'Repeated measurement ID or a source reused across panels.');
     ids.add(id);sources.set(source,phase);
     need(ns.every(s=>/^-?(?:0|[1-9]\d*)(?:\.\d{1,8})?$/.test(s)),'Use plain decimal coordinates and strengths with up to eight decimal places.');
     const [ax,ay,bx,by,y]=ns.map(Number);
     need(y>=0&&y<=1&&[ax,ay,bx,by].every(v=>Math.abs(v)<=1000),'Strength must lie within 0 and 1. Coordinates range from −1000 to 1000.');
     return {id,phase,source,ax,ay,bx,by,y}
   });
   const complete=rows.some(r=>!early(r));
   for(const p of phases.slice(0,complete?4:2)){
     const n=rows.filter(r=>r.phase===p).length;need(n>=4&&n<=512,'Use 4 to 512 measurements per panel.')
   }
   return rows
 }
 function read(form){
   need(typeof form==='string'&&form.length<50000,'Supply a compact declaration or a canonical distance sign.');
   const s=form.trim().replace(/\r\n/g,'\n');
   if(s.startsWith('<'))return G.readSVG(s);
   return G.readText(s.replace(/^distance = ([a-z]+)\n/,(_,word)=>'distance = '+Coin16.readWord(word).expression+'\n'))
 }
 function emit(model){
   const z=G.write(model);
   need([read(z.svg),G.readGeometry(z.svg),read(z.text)].every(x=>eq(G.write(x),z)),'Inconsistent generated sign.');
   return z
 }
 // Offer dimensions are in points. r is observed minus forecast.
 function describe(c,study,choose){
   const z=G.write(c.model).text;
   need(/^[\x00-\x7f]+$/.test(z),'Declaration requires a byte count outside ASCII.');
   const y=study.map(r=>M.predict(c.model,r)),sign=d=>Math.abs(d)<0.025?0:Math.sign(d);
   let errors=0,pairs=0;
   for(let j=1;j<y.length;j++)for(let i=0;i<j;i++){
     errors+=sign(y[i]-y[j])!==sign(study[i].y-study[j].y);pairs++
   }
   const offer={e:r8(100*errors/pairs),s:r8(c.complexity*100/7),c:Math.min(z.length,100),r:choose.map(r=>r8((r.y-M.predict(c.model,r))*100))};
   return {errors,pairs,bytes:z.length,offer}
 }
 function probe(a,b){
   if(!b)return null;
   let best=null;
   for(const bx of [0,1,2,3,4,5,6,7,8,9,10,11,12,14,18,22,24,25,30,40])for(const by of [0,1,3,5,8,12]){
     const input={ax:0,ay:0,bx,by},x=M.predict(a.model,input),y=M.predict(b.model,input),gap=Math.abs(x-y);
     if(gap>1e-7&&(!best||gap>best.gap))best={input,left:a.id,right:b.id,x,y,gap}
   }
   return best
 }
 function plan(rows,prefs){
   need(rows.every(early)&&prefs.every(early),'Freeze both searches before admitting any later panels.');
   const study=rows.filter(r=>r.phase==='study'),choose=rows.filter(r=>r.phase==='choose');
   const fit=M.fit(study),priority=A.fit(prefs.filter(r=>r.phase==='study'),prefs.filter(r=>r.phase==='choose'));
   const candidates=fit.candidates.map(c=>{
     const d=describe(c,study,choose);
     return {...c,...d,choose:M.score(c.model,choose),cost:A.score(priority.winner,d.offer)}
   });
   const rank=(x,y)=>x.complexity-y.complexity||Number(x.id.slice(1))-Number(y.id.slice(1));
   const ord=x=>Math.round(x.choose.mse*1e10);
   candidates.sort((x,y)=>ord(x)-ord(y)||rank(x,y));
   const winner=candidates[0],ranked=candidates.slice().sort((x,y)=>x.cost-y.cost||rank(x,y));
   const mean=candidates.find(x=>x.id==='M1');
   const admitted=ranked.filter(c=>c.choose.mse<mean.choose.mse-1e-10);
   const best=admitted[0]||mean;
   // Only a meaningful difference in forecasts warrants an identification warning.
   const ties=candidates.filter(x=>ord(x)===ord(winner)).map(c=>c.id);
   const test=ties.slice(1).map(id=>probe(winner,candidates.find(c=>c.id===id))).find(Boolean)||null;
   const rival=candidates.find(c=>!ties.includes(c.id))||candidates[1];
   return {candidates,splits:fit.splits,skipped:fit.skipped,selected:winner.id,unconstrained:ranked[0].id,eligible:admitted.map(c=>c.id),preferred:best.id,priorities:priority.winner,reference:priority.base,
     priorityTies:priority.ties,ties,test,contrast:probe(winner,rival)}
 }
 function run(input){
   need(input&&typeof input==='object'&&input.receipts&&eq(Object.keys(input).sort(),['measurements','preferences','receipts']),'Supply measurement CSV, preference CSV and the receipt experiment.');
   const rows=parse(input.measurements),prefs=A.parse(input.preferences),complete=rows.some(r=>!early(r));
   need(prefs.some(r=>!early(r))===complete,'Supply the same panels for measurements and choices.');
   const pre=plan(rows.filter(early),prefs.filter(early));
   const aim=A.run(input.preferences);
   need(eq(aim.winner,pre.priorities)&&eq(aim.base,pre.reference),'The priority selection changed.');
   const find=id=>pre.candidates.find(c=>c.id===id),chosen=find(pre.selected),preferred=find(pre.preferred),base=find('M1');
   function judge(c){
     const panels=complete?phases.slice(2).map(phase=>{
       const r=rows.filter(x=>x.phase===phase),score=M.score(c.model,r),control=M.score(base.model,r);
       return {phase,score,control,passed:score.mse<=control.mse+1e-10&&(c.id==='M1'||score.mse<control.mse-1e-10)}
     }):[];
     const reasons=[];
     if(!complete)reasons.push('Both later measurement panels are required.');
     if(panels.some(t=>!t.passed))reasons.push('This proposal did not improve on the study mean in both later panels.');
     if(c.id==='M1'&&panels.some(t=>t.score.mse>1e-10))reasons.push('Keep the mean only as a benchmark. The evidence does not establish a constant response.');
     return {id:c.id,panels,reasons,passed:!reasons.length}
   }
   const validity=judge(chosen),use=judge(preferred);
   if(pre.test){validity.reasons.push('Tied models disagree on a fresh input. Collect a separating observation.');validity.passed=false}
   if(!aim.passed)use.reasons.push('The priority rule is unconfirmed.');
   if(pre.test)use.reasons.push('The descriptive search has an unresolved tie.');
   if(!validity.passed&&!pre.test)use.reasons.push('The descriptive model is unconfirmed.');
   use.passed=use.reasons.length===0;
   const forms=emit(chosen.model),coin=Coin16.mint(chosen.model),roles=R.run(input.receipts.rows,input.receipts.goals);
   need(eq(Object.keys(input.receipts).sort(),['goals','rows']),'Receipt data need exactly rows and goals.');
   const wording=forms.text.replace('distance = '+coin.expression+'\n','distance = '+coin.word+'\n');
   need(G.write(read(wording)).text===forms.text,'The short name fails to expand into the full theory.');
   const saving=forms.text.length-wording.length;
   const usage={wording,saving,adopt:validity.passed&&saving>0,send:validity.passed&&saving>0?wording:forms.text};
   const scope=rows.map(r=>({id:r.id,phase:r.phase,measured:r.y,description:M.predict(chosen.model,r),preference:M.predict(preferred.model,r),rawX:find('M3')?M.predict(find('M3').model,r):null}));
   return {format,input:copy(input),complete,pre,aim,validity,use,forms,coin,usage,roles,scope}
 }
 function replay(raw){
   const x=typeof raw==='string'?JSON.parse(raw):raw;
   need(x&&x.format===format,'Use a Pari 0.16 primitives audit.');
   const z=run(x.input);need(eq(z,x),'Evidence, forecast or explanation differs on replay.');return z
 }
 function first(input){
   const part=(s)=>s.trim().split(/\r?\n/).filter((l,i)=>!i||['study','choose'].includes(l.split(',')[1])).join('\n');
   parse(input.measurements);A.parse(input.preferences);
   return run({...input,measurements:part(input.measurements),preferences:part(input.preferences)})
 }
 function extend(d,measurements,preferences){
   replay(d);need(!d.complete,'Open a two-panel plan before appending checks.');
   const append=(s,tail)=>{
     const h=s.split(/\r?\n/)[0],ls=tail.trim().split(/\r?\n/);
     if(ls[0]===h)ls.shift();
     need(ls.length&&ls.every(l=>['check','repeat'].includes(l.split(',')[1])),'Append only check and repeat rows.');
     return s.trim()+'\n'+ls.join('\n')
   };
   const result=run({measurements:append(d.input.measurements,measurements),preferences:append(d.input.preferences,preferences),receipts:d.input.receipts});
   need(result.complete&&eq(d.pre,result.pre),'The frozen plan must remain unchanged.');return result
 }
 return Object.freeze({format,header,run,replay,parse,csv,read,emit,first,extend})
})();

// Coin reusable names for distance operators, independent of response curves.
// A word and a joined stroke string are two realizations of one prefix tree.
// Final syllable checks accidental substitutions. It proves no authorship.
const Coin16=(()=>{
 'use strict';
 const need=(ok,msg)=>{if(!ok)throw Error(msg||'Invalid distance coin.')};
 const ink='#113e36',teal='#006f69',green='#087752',rust='#a14520',blue='#345589';
 const digit=['da','de','di','do','du','va','ve','vi','vo','vu'];
 const alphabet=['no','ta','ki','ru','ga','lo','ma','ra',...digit,'su'];
 // Each path starts at local (0, 0) and returns to the common baseline
 // at (48, 0). No letter, identifier or encoded word appears in the SVG.
 const pen={
   no:'h 8 a 16 16 0 1 0 32 0 a 16 16 0 1 0 -32 0 h 40',
   ta:'h 9 v -9 v 18 v -9 h 30 v -9 v 18 v -9 h 9',
   ki:'h 6 l 18 -20 h -8 h 16 h -8 v 40 h -8 h 16 h -8 l 18 -20 h 6',
   ru:'h 4 c 5 0 7 12 20 12 a 18 18 0 1 0 -18 -18 c 0 28 38 28 38 6 h 4',
   ga:'h 12 v -20 h 12 v 40 h 12 v -20 h 12',
   lo:'h 7 v 18 l 34 -36 v 18 h 7',
   ma:'h 7 v 18 h 17 v -36 h 17 v 18 h 7',
   ra:'h 15 l 9 -9 l 9 9 l -9 9 l -9 -9 h 33',
   su:'h 4 q 10 -24 20 0 q 10 24 20 0 h 4'
 };
 // Five possible heights, above for 0..4 and below for 5..9.
 digit.forEach((t,i)=>{const y=(10+7*(i%5))*(i<5?-1:1);pen[t]='h 5 l 19 '+y+' l 19 '+(-y)+' h 5'});
 const inverse=new Map(Object.entries(pen).map(([k,d])=>[d,k]));
 const check=seq=>alphabet[seq.reduce((s,t,i)=>s+(i+1)*alphabet.indexOf(t),0)%19];
 const literal=n=>Array.from(n.toFixed(8).replace(/0+$/,'').replace(/\.$/,''),d=>d==='.'?'ra':digit[+d]);
 function name(t){
   switch(t.op){
     case 'zero':return ['no'];
     case 'gap':return [t.axis==='x'?'ta':'ki'];
     case 'above':return ['ga',...name(t.x),...literal(t.cut)];
     case 'loop':return ['ru',...name(t.x),...literal(t.period)];
     case 'norm':return [t.metric==='L1'?'ma':'lo',...name(t.x),...name(t.y)];
     default:throw Error('No syllable for this measurement operator.')
   }
 }
 function sign(parts,w){
   const last=w-72;
   let s='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="96" viewBox="0 0 '+w+' 96" role="img" aria-label="Coined distance symbol">'+
     '<rect x="1" y="1" width="'+(w-2)+'" height="94" rx="15" fill="#fbfaf5" stroke="#c3d6cc"/>'+
     '<rect x="'+last+'" y="5" width="62" height="86" rx="9" fill="#e3ebe8"/>';
   for(let i=0;i<parts.length;i++){
     const t=parts[i],x=24+i*48,color=x===last?ink:t==='ra'||digit.includes(t)?rust:t==='ta'||t==='ki'?teal:t==='ma'||t==='lo'?blue:green;
     s+='<path d="M '+x+' 48 '+pen[t]+'" fill="none" stroke="'+color+'" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
   }
   return s+'<circle cx="24" cy="48" r="6" fill="'+ink+'"/><circle cx="'+(w-24)+'" cy="48" r="5" fill="white" stroke="'+ink+'" stroke-width="3"/></svg>'
 }
 function mint(model){
   const body=name(Metric16.recipe(model)),syllables=body.concat(check(body));
   const width=48*(syllables.length+1),height=96;
   const expression=Glyph16.write(model).text.split('\n')[0].slice('distance = '.length);
   return {word:syllables.join(''),svg:sign(syllables,width),expression,syllables,width,height}
 }
 function readWord(input){
   need(typeof input==='string'&&input.length<=64);
   const word=input.trim();
   need(word.length>=4&&word.length<=32&&word.length%2===0&&/^[a-z]+$/.test(word),'Use two to sixteen lower-case syllables.');
   const parts=word.match(/../g),last=parts.pop();
   need(parts.every(p=>alphabet.includes(p)&&p!=='su')&&check(parts)===last,'Unknown syllable or failed final check.');
   let i=0;
   const take=()=>parts[i++];
   function amount(){
     let s='';
     while(i<parts.length){
       const t=parts[i],d=digit.indexOf(t);
       if(d<0&&t!=='ra')break;
       s+=d<0?'.':String(d);i++
     }
     need(/^(?:0|[1-9]\d*)(?:\.\d{0,7}[1-9])?$/.test(s),'Read a canonical unsigned parameter.');
     return Number(s)
   }
   // Read only legal productions in the current grammar. In particular a
   // city-block path cannot silently acquire a periodic coordinate.
   let period=null,cut=null,kind;
   function axis(){
     if(parts[i]==='ru'){
       take();need(take()==='ta');period=amount();return 'circle'
     }
     const t=take();need(t==='ta'||t==='ki');return t==='ta'?'x':'y'
   }
   if(parts[0]==='no'){take();kind='constant'}
   else if(parts[0]==='ga'){take();need(take()==='ta');cut=amount();kind='cut'}
   else if(parts[0]==='ma'||parts[0]==='lo'){
     const norm=take(),u=axis();need((u==='x'||u==='circle'&&norm==='lo')&&take()==='ki');
     kind=norm==='ma'?'taxi':u==='circle'?'cylinder':'plane'
   }else kind=axis();
   need(i===parts.length,'Unused syllables after the distance expression.');
   const result=mint({kind,a:0,b:0,cut,period});
   need(result.word===word);return result
 }
 function readSVG(input){
   need(typeof input==='string'&&input.length<=9000);
   const s=input.trim(),parts=[];
   for(const m of s.matchAll(/<path d="M (\d+) 48 ([^"]+)"/g)){
     need(Number(m[1])===24+48*parts.length&&inverse.has(m[2]),'Check stroke positions and shapes.');
     parts.push(inverse.get(m[2]))
   }
   const result=readWord(parts.join(''));
   need(result.svg===s,'Only a canonical coined sign can be imported.');
   return result
 }
 return Object.freeze({mint,readWord,readSVG})
})();

const Cases16=(()=>{
 'use strict';
 const experiments=Object.freeze({circle:'A dial with an unknown period',cylinder:'A dial and height',plane:'A straight path',taxi:'A grid of streets',cut:'A near or far switch',x:'Horizontal only',y:'Vertical only',constant:'No change',alias:'Two axes tied',probe:'Tied axes separated',drift:'A late reversal'});
 const contexts=Object.freeze({Watch:'Watch · missed peaks',Survey:'Survey · typical error',Relay:'Relay · short messages',Archive:'Archive · simple rules',Floor:'Two criteria tied',Reversal:'Changed priorities'});
 const trials=Object.freeze({mixed:'Links and occurrences',aligned:'Different names, equal content',drift:'New repeats break a rule',object:'Activity · unique sender',attribute:'Activity · changed strength',relation:'Activity · changed receiver',event:'Activity · identical repeats',property:'Senders and strengths',time:'Order and counting'});
 function sample(k='circle',w='Watch',t='mixed',period=12){
   return {measurements:Frame16.csv(Metric16.sample(k,period)),preferences:Aim16.sample(w),receipts:Roles16.example(t)}
 }
 const run=(...args)=>Frame16.run(sample(...args));
 return Object.freeze({experiments,contexts,trials,sample,run})
})();

// A procedural sign. It states how to count but carries no evidence,
// source graph, error flags, truth labels or certification.
const Sign17=(()=>{
 'use strict';
 const need=(b,s)=>{if(!b)throw Error(s||'Invalid Pari evidence sign.')};
 const units=['report','origin','guarded'];
 function valid(r){
   need(r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===3&&['unit','minimum','opposition'].every(k=>Object.hasOwn(r,k)),'Supply only unit, minimum and opposition.');
   need(units.includes(r.unit),'Choose report, origin or guarded units.');
   need(Number.isInteger(r.minimum)&&r.minimum>=1&&r.minimum<=4,'The minimum is one to four units.');
   need([null,0,1,2].includes(r.opposition)&&!Object.is(r.opposition,-0),'Opposition is capped at zero, one or two units, or has a null cap.')
 }
 function words(r){
   return 'units = '+r.unit+'\nvote = unanimous(units)\nconclude if support > opposition and support >= '+r.minimum+(r.opposition===null?'':' and opposition <= '+r.opposition)+'\notherwise abstain'
 }
 function readText(input){
   need(typeof input==='string'&&input.length<=512);
   const s=input.trim().replace(/\r\n/g,'\n');
   const m=/^units = (report|origin|guarded)\nvote = unanimous\(units\)\nconclude if support > opposition and support >= ([1-4])(?: and opposition <= ([0-2]))?\notherwise abstain$/.exec(s);
   need(m,'Use the four-line standard with a strict lead and optional opposition cap.');
   const r={unit:m[1],minimum:Number(m[2]),opposition:m[3]===undefined?null:Number(m[3])};
   valid(r);return r
 }
 const ink='#113e36',paper='#fbfaf5',line='#bdcec4',green='#006751',pale='#dcf0e6',mint='#bceacb',grey='#48665e',rust='#a1441e',teal='#006d79';
 const sans='DejaVu Sans, sans-serif';
 const text=(x,y,s,size,c=ink,a='start',weight='normal',sp=0)=>'<text x="'+x+'" y="'+y+'" font-family="'+sans+'" font-size="'+size+'" font-weight="'+weight+'" text-anchor="'+a+'" fill="'+c+'" letter-spacing="'+sp+'">'+s+'</text>';
 const cap=(x,y,s,c=green)=>text(x,y,s,12,c,'start','bold',1.25);
 const box=(x,y,w,h,c,r=0,b='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" stroke="'+b+'" fill="'+c+'"/>';
 const dot=(x,y,r,c,b='none',w=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+b+'" stroke-width="'+w+'"/>';
 const path=(d,c,w=2,dash=false)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"'+(dash?' stroke-dasharray="5 6"':'')+'/>';
 // A fixed example motif. The upper pair share an origin; the lower
 // report is connected to that pair by a study flag. The rule chooses
 // which edges to apply. A disagreement leaves its unit silent.
 function fan(k){
   const hs=[111,149,187],outputs=k==='report'?hs:k==='origin'?[130,187]:[158];
   let z=cap(23,84,'01   COUNTING UNIT');
   if(k==='report'){
     for(const y of hs)z+=path('M 53 '+y+' H 220',green,3)
   }else{
     z+=path('M 53 111 H 80 C 110 111 100 130 130 130 M 53 149 H 80 C 110 149 100 130 130 130',green,3);
     if(k==='origin')z+=path('M 130 130 H 220 M 53 187 H 220',green,3);
     else z+=path('M 53 187 H 130',green,3)+path('M 130 130 C 167 130 151 158 192 158 M 130 187 C 167 187 151 158 192 158',teal,3,true)+path('M 192 158 H 220',green,3)
   }
   for(const y of hs)z+=dot(53,y,8,paper,green,3);
   for(const y of outputs)z+=dot(220,y,11,pale,green,3)+dot(220,y,4,green);
   const captions={report:['Count each report','separately.'],origin:['Join reports with','a shared origin.'],guarded:['Join shared origins and','flagged error links.']};
   return z+captions[k].map((s,i)=>text(137,225+i*19,s,15,ink,'middle')).join('')
 }
 function limits(r){
   let z=cap(299,84,'02   SUPPORT')+text(537,84,'At least '+r.minimum,15,green,'end','bold')+
     path('M 320 124 H 523 M 513 114 L 524 124 L 513 134',green,3);
   for(let i=0;i<r.minimum;i++)z+=dot(334+43*i,124,12,green)+path('M '+(329+43*i)+' 124 h 10 m -5 -5 v 10',paper,2.4);
   z+=box(299,158,237,1,line)+cap(299,189,'03   OPPOSITION',rust)+text(537,189,r.opposition===null?'No cap':'At most '+r.opposition,15,rust,'end','bold');
   if(r.opposition===null)return z+path('M 320 227 H 523 M 513 217 L 524 227 L 513 237',rust,3);
   const x=334+43*r.opposition;
   z+=path('M 320 227 H '+x,rust,3)+path('M '+x+' 212 V 242',rust,5);
   for(let i=0;i<r.opposition;i++)z+=box(322+43*i,215,24,24,rust,4)+path('M '+(329+43*i)+' 227 h 10',paper,2.4);
   return z
 }
 function decision(){
   return cap(591,84,'04   STRICT LEAD')+
     dot(646,129,16,green)+path('M 639 129 h 14 m -7 -7 v 14',paper,3)+
     path('M 691 115 L 718 129 L 691 143',ink,5)+box(751,113,32,32,rust,5)+path('M 759 129 h 16',paper,3)+
     text(708,174,'Support must exceed',15,ink,'middle')+text(708,193,'opposition.',15,ink,'middle')+
     box(592,211,107,37,pale,8)+path('M 604 228 l 5 6 l 9 -11',green,2.6)+text(625,234,'Conclude',13,green,'start','bold')+
     box(710,211,117,37,'#f8e8db',8)+path('M 725 224 v 10 M 732 224 v 10',rust,3)+text(743,234,'Abstain',13,rust,'start','bold')
 }
 function draw(r){
   const title={report:'Individual reports',origin:'Shared origins',guarded:'Guarded groups'}[r.unit];
   return '<svg xmlns="http://www.w3.org/2000/svg" width="860" height="320" viewBox="0 0 860 320" role="img" aria-label="Evidence rule">'+
     box(1,1,858,318,paper,16,line)+box(1,1,858,55,ink,15)+box(1,28,858,28,ink)+
     cap(22,34,'EVIDENCE RULE',mint)+text(185,35,title,19,paper,'start','bold')+text(837,34,'One vote per unanimous unit',16,paper,'end')+
     box(274,56,1,213,line)+box(563,56,1,213,line)+box(1,269,858,1,line)+fan(r.unit)+limits(r)+decision()+
     text(430,300,'Mixed groups cast no vote. Conclude only if every test passes. Otherwise abstain.',16,grey,'middle')+'</svg>'
 }
 function write(rule){valid(rule);return {text:words(rule),svg:draw(rule)}}
 const strip=s=>s.replace(/<text\b[^>]*>[^<]*<\/text>/g,'');
 function readGeometry(input){
   need(typeof input==='string'&&input.length<=30000);
   const s=strip(input.trim());
   // Count terminal rings, support discs and capped opposition squares.
   // A continuing arrow and a stop bar have different meanings even
   // when there are no opposition squares.
   const n=(s.match(/<circle cx="220" cy="\d+" r="11"/g)||[]).length;
   const minimum=(s.match(/<circle cx="\d+" cy="124" r="12"/g)||[]).length;
   const total=(s.match(/<rect x="\d+" y="215" width="24" height="24"/g)||[]).length;
   const open=s.includes('d="M 320 227 H 523 M 513 217 L 524 227 L 513 237"');
   const rule={unit:units[3-n],minimum,opposition:open?null:total};
   valid(rule);need(s===strip(draw(rule)),'Broken or noncanonical evidence geometry.');
   return rule
 }
 function readSVG(input){
   const r=readGeometry(input);
   need(input.trim()===draw(r),'The wording and geometry must agree in a canonical sign.');
   return r
 }
 return Object.freeze({write,readText,readGeometry,readSVG})
})();

// Exact finite response tables for two equally weighted, resettable settings.
// x is the naturally observed switch state. Intervene only on x, leaving
// background and response table unchanged. No probability over worlds.
const Causal17=(()=>{
 'use strict';
 const labels=Object.freeze({
  same0:'Both settings give the same response when off.',
  same1:'Both settings give the same response when on.',
  sameEffect:'Switching on has the same effect in A and B.',
  noHarm:'Switching on never lowers the response.'
 });
 const goals=Object.freeze({
  positive:'Does switching on raise the average response across A and B?',
  both:'Does switching on raise the response in both settings?',
  A:'Does switching on raise the response in A?',
  B:'Does switching on raise the response in B?'
 });
 const modes=Object.freeze({
  association:'An apparent link',invariant:'Two alternative justifications',challenge:'Challenge an assumption',
  direct:'Direct intervention evidence',confounded:'A misleading association',partial:'One setting tested',
  clash:'Incompatible measurements',revision:'Withdraw a failed assumption'
 });
 const keys=Object.keys(labels),groups=['A','B'],bits=[0,1];
 const fail=(ok,s)=>{if(!ok)throw Error(s)};
 const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const shape=(x,names)=>object(x)&&Object.keys(x).length===names.length&&names.every(k=>Object.hasOwn(x,k));
 const named=(a,x)=>typeof x==='string'&&Object.hasOwn(a,x);
 const copy=x=>JSON.parse(JSON.stringify(x));
 const subset=(a,b)=>a.every(k=>b.includes(k));
 const remove=(a,b)=>a.filter(k=>!b.includes(k));
 const power=a=>a.reduce((sets,v)=>sets.concat(sets.map(s=>s.concat(v))),[[]]).sort((a,b)=>a.length-b.length);
 const determined=q=>q==='supported'||q==='refuted';
 const delta=t=>t.y1-t.y0;
 const test=(p,w)=>p==='same0'?w.A.y0===w.B.y0:p==='same1'?w.A.y1===w.B.y1:p==='sameEffect'?
   delta(w.A)===delta(w.B):delta(w.A)>=0&&delta(w.B)>=0;
 const target=(g,w)=>g==='positive'?w.effect>0:g==='both'?delta(w.A)>0&&delta(w.B)>0:delta(w[g])>0;
 function universe(goal){
  const triple=i=>({x:(i>>2)&1,y0:(i>>1)&1,y1:i&1});
  return Array.from({length:64},(_,i)=>{
   const A=triple(i>>3),B=triple(i),w={id:'W'+String(i).padStart(2,'0'),A,B,effect:(delta(A)+delta(B))/2};
   w.holds=target(goal,w);return w
  })
 }
 const agrees=(r,w)=>w[r.background]['y'+r.x]===r.y&&(r.mode==='do'||w[r.background].x===r.x);
 const restrict=(ws,ps)=>ws.filter(w=>ps.every(p=>test(p,w)));
 const match=(all,rows)=>all.filter(w=>rows.every(r=>agrees(r,w)));
 function result(ws){
  const n=ws.length,yes=ws.filter(w=>w.holds).length;
  const status=n===0?'conflict':yes===0?'refuted':yes===n?'supported':'undetermined';
  const effects=ws.map(w=>w.effect);
  const bounds=n?[Math.min(...effects),Math.max(...effects)]:null;
  return {n,yes,no:n-yes,status,bounds}
 }
 function witnesses(ws){
  const pick=holds=>ws.find(w=>w.holds===holds)||null;
  return {yes:pick(true),no:pick(false)}
 }
 function association(all,rows){
  const seen=rows.filter(r=>r.mode==='see');
  if(!match(all,seen).length)return null;
  const low=seen.find(r=>r.x===0),high=seen.find(r=>r.x===1);
  return low&&high?high.y-low.y:null
 }
 function minimal(sets,condition){
  const out=[];
  for(const ps of sets)if(!out.some(q=>subset(q,ps))&&condition(ps))out.push(ps);
  return out
 }
 // One deletion-minimal subset. Every retained element is necessary in this
 // particular proof. Different supports can exist when evidence is redundant.
 function thin(xs,valid){
  let out=xs;
  for(const x of xs){const rest=out.filter(v=>v!==x);if(valid(rest))out=rest}
  return out
 }
 function explain(all,rows,assumptions,raw,current){
  const fixed=determined(current.status);
  const same=ws=>result(ws).status===current.status;
  const active=power(assumptions);
  const supports=fixed?minimal(active,ps=>same(restrict(raw,ps))):[];
  const necessary=assumptions.filter(p=>supports.length&&supports.every(s=>s.includes(p)));
  const proofs=supports.map(ps=>{
   const allowed=restrict(all,ps);
   const keep=thin(rows,rs=>same(match(allowed,rs)));
   return {assumptions:ps,rows:keep.map(r=>r.id)}
  });
  const ablations=assumptions.map(removed=>{
   const ws=restrict(raw,assumptions.filter(p=>p!==removed));
   return {removed,...result(ws),witnesses:witnesses(ws)}
  });
  const evidence=rows.map(r=>{
   const ws=restrict(match(all,rows.filter(q=>q!==r)),assumptions);
   return {removed:r.id,...result(ws),necessary:fixed&&!same(ws)}
  });
  let conflict=null,repairs=[];
  if(!current.n){
   const ps=thin(assumptions,set=>!restrict(raw,set).length);
   const allowed=restrict(all,ps);
   conflict={rows:thin(rows,rs=>!match(allowed,rs).length).map(r=>r.id),assumptions:ps};
   repairs=minimal(active,drop=>restrict(raw,remove(assumptions,drop)).length>0)
     .map(drop=>({drop,...result(restrict(raw,remove(assumptions,drop)))}))
  }
  // Search every offered principle without silently installing any of them.
  const hypotheses=raw.length?minimal(power(keys),ps=>determined(result(restrict(raw,ps)).status))
    .map(ps=>({assumptions:ps,...result(restrict(raw,ps))})):[];
  return {minimal:supports,necessary,proof:proofs.length?proofs[0].rows:[],proofs,ablations,evidence,conflict,repairs,hypotheses}
 }
 // Opposing pairs have different answers to the question. Once assumptions
 // settle it, compare their surviving predictions against excluded opponents.
 function design(raw,ws,info){
  if(!ws.length)return [];
  const challenge=determined(info.status);
  const yes=challenge&&info.no?raw.filter(w=>w.holds):ws.filter(w=>w.holds);
  const no=challenge&&info.yes?raw.filter(w=>!w.holds):ws.filter(w=>!w.holds);
  const total=yes.length*no.length;
  if(!total)return [];
  const trials=[];
  for(const background of groups)for(const x of bits){
   const branches=bits.map(y=>{
    const compatible=w=>w[background]['y'+x]===y;
    const unresolved=yes.filter(compatible).length*no.filter(compatible).length;
    return {y,...result(ws.filter(compatible)),raw:result(raw.filter(compatible)),unresolved}
   });
   const counts=branches.map(b=>b.unresolved),worst=Math.max(...counts),separated=total-counts[0]-counts[1];
   if(separated)trials.push({background,x,purpose:challenge?'challenge':'identify',pairs:total,separated,worst,branches})
  }
  return trials.sort((a,b)=>a.worst-b.worst||b.separated-a.separated)
 }
 function analyse(rows,assumptions,goal){
  const all=universe(goal),raw=match(all,rows),ws=restrict(raw,assumptions),info=result(ws);
  const open=result(raw),detail=explain(all,rows,assumptions,raw,info);
  const trials=design(raw,ws,info);
  const basis=!info.n?'conflict':!determined(info.status)?'open':open.status===info.status?'rows':'assumptions';
  const summary=basis==='conflict'?(open.n?'The observations conflict with the assumptions. Review the proposed withdrawals.':
    'No deterministic response table fits these rows. Check the observations or revise the model.') :
    basis==='open'?'Compatible worlds disagree about the causal question.':
    'The answer is '+(info.status==='supported'?'yes':'no')+
      (basis==='rows'?' in every world matching the observations.':' only after imposing additional assumptions.');
  return {rows,assumptions,goal,question:goals[goal],summary,...info,basis,association:association(all,rows),
    raw:{...open,witnesses:witnesses(raw)},worlds:ws,witnesses:witnesses(ws),...detail,
    trials,probe:trials[0]||null}
 }
 function checkedNames(list,allowed){
  fail(Array.isArray(list)&&list.length<=keys.length&&Array.from(list).every(x=>allowed.includes(x))&&new Set(list).size===list.length,
   'Use distinct, known causal assumptions.');
  return keys.filter(k=>list.includes(k))
 }
 function checkedRows(rows){
  fail(Array.isArray(rows)&&rows.length<=64,'Use at most 64 initial switch observations.');
  const ids=new Set();
  return Array.from(rows,r=>{
   fail(shape(r,['id','background','mode','x','y'])&&typeof r.id==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,39}$/.test(r.id)&&
    !ids.has(r.id)&&groups.includes(r.background)&&['see','do'].includes(r.mode)&&bits.includes(r.x)&&bits.includes(r.y),
    'Check the switch row ID, background A or B, mode see or do, and binary x and y.');
   ids.add(r.id);return {id:r.id,background:r.background,mode:r.mode,x:r.x,y:r.y}
  })
 }
 function mark(d){return {n:d.n,status:d.status,bounds:d.bounds,assumptions:d.assumptions,basis:d.basis,conflict:d.conflict}}
 function run(input){
  fail(shape(input,['rows','assumptions','goal'])||shape(input,['rows','assumptions','goal','steps']),'Supply rows, assumptions and goal, with optional steps.');
  fail(named(goals,input.goal),'Choose a valid causal question.');
  const steps=Object.hasOwn(input,'steps')?input.steps:[];
  fail(Array.isArray(steps)&&steps.length<=8,'At most four interventions and four withdrawals are possible.');
  const rows=checkedRows(input.rows),assumptions=checkedNames(input.assumptions,keys),goal=input.goal;
  const start={rows,assumptions,goal,steps:[]},history=[];
  let d=analyse(rows,assumptions,goal);
  for(const s of steps){
   const prior=mark(d);
   let action,record;
   if(shape(s,['op','y'])&&s.op==='observe'){
    fail(d.probe&&bits.includes(s.y),'A pending intervention and a binary response are required.');
    const {background,x}=d.probe;
    let i=1;while(d.rows.some(r=>r.id==='D'+i))i++;
    const row={id:'D'+i,mode:'do',background,x,y:s.y};
    action='Set '+background+' to '+x+' and observed '+s.y+'.';
    record={op:s.op,probe:d.probe,row};
    d=analyse([...d.rows,row],d.assumptions,goal);start.steps.push({op:s.op,y:s.y})
   }else{
    fail(shape(s,['op','drop'])&&s.op==='withdraw','Use observe with y or withdraw with drop.');
    const drop=checkedNames(s.drop,d.assumptions);
    fail(drop.length,'Choose an active assumption to withdraw.');
    action='Withdrew '+drop.join(', ')+'.';record={op:s.op,drop};
    d=analyse(d.rows,remove(d.assumptions,drop),goal);start.steps.push(record)
   }
   history.push({action,prior,after:mark(d),...record})
  }
  return copy({input:start,...d,history})
 }
 function verify(d){try{return JSON.stringify(d)===JSON.stringify(run(d.input))}catch(e){return false}}
 function advance(d,s){
  fail(verify(d),'Replay failed. Restore the causal record before advancing.');
  return run({...d.input,steps:[...d.input.steps,s]})
 }
 const observe=(d,y)=>advance(d,{op:'observe',y});
 const withdraw=(d,drop)=>advance(d,{op:'withdraw',drop});
 function example(mode='association'){
  fail(named(modes,mode),'Unknown causal example.');
  const rows=[{id:'O1',background:'A',mode:'see',x:0,y:0},{id:'O2',background:'B',mode:'see',x:1,y:1}];
  const assumptions=['invariant','challenge','revision'].includes(mode)?['same0','same1']:mode==='partial'?['sameEffect']:[];
  const goal=['challenge','revision','partial'].includes(mode)?'both':'positive';
  if(['direct','confounded','partial'].includes(mode))rows.push({id:'D1',background:'A',mode:'do',x:1,y:mode==='confounded'?0:1});
  if(['direct','confounded'].includes(mode))rows.push({id:'D2',background:'B',mode:'do',x:0,y:mode==='confounded'?1:0});
  if(mode==='clash')rows.push({id:'D1',background:'A',mode:'do',x:0,y:1});
  if(mode==='revision')return {rows,assumptions,goal,steps:[{op:'observe',y:0},{op:'withdraw',drop:['same1']}]};
  return {rows,assumptions,goal}
 }
 const demo=mode=>run(example(mode));
 return Object.freeze({labels,goals,modes,run,demo,example,observe,withdraw,verify})
})();

// Matched recoding test of the byte-cost convention in a replayed 0.16 plan.
// Both spellings must decode to the very same fitted model. Never refit the
// coefficients or the preference weights in response to a later outcome.
const Bias17=(()=>{
 'use strict';
 const F=Frame16,C=Cases16,A=Aim16,N=Coin16,G=Glyph16,M=Metric16;
 const format='Pari 0.17 matched forms';
 const need=(b,s)=>{if(!b)throw Error(s)};
 const equal=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 const tie=(x,y)=>x.units-y.units||Number(x.id.slice(1))-Number(y.id.slice(1));
 const compare=k=>(x,y)=>x[k]-y[k]||tie(x,y);
 const bytes=s=>{need(/^[\x00-\x7F]*$/.test(s),'Count bytes only in the supported ASCII declarations.');return s.length};
 const charge=(rule,offer,n)=>A.score(rule,{...offer,c:Math.min(n,100)});
 const sameModel=(a,b)=>['kind','a','b','period','cut'].every(k=>Object.is(a[k],b[k]));
 function form(c,rule,eligible){
   const definition=G.write(c.model),term=N.mint(c.model);
   const expanded=definition.text,named=expanded.replace('distance = '+term.expression+'\n','distance = '+term.word+'\n');
   const full=F.read(expanded),short=F.read(named);
   need(sameModel(c.model,full)&&sameModel(full,short)&&sameModel(full,G.readGeometry(definition.svg)),'A matched form changed the fitted model.');
   const canonical=G.write(short).text;
   need(canonical===expanded,'Expanding the word changed the complete declaration.');
   const expandedBytes=bytes(expanded),namedBytes=bytes(named),canonicalBytes=bytes(canonical);
   const expandedCost=charge(rule,c.offer,expandedBytes);
   const namedCost=charge(rule,c.offer,namedBytes);
   const canonicalCost=charge(rule,c.offer,canonicalBytes);
   need(expandedCost===c.cost&&expandedBytes===c.bytes&&expandedCost===canonicalCost,'Original and canonical costs disagree.');
   return {id:c.id,kind:c.model.kind,period:c.model.period,units:c.complexity,eligible,choiceMSE:c.choose.mse,
     expanded,named,word:term.word,expandedBytes,namedBytes,expandedCost,namedCost,canonicalCost,
     minCost:Math.min(expandedCost,namedCost),maxCost:Math.max(expandedCost,namedCost)}
 }
 // If even a target's cheapest spelling against everyone else's most
 // expensive spelling loses, no assignment of the two forms can make it
 // win. Otherwise that very assignment is a constructive witness.
 function pressure(entries,baseline){
   if(!entries.length)return {possibleWinners:[baseline],challenge:null};
   const possibleWinners=[];
   let challenge=null;
   for(const target of entries){
     const ids=[];
     for(const t of entries)if(t===target?t.namedCost<t.expandedCost:t.namedCost>t.expandedCost)ids.push(t.id);
     const score=t=>ids.includes(t.id)?t.namedCost:t.expandedCost;
     const order=entries.slice().sort((x,y)=>score(x)-score(y)||tie(x,y));
     if(order[0]!==target)continue;
     possibleWinners.push(target.id);
     if(target.id!==baseline&&!challenge)challenge={id:target.id,namedIds:ids,
       runner:order[1].id,cost:score(target),runnerCost:score(order[1])}
   }
   need(possibleWinners.includes(baseline),'Missing baseline from recoding witnesses.');
   return {possibleWinners,challenge}
 }
 function paired(entries,changed,before,after){
   let reversals=0,tieChanges=0,stays=0,tiedBoth=0,witness=null;
   for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++){
     const a=entries[i],b=entries[j];
     const x=Math.sign(a.expandedCost-b.expandedCost),y=Math.sign(a.namedCost-b.namedCost);
     if(x*y<0){reversals++;if(!witness)witness=x<0?[a,b]:[b,a]}
     else if(x!==y)tieChanges++;
     else if(x===0)tiedBoth++;
     else stays++
   }
   if(changed)witness=[before,after];
   const pairs=entries.length*(entries.length-1)/2||0;
   need(reversals+tieChanges+stays+tiedBoth===pairs,'Pair accounting failed.');
   return {pairs,reversals,tieChanges,stays,tiedBoth,witness}
 }
 function inspect(d){
   const p=d.pre,rule=p.priorities,weight=rule.weights[3]/4;
   const rows=p.candidates.map(c=>form(c,rule,p.eligible.includes(c.id)));
   const entries=rows.filter(x=>x.eligible).sort(compare('expandedCost'));
   const ids=entries.map(x=>x.id);
   need(equal(ids,p.eligible),'Expanded ranking differs from the recorded ranking.');
   const get=id=>rows.find(t=>t.id===id);
   const fallback=get('M1');
   const first=entries[0]||fallback,words=entries.slice().sort(compare('namedCost')),second=words[0]||fallback;
   const normal=entries.slice().sort(compare('canonicalCost')),third=normal[0]||fallback;
   const canonicalIds=normal.map(t=>t.id),namedIds=words.map(t=>t.id);
   need(first.id===p.preferred&&equal(canonicalIds,ids),'Canonical recommendations disagree.');
   const switched=first.id!==second.id,rankingChanged=!equal(namedIds,ids);
   const statistics=paired(entries,switched,first,second);
   const pressureTest=pressure(entries,first.id);
   need(pressureTest.possibleWinners.includes(second.id),'Named winner missing from reachability audit.');
   if(!weight)need(!rankingChanged&&!statistics.reversals&&!statistics.tieChanges&&!pressureTest.challenge,'A zero-weight control changed.');
   // Consult the later outcomes only after completing both rankings,
   // the pressure test and its proposal. No accepted decision is edited.
   const data=F.parse(d.input.measurements),base=p.candidates.find(c=>c.id==='M1');
   function judge(row,key){
     const model=p.candidates.find(c=>c.id===row.id).model;
     const panels=d.complete?['check','repeat'].map(phase=>{
       const batch=data.filter(r=>r.phase===phase),mse=M.score(model,batch).mse,control=M.score(base.model,batch).mse;
       const passed=row.id==='M1'?mse<=1e-10:mse<control-1e-10;
       return {phase,mse,control,passed}
     }):[];
     return {id:row.id,kind:row.kind,period:row.period,bytes:key==='named'?row.namedBytes:row.expandedBytes,
       cost:row[key+'Cost'],passed:d.complete?d.aim.passed&&d.validity.passed&&panels.every(t=>t.passed):null,panels}
   }
   const expanded=judge(first,'expanded'),named=judge(second,'named'),canonical=judge(third,'canonical');
   need(!d.complete||expanded.passed===d.use.passed,'Original acceptance check did not reproduce.');
   return {context:d.aim.context,complete:d.complete,weight,selected:p.selected,eligible:entries.length,
     priority:rule.id,priorityPassed:d.complete?d.aim.passed:null,descriptivePassed:d.complete?d.validity.passed:null,
     expanded,named,canonical,switched,rankingChanged,...statistics,...pressureTest,
     ranking:{expanded:ids,named:namedIds,canonical:canonicalIds},rows}
 }
 function audit(record16){return inspect(F.replay(record16))}
 function demo(geometry='cylinder',context='Relay',period=12){return inspect(C.run(geometry,context,'mixed',period))}
 function pack(record16){
   const original=F.replay(record16);
   return {format,input16:original.input,report:inspect(original)}
 }
 function replay(raw){
   const x=typeof raw==='string'?JSON.parse(raw):raw;
   need(x&&x.format===format,'Supply a Pari 0.17 matched forms audit.');
   const model=F.run(x.input16);
   const result={format,input16:model.input,report:inspect(model)};
   need(equal(result,x),'The matched forms audit differs from its evidence.');
   return result
 }
 function condition(geometry,context,period){
   const b=demo(geometry,context,period);
   return {geometry,context,period,weight:b.weight,selected:b.selected,eligible:b.eligible,
     expanded:b.expanded.id,named:b.named.id,canonical:b.canonical.id,
     switched:b.switched,rankingChanged:b.rankingChanged,pairs:b.pairs,reversals:b.reversals,tieChanges:b.tieChanges,
     possibleWinners:b.possibleWinners,expandedPassed:b.expanded.passed,namedPassed:b.named.passed}
 }
 function summarize(rows){
   const count=fn=>rows.filter(fn).length,sum=k=>rows.reduce((n,r)=>n+r[k],0);
   return {n:rows.length,switches:count(t=>t.switched),rankingChanges:count(t=>t.rankingChanged),
     reversals:sum('reversals'),pairs:sum('pairs'),tieChanges:sum('tieChanges'),
     canonicalSwitches:count(t=>t.expanded!==t.canonical),zeroWeight:count(t=>!t.weight),
     zeroWeightChanges:count(t=>!t.weight&&t.rankingChanged),mixedSensitive:count(t=>t.possibleWinners.length>1),rows}
 }
 // A finite census of the 0.16 examples and transfer to other periods.
 // The transfer rows share the simulator and preference stream. They
 // stress a design condition and cannot establish a population rate.
 function sweep(){
   const standard=[],transfer=[];
   for(const g of Object.keys(C.experiments))for(const k of Object.keys(C.contexts))standard.push(condition(g,k,12));
   for(let p=4;p<=24;p++)if(p!==12)transfer.push(condition('cylinder','Relay',p));
   return {standard:summarize(standard),transfer:summarize(transfer)}
 }
 return Object.freeze({format,demo,audit,pack,replay,sweep})
})();

// The calibrated error graph is frozen before choice. A source name or a
// missing edge never certifies independence. Incidents, not votes, carry loss.
const Census17=(()=>{
 'use strict';
 const phases=['study','choose','check','repeat'],header='case,phase,truth,channel,vote,roots';
 const need=(v,s)=>{if(!v)throw Error(s)},idRE=/^[A-Za-z][A-Za-z0-9_-]{0,31}$/;
 const cmp=(a,b)=>a<b?-1:a>b?1:0,copy=x=>JSON.parse(JSON.stringify(x));
 const families=['report','origin','guarded'],rules=[];
 for(const unit of families)for(let minimum=1;minimum<=4;minimum++)for(const opposition of [null,0,1,2])
   rules.push({id:'K'+String(rules.length+1).padStart(2,'0'),rule:{unit,minimum,opposition}});
 function parse(text){
   need(typeof text==='string'&&text.length<=750000,'Use a CSV with up to 750,000 characters.');
   const [h,...ls]=text.trim().split(/\r?\n/);
   need(h===header&&ls.length<=8200,'Expected '+header+'.');
   const incidents=new Map(),origins=new Map(),stations=new Set();
   for(const line of ls){
     const z=line.split(','),[id,phase,t,channel,v,s]=z;
     need(z.length===6&&idRE.test(id)&&idRE.test(channel)&&['0','1'].includes(v),'Check the six fields, case and channel names, and binary vote.');
     need(phase==='query'?t==='?':phases.includes(phase)&&['0','1'].includes(t),'Use a resolved binary label, or ? for the open query.');
     const truth=phase==='query'?null:+t;
     if(!incidents.has(id))incidents.set(id,{id,phase,truth,reports:[]});
     const a=incidents.get(id),roots=s.split('+');
     need(a.phase===phase&&a.truth===truth,'A case cannot cross phases or have inconsistent labels.');
     need(!a.reports.some(x=>x.channel===channel)&&a.reports.length<8,'Each case needs up to eight distinct reporting channels.');
     need(roots.length<=5&&roots.every(q=>idRE.test(q))&&new Set(roots).size===roots.length,'Give one to five distinct origin tokens separated by +.');
     for(const key of roots){
       need(!origins.has(key)||origins.get(key)===id,'Origin '+key+' occurs in more than one case. Keep dependent reports in one case.');
       origins.set(key,id)
     }
     stations.add(channel);a.reports.push({channel,vote:+v,roots:roots.sort()})
   }
   const all=[...incidents.values()];
   need(stations.size<=8,'Use at most eight channel names across the investigation.');
   const complete=all.some(x=>['check','repeat'].includes(x.phase));
   for(const q of phases.slice(0,complete?4:2)){
     const xs=all.filter(x=>x.phase===q);
     need(xs.length>=8&&xs.length<=256&&xs.some(r=>r.truth===0)&&xs.some(r=>r.truth===1),'Supply 8 to 256 resolved cases with both outcomes per phase.')
   }
   need(all.filter(x=>x.phase==='query').length===1,'Add exactly one query case with truth ?.');
   for(const r of all)r.reports.sort((a,b)=>cmp(a.channel,b.channel));
   return all
 }
 function csv(cases){
   return [header,...cases.flatMap(c=>c.reports.map(r=>[c.id,c.phase,c.truth===null?'?':c.truth,r.channel,r.vote,r.roots.join('+')].join(',')))].join('\n')
 }
 const overlap=(x,y)=>x.roots.some(k=>y.roots.includes(k));
 function pairs(xs,fn){for(let i=0;i<xs.length;i++)for(let j=i+1;j<xs.length;j++)fn(xs[i],xs[j],i,j)}
 // Count when the first only, second only, neither or both made errors.
 // Only compare records with separate declared roots. Never pool the labels.
 function graph(study){
   need(study.length&&study.every(x=>x.phase==='study'),'Use only resolved study cases to learn dependencies.');
   const channels=[...new Set(study.flatMap(c=>c.reports.map(r=>r.channel)))].sort(),edges=[];
   pairs(channels,(a,b)=>{
     let shared=0;
     const strata=[0,1].map(y=>{
       const cells=[0,0,0,0];
       for(const c of study)if(c.truth===y){
         const x=c.reports.find(t=>t.channel===a),z=c.reports.find(t=>t.channel===b);
         if(!x||!z)continue;
         if(overlap(x,z)){shared++;continue}
         cells[(x.vote!==y?2:0)+(z.vote!==y?1:0)]++
       }
       const [m,n,p,q]=cells,k=m+n+p+q,den=(m+n)*(m+p)*(n+q)*(p+q);
       const phi=den>0?(m*q-n*p)/Math.sqrt(den):null;
       return {truth:y,n:k,cells,phi}
     });
     const enough=strata.every(s=>s.n>=8&&s.phi!==null);
     const flag=!enough?'unresolved':strata.every(s=>s.phi>=0.60)?'linked':strata.some(s=>Math.abs(s.phi)>=0.60)?'caution':'unflagged';
     edges.push({a,b,shared,strata,flag})
   });
   return {channels,edges}
 }
 function groups(reports,unit,network){
   need(families.includes(unit),'Unknown grouping principle.');
   const link=[],component=reports.map((r,i)=>i);
   if(unit!=='report')pairs(reports,(x,z,i,j)=>{
     let why=null;
     if(overlap(x,z))why='shared root';
     else if(unit==='guarded'){
       const edge=network.edges.find(t=>(t.a===x.channel&&t.b===z.channel)||(t.b===x.channel&&t.a===z.channel));
       if(!edge||edge.flag!=='unflagged')why=edge?edge.flag:'unseen'
     }
     if(why){
       const l=component[i],r=component[j];link.push({a:x.channel,b:z.channel,why});
       for(let k=0;k<component.length;k++)if(component[k]===r)component[k]=l
     }
   });
   const blocks=[...new Set(component)].map(k=>{
     const xs=reports.filter((r,i)=>component[i]===k);
     return {members:xs.map(r=>r.channel),vote:xs.every(r=>r.vote===xs[0].vote)?xs[0].vote:null}
   });
   return {blocks,link,...tally(blocks)}
 }
 function tally(blocks){
   const yes=blocks.filter(b=>b.vote===1).length,no=blocks.filter(b=>b.vote===0).length;
   return {yes,no,mixed:blocks.length-yes-no}
 }
 function decide(rule,{yes,no}){
   return yes===no||Math.max(yes,no)<rule.minimum||Math.min(yes,no)>(rule.opposition??Infinity)?null:+(yes>no)
 }
 const view=(c,net)=>Object.fromEntries(families.map(k=>[k,groups(c.reports,k,net)]));
 const batch=(cases,net)=>cases.map(c=>({id:c.id,truth:c.truth,by:view(c,net)}));
 function evaluate(rule,rows,price){
   let right=0,wrong=0,defer=0;
   for(const r of rows){const p=decide(rule,r.by[rule.unit]);if(p===null)defer++;else if(p===r.truth)right++;else wrong++}
   return {n:rows.length,right,wrong,defer,loss:price*wrong+defer}
 }
 function propose(early,price){
   need(Number.isInteger(price)&&price>=2&&price<=20,'The cost of a mistake must be an integer from 2 to 20.');
   need(early.length&&early.every(c=>['study','choose'].includes(c.phase)),'Freeze using only study and choice.');
   const study=early.filter(c=>c.phase==='study'),net=graph(study),s=batch(study,net),v=batch(early.filter(c=>c.phase==='choose'),net);
   const ranking=rules.map(({id,rule})=>({id,rule,study:evaluate(rule,s,price),choose:evaluate(rule,v,price)}));
   // Choice is the out-of-fit assessment. Study scores are a second tie breaker.
   ranking.sort((a,b)=>a.choose.loss-b.choose.loss||a.study.loss-b.study.loss||cmp(a.id,b.id));
   const winner=ranking[0],peers=ranking.filter(x=>x.choose.loss===winner.choose.loss&&x.study.loss===winner.study.loss).map(x=>x.id);
   const bestReport=ranking.find(c=>c.rule.unit==='report');
   return copy({price,network:net,ranking,winner,peers,bestReport})
 }
 function run(text,price=4){
   const rows=parse(text),early=rows.filter(c=>['study','choose'].includes(c.phase));
   const plan=propose(early,price),w=plan.winner,net=plan.network;
   const query=rows.find(c=>c.phase==='query'),by=view(query,net),p=decide(w.rule,by[w.rule.unit]);
   const peers=plan.peers.map(id=>{const r=plan.ranking.find(x=>x.id===id);return {id,value:decide(r.rule,by[r.rule.unit])}});
   const agreement=peers.every(r=>r.value===p);
   const trace=[],panels=[];
   for(const phase of phases){
     const set=rows.filter(c=>c.phase===phase);
     if(!set.length)continue;
     const data=batch(set,net),score=r=>evaluate(r,data,price);
     const actual=score(w.rule),raw=score(rules[0].rule),reference=score(plan.bestReport.rule);
     const better=actual.loss<actual.n&&actual.loss<=raw.loss&&actual.loss<=reference.loss&&3*(actual.right+actual.wrong)>=actual.n;
     panels.push({phase,actual,raw,reference,passed:['study','choose'].includes(phase)?null:better});
     for(const x of data)trace.push({phase,id:x.id,truth:x.truth,raw:decide(rules[0].rule,x.by.report),result:decide(w.rule,x.by[w.rule.unit]),yes:x.by[w.rule.unit].yes,no:x.by[w.rule.unit].no,mixed:x.by[w.rule.unit].mixed})
   }
   const complete=panels.length===4,passed=complete&&panels.slice(2).every(t=>t.passed);
   const reasons=[];
   if(!complete)reasons.push('The two later panels are still required.');
   else for(const t of panels.slice(2))if(!t.passed)reasons.push('The '+t.phase+' panel failed the loss or coverage test.');
   if(!agreement)reasons.push('Tied early rules disagree on this case.');
   if(p===null)reasons.push('The query does not meet the displayed evidence standard.');
   const result=passed&&agreement?p:null;
   return {plan,complete,panels,trace,query,by,peers,agreement,proposal:p,passed,result,reasons}
 }
 return Object.freeze({parse,csv,header,graph,groups,tally,decide,run,propose,view})
})();

// Challenge a vote by enumeration. Merging two assumed units costs one
// extra dependence. These countermodels are possibilities, not frequencies.
const Proof17=(()=>{
 'use strict';
 const E=Census17;
 function lift(blocks,rule){
   const layers=blocks.map((_,extra)=>({extra,yes:0,no:0,withheld:0})),base=E.decide(rule,E.tally(blocks));
   let witness=null,total=0;
   // Restricted growth order visits every partition once.
   function walk(i,bins){
     if(i<blocks.length){
       for(const bin of bins){bin.push(i);walk(i+1,bins);bin.pop()}
       bins.push([i]);walk(i+1,bins);bins.pop();return
     }
     total++;
     const units=bins.map(bin=>{
       const v=blocks[bin[0]].vote;
       return {vote:bin.every(j=>blocks[j].vote===v)?v:null}
     });
     const extra=i-bins.length,tally=E.tally(units),value=E.decide(rule,tally);
     layers[extra][value===null?'withheld':value?'yes':'no']++;
     if(value!==base&&(!witness||extra<witness.extra||(extra===witness.extra&&tally.mixed<witness.mixed))){
       witness={extra,groups:bins.map(bin=>bin.flatMap(j=>blocks[j].members)),...tally,value}
     }
   }
   walk(0,[]);return {base,total,layers,witness,robust:!witness}
 }
 function subsets(reports,rule,net,value){
   if(value===null)return {minimal:[],necessary:[],sensitive:[]};
   const minimal=[],masks=[],sensitive=[];
   const n=1<<reports.length;
   for(let mask=1;mask<n;mask++){
     const xs=reports.filter((_,i)=>(1<<i)&mask);
     if(xs.length!==reports.length-1&&masks.some(k=>(k&mask)===k))continue;
     const z=E.decide(rule,E.groups(xs,rule.unit,net));
     if(xs.length===reports.length-1&&z!==value)sensitive.push(reports.find(t=>!xs.includes(t)).channel);
     if(z===value&&!masks.some(k=>(k&mask)===k)){
       minimal.push(xs.map(t=>t.channel));masks.push(mask)
     }
   }
   if(reports.length===1)sensitive.push(reports[0].channel);
   const necessary=reports.map(t=>t.channel).filter(a=>minimal.every(set=>set.includes(a)));
   return {minimal,necessary,sensitive}
 }
 function audit(census){
   const {plan,by,proposal,query}=census,r=plan.winner.rule;
   const units=by[r.unit];
   const support=subsets(query.reports,r,plan.network,proposal),hidden=lift(units.blocks,r);
   const rival=plan.ranking.find(t=>t.id!==plan.winner.id&&t.rule.unit===r.unit&&plan.peers.includes(t.id));
   let question=null;
   // Pose a tally question, not a claim that the current graph realizes it.
   if(rival)for(let n=1;n<=8&&!question;n++)for(let no=0;no<n/2;no++){
     const tally={yes:n-no,no},a=E.decide(r,tally),b=E.decide(rival.rule,tally);
     if(a!==b){question={...tally,a,b,left:plan.winner.id,right:rival.id};break}
   }
   return {support,hidden,question,pooled:E.decide(r,by.guarded),sameUnderGuard:E.decide(r,by.guarded)===proposal}
 }
 return Object.freeze({audit})
})();

const Cases17=(()=>{
 'use strict';
 const experiments=Object.freeze({echo:'One bulletin, five copies',hidden:'Different labels, common errors',independent:'Separate instruments',sparse:'Too little calibration',shift:'A changed failure pattern',dispute:'Disagreement within a source',origin:'Known copies only'});
 const names='ABCDEFGH'.split('');
 // Simulated latent disturbances. The learner receives reports and declared
 // lineage only, never these random draws or the latent channel assignments.
 function csv(key='echo',rep=0){
   if(!Number.isInteger(rep)||rep<0||rep>20)throw Error('Use a repeat number from 0 to 20.');
   if(!Object.hasOwn(experiments,key))throw Error('Unknown evidence example.');
   let seed=81;
   const draw=()=>{seed=seed*16807%2147483647;return seed/2147483647};
   const rows=[];let count=0;
   const same=!['independent','hidden'].includes(key),linked=!['origin','independent'].includes(key);
   for(const [j,phase] of ['study','choose','check','repeat'].entries()){
     if(rep&&j===2)seed=12000+rep;
     const n=j===0?(key==='sparse'?12:80):96;
     for(let i=0;i<n;i++){
       const truth=i%2,id=(j>1&&rep?'Z'+rep+'_':'')+'C'+String(++count).padStart(3,'0'),reports=[];
       const disturbances=names.map(()=>draw()<.21),late=key==='shift'&&j===3;
       for(let k=0;k<8;k++){
         const channel=names[k],source=same&&k<3?0:k,sensor=linked&&k===4?3:source;
         const error=late?(k>=3?!disturbances[6]:disturbances[sensor]):disturbances[sensor];
         const skip=j>0&&(i%10===0?k>=1:i%10===1?k>=4:i%5===2?k>=6:i%5===3?k>=5:i%5===4?k===6:false);
         if(!skip)reports.push({channel,vote:truth^Number(error),roots:[id+names[source]]})
       }
       rows.push({id,phase,truth,reports})
     }
   }
   const q={id:'Open',phase:'query',truth:null,reports:[]};
   for(let i=0;i<8;i++){
     const channel=names[i],one=key==='echo'||key==='dispute';
     const s=one&&i<5?0:same&&i<3?0:i;
     const vote=one?+(i>=5||(key==='dispute'&&i===2)):key==='hidden'?+![3,4,6].includes(i):+(i>=3);
     q.reports.push({channel,vote,roots:['Q'+names[s]]})
   }
   return Census17.csv([...rows,q])
 }
 function followup(){
   // Cyclically predictable generator, deliberately separate from inference.
   // Continue the changed disturbance mechanism under new incident and root IDs.
   const rows=[];let seed=3471;
   const bad=()=>{seed=seed*16807%2147483647;return seed/2147483647<.21};
   for(const phase of ['choose','check','repeat'])for(let i=0;i<96;i++){
     const id='L'+(rows.length+1),truth=i%2,reports=[],errA=bad(),errB=!bad();
     for(let j=0;j<8;j++){
       if(i%10===0?j>=1:i%10===1?j>=4:i%5===2?j>=6:i%5===3?j>=5:i%5===4?j===6:false)continue;
       reports.push({channel:names[j],vote:truth^Number(j<3?errA:errB),roots:[id+(j<3?'A':names[j])]})
     }
     rows.push({id,phase,truth,reports})
   }
   return Census17.csv(rows)
 }
 function replication(){
   const initial=Census17.run(csv(),4),panels=[];
   for(let i=1;i<=20;i++){
     const x=Census17.run(csv('echo',i),4);
     if(JSON.stringify(initial.plan)!==JSON.stringify(x.plan))throw Error('The proposal changed during replication.');
     const sum=(key,cost)=>x.panels.slice(2).reduce((n,t)=>n+t[key][cost],0);
     panels.push({seed:12000+i,passed:x.passed,check:x.panels[2].passed,repeat:x.panels[3].passed,
       loss:sum('actual','loss'),naive:sum('raw','loss'),reference:sum('reference','loss'),wrong:sum('actual','wrong'),deferred:sum('actual','defer')})
   }
   return {rule:initial.plan.winner.id,n:panels.length,passed:panels.filter(t=>t.passed).length,panels}
 }
 return Object.freeze({experiments,csv,replication,followup})
})();

// Raw input, fixed early search and complete traces form a replayable record.
const Know17=(()=>{
 'use strict';
 const E=Census17,C=Causal17,B=Bias17,G=Sign17,F=Frame16;
 const equal=(x,y)=>JSON.stringify(x)===JSON.stringify(y),checked=(b,s)=>{if(!b)throw Error(s)};
 const format='Pari 0.17 knowledge';
 function sample(k='echo',price=4,mode='association',context='Relay'){
   return {csv:Cases17.csv(k),price,causal:C.example(mode),primitives:Cases16.sample('cylinder',context)}
 }
 function run(source){
   checked(source&&Number.isInteger(source.price)&&equal(Object.keys(source).sort(),['causal','csv','price','primitives',...(source.prior?['prior']:[])]),'Supply all four parts of a knowledge inquiry.');
   const input=JSON.parse(JSON.stringify(source)),x=E.run(input.csv,input.price),proof=Proof17.audit(x);
   const causal=C.run(input.causal),bias=B.audit(F.run(input.primitives));
   const r=x.plan.winner.rule,forms=G.write(r);
   for(const t of [G.readSVG(forms.svg),G.readGeometry(forms.svg),G.readText(forms.text)])checked(equal(G.write(t),forms),'Evidence sign failed to round-trip.');
   const conclusion=x.result===null?'withheld':!proof.sameUnderGuard?'depends on counting':'conditional';
   let revision=null;
   if(input.prior){
     const a=input.prior;
     checked(equal(Object.keys(a).sort(),['csv','price'])&&a.price===input.price,'A revision keeps the original error cost.');
     const old=E.run(a.csv,a.price),all=E.parse(a.csv),now=E.parse(input.csv);
     checked(old.complete,'The predecessor needs both later panels.');
     checked(equal(old.query,x.query),'A revision must keep the previous open query.');
     const study=all.filter(r=>r.phase==='repeat').map(r=>({...r,phase:'study'}));
     checked(equal(study,now.filter(r=>r.phase==='study')),'A new study must contain exactly the previous repeat cases.');
     const oldIDs=new Set(all.map(c=>c.id)),roots=new Set(all.flatMap(c=>c.reports.flatMap(r=>r.roots)));
     for(const c of now.filter(c=>c.phase!=='study'&&c.phase!=='query')){
       checked(!oldIDs.has(c.id)&&c.reports.every(t=>t.roots.every(r=>!roots.has(r))),'The successor reuses a previous case or origin.')
     }
     revision={old,source:'repeat',moved:study.length,from:old.plan.winner.id,to:x.plan.winner.id,changed:!equal(old.plan.network,x.plan.network)}
   }
   return {format,input,x,proof,causal,bias,forms,conclusion,revision}
 }
 function replay(raw){
   const d=typeof raw==='string'?JSON.parse(raw):raw;
   checked(d&&d.format===format,'Open a Pari 0.17 knowledge audit.');
   const rebuilt=run(d.input);
   checked(equal(d,rebuilt),'The decisions or traces disagree with the supplied evidence.');return rebuilt
 }
 const early=r=>!['check','repeat'].includes(r.phase);
 function freeze(input){return run({...input,csv:E.csv(E.parse(input.csv).filter(early))})}
 function later(s){
   return E.csv(E.parse(s).filter(c=>!early(c))).split('\n').slice(1).join('\n')
 }
 function append(record,tail){
   const d=replay(record);checked(!d.x.complete,'Use a frozen plan to append cases.');
   const ls=tail.trim().split(/\r?\n/);
   if(ls[0]===E.header)ls.shift();
   checked(ls.length&&ls.every(l=>['check','repeat'].includes(l.split(',')[1])),'Append only the two later panels.');
   const rows=E.parse(d.input.csv),q=rows.find(c=>c.phase==='query');
   const csv=E.csv(rows.filter(r=>r!==q))+'\n'+ls.join('\n')+'\n'+E.csv([q]).split('\n').slice(1).join('\n');
   const result=run({...d.input,csv});
   checked(result.x.complete&&equal(result.x.plan,d.x.plan),'New cases must leave the plan unchanged.');return result
 }
 function revise(record,newRows){
   const d=replay(record);checked(!d.revision&&d.x.complete,'Start a revision from a full first investigation.');
   const rows=E.parse(d.input.csv),moved=rows.filter(r=>r.phase==='repeat').map(r=>({...r,phase:'study'}));
   const lines=newRows.trim().split(/\r?\n/);
   if(lines[0]===E.header)lines.shift();
   checked(lines.length&&lines.every(l=>['choose','check','repeat'].includes(l.split(',')[1])),'Supply a new choice panel and optionally both later panels.');
   const csv=E.csv(moved)+'\n'+lines.join('\n')+'\n'+E.csv([d.x.query]).split('\n').slice(1).join('\n');
   return run({...d.input,csv,prior:{csv:d.input.csv,price:d.input.price}})
 }
 function read(s){
   checked(typeof s==='string'&&s.length<50000,'Use a rule declaration or SVG smaller than 50,000 characters.');
   return s.trim().startsWith('<')?G.readSVG(s):G.readText(s)
 }
 function trial(record,rule){
   G.write(rule);
   const x=record.x,by=x.by[rule.unit];
   return {yes:by.yes,no:by.no,mixed:by.mixed,value:E.decide(rule,by),selected:equal(G.write(rule),record.forms)}
 }
 return Object.freeze({format,sample,run,revise,freeze,later,append,read,trial,replay})
})();

// A reported sign and a verified value answer different questions.
// Repeated occurrences of an atom share a single resolution in each branch.
const Logic18=(()=>{
 'use strict';
 const need=(b,s)=>{if(!b)throw Error(s)},keys=['P','Q','R'],states=['N','T','F','B'];
 const profiles=[];
 for(const missing of ['gap','split','false'])for(const conflict of ['stop','both','split'])for(const output of ['record','decide']){
   profiles.push(Object.freeze({id:'L'+String(profiles.length+1).padStart(2,'0'),rule:Object.freeze({missing,conflict,output})}))
 }
 Object.freeze(profiles);
 function parse(formula){
   need(typeof formula==='string'&&formula.length<=288&&/^[PQR!&|() ]+$/.test(formula),'Use P, Q, R, !, &, | and parentheses in a formula up to 288 characters.');
   const s=formula.replaceAll(' ',''),seen=new Set(),program=[];
   let i=0;
   function atom(){
     const t=s[i++];
     if(t==='!'){atom();program.push(t)}
     else if(t==='('){or();need(s[i++]===')','Expected a closing parenthesis.')}
     else{need(keys.includes(t),'Expected P, Q or R.');seen.add(t);program.push(t)}
   }
   function and(){atom();while(s[i]==='&'){i++;atom();program.push('&')}}
   function or(){and();while(s[i]==='|'){i++;and();program.push('|')}}
   or();need(program.length<=96,'Use at most 96 operators and atom occurrences.');need(i===s.length,'Unexpected token after the formula.');
   return {formula:s,atoms:[...seen].sort(),program}
 }
 // Bit 0 means positive support. Bit 1 means negative support.
 function value(program,a){
   const stack=[];
   for(const t of program){
     if(t==='!'){const x=stack.pop();stack.push(((x&1)<<1)|(x>>1))}
     else if(t==='&'||t==='|'){
       const y=stack.pop(),x=stack.pop();
       stack.push(t==='&'?((x&y&1)|(x|y)&2):((x|y)&1|(x&y&2)))
     }else stack.push(a[t])
   }
   return stack[0]
 }
 function physical(formula,world){
   need(typeof world==='string'&&/^[01]{3}$/.test(world),'Supply a three-bit verified state in P Q R order.');
   const z=parse(formula),s=[];
   for(const t of z.program){
     if(t==='!')s.push(!s.pop());
     else if(t==='&'||t==='|'){const y=s.pop(),x=s.pop();s.push(t==='&'?x&&y:x||y)}
     else s.push(world[keys.indexOf(t)]==='1')
   }
   return s[0]?'T':'F'
 }
 const inputOptions=(rule,s)=>s==='T'?[1]:s==='F'?[2]:s==='N'?(rule.missing==='gap'?[0]:rule.missing==='false'?[2]:[1,2]):rule.conflict==='stop'?[]:rule.conflict==='both'?[3]:[1,2];
 function solve(rule,z,input,trace=false){
   const opts=z.atoms.map(k=>inputOptions(rule,input[k])),branches=[];
   if(opts.some(x=>!x.length))return {support:null,out:'?',n:0,branches};
   let shared=3,n=0;
   const chosen={};
   function walk(j){
     if(j<opts.length){for(const v of opts[j]){chosen[z.atoms[j]]=v;walk(j+1)}return}
     const result=value(z.program,chosen);shared&=result;n++;
     if(trace)branches.push({atoms:Object.fromEntries(z.atoms.map(k=>[k,states[chosen[k]]])),result:states[result]})
   }
   walk(0);
   return {support:states[shared],out:rule.output==='decide'&&(shared===0||shared===3)?'?':states[shared],n,branches}
 }
 function evaluate(rule,formula,input){
   need(rule&&Object.keys(rule).length===3&&profiles.some(t=>['missing','conflict','output'].every(k=>Object.hasOwn(rule,k)&&rule[k]===t.rule[k])),'Unknown foundation rule.');
   const z=parse(formula);
   need(input&&z.atoms.every(k=>Object.hasOwn(input,k)&&states.includes(input[k])),'Give T, F, B or N for every atom used.');
   return solve(rule,z,input,true)
 }
 const pool=['P','!P','P|!P','P&!P','P&Q','P|Q','!(P&Q)','!P|Q','(P|!P)&Q','(P&Q)|(!P&R)','(P&Q)|(!P&Q)','(P|Q)&(!P|R)'];
 function assignments(z,fn){
   const x={P:'N',Q:'N',R:'N'};
   function walk(j){if(j===z.atoms.length){fn({...x});return}for(const u of states){x[z.atoms[j]]=u;walk(j+1)}}
   walk(0)
 }
 // Find an unanswered comparison that separates the most pairs of
 // candidate profiles. A reader supplies the outcome independently.
 function challenge(ids,lens,excluded=[]){
   need(Array.isArray(ids)&&new Set(ids).size===ids.length&&ids.length&&ids.every(x=>profiles.some(t=>t.id===x))&&['record','fact'].includes(lens),'Use distinct known profiles and one comparison task.');
   const tests=profiles.filter(p=>ids.includes(p.id));let best=null,tried=0;
   const signature=(z,x)=>z.program.join('')+':'+z.atoms.map(k=>x[k]).join('');
   const asked=new Set(excluded.map(y=>signature(parse(y.formula),y)));
   for(const formula of pool){
     const z=parse(formula);
     assignments(z,x=>{
       if(asked.has(signature(z,x)))return;
       tried++;
       const groups={},answers=tests.map(t=>{
         const s=solve(t.rule,z,x).out;
         return lens==='fact'&&s!=='T'&&s!=='F'?'?':s
       });
       answers.forEach((a,i)=>{(groups[a]??=[]).push(tests[i].id)});
       const separated=(tests.length**2-Object.values(groups).reduce((a,l)=>a+l.length**2,0))/2;
       if(separated>0&&(!best||separated>best.separated))best={...x,formula,groups,separated}
     })
   }
   return {tried,pairs:ids.length*(ids.length-1)/2,best}
 }
 function laws(rule){
   const tests=['P|!P','!(P&!P)','!!P','!(P&Q)|P','!(P&!P)|Q','(P&Q)|(!P&Q)'];
   return tests.map((formula,i)=>{
     const z=parse(formula),row={formula,compare:i===2?'P':i===5?'Q':'T',match:0,differ:0,stop:0,example:null};
     assignments(z,x=>{
       const got=evaluate(rule,formula,x).support;
       const target=row.compare==='T'?'T':evaluate(rule,row.compare,x).support;
       if(got===null){row.stop++;return}
       if(got===target)row.match++;else{row.differ++;if(!row.example)row.example={...x,got,target}}
     });
     return row
   })
 }
 function dual(formula,input){
   const z=parse(formula);
   need(input&&z.atoms.every(k=>Object.hasOwn(input,k))&&keys.every(k=>!Object.hasOwn(input,k)||states.includes(input[k])),'Use valid evidence for the dual test.');
   const s=[];
   for(const t of z.program){
     if(t==='!')s.push('!'+s.pop());
     else if(t==='&'||t==='|'){const b=s.pop(),a=s.pop();s.push('('+a+(t==='&'?'|':'&')+b+')')}
     else s.push(t)
   }
   return {formula:s[0],input:Object.fromEntries(keys.filter(k=>Object.hasOwn(input,k)).map(k=>[k,input[k]==='T'?'F':input[k]==='F'?'T':input[k]]))}
 }
 return Object.freeze({profiles,parse,physical,evaluate,challenge,laws,dual})
})();

// Reversible treatment of missing and conflicting evidence. The sign
// represents a procedure. It carries no assertion or case-specific truth.
const Seal18=(()=>{
 'use strict';
 const need=(b,s)=>{if(!b)throw Error(s||'Invalid Pari reasoning standard.')};
 const options={missing:['gap','split','false'],conflict:['stop','both','split'],output:['record','decide']};
 function valid(rule){
   need(rule&&typeof rule==='object'&&!Array.isArray(rule)&&Object.keys(rule).length===3&&Object.keys(options).every(k=>Object.hasOwn(rule,k)&&options[k].includes(rule[k])),'Choose one permitted missing, conflict and output policy.')
 }
 function words(r){
   return 'missing = '+r.missing+'\nconflict = '+r.conflict+'\nalternatives = intersect support\noutput = '+r.output
 }
 function readText(t){
   need(typeof t==='string'&&t.length<=512);
   const m=/^missing = (gap|split|false)\nconflict = (stop|both|split)\nalternatives = intersect support\noutput = (record|decide)$/.exec(t.trim().replace(/\r\n/g,'\n'));
   need(m,'Supply the four lines for missing evidence, conflict, common support and output.');
   return {missing:m[1],conflict:m[2],output:m[3]}
 }
 const ink='#113e36',paper='#fbfaf5',line='#bdcec4',green='#006751',mint='#bceacb',grey='#48665e',rust='#a1441e',quiet='#778d85';
 const text=(x,y,s,size=15,c=ink,a='start',weight='normal',sp=0)=>'<text x="'+x+'" y="'+y+'" font-family="DejaVu Sans, sans-serif" font-size="'+size+'" font-weight="'+weight+'" text-anchor="'+a+'" fill="'+c+'" letter-spacing="'+sp+'">'+s+'</text>';
 const cap=(x,y,s,c=green)=>text(x,y,s,12,c,'start','bold',1.2);
 const box=(x,y,w,h,c,r=0,b='none',sw=1)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" stroke="'+b+'" stroke-width="'+sw+'" fill="'+c+'"/>';
 const dot=(x,y,r,c,b='none',w=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+b+'" stroke-width="'+w+'"/>';
 const path=(d,c,w=2.5)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>';
 // A capsule binds the two independent evidence slots in a single world.
 // Shape and position suffice even without the explanatory text or colour.
 function socket(x,y,s){
   const p=s==='T'||s==='B',n=s==='F'||s==='B';
   return box(x-35,y-18,70,36,'#ffffff',18,line,1.5)+
     dot(x-15,y,10,p?green:paper,p?green:quiet,1.5)+
     box(x+5,y-10,20,20,n?rust:paper,3,n?rust:quiet,1.5)+
     (p?path('M '+(x-20)+' '+y+' h 10 m -5 -5 v 10','#fff'):'')+
     (n?path('M '+(x+10)+' '+y+' h 10','#fff'):'')
 }
 function arrow(x,y,c=green){return path('M '+(x-7)+' '+(y-7)+' l 7 7 l -7 7',c)}
 function flow(x,initial,policy){
   let t=socket(x+56,151,initial);
   if(policy==='stop'){
     t+=path('M '+(x+96)+' 151 H '+(x+181),rust)+arrow(x+181,151,rust);
     t+=path('M '+(x+194)+' 125 V 177',rust,6)
   }else if(policy==='split'){
     for(const [y,s] of [[124,'T'],[178,'F']]){
       t+=path('M '+(x+96)+' 151 H '+(x+112)+' C '+(x+133)+' 151 '+(x+126)+' '+y+' '+(x+150)+' '+y+' H '+(x+168),green)+arrow(x+168,y)+socket(x+209,y,s)
     }
   }else{
     t+=path('M '+(x+96)+' 151 H '+(x+168),green)+arrow(x+168,151);
     t+=socket(x+209,151,policy==='false'?'F':initial)
   }
   const note={stop:['Stop','Withhold the whole case.'],split:['Split','Explore both alternatives.'],gap:['Gap','Leave both slots empty.'],both:['Both','Keep both signs together.'],false:['False','Default to negative support.']}[policy];
   return t+text(x+132,222,note[0],17,ink,'middle','bold')+text(x+132,246,note[1],15,grey,'middle')
 }
 function output(k){
   const keep=k==='record';
   let t=cap(555,82,'03   OUTPUT')+text(837,82,keep?'Record':'Decide',15,ink,'end','bold');
   for(const [i,s] of ['T','F','B','N'].entries()){
     const y=111+i*43,pass=i<2||keep;
     t+=socket(592,y,s)+path('M 633 '+y+' H 669',pass?green:rust)+
       (pass?arrow(669,y):path('M 671 '+(y-10)+' v 20',rust,4))+
       text(687,y+5,pass?['T   Positive','F   Negative','B   Both','N   Neither'][i]:'Withhold',15,pass?ink:rust)
   }
   return t
 }
 function draw(r){
   return '<svg xmlns="http://www.w3.org/2000/svg" width="860" height="320" viewBox="0 0 860 320" role="img" aria-label="Reasoning standard">'+
     box(1,1,858,318,paper,16,line)+box(1,1,858,52,ink,15)+box(1,27,858,26,ink)+
     cap(22,32,'REASONING STANDARD',mint)+
     dot(343,27,11,mint)+path('M 338 27 h 10 m -5 -5 v 10',ink)+text(363,32,'Positive',15,paper)+
     box(464,16,22,22,'#f6c6a9',3)+path('M 470 27 h 10',ink)+text(496,32,'Negative',15,paper)+
     dot(616,27,9,ink,paper,1.5)+box(634,18,18,18,ink,3,paper,1.5)+text(663,32,'Empty means absent',15,paper)+
     box(265,53,1,215,line)+box(530,53,1,215,line)+box(1,268,858,1,line)+
     cap(21,82,'01   MISSING EVIDENCE')+cap(286,82,'02   CONFLICT')+flow(0,'N',r.missing)+flow(265,'B',r.conflict)+output(r.output)+
     text(430,300,'Across alternatives, keep only the support shared by every branch.',16,grey,'middle')+'</svg>'
 }
 function write(rule){valid(rule);return {text:words(rule),svg:draw(rule)}}
 const strip=s=>s.replace(/<text\b[^>]*>[^<]*<\/text>/g,'');
 function readGeometry(input){
   need(typeof input==='string'&&input.length<30000);
   const s=strip(input.trim());
   // Identify both forks by their first branch, negative default by the
   // right-hand slot of the first result and refusal by its terminal bar.
   const fork=x=>s.includes('d="M '+(x+96)+' 151 H '+(x+112)+' C '+(x+133)+' 151 '+(x+126)+' 124 ');
   const missing=fork(0)?'split':s.includes('d="M 219 151 h 10"')?'false':'gap';
   const conflict=fork(265)?'split':s.includes('d="M 459 125 V 177"')?'stop':'both';
   const output=s.includes('d="M 671 187 v 20"')?'decide':'record';
   const rule={missing,conflict,output};
   need(strip(draw(rule))===s,'Noncanonical paths or damaged reasoning standard.');
   return rule
 }
 function readSVG(input){
   const rule=readGeometry(input);
   need(draw(rule)===input.trim(),'The geometry and wording must agree in a canonical sign.');
   return rule
 }
 return Object.freeze({write,readSVG,readGeometry,readText})
})();

// Finite positive justifications. Each rule conjoins its premises. Multiple
// rules for a head give alternatives. Only declared leaves may seed a proof.
const Grounds18=(()=>{
 'use strict';
 const modes=Object.freeze({
   routes:'Two routes to the same conclusion',alternative:'A foundation outside both systems',
   cycle:'A source and its own bulletin',self:'A claim endorses itself',
   anchored:'A cycle with external evidence',open:'A missing premise',
   regress:'A reviewer for every reviewer',finite:'A long but anchored review',
   blocked:'A cycle with a missing premise'
 });
 const limits=Object.freeze({leaves:10,rules:32,premises:6,systems:8,chains:6,names:48,depth:1000000000});
 const need=(ok,s)=>{if(!ok)throw Error(s)};
 const name=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(s);
 const list=(a,n)=>Array.isArray(a)&&a.length<=n;
 const distinct=a=>new Set(a).size===a.length;
 const names=(a,n)=>list(a,n)&&Array.from(a).every(name)&&distinct(a);
 const shape=(a,keys)=>!!a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).length===keys.length&&keys.every(k=>Object.hasOwn(a,k));
 const contained=(xs,ys)=>xs.every(x=>ys.includes(x));
 const minus=(a,b)=>a.filter(x=>!b.includes(x));
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const copy=x=>JSON.parse(JSON.stringify(x));
 function validate(input){
   need(shape(input,['goal','observations','assumptions','rules','systems','chains'])&&name(input.goal),'Supply a named goal, observations, assumptions, rules, systems and chains.');
   const {goal,observations,assumptions,rules,systems,chains}=input;
   need(names(observations,10)&&names(assumptions,10)&&names([...observations,...assumptions],10),'Use up to ten distinct observation and assumption names in total.');
   const leaves=[...observations,...assumptions],all=new Set([goal,...leaves]);
   need(list(chains,limits.chains),'Use at most six review chains.');
   const reserved=new Set(leaves);
   for(const t of chains){
     need(shape(t,['claim','base','anchor'])&&name(t.claim)&&!reserved.has(t.claim),'A chain needs an exclusive claim name, a base and an anchor.');
     need(t.base===null?t.anchor===null:Number.isInteger(t.base)&&t.base>=0&&t.base<=limits.depth&&leaves.includes(t.anchor),
       'A finite chain requires a base between 0 and 1000000000 and a declared leaf as its anchor. Use two nulls for unbounded regress.');
     all.add(t.claim);reserved.add(t.claim)
   }
   need(list(rules,limits.rules),'Use at most 32 justification rules.');
   for(const r of rules){
     need(shape(r,['id','if','then'])&&name(r.id)&&!['observation','assumption','chain'].includes(r.id)&&name(r.then)&&names(r.if,limits.premises)&&r.if.length,
       'Use a rule identifier, a list of one to six distinct premises and a conclusion.');
     need(!reserved.has(r.then),'A declared leaf or review chain cannot also head a rule.');
     all.add(r.then);for(const x of r.if)all.add(x)
   }
   need(distinct(rules.map(r=>r.id)),'Use distinct rule identifiers.');
   need(all.size<=limits.names,'Use at most 48 claim names.');
   need(list(systems,limits.systems),'Use at most eight systems.');
   for(const t of systems){
     need(shape(t,['name','accept'])&&name(t.name)&&names(t.accept,limits.leaves)&&contained(t.accept,assumptions),'A named system may accept only declared assumptions.')
   }
   need(distinct(systems.map(t=>t.name)),'Use distinct system names.');
   return copy(input)
 }
 // Minimal elements by inclusion. This also removes repeated candidates.
 function minimal(sets){
   const kept=[];
   for(const s of sets.sort((a,b)=>a.length-b.length))if(!kept.some(t=>contained(t,s)))kept.push(s);
   return kept
 }
 function graph(input){
   const {goal,rules,chains,observations,assumptions}=input;
   const allLeaves=observations.concat(assumptions),links=new Map(),clauses=new Map();
   function add(head,slots,id){
     if(!links.has(head))links.set(head,[]);
     links.get(head).push(...slots.map(claim=>({claim,id})))
   }
   for(const r of rules){
     add(r.then,r.if,r.id);
     if(!clauses.has(r.then))clauses.set(r.then,[]);
     clauses.get(r.then).push(r.if)
   }
   for(const t of chains)add(t.claim,t.base===null?[]:[t.anchor],'chain');
   const next=x=>links.get(x)||[];
   function reach(x){
     const seen=new Set([x]);
     for(const k of seen)for(const u of next(k))seen.add(u.claim);
     return seen
   }
   const relevant=[...reach(goal)],missing=relevant.filter(x=>!allLeaves.includes(x)&&!links.has(x));
   const ends=chains.filter(t=>relevant.includes(t.claim)).map(({claim,base,anchor})=>{
     const prefix=Array.from({length:base===null?4:Math.min(4,base+1)},(_,i)=>claim+'('+i+')');
     return {claim,base,anchor,prefix,status:base===null?'regress':'finite',
       terminal:base===null?null:claim+'('+base+')',schema:claim+'(n) needs '+claim+'(n+1)'+(base===null?' for every n ≥ 0.':' for 0 ≤ n < '+base+'.')}
   });
   // Diagnostics vary three obstacles separately. No relaxation ever enters
   // the successful proof path. The circular test uses a greatest fixed point.
   function closure(leaves,relax=[],record=false){
     const present=new Set(leaves),reasons=new Map();
     if(record)for(const x of leaves)reasons.set(x,{claim:x,by:observations.includes(x)?'observation':'assumption',from:[]});
     if(relax.includes('open'))for(const x of missing)present.add(x);
     for(const t of ends){
       if(t.base===null?!relax.includes('regress'):!present.has(t.anchor))continue;
       present.add(t.claim);
       if(record)reasons.set(t.claim,{claim:t.claim,by:'chain',from:[t.anchor],base:t.base})
     }
     const greatest=relax.includes('circular');
     if(greatest)for(const k of clauses.keys())present.add(k);
     let change=true;
     while(change){
       change=false;
       if(greatest){
         for(const [head,bodies] of clauses){
           if(present.has(head)&&!bodies.some(terms=>terms.every(k=>present.has(k)))){present.delete(head);change=true}
         }
       }else for(const r of rules){
         if(!present.has(r.then)&&r.if.every(k=>present.has(k))){
           present.add(r.then);change=true;
           if(record)reasons.set(r.then,{claim:r.then,by:r.id,from:r.if.slice()})
         }
       }
     }
     const proof=[];
     if(record&&present.has(goal)){
       const used=new Set();
       function explain(x){
         if(used.has(x))return;
         const step=reasons.get(x);
         for(const dep of step.from)explain(dep);
         proof.push(step);used.add(x)
       }
       explain(goal)
     }
     return {present,proof,holds:present.has(goal)}
   }
   const grounded=closure(allLeaves).present,permissive=closure(allLeaves,['circular']).present;
   const reaches=new Map(relevant.map(n=>[n,reach(n)]));
   function loop(members){
     const root=members[0],q=[{path:[root],via:[]}],seen=new Set([root]);
     for(const item of q){
       for(const edge of next(item.path[item.path.length-1])){
         const n=edge.claim;
         if(!members.includes(n))continue;
         const z={path:[...item.path,n],via:[...item.via,edge.id]};
         if(n===root&&(members.length===1||item.path.length>1))return z;
         if(!seen.has(n)){seen.add(n);q.push(z)}
       }
     }
     throw Error('A cyclic component lacks a witness.')
   }
   const seen=new Set(),cycles=[];
   for(const x of relevant){
     if(seen.has(x))continue;
     const members=relevant.filter(y=>reaches.get(x).has(y)&&reaches.get(y).has(x));
     for(const y of members)seen.add(y);
     if(members.length===1&&!next(x).some(z=>z.claim===x))continue;
     const anchored=members.every(k=>grounded.has(k));
     const kind=anchored?'anchored':members.some(k=>grounded.has(k))?'partial':members.some(k=>permissive.has(k))?'circular':'blocked';
     cycles.push({members,anchored,kind,...loop(members)})
   }
   const obstacles=[];
   if(!grounded.has(goal)){
     const types=['open','circular','regress'];
     for(let i=1;i<8;i++){
       const relax=types.filter((_,k)=>i&(1<<k));
       if(!obstacles.some(a=>contained(a,relax))&&closure(allLeaves,relax).holds)obstacles.push(relax)
     }
   }
   return {allLeaves,closure,relevant,missing,cycles,chains:ends,obstacles}
 }
 // A strict subset always has a smaller positive bit mask, so visiting all
 // masks in order obtains the entire antichain, including longer routes.
 function run(raw){
   const input=validate(raw),{goal,observations,assumptions}=input;
   const {allLeaves,closure,relevant,cycles,chains,missing,obstacles}=graph(input);
   const supports=[],supportMasks=[],cuts=[],cutMasks=[];
   const namesOf=m=>allLeaves.filter((_,j)=>(1<<j)&m);
   const split=m=>({assumptions:assumptions.filter(x=>namesOf(m).includes(x)),observations:observations.filter(x=>namesOf(m).includes(x))});
   const top=1<<allLeaves.length;
   for(let m=1;m<top;m++){
     if(supportMasks.some(q=>(q&m)===q))continue;
     const result=closure(namesOf(m),[],true);
     if(!result.holds)continue;
     supportMasks.push(m);
     supports.push({id:'S'+(supports.length+1),...split(m),proof:result.proof})
   }
   const grounded=!!supports.length;
   if(grounded)for(let m=1;m<top;m++){
     if(cutMasks.some(q=>(q&m)===q))continue;
     if(supportMasks.every(q=>q&m)){cutMasks.push(m);cuts.push(split(m))}
   }
   const always=(xs,field)=>xs.length?xs[0][field].filter(p=>xs.every(u=>u[field].includes(p))):[];
   const necessary=always(supports,'assumptions'),requiredObservations=always(supports,'observations');
   const foundations=minimal(supports.map(r=>r.assumptions.slice()));
   const systems=input.systems.map(({name,accept})=>{
     const admitted=supports.filter(s=>contained(s.assumptions,accept));
     const additions=admitted.length?[]:minimal(foundations.map(ps=>minus(ps,accept)));
     return {name,accept,grounded:!!admitted.length,supports:admitted.map(u=>u.id),necessary:always(admitted,'assumptions'),additions}
   });
   const available=supports.filter(s=>systems.some(t=>t.supports.includes(s.id)));
   const common=always(available,'assumptions');
   const challenges=minus(common,necessary).map(assumption=>{
     const witness=supports.find(s=>!s.assumptions.includes(assumption));
     return {assumption,support:witness.id}
   });
   const status=grounded?'grounded':obstacles.length===1&&obstacles[0].length===1?obstacles[0][0]:'blocked';
   const summary={
     grounded:'A finite proof follows from declared leaves. The necessity test is relative to the available rules and leaves.',
     circular:'The goal can sustain itself in a loop but no finite proof reaches it from the declared leaves.',
     open:'An undeclared premise prevents a finite proof. The missing step has no supplied justification.',
     regress:'Every finite prefix still depends on another review. The specified chain has no terminal anchor.',
     blocked:'Several kinds of obstacle prevent a finite proof. Inspect which relaxations must be combined or can substitute for each other.'
   }[status];
   return {input,goal,status,grounded,summary,supports,necessary,observations:requiredObservations,
     dispensable:grounded?minus(assumptions,necessary):[],foundations,cuts,systems,common,challenges,
     successful:systems.filter(y=>y.grounded).map(y=>y.name),available:available.map(s=>s.id),
     relevant,cycles,chains,missing,obstacles}
 }
 function verify(d){try{return equal(run(d.input),d)}catch(e){return false}}
 function example(mode='routes'){
   need(typeof mode==='string'&&Object.hasOwn(modes,mode),'Unknown grounding example.');
   const z={goal:'LampOn',observations:[],assumptions:[],rules:[],systems:[],chains:[]};
   const r=(head,...ifAll)=>z.rules.push({id:'R'+(z.rules.length+1),if:ifAll,then:head});
   if(mode==='routes'||mode==='alternative'){
     z.observations=['MeterSignal','Image'];
     z.assumptions=['SameLamp','MeterTrusted','CameraTrusted'];
     r('MeterCase','MeterSignal','MeterTrusted');
     r('CameraCase','Image','CameraTrusted');
     r('LampOn','MeterCase','SameLamp');
     r('LampOn','CameraCase','SameLamp');
     z.systems=[{name:'Instrument',accept:['SameLamp','MeterTrusted']},{name:'Visual',accept:['SameLamp','CameraTrusted']},{name:'Sceptic',accept:['SameLamp']}];
     if(mode==='alternative'){
       z.observations.push('DirectSight');z.assumptions.push('WitnessTrusted');
       r('LampOn','DirectSight','WitnessTrusted')
     }
   }else if(mode==='self'){
     z.goal='Certified';r('Certified','Certified')
   }else if(['cycle','anchored','blocked'].includes(mode)){
     z.goal='BulletinSound';
     r('BulletinSound','PublisherTrusted');r('PublisherTrusted','BulletinSound',...(mode==='blocked'?['UnsignedRecord']:[]));
     if(mode==='anchored'){
       z.observations=['AuditRecord'];z.assumptions=['AuditorTrusted'];
       r('PublisherTrusted','AuditRecord','AuditorTrusted')
     }
   }else if(mode==='open'){
     z.goal='BulletinSound';z.observations=['Bulletin'];
     r('BulletinSound','Bulletin','PublisherTrusted')
   }else{
     const finite=mode==='finite';
     z.goal='PublisherTrusted';
     if(finite)z.assumptions.push('FinalReviewerTrusted');
     z.chains.push({claim:'Audit',base:finite?250000:null,anchor:finite?'FinalReviewerTrusted':null});
     r('PublisherTrusted','Audit')
   }
   return z
 }
 const demo=mode=>run(example(mode));
 return Object.freeze({modes,limits,example,run,demo,verify})
})();

// Epistemic boundaries in a finite response table. Every reading is binary,
// deterministic, repeatable, unit cost and leaves the world unchanged.
// Coordinates of bits follow operators. Coordinates of signatures follow
// the displayed, canonical allowed list. No target is available as an oracle.
const Boundary18=(()=>{
 'use strict';
 const modes=Object.freeze({sealed:'A hidden signal',adaptive:'Follow the selected line',budget:'Only one reading left',
   irreducible:'A blind spot in every test',settled:'Two readings recorded',switch:'Reopen the 0.17 switch'});
 const need=(ok,s)=>{if(!ok)throw Error(s)};
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const exact=(x,ks)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>own(x,k));
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const copy=a=>JSON.parse(JSON.stringify(a));
 const key=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(x);
 const bit=n=>n===0||n===1;
 const cash=n=>Number.isInteger(n)&&n>=0&&n<=8;
 const names=(xs,op)=>{
   need(Array.isArray(xs)&&xs.length<=8&&Array.from(xs).every(k=>key(k)&&(!op||op.includes(k)))&&new Set(xs).size===xs.length,
     'Use up to eight distinct declared test names.');
   return op?op.filter(k=>xs.includes(k)):xs.slice()
 };
 function table(spec){
   const operators=names(spec.operators),allowed=names(spec.allowed,operators),budget=spec.budget,question=spec.question;
   need(typeof question==='string'&&question.trim()&&question.length<=180&&!/[\x00-\x1f\x7f]/.test(question),'Give one yes or no question of up to 180 characters.');
   need(cash(budget),'Use an integer reading budget from 0 to 8.');
   need(Array.isArray(spec.worlds)&&spec.worlds.length<=64,'Declare at most 64 worlds.');
   const ids=new Set(),worlds=Array.from(spec.worlds,r=>{
     need(exact(r,['id','target','bits'])&&key(r.id)&&!ids.has(r.id)&&bit(r.target)&&typeof r.bits==='string'&&
       r.bits.length===operators.length&&/^[01]*$/.test(r.bits),'Each world needs a distinct identifier, binary target and one binary digit per test.');
     ids.add(r.id);return {id:r.id,target:r.target,bits:r.bits}
   });
   return {question,operators,worlds,allowed,budget}
 }
 // Recreate the 0.17 possible worlds from the original evidence and branch
 // history each time. No caller-supplied predictions or world table accepted.
 function source17(switch17,keep){
   need(typeof keep==='boolean','Choose whether the optional switch assumptions are retained.');
   const active=Causal17.run(switch17);
   // A 64-row source can have further observation steps. Repeated rows
   // impose identical constraints on deterministic worlds. Retain the full
   // original audit in switch17 and deduplicate only for this second fit.
   const rows=[...new Map(active.rows.map(r=>[[r.background,r.mode,r.x,r.y].join('/'),r])).values()];
   const raw=Causal17.run({rows,assumptions:[],goal:active.goal});
   const d=keep?active:raw;
   const operators=['Ax','Ay','Bx','By','Aoff','Aon','Boff','Bon'];
   const worlds=d.worlds.map(w=>({id:w.id,target:Number(w.holds),
     bits:[w.A.x,w.A['y'+w.A.x],w.B.x,w.B['y'+w.B.x],w.A.y0,w.A.y1,w.B.y0,w.B.y1].join('')}));
   const snap=x=>({status:x.status,n:x.n});
   const bridge={keep,assumptions:active.assumptions,goal:active.goal,
     withAssumptions:snap(active),withoutAssumptions:snap(raw)};
   return {source:{switch17:active.input,keep},bridge,
     spec:table({question:d.question,operators,worlds,allowed:operators.slice(0,4),budget:2})}
 }
 function split(spec){
   const supplied=own(spec||{},'steps');
   const keys=supplied?['steps']:[];
   if(exact(spec,['switch17','keep',...keys]))return source17(spec.switch17,spec.keep);
   need(exact(spec,['question','operators','worlds','allowed','budget',...keys]),'Use a response table or a 0.17 switch input.');
   const base=table(spec);
   return {source:base,spec:base,bridge:null}
 }
 function classify(rows,ops,tests){
   const pos=tests.map(t=>ops.indexOf(t)),groups=new Map();
   for(const r of rows){
     const signature=pos.map(i=>r.bits[i]).join('');
     if(!groups.has(signature))groups.set(signature,{signature,ids:[],yes:0,no:0});
     const g=groups.get(signature);g.ids.push(r.id);g[r.target?'yes':'no']++
   }
   const classes=[...groups.values()],g=classes.find(t=>t.yes&&t.no);
   const witness=!g?null:{yes:rows.find(w=>w.target&&g.ids.includes(w.id)).id,
     no:rows.find(w=>!w.target&&g.ids.includes(w.id)).id,signature:g.signature};
   return {classes,witness}
 }
 // Return all inclusion-minimal subsets, including [] when it suffices.
 function frontier(candidates,test){
   const sets=candidates.reduce((a,t)=>a.concat(a.map(s=>s.concat(t))),[[]]).sort((a,b)=>a.length-b.length);
   const out=[];
   for(const q of sets)if(!out.some(s=>s.every(v=>q.includes(v)))&&test(q))out.push(q);
   return out
 }
 // Exact dynamic programme. An already inspected operator is constant on
 // the remaining worlds, so nonconstant splits alone suffice. The caller
 // first proves full distinguishability. Memo keys use local row indices.
 function strategy(rows,operators,available){
   const memo=new Map(),indices=available.map(t=>operators.indexOf(t));
   function walk(sub){
     const k=sub.join(',');
     if(memo.has(k))return memo.get(k);
     const n=sub.length,y=sub.reduce((s,i)=>s+rows[i].target,0),answer=!y?0:y===n?1:null;
     let best={op:null,n,depth:0,answer,branches:[]};
     if(answer===null){
       let min=Infinity;
       for(const j of indices){
         const parts=[[],[]];
         for(const i of sub)parts[Number(rows[i].bits[j])].push(i);
         if(!parts[0].length||!parts[1].length)continue;
         const a=walk(parts[0]);
         if(a.depth+1>=min)continue;
         const b=walk(parts[1]),cost=1+Math.max(a.depth,b.depth);
         if(cost<min){
           min=cost;best={op:operators[j],n,depth:cost,answer:null,branches:[{value:0,...a},{value:1,...b}]};
           if(cost===1)break
         }
       }
       need(min<Infinity,'Indistinguishable target labels in the supplied test set.')
     }
     memo.set(k,best);return best
   }
   return walk(rows.map((w,i)=>i))
 }
 function analyse(question,operators,worlds,allowed,budget){
   const ids=worlds.map(w=>w.id),n=ids.length,yes=worlds.filter(w=>w.target===1).length,no=n-yes;
   const answer=!n?null:!yes?0:!no?1:null;
   const dormant=operators.filter(k=>!allowed.includes(k));
   const {classes,witness}=classify(worlds,operators,allowed);
   const locked=witness?classify(worlds,operators,operators).witness:null;
   const solvable=ops=>!classify(worlds,operators,ops).witness;
   const plan=n&&!witness?strategy(worlds,operators,allowed):null,depth=plan?plan.depth:null;
   const status=!n?'conflict':answer!==null?'settled':witness?'barrier':depth>budget?'budget':'discoverable';
   const indivisible=classes.filter(x=>x.yes&&x.no),ambiguous=indivisible.reduce((a,x)=>a+x.ids.length,0);
   const fixed=plan?frontier(allowed,solvable):[];
   const extensions=witness&&!locked?frontier(dormant,add=>solvable(allowed.concat(add))).map(add=>{
     const ops=operators.filter(k=>allowed.includes(k)||add.includes(k));
     const depth=strategy(worlds,operators,ops).depth;
     return {add,depth,extra:Math.max(0,depth-budget)}
   }).sort((a,b)=>a.add.length-b.add.length||a.depth-b.depth):[];
   // A voluntary reading can identify an answer in part of the table even
   // when no strategy guarantees an answer for all possible responses.
   const readings=!n||answer!==null||!budget?[]:allowed.filter(k=>{
     const i=operators.indexOf(k);
     return worlds.some(r=>r.bits[i]!==worlds[0].bits[i])
   });
   const probe=status==='discoverable'?{op:plan.op,branches:plan.branches.map(({value,n,depth,answer,op})=>({value,n,depth,answer,op}))}:null;
   const summary=status==='conflict'?'No compatible world remains. No conclusion follows.':
     status==='settled'?'Every remaining world answers '+(answer?'yes.':'no.'):
     status==='barrier'?(locked?'Opposed worlds still agree on every declared test, including the dormant ones.':
       'At least one pair of worlds gives opposite answers and identical available readings. No plan can guarantee an answer with the current tests.'):
     status==='budget'?'The shortest guaranteed plan needs '+depth+' readings in the worst case. The remaining budget is '+budget+'.':
       'The answer is open. A branching plan can settle it in at most '+depth+' more reading'+(depth===1?'':'s')+'.';
   return {question,operators,worlds,allowed,dormant,budget,status,summary,answer,n,yes,no,ids,
     classes,ambiguous,witness,locked,depth,plan,probe,readings,extensions,fixed,fixedDepth:fixed.length?fixed[0].length:null}
 }
 const summary=d=>({status:d.status,n:d.n,answer:d.answer,depth:d.depth,budget:d.budget,allowed:d.allowed});
 function run(input){
   const {spec,source,bridge}=split(input);
   const steps=own(input,'steps')?input.steps:[];
   need(Array.isArray(steps)&&steps.length<=24,'Use at most 24 recorded steps.');
   const normalized={...source,steps:[]},history=[];
   let d=analyse(spec.question,spec.operators,spec.worlds,spec.allowed,spec.budget),funded=spec.budget;
   for(const s of steps){
     let {worlds,allowed,budget}=d;
     const prior=summary(d);let t,action;
     if(exact(s,['op','test','value'])&&(s.op==='observe'||s.op==='read')){
       if(s.op==='observe')need(d.probe&&s.test===d.probe.op,'Follow the guaranteed plan for a planned observation.');
       need(d.readings.includes(s.test)&&bit(s.value),'Supply 0 or 1 for a variable reading within budget.');
       worlds=worlds.filter(w=>Number(w.bits[d.operators.indexOf(s.test)])===s.value);budget--;
       t={op:s.op,test:s.test,value:s.value};
       action=(s.op==='read'?'Voluntary reading of ':'Planned reading of ')+s.test+' gave '+s.value+'.'
     }else if(exact(s,['op','add'])&&s.op==='extend'){
       const add=names(s.add,d.dormant);
       need(d.extensions.some(x=>same(add,x.add)),'Admit an inclusion-minimal extension proposed for this boundary.');
       allowed=d.operators.filter(k=>allowed.includes(k)||add.includes(k));
       t={op:'extend',add};action='Admitted '+add.join(', ')+'.'
     }else{
       need(exact(s,['op','extra'])&&s.op==='fund'&&d.status==='budget'&&cash(s.extra)&&s.extra>0&&funded+s.extra<=8,
         'Add a positive integer to a binding budget, with at most eight readings in all.');
       funded+=s.extra;budget+=s.extra;
       t={op:'fund',extra:s.extra};action='Added '+s.extra+' to the reading budget.'
     }
     d=analyse(spec.question,spec.operators,worlds,allowed,budget);
     normalized.steps.push(t);history.push({action,prior,after:summary(d),...t})
   }
   return copy({input:normalized,bridge,...d,history})
 }
 function verify(d){try{return same(run(d.input),d)}catch(e){return false}}
 function advance(d,step){
   need(verify(d),'Replay changed the boundary. Restore the original record before advancing.');
   return run({...d.input,steps:[...d.input.steps,step]})
 }
 function observe(d,value){return advance(d,{op:'observe',test:d&&d.probe?d.probe.op:null,value})}
 function read(d,test,value){return advance(d,{op:'read',test,value})}
 function extend(d,add){return advance(d,{op:'extend',add})}
 function fund(d,extra){return advance(d,{op:'fund',extra})}
 function from17(raw,keep=true){
   const r=typeof raw==='string'?JSON.parse(raw):raw;
   const causal=r&&r.format===Know17.format?Know17.replay(r).causal:r;
   need(Causal17.verify(causal),'Use an unaltered 0.17 Knowledge audit or switch report.');
   return run({switch17:causal.input,keep,steps:[]})
 }
 function example(mode='sealed'){
   need(typeof mode==='string'&&own(modes,mode),'Unknown boundary example.');
   if(mode==='switch')return from17(Causal17.demo('association')).input;
   const blank=mode==='irreducible',operators=blank?['Route','Mismatch']:['Route','Left','Right','Mismatch'];
   const worlds=[];
   for(const q of [0,1])for(const l of [0,1])for(const r of [0,1]){
     const triple=''+q+l+r;
     worlds.push({id:'W'+triple,target:q?r:l,bits:(blank?String(q):triple)+(l^r)})
   }
   const allowed=mode==='sealed'||blank?['Route']:operators.slice(0,3);
   const steps=mode==='settled'?[{op:'observe',test:'Route',value:1},{op:'observe',test:'Right',value:0}]:[];
   return {question:'Is the selected line carrying a signal?',operators,worlds,allowed,budget:mode==='budget'?1:2,steps}
 }
 const demo=mode=>run(example(mode));
 return Object.freeze({modes,example,demo,run,verify,observe,read,extend,fund,from17})
})();

// Simulated dossiers. The archive evaluator uses independent positive and
// negative wires. The measured state is set separately at the apparatus.
const Cases18=(()=>{
 'use strict';
 const modes=Object.freeze({archive:'Archive of reports',conflict:'Conflicting reports',register:'Complete register',reverse:'Missing records change',clean:'Only complete early cases',silence:'No informative inputs'});
 const header='id,phase,source,formula,P,Q,R,world,record';
 const phases=['study','choose','check','repeat'],axis=['P','Q','R'];
 // Each entry is a formula and an executable circuit describing its two
 // report channels. Do not use a candidate profile to generate labels.
 const neg=([a,b])=>[b,a],and=([a,b],[c,d])=>[a&&c,b||d],or=([a,b],[c,d])=>[a||c,b&&d];
 const tasks=[
   ['P',p=>p],['!P',p=>neg(p)],['P|!P',p=>or(p,neg(p))],['P&!P',p=>and(p,neg(p))],
   ['P&Q',and],['P|Q',or],['!P|Q',(p,q)=>or(neg(p),q)],['(P&Q)|(!P&R)',(p,q,r)=>or(and(p,q),and(neg(p),r))],
   ['!(Q|R)',(p,q,r)=>neg(or(q,r))],['Q|!Q',(p,q)=>or(q,neg(q))],['Q&!Q',(p,q)=>and(q,neg(q))],
   ['(P|Q)&R',(p,q,r)=>and(or(p,q),r)],['!Q',(p,q)=>neg(q)],['R',(p,q,r)=>r],['(Q|!Q)&R',(p,q,r)=>and(or(q,neg(q)),r)],
   ['(P&!P)|Q',(p,q)=>or(and(p,neg(p)),q)],['!(P&R)|Q',(p,q,r)=>or(neg(and(p,r)),q)]
 ];
 const on=s=>[s==='T'||s==='B',s==='F'||s==='B'];
 function csv(key='archive'){
   if(!Object.hasOwn(modes,key))throw Error('Unknown domain.');
   const rows=[header];let seed=3761;
   const rand=()=>{seed=seed*16807%2147483647;return seed};
   for(const [j,phase] of phases.entries())for(let i=0;i<80;i++){
     const symbols=key==='silence'?'N':key==='clean'&&j<=1?'TF':key==='conflict'?'TFFBBBTB':'TFBN';
     const input=axis.map(()=>symbols[rand()%symbols.length]);
     const random=axis.map(()=>rand()%2);
     const world=input.map((s,k)=>s==='T'?1:s==='F'?0:s==='N'&&key==='register'?0:s==='N'&&key==='reverse'?+(j>=2):random[k]).join('');
     const [formula,circuit]=tasks[(rand()+i)%tasks.length],out=circuit(...input.map(on));
     const ref=out[0]?out[1]?'B':'T':out[1]?'F':'N';
     const id='D'+String(j*80+i+1).padStart(3,'0');
     rows.push([id,phase,'Station'+id,formula,...input,world,ref].join(','))
   }
   rows.push('Open,query,NewStation,'+(key==='conflict'?'P,B,N,T':(key==='register'||key==='reverse'?'P':'P|!P')+',N,B,T')+',???,?');
   return rows.join('\n')
 }
 const task=key=>['archive','conflict'].includes(key)?'record':'fact';
 return Object.freeze({csv,header,modes,task})
})();

// Compare on a fixed panel. Choosing a loss function is an explicit
// commitment. Pareto comparisons require no weights between the two tasks.
const Arena18=(()=>{
 'use strict';
 const L=Logic18,profiles=L.profiles,tasks=['record','fact'],phases=['study','choose','check','repeat'];
 const need=(b,s)=>{if(!b)throw Error(s)},symbol=v=>['T','F','B','N'].includes(v);
 const name=v=>/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(v);
 function parse(csv){
   need(typeof csv==='string'&&csv.length<=350000,'Limit input to 350,000 characters.');
   const [header,...lines]=csv.trim().split(/\r?\n/);
   need(header===Cases18.header&&lines.length<=1025,'Use the specified nine-column header, with up to 1,025 rows.');
   const ids=new Set(),sources=new Map();
   const data=lines.map(l=>{
     const z=l.split(','),[id,phase,source,expr,P,Q,R,world,record]=z;
     need(z.length===9&&name(id)&&name(source)&&!ids.has(id),'Use a unique ID and a source on every nine-field row.');
     need(!sources.has(source)||sources.get(source)===phase,'A source occurs in multiple phases.');
     need([P,Q,R].every(symbol),'Enter T, F, B or N for each reported atom.');
     const query=phase==='query',formula=L.parse(expr).formula;
     need(query?world==='???'&&record==='?':phases.includes(phase)&&/^[01]{3}$/.test(world)&&symbol(record),'Supply three verified bits and a record label. The query alone needs ??? and ?.');
     ids.add(id);sources.set(source,phase);
     return {id,phase,source,formula,P,Q,R,world,record,fact:query?'?':L.physical(formula,world)}
   });
   const complete=data.some(r=>['check','repeat'].includes(r.phase));
   need(data.filter(r=>r.phase==='query').length===1,'Supply exactly one open query.');
   for(const k of phases.slice(0,complete?4:2)){
     const n=data.filter(r=>r.phase===k).length;need(n>=8&&n<=256,'Supply 8 to 256 rows per resolved phase.')
   }
   return data
 }
 const out=(s,lens)=>lens==='fact'&&s!=='T'&&s!=='F'?'?':s;
 function evaluate(rows){
   return rows.map(r=>{
     const z=L.dual(r.formula,r);
     const predictions=profiles.map(p=>L.evaluate(p.rule,r.formula,r).out).join('');
     const swapped=profiles.map(p=>L.evaluate(p.rule,z.formula,z.input).out).join('');
     return {...r,predictions,swapped}
   })
 }
 const index=id=>+id.slice(1)-1;
 function scores(rows,idx){
   const totals={};
   for(const k of tasks){
     let wrong=0,defer=0;
     for(const r of rows){
       const a=out(r.predictions[idx],k);
       if(a==='?')defer++;else if(a!==r[k])wrong++
     }
     totals[k]={wrong,defer,right:rows.length-wrong-defer}
   }
   return totals
 }
 const cost=(t,w)=>w*t.wrong+t.defer;
 function rank(candidates,task,w){
   const p=candidates.map(c=>({id:c.id,choice:cost(c.choose[task],w),study:cost(c.study[task],w)}));
   p.sort((a,b)=>a.choice-b.choice||a.study-b.study||index(a.id)-index(b.id));
   const best=p.filter(t=>t.choice===p[0].choice&&t.study===p[0].study).map(t=>t.id);
   return {best,ranking:p}
 }
 function dominates(a,b){
   return a.every((x,i)=>x<=b[i])&&a.some((x,i)=>x<b[i])
 }
 const vec=c=>tasks.flatMap(t=>[c.choose[t].wrong,c.choose[t].defer]);
 function plan(data,lens,price){
   need(tasks.includes(lens)&&Number.isInteger(price)&&price>=2&&price<=12,'Choose record or fact and a whole error cost from 2 through 12.');
   need(data.length&&data.every(r=>['study','choose'].includes(r.phase)),'Only study and choice can select a logic.');
   const early=evaluate(data),s=early.filter(r=>r.phase==='study'),c=early.filter(r=>r.phase==='choose');
   need(s.length&&c.length,'Both early panels are required.');
   const candidates=profiles.map((p,i)=>({...p,study:scores(s,i),choose:scores(c,i)}));
   const byLens=Object.fromEntries(tasks.map(t=>[t,rank(candidates,t,price)]));
   const {best}=byLens[lens],selected=best[0],other=byLens[lens==='record'?'fact':'record'].best;
   const pareto=candidates.filter(a=>!candidates.some(b=>dominates(vec(b),vec(a)))).map(t=>t.id);
   const tradeoffs=candidates.flatMap((a,i)=>candidates.slice(i+1).map(b=>({left:a.id,right:b.id,relation:dominates(vec(a),vec(b))?'left':dominates(vec(b),vec(a))?'right':vec(a).every((n,j)=>n===vec(b)[j])?'equal':'incomparable'})));
   const sensitivity=Array.from({length:11},(_,i)=>({price:i+2,...Object.fromEntries(tasks.map(t=>[t,rank(candidates,t,i+2).best]))}));
   const necessary={};
   for(const k of ['missing','conflict','output']){
     const chosen=profiles[index(selected)].rule[k];
     const options=[...new Set(best.map(id=>profiles[index(id)].rule[k]))];
     const alternate=byLens[lens].ranking.find(x=>profiles[index(x.id)].rule[k]!==chosen);
     necessary[k]={options,fixed:options.length===1,alternative:alternate.id,penalty:alternate.choice-byLens[lens].ranking[0].choice}
   }
   const duality=candidates.map((t,i)=>{
     const bad=early.filter(r=>{
       const z=r.predictions[i];
       return r.swapped[i]!== (z==='T'?'F':z==='F'?'T':z)
     });
     return {id:t.id,differences:bad.length,first:bad[0]?.id||null}
   });
   const probe=L.challenge(best,lens,early);
   return {candidates,byLens,lens,price,best,selected,other,pareto,tradeoffs,sensitivity,necessary,duality,probe}
 }
 function run(csv,lens='record',price=4){
   const rows=parse(csv),query=rows.find(r=>r.phase==='query'),p=plan(rows.filter(r=>['study','choose'].includes(r.phase)),lens,price);
   const trace=evaluate(rows.filter(r=>r.phase!=='query')),complete=trace.some(t=>t.phase==='check');
   const peers=p.best.map(id=>{
     const rule=profiles[index(id)].rule,answer=L.evaluate(rule,query.formula,query);
     return {id,answer:out(answer.out,lens),evaluation:answer}
   });
   const agree=peers.every(t=>t.answer===peers[0].answer),panels=[];
   for(const phase of phases){
     const cases=trace.filter(r=>r.phase===phase);if(!cases.length)continue;
     const checks=p.best.map(id=>{
       const t=scores(cases,index(id))[lens],loss=cost(t,price);
       return {id,...t,loss,pass:loss<cases.length&&(t.right+t.wrong)*3>=cases.length}
     });
     panels.push({phase,n:cases.length,checks,passed:panels.length>=2?checks.every(t=>t.pass):null})
   }
   const counts={};
   for(const phase of phases)counts[phase]={single:0,wrong:0,missing:0,positive:0};
   const closed=p.best.some(id=>profiles[index(id)].rule.missing==='false'),violations=[];
   for(const t of trace)for(const atom of L.parse(t.formula).atoms){
     const i='PQR'.indexOf(atom),bit=t.world[i],s=t[atom],c=counts[t.phase];
     if(s==='N'){
       c.missing++;if(bit==='1'){c.positive++;if(lens==='fact'&&closed)violations.push({id:t.id,phase:t.phase,atom,report:s,bit,claim:'absence implies false'})}
     }else if(s!=='B'){
       c.single++;
       if((s==='T')!==(bit==='1')){c.wrong++;if(lens==='fact')violations.push({id:t.id,phase:t.phase,atom,report:s,bit,claim:'a one-sided report is reliable'})}
     }
   }
   const assumptions={active:lens==='fact',closed,counts,violations,passed:!violations.length};
   const aggregatePassed=complete&&panels.slice(2).every(t=>t.passed),passed=aggregatePassed&&assumptions.passed,reasons=[];
   if(!assumptions.passed)reasons.push('A required input assumption has a verified counterexample.');
   if(!complete)reasons.push('Both later panels are required.');
   else for(const p of panels.slice(2))if(!p.passed)reasons.push('At least one early winner fails on '+p.phase+'.');
   if(!agree)reasons.push('The leading standards disagree on the query.');
   if(agree&&peers[0].answer==='?')reasons.push('The leading standards cannot issue an answer under this task.');
   const reference=trace.filter(r=>r.record!==r.fact).map(r=>r.id);
   return {plan:p,query,peers,trace,panels,assumptions,aggregatePassed,complete,reference,agree,passed,reasons,answer:reasons.length?'?':peers[0].answer,laws:L.laws(profiles[index(p.selected)].rule)}
 }
 function compare(x,left,right){
   const a=x.plan.candidates.find(z=>z.id===left),b=x.plan.candidates.find(z=>z.id===right);
   need(a&&b,'Choose two known standards.');
   const u=vec(a),v=vec(b),relation=dominates(u,v)?'left':dominates(v,u)?'right':u.every((q,j)=>q===v[j])?'equal':'incomparable';
   const disagreements=x.trace.filter(t=>t.predictions[index(left)]!==t.predictions[index(right)]).map(t=>t.id);
   return {left,right,u,v,relation,disagreements}
 }
 return Object.freeze({parse,run,compare,out,cost})
})();

// Certificates for equality after projection, or a separating input.
// With shared input policies, both programs visit identical branches.
// Overapproximate single-branch signs by closure under all connectives.
// Intersect signs for split alternatives. A common stop always yields '?'.
const Distinguish18=(()=>{
 'use strict';
 const F=Logic18,profiles=F.profiles;
 const pick=id=>profiles.find(p=>p.id===id)?.rule,states='NTFB';
 function range(rule){
   const signs=new Set([1,2]);
   if(rule.missing==='gap')signs.add(0);
   if(rule.conflict==='both')signs.add(3);
   let n;
   do{
     n=signs.size;
     for(const x of [...signs]){
       signs.add((x&1)*2+((x&2)>>1));
       for(const y of [...signs]){
         signs.add((x&y&1)|((x|y)&2));
         signs.add(((x|y)&1)|(x&y&2))
       }
     }
   }while(n!==signs.size);
   const branch=[...signs].sort().map(x=>states[x]);
   const split=rule.missing==='split'||rule.conflict==='split';
   if(split)do{n=signs.size;for(const x of [...signs])for(const y of [...signs])signs.add(x&y)}while(n!==signs.size);
   return {branch,combined:[...signs].sort().map(x=>states[x]),split,stop:rule.conflict==='stop'}
 }
 function project(s,r,k){return (k==='fact'||r.output==='decide')&&(s==='N'||s==='B')?'?':s}
 function pair(left,right,lens){
   const a=pick(left),b=pick(right);
   if(!a||!b||!['fact','record'].includes(lens))throw Error('Choose known standards and a task.');
   if(a.missing===b.missing&&a.conflict===b.conflict){
     const bounds=range(a);
     const checks=bounds.combined.map(s=>({support:s,left:project(s,a,lens),right:project(s,b,lens)}));
     if(checks.every(t=>t.left===t.right))return {left,right,lens,status:'equivalent',bounds,checks}
   }
   for(const formula of ['P','P|!P','P&Q']){
     for(const P of states)for(const Q of formula.includes('Q')?states:'N'){
       const input={P,Q,R:'N'};
       const u=Arena18.out(F.evaluate(a,formula,input).out,lens),v=Arena18.out(F.evaluate(b,formula,input).out,lens);
       if(u!==v)return {left,right,lens,status:'distinct',witness:{formula,...input,u,v}}
     }
   }
   return {left,right,lens,status:'unresolved'}
 }
 function scan(ids,lens){
   if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!pick(id))||!['fact','record'].includes(lens))throw Error('Provide distinct known profiles and a valid task.');
   const cases=[];
   for(const [i,a] of ids.entries())for(const b of ids.slice(i+1))cases.push(pair(a,b,lens));
   return {lens,ids:ids.slice(),distinct:cases.filter(z=>z.status==='distinct').length,equivalent:cases.filter(z=>z.status==='equivalent').length,unresolved:cases.filter(z=>z.status==='unresolved').length,cases}
 }
 function all(){return ['record','fact'].map(lens=>scan(profiles.map(t=>t.id),lens))}
 return Object.freeze({pair,scan,all})
})();

const Foundation18=(()=>{
 'use strict';
 const F=Logic18,G=Grounds18,B=Boundary18,C=Cases18,A=Arena18,S=Seal18;
 const need=(b,t)=>{if(!b)throw Error(t)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const format='Pari 0.18 foundations';
 const lines=s=>s.trim().split(/\r?\n/),late=l=>['check','repeat'].includes(l.split(',')[1]);
 function sample(k='archive',lens=C.task(k),g='routes',b='sealed',price=4){
   return {csv:C.csv(k),lens,price,grounds:G.example(g),boundary:B.example(b),questions:[]}
 }
 // All eight classical valuations before any claim about reliable reports.
 // In the second table trust the one-sided readings only. A missing value
 // or contradiction never silently restricts a physical world.
 function worlds(q,trust){
   const operators=['P','Q','R'],atoms=F.parse(q.formula).atoms;
   const formula=F.parse(q.formula).program.reduce((a,t)=>{
     if(t==='!')a.push('!'+a.pop());
     else if(t==='&'||t==='|'){const b=a.pop();a.push('('+a.pop()+t+b+')')}
     else a.push(t);
     return a
   },[])[0];
   const question=q.formula.length<=150?q.formula:formula.length<=150?formula:'postfix '+F.parse(q.formula).program.join('');
   const worlds=Array.from({length:8},(_,i)=>{
     const bits=i.toString(2).padStart(3,'0');
     return {id:'W'+bits,bits,target:+(F.physical(q.formula,bits)==='T')}
   }).filter(w=>!trust||operators.every((k,i)=>!atoms.includes(k)||q[k]==='B'||q[k]==='N'||(q[k]==='T')===(w.bits[i]==='1')));
   return B.run({question:'Is '+question+' true in a binary world?',worlds,operators,allowed:[],budget:3})
 }
 // The policy that connects a successful computation to a warrant is
 // explicit and removable. Circular endorsement is included as a control.
 function warrant(x,free,based){
   const fact=x.plan.lens==='fact',first=x.peers[0].answer;
   const issue=x.agree&&first!=='?'?first:'Pending';
   const observations=[],emp=['FaithfulFormula','ReferenceTrusted','TransferAccepted'],reason=['FaithfulFormula','Bivalence'];
   const inputs=F.parse(x.query.formula).atoms.map(k=>x.query[k]);
   if(fact){
     emp.push('Bivalence');
     if(inputs.some(s=>s==='T'||s==='F'))emp.push('QueryReportsTrusted');
     if(inputs.includes('N')&&x.assumptions.closed)emp.push('AbsenceMeansFalse')
   }
   if(x.aggregatePassed)observations.push('PanelCleared');
   if(x.assumptions.passed)observations.push('ChecksIntact');
   if(issue!=='Pending')observations.push('StableAnswer');
   const rules=[
     {id:'Commit',if:emp,then:'PolicyAccepted'},
     {id:'Audit',if:['PanelCleared','ChecksIntact','StableAnswer','PolicyAccepted'],then:'Warrant'},
     {id:'Echo',if:['SelfApproval'],then:'Warrant'},{id:'Seal',if:['Warrant'],then:'SelfApproval'}
   ];
   const forced=issued=>issued.answer===null?null:issued.answer?'T':'F';
   if(fact&&issue!=='Pending'&&forced(based)===issue){
     if(forced(free)!==issue)reason.push('QueryReportsTrusted');
     observations.push('AllWorldsAgree');rules.push({id:'Deduction',if:['AllWorldsAgree',...reason],then:'Warrant'})
   }
   const assumptions=[...new Set([...emp,...reason])];
   const report=G.run({goal:'Warrant',observations,assumptions,rules,chains:[],systems:[
     {name:'Empirical',accept:emp},{name:'Deductive',accept:reason},{name:'SelfOnly',accept:[]}]});
   return {issue,report}
 }
 function run(input){
   need(input&&Number.isInteger(input.price)&&['record','fact'].includes(input.lens)&&same(Object.keys(input).sort(),['boundary','csv','grounds','lens','price','questions']),'Supply the six fields of a foundations investigation.');
   need(Array.isArray(input.questions)&&input.questions.length<=8,'Up to eight new choice cases can be recorded.');
   const {csv,lens,price,grounds,boundary,questions}=JSON.parse(JSON.stringify(input));
   const checked={csv,lens,price,grounds,boundary,questions};
   const history=[];
   const xs=lines(csv),held=xs.filter(late),early=xs.filter(l=>!late(l));
   A.parse(csv);need(!(held.length&&questions.length&&held.some(l=>questions.some(q=>typeof q==='string'&&q.split(',')[0]===l.split(',')[0]))),'Repeated case in later evidence.');
   for(const line of questions){
     const earlier=A.run(early.join('\n'),lens,price),best=earlier.plan.probe.best;
     need(best&&typeof line==='string'&&line.length<=512&&!/[\r\n]/.test(line),'Supply one new choice case for the proposed experiment.');
     const z=line.split(',');
     need(z[1]==='choose'&&F.parse(z[3]).formula===best.formula&&['P','Q','R'].every((k,i)=>z[i+4]===best[k]),'The proposed test must use the specified formula and reports.');
     const rows=A.parse([...early,line].join('\n'));
     need(!early.some(l=>l.split(',')[2]===z[2]),'Each new challenge must have a fresh source.');
     early.push(line);
     const after=A.run(early.join('\n'),lens,price);
     history.push({probe:best,id:z[0],before:earlier.plan.best,after:after.plan.best,target:rows[rows.length-1][lens]})
   }
   const x=A.run([...early,...held].join('\n'),lens,price);
   const chosen=x.plan.candidates.find(t=>t.id===x.plan.selected);
   const forms=S.write(chosen.rule);
   for(const y of [S.readText(forms.text),S.readSVG(forms.svg),S.readGeometry(forms.svg)])need(same(S.write(y),forms),'Rule recovery failed.');
   const free=worlds(x.query,false),based=worlds(x.query,true);
   return {format,input:checked,x,history,identification:Distinguish18.scan(x.plan.best,lens),forms,free,based,warrant:warrant(x,free,based),grounds:G.run(grounds),boundary:B.run(boundary)}
 }
 function replay(raw){
   const x=typeof raw==='string'?JSON.parse(raw):raw;
   need(x&&x.format===format,'Open a Pari 0.18 foundations audit.');
   const d=run(x.input);need(same(x,d),'Audit mismatch. The supplied inputs do not reproduce the recorded investigation.');return d
 }
 function freeze(input){
   A.parse(input.csv);return run({...input,csv:lines(input.csv).filter(l=>!late(l)).join('\n')})
 }
 function later(csv){A.parse(csv);return lines(csv).filter(late).join('\n')}
 function append(record,tail){
   const d=replay(record);need(!d.x.complete,'Open a frozen plan before appending later panels.');
   const ls=lines(tail);if(ls[0]===C.header)ls.shift();
   need(ls.length&&ls.every(late),'Append only check and repeat cases.');
   const source=lines(d.input.csv),data=source.filter(l=>l.split(',')[1]!=='query'),q=source.find(l=>l.split(',')[1]==='query');
   const result=run({...d.input,csv:[...data,...ls,q].join('\n')});
   need(result.x.complete&&same(result.x.plan,d.x.plan),'The early proposal changed.');return result
 }
 function challenge(record,line){
   const d=replay(record);
   need(!d.x.complete,'Use a frozen inquiry before collecting a discriminating case.');
   return run({...d.input,questions:[...d.input.questions,line]})
 }
 function read(s){
   need(typeof s==='string'&&s.length<=50000,'Use a Pari declaration or an SVG under 50,000 characters.');
   return s.trim().startsWith('<')?S.readSVG(s):S.readText(s)
 }
 return Object.freeze({format,sample,run,replay,freeze,later,append,challenge,read})
})();

// In the base calculus a negative literal is a separate token. A rule
// licenses only forward inference. The model auditor interprets the two
// signs as complements and each rule as a classical material conditional.
const Proof19=(()=>{
 'use strict';
 const modes=Object.freeze({
   cases:'A proof by cases',independent:'Two opposing models',proved:'A direct proof',
   denied:'A proof of the opposite',conflict:'No compatible interpretation',
   invalid:'The supplied interpretation fails',deep:'Four branches',limited:'The missing contrapositive',
   cycle:'An unsupported cycle'
 });
 const limits=Object.freeze({atoms:8,facts:16,rules:32,premises:8});
 const need=(b,m)=>{if(!b)throw Error(m)};
 const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 const list=(v,n,f)=>Array.isArray(v)&&v.length<=n&&Array.from(v).every(f);
 const unique=v=>new Set(v).size===v.length,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const copy=x=>JSON.parse(JSON.stringify(x));
 const flip=x=>x[0]==='!'?x[1]:'!'+x;
 function validate(input){
   need(exact(input,['atoms','facts','rules','actual','query']),'Supply exactly atoms, facts, rules, actual and query.');
   const {atoms,facts,rules,actual,query}=input;
   need(list(atoms,8,a=>typeof a==='string'&&/^[A-H]$/.test(a))&&atoms.length&&unique(atoms),'Use one to eight distinct atom names A through H.');
   const valid=s=>typeof s==='string'&&/^!?[A-H]$/.test(s)&&atoms.includes(s.at(-1));
   need(typeof actual==='string'&&actual.length===atoms.length&&/^[01]+$/.test(actual),'Supply a bit string in the declared atom order.');
   need(valid(query),'Use one declared literal as the query, for example B or !B.');
   need(list(facts,16,valid)&&unique(facts),'Supply distinct signed literals as facts.');
   need(list(rules,32,(r,i)=>exact(r,['id','if','then'])&&r.id==='R'+(i+1)&&
     list(r.if,8,valid)&&r.if.length&&unique(r.if)&&valid(r.then)),
     'Use up to 32 rules with consecutive IDs R1, R2 and so on, one to eight distinct premises and a signed conclusion.');
   return copy(input)
 }
 function forward(input,assume=[]){
   const known=new Map();
   const put=(literal,by,from=[])=>known.set(literal,{literal,by,from:from.slice()});
   for(const f of input.facts)put(f,'fact');
   for(const f of assume)put(f,'case');
   let n;
   do{
     n=known.size;
     for(const r of input.rules)if(!known.has(r.then)&&r.if.every(t=>known.has(t)))put(r.then,r.id,r.if)
   }while(n!==known.size);
   return known
 }
 function extract(known,goal){
   const used=new Set(),proof=[];
   function trace(s){
     if(used.has(s))return;
     const step=known.get(s);
     for(const t of step.from)trace(t);
     used.add(s);proof.push(step)
   }
   if(known.has(goal))trace(goal);
   return proof
 }
 // An independent verifier searches from goals towards premises. A
 // shortest proof needs no repeated literal along a branch, since an
 // inner proof of a repeated literal can replace the outer occurrence.
 function backward(input,assume=[]){
   const cache=new Map();
   function prove(goal,d){
     if(input.facts.includes(goal)||assume.includes(goal))return true;
     if(!d)return false;
     const id=goal+'/'+d;
     if(!cache.has(id))cache.set(id,input.rules.some(t=>t.then===goal&&t.if.every(h=>prove(h,d-1))));
     return cache.get(id)
   }
   return goal=>prove(goal,2*input.atoms.length)
 }
 function checkSteps(input,steps,assume=[]){
   const seen=new Set();
   for(const {literal,by,from} of steps){
     need(!seen.has(literal)&&from.every(s=>seen.has(s)),'Unfounded proof step.');
     if(by==='fact'||by==='case')need(!from.length&&(by==='fact'?input.facts:assume).includes(literal),'Unknown proof leaf.');
     else need(input.rules.some(t=>t.id===by&&t.then===literal&&eq(t.if,from)),'Proof step does not match its rule.');
     seen.add(literal)
   }
 }
 function caseSearch(input,known,models,holds,goal){
   const blank={goal,status:!models.length?'conflict':!goal?'open':known.has(goal)?'base':'limited',depth:goal&&known.has(goal)?0:null,split:[],branches:[],tried:0};
   if(blank.status!=='limited')return blank;
   const keys=input.atoms.filter(a=>a!==goal.at(-1)&&!known.has(a)&&!known.has('!'+a));
   const subsets=keys.reduce((ss,k)=>ss.concat(ss.map(s=>s.concat(k))),[[]]).slice(1).sort((a,b)=>a.length-b.length);
   for(const split of subsets){
     blank.tried++;
     const branches=[];
     for(let m=0;m<(1<<split.length);m++){
       const assume=split.map((a,i)=>((m>>i)&1)?a:'!'+a);
       const table=forward(input,assume);
       const valid=table.has(goal);
       need(valid===backward(input,assume)(goal),'The two case validators disagree.');
       if(!valid)break;
       const proof=extract(table,goal);
       checkSteps(input,proof,assume);
       branches.push({assume,proof,models:models.filter(bits=>assume.every(x=>holds(x,bits))).length})
     }
     if(branches.length===(1<<split.length)){
       need(branches.reduce((n,b)=>n+b.models,0)===models.length,'Incomplete branch coverage.');
       return {...blank,status:'proved',depth:split.length,split,branches}
     }
   }
   return blank
 }
 function run(raw){
   const input=validate(raw),{atoms,facts,rules,actual,query}=input,opposite=flip(query);
   const literals=atoms.flatMap(a=>[a,'!'+a]),known=forward(input),closure=[...known.keys()],steps=[...known.values()];
   const blocked=rules.filter(t=>!t.if.every(s=>known.has(s))).map(t=>({id:t.id,then:t.then,missing:t.if.filter(s=>!known.has(s))}));
   const prove=backward(input);
   need(literals.every(s=>known.has(s)===prove(s)),'Forward and backward proof searches disagree.');
   checkSteps(input,steps);
   const derived=known.has(query),refuted=known.has(opposite);
   const proof=extract(known,query),counterproof=extract(known,opposite);
   checkSteps(input,proof);checkSteps(input,counterproof);
   // Quarantine the actual state until both proof search and model
   // enumeration are complete. It is never inserted as a fact.
   const holds=(s,bits)=>bits[atoms.indexOf(s.at(-1))]===(s[0]==='!'?'0':'1');
   const models=[],satisfies=(bits)=>facts.every(s=>holds(s,bits))&&rules.every(r=>holds(r.then,bits)||r.if.some(s=>!holds(s,bits)));
   for(let i=0;i<(1<<atoms.length);i++){
     const bits=i.toString(2).padStart(atoms.length,'0');
     if(satisfies(bits))models.push(bits)
   }
   const n=models.length,yes=models.filter(b=>holds(query,b)).length,no=n-yes;
   const witness={yes:models.find(b=>holds(query,b))??null,no:models.find(b=>!holds(query,b))??null};
   const forced=n?literals.filter(s=>models.every(bits=>holds(s,bits))):[];
   need(!n||closure.every(x=>forced.includes(x)),'An inferred literal has a countermodel.');
   const missed=forced.filter(t=>!known.has(t)),entailed=n?yes===n:null,independent=n?yes>0&&no>0:null;
   const goal=!n||independent?null:entailed?query:opposite;
   const meta=caseSearch(input,known,models,holds,goal);
   const actualValid=models.includes(actual),actualTruth=actualValid?holds(query,actual):null;
   const unprovableTruth=actualValid?actualTruth&&!derived:null;
   const status=!n?'conflict':!actualValid?'invalid':derived?'proved':refuted?'denied':independent?'independent':'gap';
   const summary={
     conflict:'No binary interpretation satisfies the theory. No semantic verdict is licensed. Syntactic derivations are shown for diagnosis.',
     invalid:'The supplied actual state violates the theory. The proof search and model comparisons remain visible, but the actual state cannot certify truth.',
     proved:'A forward proof establishes '+query+'. All compatible interpretations agree.',
     denied:'A forward proof establishes '+opposite+'. All compatible interpretations agree.',
     independent:'The theory admits opposite answers. The actual state makes '+query+' '+(actualTruth?'true':'false')+'. Neither answer has a forward proof.',
     gap:'Every compatible state satisfies '+goal+', yet the forward rules cannot derive it. '+(meta.status==='proved'?'Reasoning by cases supplies a proof.':'The available case splits also fail.')
   }[status];
   return copy({input,query,opposite,closure,steps,proof,counterproof,blocked,derived,refuted,models,n,yes,no,witness,actualValid,actualTruth,unprovableTruth,entailed,independent,forced,missed,meta,status,summary,checked:true})
 }
 function verify(d){try{return eq(run(d.input),d)}catch(e){return false}}
 function example(k='cases'){
   need(typeof k==='string'&&Object.hasOwn(modes,k),'Unknown proof experiment.');
   const input={atoms:['A','B'],actual:'11',facts:[],rules:[],query:'B'};
   const add=(from,to)=>input.rules.push({id:'R'+(input.rules.length+1),if:from,then:to});
   if(k==='deep'){
     input.atoms.push('C');input.actual='111';
     for(const a of ['A','!A'])for(const c of ['C','!C'])add([a,c],'B')
   }else if(k==='limited'){
     add(['A'],'B');input.facts=['!B'];input.actual='00';input.query='!A'
   }else if(k==='cycle'){
     add(['A'],'B');add(['B'],'A')
   }else{
     if(k==='denied'){input.facts=['A'];add(['A'],'!B');input.actual='10'}
     else {
       add(['A'],'B');
       if(k==='independent')input.actual='01';
       else if(k==='proved')input.facts=['A'];
       else {
         add(['!A'],'B');
         if(k==='conflict')input.facts=['!B'];
         if(k==='invalid')input.actual='10'
       }
     }
   }
   return input
 }
 const demo=k=>run(example(k));
 return Object.freeze({limits,modes,example,demo,run,verify})
})();

// Reversible finite calculus. Positions separate world, facts, conjunctive
// inputs, conclusion and query. The tick on the eight-position baseline names
// an atom. Shape supplies its sign. No result or audit is embedded here.
const Sign19=(()=>{
 'use strict';
 const alphabet='ABCDEFGH',need=(b,s)=>{if(!b)throw Error(s||'Malformed proof system.')};
 const valid=s=>{
   const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
   const list=(xs,n,f)=>Array.isArray(xs)&&xs.length<=n&&new Set(xs).size===xs.length&&Array.from(xs).every(f);
   need(exact(s,['atoms','actual','facts','rules','query']));
   need(list(s.atoms,8,t=>typeof t==='string'&&/^[A-H]$/.test(t))&&s.atoms.length);
   const literal=t=>typeof t==='string'&&/^!?[A-H]$/.test(t)&&s.atoms.includes(t.at(-1));
   need(typeof s.actual==='string'&&s.actual.length===s.atoms.length&&/^[01]+$/.test(s.actual));
   need(literal(s.query)&&list(s.facts,16,literal));
   need(list(s.rules,32,(r,i)=>exact(r,['id','if','then'])&&r.id==='R'+(i+1)&&list(r.if,8,literal)&&r.if.length&&literal(r.then)),
     'Use ordered rule IDs R1, R2 and so on, with one to eight distinct signed premises and one signed conclusion.')
 };
 const world=s=>s.atoms.map((a,i)=>(s.actual[i]==='0'?'!':'')+a);
 const words=s=>['atoms '+s.atoms.join(' '),'world '+world(s).join(' '),'facts '+(s.facts.join(' ')||'none'),
   ...s.rules.map(r=>r.id+' '+r.if.join(' & ')+' -> '+r.then),'ask '+s.query].join('\n');
 function readText(raw){
   need(typeof raw==='string'&&raw.length<4096,'Use a short canonical proof declaration.');
   const t=raw.trim().replace(/\r\n/g,'\n'),ls=t.split('\n');need(ls.length>=4&&ls.length<=36);
   const atoms=ls[0].slice(6).split(' '),actual=ls[1].slice(6).split(' ').map(u=>u.startsWith('!')?'0':'1').join('');
   const facts=ls[2]==='facts none'?[]:ls[2].slice(6).split(' '),query=ls.at(-1).slice(4);
   const rules=ls.slice(3,-1).map((l,i)=>{
     const [p,then]=l.split(' -> ');
     return {id:'R'+(i+1),if:p.slice(p.indexOf(' ')+1).split(' & '),then}
   });
   const s={atoms,actual,facts,rules,query};valid(s);
   need(words(s)===t,'Check the declared order, world, facts, arrows and query.');return s
 }
 const ink='#123f37',paper='#fbfaf5',line='#c9d9ce',green='#006751',mint='#c0efd6',grey='#46655f',rust='#a14220',warm='#ffd8bb';
 const label=(x,y,s,size=15,c=ink,w='normal',sp=0)=>'<text x="'+x+'" y="'+y+'" font-family="DejaVu Sans, sans-serif" font-size="'+size+'" font-weight="'+w+'" letter-spacing="'+sp+'" fill="'+c+'">'+s+'</text>';
 const cap=(x,y,s,c=green)=>label(x,y,s,13,c,'bold',1.05);
 const box=(x,y,w,h,c,r=0,b='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" stroke="'+b+'" fill="'+c+'"/>';
 const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
 const path=(d,c,w=2)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>';
 function glyph(x,y,neg,light=false){
   const c=light?ink:'#fff';
   return (neg?box(x-9,y-9,18,18,light?warm:rust,3):circle(x,y,9,light?mint:green))+
     path('M '+(x-4)+' '+y+' h 8'+(neg?'':' m -4 -4 v 8'),c,2.4)
 }
 function slot(x,y,s){
   const a=s.at(-1),neg=s.length===2;
   return box(x-26,y-21,52,42,'#fff',9,line)+glyph(x-11,y-5,neg)+label(x+4,y+1,a,17,ink,'bold')+
      path('M '+(x-18)+' '+(y+12)+' h 36','#b9cbc4',3)+
      path('M '+(x-17+5*alphabet.indexOf(a))+' '+(y+12)+' v -4',ink,4)
 }
 function draw(s){
   const plus=s.facts.length>8?50:0,top=255+plus,n=s.rules.length,h=top+55*Math.max(1,n)+57;
   let t='<svg xmlns="http://www.w3.org/2000/svg" width="860" height="'+h+'" viewBox="0 0 860 '+h+'" role="img" aria-label="Proof system">'+
    box(1,1,858,h-2,paper,14,line)+box(1,1,858,46,ink,14)+box(1,23,858,24,ink)+
    cap(22,30,'PROOF SYSTEM',mint)+glyph(253,25,false,true)+label(273,30,'Positive',15,paper)+
    glyph(392,25,true,true)+label(412,30,'Negative',15,paper)+label(556,30,'Tick below letter gives its A–H position',14,paper)+
    box(2,48,856,69,'#fff1e5')+cap(23,87,'WORLD',rust)+
    cap(23,160,'FACTS')+box(2,192+plus,856,34,'#e4eee7')+
    cap(23,214+plus,'RULE')+cap(167,214+plus,'IF   /   ALL REQUIRED')+cap(779,214+plus,'THEN');
   const row=(xs,y,and=false)=>xs.map((v,i)=>{
     const x=193+68*(i%8),cy=y+50*Math.floor(i/8);
     return (and&&i?path('M '+(x-37)+' '+cy+' h 6 m -3 -3 v 6',grey,1.8):'')+slot(x,cy,v)
   }).join('');
   t+=row(world(s),82)+row(s.facts,155);
   if(!s.facts.length)t+=path('M 179 155 h 28',grey,3)+label(224,160,'None',15,grey);
   if(!n)t+=label(23,260+plus,'None',15,grey)+path('M 179 '+top+' h 28',grey,3);
   for(const [i,r] of s.rules.entries()){
     const y=top+55*i;
     t+=label(23,y+6,r.id,17,ink,'bold')+row(r.if,y,true)+
       path('M '+(232+68*(r.if.length-1))+' '+y+' H 723',line,2)+
       path('M 723 '+y+' H 765 m -9 -8 l 9 8 -9 8',green,3)+slot(805,y,r.then);
     if(i<n-1)t+=box(22,y+27,815,1,line)
   }
   const q=h-31;
   return t+box(2,q-29,856,57,'#ddf0e5',10)+cap(23,q+5,'ASK')+
     path('M 134 '+(q-8)+' l 8 8 -8 8',green,3)+slot(193,q,s.query)+'</svg>'
 }
 function write(s){valid(s);return {text:words(s),svg:draw(s)}}
 const strip=s=>s.replace(/<text\b[^>]*>[^<]*<\/text>/g,'');
 function readGeometry(raw){
   need(typeof raw==='string'&&raw.length<350000,'Use the canonical proof sign.');
   const z=strip(raw.trim()),rows=new Map(),heads=new Map();
   // The tick's x coordinate measures its offset within a token. Its y
   // coordinate locates the row. The square or circle disambiguates polarity.
   const shapes=new Map();
   for(const m of z.matchAll(/<circle cx="(\d+)" cy="(\d+)" r="9" /g))shapes.set((+m[1]+11)+','+(+m[2]+5),'');
   for(const m of z.matchAll(/<rect x="(\d+)" y="(\d+)" width="18" height="18" rx="3" /g))shapes.set((+m[1]+20)+','+(+m[2]+14),'!');
   for(const m of z.matchAll(/<path d="M (\d+) (\d+) v -4" /g)){
     const tick=+m[1],y=+m[2]-12,head=tick>765,x=head?805:193+68*Math.round((tick-193)/68);
     const sign=shapes.get(x+','+y),letter=alphabet[(tick-x+17)/5];
     need(sign!==undefined&&letter,'Damaged marker in a proof row.');
     if(head)heads.set(y,sign+letter);
     else{
       if(!rows.has(y))rows.set(y,[]);
       rows.get(y).push({x,literal:sign+letter})
     }
   }
   const at=y=>(rows.get(y)||[]).sort((a,b)=>a.x-b.x).map(p=>p.literal);
   const initial=at(82),atoms=initial.map(u=>u.at(-1)),actual=initial.map(u=>u[0]==='!'?'0':'1').join('');
   const facts=at(155).concat(at(205)),top=255+(facts.length>8?50:0);
   const rules=Array.from(heads.keys()).sort((a,b)=>a-b).map((y,i)=>({id:'R'+(i+1),if:at(y),then:heads.get(y)}));
   const query=at(top+55*Math.max(1,rules.length)+26)[0];
   const s={atoms,actual,facts,rules,query};valid(s);
   need(strip(draw(s))===z,'Noncanonical geometry or damaged proof system.');return s
 }
 function readSVG(raw){
   const s=readGeometry(raw);need(draw(s)===raw.trim(),'Check that the labels match the geometry of the proof system.');return s
 }
 return Object.freeze({write,readGeometry,readText,readSVG})
})();

// An assurance is a conjunction of validators. Trust in a source excludes
// only explicitly labelled failures. The observed response table and the
// dependency graph supply different checks and must remain distinguishable.
const Audit19=(()=>{
 'use strict';
 const modes=Object.freeze({
   joint:'Complementary checks',shared:'A shared reference',trusted:'Assume the reference is sound',
   audited:'Audit the reference',cycle:'A circular audit',hidden:'An undeclared dependency',
   blind:'A blind spot with no waiver',strict:'A valid case rejected'
 });
 const limits=Object.freeze({validators:6,worlds:64,uses:4,sources:10});
 const need=(ok,msg)=>{if(!ok)throw Error(msg)};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const name=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(x);
 const list=(xs,n)=>Array.isArray(xs)&&xs.length<=n;
 const unique=xs=>Array.from(new Set(xs));
 const valid=(xs,n)=>list(xs,n)&&Array.from(xs).every(name)&&unique(xs).length===xs.length;
 const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
 const subset=(xs,ys)=>xs.every(k=>ys.includes(k));
 const overlap=(xs,ys)=>xs.some(k=>ys.includes(k));
 function parse(raw){
   need(shape(raw,['validators','worlds','selected','trust']),'Use validators, worlds, selected and trust.');
   const {validators,worlds,selected,trust}=raw;
   need(list(validators,limits.validators)&&validators.length,'Supply one to six validators.');
   for(const r of validators)need(shape(r,['id','uses'])&&name(r.id)&&valid(r.uses,limits.uses),'Name each validator and give up to four distinct dependencies.');
   const ids=validators.map(t=>t.id);
   need(valid(ids,6)&&valid(selected,6)&&selected.length&&subset(selected,ids),'Give validators unique names and select a nonempty subset.');
   need(list(worlds,limits.worlds)&&worlds.length,'Supply up to 64 worlds.');
   for(const w of worlds){
     need(shape(w,['id','valid','bits','faults'])&&name(w.id)&&(w.valid===0||w.valid===1)&&valid(w.faults,10),'Each world needs id, valid (0 or 1), bits and distinct fault labels.');
     need(typeof w.bits==='string'&&w.bits.length===ids.length&&/^[01]+$/.test(w.bits),'Use one pass bit per validator in declaration order.');
     need(!w.valid||!w.faults.length,'Valid control rows must stay visible. Use an empty faults list for them.')
   }
   need(valid(worlds.map(w=>w.id),64)&&worlds.some(w=>w.valid)&&worlds.some(w=>!w.valid),'Use distinct world IDs and include both valid and invalid controls.');
   const uses=unique(validators.flatMap(t=>t.uses)),faults=unique(worlds.flatMap(t=>t.faults)),sources=unique(uses.concat(faults));
   need(valid(sources,limits.sources)&&valid(trust,10)&&subset(trust,sources),'Use at most ten distinct dependency and fault names. Trust may name only these sources.');
   return {input:clone(raw),ids,sources,hidden:faults.filter(x=>!uses.includes(x))}
 }
 // A path includes the validator itself. Thus a validator that uses the
 // output of a second one cannot be counted as independent of that second.
 function provenance(validators){
   const graph=new Map(validators.map(v=>[v.id,v.uses]));
   const traces=new Map();
   for(const k of graph.keys()){
     const reached=new Map([[k,[k]]]);
     for(const [from,path] of reached)for(const y of graph.get(from)||[]){
       if(!reached.has(y))reached.set(y,path.concat(y))
     }
     traces.set(k,reached)
   }
   // Keep a shortest trace to each terminal and one cycle witness per
   // reachable strongly connected component, rather than every walk.
   const loops=[],known=new Set();
   for(const k of graph.keys()){
     if(known.has(k))continue;
     const region=Array.from(graph.keys()).filter(x=>traces.get(x).has(k)&&traces.get(k).has(x));
     for(const x of region)known.add(x);
     if(region.length===1&&!graph.get(k).includes(k))continue;
     const next=graph.get(k).find(n=>region.includes(n)&&(region.length===1||n!==k));
     loops.push([k,...traces.get(next).get(k)])
   }
   return selected=>{
     const seen=new Set(),shared=new Set(),roots=new Set(),paths=[];
     for(const k of selected){
       const map=traces.get(k);
       for(const [u,path] of map){
         if(seen.has(u))shared.add(u);
         seen.add(u);
         if(!graph.get(u)?.length){roots.add(u);paths.push(path)}
       }
       for(const loop of loops)if(map.has(loop[0]))paths.push(map.get(loop[0]).concat(loop.slice(1)))
     }
     const cycles=loops.filter(p=>seen.has(p[0]));
     return {paths,roots:[...roots],shared:[...shared],cycles,independent:selected.length>1&&!shared.size&&!cycles.length}
   }
 }
 function subsets(xs){
   const sets=[[]];
   for(const k of xs)sets.push(...sets.map(t=>t.concat(k)));
   return sets.sort((a,b)=>a.length-b.length)
 }
 function run(raw){
   const {input,ids,sources,hidden}=parse(raw);
   const {validators,worlds,selected,trust}=input;
   const good=worlds.filter(w=>w.valid),bad=worlds.filter(w=>!w.valid);
   const active=bad.filter(w=>!overlap(w.faults,trust)),excluded=bad.filter(w=>overlap(w.faults,trust)).map(t=>t.id);
   const blind=bad.filter(w=>!w.bits.includes('0')).map(w=>w.id);
   const origin=provenance(validators);
   const all=subsets(ids).slice(1);
   const panels=all.map(group=>{
     const indexes=group.map(v=>ids.indexOf(v));
     const pass=w=>indexes.every(i=>w.bits[i]==='1');
     const missed=bad.filter(pass).map(w=>w.id),rejected=good.filter(w=>!pass(w)).map(w=>w.id);
     const open=active.filter(pass),remaining=open.map(w=>w.id);
     const {roots,shared,cycles,independent}=origin(group);
     const adequate=!!active.length&&!remaining.length&&!rejected.length;
     // Every repair must hit every residual counterexample, preserve all
     // valid controls and leave at least one invalid control to detect.
     const repairs=[];
     if(!rejected.length&&open.length<active.length&&!open.some(w=>!w.faults.length)){
       const pool=unique(open.flatMap(w=>w.faults));
       for(const add of subsets(pool)){
         if(repairs.some(prev=>subset(prev,add)))continue;
         if(open.every(w=>overlap(w.faults,add))&&active.some(w=>!overlap(w.faults,add)))repairs.push(add)
       }
     }
     return {ids:group,roots,shared,cycles,independent,missed,rejected,remaining,excluded,tested:active.length,repairs,adequate}
   });
   const chosen=panels.find(p=>p.ids.length===selected.length&&subset(selected,p.ids));
   const paths=origin(chosen.ids).paths,cycles=chosen.cycles;
   const shortest=xs=>xs.filter(p=>p.ids.length===xs[0].ids.length).map(p=>p.ids);
   const accepted=panels.filter(p=>p.adequate);
   const minimum=shortest(accepted),independent=shortest(accepted.filter(p=>p.independent));
   const necessary=chosen.repairs.length?chosen.repairs[0].filter(n=>chosen.repairs.every(set=>set.includes(n))):[];
   const status=!active.length?'vacuous':chosen.rejected.length?'rejects':chosen.remaining.length?'unsafe':
     cycles.length?'circular':chosen.missed.length?'conditional':'adequate';
   const summary={
     vacuous:'Every faulty control was excluded. The panel cannot demonstrate detection.',
     rejects:'At least one valid control fails. Assuming a source healthy cannot recover that control.',
     unsafe:'An invalid case passes every selected check under the current assumptions.',
     circular:'The table is classified correctly, but the declared checks ultimately rely on their own approval.',
     conditional:'All retained cases are classified correctly. Removing the trusted exclusions reveals an accepted fault.',
     adequate:'The selected checks distinguish all valid from invalid cases in the supplied table.'
   }[status];
   return clone({input,status,summary,chosen,panels,minimum,independent,paths,cycles,blind,sources,hidden,necessary})
 }
 function example(key='joint'){
   need(typeof key==='string'&&Object.hasOwn(modes,key),'Unknown validator experiment.');
   const common=['shared','trusted','audited','cycle'].includes(key),extra=['audited','cycle'].includes(key);
   const validators=[{id:'Shape',uses:common?['Draft','Key']:['Draft']},{id:'Meaning',uses:common?['Lexicon','Key']:['Lexicon']}];
   if(extra)validators.push({id:'Key',uses:[key==='cycle'?'Shape':'Witness']});
   const worlds=[];
   const add=(id,bits,valid=0,faults=[])=>worlds.push({id,valid,bits,faults});
   add('Good',extra?'111':'11',1);
   add('BadShape',extra?'011':'01');add('BadMeaning',extra?'101':'10');
   if(common)add('KeyFault',extra?'110':'11',0,['Key']);
   if(key==='audited')add('WitnessFault','111',0,['Witness']);
   if(key==='hidden')add('RelayFault','11',0,['Relay']);
   if(key==='blind')add('Untested','11');
   if(key==='strict')add('GoodVariant','01',1);
   return {validators,worlds,selected:validators.map(t=>t.id),trust:key==='trusted'?['Key']:[]}
 }
 const demo=k=>run(example(k));
 function verify(d){try{return JSON.stringify(run(d.input))===JSON.stringify(d)}catch(err){return false}}
 return Object.freeze({modes,limits,example,run,demo,verify})
})();

// Boolean definability on a finite interpretation. A target belongs to the
// language exactly when it is constant on every class of equal observations.
const Scope19=(()=>{
 'use strict';
 const need=(v,s)=>{if(!v)throw Error(s)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const keys=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&same(Object.keys(o).sort(),k.split(' ').sort());
 const name=k=>typeof k==='string'&&/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/.test(k);
 const modes=Object.freeze({split:'Hidden distinction',weighted:'Known weights',formula:'Expressible formula',sealed:'No separating predicate',settled:'Constant verdict'});
 function example(k='split'){
   need(typeof k==='string'&&Object.hasOwn(modes,k),'Unknown language.');
   const operators=k==='sealed'?['Light']:['Light','Key','Signal'];
   const worlds=['00','01','10','11'].map((bits,i)=>({id:'W'+bits,bits:(bits+String(+bits[0]^+bits[1])).slice(0,operators.length),target:k==='settled'?1:+bits[1]}));
   return {question:'Was the key turned?',operators,worlds,allowed:k==='formula'?['Light','Signal']:['Light'],weights:k==='weighted'?[3,1,3,1]:null}
 }
 function run(raw){
   need(keys(raw,'question operators worlds allowed weights'),'Supply question, operators, worlds, allowed and weights.');
   need(raw.weights===null||Array.isArray(raw.weights),'Use null or a list of weights.');
   const input=JSON.parse(JSON.stringify(raw)),{question,operators,worlds,allowed,weights}=input;
   need(typeof question==='string'&&question.trim()&&question.length<=300,'Supply a question of up to 300 characters.');
   need(Array.isArray(operators)&&operators.length<=8&&operators.every(name)&&new Set(operators).size===operators.length,'Use up to eight distinct predicate names starting with a letter and containing letters, digits or underscores.');
   need(Array.isArray(allowed)&&new Set(allowed).size===allowed.length&&allowed.every(k=>operators.includes(k)),'Use a subset of the declared predicates.');
   need(Array.isArray(worlds)&&worlds.length<=256&&new Set(worlds.map(w=>w?.id)).size===worlds.length&&worlds.every(w=>keys(w,'id target bits')&&typeof w.id==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(w.id)&&[0,1].includes(w.target)&&typeof w.bits==='string'&&/^[01]*$/.test(w.bits)&&w.bits.length===operators.length),'Up to 256 uniquely named worlds. Supply id, binary target and one digit per predicate in bits.');
   need(weights===null||(Array.isArray(weights)&&weights.length===worlds.length&&weights.every(w=>Number.isInteger(w)&&w>=1&&w<=1000000)),'Use null, or one positive whole weight up to one million per world.');
   const visible=operators.filter(t=>allowed.includes(t)),hidden=operators.filter(t=>!allowed.includes(t));
   const sig=(w,ops)=>ops.map(k=>w.bits[operators.indexOf(k)]).join('');
   function group(ops){
     const bins=new Map();
     for(const w of worlds){
       const signature=sig(w,ops);
       if(!bins.has(signature))bins.set(signature,{signature,yes:[],no:[]});
       bins.get(signature)[w.target?'yes':'no'].push(w.id)
     }
     const groups=Array.from(bins.values()),bad=groups.find(g=>g.yes.length&&g.no.length);
     const witness=bad?{yes:bad.yes[0],no:bad.no[0],signature:bad.signature}:null;
     return {groups,witness}
   }
   const {groups,witness}=group(visible),locked=group(operators).witness;
   const yes=worlds.filter(w=>w.target).length,n=worlds.length;
   const state=!n?'conflict':!yes||yes===n?'settled':weights?'uncertainty':'ignorance';
   let probability=null;
   if(weights&&n){
     const b=weights.reduce((s,v)=>s+v,0),a=weights.reduce((s,v,i)=>s+v*worlds[i].target,0);
     const gcd=(x,y)=>y?gcd(y,x%y):x,g=gcd(a,b);
     probability={positive:a,total:b,fraction:(a/g)+'/'+(b/g)}
   }
   // Enumerating feature subsets establishes minimality by inclusion.
   const sets=(pool,base)=>{
     const out=[];
     for(let m=0;m<2**pool.length;m++){
       const t=pool.filter((_,j)=>m&(1<<j));
       if(!out.some(q=>q.every(k=>t.includes(k)))&&!group([...base,...t]).witness)out.push(t)
     }
     return out.sort((a,b)=>a.length-b.length)
   };
   // Extensions must be tested in the presence of the original vocabulary.
   const extensions=n&&witness&&!locked?sets(hidden,visible):[];
   const definitions=n&&!witness?sets(visible,[]).map(ops=>{
     const terms=group(ops).groups.filter(g=>g.yes.length).map(g=>g.signature);
     const text=!terms.length?'0':!ops.length?'1':terms.map(t=>'('+ops.map((k,i)=>(t[i]==='0'?'!':'')+k).join(' & ')+')').join(' | ');
     const results=worlds.map(w=>+terms.includes(sig(w,ops)));
     need(worlds.every((w,i)=>w.target===results[i]),'Definition failed to reproduce its target.');
     return {ops,terms,text}
   }):[];
   const expressible=n?!witness:null;
   return {input,n,yes,no:n-yes,state,probability,visible,hidden,groups,expressible,witness,locked,extensions,definitions}
 }
 function from18(d){
   need(Boundary18.verify(d),'Replay a 0.18 boundary first.');
   // Canonical predicate names avoid treating a hyphen as an operator.
   const names=d.operators.map((k,i)=>d.operators.every(name)?k:'Test'+(i+1));
   return run({question:d.question,worlds:d.worlds,operators:names,allowed:d.allowed.map(k=>names[d.operators.indexOf(k)]),weights:null})
 }
 function fromProof(d){
   need(Proof19.verify(d),'Replay the proof before projecting it.');
   const {atoms,query}=d.input,k=query.slice(-1),j=atoms.indexOf(k);
   return run({question:'Is '+query+' true?',operators:atoms,allowed:atoms.filter(t=>t!==k),weights:null,
     worlds:d.models.map(bits=>({id:'W'+bits,bits,target:+(bits[j]===(query.length===1?'1':'0'))}))})
 }
 function extend(d,ops){
   need(verify(d)&&d.extensions.some(e=>same(e,ops)),'Choose one proposed vocabulary extension.');
   return run({...d.input,allowed:[...d.visible,...ops]})
 }
 const demo=k=>run(example(k));
 function verify(x){try{return same(run(x.input),x)}catch{return false}}
 return Object.freeze({modes,example,demo,run,extend,verify,fromProof,from18})
})();

// Truth equations about other verdicts. Information only flows from
// declared values. A separate observer checks every binary fixed point.
const Reflect19=(()=>{
 'use strict';
 const need=(v,t)=>{if(!v)throw Error(t)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const exact=(o,s)=>o&&typeof o==='object'&&!Array.isArray(o)&&same(Object.keys(o).sort(),s.split(' ').sort());
 const name=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(s);
 const modes=Object.freeze({echo:'A verdict endorses itself',opposed:'A verdict denies itself',excluded:'Truth beyond the local reading',tower:'Three levels of review',external:'An external verdict',mutual:'Mutual endorsement',override:'A loop with external support',mixed:'A remote contradiction'});
 const source=(id,value)=>({id,op:'source',value}),rule=(id,op,...args)=>({id,op,args});
 function example(k='echo'){
   const z={
     echo:[rule('Verdict','is','Verdict')],
     opposed:[rule('Verdict','not','Verdict')],
     excluded:[rule('Verdict','is','Verdict'),rule('Denial','not','Verdict'),rule('Either','or','Verdict','Denial')],
     tower:[source('Original',1),source('Reader',1),rule('First','and','Original','Reader'),source('Peer',1),rule('Second','and','First','Peer'),source('Reviewer',null),rule('Third','and','Second','Reviewer')],
     external:[source('Observation',1),rule('Verdict','is','Observation')],
     mutual:[rule('Text','is','Sign'),rule('Sign','is','Text')],
     override:[source('Check',1),rule('Verdict','or','Check','Verdict')],
     mixed:[rule('Loop','not','Loop'),source('Observation',1),rule('Verdict','is','Observation')]
   };
   need(typeof k==='string'&&Object.hasOwn(z,k),'Unknown reflection.');
   return {nodes:z[k],goal:z[k].at(-1).id}
 }
 function run(raw){
   need(exact(raw,'goal nodes')&&Array.isArray(raw.nodes)&&raw.nodes.length>=1&&raw.nodes.length<=12,'Give a goal and one to twelve named equations.');
   const {nodes,goal}=raw,ids=Array.from(nodes).map(t=>t?.id),j=ids.indexOf(goal);
   need(ids.every(name)&&new Set(ids).size===ids.length&&j>=0,'Give each equation a distinct name and specify a known goal.');
   const at=s=>ids.indexOf(s);
   for(const t of nodes)need(t.op==='source'?exact(t,'id op value')&&[0,1,null].includes(t.value):
     exact(t,'id op args')&&['is','not','or','and'].includes(t.op)&&Array.isArray(t.args)&&t.args.length===(['is','not'].includes(t.op)?1:2)&&Array.from(t.args).every(k=>at(k)>=0),'Specify a source value of 0, 1 or null. IS and NOT require one argument. AND and OR require two.');
   const input=JSON.parse(JSON.stringify(raw));
   const f=(t,a)=>{
     if(t.op==='source')return t.value;
     const [x,y]=t.args.map(k=>a[at(k)]);
     if(t.op==='is')return x;
     if(t.op==='not')return x===null?null:1-x;
     const hit=t.op==='or'?1:0;
     return x===hit||y===hit?hit:(x===null||y===null?null:1-hit)
   };
   const values=ids.map(()=>null),steps=[];
   for(let round=0;;round++){
     const next=nodes.map(t=>f(t,values)),add=ids.filter((s,i)=>next[i]!==values[i]);
     if(!add.length)break;
     for(const k of add){const i=at(k);need(values[i]===null,'Nonmonotone update.');values[i]=next[i];steps.push({round,id:k,value:next[i]})}
   }
   const relevant=[],cycles=[],stack=[];
   function reach(k){
     const i=stack.indexOf(k);
     if(i>=0){cycles.push(stack.slice(i).concat(k));return}
     if(relevant.includes(k))return;
     relevant.push(k);stack.push(k);
     for(const u of nodes[at(k)].args||[])reach(u);
     stack.pop()
   }
   reach(goal);
   const sources=nodes.filter(t=>t.op==='source'&&relevant.includes(t.id)).map(t=>t.id);
   const depths=new Map(),depth=k=>{
     if(!depths.has(k))depths.set(k,1+Math.max(-1,...(nodes[at(k)].args||[]).map(depth)));
     return depths.get(k)
   };
   const level=cycles.length?null:depth(goal);
   const models=[],failed=[],tryouts=[];
   for(let m=0;m<2**ids.length;m++){
     const bits=m.toString(2).padStart(ids.length,'0'),v=Array.from(bits,Number);
     let mask=0;
     for(let i=0;i<nodes.length;i++){
       const b=f(nodes[i],v);
       if(b!==null&&b!==v[i])mask|=1<<i
     }
     failed.push(mask);
     if(!mask)models.push(bits);
     if(m<8)tryouts.push({bits,failed:ids.filter((_,i)=>mask&(1<<i))})
   }
   const n=models.length,yes=models.filter(b=>b[j]==='1').length,forced=!n||yes&&yes<n?null:+!!yes;
   need(models.every(b=>values.every((x,i)=>x===null||+b[i]===x)),'A grounded reading has a countermodel.');
   // Delete premises while preserving the same entailment (or conflict).
   // Each surviving constraint is essential to this particular certificate.
   const core=[];
   if(!n||forced!==null){
     const rivals=failed.filter((_,m)=>!n||((m>>(ids.length-1-j))&1)!==forced);
     let mask=(1<<ids.length)-1;
     for(let i=0;i<ids.length;i++){
       const next=mask&~(1<<i);
       if(rivals.every(bits=>bits&next))mask=next
     }
     for(let i=0;i<ids.length;i++)if(mask&(1<<i)){
       const counter=rivals.findIndex(bits=>(bits&mask)===(1<<i));
       need(counter>=0,'Redundant certificate equation.');
       const index=failed.findIndex((bits,m)=>(!n||((m>>(ids.length-1-j))&1)!==forced)&&(mask&bits)===(1<<i));
       core.push({id:ids[i],without:index.toString(2).padStart(ids.length,'0')})
     }
   }
   const local=values[j],witness={yes:models.find(b=>b[j]==='1')??null,no:models.find(b=>b[j]==='0')??null};
   let ambiguity=null;
   if(n&&forced===null){
     const seen=new Map();ambiguity={kind:'source',...witness};
     for(const bits of models){
       const key=sources.map(k=>bits[at(k)]).join('');
       if(seen.has(key)&&seen.get(key)[j]!==bits[j]){
         const a=seen.get(key);ambiguity={kind:'internal',yes:a[j]==='1'?a:bits,no:a[j]==='0'?a:bits};break
       }
       seen.set(key,bits)
     }
   }
   const status=!n?'inconsistent':local!==null?'grounded':forced!==null?'global':ambiguity.kind==='internal'?'circular':'open';
   const summary={
     inconsistent:'No complete binary assignment respects every equation. Inspect the conflicting subset before drawing a conclusion.',
     grounded:'An explicit source or a decisive input settles the goal in the partial evaluation.',
     global:'Every binary solution agrees. Local propagation alone cannot establish the result.',
     circular:'Even identical source values admit two opposing verdicts. Agreement with oneself supplies no deciding observation.',
     open:'The answer depends on an unresolved external input. The compatible solutions give opposite answers.'
   }[status];
   return {input,ids,values,steps,local,n,yes,no:n-yes,forced,level,relevant,cycles,sources,models,core,tryouts,witness,ambiguity,status,summary}
 }
 function verify(d){try{return same(run(d.input),d)}catch{return false}}
 function lift(d){
   need(verify(d)&&d.ids.length<=10,'A review requires two free slots in a valid system.');
   let i=1;while(d.ids.includes('Peer'+i)||d.ids.includes('Review'+i))i++;
   const id='Peer'+i,goal='Review'+i;
   return run({nodes:[...d.input.nodes,source(id,null),rule(goal,'and',d.input.goal,id)],goal})
 }
 function resolve(d,id,value){
   need(verify(d)&&[0,1].includes(value)&&d.input.nodes.some(t=>t.id===id&&t.op==='source'&&t.value===null),'Choose an open source and a binary value.');
   return run({...d.input,nodes:d.input.nodes.map(t=>t.id===id?source(t.id,value):t)})
 }
 return Object.freeze({modes,example,demo:k=>run(example(k)),run,verify,lift,resolve})
})();

// Challenge the actual closure checker. Re-evaluate support by a separate
// backward derivation table. Completeness is a local test of closure.
// A substituted question leaves both of those tests unchanged.
const Challenge19=(()=>{
 'use strict';
 const need=(v,t)=>{if(!v)throw Error(t)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function run(proof){
   need(Proof19.verify(proof),'Use a replayable proof report.');
   const {input,closure}=proof,{atoms,facts,rules,query}=input;
   const literals=atoms.flatMap(a=>[a,'!'+a]),bit=s=>1<<literals.indexOf(s),mask=ss=>ss.reduce((m,x)=>m|bit(x),0);
   const fact=mask(facts),original=mask(closure),rs=rules.map(r=>[mask(r.if),bit(r.then)]);
   const mem=new Map();
   function can(s,k){
     if(facts.includes(s))return true;
     if(!k)return false;
     const key=s+':'+k;
     if(!mem.has(key))mem.set(key,rules.filter(r=>r.then===s).some(r=>r.if.every(t=>can(t,k-1))));
     return mem.get(key)
   }
   const founded=mask(literals.filter(k=>can(k,literals.length)));
   const groups=new Map(),count=2**literals.length;
   for(let m=0;m<count;m++){
     const sound=!(m&~founded),closed=(m&fact)===fact&&rs.every(([body,head])=>(body&m)!==body||!!(head&m));
     need((sound&&closed)===(m===original),'The support and closure checks failed to isolate the reported set.');
     const key=Number(sound)+''+Number(closed);
     if(!groups.has(key))groups.set(key,{n:0,example:literals.filter(t=>m&bit(t))});
     groups.get(key).n++
   }
   const validators=[{id:'Support',uses:['Reader','Backward']},{id:'Coverage',uses:['Reader','Rules']},{id:'Source',uses:['Master']}];
   const worlds=[],details=[];
   for(const [key,{n,example}] of groups){
     const id=({11:'Original','01':'Extra','10':'Omission','00':'Mixed'})[key];
     worlds.push({id,valid:+(key==='11'),bits:key+'1',faults:[]});
     details.push({id,n,example,query,reference:query})
   }
   const changed=proof.opposite;
   const saved=Sign19.write(input),alternate=Sign19.write({...input,query:changed});
   const read=Sign19.readGeometry(alternate.svg);
   need(same(Sign19.write(read),alternate)&&same(Proof19.run(read).closure,closure),'Question replacement failed.');
   for(const both of [false,true]){
     const id=both?'BothCopies':'NewQuestion',reference=both?alternate:saved;
     worlds.push({id,valid:0,bits:'11'+Number(same(alternate,reference)),faults:both?['Master']:[]});
     details.push({id,n:1,example:closure,query:changed,reference:both?changed:query})
   }
   const subject={validators,selected:validators.map(t=>t.id),trust:[],worlds};
   const open=Audit19.run(subject),conditional=Audit19.run({...subject,trust:['Master']});
   need(!open.chosen.adequate&&conditional.chosen.adequate&&open.blind.includes('BothCopies'),'The reference control did not separate the checks.');
   return {count,groups:groups.size,details,open,conditional}
 }
 return Object.freeze({run})
})();

// Finite certificate for a conditional impossibility argument. No program
// is executed here. A row specifies a program D(x) which consults H(x,x)
// and then follows its chosen instruction. Analyse the input x = D.
const Diagonal19=(()=>{
 'use strict';
 const modes=Object.freeze({total:'Total checker inside the language',partial:'A checker may refuse',typed:'A checker only sees a lower level',finite:'Only terminating branches'});
 function example(k='total'){
   if(typeof k!=='string'||!Object.hasOwn(modes,k))throw Error('Unknown decision contract.');
   return {self:k!=='typed',total:k!=='partial',loop:k!=='finite'}
 }
 function run(input){
   const names=['self','total','loop'];
   if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==3||names.some(k=>!Object.hasOwn(input,k)||typeof input[k]!=='boolean'))throw Error('Supply the three Boolean commitments self, total and loop.');
   function trial(c){
     const choices=c.loop?['halt','loop']:['halt'];
     const decisions=c.total?['halt','loop']:['halt','loop','?'];
     const policies=[];
     for(const onHalt of choices)for(const onLoop of choices){
       const tests=decisions.map(answer=>{
         const result=answer==='halt'?onHalt:answer==='loop'?onLoop:'halt';
         return {answer,result,compatible:answer==='?'||answer===result}
       });
       policies.push({onHalt,onLoop,tests,refuted:c.self&&!tests.some(t=>t.compatible)})
     }
     return policies
   }
   const policies=trial(input),counter=policies.find(t=>t.refuted)||null,withdraw=[];
   if(counter)for(const k of names)if(!trial({...input,[k]:false}).some(t=>t.refuted))withdraw.push(k);
   return {input:{...input},policies,counter,withdraw,status:counter?'impossible':'unresolved'}
 }
 return Object.freeze({modes,example,run,demo:k=>run(example(k))})
})();

const Limit19=(()=>{
 'use strict';
 const P=Proof19,A=Audit19,R=Reflect19,S=Scope19,G=Sign19;
 const format='Pari 0.19 limits';
 const need=(v,s)=>{if(!v)throw Error(s)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const shape=(v,s)=>v&&typeof v==='object'&&!Array.isArray(v)&&same(Object.keys(v).sort(),s.split(' ').sort());
 function sample(p='cases',a='joint',r='echo',s='split',k='total'){
   return {proof:P.example(p),contract:Diagonal19.example(k),audit:A.example(a),reflection:R.example(r),language:{kind:'table',value:S.example(s)},steps:[]}
 }
 function read(t){
   need(typeof t==='string'&&t.length<=350000,'Open a Pari sign or declaration under 350,000 characters.');
   return t.trim().startsWith('<')?G.readSVG(t):G.readText(t)
 }
 function start(src,proof,c){
   if(shape(src,'kind value')&&src.kind==='table')return S.run(src.value);
   if(shape(src,'kind value')&&src.kind==='earlier')return S.from18(Boundary18.run(src.value));
   if(shape(src,'kind')&&src.kind==='proof')return S.fromProof(proof);
   if(shape(src,'kind')&&src.kind==='checks'){
     const a=c.open.input;
     return S.run({question:'Is this the correct closure for the original question?',operators:['Support','Coverage','Source','OriginalQuery'],allowed:['Support','Coverage','Source'],weights:null,
       worlds:a.worlds.map(w=>({id:w.id,bits:w.bits+Number(!['NewQuestion','BothCopies'].includes(w.id)),target:w.valid}))})
   }
   throw Error('Use table, earlier, checks or proof as the language source.')
 }
 function run(raw){
   need(shape(raw,'contract proof audit reflection language steps')&&Array.isArray(raw.steps)&&raw.steps.length<=24,'Use the six investigation fields with at most 24 recorded steps.');
   const diagonal=Diagonal19.run(raw.contract);
   const proof=P.run(raw.proof),forms=G.write(proof.input),challenge=Challenge19.run(proof);
   for(const t of [G.readText(forms.text),G.readSVG(forms.svg),G.readGeometry(forms.svg)])need(same(G.write(t),forms),'The forms diverge.');
   let audit=A.run(raw.audit),reflection=R.run(raw.reflection),language=start(raw.language,proof,challenge);
   const record=()=>({auditors:audit.status,reflection:reflection.status,level:reflection.level,language:language.expressible,vocabulary:language.visible});
   const history=[];
   for(const t of raw.steps){
     const before=record();
     if(shape(t,'op value')&&t.op==='extend')language=S.extend(language,t.value);
     else if(shape(t,'op')&&t.op==='lift')reflection=R.lift(reflection);
     else if(shape(t,'op id value')&&t.op==='resolve')reflection=R.resolve(reflection,t.id,t.value);
     else if(shape(t,'op value')&&t.op==='select')audit=A.run({...audit.input,selected:t.value});
     else if(shape(t,'op value')&&t.op==='trust')audit=A.run({...audit.input,trust:t.value});
     else if(shape(t,'op')&&t.op==='challenge')audit=challenge.open;
     else throw Error('Supply a valid audit, review or language step.');
     history.push({step:t,before,after:record()})
   }
   const input=JSON.parse(JSON.stringify(raw));
   return JSON.parse(JSON.stringify({format,input,diagonal,proof,forms,challenge,audit,reflection,language,history}))
 }
 function replay(t){
   const d=typeof t==='string'?JSON.parse(t):t;
   need(d&&d.format===format,'Open a 0.19 limits audit.');
   const v=run(d.input);need(same(v,d),'Audit mismatch. Stored evidence does not reproduce these results.');return v
 }
 function advance(d,t){
   const {input}=replay(d);
   return run({...input,steps:[...input.steps,t]})
 }
 // Editing a base theory starts a separate inquiry and keeps the other
 // two editors at their current snapshots. No previous verdict transfers.
 function revise(d,delta){
   const v=replay(d);
   need(delta&&Object.keys(delta).length===1&&['contract','proof','reflection','audit','language'].includes(Object.keys(delta)[0]),'Edit just one starting point.');
   return run({proof:v.proof.input,contract:v.diagonal.input,audit:v.audit.input,reflection:v.reflection.input,language:{kind:'table',value:v.language.input},steps:[],...delta})
 }
 function from18(d,t){return revise(d,{language:{kind:'earlier',value:Foundation18.replay(t).boundary.input}})}
 return Object.freeze({format,sample,read,run,replay,revise,advance,from18})
})();

// A causal circuit. The three grids carry the whole Boolean mechanism.
// The four words identifying the roles are a separate vocabulary key.
const Sign20=(()=>{
 'use strict';
 const need=(v,m)=>{if(!v)throw Error(m||'Malformed circuit.')};
 const key=names=>need(Array.isArray(names)&&names.length===4&&new Set(names).size===4&&Array.from(names).every(k=>typeof k==='string'&&/^[A-Za-z]{1,12}$/.test(k)),
   'Use four distinct role names of one to twelve letters.');
 function check(model){
   need(model&&typeof model==='object'&&!Array.isArray(model)&&Object.keys(model).length===3&&['names','mid','out'].every(k=>Object.hasOwn(model,k)));
   key(model.names);
   need(typeof model.mid==='string'&&/^[01]{4}$/.test(model.mid)&&typeof model.out==='string'&&/^[01]{8}$/.test(model.out),
     'Give four bits for M and eight bits for Y.')
 }
 const roles='ABMY';
 const line='A B   M   Y if M=0   Y if M=1';
 function words({names,mid,out}){
   const rows=Array.from(mid,(m,i)=>Math.floor(i/2)+' '+(i%2)+'   '+m+'       '+out[2*i]+'          '+out[2*i+1]);
   return ['roles '+names.map((k,i)=>roles[i]+' '+k).join(' '),line,...rows].join('\n')
 }
 function readText(raw){
   need(typeof raw==='string'&&raw.length<=1024,'Use a short declaration with six lines.');
   const t=raw.trim().replace(/\r\n/g,'\n'),ls=t.split('\n');
   need(ls.length===6&&ls[1]===line,'Use the role line, column headings and four circuit rows.');
   const f=ls[0].split(' '),names=[2,4,6,8].map(i=>f[i]),rows=ls.slice(2).map(s=>s.split(/ +/));
   const model={names,mid:rows.map(r=>r[2]).join(''),out:rows.map(r=>r[3]+r[4]).join('')};check(model);
   need(words(model)===t,'Check heading letters, spaces and row order in the circuit declaration.');return model
 }
 const ink='#123f37',paper='#fcfbf5',green='#006953',mint='#cbefde',grey='#44645d',rust='#a14121',warm='#ffe6cd',edge='#cbd7d0';
 const text=(x,y,s,size=15,c=ink,w='normal',a='start',sp=0)=>'<text x="'+x+'" y="'+y+'" font-family="DejaVu Sans, sans-serif" font-size="'+size+'" font-weight="'+w+'" text-anchor="'+a+'" fill="'+c+'" letter-spacing="'+sp+'">'+s+'</text>';
 const centre=(x,y,s,z=15,c=ink,w='normal')=>text(x,y,s,z,c,w,'middle');
 const box=(x,y,w,h,c,r=0,b='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+b+'"/>';
 const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
 const path=(d,c,w=2)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"/>';
 const marker=(x,y,b)=>b==='1'?dot(x,y,18,green):box(x-17,y-17,34,34,rust,5);
 function grid(x,bits,heading,c,wash){
   let s=box(x,113,246,239,'#fff',12,edge)+box(x+1,114,244,37,wash,11)+box(x+1,139,244,13,wash)+
     centre(x+123,140,heading,17,c,'bold')+centre(x+24,183,'A',16,grey,'bold')+centre(x+105,183,'B = 0',15,grey,'bold')+
     centre(x+191,183,'B = 1',15,grey,'bold')+path('M '+(x+25)+' 194 v 13 l -4 -5 m 4 5 l 4 -5',grey,1.7);
   for(let i=0;i<4;i++){
     const px=x+105+86*(i%2),y=i<2?227:302,b=bits[i];
     if(!(i%2))s+=centre(x+25,y+6,String(i>>1),18,grey,'bold');
     s+=box(px-40,y-34,80,68,b==='1'?mint:warm,9)+marker(px,y,b)+centre(px,y+7,b,19,'#fff','bold')
   }
   return s
 }
 function draw({names,mid,out}){
   let s='<svg xmlns="http://www.w3.org/2000/svg" width="860" height="400" viewBox="0 0 860 400" role="img" aria-label="Causal circuit">'+
    box(1,1,858,398,paper,15,edge)+box(1,1,858,48,ink,15)+box(1,26,858,24,ink)+
    text(21,32,'CAUSAL CIRCUIT',15,mint,'bold','start',1.3)+
    text(228,32,'Rows follow A     /     Columns follow B',15,'#fff')+
    box(627,16,18,18,'#ffcdab',3)+text(655,31,'Zero',15,'#fff')+dot(739,25,10,mint)+text(758,31,'One',15,'#fff');
   names.forEach((v,i)=>{
     const x=20+i*209;
     s+=box(x,64,30,30,i===2?'#f5dcc6':mint,7)+centre(x+15,85,roles[i],16,i===2?rust:green,'bold')+
       text(x+40,85,v,v.length>9?12:v.length>8?14:16,ink,'bold')
   });
   s+=grid(16,mid,'Find M',green,'#e1eee5')+grid(337,[out[0],out[2],out[4],out[6]],'Y when M = 0',rust,'#ffeedc')+
      grid(598,[out[1],out[3],out[5],out[7]],'Y when M = 1',green,'#e1eee5')+
      path('M 271 228 H 324 m -8 -7 l 8 7 -8 7',green,2.6)+
      centre(299,213,'M',16,green,'bold')+centre(299,252,'selects',12,grey)+
      centre(430,383,'Keep the same cell position. Use the natural M unless a question sets M directly.',16,grey);
   return s+'</svg>'
 }
 function write(model){check(model);return {text:words(model),svg:draw(model)}}
 const strip=s=>s.replace(/<text\b[^>]*>[^<]*<\/text>/g,'');
 function namesIn(s){
   return [60,269,478,687].map(x=>s.match(new RegExp('<text x="'+x+'" y="85" [^>]*>([A-Za-z]{1,12})</text>'))?.[1])
 }
 function readGeometry(raw,names){
   need(typeof raw==='string'&&raw.length<=40000,'Use a canonical circuit SVG of up to 40,000 characters.');
   if(names===undefined)names=namesIn(raw);key(names);
   const s=strip(raw.trim());
   function cell(x,y){
     const yes=s.includes('<circle cx="'+x+'" cy="'+y+'" r="18" '),
       no=s.includes('<rect x="'+(x-17)+'" y="'+(y-17)+'" width="34" height="34" ');
     need(yes!==no,'Missing or ambiguous circuit cell.');return yes?'1':'0'
   }
   const grids=[121,442,703].map(x=>[227,302].flatMap(y=>[cell(x,y),cell(x+86,y)]));
   const model={names:names.slice(),mid:grids[0].join(''),out:grids[1].map((b,i)=>b+grids[2][i]).join('')};
   need(strip(draw(model))===s,'Damaged or noncanonical circuit geometry.');return model
 }
 function readSVG(raw){
   const m=readGeometry(raw);need(draw(m)===raw.trim(),'The printed labels and circuit geometry disagree.');return m
 }
 return Object.freeze({write,readText,readSVG,readGeometry})
})();

// A family of 16 x 256 structural tables. Evidence constrains only the
// rows visited. A clamp on M bypasses its equation and preserves A and B.
const Mechanism20=(()=>{
 'use strict';
 const modes=Object.freeze({relay:'Four natural readings',sparse:'One missing input',direct:'A direct path exposed',resolved:'All paths measured',conflict:'Incompatible readings',empty:'No readings yet'});
 const need=(v,m)=>{if(!v)throw Error(m)},equal=(u,v)=>JSON.stringify(u)===JSON.stringify(v);
 const shape=(o,s)=>o&&typeof o==='object'&&!Array.isArray(o)&&equal(Object.keys(o).sort(),s.split(' ').sort());
 const copy=o=>JSON.parse(JSON.stringify(o)),bit=b=>b===0||b===1;
 const inputs=['00','01','10','11'],policies=[null,0,1];
 const abIndex=ab=>inputs.indexOf(ab);
 const validNames=names=>Array.isArray(names)&&names.length===4&&new Set(names).size===4&&Array.from(names).every(t=>typeof t==='string'&&/^[A-Za-z]{1,12}$/.test(t));
 const validQuery=q=>shape(q,'ab force')&&inputs.includes(q.ab)&&policies.includes(q.force);
 function check(model,ab,force){
   need(shape(model,'names mid out')&&validNames(model.names)&&typeof model.mid==='string'&&/^[01]{4}$/.test(model.mid)&&typeof model.out==='string'&&/^[01]{8}$/.test(model.out),'Use four distinct names of 1–12 letters and binary tables of length four and eight.');
   need(inputs.includes(ab)&&policies.includes(force),'Use two input bits and a null, 0 or 1 setting for the middle variable.')
 }
 function evaluate(model,i,force){
   const m=force===null?+model.mid[i]:force;
   return {m,y:+model.out[2*i+m]}
 }
 function predict(model,ab,force=null){
   check(model,ab,force);return evaluate(model,abIndex(ab),force)
 }
 function minimal(xs,items){
   const kept=[];
   for(const t of xs.slice().sort((u,v)=>items(u).length-items(v).length)){
     if(!kept.some(k=>items(k).every(x=>items(t).includes(x))))kept.push(t)
   }
   return kept
 }
 // Sufficient input facts include a clamp as a fixed background condition.
 function sufficient(ab,agrees){
   return minimal([[],[0],[1],[0,1]].filter(js=>inputs.every((s,i)=>!js.every(j=>ab[j]===s[j])||agrees(i))),x=>x)
     .map(js=>js.map(j=>'AB'[j]+'='+ab[j]))
 }
 function explain(model,ab,force=null){
   check(model,ab,force);
   const i=abIndex(ab),{m,y}=evaluate(model,i,force),natural=evaluate(model,i,null);
   const [A,B,M,Y]=model.names,effect=+model.out[2*i+1]-Number(model.out[i*2]);
   const trace=[A+'='+ab[0]+', '+B+'='+ab[1],
     force===null?M+'('+ab+')='+m:'Set '+M+'='+m+' instead of consulting its equation.',
     Y+'('+ab+m+')='+y];
   const supports=sufficient(ab,j=>evaluate(model,j,force).y===y),changes=[];
   for(const t of inputs)for(const f of policies){
     const v=evaluate(model,abIndex(t),f);
     if(v.y===y)continue;
     const edits=[];
     for(const j of [0,1])if(t[j]!==ab[j])edits.push('AB'[j]+'='+t[j]);
     if(f!==force)edits.push(f===null?'release M':'M='+f);
     changes.push({ab:t,force:f,...v,changes:edits})
   }
   const flips=minimal(changes,x=>x.changes);
   const contrasts=[0,1].map(j=>{
     const adj=i^(2>>j),middleHeld=evaluate(model,adj,m).y,changed=evaluate(model,adj,force).y;
     return {input:'AB'[j],direct:middleHeld-y,viaM:changed-middleHeld,total:changed-y}
   });
   return {ab,force,m,y,natural,trace,supports,flips,mediated:effect!==0,effect,contrasts}
 }
 function parse(x){
   need(shape(x,'names cases query')&&validNames(x.names)&&validQuery(x.query),'Use four distinct names, signed observations and a query with ab and force.');
   need(Array.isArray(x.cases)&&x.cases.length<=64,'Use up to 64 observations.');
   const ids=new Set();
   for(const z of x.cases){
     need(shape(z,'id ab force m y')&&typeof z.id==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(z.id)&&!ids.has(z.id),'Give each observation a unique ID starting with a letter.');
     need(inputs.includes(z.ab)&&policies.includes(z.force)&&bit(z.m)&&bit(z.y)&&(z.force===null||z.force===z.m),'Use two input bits, null or binary force, and binary readings m and y. The clamped value must match m.');
     ids.add(z.id)
   }
   return copy(x)
 }
 const bits=(i,len)=>i.toString(2).padStart(len,'0');
 function fits({names,cases}){
   const models=[];
   for(let f=0;f<16;f++)for(let g=0;g<256;g++){
     const model={names,mid:bits(f,4),out:bits(g,8)};
     if(cases.every(z=>{
       const {m,y}=evaluate(model,abIndex(z.ab),z.force);
       return m===z.m&&y===z.y
     }))models.push(model)
   }
   return models
 }
 const label=(v,i,f)=>{const {m,y}=evaluate(v,i,f);return 2*m+y};
 // Different AB pairs use disjoint table bits. All surviving models form
 // a product of up to four sets of local triples (M, Y0, Y1). A fixed
 // identifying plan must distinguish each local set, and a query plan
 // needs only the one set corresponding to the query's AB.
 function local(models,i){
   const seen=new Map();
   for(const t of models){
     const triple=t.mid[i]+t.out.slice(2*i,2*i+2);
     seen.set(triple,t)
   }
   return [...seen.values()]
 }
 function plans(rows,i,target){
   const tests=[];
   for(let mask=0;mask<8;mask++){
     const ff=policies.filter((_,j)=>mask&(1<<j)),seen=new Map();
     const ok=rows.every((v,k)=>{
       const key=ff.map(f=>label(v,i,f)).join('');
       const y=target===undefined?k:evaluate(v,i,target).y;
       if(seen.has(key))return seen.get(key)===y;
       seen.set(key,y);return true
     });
     if(ok)tests.push(ff)
   }
   return minimal(tests,t=>t).map(ff=>ff.map(force=>({ab:inputs[i],force})))
 }
 function blindPair(models,q){
   const i=abIndex(q.ab);
   // Match every table bit outside the queried AB as well as both other
   // observations at this AB. Only the target reading can disagree.
   const seen=new Map();
   for(const t of models){
     const key=t.mid.slice(0,i)+t.mid.slice(i+1)+t.out.slice(0,i*2)+t.out.slice(i*2+2)+
       policies.filter(f=>f!==q.force).map(f=>label(t,i,f)).join('');
     const v=seen.get(key);
     if(v&&evaluate(v,i,q.force).y!==evaluate(t,i,q.force).y)return evaluate(t,i,q.force).y?{yes:t,no:v}:{yes:v,no:t};
     seen.set(key,t)
   }
   return null
 }
 function run(x){
   const input=parse(x),{query:q}=input,models=fits(input),n=models.length,i=abIndex(q.ab);
   const on=t=>evaluate(t,i,q.force).y,yes=models.filter(on).length,no=n-yes;
   const answer=!n||yes&&no?null:+!!yes,status=!n?'conflict':answer===null?'open':'settled';
   const witness={yes:models.find(on)||null,no:models.find(v=>!on(v))||null};
   const probes=[];
   for(let j=0;j<inputs.length;j++)for(const force of policies){
     const bins=[0,1,2,3].map(k=>({m:k>>1,y:k&1,n:0,yes:0,no:0}));
     for(const t of models){
       const b=bins[label(t,j,force)];b.n++;if(on(t))b.yes++;else b.no++
     }
     const groups=bins.filter(b=>b.n);
     if(groups.length<2)continue;
     const pairs=(n*n-groups.reduce((s,b)=>s+b.n*b.n,0))/2;
     const opposed=yes*no-groups.reduce((s,b)=>s+b.yes*b.no,0);
     probes.push({ab:inputs[j],force,groups,pairs,opposed})
   }
   probes.sort((a,b)=>b.opposed-a.opposed||b.pairs-a.pairs);
   const blocks=inputs.map((_,j)=>local(models,j));
   need(!n||blocks.reduce((v,b)=>v*b.length,1)===n,'The local model counts disagree.');
   const identify=n?blocks.reduce((xs,b,j)=>xs.flatMap(t=>plans(b,j).map(g=>t.concat(g))),[[]]):[];
   const settle=n?plans(blocks[i],i,q.force):[];
   const indirect=settle.filter(s=>s.every(t=>t.ab!==q.ab||t.force!==q.force));
   const barrier=n&&!indirect.length?blindPair(models,q):null;
   need(!n||indirect.length||barrier,'An indirect obstruction needs an explicit pair.');
   const uniq=xs=>[...new Set(xs)].sort((a,b)=>a-b);
   const effects=uniq(models.map(t=>+t.out[2*i+1]-Number(t.out[2*i])));
   const agreement={supports:answer===null?[]:sufficient(q.ab,j=>models.every(t=>evaluate(t,j,q.force).y===answer)),
     mediated:uniq(effects.map(v=>+!!v)),effects};
   const summary=!n?'No deterministic model fits all observations. No answer is issued.':
     answer===null?'The surviving mechanisms disagree on this outcome.':'All surviving mechanisms predict '+answer+' for the query.';
   return copy({input,n,models,yes,no,answer,status,summary,witness,probes,probe:probes[0]||null,identify,settle,indirect,barrier,agreement})
 }
 function verify(d){try{return equal(run(d.input),d)}catch{return false}}
 function observe(d,z){
   need(verify(d),'Use a replayable mechanism report.');
   return run({...d.input,cases:d.input.cases.concat([z])})
 }
 function example(k='relay'){
   need(typeof k==='string'&&Object.hasOwn(modes,k),'Unknown mechanism experiment.');
   const names=['Switch','Power','Relay','Lamp'],actual={names,mid:'0001',out:'01010101'},cases=[];
   function add(ab,force){cases.push({id:'C'+(cases.length+1),ab,force,...predict(actual,ab,force)})}
   if(k!=='empty')for(const ab of inputs.slice(0,k==='sparse'?3:4))add(ab,null);
   if(k==='direct')cases.push({id:'Direct',ab:'11',force:0,m:0,y:1});
   if(k==='resolved')for(const ab of inputs)add(ab,ab==='11'?0:1);
   if(k==='conflict')cases.push({id:'Clash',ab:'11',force:null,m:1,y:0});
   return {names,cases,query:{ab:'11',force:0}}
 }
 return Object.freeze({modes,example,demo:k=>run(example(k)),run,verify,observe,predict,explain})
})();

// Search for finite conditions associated with a separately supplied outcome.
// Candidate selection can inspect only study rows. Check rows can contradict
// a frozen claim, and a missing lookup entry never becomes a prediction.
const Criteria20=(()=>{
 'use strict';
 const limits=Object.freeze({features:8,study:256,check:256});
 const modes=Object.freeze({change:'A condition fails later',stable:'A stable combination',collision:'Opposite outcomes for one profile',single:'Only one outcome observed'});
 const need=(v,s)=>{if(!v)throw Error(s)};
 const shape=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
 const valid=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(x);
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function parse(raw){
   need(shape(raw,['features','rows']),'Supply feature names and labelled rows.');
   const {features,rows}=raw;
   need(Array.isArray(features)&&features.length>=1&&features.length<=8&&Array.from(features).every(valid)&&new Set(features).size===features.length,
     'Use one to eight distinct feature names beginning with a letter.');
   need(Array.isArray(rows)&&rows.length>=1&&rows.length<=512,'Use 1 to 256 study rows and up to 256 check rows.');
   const ids=new Set(),origin=new Map(),input={features:features.slice(),rows:[]};
   let training=0;
   for(const r of rows){
     need(shape(r,['id','source','phase','bits','success'])&&valid(r.id)&&valid(r.source)&&!ids.has(r.id),
       'Each row must have a distinct ID, a source, a phase, feature bits and a success value.');
     const {id,source,phase,bits,success}=r;
     need(phase==='study'||phase==='check','Choose study or check for each row.');
     need(!origin.has(source)||origin.get(source)===phase,'A source cannot occur in both phases.');
     need(typeof bits==='string'&&bits.length===features.length&&/^[01]+$/.test(bits)&&(success===0||success===1),
       'Use one bit per feature and a separate binary success label.');
     ids.add(id);origin.set(source,phase);if(phase==='study')training++;
     input.rows.push({id,source,phase,bits,success})
   }
   need(training>=1&&training<=256&&rows.length-training<=256,'Use 1 to 256 study rows and up to 256 check rows.');
   return input
 }
 const identifiers=xs=>xs.map(t=>t.id);
 const project=(bits,indices)=>indices.map(i=>bits[i]).join('');
 const columns=(features,names)=>names.map(t=>features.indexOf(t));
 const match=(r,indices)=>indices.every(i=>r.bits[i]==='1');
 function buckets(rows,indices=null){
   const map=new Map();
   for(const t of rows){
     const bits=indices===null?t.bits:project(t.bits,indices);
     if(!map.has(bits))map.set(bits,{bits,yes:[],no:[]});
     map.get(bits)[t.success?'yes':'no'].push(t.id)
   }
   return map
 }
 function describe(names,rows){
   const positive=rows.filter(t=>t.success),negative=rows.filter(t=>!t.success);
   const yes=positive.length,no=negative.length,controlled=yes>0&&no>0;
   const features=names.map((name,i)=>{
     const hits=identifiers(positive.filter(t=>t.bits[i]==='1'));
     const againstNeed=identifiers(positive.filter(t=>t.bits[i]==='0'));
     const againstSuff=identifiers(negative.filter(t=>t.bits[i]==='1'));
     const seen=hits.length+againstSuff.length;
     return {name,hits,againstNeed,againstSuff,constant:!seen||seen===rows.length,
       necessary:controlled?!againstNeed.length:null,
       sufficient:controlled&&seen>0?!againstSuff.length:null}
   });
   const collisions=[...buckets(rows).values()].filter(x=>x.yes.length&&x.no.length);
   return {n:rows.length,yes,no,sources:new Set(rows.map(r=>r.source)).size,controlled,features,collisions}
 }
 // Smaller positive bit masks include every proper subset. Prune only
 // supersets of previously found solutions, retaining longer minimal sets.
 function discover(names,study){
   const plan={...describe(names,study),sets:[],keys:[]};
   if(!plan.controlled)return plan;
   const sufficient=[],separating=[];
   for(let m=1;m<2**names.length;m++){
     const f=names.filter((_,i)=>m&(1<<i)),indices=columns(names,f);
     if(!sufficient.some(v=>(m&v)===v)){
       const active=study.filter(t=>match(t,indices));
       if(active.length&&active.every(t=>t.success===1)){
         sufficient.push(m);plan.sets.push({names:f,hits:identifiers(active)})
       }
     }
     if(!plan.collisions.length&&!separating.some(v=>(m&v)===v)){
       const groups=[...buckets(study,indices).values()];
       if(!groups.some(g=>g.yes.length&&g.no.length)){
         separating.push(m);
         plan.keys.push({names:f,yes:groups.filter(g=>g.yes.length).map(g=>g.bits),no:groups.filter(g=>g.no.length).map(g=>g.bits)})
       }
     }
   }
   for(const rows of [plan.sets,plan.keys])rows.sort((a,b)=>a.names.length-b.names.length);
   return plan
 }
 function challenge(names,plan,study,rows){
   const check=describe(names,rows);
   function verdict(errors,absent,why){
     if(!check.controlled)return {passed:null,reason:'no comparison class'};
     if(errors)return {passed:false,reason:'counterexample'};
     if(absent)return {passed:null,reason:why};
     return {passed:true,reason:'survived'}
   }
   // A sufficient conjunction is a one-way claim. A successful case
   // lacking a condition can refute necessity, never sufficiency.
   check.sets=plan.sets.map(({names:terms})=>{
     const idx=columns(names,terms),active=rows.filter(t=>match(t,idx));
     const hits=identifiers(active.filter(t=>t.success)),failures=identifiers(active.filter(t=>!t.success));
     return {names:terms.slice(),hits,failures,...verdict(failures.length,!hits.length,'no supporting case')}
   });
   check.keys=plan.keys.map(key=>{
     const idx=columns(names,key.names),right=[],wrong=[],unseen=[];
     const yes=new Set(key.yes),no=new Set(key.no);
     for(const t of rows){
       const bits=project(t.bits,idx);
       if(!yes.has(bits)&&!no.has(bits))unseen.push(t.id);
       else (yes.has(bits)===!!t.success?right:wrong).push(t.id)
     }
     return {names:key.names.slice(),right,wrong,unseen,...verdict(wrong.length,unseen.length,'unseen profile')}
   });
   // Keep only pairs of opposite outcomes. A given signature can
   // contribute two rows when both panels contain both labels.
   const early=buckets(study),late=buckets(rows);check.cross=[];
   for(const [bits,a] of early){
     if(!late.has(bits))continue;
     const b=late.get(bits);
     for(const [old,now] of [[a.yes,b.no],[a.no,b.yes]])if(old.length&&now.length)check.cross.push({bits,study:old,check:now})
   }
   return check
 }
 function run(raw){
   const input=parse(raw),{features,rows}=input;
   const study=rows.filter(t=>t.phase==='study'),later=rows.filter(t=>t.phase==='check');
   const plan=discover(features,study),complete=!!later.length,check=complete?challenge(features,plan,study,later):null;
   let summary=plan.controlled?
     'Study found '+plan.sets.length+' minimal sufficient conjunction'+(plan.sets.length===1?'':'s')+' and '+plan.keys.length+' minimal feature set'+(plan.keys.length===1?'':'s')+' distinguishing the two outcomes.':
     'Study lacks a comparison class. No conditions are certified.';
   if(!complete)summary+=' The study plan awaits fresh check cases.';
   else if(!check.controlled)summary+=' The check panel lacks a comparison class.';
   else if(plan.controlled){
     const survived=check.sets.filter(c=>c.passed).length,matched=check.keys.filter(c=>c.passed).length;
     summary+=' The check panel supports '+survived+' of '+plan.sets.length+' conjunctions and '+matched+' of '+plan.keys.length+' fitted lookup tables.'
   }
   return {input,complete,plan,check,summary}
 }
 function verify(d){try{return same(run(d.input),d)}catch{return false}}
 function freeze(input){
   const x=parse(input);return run({features:x.features,rows:x.rows.filter(t=>t.phase==='study')})
 }
 function append(d,rows){
   need(verify(d)&&!d.complete,'Supply a replayable study-only record.');
   need(Array.isArray(rows)&&rows.length>0&&rows.length<=256&&Array.from(rows).every(t=>t&&t.phase==='check'),'Append one to 256 check rows only.');
   const result=run({features:d.input.features,rows:d.input.rows.concat(rows)});
   need(same(result.plan,d.plan),'The study plan must stay unchanged.');
   return result
 }
 function example(k='change'){
   need(typeof k==='string'&&Object.hasOwn(modes,k),'Unknown experiment.');
   const features=['Recall','Proof','Transfer'],rows=[];
   function add(phase,pattern){
     pattern.forEach((pair,i)=>rows.push({id:(phase==='study'?'S':'C')+(i+1),source:(phase==='study'?'North':'South')+(i+1),phase,bits:pair.slice(0,3),success:+pair[3]}))
   }
   add('study',k==='single'?['1111','0111']:['1111','0111','1100','1010','0000']);
   if(k==='collision')rows.push({id:'S6',source:'East',phase:'study',bits:'111',success:0});
   add('check',k==='change'?['1110','1011','0000','0111']:['0111','1111','1100','1010','0000']);
   return {features,rows}
 }
 return Object.freeze({modes,limits,example,demo:k=>run(example(k)),run,verify,freeze,append})
})();

// A bijection on input roles and polarity changes for all four coordinates.
// The same recoding must act on observations, interventions and outputs.
const Transfer20=(()=>{
 'use strict';
 const need=(v,t)=>{if(!v)throw Error(t)},bits=i=>i.toString(2).padStart(2,'0');
 const code=k=>{need(Number.isInteger(k)&&k>=0&&k<32,'Select an encoding from 0 to 31.');return {swap:k>=16,mask:(k%16).toString(2).padStart(4,'0')}};
 const names=['North','South','Link','Beacon'];
 function point(k,ab,force=null){
   const {swap,mask}=code(k);
   need(typeof ab==='string'&&/^[01]{2}$/.test(ab)&&[0,1,null].includes(force),'Use two bits and an optional binary setting.');
   return {ab:[...ab].map((_,i)=>+ab[swap?1-i:i]^+mask[i]).join(''),force:force===null?null:force^+mask[2]}
 }
 function translate(m,k,key=names){
   Sign20.write(m);const {mask}=code(k),mid=[],out=[];
   for(let i=0;i<4;i++){
     const j=parseInt(point(k,bits(i)).ab,2);
     mid[j]=+m.mid[i]^+mask[2];
     for(let u=0;u<=1;u++)out[j*2+(u^+mask[2])]=+m.out[2*i+u]^+mask[3]
   }
   const z={names:key.slice(),mid:mid.join(''),out:out.join('')};Sign20.write(z);return z
 }
 function invert(k){
   const {swap,mask}=code(k);return swap?16+parseInt(mask[1]+mask[0]+mask.slice(2),2):k
 }
 function check(m,other,k){
   const {mask}=code(k),rows=[];
   for(let i=0;i<4;i++)for(const force of [null,0,1]){
     const ab=bits(i),t=point(k,ab,force);
     const a=Mechanism20.predict(m,ab,force),b=Mechanism20.predict(other,t.ab,t.force);
     const recovered={m:b.m^+mask[2],y:b.y^+mask[3]};
     rows.push({ab,force,target:t,a,b,recovered,ok:recovered.y===a.y&&recovered.m===a.m})
   }
   return rows
 }
 function correspondences(m,other){
   Sign20.write(m);Sign20.write(other);
   const natural=[],full=[];
   for(let k=0;k<32;k++){
     const rows=check(m,other,k);
     if(rows.every(r=>r.force!==null||r.ok))natural.push(k);
     if(rows.every(r=>r.ok))full.push(k)
   }
   return {natural,full}
 }
 function run(m,k=22,other=null){
   const {mask,swap}=code(k),target=translate(m,k),z=Sign20.write(target);
   const geometry=Sign20.readGeometry(z.svg,target.names),back=translate(geometry,invert(k),m.names);
   need(back.mid===m.mid&&back.out===m.out,'Inverse encoding failed.');
   const rows=check(m,target,k);
   need(rows.every(t=>t.ok),'Recoding changed a prediction.');
   const raw=check(m,target,0),infer=correspondences(m,target);
   const rival=other?correspondences(m,other):null;
   return {k,mask,swap,inverse:invert(k),target,rows,naive:raw.filter(t=>!t.ok),infer,rival}
 }
 return Object.freeze({code,point,translate,invert,check,correspondences,run})
})();

// Alternative implementations. No agent can inspect the simulator that
// scores a prediction. Compiled retains an answer table but no equations.
const Agents20=(()=>{
 'use strict';
 const need=(v,t)=>{if(!v)throw Error(t)},M=Mechanism20;
 const roles=['A','B','C','D'];
 const tasks=Object.freeze(Array.from({length:4},(_,i)=>[null,0,1].map(force=>Object.freeze({ab:i.toString(2).padStart(2,'0'),force}))).flat());
 const modes=Object.freeze({Archive:'Archive',Direct:'Direct',Compact:'Compact',Compiled:'Compiled',Scout:'Scout',Consensus:'Consensus'});
 const description=Object.freeze({
   Archive:'Recalls only an exact recorded setting. It has no completion rule.',
   Direct:'Prefers a model in which Y ignores M. If necessary it admits dependence on M.',
   Compact:'Prefers the model with the fewest essential input links.',
   Compiled:'Stores the twelve responses of Compact. It discards the equations.',
   Scout:'Uses the same proposal as Compact and checks for rival predictions.',
   Consensus:'Issues Y only if every compatible circuit gives the same answer.'
 });
 const same=(x,y)=>x.ab===y.ab&&x.force===y.force;
 function parents(word,width){
   return Array.from({length:width},(_,i)=>i).filter(i=>[...word].some((t,j)=>t!==word[j^(1<<(width-1-i))]))
 }
 function complexity(m){
   const mid=parents(m.mid,2),out=parents(m.out,3);
   return {mid,out,cost:mid.length+out.length,uses:out.includes(2)}
 }
 function choose(d){
   const archive=tasks.map(t=>{
     const xs=d.input.cases.filter(x=>same(t,x));
     return xs.length&&xs.every(x=>x.m===xs[0].m&&x.y===xs[0].y)?{m:xs[0].m,y:xs[0].y}:null
   });
   const fits=d.models.map(m=>({m,...complexity(m)}));
   const order=(a,b)=>a.cost-b.cost||Number(b.uses)-Number(a.uses)||((a.m.mid+a.m.out)<(b.m.mid+b.m.out)?-1:1);
   const ranked=fits.slice().sort(order),best=ranked[0],direct=fits.slice().sort((a,b)=>Number(a.uses)-Number(b.uses)||order(a,b))[0];
   const compact=best?.m||null;
   const cache=compact?tasks.map(t=>M.predict(compact,t.ab,t.force)):tasks.map(()=>null);
   const consensus=tasks.map(t=>{
     if(!fits.length)return null;
     const v=M.predict(compact,t.ab,t.force);
     for(const f of fits){
       const z=M.predict(f.m,t.ab,t.force);
       if(z.m!==v.m)v.m=null;if(z.y!==v.y)v.y=null;
       if(v.m===null&&v.y===null)break
     }
     return v
   });
   const list=[
     {id:'Archive',table:archive},
     {id:'Direct',model:direct?.m||null},
     {id:'Compact',model:compact},
     {id:'Compiled',table:cache},
     {id:'Scout',model:compact,envelope:consensus},
     {id:'Consensus',table:consensus}
   ];
   return {list,ranked,minimum:best?.cost??null,ties:ranked.filter(f=>f.cost===best?.cost).length}
 }
 function read(a,t,replace=null){
   const i=tasks.findIndex(q=>same(q,t));need(i>=0,'Choose an ordinary or forced setting.');
   if(replace!==null)need(typeof replace==='string'&&/^[01]{4}$/.test(replace),'Use a four-bit replacement for M.');
   const v=a.model?M.predict(replace===null?a.model:{...a.model,mid:replace},t.ab,t.force):a.table?.[i];
   const y=v?.y??null,m=v?.m??null;
   const route=y===null?'withhold':a.model?'infer':a.id==='Archive'?'recall':a.id==='Consensus'?'agreement':'table';
   return {m,y,route,contested:a.envelope?y!==null&&a.envelope[i]?.y===null:null}
 }
 function proof(model,t){
   need(t&&tasks.some(q=>same(q,t)),"Supply both input bits and an explicit intervention or null.");
   const {m,y}=M.predict(model,t.ab,t.force),world=t.ab+m+y;
   const signed=(j,b)=>String(b)==='1'?roles[j]:'!'+roles[j];
   const facts=[signed(0,t.ab[0]),signed(1,t.ab[1])],rules=[];
   function add(word,width,head){
     const ps=parents(word,width);
     if(!ps.length){facts.push(signed(head,word[0]));return}
     const seen=new Set();
     for(let i=0;i<word.length;i++){
       const s=i.toString(2).padStart(width,'0'),from=ps.map(j=>signed(j,s[j])),key=from.join('/');
       if(!seen.has(key))rules.push({id:'R'+(rules.length+1),if:from,then:signed(head,word[i])});
       seen.add(key)
     }
   }
   if(t.force===null)add(model.mid,2,2);else facts.push(signed(2,m));
   add(model.out,3,3);
   const p=Proof19.run({atoms:roles.slice(),actual:world,facts,rules,query:'D'});
   need(p.actualValid&&p.n===1&&p.derived===!!y&&p.refuted===!y,'The forward proof did not reproduce the prediction.');
   return p
 }
 function compare(a,b){
   const rows=tasks.map(t=>({...t,left:read(a,t),right:read(b,t)}));
   const diff=rows.filter(t=>t.left.y!==t.right.y),ordinary=diff.filter(t=>t.force===null),forced=diff.filter(t=>t.force!==null);
   const patch=[];
   for(let i=0;i<16;i++){
     const mid=i.toString(2).padStart(4,'0');
     for(const t of tasks.filter(t=>t.force===null)){
       const u=read(a,t,mid),v=read(b,t,mid);
       if(u.y!==v.y)patch.push({mid,ab:t.ab,left:u.y,right:v.y})
     }
   }
   return {a:a.id,b:b.id,rows,ordinary,forced,patch,coverage:rows.filter(t=>t.left.y!==null&&t.right.y!==null).length}
 }
 function score(a,observed){
   const results=observed.map(t=>{const v=read(a,t);return {id:t.id,result:v.y===null?'defer':v.y===t.y?'right':'wrong'}});
   return {n:observed.length,right:results.filter(q=>q.result==='right').length,wrong:results.filter(q=>q.result==='wrong').length,defer:results.filter(q=>q.result==='defer').length}
 }
 return Object.freeze({tasks,modes,description,parents,complexity,choose,read,proof,compare,score})
})();

// Synthetic performance panel. Fit only to four unforced observations.
// Two different source contexts are used for the skills and the target.
// The mechanism used to score a trial never enters the fitting function.
const Study20=(()=>{
 'use strict';
 const A=Agents20,M=Mechanism20,T=Transfer20,C=Criteria20;
 const need=(x,m)=>{if(!x)throw Error(m)};
 const features=Object.freeze(['Fit','Proof','Explain','Probe','Recode','Rivals']);
 const modes=Object.freeze({predict:'Predict two unseen interventions',rewire:'Update after a change of wiring',repeat:'Repeat ordinary outcomes'});
 const places=['00','01','10','11'],names=['Switch','Power','Relay','Lamp'];
 // Generate the natural relation independently of the response to an
 // intervention. At a sensitive position Y flips if M is reversed.
 function circuit(mid,neg,sensitive){
   const out=[...mid].map((m,i)=>[0,1].map(u=>+m^neg^(+sensitive[i]&(u^+m))).join('')).join('');
   return {names:names.slice(),mid,out}
 }
 function train(mid,neg){
   const cases=places.map((ab,i)=>({id:'Obs'+i,ab,force:null,m:+mid[i],y:+mid[i]^neg}));
   const d=M.run({names:names.slice(),cases,query:{ab:'11',force:0}});
   return {d,agents:A.choose(d).list}
 }
 function profile(a,d,truth){
   const cases=d.input.cases;
   const fit=cases.every(z=>A.read(a,z).y===z.y);
   const proof=!!a.model&&cases.every(z=>A.proof(a.model,z).derived===!!z.y);
   const trials=[0,3].map(i=>{
     const ab=places[i],force=1-(+truth.mid[i]),guess=A.read(a,{ab,force});
     const y=+truth.out[i*2+force],effect=+truth.out[i*2+1]-Number(truth.out[i*2]);
     const explanation=a.model?M.explain(a.model,ab,null):null;
     return {ab,force,answer:guess.y,y,effect,explained:explanation?.effect??null,contested:guess.contested}
   });
   const explain=trials.every(t=>t.explained===t.effect),probe=trials.every(t=>t.answer===t.y);
   // Test the recoding of a complete mechanism. A compiled table can
   // reconstruct the circuit before recoding. Partial tables have no such route.
   const model=a.model||(a.id==='Compiled'?rebuild(a,truth.names):null);
   let recode=false;
   if(model){
     const target=T.translate(model,22),z=Sign20.write(target),rev=Sign20.readGeometry(z.svg,target.names);
     recode=T.check(model,rev,22).every(x=>x.ok)
   }
   const rivals=trials.every(t=>t.contested===true||a.id==='Consensus'&&t.answer===null&&d.models.some(m=>M.predict(m,t.ab,t.force).y===0)&&d.models.some(m=>M.predict(m,t.ab,t.force).y===1));
   const bits=[fit,proof,explain,probe,recode,rivals].map(Number).join('');
   return {bits,trials}
 }
 function rebuild(a,key){
   need(a&&a.id==='Compiled'&&Array.isArray(a.table)&&a.table.length===12&&a.table.every(u=>u&&[0,1].includes(u.m)&&[0,1].includes(u.y)),'Use a complete compiled table.');
   const mid=places.map((ab,i)=>a.table[i*3].m).join(''),out=places.map((ab,i)=>a.table[i*3+1].y+''+a.table[i*3+2].y).join('');
   const v={names:key.slice(),mid,out};
   need(A.tasks.every((t,i)=>{const w=M.predict(v,t.ab,t.force);return w.m===a.table[i].m&&w.y===a.table[i].y}),'No consistent circuit reproduces the complete table.');
   return v
 }
 function outcome(a,truth,task){
   const mid=[...truth.mid].map((b,i)=>+b^Number(i===1||i===2)).join('');
   const tries=[1,2].map(i=>{
     const ab=places[i],force=task==='predict'?+mid[i]:null,patch=task==='rewire'?mid:null;
     const actual=M.predict(patch===null?truth:{...truth,mid},ab,force),v=A.read(a,{ab,force},patch);
     const right=actual.y===v.y&&(task!=='rewire'||actual.m===v.m);
     return {ab,force,patch,actual,report:{m:v.m,y:v.y},right}
   });
   return {tries,success:+tries.every(t=>t.right)}
 }
 // Cache only simulated, fully reproducible examples. Each caller receives
 // a deep copy. No user observations enter this cache.
 const bank=new Map();
 function simulate(task='predict',shift=true,complete=true){
   need(typeof task==='string'&&Object.hasOwn(modes,task)&&(typeof shift==='boolean'||shift==='all')&&typeof complete==='boolean','Choose an outcome, a domain and a phase.');
   const key=task+'-'+shift+'-'+complete;
   if(bank.has(key))return JSON.parse(bank.get(key));
   const rows=[],traces=[],sites=[];
   const mids=['0001','0010','0100','0110','0111','1000','1001','1011','1101','1110'];
   for(const [i,mid] of mids.entries()){
     const phase=i<5?'study':'check';if(phase==='check'&&(!complete||shift==='all'&&i!==5))continue;
     for(const neg of [0,1]){
       const {d,agents}=train(mid,neg);
       for(const sensitive of phase==='check'&&shift==='all'?Array.from({length:16},(_,u)=>u.toString(2).padStart(4,'0')):phase==='check'&&shift?['0110','1001']:['0000','1111']){
         const truth=circuit(mid,neg,sensitive),source='Site'+String(sites.length+1).padStart(2,'0');
         sites.push({source,phase,truth,sensitive,neg});
         for(const a of agents){
           const id=source+'-'+a.id,{bits,trials}=profile(a,d,truth),{tries,success}=outcome(a,truth,task);
           rows.push({id,source,phase,bits,success});
           traces.push({id,agent:a.id,trials,tries})
         }
       }
     }
   }
   const input={features:features.slice(),rows},report=C.run(input);
   const z={task,shift,sites,traces,report};
   bank.set(key,JSON.stringify(z));return JSON.parse(bank.get(key))
 }
 return Object.freeze({features,modes,simulate,rebuild})
})();

// A reading aid for one setting. Save the reversible grid for the whole table.
const Graph20=(()=>{
 'use strict';
 function draw(model,t){
   const z=Mechanism20.predict(model,t.ab,t.force),a=Agents20.complexity(model);
   const ink='#103e37',green='#04644f',rust='#98431e',line='#56776e';
   const text=(x,y,v,n,c=ink,w=400)=>'<text x="'+x+'" y="'+y+'" font-family="DejaVu Sans,sans-serif" text-anchor="middle" font-size="'+n+'" font-weight="'+w+'" fill="'+c+'">'+v+'</text>';
   const rect=(x,y,w,h,c,l=c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="12" fill="'+c+'" stroke="'+l+'" stroke-width="1.5"/>';
   const wire=(d,x,y,cut=false)=>'<path d="'+d+'" stroke="'+(cut?'#b3c1b9':line)+'" stroke-width="3" stroke-linecap="round" fill="none" '+(cut?'stroke-dasharray="6 6"':'')+'/>'+(cut?'<path d="M'+(x-14)+' '+(y-7)+'l12 14m0 -14l-12 14" fill="none" stroke="'+rust+'" stroke-width="3"/>':'<path d="M'+x+' '+y+'l-12 -7v14z" fill="'+line+'"/>');
   let s='<svg xmlns="http://www.w3.org/2000/svg" width="620" height="240" viewBox="0 0 620 240" role="img" aria-label="Functional dependencies at selected setting">'+rect(1,1,618,238,'#f3f6ef');
   for(const i of [0,1]){
     const y=i?179:61,v=i?144:96;
     if(a.mid.includes(i))s+=wire('M158 '+y+'C199 '+y+' 194 '+v+' 235 '+v,235,v,t.force!==null);
     if(a.out.includes(i)){
       const top=i?220:20;
       s+=wire('M159 '+(y+(i?20:-20))+'C205 '+top+' 215 '+top+' 280 '+top+'L394 '+top+'C443 '+top+' 405 '+v+' 461 '+v,461,v)
     }
   }
   if(a.out.includes(2))s+=wire('M384 120H461',461,120);
   function node(x,y,k,b){
     const held=k===2&&t.force!==null;
     const fill=held?'#ffe6d1':k===3?ink:'#ffffff',c=held?rust:k===3?'#f1fff9':ink;
     return rect(x,y,144,80,fill,held?'#d99e76':k===3?ink:'#bad2c5')+text(x+72,y+26,model.names[k],model.names[k].length>10?14:16,c,600)+text(x+72,y+60,(held?'set ':'')+'ABMY'[k]+' = '+b,held?20:23,c,700)
   }
   return s+node(14,21,0,t.ab[0])+node(14,139,1,t.ab[1])+node(239,80,2,z.m)+node(462,80,3,z.y)+'</svg>'
 }
 return Object.freeze({draw})
})();

const Understand20=(()=>{
 'use strict';
 const M=Mechanism20,A=Agents20,S=Sign20,T=Transfer20,C=Criteria20,U=Study20;
 const format='Pari 0.20 understanding',same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const need=(v,t)=>{if(!v)throw Error(t)},copy=x=>JSON.parse(JSON.stringify(x));
 const shape=(o,n)=>o&&typeof o==='object'&&!Array.isArray(o)&&same(Object.keys(o).sort(),n.split(' ').sort());
 const compare=(a,b)=>a.ab===b.ab&&a.force===b.force;
 function sample(k='relay',pair=['Direct','Compact']){
   return {initial:M.example(k),observations:[],pair,encoding:22,study:{kind:'generated',task:'predict',shift:'all',complete:true}}
 }
 function study(s){
   if(shape(s,'kind task shift complete')&&s.kind==='generated')return U.simulate(s.task,s.shift,s.complete);
   if(shape(s,'kind data')&&s.kind==='external')return {report:C.run(s.data),traces:[],sites:[],task:null,shift:null};
   throw Error('Supply a generated benchmark or a labelled criteria panel.')
 }
 function read(value){
   need(typeof value==='string'&&value.length<=40000,'Use a declaration or SVG of at most 40,000 characters.');
   return value.trim().startsWith('<')?S.readSVG(value):S.readText(value)
 }
 function checkForms(m){
   const w=S.write(m);
   for(const q of [S.readText(w.text),S.readSVG(w.svg),S.readGeometry(w.svg,m.names)])need(same(S.write(q),w),'A sign did not reproduce the circuit.');
   return w
 }
 function evaluate(d,agents,t){
   return agents.map(a=>{
     const v=A.read(a,t),p=a.model?A.proof(a.model,t):null,x=a.model?M.explain(a.model,t.ab,t.force):null;
     const score=A.score(a,d.input.cases);
     return {id:a.id,v,score,model:a.model||null,proof:p,explanation:x}
   })
 }
 function forecast(d,list,t){
   return list.map(a=>({id:a.id,y:A.read(a,t).y}))
 }
 function inspect(row,d){
   if(!row.model)return null;
   const x=row.explanation,ab=x.ab,force=x.force;
   function supportHolds(t){
     const tests=A.tasks.filter(u=>u.force===force&&t.every(f=>u.ab['AB'.indexOf(f[0])]===f.at(-1)));
     const other=d.models.find(m=>tests.some(u=>M.predict(m,u.ab,u.force).y!==x.y));
     const witness=other?tests.find(u=>M.predict(other,u.ab,u.force).y!==x.y):null;
     return {premises:t,robust:!other,other:other||null,witness}
   }
   const alternative=d.models.find(m=>M.predict(m,ab,force).y!==x.y);
   const effect=d.models.find(m=>M.predict(m,ab,1).y-M.predict(m,ab,0).y!==x.effect);
   return {supports:x.supports.map(supportHolds),alternative:alternative||null,effectRival:effect||null,
     proofIsConditional:true,unanimous:d.answer===x.y}
 }
 function run(raw){
   need(shape(raw,'initial observations pair encoding study')&&Array.isArray(raw.observations)&&raw.observations.length<=16,'Use an initial experiment, up to 16 new readings, a pair, encoding and study.');
   need(Array.isArray(raw.pair)&&raw.pair.length===2&&new Set(raw.pair).size===2&&Array.from(raw.pair).every(k=>typeof k==='string'&&Object.hasOwn(A.modes,k)),'Choose two different agents.');
   T.code(raw.encoding);
   let d=M.run(raw.initial),history=[],selection=A.choose(d);
   for(const obs of raw.observations){
     const prev=d;
     d=M.run({...d.input,cases:d.input.cases.concat([obs])});
     const predictions=forecast(prev,selection.list,obs);
     const first=!prev.input.cases.some(t=>compare(obs,t));
     selection=A.choose(d);
     const results=predictions.map((v,i)=>({...v,verdict:v.y===null?'deferred':v.y===obs.y?'right':'wrong',after:A.read(selection.list[i],obs).y}));
     history.push({obs,first,before:prev.n,after:d.n,results})
   }
   const t=d.input.query,agents=evaluate(d,selection.list,t);
   const [a,b]=raw.pair.map(k=>selection.list.find(t=>t.id===k));
   const pair=A.compare(a,b),target=agents.find(x=>x.id===raw.pair[0]&&x.model)||agents.find(x=>x.id===raw.pair[1]&&x.model)||agents.find(x=>x.id==='Compact'&&x.model);
   const sr=target?target.model:null;
   const other=sr?selection.list.find(y=>y.model&&!same(y.model,sr))?.model||
      d.models.find(m=>M.predict(m,t.ab,t.force).y!==target.v.y)||d.models.find(m=>!same(m,sr))||null:null;
   const forms=sr?checkForms(sr):null;
   const transfer=sr?T.run(sr,raw.encoding,other):null;
   if(transfer)checkForms(transfer.target);
   const c=selection.list.find(a=>a.id==='Compact'),table=selection.list.find(a=>a.id==='Compiled');
   let recovery=null;
   if(c.model){
     const model=U.rebuild(table,d.input.names);
     const before=A.compare(c,table),after=A.compare(c,{id:'Rebuilt',model});
     need(same(S.write(model),S.write(c.model))&&!after.patch.length&&!after.ordinary.length&&!after.forced.length,'Reconstruction failed to recover all predictions.');
     recovery={model,original:before.ordinary.length+before.forced.length,patch:before.patch.length,first:before.patch[0]||null,remaining:after.patch.length}
   }
   const studyReport=study(raw.study);
   return copy({format,input:raw,history,fit:d,minimum:selection.minimum,ties:selection.ties,
     agents,active:target?.id||null,forms,other,robust:target?inspect(target,d):null,pair,transfer,recovery,study:studyReport})
 }
 function replay(raw){
   const d=typeof raw==='string'?JSON.parse(raw):raw;
   need(d&&d.format===format,'Open a Pari 0.20 understanding audit.');
   const v=run(d.input);need(same(d,v),'Audit mismatch. The inputs do not reproduce the investigation.');return v
 }
 function change(d,delta){
   const input=replay(d).input;
   need(delta&&Object.keys(delta).length===1&&['initial','encoding','study','pair','query'].includes(Object.keys(delta)[0]),'Edit one experiment or setting at a time.');
   if(Object.hasOwn(delta,'query'))return run({...input,initial:{...input.initial,query:delta.query}});
   return run({...input,...delta,observations:Object.hasOwn(delta,'initial')?[]:input.observations})
 }
 function observe(d,row){
   const input=replay(d).input;
   return run({...input,observations:input.observations.concat([row])})
 }
 function fromSign(d,source,full=false){
   const model=read(source);
   need(typeof full==='boolean','Choose ordinary or complete evidence.');
   const cases=A.tasks.filter(t=>t.force===null||full).map((t,i)=>({id:'Read'+(i+1),...t,...M.predict(model,t.ab,t.force)}));
   return change(d,{initial:{names:model.names,cases,query:d.fit.input.query}})
 }
 function proof19(d,id){
   const a=replay(d).agents.find(t=>t.id===id);
   need(a?.proof,'A proof export requires a fitted mechanism.');
   return Limit19.run({...Limit19.sample(),proof:a.proof.input})
 }
 function freeze(d){
   const r=replay(d),s=r.input.study;
   const z=change(r,{study:s.kind==='generated'?{...s,complete:false}:{kind:'external',data:C.freeze(s.data).input}});
   need(same(z.study.report.plan,r.study.report.plan),'Removing checks changed the early plan.');return z
 }
 function append(d,rows=null){
   const r=replay(d),s=r.input.study;
   need(!r.study.report.complete,'First freeze the study cases.');
   if(rows===null)need(s.kind==='generated','Supply check rows for an external study.');
   const next=rows===null?{...s,complete:true}:{kind:'external',data:C.append(r.study.report,rows).input};
   const z=change(r,{study:next});
   need(same(z.study.report.plan,r.study.report.plan),'A check case changed the original plan.');return z
 }
 return Object.freeze({format,sample,run,replay,read,change,observe,fromSign,proof19,freeze,append})
})();

// Exact finite decision problem. All reported utility totals use unnormalised
// integer world weights. Only input feature prices are per observation.
// A policy may stop immediately or after either answer to an informative test.
const Value21=(()=>{
 'use strict';
 const limits=Object.freeze({worlds:32,features:8,actions:6,depth:4,weight:1000,cost:1000,pay:10000});
 const need=(v,t)=>{if(!v)throw Error(t)};
 const record=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
 const list=(q,min,max)=>Array.isArray(q)&&q.length>=min&&q.length<=max;
 const valid=q=>typeof q==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,23}$/.test(q);
 const unique=xs=>new Set(xs).size===xs.length;
 const integer=(x,low,high)=>Number.isInteger(x)&&x>=low&&x<=high;
 function parse(raw){
   need(record(raw,['worlds','features','actions','depth']),'Supply worlds, features, actions and a depth.');
   const {worlds,features,actions,depth}=raw;
   need(list(worlds,1,limits.worlds),'Use one to 32 possible worlds.');
   need(list(features,1,limits.features),'Use one to eight features.');
   need(list(actions,2,limits.actions)&&Array.from(actions).every(valid)&&unique(actions),'Supply two to six distinct action identifiers.');
   need(integer(depth,0,limits.depth),'Use an integer depth from zero to four.');
   const fs=[],ws=[];
   for(const f of features){
     need(record(f,['id','cost'])&&valid(f.id)&&integer(f.cost,0,limits.cost),'Use a feature identifier and an integer price from zero to 1000.');
     fs.push({id:f.id,cost:f.cost||0})
   }
   need(unique(fs.map(f=>f.id)),'Use distinct feature identifiers.');
   for(const w of worlds){
     need(record(w,['id','weight','bits','pay'])&&valid(w.id)&&integer(w.weight,1,limits.weight),'Supply a world identifier and an integer weight from 1 to 1000.');
     need(typeof w.bits==='string'&&w.bits.length===features.length&&/^[01]+$/.test(w.bits),'Each world must give one binary answer per feature.');
     need(Array.isArray(w.pay)&&w.pay.length===actions.length&&Array.from(w.pay).every(v=>integer(v,-limits.pay,limits.pay)),'Give each action an integer outcome from -10000 to 10000 in every world.');
     ws.push({id:w.id,weight:w.weight,bits:w.bits,pay:w.pay.map(u=>u||0)})
   }
   need(unique(ws.map(w=>w.id)),'Use distinct world identifiers.');
   return {worlds:ws,features:fs,actions:actions.slice(),depth:depth||0}
 }
 function outcome(actions,worlds){
   const totals=actions.map(()=>0);
   let weight=0,perfect=0;
   for(const w of worlds){
     weight+=w.weight;
     perfect+=w.weight*Math.max(...w.pay);
     for(let i=0;i<totals.length;i++)totals[i]+=w.weight*w.pay[i]
   }
   const base=Math.max(...totals),best=actions.filter((a,j)=>totals[j]===base);
   return {weight,totals,best,base,perfect,gap:perfect-base}
 }
 function partition(raw,names){
   const {features,actions,worlds}=parse(raw);
   need(list(names,0,features.length)&&unique(names)&&Array.from(names).every(n=>features.some(f=>f.id===n)),'Select distinct features from this problem.');
   const columns=names.map(n=>features.findIndex(f=>f.id===n));
   const cells=new Map();
   for(const w of worlds){
     const bits=columns.map(j=>w.bits[j]).join('');
     if(!cells.has(bits))cells.set(bits,[]);
     cells.get(bits).push(w)
   }
   return [...cells.keys()].sort().map(bits=>{
     const members=cells.get(bits);
     return {bits,worlds:members.map(w=>w.id),...outcome(actions,members)}
   })
 }
 // Perfect choice requires a nonempty joint intersection of winners within
 // every cell. Pairwise compatibility alone is insufficient for three actions.
 function distinguish({worlds,features,actions}){
   const ids=features.map(f=>f.id),full=(1<<ids.length)-1;
   const rows=worlds.map(w=>{
     const y=Math.max(...w.pay),best=actions.filter((a,i)=>w.pay[i]===y);
     return {id:w.id,bits:w.bits,best,code:parseInt(w.bits,2),mask:w.pay.reduce((m,v,i)=>v===y?m|(1<<i):m,0)}
   });
   const intersect=group=>group.reduce((m,w)=>m&w.mask,(1<<actions.length)-1);
   function conflict(mask){
     const seen=new Map();
     for(const w of rows){
       const key=w.code&mask,s=seen.has(key)?seen.get(key)&w.mask:w.mask;
       if(!s)return w;
       seen.set(key,s)
     }
     return null
   }
   const lost=conflict(full);
   if(lost){
     let core=rows.filter(w=>w.bits===lost.bits);
     // Remove redundant records while the incompatible intersection remains.
     for(const w of core.slice().reverse()){
       const rest=core.filter(v=>v!==w);
       if(!intersect(rest))core=rest
     }
     return {sets:[],witness:{bits:lost.bits,worlds:core.map(w=>w.id),best:core.map(w=>w.best)}}
   }
   // Include the empty set. Every proper subset precedes a mask.
   const masks=[];
   for(let m=0;m<=full;m++){
     if(!masks.some(t=>(t&m)===t)&&!conflict(m))masks.push(m)
   }
   const sets=masks.map(m=>ids.filter((f,j)=>m&(1<<(ids.length-j-1))));
   sets.sort((a,b)=>a.length-b.length||compare(a,b));
   function compare(a,b){
     for(let i=0;i<a.length;i++){
       const diff=ids.indexOf(a[i])-ids.indexOf(b[i]);if(diff)return diff
     }
     return 0
   }
   return {sets,witness:null}
 }
 function run(raw){
   const input=parse(raw),{actions,worlds,features,depth}=input,summary=outcome(actions,worlds);
   const memo=new Map(),questions=[];
   // Every answered feature is constant on its surviving worlds. This
   // makes remaining depth and the world set a complete subproblem key.
   function search(rows,k,root=false){
     const key=k+'|'+rows.map(w=>w.id).join(',');
     if(memo.has(key))return memo.get(key);
     const {base,weight,best,perfect}=root?summary:outcome(actions,rows);
     const node={weight,base,best,value:base,ask:null,children:[]};
     if(root||k&&base<perfect){
       for(const [j,f] of features.entries()){
         const groups=[[],[]];
         for(const w of rows)groups[+w.bits[j]].push(w);
         const split=!!(groups[0].length&&groups[1].length);
         if(!split&&!root)continue;
         const branches=[],children=[],cost=f.cost*weight;
         let immediate=0,total=0;
         for(const [bit,g] of groups.entries())if(g.length){
           // At depth zero retain a one-question diagnostic for the reader.
           const child=split?search(g,Math.max(0,k-1)):{weight,base,best,value:base};
           if(root)branches.push({bit,weight:child.weight,base:child.base,best:child.best,value:child.value});
           immediate+=child.base;total+=child.value;children.push(child)
         }
         if(root){
           const gross=immediate-base,net=gross-cost,follow=total-immediate;
           questions.push({id:f.id,cost,split,gross,net,follow,gain:net+follow,branches})
         }
         if(split&&k&&total-cost>node.value){
           node.value=total-cost;node.ask=f.id;node.children=children
         }
       }
     }
     memo.set(key,node);return node
   }
   const policy=search(worlds,depth,true),value=policy.value;
   questions.sort((a,b)=>Number(b.split)-Number(a.split)||b.gain-a.gain);
   return {input,...summary,questions,value,gain:value-summary.base,policy,...distinguish(input)}
 }
 function verify(d){
   try{return JSON.stringify(run(d.input))===JSON.stringify(d)}catch{return false}
 }
 return Object.freeze({limits,parse,partition,run,verify})
})();

// One decision frame. The supplied key names rows, questions and actions.
// The geometry carries the entire numerical model, including both scales.
// Printed words and figures are excluded from the geometric reading.
const Sign21=(()=>{
 'use strict';
 const need=(v,msg)=>{if(!v)throw Error(msg||'Malformed decision frame.')};
 const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
 const list=(v,lo,hi)=>Array.isArray(v)&&v.length>=lo&&v.length<=hi;
 const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
 const names=(v,lo,hi)=>list(v,lo,hi)&&new Set(v).size===v.length&&Array.from(v).every(id=>typeof id==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,23}$/.test(id));
 function checkKey(k){
   need(exact(k,['worlds','features','actions'])&&names(k.worlds,1,32)&&names(k.features,1,8)&&names(k.actions,2,6),
     'Use distinct identifiers of up to 24 characters for 1–32 worlds, 1–8 questions and 2–6 actions.')
 }
 function key(m){
   need(exact(m,['worlds','features','actions','depth'])&&list(m.worlds,1,32)&&list(m.features,1,8)&&list(m.actions,2,6));
   const k={worlds:m.worlds.map(w=>w?.id),features:m.features.map(f=>f?.id),actions:m.actions.slice()};
   checkKey(k);
   need(int(m.depth,0,4),'The question limit must be an integer from 0 to 4.');
   need(m.features.every(f=>exact(f,['id','cost'])&&int(f.cost,0,1000)),'Use one integer cost from 0 to 1000 per question.');
   need(m.worlds.every(w=>exact(w,['id','weight','bits','pay'])&&int(w.weight,1,1000)&&typeof w.bits==='string'&&w.bits.length===m.features.length&&/^[01]+$/.test(w.bits)&&
     list(w.pay,m.actions.length,m.actions.length)&&Array.from(w.pay).every(v=>int(v,-10000,10000))),
     'For each world give a weight of 1 to 1000, one bit per question and an integer payoff from −10000 to 10000 per action.');
   return k
 }
 function words(m){
   return ['depth '+m.depth,...m.features.map(f=>'ask '+f.id+' '+f.cost),'acts '+m.actions.join(' '),
     ...m.worlds.map(w=>['world',w.id,w.weight,w.bits,...w.pay].join(' '))].join('\n')
 }
 function readText(raw){
   need(typeof raw==='string'&&raw.length<=8192,'Use a decision declaration of at most 8,192 characters.');
   const t=raw.trim().replace(/\r\n/g,'\n'),ls=t.split('\n');
   need(ls.length>=4&&ls.length<=42,'Give the depth, questions, actions and worlds in that order.');
   const i=ls.findIndex(l=>l.startsWith('acts '));need(i>=2&&i<ls.length-1,'Include an acts line after the questions.');
   const depth=Number(ls[0].slice(6)),features=ls.slice(1,i).map(l=>{const [,id,cost]=l.split(' ');return {id,cost:+cost}});
   const actions=ls[i].split(' ').slice(1),worlds=ls.slice(i+1).map(l=>{const [,id,w,bits,...vs]=l.split(' ');return {id,weight:+w,bits,pay:vs.map(Number)}});
   const m={worlds,features,actions,depth};key(m);
   need(words(m)===t,'Use canonical depth, ask, acts and world lines, with single spaces and decimal integers.');return m
 }
 const ink='#123f37',paper='#fcfbf5',green='#006953',mint='#cbefde',grey='#44645d',rust='#a14121',warm='#ffe6cd',edge='#cbd7d0',sea='#32657b';
 const text=(x,y,s,z=15,c=ink,w='normal',a='start',mono=false)=>
   '<text x="'+x+'" y="'+y+'" font-family="'+(mono?'DejaVu Sans Mono, monospace':'DejaVu Sans, sans-serif')+'" font-size="'+z+'" font-weight="'+w+'" text-anchor="'+a+'" fill="'+c+'">'+s+'</text>';
 const center=(x,y,s,z=15,c=ink,w='normal')=>text(x,y,s,z,c,w,'middle');
 const name=(x,y,s,a='middle')=>text(x,y,s,16,ink,'bold',a,true);
 const rect=(x,y,w,h,c,r=0,b='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+b+'"/>';
 const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
 const line=(x,y,l,c,w=2)=>'<path d="M'+x+' '+y+'h'+l+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round"/>';
 function layout(k){
   const left=Math.max(110,...k.worlds.map(t=>t.length*10+18)),mass=left+68;
   let x=left+132;
   function col(min){
     return id=>{const size=Math.max(min,id.length*10+20);x+=size;return x-size/2}
   }
   const ask=k.features.map(col(128)),endAsk=x;
   x+=10;
   const act=k.actions.map(col(Math.max(154,2*Math.ceil((798-x)/(2*k.actions.length)))));
   return {width:x+14,height:214+k.worlds.length*54,ask,act,mass,startAsk:left+132,endAsk}
 }
 function size(m){const {width,height}=layout(key(m));return {width,height}}
 const steps=[1,2,5,10,20,50,100,200,500,1000,2000,5000,10000];
 const exponent=xs=>steps.findIndex(t=>xs.every(v=>Math.abs(v)<=t));
 function scale(x,y,e,c){
   // The thirteen positions follow the 1, 2, 5 sequence. Larger ticks mark powers of ten.
   let s=line(x,y,96,edge);
   for(let i=0;i<steps.length;i++)s+=dot(x+8*i,y,i===e?5:i%3?1.7:2.5,i===e?c:grey);
   return s+text(x+110,y+5,steps[e],15,c,'bold')
 }
 // Full length is 50 for signed payoffs, 60 for fees and weights.
 // Multiplication before division keeps all endpoint coordinates canonical.
 function bar(x,y,v,e,span,c){
   const signed=span===50,left=signed?x-span:x,wide=signed?2*span:span;
   return line(left,y,wide,'#d8e2dc',4)+line(x,y,v*span/steps[e],c,7).replace('linecap="round"','linecap="butt"')+rect(x-1,y-6,2,12,ink,1)
 }
 function draw(m,k){
   const {width:w,height:h,ask,act,mass,startAsk,endAsk}=layout(k);
   const ew=exponent(m.worlds.map(t=>t.weight)),ep=exponent([...m.features.map(t=>t.cost),...m.worlds.flatMap(t=>t.pay)]);
   let s='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Decision frame">'+
     rect(1,1,w-2,h-2,paper,14,edge)+rect(1,1,w-2,52,ink,14)+rect(1,26,w-2,27,ink)+
     text(20,33,'DECISION FRAME',16,mint,'bold')+
     rect(228,18,18,18,warm,3)+text(255,33,'Zero',15,'#fff')+dot(322,27,10,mint)+text(341,33,'One',15,'#fff')+
     text(w-255,33,'Question limit',15,'#fff')+center(w-126,34,m.depth,18,mint,'bold');
   for(let i=0;i<4;i++){
     const x=w-96+21*i;
     s+=rect(x,18,15,18,'#42685e',4);
     if(i<m.depth)s+=dot(x+7.5,27,6,mint)
   }
   s+=rect(14,65,startAsk-24,83,'#e7efee',9)+text(24,111,'WORLD',14,grey,'bold')+center(mass,111,'WEIGHT',14,sea,'bold')+
      rect(startAsk,65,endAsk-startAsk,83,'#f6ebdd',9)+center((startAsk+endAsk)/2,86,'ASK  /  COST',13,rust,'bold')+
      rect(endAsk+10,65,w-endAsk-24,83,'#ddede5',9)+center((endAsk+10+w-14)/2,86,'PAYOFF BY ACTION',13,green,'bold');
   m.features.forEach((f,i)=>{
     const x=ask[i];s+=name(x,110,f.id)+text(x-18,137,f.cost,15,rust,'bold','end')+bar(x-8,132,f.cost,ep,60,rust)
   });
   m.actions.forEach((a,i)=>{s+=name(act[i],124,a)});
   m.worlds.forEach((t,i)=>{
     const y=182+i*54;
     s+=rect(14,y-26,w-28,52,i%2?'#eff3ee':'#fff',7)+name(24,y+6,t.id,'start')+
       center(mass,y-2,t.weight,16,sea,'bold')+bar(mass-30,y+11,t.weight,ew,60,sea);
     for(const [j,x] of ask.entries()){
       const b=t.bits[j];
       s+=(b==='1'?dot(x,y,16,green):rect(x-15,y-15,30,30,rust,4))+center(x,y+6,b,17,'#fff','bold')
     }
     for(const [j,x] of act.entries()){
       const v=t.pay[j],c=v>0?green:v<0?rust:grey;
       s+=center(x,y-2,v>0?'+'+v:v<0?'−'+(-v):'0',17,c,'bold')+bar(x,y+11,v,ep,50,c)
     }
   });
   s+=line(22,h-50,w-44,edge,1)+text(23,h-19,'Full bars',14,grey,'bold')+
     text(111,h-19,'Weight',14,sea)+scale(176,h-24,ew,sea)+text(350,h-19,'Cost and payoff',14,ink)+scale(490,h-24,ep,green)+
     text(w-23,h-19,'− left  /  + right',14,grey,'normal','end');
   return s+'</svg>'
 }
 function write(m){const k=key(m);return {text:words(m),svg:draw(m,k)}}
 const strip=s=>s.replace(/<text x="[0-9]+" y="[0-9]+" font-family="DejaVu Sans(?: Mono, monospace|, sans-serif)" font-size="[0-9]+" font-weight="(?:normal|bold)" text-anchor="(?:start|end|middle)" fill="#[a-f0-9]+">[^<>]*<\/text>/g,'');
 function namesIn(raw){
   const k={worlds:[],features:[],actions:[]};
   for(const z of raw.matchAll(/<text x="(\d+)" y="(\d+)" font-family="DejaVu Sans Mono, monospace" [^>]*>([A-Za-z][A-Za-z0-9_-]{0,23})<\/text>/g)){
     const y=+z[2],where=y===110?'features':y===124?'actions':'worlds';
     need(k[where].length<32);k[where].push(z[3])
   }
   return k
 }
 function readGeometry(raw,k){
   need(typeof raw==='string'&&raw.length<=500000,'Use a decision drawing of up to 500,000 characters.');
   if(k===undefined)k=namesIn(raw);
   checkKey(k);
   const s=strip(raw.trim()),{width:w,height:h,ask,act,mass}=layout(k);
   const dots=new Set(),squares=new Set(),bars=new Map();
   for(const m of s.matchAll(/<circle cx="([\d.]+)" cy="(\d+)" r="([\d.]+)" /g))dots.add([m[1],m[2],m[3]].join('/'));
   for(const m of s.matchAll(/<rect x="(\d+)" y="(\d+)" width="30" height="30" /g))squares.add([+m[1]+15,+m[2]+15].join('/'));
   for(const m of s.matchAll(/<path d="M(\d+) (\d+)h(-?[\d.]+)" stroke="#[a-f0-9]+" stroke-width="7" /g))bars.set(m[1]+'/'+m[2],+m[3]);
   const has=(x,y,r)=>dots.has([x,y,r].join('/'));
   const exp=x=>{const e=steps.findIndex((v,i)=>has(x+8*i,h-24,5));need(e>=0,'Missing scale marker.');return steps[e]};
   const sw=exp(176),sp=exp(490),depth=[0,1,2,3].filter(i=>has(w-88.5+21*i,27,6)).length;
   const number=(x,y,mult,span)=>Math.round(bars.get(x+'/'+y)*mult/span);
   const worlds=k.worlds.map((id,i)=>{
     const y=182+i*54,weight=number(mass-30,y+11,sw,60);
     const bits=ask.map(x=>{const on=has(x,y,16),off=squares.has(x+'/'+y);need(on!==off,'Missing or conflicting answer glyph.');return on?'1':'0'}).join('');
     return {id,weight,bits,pay:act.map(x=>number(x,y+11,sp,50))}
   });
   const features=k.features.map((id,i)=>({id,cost:number(ask[i]-8,132,sp,60)}));
   const m={worlds,features,actions:k.actions.slice(),depth};key(m);
   need(strip(draw(m,k))===s,'Damaged or noncanonical decision geometry.');return m
 }
 function readSVG(raw){
   const m=readGeometry(raw);need(draw(m,key(m))===raw.trim(),'The decision labels and geometry disagree.');return m
 }
 return Object.freeze({write,readText,readSVG,key,readGeometry,size})
})();

// Descriptive worlds are common. Utility is assigned to consequences by an explicit goal.
const Scene21=(()=>{
 'use strict';
 const V=Value21;
 const need=(v,t)=>{if(!v)throw Error(t)},copy=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const shape=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&same(Object.keys(x).sort(),k.split(' ').sort());
 const name=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,23}$/.test(x);
 const unique=a=>new Set(a).size===a.length;
 const many=(x,n)=>Array.isArray(x)&&x.length&&x.length<=n;
 const modes=Object.freeze({bridges:'Two bridges',signal:'Two clues together',cost:'Costly information',proxy:'A shared proxy',opaque:'Indistinguishable cases',triad:'Pairwise ties',orchard:'Wait or harvest',relay:'The relay question'});
 function parse(s){
   need(shape(s,'id features actions outcomes worlds goals')&&name(s.id),'Supply a named scene with features, actions, outcomes, worlds and goals.');
   need(many(s.outcomes,192)&&Array.from(s.outcomes).every(name)&&unique(s.outcomes),'Use 1–192 distinct outcome names.');
   need(many(s.goals,6)&&Array.from(s.goals).every(g=>shape(g,'id scores')&&name(g.id)&&Array.isArray(g.scores)&&g.scores.length===s.outcomes.length&&Array.from(g.scores).every(k=>Number.isInteger(k)&&Math.abs(k)<=10000))&&unique(s.goals.map(g=>g.id)),'Use 1–6 distinct goals. Supply an integer from −10000 to 10000 per outcome.');
   need(many(s.worlds,32)&&Array.isArray(s.actions)&&Array.from(s.worlds).every(w=>shape(w,'id bits weight results')&&Array.isArray(w.results)&&w.results.length===s.actions.length&&Array.from(w.results).every(t=>s.outcomes.includes(t))),'Give one named outcome for each action in every world.');
   V.parse(project(s,s.goals[0].id,s.worlds,1));
   return copy(s)
 }
 function project(s,id,rows,depth){
   const g=s.goals.find(t=>t.id===id);need(g,'Unknown goal.');
   return {worlds:rows.map(w=>({id:w.id,weight:w.weight,bits:w.bits,pay:w.results.map(r=>g.scores[s.outcomes.indexOf(r)])})),features:s.features,actions:s.actions,depth}
 }
 function bridge(){
   return {id:'Bridges',features:[{id:'EastFast',cost:1},{id:'EastDry',cost:2},{id:'Split',cost:1}],actions:['East','West'],outcomes:['FastDry','FastWet','SlowDry','SlowWet'],
     worlds:['00','01','10','11'].map((ab,i)=>({id:'W'+ab,weight:1,bits:ab+(+ab[0]^+ab[1]),results:[['SlowWet','SlowDry','FastWet','FastDry'][i],['FastDry','FastWet','SlowDry','SlowWet'][i]]})),
     goals:[{id:'Courier',scores:[12,12,0,0]},{id:'Archivist',scores:[10,0,10,0]}]}
 }
 function example(id='bridges'){
   need(Object.hasOwn(modes,id),'Choose a known scene.');
   const s=bridge();
   if(id==='relay')return fromCircuit(Understand20.sample());
   if(id==='signal')return {id:'Signal',features:[{id:'North',cost:1},{id:'South',cost:1}],actions:['Match','Differ'],outcomes:['Hit','Miss','OtherHit','OtherMiss'],
     worlds:['00','01','10','11'].map((ab,i)=>({id:'W'+ab,weight:1,bits:ab,results:[['Hit','Miss'],['OtherMiss','OtherHit'],['Miss','Hit'],['OtherHit','OtherMiss']][i]})),
     goals:[{id:'Parity',scores:[10,0,10,0]},{id:'Pattern',scores:[8,0,0,8]}]};
   if(id==='cost'){s.id='Prices';s.features.forEach(t=>t.cost+=7)}
   if(id==='proxy'){s.id='Correlated';s.worlds.forEach((w,i)=>w.weight=i===0||i===3?9:1)}
   if(id==='opaque'){s.id='Hidden';s.features.length=1;s.worlds.forEach(w=>w.bits=w.bits[0])}
   if(id==='triad')return {id:'Tie',features:[{id:'Same',cost:1}],actions:['A','B','C'],outcomes:['Good','Poor'],
     worlds:[0,1,2].map(i=>({id:'W'+i,weight:1,bits:'0',results:[0,1,2].map(j=>j===i?'Poor':'Good')})),
     goals:[{id:'Choose',scores:[3,0]},{id:'Indifferent',scores:[1,1]}]};
   if(id==='orchard')return {id:'Orchard',actions:['Harvest','Wait','Cover'],features:[{id:'Ripe',cost:1},{id:'Rain',cost:1},{id:'Wind',cost:1}],outcomes:['Premium','Sale','Spoilt','Covered','Unripe'],
     worlds:['000','001','010','011','100','101','110','111'].map((bits,i)=>{
       const [r,rain,wind]=bits.split('').map(Number);
       return {id:'Plot'+i,weight:[3,1,2,2,4,1,1,2][i],bits,results:[r?'Sale':'Unripe',wind||rain?'Spoilt':'Premium',wind?'Unripe':'Covered']}
     }),goals:[{id:'Quality',scores:[18,9,-6,6,0]},{id:'Waste',scores:[5,5,-20,4,0]},{id:'Now',scores:[0,8,0,0,4]}]};
   return s
 }
 function fromCircuit(input){
   const fit=Understand20.run(input).fit,{ab,force}=fit.input.query;
   need(fit.n,'Resolve the conflicting circuit evidence first.');
   const counts=new Map();
   for(const m of fit.models){
     const bits=[Mechanism20.predict(m,ab).m,Mechanism20.predict(m,ab,0).y,Mechanism20.predict(m,ab,1).y].join('');
     counts.set(bits,(counts.get(bits)||0)+1)
   }
   const worlds=[...counts.entries()].sort().map(([b,weight])=>{
     const y=+b[1+(force===null?+b[0]:force)];
     return {id:'M'+b,weight,bits:b,results:y?['Wrong','Right','Delay']:['Right','Wrong','Delay']}
   });
   return {id:'Relay'+ab+(force===null?'Free':'Set'+force),features:[{id:'NaturalM',cost:1},{id:'YwhenM0',cost:2},{id:'YwhenM1',cost:2}],actions:['SayZero','SayOne','Defer'],outcomes:['Right','Wrong','Delay'],worlds,goals:[{id:'Accuracy',scores:[10,0,4]},{id:'Caution',scores:[10,-12,4]}]}
 }
 function fromFrame(raw){
   const m=V.parse(raw),scores=[...new Set(m.worlds.flatMap(x=>x.pay))].sort((a,b)=>a-b);
   const outcomes=scores.map((x,i)=>'Result'+i);
   return {id:'Frame',actions:m.actions,features:m.features,outcomes,worlds:m.worlds.map(({id,bits,weight,pay})=>({id,bits,weight,results:pay.map(v=>outcomes[scores.indexOf(v)])})),goals:[{id:'Imported',scores}]}
 }
 function events(s){
   const events=[];
   for(const [j,f] of s.features.entries())for(const bit of [0,1])events.push({kind:'see',feature:f.id,bit});
   for(const [i,a] of s.actions.entries())for(const o of new Set(s.worlds.map(w=>w.results[i])))events.push({kind:'experience',action:a,outcome:o});
   for(const g of s.goals)events.push({kind:'goal',goal:g.id});
   return events
 }
 function winner(actions,w){const best=Math.max(...w.pay);return actions.filter((a,i)=>w.pay[i]===best)}
 function at(s,rows,id,depth){
   if(!rows.length)return null;
   const v=V.run(project(s,id,rows,depth));
   return {goal:id,worlds:rows.map(w=>w.id),best:v.best,base:v.base,weight:v.weight,perfect:v.perfect,ask:v.policy.ask,gain:v.gain,values:s.features.map(f=>{const q=v.questions.find(q=>q.id===f.id);return {id:f.id,gross:q.gross,net:q.net,gain:q.gain}})}
 }
 function filter(s,rows,e){
   if(e.kind==='goal')return rows;
   if(e.kind==='see')return rows.filter(w=>+w.bits[s.features.findIndex(f=>f.id===e.feature)]===e.bit);
   return rows.filter(w=>w.results[s.actions.indexOf(e.action)]===e.outcome)
 }
 function trace(s,goal,depth,steps){
   need(s.goals.some(g=>g.id===goal)&&Array.isArray(steps)&&steps.length<=24,'Choose a starting goal and at most 24 steps.');
   const possible=events(s),history=[];let rows=s.worlds.slice(),before=at(s,rows,goal,depth);
   for(const e of steps){
     need(possible.some(x=>shape(e,Object.keys(x).join(' '))&&Object.keys(x).every(k=>e[k]===x[k])),'Unrecognised observation, action outcome or goal.');
     if(e.kind==='goal')goal=e.goal;
     rows=filter(s,rows,e);
     const after=at(s,rows,goal,depth),emerged=after?after.values.filter((q,j)=>before.values[j].gross===0&&q.gross>0).map(q=>q.id):[];
     history.push({event:e,before,after,emerged});before=after
   }
   let core=[];
   if(!rows.length){
     core=steps.filter(e=>e.kind!=='goal');
     for(let i=core.length-1;i>=0;i--){const t=core.slice(0,i).concat(core.slice(i+1));if(!t.reduce((a,e)=>filter(s,a,e),s.worlds).length)core=t}
   }
   return {rows,goal,history,core}
 }
 return Object.freeze({modes,parse,project,example,fromFrame,fromCircuit,events,trace,winner})
})();

// A factual claim, a decision and an explanation have separate tests.
const Reason21=(()=>{
 'use strict';
 const C=Scene21,same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 const unique=xs=>[...new Set(xs)];
 const byId=(s,i)=>s.worlds.find(w=>w.id===i);
 const yes=(s,w,g)=>s.actions.map((a,j)=>g.scores[s.outcomes.indexOf(w.results[j])]);
 const winners=(s,w,g)=>C.winner(s.actions,{pay:yes(s,w,g)});
 const pick=(w,indices)=>indices.map(k=>w.bits[k]).join('');
 function subsets(s,allow){
   const ids=s.features.map(f=>f.id),n=ids.length,v=[];
   for(let m=0;m<1<<n;m++){
     const indices=ids.map((_,i)=>i).filter(i=>(1<<i)&m),fs=indices.map(i=>ids[i]);
     if(!allow||fs.every(n=>allow.includes(n)))v.push({m,indices,fs,cost:indices.reduce((a,i)=>a+s.features[i].cost,0)})
   }
   return v.sort((a,b)=>a.indices.length-b.indices.length||a.cost-b.cost||a.m-b.m)
 }
 function minima(options,fn){
   const list=[];
   for(const t of options){
     if(list.some(x=>(x.m&t.m)===x.m))continue;
     const ok=fn(t);
     if(ok)list.push({...t,ok})
   }
   return list.sort((a,b)=>a.cost-b.cost||a.fs.length-b.fs.length||a.m-b.m)
 }
 function group(rows,fn){
   const cells=new Map();
   for(const w of rows){
     const k=JSON.stringify(fn(w));if(!cells.has(k))cells.set(k,{label:fn(w),ids:[]});cells.get(k).ids.push(w.id)
   }
   return [...cells.values()]
 }
 function classes(s,rows,g){
   const worlds=rows.map(w=>({id:w.id,results:w.results,pay:yes(s,w,g),best:winners(s,w,g)}));
   return {worlds,partitions:[
    {name:'Descriptions',groups:group(rows,w=>w.bits)},
    {name:'Outcomes',groups:group(worlds,w=>w.results)},
    {name:'Score differences',groups:group(worlds,w=>w.pay.map(v=>v-w.pay[0]))},
    {name:'Best actions',groups:group(worlds,w=>w.best)}
   ]}
 }
 // All reports are checked against one case held apart from decision search.
 // The speaker supplies literal claims. The listener starts with rows.
 function response(s,rows,g,r){
   const focus=byId(s,r.world),i=s.actions.indexOf(r.action),j=s.actions.indexOf(r.rival),k=s.features.findIndex(f=>f.id===r.literal);
   const truth=(w,c)=>+w.bits[s.features.findIndex(f=>f.id===c.id)]===c.bit;
   const falseClaims=r.claims.filter(c=>!truth(focus,c)),eligible=rows.includes(focus),truthful=falseClaims.length===0;
   const channel=rows.filter(w=>r.claims.every(c=>truth(w,c)));
   const base=new Map(rows.concat([focus]).map(w=>[w.id,{pay:yes(s,w,g),best:winners(s,w,g)}]));
   const sign=w=>{const p=base.get(w.id).pay;return Math.sign(p[i]-p[j])};
   const universal=xs=>s.actions.filter(a=>xs.every(w=>base.get(w.id).best.includes(a)));
   function inspect(xs){
     const literal=xs.every(w=>w.bits[k]===focus.bits[k]),actions=universal(xs);
     const result=xs.every(w=>w.results[i]===focus.results[i]),contrast=xs.every(w=>sign(w)===sign(focus));
     const account=contrast&&xs.every(w=>w.results[i]===focus.results[i]&&w.results[j]===focus.results[j]);
     return {literal,actions,choice:!!actions.length,result,contrast,account}
   }
   const valid=truthful&&eligible&&channel.length>0,now=valid?inspect(channel):null,root=eligible?inspect(rows):null;
   const tests=['choice','result','contrast','account'],details=tests.map(t=>{
     const actual=t==='choice'?base.get(focus.id).best:t==='result'?focus.results[i]:t==='contrast'?sign(focus):[focus.results[i],focus.results[j]];
     const w=valid&&!now[t]?channel.find(u=>!inspect([focus,u])[t]):null;
     return {test:t,actual,answered:now?now[t]:null,witness:w?.id||null}
   });
   function search(xs,available){
     return minima(subsets(s,available),o=>{
       const rest=xs.filter(u=>pick(u,o.indices)===pick(focus,o.indices)),res=inspect(rest);return res[r.kind]?res:false
     }).map(o=>({facts:o.indices.map(z=>({id:s.features[z].id,bit:+focus.bits[z]})),cost:o.cost,actions:o.ok.actions}))
   }
   const supports=eligible?search(rows):[],extra=valid?search(channel,s.features.map(f=>f.id).filter(n=>!r.claims.some(c=>c.id===n))):[];
   const missing=valid&&!now[r.kind],best=base.get(focus.id).best;
   let block=null;
   if(missing){
     let minimal=channel.slice();
     for(const w of channel.slice().reverse())if(w!==focus){const t=minimal.filter(z=>z!==w);if(!inspect(t)[r.kind])minimal=t}
     block=minimal.map(w=>({id:w.id,bits:w.bits,results:w.results,best:base.get(w.id).best}))
   }
   const status=!eligible?'outside':!truthful?'false':root[r.kind]?'already':now[r.kind]?'answered':now.literal?'off-topic':'incomplete';
   return {goal:g.id,truthful,falseClaims,eligible,valid,channel:channel.map(w=>w.id),literalValue:+focus.bits[k],now,root,details,supports,extra,status,block,focus:{results:focus.results,pay:base.get(focus.id).pay,best}}
 }
 // Learn a finite Boolean rule for "this action is among the best".
 // Every proposed rule is fixed before any later outcome is consulted.
 function induction(s,g,seen,action){
   const rows=seen.map(id=>byId(s,id)),checks=s.worlds.filter(w=>!seen.includes(w.id));
   const label=w=>+winners(s,w,g).includes(action),tags=rows.map(w=>({id:w.id,bits:w.bits,results:w.results,pay:yes(s,w,g),label:label(w)}));
   const count=tags.reduce((a,w)=>a+w.label,0),controlled=count>0&&count<rows.length;
   const earlier=new Map();let collision=null;
   for(const w of tags){
     if(earlier.has(w.bits)&&earlier.get(w.bits).label!==w.label){collision=[earlier.get(w.bits).id,w.id];break}
     earlier.set(w.bits,w)
   }
   const keys=controlled&&!collision?minima(subsets(s),t=>{
     const map=new Map();
     for(const w of tags){
       const b=pick(w,t.indices);
       if(map.has(b)&&map.get(b)!==w.label)return false;
       map.set(b,w.label)
     }
     return map
   }):[];
   const definitions=keys.map(t=>{
     const entries=[...t.ok].sort(),ones=entries.filter(z=>z[1]).map(z=>z[0]),zeros=entries.filter(z=>!z[1]).map(z=>z[0]);
     const predictions=checks.map(w=>({id:w.id,bits:pick(w,t.indices),predicted:t.ok.get(pick(w,t.indices))??null,actual:label(w)}));
     const failure=predictions.filter(z=>z.predicted!==null&&z.predicted!==z.actual).map(z=>z.id);
     const unknown=predictions.filter(z=>z.predicted===null).map(z=>z.id);
     const status=!checks.length?'untested':failure.length?'refuted':unknown.length?'partial':'survived';
     return {features:t.fs,cost:t.cost,ones,zeros,predictions,failure,unknown,status}
   });
   return {goal:g.id,action,tags,controlled,collision,definitions,remaining:checks.map(w=>w.id)}
 }
 // Infer motives only under the explicit assumption of an informed optimiser.
 function purpose(s,demos){
   const rows=s.worlds.map(w=>({id:w.id,best:s.goals.map(g=>({goal:g.id,actions:winners(s,w,g)}))}));
   const candidates=rowsFor=>s.goals.filter(g=>rowsFor.every(d=>rows.find(w=>w.id===d.world).best.find(t=>t.goal===g.id).actions.includes(d.action))).map(g=>g.id);
   const compatible=candidates(demos),pairs=[];
   for(let i=0;i<compatible.length;i++)for(const b of compatible.slice(i+1))pairs.push([compatible[i],b]);
   const contexts=rows.map(w=>{
     const options=w.best.filter(t=>compatible.includes(t.goal));
     const forced=[],possible=[];
     for(const pair of pairs){
       const [x,y]=pair.map(id=>options.find(t=>t.goal===id).actions);
       if(x.every(a=>!y.includes(a)))forced.push(pair);
       if(!same(x,y))possible.push(pair)
     }
     return {world:w.id,options,forced,possible}
   }).sort((x,y)=>y.forced.length-x.forced.length||y.possible.length-x.possible.length);
   const evidence=demos.map((d,i)=>({...d,remaining:candidates(demos.slice(0,i+1))}));
   return {rows,evidence,compatible,contexts,indistinguishable:pairs.filter(p=>!contexts.some(c=>c.possible.includes(p)))}
 }
 return Object.freeze({classes,response,induction,purpose})
})();

// One self-contained investigation. The public decision cannot see the
// speaker's chosen world, the demonstrations or the learning split.
const Significance21=(()=>{
 'use strict';
 const C=Scene21,V=Value21,R=Reason21,G=Sign21;
 const format='Pari 0.21 significance',need=(v,t)=>{if(!v)throw Error(t)},copy=x=>JSON.parse(JSON.stringify(x));
 const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 const shape=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&same(Object.keys(x).sort(),k.split(' ').sort());
 const unique=xs=>new Set(xs).size===xs.length;
 const requests=Object.freeze({choice:'Choose an action',result:'Predict the action’s outcome',contrast:'Compare two actions',account:'Explain the comparison through outcomes'});
 function start(scene,depth=1,origin=null){
   const s=C.parse(scene),w=s.worlds.find(t=>t.id==='W10')||s.worlds[0],f=s.features[0];
   return {scene:s,origin,start:s.goals[0].id,depth,steps:[],
    report:{world:w.id,literal:f.id,claims:[{id:f.id,bit:+w.bits[0]}],kind:'choice',action:s.actions[0],rival:s.actions[1]},
    seen:[...new Set([s.worlds[0].id,s.worlds.at(-1).id])],demos:[]}
 }
 function sample(id='bridges'){
   const s=C.example(id),z=start(s,['signal','orchard'].includes(id)?2:1,id==='relay'?Understand20.sample():null);
   if(id==='opaque')z.start='Archivist';
   if(id==='bridges')z.demos=[{world:'W11',action:'East'}];
   return z
 }
 function verifyInput(data){
   need(shape(data,'scene origin start depth steps report seen demos'),'Supply a complete significance specification.');
   const s=C.parse(data.scene),r=data.report,ww=s.worlds.map(w=>w.id),ff=s.features.map(f=>f.id);
   if(data.origin!==null)need(same(C.fromCircuit(data.origin),s),'The recorded 0.20 circuit does not produce this scene.');
   need(Number.isInteger(data.depth)&&data.depth>=0&&data.depth<=4,'Allow zero to four questions.');
   need(shape(r,'world literal claims kind action rival')&&ww.includes(r.world)&&ff.includes(r.literal)&&typeof r.kind==='string'&&Object.hasOwn(requests,r.kind)&&s.actions.includes(r.action)&&s.actions.includes(r.rival)&&r.action!==r.rival,'Choose a case, a literal question, an inquiry and two distinct actions.');
   need(Array.isArray(r.claims)&&r.claims.length<=ff.length&&Array.from(r.claims).every(c=>shape(c,'id bit')&&ff.includes(c.id)&&[0,1].includes(c.bit))&&unique(r.claims.map(x=>x.id)),'Supply at most one binary claim per feature.');
   need(Array.isArray(data.seen)&&data.seen.length<=ww.length&&Array.from(data.seen).every(id=>ww.includes(id))&&unique(data.seen),'Choose distinct experience cases from this scene.');
   need(Array.isArray(data.demos)&&data.demos.length<=32&&Array.from(data.demos).every(t=>shape(t,'world action')&&ww.includes(t.world)&&s.actions.includes(t.action)),'Use up to 32 observed choices with known world and action.');
   return s
 }
 function read(raw){
   need(typeof raw==='string'&&raw.length<=500000,'Supply a Pari frame in text or canonical SVG.');
   return raw.trim().startsWith('<')?G.readSVG(raw):G.readText(raw)
 }
 function check(m){
   const z=G.write(m);
   for(const out of [G.readText(z.text),G.readSVG(z.svg),G.readGeometry(z.svg,G.key(m))])need(same(G.write(out),z),'The two forms disagree.');
   return z
 }
 function run(data){
   const s=verifyInput(data),{rows,goal,history,core}=C.trace(s,data.start,data.depth,data.steps),agents=s.goals.map(g=>{
     const d=rows.length?V.run(C.project(s,g.id,rows,data.depth)):null;
     const meanings=R.classes(s,rows,g),reply=R.response(s,rows,g,data.report),learning=R.induction(s,g,data.seen,data.report.action);
     if(d){
       const cells=meanings.partitions.at(-1).groups;
       need(cells.reduce((a,b)=>a+b.ids.length,0)===rows.length&&d.gain>=0&&d.value<=d.perfect,'The decision checks disagree.');
       need(!reply.valid||reply.now.choice===!!reply.now.actions.length,'The decision certificate disagrees.');
       if(reply.valid&&reply.now.choice){
          for(const w of meanings.worlds.filter(t=>reply.channel.includes(t.id)))need(reply.now.actions.every(a=>w.best.includes(a)),'An answer is unsafe in a compatible world.')
       }
     }
     return {id:g.id,decision:d,meanings,reply,learning}
   });
   const selected=agents.find(a=>a.id===goal),forms=selected.decision?check(selected.decision.input):null,purpose=R.purpose(s,data.demos);
   const links=[];
   for(let i=0;i<agents.length;i++)for(const b of agents.slice(i+1)){
     const a=agents[i],disagree=[],overlap=[],agree=[];
     for(const [k,w] of a.meanings.worlds.entries()){
       const r=b.meanings.worlds[k];
       (same(w.best,r.best)?agree:w.best.some(x=>r.best.includes(x))?overlap:disagree).push(w.id)
     }
     links.push({left:a.id,right:b.id,agree,overlap,disagree})
   }
   return copy({format,input:data,goal,worlds:rows.map(w=>w.id),history,core,agents,links,forms,purpose})
 }
 function replay(raw){
   const z=typeof raw==='string'?JSON.parse(raw):raw;
   need(z&&z.format===format,'Use a Pari 0.21 significance audit.');
   const d=run(z.input);need(same(z,d),'Audit mismatch. The supplied results do not follow from the recorded inputs.');
   return d
 }
 function edit(d,delta){
   const z=replay(d);
   need(delta&&Object.keys(delta).length===1&&['depth','start','steps','report','demos','seen'].includes(Object.keys(delta)[0]),'Change a single investigation setting.');
   return run({...z.input,...delta})
 }
 function step(d,event){return edit(d,{steps:d.input.steps.concat([event])})}
 function use(d,mode='claims',index=0){
   const z=replay(d),a=z.agents.find(t=>t.id===z.goal),v=a.reply;
   need(v.eligible,'The focus case is outside the live evidence.');
   need(['claims','extra','supports'].includes(mode)&&Number.isInteger(index)&&index>=0,'Select a factual message or a sufficient reason.');
   if(mode!=='supports')need(v.valid,'A false report cannot be accepted as evidence.');
   const claims=mode==='claims'?z.input.report.claims:mode==='extra'?z.input.report.claims.concat(v.extra[index]?.facts||[]):v.supports[index]?.facts;
   need(claims&&claims.length&&(mode!=='extra'||v.extra[index]),'No usable message selected.');
   const events=claims.map(c=>({kind:'see',feature:c.id,bit:c.bit}));
   const next=run({...z.input,steps:z.input.steps.concat(events)});
   need(next.worlds.includes(z.input.report.world),'The message lost its focus case.');
   return next
 }
 function from20(d){const q=Understand20.replay(d);return run(start(C.fromCircuit(q.input),1,q.input))}
 function fromSign(s){const m=read(s);return run(start(C.fromFrame(m),m.depth))}
 return Object.freeze({format,requests,start,sample,run,replay,read,edit,step,use,from20,fromSign})
})();

// A focus-case illustration. Numerical frames have a separate reversible grammar.
const Map21=(()=>{
 'use strict';
 const ink='#123e36',green='#076451',rust='#9b401e',paper='#faf8ef',blue='#b6dfd9',pale='#e2edd7',light='#f4f7ef',line='#c3d9cf';
 const rect=(x,y,w,h,c,r=0,b='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+b+'" stroke-width="1.5"/>';
 const path=(d,col,w=1,fill='none')=>'<path d="'+d+'" fill="'+fill+'" stroke="'+col+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"/>';
 const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
 const word=(x,y,t,n,c=ink,weight=600)=>'<text x="'+x+'" y="'+y+'" font-family="DejaVu Sans, sans-serif" font-size="'+n+'" fill="'+c+'" font-weight="'+weight+'" text-anchor="middle">'+t+'</text>';
 const open=(w,h,alt)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+alt+'">';
 function draw(bits){
   if(!/^[01]{3}$/.test(bits))throw Error('Choose three bridge facts.');
   let z=open(820,397,'Bridge comparison in one case')+rect(0,0,820,397,'#f3f4e9',18);
   const river='M1 114 Q110 87 221 124 T440 124 T659 110 Q748 128 819 110 L819 263 Q705 291 617 261 T418 275 T203 259 Q116 236 1 269Z';
   z+=path(river,'#9ecdc5',2,blue);
   for(const x of [24,118,290,365,463,696,775])for(const y of [147,181,224])z+=path('M'+(x-9+y%9)+' '+(y+x%17)+' q10 -6 20 0 t20 0','#e2f6ee',2.7);
   for(const x of [36,74,302,484,739,777]){
     for(const y of [67+x%20,297+x%17])z+=dot(x+3,y+4,13,'#c6d9bd')+dot(x,y,13,'#74a888')+dot(x-5,y-4,7,'#92be91')
   }
   for(let i=0;i<2;i++){
     const x=i?615:205,fast=+bits[0]===i,dry=+bits[1]===i;
     z+=path('M'+x+' 46 V341','#ddc6a2',41)+path('M'+x+' 49 V342','#f6e6c9',32);
     z+=rect(x-39,78,87,235,'#85aea5',6)+rect(x-43,73,86,234,'#886745',7);
     for(let n=0;n<15;n++)z+=rect(x-37,80+n*15,74,13,n%2?'#e0b680':'#edc68d',1);
     if(dry){
       z+=path('M'+(x-49)+' 84L'+x+' 68l49 16v214l-49 -17 -49 17Z','#174638',2,'#347661');
       z+=path('M'+x+' 70v210','#c6dfbf',4);
       for(let t=0;t<9;t++)z+=path('M'+(x-46)+' '+(103+21*t)+'l44 -15m4 0l44 15','#63a689',2)
     }
     for(const a of [x-42,x+42])for(const b of [78,301])z+=dot(a,b,8,'#825a37')+dot(a,b,5,'#e6be89');
     z+=rect(x-88,17,176,43,ink,21)+word(x,46,i?'East':'West',23,'#fff');
     const c=dry?green:rust;
     z+=rect(x-144,329,288,50,'#fff',12,line)+dot(x-115,354,9,c)+word(x+9,361,(fast?'Fast':'Slow')+'  ·  '+(dry?'Dry':'Wet'),23,c)
   }
   z+=rect(315,137,190,113,paper,14,line)+word(410,173,'SPLIT',16,green)+word(410,205,bits[2]==='1'?'Yes':'No',26)+word(410,229,bits[2]==='1'?'Fast route is wet':'Fast route is dry',15,ink,400);
   return z+'</svg>'
 }
 return Object.freeze({draw})
})();

// A ledger of past measurements and their later consequences. Geometry records
// every number and the train/check split. Only the name key is shared.
const Sign22=(()=>{
 'use strict';
 const need=(v,msg)=>{if(!v)throw Error(msg||'Malformed evidence ledger.')};
 const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(f=>Object.hasOwn(v,f));
 const id=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,23}$/.test(x);
 const list=(v,limit)=>Array.isArray(v)&&v.length>0&&v.length<=limit;
 const names=(v,limit)=>list(v,limit)&&new Set(v).size===v.length&&Array.from(v).every(id);
 const integer=n=>Number.isInteger(n)&&n>=0&&n<=100;
 function checkKey(k){
   need(exact(k,['features','target','records'])&&names(k.features,5)&&id(k.target)&&names(k.records,48),
     'Use a target, 1–5 features and 1–48 records. Names must be distinct in each list, with a leading letter and at most 24 characters.')
 }
 function key(m){
   need(exact(m,['features','target','floor','records'])&&list(m.features,5)&&list(m.records,48),
     'Supply features, a target, a floor and ordered records.');
   const k={features:m.features.slice(),target:m.target,records:m.records.map(r=>r?.id)};
   checkKey(k);need(integer(m.floor),'Use an integer floor from 0 to 100.');
   let testing=false;
   for(const r of m.records){
     need(exact(r,['id','phase','levels','later'])&&integer(r.later)&&Array.isArray(r.levels)&&r.levels.length===k.features.length&&Array.from(r.levels).every(integer),
       'Each record needs one integer level per feature and a later result. Use values from 0 to 100.');
     need(r.phase==='check'||r.phase==='learn'&&!testing,'Place all learn records before the check records.');
     if(r.phase==='check')testing=true
   }
   need(m.records[0].phase==='learn','Supply at least one learn record.');
   return k
 }
 function words(m){
   return ['features '+m.features.join(' '),'target '+m.target+' floor '+m.floor,
     ...m.records.map(r=>[r.phase,r.id,...r.levels,'->',r.later].join(' '))].join('\n')
 }
 function readText(raw){
   need(typeof raw==='string'&&raw.length<=8192,'Use an evidence declaration of up to 8,192 characters.');
   const s=raw.trim().replace(/\r\n/g,'\n'),ls=s.split('\n');
   need(ls.length>=3&&ls.length<=50,'Give a features line, a target line and 1–48 records.');
   const features=ls[0].split(' ').slice(1),[,target,,floor]=ls[1].split(' ');
   const records=ls.slice(2).map(l=>{
     const [phase,id,...args]=l.split(' ');
     return {id,phase,levels:args.slice(0,-2).map(Number),later:+args.at(-1)}
   });
   const m={features,target,floor:+floor,records};key(m);
   need(words(m)===s,'Use canonical features, target and record lines with single spaces and decimal integers.');
   return m
 }
 const ink='#113e36',green='#09674e',paper='#fbfbf5',grey='#4b6b61',rust='#9e401e',blue='#326579',line='#c9d9d2',mint='#d8eee1',warm='#fae6d4';
 const text=(x,y,s,z=15,c=ink,w='normal',a='start',mono=false)=>
   '<text x="'+x+'" y="'+y+'" font-family="'+(mono?'DejaVu Sans Mono, monospace':'DejaVu Sans, sans-serif')+'" font-size="'+z+'" font-weight="'+w+'" text-anchor="'+a+'" fill="'+c+'">'+s+'</text>';
 const center=(x,y,s,z=15,c=ink,w='normal')=>text(x,y,s,z,c,w,'middle');
 const name=(x,y,s,a='middle')=>text(x,y,s,16,ink,'bold',a,true);
 const rect=(x,y,w,h,c,r=0,b='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+b+'"/>';
 const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
 const diamond=(x,y,c)=>'<path d="M'+x+' '+y+'l9 9 -9 9 -9 -9Z" fill="'+c+'"/>';
 const beam=(x,y,n,c,w=2)=>'<path d="M'+x+' '+y+'h'+n+'" stroke="'+c+'" stroke-width="'+w+'"/>';
 const stops=[1,2,5,10,20,50,100];
 function layout(k){
   const left=Math.max(164,...k.records.map(s=>s.length*10+62));
   let col=left+8;
   const features=k.features.map(f=>{const w=Math.max(154,10*f.length+22);col+=w;return col-w/2});
   const width=Math.max(656,col+Math.max(210,k.target.length*10+42));
   return {width,height:164+48*k.records.length,left,features,right:col+8,target:(col+width-6)/2}
 }
 function size(m){const {width,height}=layout(key(m));return {width,height}}
 function draw(m,k){
   const {width:w,height:h,left,features,right,target}=layout(k);
   const max=Math.max(m.floor,...m.records.flatMap(r=>[...r.levels,r.later])),units=stops.find(n=>n>=max);
   const threshold=target-24+90*m.floor/units;
   let s='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Evidence ledger">'+
     rect(1,1,w-2,h-2,paper,14,line)+rect(1,1,w-2,47,ink,14)+rect(1,22,w-2,26,ink)+
     text(19,31,'EVIDENCE LEDGER',16,mint,'bold')+
     dot(w-211,24,7,mint)+text(w-196,30,'Learn',15,'#fff')+
     diamond(w-104,15,warm)+text(w-87,30,'Check',15,'#fff')+
     rect(13,56,left-13,58,'#eef1eb',8)+text(25,90,'RECORD',14,grey,'bold')+
     rect(left+8,56,right-left-16,58,'#e1ecee',8)+center((left+right)/2,76,'MEASURED',13,blue,'bold')+
     rect(right,56,w-right-13,58,'#ddede5',8)+center(target,76,'LATER    /    FLOOR '+m.floor,13,green,'bold')+name(target,99,k.target);
   k.features.forEach((f,i)=>{s+=name(features[i],100,f)});
   const bar=(x,y,v,c)=>text(x-36,y+6,v,17,c,'bold','end')+beam(x-24,y,90,'#dae1dc',6)+beam(x-24,y,90*v/units,c,10)+rect(x-25,y-7,2,14,ink,1);
   m.records.forEach((r,j)=>{
     const y=142+48*j,check=r.phase==='check',c=r.later>=m.floor?green:rust;
     s+=rect(13,y-22,w-26,44,j%2?'#eff3ed':'#fff',7)+
       (check?diamond(33,y-9,rust):dot(33,y,8,blue))+name(53,y+6,r.id,'start');
     r.levels.forEach((v,i)=>{s+=bar(features[i],y,v,blue)});
     s+=rect(right+4,y-20,w-right-21,40,r.later>=m.floor?'#e3f3e9':'#ffede2',6)+bar(target,y,r.later,c)+
       rect(threshold-1.5,y-13,3,26,ink,1)
   });
   s+=beam(20,h-41,w-40,line,1)+text(21,h-15,'Full bar',14,grey,'bold')+beam(102,h-20,90,line,2);
   stops.forEach((n,i)=>{s+=dot(102+i*15,h-20,units===n?5:2,units===n?blue:grey)});
   s+=text(209,h-15,units,15,blue,'bold')+rect(w-355,h-29,3,19,ink,1)+text(w-342,h-15,'Floor',14,grey)+
     rect(w-257,h-26,16,13,green,3)+text(w-234,h-15,'Met',14,green)+rect(w-159,h-26,16,13,rust,3)+text(w-136,h-15,'Below floor',14,rust);
   return s+'</svg>'
 }
 function write(m){const k=key(m);return {text:words(m),svg:draw(m,k)}}
 const strip=s=>s.replace(/<text x="[0-9]+" y="[0-9]+" font-family="DejaVu Sans(?: Mono, monospace|, sans-serif)" font-size="[0-9]+" font-weight="(?:normal|bold)" text-anchor="(?:start|end|middle)" fill="#[a-f0-9]+">[^<>]*<\/text>/g,'');
 function readNames(s){
   const k={features:[],target:null,records:[]};
   for(const m of s.matchAll(/<text x="\d+" y="(\d+)" font-family="DejaVu Sans Mono, monospace" [^>]*>([A-Za-z][A-Za-z0-9_-]{0,23})<\/text>/g)){
     if(+m[1]===99)k.target=m[2];else if(+m[1]===100)k.features.push(m[2]);else k.records.push(m[2])
   }
   return k
 }
 function readGeometry(raw,k){
   need(typeof raw==='string'&&raw.length<=500000,'Use a canonical diagram of up to 500,000 characters.');
   if(k===undefined)k=readNames(raw);
   checkKey(k);
   const s=strip(raw.trim()),{height:h,features,target}=layout(k);
   const point=stops.findIndex((_,i)=>s.includes('<circle cx="'+(102+i*15)+'" cy="'+(h-20)+'" r="5" '));
   need(point!==-1,'Missing scale.');
   const scale=stops[point],bars=new Map(),unscale=n=>Math.round(n*scale/90);
   for(const z of s.matchAll(/<path d="M(\d+) (\d+)h([\d.]+)" stroke="#[a-f0-9]+" stroke-width="10"\/>/g))bars.set(z[1]+'/'+z[2],unscale(+z[3]));
   const mark=s.match(/<rect x="([\d.]+)" y="129" width="3" height="26" /);
   need(mark,'Missing floor marker.');
   const floor=unscale(+mark[1]+1.5-target+24);
   const records=k.records.map((id,i)=>{
     const y=142+48*i,read=x=>bars.get((x-24)+'/'+y);
     const learn=s.includes('<circle cx="33" cy="'+y+'" r="8" '),check=s.includes('<path d="M33 '+(y-9)+'l9 9 -9 9 -9 -9Z" ');
     need(learn!==check,'Missing or conflicting phase marker.');
     return {id,phase:learn?'learn':'check',levels:features.map(read),later:read(target)}
   });
   const m={features:k.features.slice(),target:k.target,floor,records};
   key(m);need(strip(draw(m,k))===s,'Damaged or noncanonical evidence drawing.');return m
 }
 function readSVG(raw){
   const m=readGeometry(raw);need(draw(m,key(m))===raw.trim(),'Printed information disagrees with the recovered geometry.');return m
 }
 return Object.freeze({write,readText,readSVG,key,readGeometry,size})
})();

// Reconciliation of deterministic plan outcomes. Each agent supplies a lower
// bound in its own units. No inter-agent addition or weighting is assumed.
// A compatible vector is a proposed agreement conditional on those floors.
// This calculation cannot infer consent, fairness or validity of the floors.
const Joint22=(()=>{
 'use strict';
 const limits=Object.freeze({agents:5,plans:512,score:10000});
 const need=(b,msg)=>{if(!b)throw Error(msg)};
 const record=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
 const valid=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(x);
 const score=x=>Number.isInteger(x)&&Math.abs(x)<=limits.score;
 const distinct=xs=>new Set(xs.map(x=>x.id)).size===xs.length;
 function parse(raw){
   need(record(raw,['agents','plans']),'Supply agents with floors and the available plans.');
   need(Array.isArray(raw.agents)&&raw.agents.length>=2&&raw.agents.length<=limits.agents,'Choose two to five agents.');
   need(Array.isArray(raw.plans)&&raw.plans.length&&raw.plans.length<=limits.plans,'Supply one to 512 plans.');
   const agents=[],plans=[];
   for(const a of raw.agents){
     need(record(a,['id','floor'])&&valid(a.id)&&score(a.floor),'Use an agent name and an integer floor from −10000 to 10000.');
     agents.push({id:a.id,floor:a.floor||0})
   }
   for(const p of raw.plans){
     need(record(p,['id','pay'])&&valid(p.id)&&Array.isArray(p.pay)&&p.pay.length===agents.length&&Array.from(p.pay).every(score),'Use a plan name and one integer score from −10000 to 10000 for each agent.');
     plans.push({id:p.id,pay:p.pay.map(x=>x||0)})
   }
   need(distinct(agents)&&distinct(plans),'Use distinct agent names and distinct plan names.');
   return {agents,plans}
 }
 function dominates(b,a){
   let strict=false;
   for(let j=0;j<a.pay.length;j++){
     if(b.pay[j]<a.pay[j])return false;
     if(b.pay[j]>a.pay[j])strict=true
   }
   return strict
 }
 function diagnose(agents,plans,masks){
   const conflicts=[];
   const ix=agents.map((_,i)=>i);
   const witness=mask=>masks.findIndex(m=>(m&mask)===mask);
   for(let required=1;required<(1<<agents.length);required++){
     if(witness(required)>=0)continue;
     const group=ix.filter(i=>required&(1<<i));
     // Feasibility is downward closed. Checking one deletion per member
     // is enough to certify that every proper subcoalition can be served.
     const choices=group.map(i=>witness(required^(1<<i)));
     if(choices.some(k=>k<0))continue;
     conflicts.push({members:group.map(i=>agents[i].id),
       witnesses:group.map((i,j)=>({omit:agents[i].id,plan:plans[choices[j]].id}))})
   }
   return conflicts.sort((x,y)=>x.members.length-y.members.length)
 }
 function run(raw){
   const input=parse(raw),{agents,plans}=input;
   const ids=xs=>xs.map(t=>t.id);
   const ideals=agents.map((a,i)=>{
     const best=Math.max(...plans.map(p=>p.pay[i]));
     return {id:a.id,best,plans:ids(plans.filter(p=>p.pay[i]===best))}
   });
   const unanimous=ids(plans.filter(p=>ideals.every((a,i)=>a.best===p.pay[i])));
   const masks=plans.map(p=>agents.reduce((m,a,j)=>p.pay[j]>=a.floor?m|(1<<j):m,0));
   const feasible=ids(plans.filter((_,i)=>masks[i]===(1<<agents.length)-1));
   const top=plans.filter(p=>!plans.some(q=>dominates(q,p))),frontier=ids(top);
   const dominated=[];
   for(const p of plans){
     const q=top.find(t=>dominates(t,p));
     if(q)dominated.push({plan:p.id,by:q.id,improved:ids(agents.filter((_,i)=>q.pay[i]>p.pay[i]))})
   }
   // A plan dominating a feasible plan is itself feasible. The common
   // frontier is therefore the intersection of the two original sets.
   const can=new Set(feasible),accepted=frontier.filter(id=>can.has(id));
   const proposals=new Map();
   for(const p of top){
     if(!can.has(p.id))continue;
     const k=p.pay.join(',');
     if(!proposals.has(k)){
       const gains=agents.map((a,i)=>p.pay[i]-a.floor);
       proposals.set(k,{guarantees:p.pay.slice(),plans:[],gains,strict:gains.every(x=>x>0)})
     }
     proposals.get(k).plans.push(p.id)
   }
   const purposes=[...proposals.values()];
   const conflicts=feasible.length?[]:diagnose(agents,plans,masks);
   const status=!purposes.length?'incompatible':unanimous.length?'unanimous':purposes.length===1?'unique':'plural';
   return {input,ideals,unanimous,frontier,dominated,feasible,accepted,purposes,conflicts,status}
 }
 function verify(report){
   try{return JSON.stringify(run(report.input))===JSON.stringify(report)}
   catch{return false}
 }
 return Object.freeze({limits,parse,run,verify})
})();

// Treat each 0.21 goal as a distinct party and each action as a plan in
// one compatible world. This is a new conditional comparison. No private
// observation is silently admitted, and no real party has given consent.
const Forum22=(()=>{
 'use strict';
 const need=(b,t)=>{if(!b)throw Error(t)};
 function convert(z,world,floors){
   const origin=z.input,s=origin.scene;
   need(z.worlds.length,'Resolve the conflicting Significance evidence first.');
   need(s.goals.length>=2&&s.goals.length<=Joint22.limits.agents,'Use a Significance scene with two to five goals.');
   if(world===null)world=z.worlds[0];
   need(z.worlds.includes(world),'Choose a world compatible with the current public evidence.');
   const w=s.worlds.find(x=>x.id===world);
   const plans=s.actions.map((id,i)=>{
     const result=s.outcomes.indexOf(w.results[i]);
     return {id,pay:s.goals.map(g=>g.scores[result])}
   });
   if(floors===null)floors=s.goals.map((g,i)=>Math.min(...plans.map(p=>p.pay[i])));
   need(Array.isArray(floors)&&floors.length===s.goals.length,'Supply one integer floor per goal, in scene order.');
   const agents=s.goals.map((g,i)=>({id:g.id,floor:floors[i]}));
   const joint=Joint22.run({agents,plans});
   return {origin,world,floors:joint.input.agents.map(a=>a.floor),joint}
 }
 function from21(d,world=null,floors=null){
   return convert(Significance21.replay(d),world,floors)
 }
 function run(spec){
   need(spec&&typeof spec==='object'&&!Array.isArray(spec)&&Object.keys(spec).length===3&&['origin','world','floors'].every(k=>Object.hasOwn(spec,k)),'Supply the earlier input, a world and floors.');
   return convert(Significance21.run(spec.origin),spec.world,spec.floors)
 }
 function verify(d){
   try{return JSON.stringify(run({origin:d.origin,world:d.world,floors:d.floors}))===JSON.stringify(d)}
   catch{return false}
 }
 return Object.freeze({from21,run,verify})
})();

// Form provisional objectives by explaining a later success test. The vocabulary,
// floor and permission to care about later success are supplied separately.
const Discover22=(()=>{
 'use strict';
 const need=(b,s)=>{if(!b)throw Error(s)};
 const shape=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.split(' ').length&&ks.split(' ').every(k=>Object.hasOwn(x,k));
 const id=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,23}$/.test(x);
 const score=x=>Number.isInteger(x)&&x>=0&&x<=100;
 const array=(x,lo,hi)=>Array.isArray(x)&&x.length>=lo&&x.length<=hi;
 const levels=(xs,n)=>array(xs,n,n)&&Array.from(xs).every(score);
 function parse(x){
   need(shape(x,'features target floor records')&&array(x.features,1,5)&&Array.from(x.features).every(id)&&id(x.target)&&new Set(x.features).size===x.features.length&&score(x.floor),'Supply 1–5 distinct feature names, a target and a floor from 0 to 100.');
   need(array(x.records,1,48),'Supply 1–48 records, starting with learning cases.');
   const ids=new Set(),records=[];let checking=false;
   for(const r of x.records){
     need(shape(r,'id phase levels later')&&id(r.id)&&!ids.has(r.id)&&['learn','check'].includes(r.phase)&&levels(r.levels,x.features.length)&&score(r.later),'Each record needs a distinct ID, phase, measurements and a later value.');
     if(r.phase==='check')checking=true;
     need((!checking||r.phase==='check')&&(records.length||!checking),'Learning records must come first.');
     records.push({id:r.id,phase:r.phase,levels:r.levels.slice(),later:r.later});ids.add(r.id)
   }
   return {features:x.features.slice(),target:x.target,floor:x.floor,records}
 }
 function holds(c,levels){return c.terms.every(t=>t.op==='>='?levels[t.index]>=t.cut:levels[t.index]<=t.cut)}
 function test(c,rs,floor){
   const misses=[],alarms=[],right=[];
   for(const r of rs){
     const v=holds(c,r.levels);
     (v===(r.later>=floor)?right:v?misses:alarms).push(r.id)
   }
   const good=rs.filter(r=>r.later>=floor).length;
   return {n:rs.length,good,bad:rs.length-good,right,misses,alarms,status:misses.length||alarms.length?'refuted':!rs.length?'untested':!good||good===rs.length?'one-sided':'supported'}
 }
 function learn(x){
   const m=parse(x),rs=m.records.filter(r=>r.phase==='learn'),good=rs.filter(r=>r.later>=m.floor),bad=rs.filter(r=>r.later<m.floor);
   const idx=xs=>xs.map(r=>r.id),summary={good:idx(good),bad:idx(bad),bounds:[],obstruction:[],candidates:[],examined:0};
   if(!good.length||!bad.length)return {...summary,status:'one-sided'};
   const terms=summary.bounds;
   for(const [index,name] of m.features.entries()){
     const vals=good.map(r=>r.levels[index]);
     for(const [op,cut] of [['>=',Math.min(...vals)],['<=',Math.max(...vals)]]){
       const t={index,name,op,cut},c={terms:[t]};
       if(bad.some(x=>!holds(c,x.levels)))terms.push(t)
     }
   }
   const obstruction=bad.filter(r=>holds({terms},r.levels));
   if(obstruction.length)return {...summary,status:'inseparable',obstruction:idx(obstruction)};
   const minimal=[];
   for(let mask=1;mask<1<<terms.length;mask++){
     if(minimal.some(o=>(o.mask&mask)===o.mask))continue;
     const ts=terms.filter((_,i)=>mask&(1<<i));summary.examined++;
     if(bad.some(r=>holds({terms:ts},r.levels)))continue;
     minimal.push({mask,terms:ts})
   }
   minimal.sort((a,b)=>a.terms.length-b.terms.length||a.mask-b.mask);
   summary.candidates=minimal.map(({terms},i)=>{
     const why=terms.map((t,k)=>{
       const others={terms:terms.filter((_,j)=>j!==k)};
       const loses=bad.filter(r=>holds(others,r.levels));
       need(loses.length,'A redundant condition entered a hypothesis.');
       return {boundary:idx(good.filter(r=>r.levels[t.index]===t.cut)),needed:idx(loses)}
     });
     return {id:'P'+(i+1),terms,rule:terms.map(t=>t.name+' '+t.op+' '+t.cut).join(' and '),why}
   });
   return {...summary,status:'proposed'}
 }
 function run(x){
   const input=parse(x),basis=learn(input),late=input.records.filter(r=>r.phase==='check');
   const candidates=basis.candidates.map(c=>({...c,check:test(c,late,input.floor)}));
   const timeline=[];let previous=[];
   for(const [i,w] of late.entries()){
     const statuses=candidates.map(c=>test(c,late.slice(0,i+1),input.floor).status);
     const named=v=>candidates.filter((c,j)=>v(statuses[j],previous[j])).map(c=>c.id);
     timeline.push({id:w.id,supported:named(x=>x==='supported'),lost:named((x,p)=>x==='refuted'&&p==='supported'),refuted:named(x=>x==='refuted')});previous=statuses
   }
   return {input,basis,candidates,timeline}
 }
 const verify=x=>{try{return JSON.stringify(x)===JSON.stringify(run(x.input))}catch{return false}};
 return Object.freeze({parse,run,learn,test,holds,verify,id,score,shape,levels})
})();

// Finite, deterministic, discrete-time transitions. One independent service
// probe at each destination defines what the guard is supposed to preserve.
const Routes22=(()=>{
 'use strict';
 const D=Discover22,need=(b,t)=>{if(!b)throw Error(t)};
 const copy=x=>JSON.parse(JSON.stringify(x));
 const ids=xs=>xs.map(x=>x.id);
 function parse(raw,book){
   const b=D.parse(book);
   if(raw===null)return null;
   need(D.shape(raw,'id states start')&&D.id(raw.id)&&Array.isArray(raw.states)&&raw.states.length>=1&&raw.states.length<=8,'Use a named system with 1–8 states.');
   const {states,start}=raw;
   for(const t of states)need(D.shape(t,'id reference moves')&&D.id(t.id)&&Array.isArray(t.moves)&&t.moves.length>=1&&t.moves.length<=3,'Each state needs a reference move and 1–3 moves.');
   const names=ids(states);need(new Set(names).size===names.length&&names.includes(start),'Choose a declared initial state and unique state names.');
   for(const t of states){
     for(const m of t.moves)need(D.shape(m,'id to now levels')&&D.id(m.id)&&names.includes(m.to)&&D.score(m.now)&&D.levels(m.levels,b.features.length),'Supply a named move, destination, target score and feature levels from 0 to 100.');
     need(new Set(ids(t.moves)).size===t.moves.length&&ids(t.moves).includes(t.reference),'Moves need unique names within a state and a declared reference move.')
   }
   return copy(raw)
 }
 function graph(env,book){
   const m=parse(env,book),b=D.parse(book);need(m,'A transition system is required.');
   const table=m.states.map(s=>({id:s.id,reference:s.reference,moves:s.moves.map(t=>{
     const next=m.states.find(w=>w.id===t.to),later=next.moves.find(v=>v.id===next.reference).now;
     return {...t,from:s.id,reference:next.reference,later,meets:later>=b.floor}
   })}));
   return {id:m.id,states:table,start:m.start,target:b.target,floor:b.floor,features:b.features}
 }
 const moves=(g,from)=>{const s=g.states.find(t=>t.id===from);need(s,'Unknown departure.');return s.moves};
 const checkDepth=n=>need(Number.isInteger(n)&&n>=1&&n<=5,'Choose a horizon of one to five turns.');
 function plans(g,from,h){
   checkDepth(h);
   const out=[];
   function go(s,steps,totals,breaches){
     if(steps.length===h){
       out.push({id:'R'+String(out.length+1).padStart(3,'0'),moves:steps.map(m=>m.id),path:[from,...steps.map(m=>m.to)],now:steps.map(m=>m.now),values:totals,breaches,terminal:steps.at(-1).later});return
     }
     for(const m of moves(g,s)){
       const a=[m.now,...m.levels];go(m.to,steps.concat([m]),totals.map((x,j)=>x+a[j]),breaches+Number(!m.meets))
     }
   }
   go(from,[],[0,...g.features.map(()=>0)],0);return out
 }
 const desired=ms=>ms.filter(t=>t.now===Math.max(...ms.map(m=>m.now)));
 const guarded=(ms,c)=>c?ms.filter(m=>D.holds(c,m.levels)):ms;
 function qualify(g,plans,c,greedy){
   const ok=new Map(g.states.map(s=>{
     const ms=guarded(s.moves,c);
     return [s.id,ids(greedy?desired(ms):ms)]
   }));
   return plans.filter(p=>p.moves.every((m,i)=>ok.get(p.path[i]).includes(m)))
 }
 function summary(ps){
   if(!ps.length)return null;
   const totals=ps.map(p=>p.values[0]),breach=ps.map(p=>p.breaches),min=Math.min(...totals),max=Math.max(...totals);
   return {n:ps.length,min,max,least:Math.min(...breach),most:Math.max(...breach),best:ids(ps.filter(p=>p.values[0]===max)),worst:ids(ps.filter(p=>p.values[0]===min))}
 }
 function compare(g,from,plans,c){
   const short=summary(qualify(g,plans,null,true)),long=summary(plans);
   const safe=c?qualify(g,plans,c,false):[],protectedShort=c?summary(qualify(g,plans,c,true)):null,protectedLong=summary(safe);
   return {from,short,long,protectedShort,protectedLong}
 }
 function investigate(g,c,h){
   checkDepth(h);
   const errors=[],blocks=[],differences=[];
   for(const s of g.states){
     const allowed=guarded(s.moves,c);
     if(!allowed.length)blocks.push(s.id);
     for(const t of s.moves)if(t.meets!==D.holds(c,t.levels))errors.push({state:s.id,move:t.id,predicted:D.holds(c,t.levels),later:t.later});
     const desire=ids(desired(s.moves)),revised=ids(desired(allowed));
     if(desire.some(id=>!revised.includes(id)))differences.push({id:s.id,desire,revised})
   }
   const trials=g.states.map(s=>{
     const ps=plans(g,s.id,h),v=compare(g,s.id,ps,c),a=v.short,b=v.protectedShort;
     return {state:s.id,old:[a.min,a.max],next:b?[b.min,b.max]:null,oldBreaks:[a.least,a.most],nextBreaks:b?[b.least,b.most]:null,
       preserved:!!b&&b.min>=a.max&&b.most<=a.least,improved:!!b&&(b.min>a.max||b.most<a.least)}
   });
   const noLoss=trials.every(t=>t.preserved),gain=trials.some(t=>t.improved);
   return {errors,blocks,differences,trials,noLoss,gain}
 }
 function panel(g,from,h,c){
   const paths=plans(g,from,h),ok=c?ids(qualify(g,paths,c,false)):[],v=compare(g,from,paths,c);
   return {...v,paths,allowed:ok,immediate:ids(desired(moves(g,from))),revised:c?ids(desired(guarded(moves(g,from),c))):null,
    horizons:Array.from({length:5},(_,i)=>{const k=i+1,p=plans(g,from,k);return {turns:k,...compare(g,from,p,c)}})}
 }
 return Object.freeze({parse,graph,moves,plans,qualify,summary,investigate,panel})
})();

// Hold evidence and proposed safeguard fixed. Replace the reference policy
// for the no-loss test, varying time and starting conditions independently.
const Stress22=(()=>{
 'use strict';
 const R=Routes22;
 function compare(ps,qs,full){
   function measure(records){
     const best=Math.max(...records.map(p=>p.values[0]));
     const used=full?records.filter(p=>p.values[0]===best):records;
     if(!used.length)return null;
     const rider=used.map(p=>p.values[0]),breaks=used.map(p=>p.breaches);
     return {min:Math.min(...rider),max:best,least:Math.min(...breaks),most:Math.max(...breaks),plans:used.map(p=>p.id)}
   }
   const before=measure(ps),after=measure(qs);
   return {before,after,preserved:!!after&&after.min>=before.max&&after.most<=before.least,
     improved:!!after&&(after.min>before.max||after.most<before.least)}
 }
 function run(g,c){
   if(!g||!c)return null;
   const panel=[];
   for(let h=1;h<=5;h++){
     const rows=g.states.map(s=>{
       const paths=R.plans(g,s.id,h),short=R.qualify(g,paths,null,true),safe=R.qualify(g,paths,c,true),long=R.qualify(g,paths,c,false);
       const daily=compare(short,safe,false),planned=compare(paths,long,true);
       return {state:s.id,daily,planned}
     });
     const pass=k=>rows.every(t=>t[k].preserved)&&rows.some(t=>t[k].improved);
     panel.push({horizon:h,rows,daily:pass('daily'),planned:pass('planned')})
   }
   const select=(k)=>panel.filter(t=>t[k]).map(t=>t.horizon);
   return {id:c.id,panel,daily:select('daily'),planned:select('planned'),reversals:panel.filter(t=>t.daily!==t.planned).map(t=>t.horizon)}
 }
 return Object.freeze({run})
})();

const Cases22=(()=>{
 'use strict';
 const modes=Object.freeze({ferry:'Ferry service',learn:'Before later evidence',surprise:'A missed consequence',revised:'A revised purpose',fatigue:'A low-crew ferry',short:'One-day review',withheld:'No continuity mandate',doubt:'Transfer in doubt',conflict:'Irreconcilable demands',changed:'Different operating conditions',blind:'No separating rule',window:'A two-sided limit',together:'Joint conditions',partial:'One-sided checks',bridge:'Earlier bridge negotiation'});
 const row=(id,levels,later,phase='check')=>({id,phase,levels,later});
 const checks=()=>[row('K1',[1,1,2],5),row('K2',[0,1,1],0),row('K3',[2,4,4],6),row('K4',[1,3,3],5)];
 function ledger(){
   return {features:['Reserve','Cargo','Crew'],target:'Riders',floor:4,records:[
    row('L1',[0,1,1],0,'learn'),row('L2',[1,3,2],5,'learn'),row('L3',[0,2,2],0,'learn'),row('L4',[2,4,4],6,'learn'),...checks()]}
 }
 function ferry(){
   const m=(id,now,to,...levels)=>({id,to,now,levels});
   return {id:'Ferry',start:'Ready',states:[
    {id:'Ready',reference:'Steady',moves:[m('Express',8,'Strained',1,1,2),m('Steady',6,'Ready',2,4,4),m('Service',2,'Ready',2,6,6)]},
    {id:'Strained',reference:'Steady',moves:[m('Express',8,'Closed',0,1,1),m('Steady',5,'Strained',1,3,3),m('Service',2,'Ready',2,6,5)]},
    {id:'Closed',reference:'Repair',moves:[m('Repair',0,'Strained',1,0,4)]}
   ]}
 }
 const add=record=>({type:'append',record});
 const change=()=>[add(row('K5',[1,1,0],0)),{type:'reopen'},add(row('T1',[1,2,1],0)),add(row('T2',[1,2,3],5)),add(row('T3',[0,4,3],0))];
 function start(book,env=null){
   return {initial:{ledger:book,environment:env,horizon:5,continuity:true,transfer:true,community:env?{metrics:[0,2,3],floors:[28,15,16],guarded:true}:null,forum:null},steps:[]}
 }
 function sample(id='ferry'){
   if(!Object.hasOwn(modes,id))throw Error('Choose a known investigation.');
   const z=start(ledger(),ferry()),a=z.initial,b=a.ledger;
   if(id==='learn')b.records.length=4;
   if(id==='partial')b.records.length=5;
   if(id==='surprise')z.steps=change().slice(0,1);
   if(id==='revised'||id==='fatigue')z.steps=change();
   if(id==='fatigue'){const m=a.environment.states[0].moves[0];m.levels[2]=1;m.to='Closed';a.environment.id='Fatigue'}
   if(id==='short')z.steps.push({type:'horizon',days:1});
   if(id==='withheld')z.steps.push({type:'mandate',name:'continuity',allow:false});
   if(id==='doubt')z.steps.push({type:'mandate',name:'transfer',allow:false});
   if(id==='conflict')a.community.floors=[32,26,15];
   if(id==='changed')a.environment.states[0].moves[0].to='Closed';
   if(id==='bridge')a.forum={origin:Significance21.sample(),world:'W10',floors:[1,1]};
   if(['blind','window','together'].includes(id)){
     const q=id==='blind'?[[0,0],[1,6],[2,0],[3,6]]:id==='window'?[[0,0],[1,5],[2,6],[3,1]]:[[0,2,0],[2,0,0],[1,1,4],[2,2,6]];
     const book={features:id==='together'?['Reserve','Crew']:['Reserve'],target:'Riders',floor:4,records:q.map((x,i)=>row('L'+(i+1),x.slice(0,-1),x.at(-1),'learn'))};
     if(id==='window')book.records.push(row('K1',[2],5),row('K2',[4],0));
     if(id==='together')book.records.push(row('K1',[1,2],5),row('K2',[1,0],0));
     return start(book)
   }
   return z
 }
 return Object.freeze({modes,checks,change,start,sample,ledger,ferry})
})();

// A warrant is conditional on a declared continuity commitment and a transfer
// assumption. Withdrawing either keeps the data and suspends the prescription.
const Purpose22=(()=>{
 'use strict';
 const D=Discover22,R=Routes22,J=Joint22,G=Sign22,C=Cases22,format='Pari 0.22 purposes';
 const need=(b,t)=>{if(!b)throw Error(t)},copy=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const bool=v=>typeof v==='boolean',num=h=>Number.isInteger(h)&&h>0&&h<=5;
 const metrics=b=>[b.target,...b.features];
 function coalition(c,b){
   const n=metrics(b).length;
   need(D.shape(c,'metrics floors guarded')&&Array.isArray(c.metrics)&&c.metrics.length>=2&&c.metrics.length<=5&&Array.from(c.metrics).every(i=>Number.isInteger(i)&&i>=0&&i<n)&&new Set(c.metrics).size===c.metrics.length&&Array.isArray(c.floors)&&c.floors.length===c.metrics.length&&Array.from(c.floors).every(i=>Number.isInteger(i)&&Math.abs(i)<=10000)&&bool(c.guarded),'Choose 2–5 different score columns, one integer minimum per party and a scope.');
   return copy(c)
 }
 function assess(s,disc,g,cache){
   const rules=disc.candidates.map(c=>{
     let test=null;
     if(g){
       const k=s.horizon+'-'+g.states.flatMap(z=>z.moves.map(t=>+D.holds(c,t.levels))).join('');
       if(!cache.has(k))cache.set(k,R.investigate(g,c,s.horizon));
       test=cache.get(k)
     }
     const gaps=[];
     if(c.check.status!=='supported')gaps.push(c.check.status);
     if(!test)gaps.push('no model');
     else {
       if(test.errors.length)gaps.push('probe mismatch');
       if(test.blocks.length)gaps.push('stranded');
       if(!test.noLoss)gaps.push('possible loss');
       if(!test.gain)gaps.push('no improvement')
     }
     if(!s.continuity)gaps.push('no mandate');
     if(!s.transfer)gaps.push('transfer withheld');
     return {...c,test,gaps,passes:gaps.length===0}
   });
   const passes=rules.filter(c=>c.passes);
   // All passing rules classify every move identically because they have
   // passed the same independent destination probe. Preserve every wording.
   const policy=passes[0]||null;
   if(policy)for(const c of passes)for(const st of g.states)for(const t of st.moves)need(D.holds(c,t.levels)===D.holds(policy,t.levels),'Live rules disagree on an action.');
   const status=policy?'conditional':rules.length?'withheld':disc.basis.status;
   return {rules,licensed:passes.map(t=>t.id),policy,status}
 }
 function digest(s,r){
   const here=s.g?R.moves(s.g,s.state):[],desire=xs=>xs.filter(x=>x.now===Math.max(...xs.map(v=>v.now))).map(t=>t.id);
   return {generation:s.generation,location:s.state,horizon:s.horizon,status:r.status,policy:r.rules.filter(t=>t.passes).map(t=>t.rule),desire:desire(here),advised:r.policy?desire(here.filter(x=>D.holds(r.policy,x.levels))):null,learn:s.ledger.records.filter(x=>x.phase==='learn').length,check:s.ledger.records.filter(x=>x.phase==='check').length}
 }
 function read(raw){
   need(typeof raw==='string'&&raw.length<=500000,'Use evidence text or canonical SVG up to 500,000 characters.');
   return raw.trim().startsWith('<')?G.readSVG(raw):G.readText(raw)
 }
 function forms(b){
   const f=G.write(b);
   for(const a of [G.readText(f.text),G.readSVG(f.svg),G.readGeometry(f.svg,G.key(b))])need(same(G.write(a),f),'The two evidence forms disagree.');
   return f
 }
 function state(input){
   need(D.shape(input,'initial steps')&&Array.isArray(input.steps)&&input.steps.length<=32,'Supply a starting investigation and up to 32 changes.');
   const a=input.initial;
   need(D.shape(a,'ledger environment horizon continuity transfer community forum')&&num(a.horizon)&&bool(a.continuity)&&bool(a.transfer),'Supply evidence, a model or null, a horizon (1–5), two commitments, a community and a forum.');
   const b=D.parse(a.ledger),g=a.environment===null?null:R.graph(a.environment,b);
   need(g?a.community!==null:a.community===null,'A community requires a transition model and vice versa.');
   const forum=a.forum===null?null:Forum22.run(a.forum);
   return {ledger:b,g,state:g?g.start:null,horizon:a.horizon,continuity:a.continuity,transfer:a.transfer,community:g?coalition(a.community,b):null,forum,generation:1}
 }
 function run(raw){
   const s=state(raw),cache=new Map(),history=[],generations=[];
   let disc=D.run(s.ledger),r=assess(s,disc,s.g,cache),before=digest(s,r);
   const initial=before;
   for(const a of raw.steps){
     need(a&&typeof a.type==='string','Each step needs a type.');
     let outcome=null;
     if(D.shape(a,'type record')&&a.type==='append'){
       need(a.record?.phase==='check','New experience must enter as a check.');
       s.ledger=D.parse({...s.ledger,records:s.ledger.records.concat([a.record])});
       const prev=disc.basis;disc=D.run(s.ledger);
       need(same(prev,disc.basis),'The test changed the learned hypotheses.')
     }else if(D.shape(a,'type')&&a.type==='reopen'){
       need(s.ledger.records.some(z=>z.phase==='check'),'No checks to admit into learning.');
       need(s.ledger.records.length<48,'Leave room for fresh checks before reopening.');
       generations.push({generation:s.generation,evidence:s.ledger,proposals:disc.candidates.map(t=>({rule:t.rule,check:t.check})),policy:before.policy});
       s.ledger=D.parse({...s.ledger,records:s.ledger.records.map(z=>({...z,phase:'learn'}))});s.generation++;disc=D.run(s.ledger)
     }else if(D.shape(a,'type days')&&a.type==='horizon'&&num(a.days))s.horizon=a.days;
     else if(D.shape(a,'type name allow')&&a.type==='mandate'&&['continuity','transfer'].includes(a.name)&&bool(a.allow))s[a.name]=a.allow;
     else if(D.shape(a,'type community')&&a.type==='terms'&&s.g)s.community=coalition(a.community,s.ledger);
     else if(D.shape(a,'type action')&&a.type==='act'&&s.g){
       const move=R.moves(s.g,s.state).find(t=>t.id===a.action);need(move,'This move is unavailable here.');
       outcome={move,chosenByDesire:before.desire.includes(move.id),permitted:r.policy?D.holds(r.policy,move.levels):null,recommended:before.advised?before.advised.includes(move.id):null};
       s.state=move.to
     }else if(D.shape(a,'type world floors')&&a.type==='forum'&&s.forum){
       s.forum=Forum22.run({origin:s.forum.origin,world:a.world,floors:a.floors})
     }else throw Error('Unrecognised step or invalid value.');
     r=assess(s,disc,s.g,cache);const after=digest(s,r);
     const change=same(before.policy,after.policy)?'unchanged':!after.policy.length?'suspended':!before.policy.length?'licensed':'revised';
     history.push({step:a,before,after,change,outcome});before=after
   }
   const {g,state:location,continuity,transfer,horizon,community,forum,generation}=s;
   const candidate=r.policy||r.rules.find(c=>c.check.status==='supported')||r.rules[0]||null;
   const plans=g?R.panel(g,location,horizon,candidate):null;
   let joint=null;
   if(community){
     const scope=community.guarded?plans.paths.filter(x=>r.policy&&plans.allowed.includes(x.id)):plans.paths;
     if(scope.length){
       const agents=community.metrics.map((i,j)=>({id:(i?'F'+i+'-':'T-')+metrics(s.ledger)[i],floor:community.floors[j]}));
       joint=J.run({agents,plans:scope.map(p=>({id:p.id,pay:community.metrics.map(i=>p.values[i])}))})
     }
   }
   const stress=Stress22.run(g,candidate);
   if(stress)need(stress.daily.includes(s.horizon)===(candidate.test.noLoss&&candidate.test.gain),'Independent policy comparison disagrees.');
   const audit={format,stress,input:raw,initial,history,generations,generation,location,horizon,continuity,transfer,community,forum,graph:g,discovery:disc,review:r,objective:before,examined:candidate?.id||null,plans,joint,forms:forms(s.ledger)};
   return copy(audit)
 }
 function replay(raw){
   const z=typeof raw==='string'?JSON.parse(raw):raw;
   need(z?.format===format,'Open a Pari 0.22 purposes audit.');
   const d=run(z.input);need(same(d,z),'Audit mismatch. Stored conclusions differ from the evidence and steps.');return d
 }
 const step=(d,event)=>{const x=replay(d).input;return run({...x,steps:x.steps.concat([event])})};
 const fromSign=text=>run(C.start(read(text)));
 function from21(d,prior,world=null,floors=null){
   const raw=replay(d).input,f=Forum22.from21(prior,world,floors);
   raw.initial.forum={origin:f.origin,world:f.world,floors:f.floors};
   raw.steps=raw.steps.filter(x=>x.type!=='forum');
   return run(raw)
 }
 function withChecks(d,rows){
   need(Array.isArray(rows)&&rows.length,'Supply a nonempty array of check records.');
   const x=replay(d).input;
   return run({...x,steps:x.steps.concat(Array.from(rows).map(record=>({type:'append',record})))})
 }
 return Object.freeze({format,run,replay,step,withChecks,fromSign,from21,read,sample:C.sample})
})();

// Explanatory graphics. Sign22 is the independent reversible ledger.
const Harbour22=(()=>{
 'use strict';
 const green='#076651',rust='#9d431d',ink='#143e36',muted='#4a675e',paper='#f7f7ee',white='#fffefa',mint='#d6eee3',peach='#f9e4d6';
 const box=(x,y,w,h,c,r=0,b='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+b+'"/>';
 const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
 const path=(d,c,l=1,f='none')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+l+'" stroke-linejoin="round" stroke-linecap="round" fill="'+f+'"/>';
 const txt=(x,y,t,size,c=ink,weight=600,anchor='middle')=>'<text x="'+x+'" y="'+y+'" font-family="DejaVu Sans,sans-serif" text-anchor="'+anchor+'" font-weight="'+weight+'" font-size="'+size+'" fill="'+c+'">'+String(t).replaceAll('&','&amp;').replaceAll('<','&lt;')+'</text>';
 const start=(w,h,label)=>'<svg width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+label+'" xmlns="http://www.w3.org/2000/svg">';
 function ferry(){
   let s=start(820,245,'Passenger ferry crossing a sheltered harbour')+box(0,0,820,245,'#e8f2e9',15)+circle(667,66,44,'#f3c780');
   s+=path('M0 114Q60 66 121 75T284 110T513 97T696 111T820 75V165H0Z','none',0,'#b5d8c4')+
     path('M0 79Q84 95 145 125T345 134T574 146T820 104V177H0Z','none',0,'#7eafa0');
   for(const [x,y,h] of [[48,86,56],[76,65,83],[118,109,46],[735,100,54],[768,72,79]]){
     s+=path('M'+x+' '+y+' l-17 '+h+' h34Z',ink,1,'#377966')
   }
   s+=box(0,152,820,78,'#a3d6cf')+box(0,205,820,40,'#a3d6cf',14);
   for(const [x,y,w] of [[11,173,107],[78,199,90],[170,212,180],[604,189,158],[685,206,55],[387,229,170],[20,222,68]])s+=path('M'+x+' '+y+'h'+w,white,4);
   s+=path('M181 150H622L584 188H225Z',ink,3,ink)+path('M204 169H602','#da7546',8);
   s+=box(232,99,326,51,white,3,ink)+box(301,59,197,41,white,4,ink)+box(280,51,239,11,rust,3)+box(205,93,375,10,green,3);
   for(let i=0;i<5;i++)s+=box(316+i*36,69,26,18,ink,3);
   for(let i=0;i<10;i++)s+=box(244+i*31,112,21,23,'#397766',4);
   s+=path('M380 50V12',ink,4)+path('M381 13l52 10-52 11Z',rust,1,'#cd6238')+path('M558 141h51v-16h-51M208 149v-19h23',ink,3);
   for(const x of [266,525])s+=circle(x,158,14,'#ef955d')+circle(x,158,7,white);
   s+=path('M164 188H620M253 201H510',white,4);
   return s+'</svg>'
 }
 function chart(ps,target){
   const n=ps[0].path.now.length,w=820,h=58+ps.length*100,dx=550/n;
   let s=start(w,h,'Comparison of model schedules')+box(0,0,w,h,paper,14);
   s+=txt(19,32,target,18,ink,700,'start')+txt(752,32,'Total',17,muted);
   for(let i=0;i<n;i++)s+=txt(136+dx*(i+.5),32,'Day '+(i+1),17,muted);
   ps.forEach(({label,path:p},j)=>{
     const y=47+100*j,o=j%2===0?rust:green;
     s+=txt(18,y+47,label,17,o,700,'start')+box(697,y,107,84,o,10)+txt(751,y+54,p.values[0],32,white);
     for(let i=0;i<n;i++){
       const x=136+i*dx,c=x+dx/2,name=p.moves[i];
       s+=box(x+3,y,dx-6,84,p.now[i]===0?peach:white,9,'#cbded2')+txt(c,y+38,p.now[i],28,ink,700)+txt(c,y+66,name,Math.min(16,(dx-14)/(name.length*.8)),muted,500)
     }
   });
   return s+'</svg>'
 }
 return Object.freeze({ferry,chart})
})();

module.exports=Object.freeze({Pari:P3,Numeric,measurement5,Packs,Mapping,Equivalent,Recipes,ScaleDemo,catalogue,Pairs5,MapExample,Bridges,Conflict6,Stories,stockStory6,Greenhouse,pumpStudy6,dependence6,Iconic,Signs,Scopes,Atlas,Ensemble,Fan,Hybrid,Exchange,Recheck,Verify,ProofSheet,Syntax10,Geometry10,Reflect10,Mirror10,Demo11,Mine11,Predict11,Glyph11,Book11,Concept11,Origin12,Demo12,Meaning12,Evidence12,Glyph12,Ontology12,Lens12,Stream13,Experiment13,Induction13,Alignment13,Evolve13,Dialogue13,Ground13,Relay13,Optics13,Logic14,Features14,Sign14,Bound14,Policy14,Evidence14,Review14,Cases14,Axes15,Bridge15,Contrast15,Glyph15,Stream15,Grammar15,Search15,Frame15,Cases15,Metric16,Glyph16,Roles16,Aim16,Frame16,Coin16,Cases16,Sign17,Causal17,Bias17,Census17,Proof17,Cases17,Know17,Logic18,Seal18,Grounds18,Boundary18,Cases18,Arena18,Distinguish18,Foundation18,Proof19,Sign19,Audit19,Scope19,Reflect19,Challenge19,Diagonal19,Limit19,Sign20,Mechanism20,Criteria20,Transfer20,Agents20,Study20,Graph20,Understand20,Value21,Sign21,Scene21,Reason21,Significance21,Map21,Sign22,Joint22,Forum22,Discover22,Routes22,Stress22,Cases22,Purpose22,Harbour22});
