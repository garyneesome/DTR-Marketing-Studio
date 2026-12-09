const M=require('../assets/music.js'),assert=require('node:assert/strict');
const rate=1000,samples=new Float32Array(rate*40);
samples.fill(.03);samples.fill(.8,rate*20,rate*35);
const clip=M.chooseClip(samples,rate,15);
assert.equal(clip.start,20);assert.equal(clip.length,15);
assert.deepEqual(M.chooseClip(new Float32Array(5000),1000,15),{start:0,length:5});
assert.deepEqual(M.clampClip(20,99,15),{start:5,length:15});
assert.deepEqual(M.clampClip(5,-2,30),{start:0,length:5});
console.log('Music clip selection tests passed');

assert.equal(M.sceneMix(0,15),0);assert.equal(M.sceneMix(7,15),1);assert.equal(M.sceneMix(15,15),0);assert.ok(M.sceneMix(3.75,15)>.4&&M.sceneMix(3.75,15)<.6);
