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

assert.equal(M.styles.length,18);assert.equal(M.fluidStyles.length,8);assert.ok(M.fluidStyles.every(M.cinematicStyle));assert.equal(M.psychedelicStyles.length,4);assert.ok(M.psychedelicStyles.every(M.cinematicStyle));assert.equal(M.cinematicStyle('Audio spectrum'),false);assert.ok(M.intensityValue('High')>M.intensityValue('Subtle'));assert.notEqual(M.raveHue('Psychedelic Rave',0),M.raveHue('Psychedelic Rave',4));assert.ok(M.raveHue('Acid Jungle',-30)>=0);assert.ok(M.soundBands(new Uint8Array(512).fill(255)).bass===1);const plan=M.scenePlan(15,[3.4,7.6,12.1]);assert.deepEqual(plan.map(s=>s.kind),['opening','motion','reveal','ending']);assert.equal(plan[1].start,3.4);assert.equal(M.sceneAt(plan,8),2);const signal=new Float32Array(8000);signal.fill(.8,4000,4400);const analysis=M.analyseClip(signal,1000,0,8);assert.ok(analysis.peaks.some(t=>Math.abs(t-4)<.1));assert.ok(analysis.energy.every(v=>v>=0&&v<=1));assert.ok(M.scenePlan(2).every((s,i,a)=>!i||s.start>a[i-1].start));

const direction={styles:['Psychedelic Rave','Fractal Energy','Release showcase','Neon Dream'],intensity:'High',pacing:'Extended music'};assert.deepEqual(M.parseDirection(JSON.stringify(direction)),direction);assert.equal(M.parseDirection('not JSON'),null);assert.equal(M.validateDirection({...direction,styles:['Audio spectrum',...direction.styles.slice(1)]}),null);assert.equal(M.validateDirection({...direction,pacing:'impossible'}),null);assert.equal(M.validateDirection({...direction,styles:Array(4).fill('Neon Dream')}),null);assert.ok(M.scenePlan(15,[],direction)[2].start>plan[2].start);assert.ok(M.validateDirection(M.localDirection('Jungle',{variation:.4})));assert.equal(M.localDirection('Liquid drum & bass',{}).intensity,'Subtle');assert.ok(M.audioSummary(analysis,8).relativeEnergy<=1);

const cuts=M.footagePlan([{duration:12},{duration:3},{duration:2}],M.scenePlan(15),[3.55,5.55]);assert.equal(cuts.length,3);assert.ok(cuts.every((s,i)=>s.length>0&&s.inPoint>=0&&s.start+s.length<=7.5+1e-6&&(!i||s.start>=cuts[i-1].start+cuts[i-1].length-1e-6)));assert.ok(cuts.reduce((sum,s)=>sum+s.length,0)<=6+1e-6);assert.equal(M.footageFrame([{start:0,length:2,fps:2,frames:['a','b','c','d']}],1).image,'c');assert.equal(M.footageFrame([],1),null);assert.equal(M.footagePlan([{duration:NaN}],M.scenePlan(15)).length,0);

assert.equal(M.stockSuggestions('Liquid drum & bass','Neon Dream')[0],'Ocean waves');assert.equal(M.stockSuggestions('Jungle','Psychedelic Rave')[0],'Psychedelic liquid patterns');assert.ok(M.stockSource({provider:'Pexels',page:'https://www.pexels.com/video/fixture-1/',creator:'Fixture',recordedOn:'2026-12-10'}));assert.equal(M.stockSource({provider:'Pexels',page:'https://www.pexels.com.evil.test/video/1/'}),null);assert.equal(M.stockSource({provider:'Pixabay',page:'https://pixabay.com/videos/search/neon/'}).provider,'Pixabay');

const chosen={styles:['Fractal Energy','Psychedelic Rave','Release showcase','Neon Dream'],intensity:'High',pacing:'Fast opening'};assert.deepEqual(M.autoDirection('Liquid',{},chosen),chosen);assert.equal(M.autoDirection('Liquid',{},null).intensity,'Subtle');const ranked=M.rankStock([{page:'https://www.pexels.com/video/forest-1/',duration:8,download:''},{page:'https://www.pexels.com/video/neon-lights-2/',duration:8,download:'https://videos.pexels.com/2.mp4'}],'Abstract neon lights');assert.match(ranked[0].page,/neon-lights/);

const transitionPlan=M.scenePlan(15);assert.equal(M.sceneTransition(transitionPlan,1,15),null);const cut=transitionPlan[1].start,edge=M.sceneTransition(transitionPlan,cut,15);assert.equal(edge.mix,0);assert.ok(edge.width<=.48);assert.ok(Math.abs(M.sceneTransition(transitionPlan,cut+edge.width/2,15).mix-.5)<1e-8);assert.equal(M.sceneTransition(transitionPlan,cut+edge.width+.01,15),null);assert.equal(M.energyAccent([3],2.9),0);assert.ok(M.energyAccent([3],3.18)>.99);assert.equal(M.energyAccent([3],4),0);for(const art of [{width:100,height:100},{width:1000,height:100},{width:100,height:1000}]){const b=M.artRevealLayout(720,1280,art);assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=720&&b.y+b.h<=1280);assert.ok(Math.abs(b.w/b.h-art.width/art.height)<1e-8);}

const light=M.renderProfile('Auto',{mobile:true}),high=M.renderProfile('Auto',{memory:8,cores:8});assert.equal(light.name,'Lightweight');assert.equal(high.name,'High quality');assert.equal(M.renderProfile('High quality',{mobile:true}).name,'High quality');assert.equal(M.renderProfile('Auto',{memory:4}).name,'Lightweight');assert.equal(M.renderProfile('Lightweight').width,720);assert.equal(light.height,high.height);assert.ok(light.footage.fps*light.footage.width*light.footage.height<high.footage.fps*high.footage.width*high.footage.height*.35);const held=[{frames:[{width:10,height:10,getContext(){}}]}],frameRef=held[0].frames[0];M.releaseFootage(held);assert.equal(frameRef.width,1);assert.equal(held[0].frames.length,0);

// Pixel-level tests: each material has filled, diverse colour, actual temporal
// motion, deterministic repeatability, and bounded response to music energy.
const signatures=new Set();
for(const style of [...M.fluidStyles,...M.psychedelicStyles]){
 const w=96,h=170,render=(time,drive=.5)=>M.fluidPixels(new Uint8ClampedArray(w*h*4),w,h,time,style,drive,3,'Balanced',{bass:drive,mid:.5,treble:.4});
 const a=render(1),b=render(2),c=render(1),loud=render(1,.9);
 assert.deepEqual(a,c,'Non-deterministic frame '+style);
 assert.ok(a.every((v,i)=>i%4!==3||v===255),'Incomplete frame '+style);
 const colours=new Set();let bright=0,changed=0,reactive=0;
 for(let i=0;i<a.length;i+=4){colours.add((a[i]>>4)+','+(a[i+1]>>4)+','+(a[i+2]>>4));if(Math.max(a[i],a[i+1],a[i+2])>130)bright++;if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>18)changed++;if(Math.abs(a[i]-loud[i])+Math.abs(a[i+1]-loud[i+1])+Math.abs(a[i+2]-loud[i+2])>10)reactive++;}
 assert.ok(colours.size>40&&bright>w*h*.13,'Low colour coverage '+style);assert.ok(changed>w*h*.15,'Static frame '+style);assert.ok(reactive>w*h*.05,'No audio response '+style);
 signatures.add(require('node:crypto').createHash('sha256').update(a).digest('hex'));
}
assert.equal(signatures.size,M.richStyles.length,'Each creative style must have a distinct appearance');
assert.equal(M.localDirection('Liquid drum & bass',{}).styles[0],'Liquid Chrome');assert.equal(M.localDirection('Jungle',{variation:.4}).styles[0],'Prismatic Ink');
assert.ok(M.localDirection('Liquid drum & bass',{}).styles.includes('Ocean Caustics'));
assert.ok(M.localDirection('Jungle',{variation:.4}).styles.includes('Liquid Marble'));
assert.ok(M.localDirection('Breakbeat',{}).styles.includes('Prism Tide'));
assert.ok(M.localDirection('Electronic music',{}).styles.includes('Solar Nebula'));
console.log('Full-frame fluid material tests passed');
