(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DTRMSTraining=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const steps=[
{id:'plan',title:'Plan the release',desc:'Choose a clear audience, goal and budget.',fields:[['name','Release title','text'],['audience','Who should hear it?','text'],['goal','What do you want to achieve?','text'],['budget','Budget (£)','number']],example:{name:'Underground Frequencies EP',audience:'UK underground drum & bass and jungle fans',goal:'100 release link clicks',budget:'100'},help:'A strong campaign has one measurable goal, a specific audience and a budget. Use the fictional example or write your own practice answers.',required:['name','audience','goal','budget']},
{id:'research',title:'Find suitable creators',desc:'Review a simulated search result and record evidence.',fields:[['creator','Choose a fictional creator','creator'],['evidence','Why might this creator be relevant?','textarea']],example:{creator:'night',evidence:'The fictional Night Circuit channel posts jungle mixes and discusses independent DnB releases.'},help:'Compare the practice search results. Choose a creator based on relevance, not follower numbers. In a real campaign you would open the original source and verify its details.',required:['creator','evidence']},
{id:'shortlist',title:'Assess and shortlist',desc:'Use the same suitability criteria as a real campaign.',fields:[['genre','Does their content match your genre?','check'],['audienceFit','Does their audience match yours?','check'],['activity','Recent relevant activity?','check'],['engagement','Relevant interactions?','check'],['formatFit','Suitable content format?','check']],example:{genre:'Yes',audienceFit:'Yes',activity:'Yes',engagement:'No',formatFit:'Yes'},help:'The score is based on your observations, not a prediction. Check each item before deciding whether to shortlist. A lower score is a valid learning outcome.',required:['genre','audienceFit','activity','engagement','formatFit']},
{id:'artwork',title:'Design a promotional graphic',desc:'Edit the text and colours on a practice design.',fields:[['headline','Headline','text'],['subhead','Subtitle','text'],['theme','Colour theme','theme'],['format','Graphic size','format']],example:{headline:'UNDERGROUND FREQUENCIES — PRACTICE',subhead:'Drum & bass / jungle · Fictional release',theme:'Dark Trooper red',format:'Square post'},help:'Choose a layout and check the preview. Real promotional artwork keeps words separate from the background. Practice artwork is visibly labelled and cannot be published from the tutor.',required:['headline','subhead','theme','format']},
{id:'outreach',title:'Write a creator introduction',desc:'Practise making outreach personal and respectful.',fields:[['personal','Personal reason for contacting this fictional creator','textarea'],['message','Editable message (practice only)','textarea']],example:{personal:'Your fictional recent mix features independent jungle releases.',message:'Hi [fictional creator], I am practising a campaign for Underground Frequencies EP. Your recent example mix suits our audience. Would you be interested in discussing a collaboration? No worries if it is not a fit. This is a training example, not a real message.'},help:'Mention a genuine detail in real campaigns and check contact preferences. In this exercise all creators are fictional. The message remains inside the tutor.',required:['personal','message']},
{id:'collaboration',title:'Plan a collaboration',desc:'Agree what would be delivered and review the budget.',fields:[['deliverables','Proposed deliverables','textarea'],['fee','Example fee (£)','number'],['terms','Rights, disclosure and approval','textarea']],example:{deliverables:'One 20-second short video featuring a cleared music clip',fee:'25',terms:'Agree usage rights, clear advertising disclosure, approval before publication and reporting in writing.'},help:'This is a simulated proposal, not a contract. Check deliverables, dates, fees and permissions before agreeing any real work.',required:['deliverables','fee','terms']},
{id:'calendar',title:'Plan launch activities',desc:'Select the actions that should be scheduled.',fields:[['teaser','Prepare a teaser before release','toggle'],['launch','Publish approved launch content on release day','toggle'],['review','Review measured results after release','toggle']],example:{teaser:'yes',launch:'yes',review:'yes'},help:'Plan tasks before, during and after launch. Only mark real tasks complete once they have actually happened. Here all actions are simulated.',required:['teaser','launch','review']},
{id:'results',title:'Review campaign performance',desc:'Interpret fictional figures and identify an improvement.',fields:[['spend','Simulated spend (£)','number'],['views','Simulated impressions','number'],['clicks','Simulated link clicks','number'],['learning','What would you improve next time?','textarea']],example:{spend:'50',views:'5000',clicks:'120',learning:'Try two different teasers and compare measured link clicks before investing more.'},help:'Use actual source reports for real campaigns. These figures are invented for practice. Cost per click is spend divided by clicks; it is not a guarantee of sales.',required:['spend','views','clicks','learning']}
];
const creators=[{id:'night',name:'Night Circuit (fictional)',detail:'Practice profile: independent DnB and jungle mixes; regular niche discussions.'},{id:'pulse',name:'Pulse Garden (fictional)',detail:'Practice profile: broad electronic music coverage; audience relevance uncertain.'},{id:'static',name:'Static Avenue (fictional)',detail:'Practice profile: unrelated lifestyle videos; weak genre fit.'}];
function fresh(){return {version:1,index:0,answers:{},completed:[],finished:false};}
function normalize(t){if(!t||t.version!==1||!t.answers||!Array.isArray(t.completed))return fresh();return {...t,index:Math.min(steps.length-1,Math.max(0,Math.floor(Number(t.index)||0))),finished:t.finished===true};}
function validate(step,values){for(const key of step.required){if(String(values[key]??'').trim()==='')return 'Please complete each highlighted field.';}
for(const [key,,type] of step.fields){const v=values[key];if(type==='number'&&(!Number.isFinite(Number(v))||Number(v)<0||Number(v)>1000000000))return 'Enter a valid non-negative number.';if(type==='check'&&!['Yes','No'].includes(v))return 'Choose Yes or No for every assessment.';if(type==='toggle'&&v!=='yes')return 'Select all three stages of the launch plan.';if(type==='creator'&&!creators.some(c=>c.id===v))return 'Choose a fictional creator.';}
return '';}
function score(v,M){return M.assess({evidence:'Simulated practice evidence',reviewedOn:'2026-01-01',fit:{genre:v.genre,audience:v.audienceFit,activity:v.activity,engagement:v.engagement,format:v.formatFit}});}
function advance(t,values){const s=steps[t.index],error=validate(s,values);if(error)return {error};const answers={...t.answers,[s.id]:Object.fromEntries(s.fields.map(([k])=>[k,String(values[k]??'').slice(0,2000)]))},completed=Array.from(new Set([...t.completed,s.id]));return {state:{...t,answers,completed,index:Math.min(t.index+1,steps.length-1),finished:t.index===steps.length-1&&completed.length===steps.length}};}
function progress(t){return Math.round(100*steps.filter(s=>t.completed.includes(s.id)).length/steps.length);}
function example(t){const s=steps[t.index],v={...s.example};if(s.id==='shortlist'){const creator=t.answers.research?.creator;if(creator==='static')Object.assign(v,{genre:'No',audienceFit:'No',activity:'Yes',engagement:'No',formatFit:'No'});else if(creator==='pulse')Object.assign(v,{genre:'Yes',audienceFit:'No',activity:'Yes',engagement:'Yes',formatFit:'Yes'});}if(s.id==='outreach'){const c=creators.find(x=>x.id===t.answers.research?.creator);if(c)v.message=v.message.replace('[fictional creator]',c.name);}return v;}

const fieldHints={
 name:'Use the title of the release, not your own name. In this exercise we are promoting a fictional EP.',
 audience:'Choose one or more groups most likely to enjoy the music: genre, location and listening habits. Avoid "everyone".',
 goal:'Pick one measurable outcome, such as 100 release link clicks. A goal like "get more exposure" is too vague to measure.',
 budget:'Enter the total amount you would be comfortable spending, in pounds, without the £ sign. Zero is valid.',
 creator:'Read the fictional profiles above. Select the one whose content and audience best match the campaign.',
 evidence:'Describe a specific detail from the profile and explain why it fits. Do not invent follower numbers.',
 genre:'Check whether the content matches the musical genre you are promoting.',
 audienceFit:'Check whether the likely listeners match the audience you chose.',
 activity:'Check whether there is evidence of recent relevant posts.',
 engagement:'Look for genuine relevant interaction. If evidence is weak, choose No.',
 formatFit:'Decide whether the creator uses a format that suits this promotion.',
 headline:'Use a short, readable headline. The release title is usually enough.',
 subhead:'Add a concise supporting detail, such as genre or release date.',
 theme:'Choose a colour scheme that fits the mood and keeps text readable.',
 format:'Choose square for a general feed graphic, portrait or story for vertical content.',
 personal:'Mention something specific that you genuinely observed about the creator and why it fits.',
 message:'Introduce the label, explain the reason for contact, ask one simple question and make declining easy.',
 deliverables:'Describe exactly what would be produced, for example one 20-second video.',
 fee:'Enter the proposed total fee in pounds. Zero can represent an agreed unpaid collaboration.',
 terms:'Record disclosure, permission to use music and imagery, approval and reporting arrangements.',
 teaser:'Plan a short piece of approved content before launch.',
 launch:'Prepare approved content for release day.',
 review:'Schedule a review of actual results after launch.',
 spend:'Enter the total fictional expenditure, including relevant promotional fees.',
 views:'Enter the reported number of impressions for the chosen measurement period.',
 clicks:'Enter the reported number of outbound link clicks in that same period.',
 learning:'Choose one change you would test next time and explain how you would measure it.'
};
function fieldHint(key){return fieldHints[key]||'Use the example as a starting point and adapt it to the campaign.';}

return {fieldHint,steps,creators,fresh,normalize,validate,advance,progress,example,score};
});
