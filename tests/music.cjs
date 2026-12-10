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

assert.equal(M.styles.length,10);assert.equal(M.psychedelicStyles.length,4);assert.ok(M.psychedelicStyles.every(M.cinematicStyle));assert.equal(M.cinematicStyle('Audio spectrum'),false);assert.ok(M.intensityValue('High')>M.intensityValue('Subtle'));assert.notEqual(M.raveHue('Psychedelic Rave',0),M.raveHue('Psychedelic Rave',4));assert.ok(M.raveHue('Acid Jungle',-30)>=0);assert.ok(M.soundBands(new Uint8Array(512).fill(255)).bass===1);const plan=M.scenePlan(15,[3.4,7.6,12.1]);assert.deepEqual(plan.map(s=>s.kind),['opening','motion','reveal','ending']);assert.equal(plan[1].start,3.4);assert.equal(M.sceneAt(plan,8),2);const signal=new Float32Array(8000);signal.fill(.8,4000,4400);const analysis=M.analyseClip(signal,1000,0,8);assert.ok(analysis.peaks.some(t=>Math.abs(t-4)<.1));assert.ok(analysis.energy.every(v=>v>=0&&v<=1));assert.ok(M.scenePlan(2).every((s,i,a)=>!i||s.start>a[i-1].start));

const direction={styles:['Psychedelic Rave','Fractal Energy','Release showcase','Neon Dream'],intensity:'High',pacing:'Extended music'};assert.deepEqual(M.parseDirection(JSON.stringify(direction)),direction);assert.equal(M.parseDirection('not JSON'),null);assert.equal(M.validateDirection({...direction,styles:['Audio spectrum',...direction.styles.slice(1)]}),null);assert.equal(M.validateDirection({...direction,pacing:'impossible'}),null);assert.equal(M.validateDirection({...direction,styles:Array(4).fill('Neon Dream')}),null);assert.ok(M.scenePlan(15,[],direction)[2].start>plan[2].start);assert.ok(M.validateDirection(M.localDirection('Jungle',{variation:.4})));assert.equal(M.localDirection('Liquid drum & bass',{}).intensity,'Subtle');assert.ok(M.audioSummary(analysis,8).relativeEnergy<=1);
