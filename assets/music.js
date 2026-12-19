(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else root.DTRMSMusic=m;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
// A local energy estimate, not a claim about musical quality or tempo.
function chooseClip(samples,rate,seconds=15){
 const duration=samples.length/rate,len=Math.min(duration,seconds);if(!Number.isFinite(duration)||duration<=0)return {start:0,length:0};
 if(duration<=len)return {start:0,length:len};
 const hop=Math.max(1,Math.round(rate*.25)),stride=Math.max(1,Math.floor(rate/4000)),energy=[];
 for(let i=0;i<samples.length;i+=hop){let sum=0,n=0;for(let k=i;k<Math.min(i+hop,samples.length);k+=stride){sum+=samples[k]*samples[k];n++;}energy.push(Math.sqrt(sum/Math.max(1,n)));}
 const window=Math.max(1,Math.ceil(len/.25));let best=-1,index=0,total=0;
 for(let i=0;i<energy.length;i++){total+=energy[i];if(i>=window)total-=energy[i-window];const start=i-window+1;if(start<0||start*.25+len>duration+.001)continue;const score=total/window;if(score>best){best=score;index=start;}}
 return {start:Math.min(duration-len,index*.25),length:len};
}
function clampClip(duration,start,length){if(!Number.isFinite(duration)||duration<=0)return {start:0,length:0};const l=Math.min(duration,Math.max(1,Number(length)||15));return {start:Math.min(Math.max(0,Number(start)||0),Math.max(0,duration-l)),length:l};}
function supportedMime(){if(typeof MediaRecorder==='undefined')return '';return ['video/mp4;codecs=avc1,mp4a.40.2','video/mp4','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||'';}
async function decode(file){
 if(!file||file.size>40000000)throw Error('Choose an MP3 or WAV file up to 40 MB.');
 const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)throw Error('This browser cannot analyse audio.');
 const ctx=new AC();try{const buffer=await ctx.decodeAudioData(await file.arrayBuffer());if(buffer.duration>720||buffer.duration<1)throw Error('Choose an audio file between one second and 12 minutes.');return buffer;}finally{await ctx.close();}
}
function sceneMix(time,duration){const t=Math.max(0,Math.min(1,time/Math.max(.001,duration)));const alpha=t<.2?0:t<.3?(t-.2)/.1:t<.72?1:t<.86?1-(t-.72)/.14:0;return Math.max(0,Math.min(1,alpha));}
const psychedelicStyles=['Psychedelic Rave','Acid Jungle','Neon Dream','Fractal Energy'];
const fluidStyles=['Liquid Chrome','Prismatic Ink','Cosmic Bloom','Aurora Flow','Ocean Caustics','Liquid Marble','Solar Nebula','Prism Tide'];
const styles=[...fluidStyles,'Underground cinematic','High energy','Release showcase','Old-school jungle',...psychedelicStyles,'Audio spectrum','Artwork pulse'];
const richStyles=[...fluidStyles,...psychedelicStyles];
const intensities=['Subtle','Balanced','High'];
const intensityValue=v=>({Subtle:.55,Balanced:.82,High:1.15})[v]||.82;
const cinematicStyle=s=>styles.includes(s)&&!['Audio spectrum','Artwork pulse'].includes(s);
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
function analyseClip(samples,rate,start,length){
 const hop=Math.max(1,Math.floor(rate*.04)),first=Math.max(0,Math.floor(start*rate)),last=Math.min(samples.length,Math.ceil((start+length)*rate)),energy=[];
 for(let i=first;i<last;i+=hop){let sum=0,n=0;for(let k=i;k<Math.min(last,i+hop);k+=Math.max(1,Math.floor(rate/8000))){sum+=samples[k]*samples[k];n++;}energy.push(Math.sqrt(sum/Math.max(1,n)));}
 const peaks=[];let previous=0,avg=0;
 energy.forEach((v,i)=>{avg=i?avg*.88+v*.12:v;if(i>2&&v>Math.max(.015,avg*1.28)&&v-previous>Math.max(.008,avg*.18)&&(!peaks.length||i*.04-peaks[peaks.length-1]>.25))peaks.push(i*.04);previous=v;});
 const max=Math.max(.01,...energy);return {energy:energy.map(v=>clamp(v/max)),peaks};
}
const directorPacings=['Balanced','Fast opening','Extended music'];
const directorScenes=['opening','motion','reveal','ending'];
function validateDirection(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||!intensities.includes(value.intensity)||!directorPacings.includes(value.pacing)||!Array.isArray(value.styles)||value.styles.length!==4||!value.styles.every(cinematicStyle)||new Set(value.styles).size<2)return null;
 return {styles:value.styles.slice(),intensity:value.intensity,pacing:value.pacing};
}
function parseDirection(text){if(typeof text!=='string'||text.length>2000)return null;try{return validateDirection(JSON.parse(text.trim()));}catch{return null;}}
function audioSummary(analysis,length){
 const e=analysis.energy||[],avg=e.reduce((a,b)=>a+b,0)/Math.max(1,e.length),spread=Math.sqrt(e.reduce((a,b)=>a+(b-avg)**2,0)/Math.max(1,e.length));
 return {seconds:Math.round(length*10)/10,relativeEnergy:Math.round(avg*100)/100,variation:Math.round(spread*100)/100,onsetsPerSecond:Math.round((analysis.peaks||[]).length/Math.max(1,length)*10)/10};
}
function localDirection(genre,summary={}){
 const g=String(genre||'').toLowerCase(),busy=summary.onsetsPerSecond>=1.2||summary.variation>=.25;
 if(/ambient|liquid|chill|downtempo|acoustic/.test(g))return {styles:['Liquid Chrome','Ocean Caustics','Aurora Flow','Cosmic Bloom'],intensity:'Subtle',pacing:'Extended music'};
 if(/jungle|drum\s*(?:&|and|n)\s*bass|dnb|breakbeat|rave/.test(g))return {styles:['Prismatic Ink',busy?'Liquid Marble':'Prism Tide','Cosmic Bloom','Aurora Flow'],intensity:busy?'High':'Balanced',pacing:'Extended music'};
 return {styles:['Solar Nebula',busy?'Liquid Marble':'Ocean Caustics','Liquid Chrome','Aurora Flow'],intensity:'Balanced',pacing:'Extended music'};
}
function scenePlan(length,peaks=[],direction=null){
 const d=Math.max(.1,Number(length)||15),near=(fraction)=>{const target=d*fraction,tolerance=Math.min(.65,d*.06);const best=peaks.filter(p=>Math.abs(p-target)<=tolerance).sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))[0];return best??target;};
 const fractions=direction?.pacing==='Fast opening'?[.15,.53,.80]:direction?.pacing==='Extended music'?[.19,.64,.84]:[.22,.50,.80];return [{kind:'opening',start:0},{kind:'motion',start:near(fractions[0])},{kind:'reveal',start:near(fractions[1])},{kind:'ending',start:near(fractions[2])}];
}
// Small, deterministic local footage montage. Keep source soundtrack out of the mix.
const footageLimits={count:3,bytes:16000000,totalBytes:36000000,seconds:60,renderSeconds:6,fps:12,width:360,height:640};
const renderModes=['Auto','High quality','Lightweight'];
function renderProfile(mode='Auto',device={}){
 const small=mode==='Lightweight'||mode!=='High quality'&&(device.mobile===true||(Number(device.memory)>0&&Number(device.memory)<=4)||(Number(device.cores)>0&&Number(device.cores)<=4));
 return small?{name:'Lightweight',fps:18,width:720,height:1280,videoBitsPerSecond:1800000,footage:{fps:8,width:240,height:426}}:{name:'High quality',fps:24,width:720,height:1280,videoBitsPerSecond:2500000,footage:{fps:12,width:360,height:640}};
}
function releaseFootage(slots){for(const slot of slots||[]){for(const frame of slot.frames||[]){if(frame&&typeof frame.getContext==='function'){frame.width=1;frame.height=1;}}slot.frames=[];}}
function stockSuggestions(genre,style){
 const all=['Abstract neon lights','Psychedelic liquid patterns','Night city motion','Vinyl record spinning','Underground club lighting','Space nebula','Ocean waves'];
 const g=String(genre||'').toLowerCase(),s=String(style||'');
 const pick=/liquid|ambient|chill/.test(g)||s==='Liquid Chrome'?[6,5,1]:/jungle|bass|breakbeat|rave|dnb/.test(g)||['Psychedelic Rave','Acid Jungle','Fractal Energy','Prismatic Ink','Prism Tide'].includes(s)?[1,0,2,3]:[0,2,5,3];
 return [...new Set([...pick.map(i=>all[i]),...all])];
}
// Rank candidates by available metadata, not claims about unseen video content.
function rankStock(rows,theme){
 const words=String(theme||'').toLowerCase().split(/\W+/).filter(w=>w.length>=4);
 return (Array.isArray(rows)?rows:[]).map((row,index)=>{
  const slug=String(row.page||'').toLowerCase().split('/').filter(Boolean).pop()||'',duration=Number(row.duration)||0,match=words.filter(w=>slug.includes(w)).length;
  return {row,index,score:match*12+(row.download?5:0)+(duration>=3&&duration<=20?4:0)};
 }).sort((a,b)=>b.score-a.score||a.index-b.index).map(x=>x.row);
}
function autoDirection(genre,summary,existing){
 return validateDirection(existing)||localDirection(genre,summary);
}
function stockSource(value){
 if(!value||typeof value!=='object'||!['Pexels','Pixabay'].includes(value.provider))return null;
 try{const url=new URL(value.page),hosts=value.provider==='Pexels'?['pexels.com','www.pexels.com']:['pixabay.com','www.pixabay.com'];if(url.protocol!=='https:'||!hosts.includes(url.hostname)||url.port||url.username||url.password||!/^\/video(?:s)?\//.test(url.pathname))return null;
 return {provider:value.provider,page:url.href.slice(0,500),creator:String(value.creator||'').slice(0,100),recordedOn:/^\d{4}-\d{2}-\d{2}$/.test(value.recordedOn||'')?value.recordedOn:''};}catch{return null;}
}
function footagePlan(clips,plan,peaks=[]){
 const sources=(clips||[]).slice(0,footageLimits.count),end=Number(plan?.[2]?.start)||0;
 if(!sources.length||end<.2)return [];
 const span=Math.min(end,footageLimits.renderSeconds),begin=Math.max(0,end-span),step=span/sources.length;
 const cuts=[begin];for(let i=1;i<sources.length;i++){const target=begin+i*step,tolerance=Math.min(.22,step*.18),near=peaks.filter(p=>Math.abs(p-target)<=tolerance).sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))[0];cuts.push(near??target);}cuts.push(end);
 return sources.flatMap((clip,index)=>{const duration=Number(clip.duration);if(!Number.isFinite(duration)||duration<.25)return [];const start=cuts[index],length=Math.min(cuts[index+1]-start,duration),inPoint=Math.max(0,(duration-length)*.35);return length>=.08?[{index,start,length,inPoint}]:[];});
}
function footageFrame(slots,time){
 const slot=(slots||[]).find(s=>time>=s.start&&time<s.start+s.length);if(!slot?.frames?.length)return null;
 return {image:slot.frames[Math.min(slot.frames.length-1,Math.max(0,Math.floor((time-slot.start)*(slot.fps||footageLimits.fps))))],opacity:smooth((time-slot.start)/Math.min(.18,slot.length*.25))*smooth((slot.start+slot.length-time)/Math.min(.16,slot.length*.2))};
}
async function footageVideo(blob,signal){
 if(signal?.aborted)throw Error('Footage preparation cancelled.');
 const url=URL.createObjectURL(blob),video=document.createElement('video');video.muted=true;video.playsInline=true;video.preload='auto';
 const dispose=()=>{video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url);};
 try{await new Promise((resolve,reject)=>{const finish=(err)=>{clearTimeout(timer);video.removeEventListener('loadeddata',loaded);video.removeEventListener('error',error);signal?.removeEventListener('abort',aborted);err?reject(err):resolve();},loaded=()=>finish(),error=()=>finish(Error('This browser could not decode the footage. Try a compatible MP4 or WebM.')),aborted=()=>finish(Error('Footage preparation cancelled.')),timer=setTimeout(()=>finish(Error('Footage could not be opened. Try a shorter compatible clip.')),12000);video.addEventListener('loadeddata',loaded,{once:true});video.addEventListener('error',error,{once:true});signal?.addEventListener('abort',aborted,{once:true});video.src=url;});
 if(!Number.isFinite(video.duration)||video.duration<.25||video.duration>footageLimits.seconds||!video.videoWidth||!video.videoHeight)throw Error('Choose a playable clip between 0.25 and 60 seconds.');
 return {video,dispose};}catch(ex){dispose();throw ex;}
}
async function seekFootage(video,time,signal){
 if(signal?.aborted)throw Error('Footage preparation cancelled.');
 const target=clamp(time,0,Math.max(0,video.duration-.045));
 if(video.readyState>=2&&!video.seeking&&Math.abs(video.currentTime-target)<.002)return;
 await new Promise((resolve,reject)=>{const finish=err=>{clearTimeout(timer);video.removeEventListener('seeked',ready);video.removeEventListener('loadeddata',ready);video.removeEventListener('error',error);signal?.removeEventListener('abort',aborted);err?reject(err):resolve();},ready=()=>{if(!video.seeking&&video.readyState>=2)finish();},error=()=>finish(Error('A footage frame could not be decoded.')),aborted=()=>finish(Error('Footage preparation cancelled.')),timer=setTimeout(()=>finish(Error('Footage frame timed out. Try a shorter clip.')),5000);video.addEventListener('seeked',ready);video.addEventListener('loadeddata',ready);video.addEventListener('error',error,{once:true});signal?.addEventListener('abort',aborted,{once:true});try{video.currentTime=target;ready();}catch(ex){finish(ex);}});
}
function captureFootage(video,width=footageLimits.width,height=footageLimits.height){
 const cv=document.createElement('canvas');cv.width=width;cv.height=height;fitImage(cv.getContext('2d'),video,0,0,width,height);return cv;
}
async function inspectFootage(file,signal){
 const mime=file.type==='video/mp4'||file.type==='video/webm'?file.type:!file.type&&/\.mp4$/i.test(file.name||'')?'video/mp4':!file.type&&/\.webm$/i.test(file.name||'')?'video/webm':'';
 if(!mime||file.size<12||file.size>footageLimits.bytes)throw Error('Choose an MP4 or WebM clip up to 16 MB.');
 const blob=new Blob([file],{type:mime}),bytes=new Uint8Array(await blob.slice(0,4096).arrayBuffer());
 if(mime==='video/mp4'&&String.fromCharCode(...bytes.slice(4,8))!=='ftyp'||mime==='video/webm'&&(bytes[0]!==26||bytes[1]!==69||bytes[2]!==223||bytes[3]!==163||!new TextDecoder().decode(bytes).includes('webm')))throw Error('The footage file does not match its selected format.');
 const {video,dispose}=await footageVideo(blob,signal);try{const duration=video.duration;await seekFootage(video,duration*.35,signal);return {blob,duration,thumbnail:captureFootage(video,120,214)};}finally{dispose();}
}
async function prepareFootage(clips,plan,peaks=[],signal,onProgress,profile=footageLimits){
 const fps=profile.fps,width=profile.width,height=profile.height,slots=footagePlan(clips,plan,peaks),total=slots.reduce((n,s)=>n+Math.max(1,Math.ceil(s.length*fps)),0);let done=0;const result=[];
 try{for(const slot of slots){const {video,dispose}=await footageVideo(clips[slot.index].blob,signal);try{const frames=[],count=Math.max(1,Math.ceil(slot.length*fps));result.push({...slot,fps,frames});for(let i=0;i<count;i++){await seekFootage(video,slot.inPoint+Math.min(slot.length*.999,i/fps),signal);if(signal?.aborted||document.hidden)throw Error('Footage preparation interrupted. Keep Studio visible and retry.');frames.push(captureFootage(video,width,height));onProgress?.(++done/Math.max(1,total));}}finally{dispose();}}return result;}catch(ex){releaseFootage(result);throw ex;}
}
function sceneAt(plan,t){let i=0;while(i<plan.length-1&&t>=plan[i+1].start)i++;return i;}
function fitImage(ctx,img,x,y,w,h,zoom=1,contain=false){
 const iw=img.videoWidth||img.naturalWidth||img.width,ih=img.videoHeight||img.naturalHeight||img.height;if(!iw||!ih)return;const scale=(contain?Math.min(w/iw,h/ih):Math.max(w/iw,h/ih))*zoom,dw=iw*scale,dh=ih*scale;ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);ctx.restore();
}
function titleLines(ctx,text,width,size,maxLines=3){
 ctx.font='700 '+size+'px system-ui,sans-serif';const words=String(text||'').trim().split(/\s+/),lines=[];let line='';
 for(const word of words){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>width){lines.push(line);line=word;}else line=next;}
 if(line)lines.push(line);
 return lines.slice(0,maxLines).map((s,i)=>{if(ctx.measureText(s).width>width||i===maxLines-1&&lines.length>maxLines){while(s.length&&ctx.measureText(s+'…').width>width)s=s.slice(0,-1);return s+'…';}return s;});
}
// Smooth, deterministic colour rotation and bounded audio modulation.
function raveHue(style,time,seed=0){
 const base={'Psychedelic Rave':305,'Acid Jungle':83,'Neon Dream':254,'Fractal Energy':190}[style]??305;
 return ((base+time*13+28*Math.sin(time*.48)+seed*19)%360+360)%360;
}
function soundBands(frequency){
 const mean=(a,b)=>{let sum=0;for(let i=a;i<b;i++)sum+=frequency[i]||0;return clamp(sum/((b-a)*255));};
 return {bass:mean(1,6),mid:mean(6,35),treble:mean(35,140)};
}
function raveScene(ctx,time,style,drive,seed,stage,bands,intensity){
 const w=ctx.canvas.width,h=ctx.canvas.height,level=intensityValue(intensity),hue=raveHue(style,time,seed),a=clamp(drive),speed=.75+level*.38,phase=time*speed;
 const color=(offset=0,light=58,sat=92)=>'hsl('+((hue+offset)%360+360)%360+','+sat+'%,'+light+'%)';
 const accent=color(0,66),light=color(100,78),dark='#08061a';
 const ox=w*(.5+Math.sin(phase*.27)*.07),oy=h*(.43+Math.cos(phase*.2)*.06);
 ctx.fillStyle=dark;ctx.fillRect(0,0,w,h);
 // Multiple soft fields, not full-screen luminance pulses.
 for(let k=0;k<3;k++){const x=w*(.5+.39*Math.sin(phase*.32+k*2.1)),y=h*(.5+.39*Math.cos(phase*.24+k*2.1)),g=ctx.createRadialGradient(x,y,0,x,y,h*.65);g.addColorStop(0,color(k*119,25));g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);}
 ctx.save();ctx.translate(ox,oy);
 const radius=Math.hypot(w,h)*.68,turn=phase*.30,react=1+.13*a*level;
 // Distinct designs and compositions per creative style and scene.
 if(style==='Neon Dream'||stage==='ending'){
  const count=style==='Neon Dream'?12:7;
  for(let k=0;k<count;k++){ctx.beginPath();for(let i=0;i<=48;i++){const y=(i/48-.5)*h*1.5,x=w*(k/(count-1)-.5)*1.4+Math.sin(i*.17+phase*.7+k*.52)*w*.24*react+Math.sin(i*.07-phase*.41)*w*.13;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
   ctx.strokeStyle=color(k*37,58);ctx.globalAlpha=.13;ctx.lineWidth=w*.09;ctx.stroke();ctx.globalAlpha=.63;ctx.lineWidth=w*(.009+bands.mid*.004);ctx.stroke();}
 }else if(style==='Fractal Energy'){
  // Self-similar branching spiral paths at three scales; bounded draw count.
  const arms=stage==='motion'?9:6;
  for(let k=0;k<arms;k++){ctx.save();ctx.rotate(k*Math.PI*2/arms+turn);for(let depth=0;depth<3;depth++){const r=radius*Math.pow(.57,depth)*react;ctx.beginPath();for(let i=0;i<=42;i++){const t=i/42,theta=t*Math.PI*1.4+depth*.62,rr=r*t;const x=Math.cos(theta)*rr,y=Math.sin(theta)*rr;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.strokeStyle=color(k*43+depth*75,61);ctx.globalAlpha=.12;ctx.lineWidth=w*.045;ctx.stroke();ctx.globalAlpha=.72;ctx.lineWidth=w*(.004+depth*.001);ctx.stroke();}ctx.restore();}
 }else{
  const acid=style==='Acid Jungle',petals=acid?6:stage==='motion'?10:7;
  for(let k=0;k<14;k++){const p=(k/14+phase*.13)%1,r=radius*(.045+p*p)*react;ctx.beginPath();
   for(let i=0;i<=96;i++){const th=i*Math.PI*2/96,warp=acid?(.76+.22*Math.cos(4*th+turn)):1+.26*Math.cos(petals*th+turn+p*5);const angle=th+turn*.55+p*1.5;const x=Math.cos(angle)*r*warp,y=Math.sin(angle)*r*warp*1.27;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.closePath();
   const envelope=Math.sin(Math.PI*p);ctx.strokeStyle=color(k*32+p*110,acid?61:57);ctx.globalAlpha=.15*envelope;ctx.lineWidth=w*(.025+p*.035);ctx.stroke();ctx.globalAlpha=.78*envelope;ctx.lineWidth=w*(.004+p*.009);ctx.stroke();}
 }
 // Moving coloured trails and fine treble detail. Energy affects size, not flashes.
 for(let i=0;i<42;i++){const p=(i*.137+phase*.09)%1,ang=i*2.399+turn*.8+seed*.13,r=radius*p*p*react,x=Math.cos(ang)*r,y=Math.sin(ang)*r;const l=w*(.025+p*.09)*(.85+level*.25+a*.3),env=Math.sin(Math.PI*p);ctx.strokeStyle=color(i*47,70);ctx.globalAlpha=env*(.28+.35*p);ctx.lineWidth=w*(.002+p*.005+bands.treble*.002);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-Math.cos(ang)*l,y-Math.sin(ang)*l);ctx.stroke();}
 ctx.restore();
 if(style==='Acid Jungle'){ctx.fillStyle='rgba(0,0,0,.10)';for(let y=0;y<h;y+=9)ctx.fillRect(0,y,w,2);}
 return {dark,accent,light};
}
// A video composition is independent of the flattened social poster.
// Uploaded artwork appears only in the reveal; supplied scene imagery only in the motion scene.
function motionScene(ctx,time,style,drive,seed){
 const w=ctx.canvas.width,h=ctx.canvas.height;
 const palettes={'Underground cinematic':['#071019','#0c2938','#19b4c9','#9df3ee'],'High energy':['#100923','#32144d','#d45bff','#5de4ff'],'Release showcase':['#101318','#30271f','#c99b60','#ffe4af'],'Old-school jungle':['#071b17','#183d28','#85bb43','#f4c96b']};
 const [dark,mid,accent,light]=palettes[style]||palettes['Underground cinematic'];
 const pace=style==='High energy'?1.65:style==='Release showcase'?.65:1.12,phase=time*pace,ox=w*(.46+Math.sin(phase*.28+seed)*.10),oy=h*(.40+Math.cos(phase*.23)*.065);
 ctx.fillStyle=dark;ctx.fillRect(0,0,w,h);
 const glow=ctx.createRadialGradient(ox,oy,w*.015,ox,oy,h*.72);
 glow.addColorStop(0,mid);glow.addColorStop(.45,dark);glow.addColorStop(1,'#05070d');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
 ctx.save();
 // Each style has its own visual geometry, not just a different colour.
 if(style==='Release showcase'){
  for(let i=0;i<8;i++){const a=phase*.24+i*Math.PI/4;const x=ox+Math.cos(a)*w*.55,y=oy+Math.sin(a)*h*.32;const g=ctx.createLinearGradient(ox,oy,x,y);g.addColorStop(0,'transparent');g.addColorStop(.55,accent);g.addColorStop(1,'transparent');ctx.globalAlpha=.13+drive*.08;ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(ox-w*.10,oy);ctx.lineTo(x-w*.16,y);ctx.lineTo(x+w*.16,y);ctx.lineTo(ox+w*.10,oy);ctx.fill();}
  for(let i=0;i<5;i++){ctx.globalAlpha=.12+i*.022;ctx.strokeStyle=light;ctx.lineWidth=w*.003;ctx.beginPath();ctx.ellipse(ox,oy,w*(.25+i*.14),h*(.14+i*.08),phase*.08,0,Math.PI*2);ctx.stroke();}
 }else if(style==='High energy'){
  for(let k=0;k<8;k++){ctx.beginPath();for(let i=0;i<=48;i++){const y=i*h/48,x=w*(k/7)+Math.sin(y/h*7+phase*1.4+k*.85)*w*(.12+drive*.045)+Math.cos(y/h*3-phase*.6)*w*.12;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
   ctx.globalAlpha=.12;ctx.strokeStyle=k%2?accent:light;ctx.lineWidth=w*.05;ctx.stroke();ctx.globalAlpha=.64;ctx.lineWidth=w*.006;ctx.stroke();}
 }else{
  // Perspective tunnel: moving ribs and rails give an actual impression of travelling forwards.
  const sides=style==='Old-school jungle'?4:8,angle=phase*.13+(style==='Old-school jungle'?Math.PI/4:0),span=Math.max(w,h)*.78;
  const polygon=(z)=>{const r=span*Math.pow(z,2.3);return Array.from({length:sides},(_,i)=>{const a=i*2*Math.PI/sides+angle;return [ox+Math.cos(a)*r,oy+Math.sin(a)*r*1.34];});};
  const rings=Array.from({length:14},(_,i)=>((i/14+phase*.18)%1)).sort((a,b)=>a-b);
  for(let k=0;k<rings.length;k++){const z=rings[k],p=polygon(z);ctx.beginPath();p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.strokeStyle=accent;ctx.globalAlpha=.10+z*.20;ctx.lineWidth=w*(.004+z*.018);ctx.stroke();ctx.strokeStyle=light;ctx.globalAlpha=.18+z*.36;ctx.lineWidth=w*(.0015+z*.004);ctx.stroke();}
  const outer=polygon(1.28);
  for(const [x,y] of outer){const g=ctx.createLinearGradient(ox,oy,x,y);g.addColorStop(0,'transparent');g.addColorStop(1,accent);ctx.strokeStyle=g;ctx.globalAlpha=.55;ctx.lineWidth=w*.009;ctx.beginPath();ctx.moveTo(ox,oy);ctx.lineTo(x,y);ctx.stroke();}
 }
 ctx.restore();
 // Long moving light trails, with energy-modulated length; no full-screen flashing.
 ctx.save();for(let i=0;i<26;i++){const a=i*2.399+seed*.73,depth=(i*.137+phase*.12)%1,r=Math.pow(depth,2)*h*.83,x=ox+Math.cos(a)*r,y=oy+Math.sin(a)*r;const l=w*(.013+depth*.075)*(1+drive*.8);ctx.strokeStyle=i%4===0?light:accent;ctx.globalAlpha=.12+depth*.42;ctx.lineWidth=1+depth*w*.004;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-Math.cos(a)*l,y-Math.sin(a)*l);ctx.stroke();}ctx.restore();
 if(style==='Old-school jungle'){ctx.fillStyle='rgba(0,0,0,.12)';for(let y=0;y<h;y+=8)ctx.fillRect(0,y,w,2);}
 return {dark,accent,light};
}
// Bounded scene overlap and localised energy accents. No full-screen flashes.
function sceneTransition(plan,time,duration){
 const idx=sceneAt(plan,time);
 if(idx<1)return null;
 const start=plan[idx].start,prev=plan[idx-1].start,next=plan[idx+1]?.start??duration,width=Math.min(.48,(start-prev)*.24,(next-start)*.24);
 if(width<=0||time-start>=width)return null;
 return {previous:idx-1,index:idx,mix:smooth((time-start)/width),width};
}
function energyAccent(peaks,time){
 let best=0;for(const p of peaks||[]){const age=time-p;if(age>=0&&age<.36)best=Math.max(best,Math.sin(Math.PI*age/.36));}return clamp(best);
}
function artRevealLayout(w,h,art){
 const iw=art?.naturalWidth||art?.width||1,ih=art?.naturalHeight||art?.height||1,scale=Math.min(w*.80/iw,h*.66/ih),aw=iw*scale,ah=ih*scale;
 return {x:w*.46-aw/2,y:h*.44-ah/2,w:aw,h:ah};
}
// Full-frame, shaded procedural materials. No image downloads or AI calls.
const fluidAliases={'Psychedelic Rave':'Prismatic Ink','Acid Jungle':'Prismatic Ink','Neon Dream':'Aurora Flow','Fractal Energy':'Cosmic Bloom'};
const fluidPalettes={
 'Ocean Caustics':[[3,20,48],[5,60,118],[8,139,189],[13,230,211],[185,255,240],[237,255,255],[65,152,211],[25,64,139]],
 'Liquid Marble':[[24,6,52],[110,17,172],[234,31,147],[255,102,59],[255,223,111],[84,235,203],[19,157,242],[70,29,172]],
 'Solar Nebula':[[18,9,49],[100,15,113],[209,38,108],[255,102,43],[255,201,65],[255,245,181],[89,179,248],[46,27,118]],
 'Prism Tide':[[8,11,39],[29,31,108],[24,110,170],[28,216,191],[125,244,215],[166,127,250],[233,65,176],[116,30,115]],
 'Liquid Chrome':[[4,12,36],[17,28,95],[15,104,183],[0,219,220],[122,255,229],[248,249,255],[66,138,222],[72,15,132]],
 'Prismatic Ink':[[14,6,44],[89,14,167],[243,25,152],[255,85,42],[255,215,53],[31,232,169],[19,137,244],[94,29,210]],
 'Cosmic Bloom':[[5,7,28],[40,14,95],[131,28,177],[255,67,159],[255,171,116],[100,216,255],[33,81,191],[28,11,70]],
 'Aurora Flow':[[4,15,30],[8,44,77],[11,123,110],[34,238,163],[187,255,133],[80,224,255],[119,85,255],[24,32,98]],
 'Psychedelic Rave':[[12,5,36],[83,13,186],[235,22,215],[255,79,130],[255,216,58],[63,255,138],[16,190,247],[47,20,147]],
 'Neon Dream':[[8,6,35],[32,19,111],[106,44,198],[239,83,231],[126,220,255],[87,255,223],[80,94,241],[57,19,105]],
 'Fractal Energy':[[5,13,34],[12,65,125],[9,180,210],[89,246,239],[228,238,124],[255,103,89],[119,38,183],[21,32,102]],
 'Acid Jungle':[[7,13,26],[19,70,68],[13,180,105],[175,248,22],[255,217,32],[255,81,120],[89,36,196],[10,86,106]]
};
const paletteTables=new Map();
function fluidPalette(style){
 const key=Object.prototype.hasOwnProperty.call(fluidPalettes,style)?style:fluidAliases[style]||style;
 if(paletteTables.has(key))return paletteTables.get(key);
 const colors=fluidPalettes[key]||fluidPalettes['Prismatic Ink'],table=new Uint8Array(768);
 for(let i=0;i<256;i++){const v=i/256*colors.length,a=Math.floor(v),b=(a+1)%colors.length,f=smooth(v-a);for(let k=0;k<3;k++)table[i*3+k]=Math.round(colors[a][k]*(1-f)+colors[b][k]*f);}
 paletteTables.set(key,table);return table;
}
// A continuous warped scalar field, sampled on a bounded raster. The specular
// ridges and layered pigment are filled surfaces rather than stroked geometry.
function fluidPixels(data,width,height,time,style,drive=0,seed=0,intensity='Balanced',bands={}){
 const material=fluidAliases[style]||style,palette=fluidPalette(style),level=intensityValue(intensity),bass=clamp(bands.bass||0),mid=clamp(bands.mid||0),treble=clamp(bands.treble||0),energy=clamp(drive);
 const phase=time*(.42+level*.20),turn=seed*.618+Math.sin(phase*.31)*.6,aspect=width/height,scale=1.0+.13*energy*level,water=material==='Liquid Chrome',ink=material==='Prismatic Ink',cosmic=material==='Cosmic Bloom';
 const sin=Math.sin,cos=Math.cos,abs=Math.abs,pi=Math.PI;
 for(let y=0;y<height;y++){
  const v=(y/(height-1)-.5)*2,sy=sin(v*3.1-phase+turn),cy=cos(v*5.2+phase*.74),row=sin(v*1.65+turn);
  for(let x=0;x<width;x++){
   const u=(x/(width-1)-.5)*2*aspect,px=u*scale,py=v*scale;
   const a=px+.25*sin(py*3.8+phase+turn)+.13*cos(px*5.1-py*2.4-phase*.65);
   const b=py+.28*sin(px*5.5-phase*.8+turn)+.11*sy;
   const r=Math.sqrt(a*a+b*b),swirl=sin(r*6-phase*1.6+turn),p=a+.20*sin(b*6.2+swirl+phase),q=b+.16*cos(a*7.4-swirl-phase*.65);
   let f,shine,depth;
   if(material==='Prism Tide'){
    // Broad currents carry iridescent ripples across the surface. Slow
    // carrier waves keep the motion flowing rather than flashing with beats.
    const drift=q*.59+p*.76+phase*.29;
    const current=p+.34*sin(q*2.8-phase*.65+turn)+.14*sin(drift*4.2);
    const swell=sin(current*5.4-q*2.35-phase*.87+1.2*sin(drift));
    const wake=sin(q*8.9+current*6.3+phase*.82+2.1*swell);
    const sheen=cos(q*16.5-current*9.3+phase*1.08+2.4*wake);
    const pool=.5+.5*sin(current*3.3+q*1.1+phase*.62+.7*swell);
    const ridge=clamp(1-abs(wake*.58+sheen*.42));
    f=.47+.18*swell+.135*wake+.10*pool+.028*sheen+.022*bass;
    shine=ridge*ridge*ridge*ridge*ridge*(.31+.08*bass)+pool*pool*pool*.085;
    depth=.74+.26*pool;
   }else if(material==='Ocean Caustics'){
    // Three refracted wave families create moving cellular pools of light.
    const u1=p*8.8+q*3.4+phase*1.2+1.6*sin(q*4.2-phase),u2=q*9.3-p*4.6-phase*.94+1.35*cos(p*5.3+phase),u3=(p-q)*7.2+phase*.8;
    const a1=sin(u1),a2=sin(u2),a3=cos(u3);
    const pool=clamp(1-abs(a1*.49+a2*.36+a3*.15));
    const ripple=sin(p*3.1+q*5.4+phase+turn);
    const refraction=cos(p*17+q*12+2.6*ripple-phase*.7);
    f=.40+.16*a1+.13*a2+.10*a3+.10*ripple+.045*refraction+.035*bass;
    shine=pool*pool*pool*pool*pool*(.50+.18*bass);
    depth=.66+.34*(ripple*.5+.5);
   }else if(material==='Liquid Marble'){
    // Nested folds give broad pigment layers fine, curling mineral veins.
    const curl=sin(q*4.1+phase*.72+2.2*sin(p*4.4-phase*.48));
    const fold=sin(p*7.1+q*3.3+2.8*curl+phase*.85);
    const vein=sin((p+q*.62)*21+5.5*curl+3.2*fold-phase);
    const pigment=.5+.5*sin(p*3.5-q*3.2+curl*2+turn);
    const mineral=cos(q*29-p*12+4*curl+phase*.35);
    f=.48+.24*fold+.17*pigment+.055*vein+.025*mineral+.025*bass;
    const ridge=clamp(1-abs(vein));shine=ridge*ridge*ridge*ridge*ridge*(.20+.14*treble)+(.5+.5*fold)*.08;
    depth=.69+.31*pigment;
   }else if(material==='Solar Nebula'){
    // Dense glowing cloud layers with an asymmetrical moving plasma core.
    const cx=p+.19*sin(phase*.34),cy=q+.22*cos(phase*.29),rr=Math.sqrt(cx*cx*1.5+cy*cy*.85);
    const billow=sin(cx*4.6+cy*3.9+phase+2.2*swirl)*cos(cy*5.6-cx*2.2-phase*.8);
    const fine=sin(cx*15.8+cy*10.3+turn)*cos(cy*14.7-cx*9.8+phase);
    const core=clamp(1-rr*.83),plasma=clamp(.52+.34*billow+.13*fine+.13*core);
    const halo=sin(rr*12+2.1*billow-phase*.65);
    f=.29+.40*plasma+.10*cos(rr*8-phase)+.045*halo+.06*bass;
    shine=plasma*plasma*plasma*(.39+.16*bass)+core*core*.10;
    depth=.63+.37*plasma;
   }else if(water){
    const wave=sin(p*10.5+q*4.1+phase*1.65+sin(q*4.5-phase)*1.4),cross=cos(q*11.3-p*3.4-phase*1.25+sin(p*7.0+phase));
    const caustic=1-abs(wave*.56+cross*.44),fold=sin(p*3.2-q*4.6+phase*.55+2.1*sin(q*2.7+phase*.4)),ribbon=cos(p*15.2+q*8.1+3.8*fold-phase*1.1);
    f=.46+.17*wave+.13*cross+.16*fold+.055*ribbon;
    shine=Math.pow(clamp(caustic),7)*(.39+.19*bass)+Math.pow(clamp(1-abs(ribbon)),12)*.13;depth=.52+.48*(fold*.5+.5);
   }else if(ink){
    const plume=sin(p*5.5+q*3.6+2.3*sin(q*2.9-phase*.7)+phase),fold=cos(q*7.8-p*5.8+1.6*swirl+turn);
    const eddy=sin(p*3.7-q*4.1+phase*.48+2.4*plume),filament=sin((p+q)*13+4.1*eddy+phase*.65);
    f=.50+.23*plume+.15*fold+.13*eddy+.055*filament;
    shine=Math.pow(clamp(1-abs(plume*.7+fold*.3)),9)*(.23+.18*mid)+Math.pow(clamp(1-abs(filament)),10)*.10;depth=.59+.41*(eddy*.5+.5);
   }else if(cosmic){
    const cloud=sin(p*5.2+q*4.4+phase+2.0*swirl)*cos(q*4.9-p*2.5-phase*.7),detail=sin(p*12.5+q*9.0+turn)*cos(q*14.1-p*8.7+phase);
    const dust=sin(p*23+q*19+3*cloud+turn)*cos(q*17-p*13-phase*.4);
    f=.47+.29*cloud+.12*detail+.12*cos(r*7-phase)+.035*dust;shine=Math.pow(clamp(cloud*.5+.5),5)*(.28+.19*mid);depth=.47+.53*(cloud*.5+.5);
   }else{
    const curtain=sin(p*8.4+q*2.2+phase+2.8*sin(q*2.6-phase*.4)),ripple=cos(p*17.2+q*6.8+phase*.8);
    const silk=sin(p*21+q*3+3.2*curtain-phase*.7);
    f=.48+.23*curtain+.11*ripple+.12*sin(q*4+row+turn)+.045*silk;shine=Math.pow(clamp(curtain*.5+.5),5)*(.26+.22*mid);depth=.48+.52*(curtain*.5+.5);
   }
   const ix=((Math.floor((f+.045*sin(phase*.6)+.035*energy)*256)%256+256)%256)*3;
   const edge=clamp(1-.22*(u*u/(aspect*aspect)+v*v),.48,1),grain=.985+.015*sin(x*17.13+y*31.37+seed),light=depth*edge*grain;
   const i=(y*width+x)*4;
   for(let k=0;k<3;k++)data[i+k]=Math.round(clamp(palette[ix+k]*light+255*shine*(.9+treble*.1),0,255));
   data[i+3]=255;
  }
 }
 return data;
}
// Static samples use the same material as the opening/motion scenes.
// Bound the raster and never start playback or need a track for these swatches.
function paintStyleSample(canvas,style){
 if(!richStyles.includes(style))return false;
 const ctx=canvas.getContext('2d');if(!ctx)return false;
 const width=canvas.width=160,height=canvas.height=90,pixels=ctx.createImageData(width,height);
 fluidPixels(pixels.data,width,height,2.7,style,.32,1,'Balanced',{bass:.27,mid:.17,treble:.08});
 ctx.putImageData(pixels,0,0);return true;
}
const fluidCanvases=new WeakMap();
function fluidBackground(ctx,time,style,drive,seed,stage,bands,intensity,profile){
 const w=ctx.canvas.width,h=ctx.canvas.height,doc=ctx.canvas.ownerDocument||globalThis.document;
 if(!doc)return raveScene(ctx,time,style,drive,seed,stage,bands,intensity);
 let layer=fluidCanvases.get(ctx.canvas);
 if(!layer){const canvas=doc.createElement('canvas'),g=canvas.getContext('2d');if(!g)return raveScene(ctx,time,style,drive,seed,stage,bands,intensity);layer={canvas,g};fluidCanvases.set(ctx.canvas,layer);}
 // Cap per-frame work independently of the 720x1280 output. Mobile stays light.
 const max=profile==='Lightweight'?128:192,rw=Math.min(max,Math.max(96,Math.round(w*.36))),rh=Math.round(rw*h/w);
 if(layer.canvas.width!==rw||layer.canvas.height!==rh||!layer.pixels){layer.canvas.width=rw;layer.canvas.height=rh;layer.pixels=layer.g.createImageData(rw,rh);}
 fluidPixels(layer.pixels.data,rw,rh,time,style,drive,seed,intensity,bands);layer.g.putImageData(layer.pixels,0,0);
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(layer.canvas,0,0,w,h);ctx.restore();
 // Fine, restrained glints in the deep field; no full-screen flashing.
 if(['Cosmic Bloom','Solar Nebula'].includes(fluidAliases[style]||style)){
  ctx.save();for(let k=0;k<55;k++){const px=((k*.618033+seed*.07+time*.003)%1+1)%1*w,py=((k*.414213+seed*.11-time*.006)%1+1)%1*h;const size=.7+(k%5)*w*.0008;ctx.globalAlpha=.15+.35*(.5+.5*Math.sin(time*.65+k));ctx.fillStyle=k%3?'#c8eaff':'#ffd7a2';ctx.beginPath();ctx.arc(px,py,size,0,Math.PI*2);ctx.fill();}ctx.restore();
 }
 const accent=style==='Prism Tide'?'#80f3df':style==='Ocean Caustics'?'#89fff2':style==='Liquid Marble'?'#ffb46b':style==='Solar Nebula'?'#ffb85c':style==='Liquid Chrome'?'#5cf5ed':style==='Aurora Flow'?'#6fffc5':style==='Cosmic Bloom'?'#ff81c8':style==='Acid Jungle'?'#caff51':'#ff6ac9';
 return {dark:'#080b1d',accent,light:'#e8fbff'};
}
function cinematicBackground(ctx,time,style,drive,seed,stage,bands,intensity,measured,profile){
 return richStyles.includes(style)?fluidBackground(ctx,time,style,clamp(measured*.65+bands.bass*.35),seed,stage,bands,intensity,profile):motionScene(ctx,time,style,drive,seed);
}
const transitionCanvases=new WeakMap();
function footageTreatment(ctx,shot,time,accent,light,drive,intensity,psychedelic){
 const w=ctx.canvas.width,h=ctx.canvas.height,level=intensityValue(intensity),a=shot.opacity;
 ctx.save();ctx.globalAlpha=a*.88;fitImage(ctx,shot.image,0,0,w,h,1.035+.035*Math.sin(time*.8)+drive*.035);ctx.restore();
 // Colour grading and soft vignetting keep moving footage integrated with the background.
 ctx.save();ctx.globalAlpha=a*(psychedelic?.18:.10);ctx.globalCompositeOperation='screen';
 const wash=ctx.createLinearGradient(0,0,w,h);wash.addColorStop(0,accent);wash.addColorStop(.5,'transparent');wash.addColorStop(1,light);ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);ctx.restore();
 ctx.save();ctx.globalAlpha=a;const vignette=ctx.createRadialGradient(w*.48,h*.45,w*.22,w*.48,h*.45,h*.67);vignette.addColorStop(0,'transparent');vignette.addColorStop(1,'rgba(3,5,13,.60)');ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);ctx.restore();

}
function accentTrails(ctx,time,accent,light,amount,seed){
 if(amount<=0)return;const w=ctx.canvas.width,h=ctx.canvas.height;ctx.save();ctx.globalAlpha=amount*.35;
 for(let i=0;i<12;i++){const a=i*2.399+seed*.3,r=w*(.55+.24*Math.sin(i*4.1+time)),x=w*.46+Math.cos(a)*r,y=h*.44+Math.sin(a)*r*1.5;ctx.strokeStyle=i%3?accent:light;ctx.lineWidth=w*.005;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a)*w*.14*amount,y+Math.sin(a)*w*.14*amount);ctx.stroke();}ctx.restore();
}
function revealArtwork(ctx,art,fade,accent,light,time,psychedelic){
 const w=ctx.canvas.width,h=ctx.canvas.height,b=artRevealLayout(w,h,art),zoom=.86+.14*fade,aw=b.w*zoom,ah=b.h*zoom,x=b.x+(b.w-aw)/2,y=b.y+(b.h-ah)/2;
 ctx.save();ctx.globalAlpha=fade;
 const glow=ctx.createRadialGradient(w*.46,h*.44,w*.08,w*.46,h*.44,Math.max(w*.66,ah*.66));glow.addColorStop(0,accent);glow.addColorStop(1,'transparent');ctx.globalAlpha=fade*(psychedelic?.36:.24);ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
 ctx.globalAlpha=fade*.8;ctx.fillStyle='rgba(3,6,14,.75)';ctx.fillRect(x-w*.014,y-w*.014,aw+w*.028,ah+w*.028);
 ctx.globalAlpha=fade;ctx.strokeStyle=accent;ctx.lineWidth=Math.max(1,w*.004);ctx.strokeRect(x-w*.01,y-w*.01,aw+w*.02,ah+w*.02);fitImage(ctx,art,x,y,aw,ah,1,true);
 // Restrained light sweep runs around the frame; the actual cover remains untouched.
 const sweep=(time*.32)%1;ctx.globalAlpha=fade*.65;ctx.strokeStyle=light;ctx.lineWidth=w*.006;ctx.beginPath();ctx.moveTo(x+aw*sweep,y-w*.01);ctx.lineTo(x+Math.min(1,sweep+.16)*aw,y-w*.01);ctx.stroke();
 ctx.restore();
}
function cinematicScene(ctx,cover,frequency,time,duration,style,scene,settings,plan,idx){
 const w=ctx.canvas.width,h=ctx.canvas.height,stage=plan[idx].kind,local=time-plan[idx].start,until=(plan[idx+1]?.start??duration)-plan[idx].start;
 let bass=0;for(let i=1;i<20;i++)bass+=frequency[i]||0;bass/=19*255;
 const measured=settings.analysis?.energy[Math.min((settings.analysis?.energy.length||1)-1,Math.max(0,Math.floor(time/.04)))]||0;
 const drive=clamp(.55*bass+.45*measured),seed=Number(settings.seed)||0,meta=settings.meta||{},art=settings.artwork;
 style=settings.direction?.styles?.[idx]||style;const psychedelic=richStyles.includes(style),bands=soundBands(frequency),{dark,accent,light}=cinematicBackground(ctx,time,style,drive,seed,stage,bands,settings.intensity,measured,settings.profile),pulse=energyAccent(settings.analysis?.peaks,time);
 const fade=smooth(local/Math.max(.08,Math.min(.32,until*.25)));
 const gradient=(top,bottom)=>{const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,top);g.addColorStop(1,bottom);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);};
 const text=(str,y,size,color='#fff',lines=3,align='left')=>{
  if(!str)return;ctx.save();ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='top';if(psychedelic){ctx.shadowColor='rgba(0,0,0,.85)';ctx.shadowBlur=w*.024;}const x=align==='center'?w*.46:w*.075;for(const [i,l] of titleLines(ctx,String(str).slice(0,120),w*.76,size,lines).entries())ctx.fillText(l,x,y+i*size*1.13);ctx.restore();
 };
 const label=(str,y)=>text(str,y,w*.041,light,1);
 const panel=(y,height)=>{ctx.fillStyle='rgba(4,8,13,.84)';ctx.fillRect(0,y,w,height);ctx.fillStyle=accent;ctx.fillRect(w*.075,y+w*.038,w*.16,w*.006);};
 const title=String(meta.title||'').slice(0,120),brand=String(meta.brand||'').slice(0,90),genre=String(meta.genre||'').slice(0,80),cta=String(meta.cta||'Discover more').slice(0,80),date=String(meta.date||'').slice(0,40);
 if(stage==='opening'||stage==='motion'){const shot=footageFrame(settings.footage,time);if(shot)footageTreatment(ctx,shot,time,accent,light,drive,settings.intensity,psychedelic);if(!psychedelic)accentTrails(ctx,time,accent,light,pulse,seed);}
 if(stage==='opening'){
  // Full-screen moving visual, one short hook, no poster or duplicate release title.
  gradient('rgba(0,0,0,.12)','rgba(0,0,0,.58)');
  ctx.save();ctx.globalAlpha=fade;ctx.translate(0,(1-fade)*w*.06);
  label(brand,h*.10);text(genre||'New music',h*.56,w*.098,'#fff',3);ctx.fillStyle=accent;ctx.fillRect(w*.075,h*.81,w*.22,w*.008);ctx.restore();
 }else if(stage==='motion'){
  // Extra visual is a full-bleed moving shot rather than a small picture-in-picture.
  if(scene&&!footageFrame(settings.footage,time)){ctx.save();ctx.globalAlpha=fade*(psychedelic?.76:1);fitImage(ctx,scene,0,0,w,h,1+Math.min(.18,local*.026));ctx.restore();gradient('rgba(0,0,0,.06)','rgba(0,0,0,.28)');}
  // No promotional text or equaliser during the musical section.
 }else if(stage==='reveal'){
  if(art){
   // Raw artwork is displayed intact, without rendering the title on top of it again.
   revealArtwork(ctx,art,fade,accent,light,time,psychedelic);
  }else{
   // A deliberately composed release card, not the flattened social-media canvas.
   if(psychedelic){gradient('rgba(3,7,15,.18)','rgba(3,7,15,.80)');}else panel(h*.35,h*.45);ctx.save();ctx.globalAlpha=fade;ctx.translate(0,(1-fade)*w*.055);label(brand,h*.40);text(title,h*.49,w*.085,'#fff',4);ctx.restore();
  }
 }else{
  // Clean end card: no miniature artwork, ghosted poster or equaliser.
  if(psychedelic){const shade=ctx.createRadialGradient(w*.40,h*.48,0,w*.40,h*.48,h*.64);shade.addColorStop(0,'rgba(3,8,14,.88)');shade.addColorStop(.53,'rgba(3,8,14,.72)');shade.addColorStop(1,'rgba(3,8,14,.14)');ctx.fillStyle=shade;}else ctx.fillStyle='rgba(3,8,14,.66)';ctx.fillRect(0,0,w,h);
  ctx.fillStyle=accent;ctx.fillRect(w*.075,h*.28,w*.22*fade,w*.008);
  ctx.save();ctx.globalAlpha=.75+.25*fade;
  label(brand,h*.32);text(cta,h*.43,w*.108,'#fff',2);
  if(date)text(date,h*.65,w*.055,light,1);
  if(art&&meta.artworkMode==='background')text(title,h*.18,w*.055,'#fff',2);
  ctx.restore();
 }
 // Each complete scene is rendered into its own opaque surface.
}
function cinematicFrame(ctx,cover,frequency,time,duration,style,scene,settings={}){
 const plan=settings.plan||scenePlan(duration),idx=sceneAt(plan,time),transition=sceneTransition(plan,time,duration);
 // At the exact start of the dissolve the outgoing scene is the entire frame.
 // Render it directly: no second canvas, resampling or compositing rounding.
 if(transition&&transition.mix===0){cinematicScene(ctx,cover,frequency,time,duration,style,scene,settings,plan,transition.previous);return;}
 cinematicScene(ctx,cover,frequency,time,duration,style,scene,settings,plan,idx);
 if(!transition)return;
 // Blend the whole outgoing scene, including artwork and typography, rather
 // than dropping its foreground instantly at the scene boundary. The same
 // bounded secondary canvas used for backgrounds is reused during transitions.
 const w=ctx.canvas.width,h=ctx.canvas.height;
 let previous=transitionCanvases.get(ctx.canvas);
 if(!previous){previous=ctx.canvas.ownerDocument?.createElement('canvas');if(!previous)return;transitionCanvases.set(ctx.canvas,previous);}
 if(previous.width!==w||previous.height!==h){previous.width=w;previous.height=h;}
 const old=previous.getContext('2d');if(!old)return;
 cinematicScene(old,cover,frequency,time,duration,style,scene,settings,plan,transition.previous);
 ctx.save();ctx.globalAlpha=1-transition.mix;ctx.drawImage(previous,0,0);ctx.restore();
}
function frame(ctx,cover,frequency,time,duration,style,scene=null,settings={}){
 if(settings.direction||settings.footage?.length||cinematicStyle(style))return cinematicFrame(ctx,cover,frequency,time,duration,style,scene,settings);
 const w=ctx.canvas.width,h=ctx.canvas.height;ctx.fillStyle='#0a0e17';ctx.fillRect(0,0,w,h);
 let energy=0;for(let i=0;i<32;i++)energy+=frequency[i]||0;energy/=32*255;
 const scale=Math.max(w/cover.width,h/cover.height)*(style==='Artwork pulse'?1+energy*.035:1+time/duration*.055),dw=cover.width*scale,dh=cover.height*scale;
 ctx.drawImage(cover,(w-dw)/2,(h-dh)/2,dw,dh);
 if(scene){const alpha=sceneMix(time,duration),z=Math.max(w/scene.width,h/scene.height)*(1+Math.max(0,time/duration)*.08),sw=scene.width*z,sh=scene.height*z;ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(scene,(w-sw)/2,(h-sh)/2,sw,sh);ctx.restore();}
 const grad=ctx.createLinearGradient(0,h*.72,0,h);grad.addColorStop(0,'rgba(0,0,0,0)');grad.addColorStop(1,'rgba(0,0,0,.72)');ctx.fillStyle=grad;ctx.fillRect(0,h*.72,w,h*.28);
 const count=48,bar=w*.84/count;for(let i=0;i<count;i++){const v=(frequency[Math.min(frequency.length-1,Math.floor(Math.pow(i/(count-1),1.7)*180))]||0)/255,bh=3+Math.pow(v,1.4)*h*.095;ctx.fillStyle='rgba(255,255,255,'+(.45+v*.55)+')';ctx.fillRect(w*.08+i*bar,h*.89-bh,bar*.66,bh);}
 ctx.fillStyle='rgba(255,255,255,.25)';ctx.fillRect(w*.08,h*.92,w*.84,3);ctx.fillStyle='#fff';ctx.fillRect(w*.08,h*.92,w*.84*Math.min(1,time/duration),3);
}
async function render(options){
 const controller=new AbortController(),external=options.signal,abort=()=>controller.abort(),visibility=()=>{if(document.hidden)abort();};let awake=null,finished=false;
 if(external?.aborted||document.hidden)throw Error('Video creation interrupted. Keep Studio visible and retry.');
 external?.addEventListener('abort',abort,{once:true});document.addEventListener('visibilitychange',visibility);
 // Optional screen wake lock; never require permission or delay rendering for it.
 try{globalThis.navigator?.wakeLock?.request('screen').then(lock=>{if(finished||controller.signal.aborted)lock.release().catch(()=>{});else awake=lock;}).catch(()=>{});}catch{}
 try{return await renderInternal({...options,signal:controller.signal});}finally{finished=true;external?.removeEventListener('abort',abort);document.removeEventListener('visibilitychange',visibility);if(awake)await awake.release().catch(()=>{});}
}
async function renderInternal({audio,cover,start,length,style,scene,artwork,meta,intensity='Balanced',direction=null,footageClips=[],seed=0,signal,onProgress,onPrepare,profile=renderProfile('High quality')}){
 const mime=supportedMime(),AC=globalThis.AudioContext||globalThis.webkitAudioContext;
 if(!mime||!AC||!cover.captureStream)throw Error('Your browser cannot create an audio video. Try a current desktop Chrome or Edge browser.');
 const clip=clampClip(audio.duration,start,length);if(!clip.length)throw Error('No audio clip selected.');
 if(signal?.aborted)throw Error('Video creation cancelled.');
 direction=validateDirection(direction);const analysis=analyseClip(audio.getChannelData(0),audio.sampleRate,clip.start,clip.length),plan=scenePlan(clip.length,analysis.peaks,direction),settings={analysis,plan,meta,seed,artwork,intensity:direction?.intensity||intensity,direction,profile:profile.name};if(footageClips.length){if(!cinematicStyle(style)&&!direction)throw Error('Choose a cinematic style for real footage.');settings.footage=await prepareFootage(footageClips,plan,analysis.peaks,signal,onPrepare,profile.footage);if(!settings.footage.length)throw Error('The music excerpt is too short for the selected footage.');if(signal?.aborted){releaseFootage(settings.footage);throw Error('Video creation cancelled.');}}
 let ctx,cv,g,source,rec,stream,frameId,abort,timeout,resumeTimer,started=false,complete=false,problem=null;const frequency=new Uint8Array(512);
 try{
  ctx=new AC();cv=document.createElement('canvas');cv.width=profile.width;cv.height=profile.height;g=cv.getContext('2d');if(!g)throw Error('The browser could not allocate video memory.');
  await Promise.race([ctx.resume(),new Promise((_,reject)=>{resumeTimer=setTimeout(()=>reject(Error('Audio could not start. Keep Studio visible and retry.')),8000);})]);clearTimeout(resumeTimer);if(signal?.aborted||document.hidden)throw Error('Video creation cancelled. Keep Studio visible while rendering.');
  const dest=ctx.createMediaStreamDestination(),analyser=ctx.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.85;source=ctx.createBufferSource();source.buffer=audio;source.connect(analyser);analyser.connect(dest);
  frame(g,cover,frequency,0,clip.length,style,scene,settings);
  stream=cv.captureStream(profile.fps);for(const track of dest.stream.getAudioTracks())stream.addTrack(track);
  rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:profile.videoBitsPerSecond,audioBitsPerSecond:128000});const chunks=[];
  const done=new Promise((resolve,reject)=>{rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};rec.onerror=()=>reject(Error('The browser could not render the video.'));rec.onstop=()=>{if(problem)reject(problem);else if(signal?.aborted||document.hidden)reject(Error('Video creation cancelled. Keep the editor visible while creating the video.'));else if(!complete)reject(Error('Video stopped before the complete music excerpt was recorded.'));else resolve(new Blob(chunks,{type:rec.mimeType||mime}));};});
  const stop=()=>{if(rec.state==='recording')rec.stop();};abort=()=>{problem=Error('Video creation cancelled. Keep Studio visible and retry.');stop();};signal?.addEventListener('abort',abort,{once:true});
  const t0=ctx.currentTime+.05;rec.start(250);started=true;source.onended=()=>{complete=ctx.currentTime>=t0+clip.length-.12;stop();};source.start(t0,clip.start,clip.length);
  let lastFrame=-1;const draw=()=>{if(rec.state!=='recording')return;try{const t=Math.max(0,ctx.currentTime-t0);if(t-lastFrame>=1/(profile.fps+1)){lastFrame=t;analyser.getByteFrequencyData(frequency);frame(g,cover,frequency,t,clip.length,style,scene,settings);}onProgress?.(Math.min(1,t/clip.length));frameId=requestAnimationFrame(draw);}catch(ex){problem=Error('Video rendering interrupted: '+ex.message);stop();}};draw();
  timeout=setTimeout(()=>{problem=Error('Video rendering timed out before the full excerpt completed. Try Lightweight mode.');stop();},(clip.length+8)*1000);
  const blob=await done;if(!blob.size||blob.size>16000000)throw Error('The recorded video is empty or exceeds 16 MB. Try Lightweight mode or a shorter excerpt.');return {blob,mime:blob.type,clip,profile:profile.name};
 }finally{clearTimeout(timeout);clearTimeout(resumeTimer);cancelAnimationFrame(frameId);signal?.removeEventListener('abort',abort);if(rec?.state==='recording')rec.stop();if(started)try{source.stop();}catch{}stream?.getTracks().forEach(t=>t.stop());if(ctx&&ctx.state!=='closed')await ctx.close().catch(()=>{});releaseFootage(settings.footage);if(cv){const release=canvas=>{const fluid=fluidCanvases.get(canvas);if(fluid){fluid.canvas.width=1;fluid.canvas.height=1;fluidCanvases.delete(canvas);}};release(cv);const layer=transitionCanvases.get(cv);if(layer){release(layer);layer.width=1;layer.height=1;}cv.width=1;cv.height=1;}}
}
return {renderModes,renderProfile,releaseFootage,sceneTransition,energyAccent,artRevealLayout,stockSuggestions,stockSource,rankStock,autoDirection,footageLimits,footagePlan,footageFrame,inspectFootage,prepareFootage,validateDirection,parseDirection,audioSummary,localDirection,directorPacings,directorScenes,chooseClip,clampClip,supportedMime,decode,render,sceneMix,styles,psychedelicStyles,fluidStyles,richStyles,fluidPixels,paintStyleSample,intensities,intensityValue,raveHue,soundBands,cinematicStyle,analyseClip,scenePlan,sceneAt,frame};
});
