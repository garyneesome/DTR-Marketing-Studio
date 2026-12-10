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
const styles=['Underground cinematic','High energy','Release showcase','Old-school jungle','Audio spectrum','Artwork pulse'];
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
function analyseClip(samples,rate,start,length){
 const hop=Math.max(1,Math.floor(rate*.04)),first=Math.max(0,Math.floor(start*rate)),last=Math.min(samples.length,Math.ceil((start+length)*rate)),energy=[];
 for(let i=first;i<last;i+=hop){let sum=0,n=0;for(let k=i;k<Math.min(last,i+hop);k+=Math.max(1,Math.floor(rate/8000))){sum+=samples[k]*samples[k];n++;}energy.push(Math.sqrt(sum/Math.max(1,n)));}
 const peaks=[];let previous=0,avg=0;
 energy.forEach((v,i)=>{avg=i?avg*.88+v*.12:v;if(i>2&&v>Math.max(.015,avg*1.28)&&v-previous>Math.max(.008,avg*.18)&&(!peaks.length||i*.04-peaks[peaks.length-1]>.25))peaks.push(i*.04);previous=v;});
 const max=Math.max(.01,...energy);return {energy:energy.map(v=>clamp(v/max)),peaks};
}
function scenePlan(length,peaks=[]){
 const d=Math.max(.1,Number(length)||15),near=(fraction)=>{const target=d*fraction,tolerance=Math.min(.65,d*.06);const best=peaks.filter(p=>Math.abs(p-target)<=tolerance).sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))[0];return best??target;};
 return [{kind:'opening',start:0},{kind:'motion',start:near(.22)},{kind:'reveal',start:near(.50)},{kind:'ending',start:near(.80)}];
}
function sceneAt(plan,t){let i=0;while(i<plan.length-1&&t>=plan[i+1].start)i++;return i;}
function fitImage(ctx,img,x,y,w,h,zoom=1,contain=false){
 const scale=(contain?Math.min(w/img.width,h/img.height):Math.max(w/img.width,h/img.height))*zoom,dw=img.width*scale,dh=img.height*scale;ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);ctx.restore();
}
function titleLines(ctx,text,width,size,maxLines=3){
 ctx.font='700 '+size+'px system-ui,sans-serif';const words=String(text||'').trim().split(/\s+/),lines=[];let line='';
 for(const word of words){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>width){lines.push(line);line=word;}else line=next;}
 if(line)lines.push(line);
 return lines.slice(0,maxLines).map((s,i)=>{if(ctx.measureText(s).width>width||i===maxLines-1&&lines.length>maxLines){while(s.length&&ctx.measureText(s+'…').width>width)s=s.slice(0,-1);return s+'…';}return s;});
}
function cinematicFrame(ctx,cover,frequency,time,duration,style,scene,settings={}){
 const w=ctx.canvas.width,h=ctx.canvas.height,t=clamp(time/Math.max(.1,duration)),plan=settings.plan||scenePlan(duration),idx=sceneAt(plan,time),stage=plan[idx].kind,local=time-plan[idx].start,until=(plan[idx+1]?.start??duration)-plan[idx].start;
 const profile={'Underground cinematic':['#10182e','#3988cf','#88dbe5',26],'High energy':['#160e35','#a058ec','#58d7df',42],'Release showcase':['#141b29','#c89859','#e9ce98',18],'Old-school jungle':['#111d1d','#56a87b','#d9bd62',32]}[style]||['#10182e','#3988cf','#88dbe5',26];
 const [dark,accent,light,count]=profile,seed=Number(settings.seed)||0;
 let bass=0;for(let i=1;i<20;i++)bass+=frequency[i]||0;bass/=19*255;
 const measured=settings.analysis?.energy[Math.min((settings.analysis?.energy.length||1)-1,Math.max(0,Math.floor(time/.04)))]||0;
 // Limit modulation: no full-screen flashing or abrupt brightness pulses.
 const drive=clamp(.5*bass+.5*measured),motion=(style==='High energy'?1.5:style==='Release showcase'?.65:1)*(.6+drive*.4);
 ctx.fillStyle=dark;ctx.fillRect(0,0,w,h);
 ctx.save();ctx.globalAlpha=.28;fitImage(ctx,scene&&stage==='motion'?scene:cover,0,0,w,h,1.15+t*.16);ctx.restore();
 const bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,dark);bg.addColorStop(.52,'rgba(10,14,25,.3)');bg.addColorStop(1,dark);ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 // Moving perspective lines and particles are drawn locally, even without a second image.
 ctx.save();ctx.translate(w*.43,h*.43);ctx.strokeStyle=accent;ctx.lineWidth=2;
 for(let i=0;i<9;i++){const p=((i/9+time*.12*motion+seed*.13)%1),r=w*(.12+p*1.2);ctx.globalAlpha=.04+.19*p;ctx.beginPath();if(style==='Old-school jungle')ctx.rect(-r*.7,-r*.9,r*1.4,r*1.8);else ctx.ellipse(0,0,r*.72,r*1.08,Math.sin(time*.18)*.2,0,Math.PI*2);ctx.stroke();}
 ctx.restore();
 for(let i=0;i<count;i++){const a=i*2.399+seed*.71,r=(.17+((i*17)%97)/100*.67),x=w*(.5+Math.cos(a+time*.10*motion)*r),y=h*((i*.137+seed*.071+time*(.025+(i%4)*.008)*motion)%1);ctx.globalAlpha=.13+(i%5)*.055;ctx.fillStyle=i%3?accent:light;ctx.beginPath();ctx.arc(x,y,1.7+(i%4)*1.2+drive*2,0,Math.PI*2);ctx.fill();}
 ctx.globalAlpha=1;
 if(style==='Old-school jungle'){ctx.fillStyle='rgba(4,12,12,.14)';for(let y=0;y<h;y+=9)ctx.fillRect(0,y,w,2);}
 // Four distinct compositions, with a slow reveal at each transition.
 const ease=smooth(local/Math.max(.06,Math.min(.45,until*.3))),meta=settings.meta||{};
 const brand=String(meta.brand||'').slice(0,90),title=String(meta.title||'').slice(0,120),cta=String(meta.cta||'Discover more').slice(0,80),date=String(meta.date||'').slice(0,40);
 const text=(str,y,size,color='#fff',lines=2)=>{ctx.fillStyle=color;ctx.textAlign='left';ctx.textBaseline='top';for(const [i,l] of titleLines(ctx,str,w*.72,size,lines).entries())ctx.fillText(l,w*.085,y+i*size*1.16);};
 ctx.save();ctx.globalAlpha=.65+.35*ease;
 if(stage==='opening'){
  fitImage(ctx,cover,w*.20,h*.18,w*.55,h*.44,1,false);text(brand,h*.08,w*.036,light,1);text(title,h*.66,w*.066,'#fff',3);
 }else if(stage==='motion'){
  if(scene){fitImage(ctx,scene,w*.07,h*.12,w*.78,h*.52,1+local*.015,true);}
  else{ctx.save();ctx.translate(w*.45,h*.4);ctx.rotate(time*.16*motion);for(let i=0;i<12;i++){ctx.strokeStyle=i%2?accent:light;ctx.globalAlpha=.24+drive*.18;ctx.lineWidth=3;const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(Math.cos(a)*w*.12,Math.sin(a)*w*.12);ctx.lineTo(Math.cos(a)*w*.5,Math.sin(a)*w*.5);ctx.stroke();}ctx.restore();}
  text(title,h*.69,w*.055,'#fff',2);
 }else if(stage==='reveal'){
  fitImage(ctx,cover,w*.075,h*.09,w*.79,h*.72,1,true);
 }else{
  fitImage(ctx,cover,w*.24,h*.08,w*.42,h*.43,1,true);text(title,h*.52,w*.056,'#fff',3);text(cta,h*.72,w*.048,light,1);text(date,h*.785,w*.034,'#fff',1);
 }
 ctx.restore();
 // A subtle compact spectrum within the platform-safe area, never covering title or CTA.
 ctx.fillStyle='rgba(0,0,0,.26)';ctx.fillRect(w*.08,h*.85,w*.72,h*.065);
 for(let i=0;i<32;i++){const v=(frequency[Math.floor(i*3)]||0)/255;ctx.fillStyle=i%3?accent:light;ctx.fillRect(w*.09+i*w*.70/32,h*.90-(3+v*h*.035),w*.013,3+v*h*.035);}
}
function frame(ctx,cover,frequency,time,duration,style,scene=null,settings={}){
 if(styles.slice(0,4).includes(style))return cinematicFrame(ctx,cover,frequency,time,duration,style,scene,settings);
 const w=ctx.canvas.width,h=ctx.canvas.height;ctx.fillStyle='#0a0e17';ctx.fillRect(0,0,w,h);
 let energy=0;for(let i=0;i<32;i++)energy+=frequency[i]||0;energy/=32*255;
 const scale=Math.max(w/cover.width,h/cover.height)*(style==='Artwork pulse'?1+energy*.035:1+time/duration*.055),dw=cover.width*scale,dh=cover.height*scale;
 ctx.drawImage(cover,(w-dw)/2,(h-dh)/2,dw,dh);
 if(scene){const alpha=sceneMix(time,duration),z=Math.max(w/scene.width,h/scene.height)*(1+Math.max(0,time/duration)*.08),sw=scene.width*z,sh=scene.height*z;ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(scene,(w-sw)/2,(h-sh)/2,sw,sh);ctx.restore();}
 const grad=ctx.createLinearGradient(0,h*.72,0,h);grad.addColorStop(0,'rgba(0,0,0,0)');grad.addColorStop(1,'rgba(0,0,0,.72)');ctx.fillStyle=grad;ctx.fillRect(0,h*.72,w,h*.28);
 const count=48,bar=w*.84/count;for(let i=0;i<count;i++){const v=(frequency[Math.min(frequency.length-1,Math.floor(Math.pow(i/(count-1),1.7)*180))]||0)/255,bh=3+Math.pow(v,1.4)*h*.095;ctx.fillStyle='rgba(255,255,255,'+(.45+v*.55)+')';ctx.fillRect(w*.08+i*bar,h*.89-bh,bar*.66,bh);}
 ctx.fillStyle='rgba(255,255,255,.25)';ctx.fillRect(w*.08,h*.92,w*.84,3);ctx.fillStyle='#fff';ctx.fillRect(w*.08,h*.92,w*.84*Math.min(1,time/duration),3);
}
async function render({audio,cover,start,length,style,scene,meta,seed=0,signal,onProgress}){
 const mime=supportedMime(),AC=globalThis.AudioContext||globalThis.webkitAudioContext;
 if(!mime||!AC||!cover.captureStream)throw Error('Your browser cannot create an audio video. Try a current desktop Chrome or Edge browser.');
 const clip=clampClip(audio.duration,start,length);if(!clip.length)throw Error('No audio clip selected.');
 if(signal?.aborted)throw Error('Video creation cancelled.');
 const analysis=analyseClip(audio.getChannelData(0),audio.sampleRate,clip.start,clip.length),plan=scenePlan(clip.length,analysis.peaks),settings={analysis,plan,meta,seed};
 const ctx=new AC(),cv=document.createElement('canvas');cv.width=720;cv.height=1280;const g=cv.getContext('2d'),frequency=new Uint8Array(512);let source,rec,stream,frameId,visibility,abort,timeout,started=false;
 try{
  await ctx.resume();if(signal?.aborted)throw Error('Video creation cancelled.');
  const dest=ctx.createMediaStreamDestination(),analyser=ctx.createAnalyser();analyser.fftSize=1024;source=ctx.createBufferSource();source.buffer=audio;source.connect(analyser);analyser.connect(dest);
  frame(g,cover,frequency,0,clip.length,style,scene,settings);
  stream=cv.captureStream(24);for(const track of dest.stream.getAudioTracks())stream.addTrack(track);
  rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:2500000,audioBitsPerSecond:128000});const chunks=[];
  const done=new Promise((resolve,reject)=>{rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};rec.onerror=()=>reject(Error('The browser could not render the video.'));rec.onstop=()=>{if(signal?.aborted||document.hidden)reject(Error('Video creation cancelled. Keep the editor visible while creating the video.'));else resolve(new Blob(chunks,{type:rec.mimeType||mime}));};});
  const stop=()=>{if(rec.state==='recording')rec.stop();};abort=stop;signal?.addEventListener('abort',abort,{once:true});visibility=()=>{if(document.hidden)stop();};document.addEventListener('visibilitychange',visibility);
  const t0=ctx.currentTime+.05;rec.start(250);started=true;source.onended=stop;source.start(t0,clip.start,clip.length);
  const draw=()=>{if(rec.state!=='recording')return;const t=Math.max(0,ctx.currentTime-t0);analyser.getByteFrequencyData(frequency);frame(g,cover,frequency,t,clip.length,style,scene,settings);onProgress?.(Math.min(1,t/clip.length));frameId=requestAnimationFrame(draw);};draw();
  timeout=setTimeout(stop,(clip.length+3)*1000);
  const blob=await done;if(!blob.size)throw Error('No video was recorded.');return {blob,mime:blob.type,clip};
 }finally{clearTimeout(timeout);cancelAnimationFrame(frameId);signal?.removeEventListener('abort',abort);if(visibility)document.removeEventListener('visibilitychange',visibility);if(rec?.state==='recording')rec.stop();if(started)try{source.stop();}catch{}stream?.getTracks().forEach(t=>t.stop());await ctx.close();}
}
return {chooseClip,clampClip,supportedMime,decode,render,sceneMix,styles,analyseClip,scenePlan,sceneAt,frame};
});
