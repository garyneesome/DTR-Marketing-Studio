const assert=require('node:assert/strict'),T=require('../assets/training.js'),M=require('../assets/model.js');
let t=T.fresh();assert.equal(T.progress(t),0);assert.ok(T.advance(t,{}).error);
for(let i=0;i<T.steps.length;i++){const v=T.example(t),r=T.advance(t,v);assert.ok(r.state,r.error);t=r.state;}
assert.equal(t.finished,true);assert.equal(T.progress(t),100);assert.equal(T.score(t.answers.shortlist,M).points,85);
assert.equal(T.normalize(null).index,0);assert.ok(T.advance(T.fresh(),{name:'a',audience:'b',goal:'c',budget:'-1'}).error);
console.log('Training checks passed');

assert.ok(T.fieldHint('audience').includes('everyone'));assert.ok(T.fieldHint('goal').includes('measurable'));
