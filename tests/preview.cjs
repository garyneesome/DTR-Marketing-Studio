const assert=require('node:assert/strict'),M=require('../assets/model.js');
(async()=>{
 const enqueue=M.previewQueue(2);let active=0,peak=0,started=[],release=[],visible=true;
 const work=i=>()=>{started.push(i);active++;peak=Math.max(peak,active);return new Promise((resolve,reject)=>release[i]=()=>{active--;i===2?reject(Error('fixture failure')):resolve(i);});};
 const a=enqueue(work(0)),b=enqueue(work(1)),c=enqueue(work(2)),d=enqueue(work(3),()=>visible),e=enqueue(work(4));
 const failed=assert.rejects(c,/fixture failure/);
 await new Promise(setImmediate);assert.deepEqual(started,[0,1]);assert.equal(peak,2);
 visible=false;release[0]();await new Promise(setImmediate);assert.deepEqual(started,[0,1,2]);
 release[1]();await new Promise(setImmediate);assert.deepEqual(started,[0,1,2,4]);assert.equal(await d,undefined);
 release[2]();release[4]();await failed;assert.deepEqual(await Promise.all([a,b,e]),[0,1,4]);assert.equal(active,0);assert.equal(peak,2);
 assert.equal(await enqueue(()=>42),42);
 console.log('Bounded preview concurrency, obsolete job cancellation and failure recovery passed');
})().catch(error=>{console.error(error);process.exitCode=1;});
