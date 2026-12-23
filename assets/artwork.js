(function(){
'use strict';
const formats={'Square post':[1080,1080],'Portrait feed':[1080,1350],'Story / short video cover':[1080,1920],'Landscape promotion':[1200,630],'Release cover':[3000,3000]};
const themes={'Midnight blue':['#101829','#245dba'],'Dark Trooper red':['#170f16','#bb2439'],'Jungle green':['#10221e','#26856b'],'Purple pulse':['#1d1331','#8752c5'],'Rose salon':['#442339','#b85e87'],'Warm café':['#41291e','#b77945'],'Estate blue':['#16324c','#4385b7'],'Retail coral':['#502f2d','#d36952'],'Restaurant olive':['#293924','#779657'],'Pub amber':['#3e2918','#b78736']};
const legacyLayouts=['Release announcement','Radio show','Countdown','Merchandise / service','Minimal cover'];
const sectorTags={'Recording session':'STUDIO SESSION','Studio tour':'STUDIO TOUR','Production tip':'PRODUCTION TIP','Salon spotlight':'SALON SPOTLIGHT','Appointment invitation':'APPOINTMENTS','Haircare tip':'HAIRCARE TIP','Client transformation':'TRANSFORMATION','Menu spotlight':'MENU SPOTLIGHT','Seasonal drinks':'SEASONAL DRINKS','Visit the café':'COME AND VISIT','Café event':'CAFÉ EVENT','Property spotlight':'PROPERTY SPOTLIGHT','Viewing invitation':'VIEWING INVITATION','Valuation invitation':'PROPERTY VALUATION','Property guidance':'PROPERTY GUIDANCE','New arrivals':'NEW ARRIVALS','Gift guide':'GIFT GUIDE','Shop event':'SHOP EVENT','Product spotlight':'PRODUCT SPOTLIGHT','Collection reveal':'COLLECTION REVEAL','Restock notice':'RESTOCK UPDATE','Product guide':'PRODUCT GUIDE','Dish spotlight':'DISH SPOTLIGHT','Table invitation':'TABLE BOOKINGS','Seasonal menu':'SEASONAL MENU','Takeaway spotlight':'TAKEAWAY','Pub event':'WHAT’S ON','Quiz night':'QUIZ NIGHT','Food spotlight':'FOOD SPOTLIGHT','Venue invitation':'COME AND VISIT','Service spotlight':'SERVICE SPOTLIGHT','Availability update':'AVAILABILITY','Helpful guide':'HELPFUL GUIDE','Quote invitation':'REQUEST A QUOTE','Business spotlight':'BUSINESS SPOTLIGHT','Product or service showcase':'DISCOVER MORE','Business announcement':'BUSINESS UPDATE'};
const layouts=[...legacyLayouts,...Object.keys(sectorTags)];
const color=(s,f)=>/^#[0-9a-f]{6}$/i.test(s||'')?s:f;
const clip=(s,n)=>String(s??'').slice(0,n);
function defaults(c,brand){const type=c.type||'',nonMusic=window.DTRMSModel?.isBusinessCampaign(c)??(!!c.businessType&&!['Recording studio','Dark Trooper Recordings','music','dtr'].includes(c.businessType)),theme=nonMusic&&Object.hasOwn(themes,c.identity?.theme)?c.identity.theme:'Midnight blue';return {format:'Square post',layout:window.DTRMSModel?.artworkLayoutForCampaign(c)||(nonMusic?'Merchandise / service':type==='Radio show'?'Radio show':type==='Merchandise'?'Merchandise / service':'Release announcement'),theme,brand:clip(brand,100),headline:clip(c.name,120),subhead:clip(c.genre||type,120),date:clip(c.date,30),cta:nonMusic?(window.DTRMSModel?.businessChoiceValues(window.DTRMSModel.campaignBusinessProfile(c),'cta')?.[0]||'Find out more'):'Find out more',accent:'#6cb4ff',shade:65,align:'Left',brief:nonMusic?'Editorial artwork for '+clip(c.genre||type,90)+', natural light, clear composition, brand colours, space for typography.':'Abstract underground electronic music artwork, atmospheric lighting, dynamic textures, high contrast, dark background with negative space for typography.'};}
function clean(d){d=d||{};return {format:Object.hasOwn(formats,d.format)?d.format:'Square post',layout:layouts.includes(d.layout)?d.layout:layouts[0],theme:Object.hasOwn(themes,d.theme)?d.theme:'Midnight blue',brand:clip(d.brand,100),headline:clip(d.headline,120),subhead:clip(d.subhead,120),date:clip(d.date,30),cta:clip(d.cta,100),accent:color(d.accent,'#6cb4ff'),shade:Math.max(0,Math.min(90,Number.isFinite(Number(d.shade))?Number(d.shade):65)),align:d.align==='Centre'?'Centre':'Left',brief:clip(d.brief,1000)};}
function wrap(ctx,text,max){const lines=[];for(const paragraph of String(text).split('\n')){let line='';for(const word of paragraph.split(/\s+/).filter(Boolean)){let next=line?line+' '+word:word;if(ctx.measureText(next).width<=max){line=next;continue;}if(line){lines.push(line);line='';}for(const ch of word){if(ctx.measureText(line+ch).width>max&&line){lines.push(line);line=ch;}else line+=ch;}}if(line)lines.push(line);}return lines;}
function textBlock(ctx,text,x,y,width,height,start,min,weight,fill,align){if(!text)return;let size=start,lines=[];for(;size>=min;size-=Math.max(1,Math.ceil(start/40))){ctx.font=weight+' '+size+'px Arial, sans-serif';lines=wrap(ctx,text,width);if(lines.length*size*1.16<=height)break;}size=Math.max(min,size);ctx.font=weight+' '+size+'px Arial, sans-serif';lines=wrap(ctx,text,width);const maxLines=Math.max(1,Math.floor(height/(size*1.16)));if(lines.length>maxLines){lines=lines.slice(0,maxLines);let last=lines[maxLines-1];while(last&&ctx.measureText(last+'…').width>width)last=last.slice(0,-1);lines[maxLines-1]=last+'…';}ctx.textAlign=align;ctx.textBaseline='top';ctx.fillStyle=fill;lines.forEach((line,i)=>ctx.fillText(line,x,y+i*size*1.16,width));}
function cover(ctx,img,w,h){const scale=Math.max(w/img.naturalWidth,h/img.naturalHeight),sw=img.naturalWidth*scale,sh=img.naturalHeight*scale;ctx.drawImage(img,(w-sw)/2,(h-sh)/2,sw,sh);}
function fitImage(ctx,img,w,h,theme='Midnight blue',safe=false){
 const [dark,accent]=themes[theme]||themes['Midnight blue'],gradient=ctx.createLinearGradient(0,0,w,h);gradient.addColorStop(0,dark);gradient.addColorStop(1,accent);ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
 const vertical=h/w>1.65,pad=safe&&vertical?w*.10:0,top=safe&&vertical?h*.12:0,bottom=safe&&vertical?h*.20:0;
 const scale=Math.min((w-pad*2)/img.naturalWidth,(h-top-bottom)/img.naturalHeight),iw=img.naturalWidth*scale,ih=img.naturalHeight*scale;
 ctx.drawImage(img,(w-iw)/2,top+(h-top-bottom-ih)/2,iw,ih);
}
// Render previews at their actual raster size while preserving full-size logical
// coordinates, font fitting, margins and image crop. Export callers omit maxEdge.
function artworkSurface(canvas,w,h,maxEdge){
 const scale=Number.isFinite(maxEdge)&&maxEdge>0?Math.min(1,maxEdge/Math.max(w,h)):1;
 canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
 const ctx=canvas.getContext('2d');if(scale<1)ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);return ctx;
}
function drawImageOnly(canvas,format,theme,image,fit,maxEdge){
 const [w,h]=formats[format]||formats['Square post'];
 const ctx=artworkSurface(canvas,w,h,maxEdge);if(fit==='Preserve artwork')fitImage(ctx,image,w,h,theme,true);else cover(ctx,image,w,h);
}
function draw(canvas,raw,background,logo,maxEdge){const d=clean(raw),[w,h]=formats[d.format];const ctx=artworkSurface(canvas,w,h,maxEdge),unit=Math.min(w,h),safe=raw.fit==='Preserve artwork'&&h/w>1.65,margin=Math.round(unit*(safe ? .13 : .085)),[dark,accent]=themes[d.theme];
const grad=ctx.createLinearGradient(0,0,w,h);grad.addColorStop(0,dark);grad.addColorStop(1,accent);ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
if(background){if(raw.fit==='Preserve artwork')fitImage(ctx,background,w,h,d.theme,safe);else cover(ctx,background,w,h);}else{ctx.save();
const glow=ctx.createRadialGradient(w*.78,h*.35,0,w*.78,h*.35,unit*.8);glow.addColorStop(0,accent);glow.addColorStop(1,'rgba(0,0,0,0)');ctx.globalAlpha=.7;ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
for(let i=0;i<18;i++){const t=i/17;ctx.beginPath();ctx.strokeStyle=i%4===0?'#ffffff':accent;ctx.globalAlpha=.08+.22*(1-t);ctx.lineWidth=unit*(.003+.009*t);for(let j=0;j<=80;j++){const u=j/80,px=w*u,py=h*(.32+t*.45)+unit*(.10+.04*t)*Math.sin(u*7+t*5)+unit*.055*Math.sin(u*15-t*3);if(j===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}ctx.stroke();}
ctx.restore();}
const overlay=ctx.createLinearGradient(0,0,0,h);overlay.addColorStop(0,'rgba(0,0,0,'+Math.min(.92,d.shade/100+.12)+')');overlay.addColorStop(.45,'rgba(0,0,0,'+d.shade/100*.50+')');overlay.addColorStop(1,'rgba(0,0,0,'+Math.min(.95,d.shade/100+.16)+')');ctx.fillStyle=overlay;ctx.fillRect(0,0,w,h);
const align=d.align==='Centre'?'center':'left',x=align==='center'?w/2:margin,usable=w-2*margin,white='#ffffff';let top=safe?Math.max(margin,Math.round(h*.12)):margin;
if(logo){const ratio=Math.min(unit*.18/logo.naturalWidth,unit*.105/logo.naturalHeight),lw=logo.naturalWidth*ratio,lh=logo.naturalHeight*ratio;ctx.drawImage(logo,align==='center'?(w-lw)/2:margin,top,lw,lh);top+=lh+unit*.025;}
textBlock(ctx,d.brand,x,top,usable,unit*.12,unit*.043,unit*.024,'700',white,align);
const minimal=d.layout==='Minimal cover',radio=d.layout==='Radio show',countdown=d.layout==='Countdown',service=d.layout==='Merchandise / service',tag=sectorTags[d.layout]||(minimal?'':radio?'ON AIR':countdown?'COUNTDOWN':service?'DISCOVER MORE':'NEW RELEASE');
const photoLed=background&&h>=w&&['Property spotlight','Product spotlight','Dish spotlight','Menu spotlight','Client transformation','New arrivals','Collection reveal','Service spotlight'].includes(d.layout);
const headlineY=Math.max(h*(photoLed?.39:.30),top+unit*.13),footerY=h-margin-unit*.24-(safe?Math.round(h*.12):0);
if(tag)textBlock(ctx,tag,x,headlineY-unit*.085,usable,unit*.055,unit*.037,unit*.025,'700',d.accent,align);
textBlock(ctx,d.headline,x,headlineY,usable,Math.max(unit*.18,footerY-headlineY-unit*.15),unit*(countdown?.135:.108),unit*.044,'800',white,align);
textBlock(ctx,d.subhead,x,footerY-unit*.09,usable,unit*.10,unit*.046,unit*.027,'500',white,align);
ctx.fillStyle=d.accent;ctx.fillRect(align==='center'?(w-unit*.14)/2:margin,footerY+unit*.035,unit*.14,unit*.009);
textBlock(ctx,d.date,x,footerY+unit*.065,usable,unit*.075,unit*.045,unit*.027,'700',white,align);
textBlock(ctx,d.cta,x,footerY+unit*.155,usable,unit*.105,unit*.041,unit*.025,'600',white,align);
return d;}
function imageFromData(data){return new Promise((resolve,reject)=>{if(typeof data!=='string'||data.length>8000000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data)){reject(Error('Choose a supported PNG, JPEG or WebP image.'));return;}const img=new Image();img.onload=()=>img.naturalWidth>0&&img.naturalHeight>0&&img.naturalWidth*img.naturalHeight<=16000000?resolve(img):reject(Error('Image is too large.'));img.onerror=()=>reject(Error('Image could not be opened.'));img.src=data;});}
function readFile(file,max=5500000){return new Promise((resolve,reject)=>{if(!file||file.size>max){reject(Error('File exceeds the size limit.'));return;}const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('File could not be read.'));r.readAsDataURL(file);});}
async function phonePhoto(file){
 if(!file||file.size>24000000)throw Error('Choose a photo up to 24 MB.');
 if(!/^image\/(png|jpeg|webp|heic|heif)$/i.test(file.type)&&!(/\.(heic|heif|jpg|jpeg|png|webp)$/i.test(file.name||'')&&!file.type))throw Error('Choose a PNG, JPEG, WebP or a phone photo your browser can open.');
 if(file.size<=5500000&&/^image\/(png|jpeg|webp)$/.test(file.type)){const data=await readFile(file);try{await imageFromData(data);return {data,resized:false};}catch{}}
 const url=URL.createObjectURL(file);
 try{const img=await new Promise((resolve,reject)=>{const el=new Image();el.onload=()=>resolve(el);el.onerror=()=>reject(Error('This phone photo format cannot be opened here. Export it as JPEG or PNG using your photo app.'));el.src=url;});if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>64000000)throw Error('Choose a smaller photo or export a JPEG from your photo app.');
 const scale=Math.min(1,2048/Math.max(img.naturalWidth,img.naturalHeight)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(img.naturalWidth*scale));cv.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=cv.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,cv.width,cv.height);ctx.drawImage(img,0,0,cv.width,cv.height);const data=cv.toDataURL('image/jpeg',.85);await imageFromData(data);return {data,resized:true};}finally{URL.revokeObjectURL(url);}
}
function saveFile(name,blob){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
window.DTRMSArt={formats,themes,layouts,legacyLayouts,defaults,clean,draw,drawImageOnly,imageFromData,readFile,phonePhoto,saveFile};
})();
