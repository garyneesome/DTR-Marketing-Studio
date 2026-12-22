const assert=require('node:assert/strict'),T=require('../assets/training.js'),M=require('../assets/model.js');
let t=T.fresh();assert.equal(T.progress(t),0);assert.ok(T.advance(t,{}).error);
for(let i=0;i<T.steps.length;i++){const v=T.example(t),r=T.advance(t,v);assert.ok(r.state,r.error);t=r.state;}
assert.equal(t.finished,true);assert.equal(T.progress(t),100);assert.equal(T.score(t.answers.shortlist,M).points,85);
assert.equal(T.normalize(null).index,0);assert.ok(T.advance(T.fresh(),{name:'a',audience:'b',goal:'c',budget:'-1'}).error);
console.log('Training checks passed');

assert.ok(T.fieldHint('audience').includes('everyone'));assert.ok(T.fieldHint('goal').includes('measurable'));

for(const preset of M.businessPresets.filter(p=>!M.isMusicBusiness(p.id))){
 const profile=M.businessProfile({id:preset.id,label:'Garden centre'});
 let practice=T.fresh(profile);
 assert.equal(T.practiceProfile(practice).id,preset.id);
 assert.equal(T.stepsFor(practice)[0].title,'Plan your promotion');
 assert.equal(T.stepsFor(practice)[4].title,'Write a customer-facing post');
 assert.equal(T.stepsFor(practice)[3].example.theme,preset.theme);
 for(let i=0;i<8;i++){
  const values=T.example(practice);
  const result=T.advance(practice,values);
  assert.ok(result.state,preset.id+': '+result.error);
  practice=result.state;
 }
 assert.equal(practice.finished,true);assert.equal(T.progress(practice),100);
 assert.ok(!JSON.stringify(practice.answers).includes('Underground Frequencies'));
 assert.equal(T.practiceProfile(T.normalize(JSON.parse(JSON.stringify(practice)),{id:'hair'})).id,preset.id);
}
assert.equal(T.stepsFor(T.normalize(T.fresh(),{id:'coffee'}))[0].title,'Plan the release');
assert.equal(T.stepsFor(T.normalize(null,{id:'coffee',label:'Coffee shop'}))[0].title,'Plan your promotion');
console.log('All nine non-music practice scenarios, resume and legacy music course checks passed');
