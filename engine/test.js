'use strict';
const fs=require('node:fs'),path=require('node:path'),{execFile}=require('node:child_process');
const run=require('node:util').promisify(execFile);
const tests=fs.readdirSync(__dirname).sort().filter(n=>/^test-.*[.]js$/.test(n)||n==='verify.js');
async function main(){
 console.log('Pari 0.22 • Offline software checks. No human responses are used.');
 // Keep checks in separate processes. Commit their output in filename order.
 const jobs=tests.map(n=>({n,args:[path.join(__dirname,n)]}));
 jobs.push({n:'',args:[path.join(__dirname,'..','study','study6-test.js'),path.join(__dirname,'pari.js')]});
 let index=0,write=0;
 const queue=jobs.slice();
 queue.sort((x,y)=>Number(y.n==='test-workbench.js')-Number(x.n==='test-workbench.js'));
 async function worker(){
   while(index<queue.length){
     const j=queue[index++];
     const r=await run(process.execPath,j.args,{maxBuffer:16*1024*1024});
     j.output=r.stdout+r.stderr;
     while(write<jobs.length&&jobs[write].output!==undefined){
       const o=jobs[write++];if(o.n)console.log('Running '+o.n);process.stdout.write(o.output)
     }
   }
 }
 await Promise.all(Array.from({length:Math.min(4,require('node:os').cpus().length||1)},worker));
 console.log('All software checks passed.')
}
main().catch(e=>{console.error(e.stdout||'',e.stderr||'',e.message);process.exitCode=1});
