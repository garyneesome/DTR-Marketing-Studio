// Matching is exact and deliberately conservative. Unknown or ambiguous
// legacy consent topics do not broaden the eligible audience.
export function parseTopics(raw,allowed){
 if(raw===null||raw==='')return [];
 let list;try{list=JSON.parse(raw);}catch{return null;}
 if(!Array.isArray(list)||list.length>12||list.some(t=>typeof t!=='string'||!allowed.includes(t)))return null;
 return [...new Set(list)];
}
export function parseSections(raw,allowed){
 if(raw===null||raw==='')return [];
 let list;try{list=JSON.parse(raw);}catch{return null;}
 if(!Array.isArray(list)||list.length<2||list.length>8)return null;
 const sections=[];
 for(const item of list){
  if(!item||typeof item!=='object'||Array.isArray(item)||Object.keys(item).some(k=>!['title','text','interest'].includes(k))||typeof item.title!=='string'||typeof item.text!=='string'||!allowed.includes(item.interest)||!item.title.trim()||item.title.length>180||!item.text.trim()||item.text.length>3000)return null;
  sections.push({title:item.title.trim(),text:item.text.trim(),interest:item.interest});
 }
 return sections;
}
export function topicList(raw){
 try{const list=JSON.parse(raw);return Array.isArray(list)?list.filter(t=>typeof t==='string'):[];}catch{return [];}
}
export function selectedSections(body,topics){
 return Array.isArray(body.sections)?body.sections.filter(s=>topics.includes(s.interest)):[];
}
export function matchingTopics(snapshot,current){
 return topicList(snapshot).filter(t=>topicList(current).includes(t));
}
export function messageBody(body,{test=false,topics=[]}={}){
 if(!body.sections?.length)return body.body;
 const sections=test?body.sections:selectedSections(body,topics);
 if(!sections.length)throw Error('No matching consented sections');
 return [body.body,...sections.map(s=>s.title+'\n\n'+s.text)].filter(Boolean).join('\n\n');
}
