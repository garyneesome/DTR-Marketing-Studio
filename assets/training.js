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
// Fictional sector examples are stored on the practice state so switching the
// real workspace does not silently replace an unfinished exercise.
const scenarios={
 hair:['Practice salon appointments','Local clients','20 booking-page visits','Salon service appointments','A fictional service announcement'],
 coffee:['Practice café menu','Local residents','30 menu-page visits','Coffee and cake','A fictional menu highlight'],
 property:['Practice property viewing','Local home buyers','10 viewing-page visits','Property viewings','A fictional property listing'],
 retail:['Practice seasonal collection','Local shoppers','25 collection-page visits','Seasonal collections','A fictional shop promotion'],
 online:['Practice product launch','Online shoppers','40 product-page visits','New arrivals','A fictional product promotion'],
 restaurant:['Practice seasonal menu','Local diners','20 booking-page visits','Seasonal menu','A fictional dining promotion'],
 pub:['Practice quiz night','Local adults','15 event-page visits','Quiz night','A fictional pub event'],
 services:['Practice service enquiries','Local customers','15 service-page visits','Service benefits','A fictional service promotion'],
 custom:['Practice business promotion','Potential customers','20 website visits','Products and services','A fictional business promotion']
};
function practiceProfile(t){const p=t?.profile;if(p&&Object.prototype.hasOwnProperty.call(scenarios,p.id))return {id:p.id,label:String(p.label||p.id).slice(0,100)};return {id:'music',label:'Recording studio'};}
function scenario(t){return scenarios[practiceProfile(t).id]||null;}
function creatorsFor(t){const a=scenario(t);return !a?creators:[
 {id:'night',name:'Your own business page (fictional)',detail:'Practice evidence: recent relevant posts about '+a[3].toLowerCase()+', reaching the intended customers.'},
 {id:'pulse',name:'Local community noticeboard (fictional)',detail:'Practice evidence: relevant local audience, but posting permission and audience fit are uncertain.'},
 {id:'static',name:'Unrelated interests page (fictional)',detail:'Practice evidence: recent posts about an unrelated hobby, with no clear customer fit.'}
];}
function stepsFor(t){
 const a=scenario(t);if(!a)return steps;
 const [name,audience,goal,topic,detail]=a,theme=({hair:'Rose salon',coffee:'Warm café',property:'Estate blue',retail:'Retail coral',online:'Purple pulse',restaurant:'Restaurant olive',pub:'Pub amber',services:'Estate blue',custom:'Midnight blue'})[practiceProfile(t).id];
 const edits={
 plan:{title:'Plan your promotion',desc:'Choose a customer audience, measurable goal and budget.',fields:[['name','Promotion title','text'],['audience','Who are your customers?','text'],['goal','What do you want to achieve?','text'],['budget','Budget (£)','number']],example:{name,audience,goal,budget:'0'},help:'Pick one measurable customer goal. Use the fictional example or enter your own practice answers. A free campaign can have a zero budget.'},
 research:{title:'Choose where to promote',desc:'Compare fictional options for reaching customers.',fields:[['creator','Choose a fictional channel','creator'],['evidence','Why would this channel suit your customers?','textarea']],example:{creator:'night',evidence:'The sample business page has recent relevant posts about '+topic.toLowerCase()+'.'},help:'Your own page can be the simplest place to start. In a real promotion, verify the audience and any group rules before posting.'},
 shortlist:{title:'Check the channel fits',fields:[['genre','Does the topic match your promotion?','check'],['audienceFit','Does it reach the right customers?','check'],['activity','Recent relevant activity?','check'],['engagement','Evidence of relevant interactions?','check'],['formatFit','Suitable post format?','check']],help:'Review evidence instead of guessing. The score measures the checks you recorded, not actual customer results.'},
 artwork:{example:{headline:name.toUpperCase(),subhead:detail,theme,format:'Square post'},help:'Make a readable headline and choose a suitable design. Practice artwork is visibly labelled and cannot be published from the tutor.'},
 outreach:{title:'Write a customer-facing post',desc:'Practise a short, factual caption for your own business channel.',fields:[['personal','What is the useful customer benefit?','textarea'],['message','Editable caption (practice only)','textarea']],example:{personal:'Give customers a clear reason to visit the website.',message:detail+'. Explore the example website to learn more. All information in this exercise is fictional.'},help:'Lead with a genuine customer benefit, avoid invented prices or offers, and finish with a clear next step. This is not sent anywhere.'},
 collaboration:{title:'Plan your content',desc:'Decide what to create and what it will cost.',fields:[['deliverables','What will you prepare?','textarea'],['fee','Example creation budget (£)','number'],['terms','Image rights, accurate details and approval','textarea']],example:{deliverables:'One Facebook post and one Instagram feed post',fee:'0',terms:'Use approved imagery, verify details and review before publishing.'},help:'A simple two-post plan on your own channels is fine. Check permissions for photos and confirm product or service claims.'},
 calendar:{title:'Plan publishing activities',fields:[['teaser','Prepare an early post','toggle'],['launch','Publish approved content on the promotion day','toggle'],['review','Review measured results afterwards','toggle']],help:'Plan when to prepare, publish and review. No real content will be posted in practice.'}
 };
 return steps.map(s=>({...s,...edits[s.id]}));
}
function fresh(profile){const t={version:1,index:0,answers:{},completed:[],finished:false};if(profile&&Object.prototype.hasOwnProperty.call(scenarios,profile.id))t.profile=practiceProfile({profile});return t;}
function normalize(t,profile){if(!t||t.version!==1||!t.answers||!Array.isArray(t.completed))return fresh(profile);return {...t,index:Math.min(steps.length-1,Math.max(0,Math.floor(Number(t.index)||0))),finished:t.finished===true};}
function validate(step,values,t){for(const key of step.required){if(String(values[key]??'').trim()==='')return 'Please complete each highlighted field.';}
for(const [key,,type] of step.fields){const v=values[key];if(type==='number'&&(!Number.isFinite(Number(v))||Number(v)<0||Number(v)>1000000000))return 'Enter a valid non-negative number.';if(type==='check'&&!['Yes','No'].includes(v))return 'Choose Yes or No for every assessment.';if(type==='toggle'&&v!=='yes')return 'Select all three stages of the promotion plan.';if(type==='creator'&&!creatorsFor(t).some(c=>c.id===v))return 'Choose a fictional option.';}
return '';}
function score(v,M){return M.assess({evidence:'Simulated practice evidence',reviewedOn:'2026-01-01',fit:{genre:v.genre,audience:v.audienceFit,activity:v.activity,engagement:v.engagement,format:v.formatFit}});}
function advance(t,values){const plan=stepsFor(t),s=plan[t.index],error=validate(s,values,t);if(error)return {error};const answers={...t.answers,[s.id]:Object.fromEntries(s.fields.map(([k])=>[k,String(values[k]??'').slice(0,2000)]))},completed=Array.from(new Set([...t.completed,s.id]));return {state:{...t,answers,completed,index:Math.min(t.index+1,plan.length-1),finished:t.index===plan.length-1&&completed.length===plan.length}};}
function progress(t){return Math.round(100*stepsFor(t).filter(s=>t.completed.includes(s.id)).length/steps.length);}
function example(t){const s=stepsFor(t)[t.index],v={...s.example};if(s.id==='shortlist'){const creator=t.answers.research?.creator;if(creator==='static')Object.assign(v,{genre:'No',audienceFit:'No',activity:'Yes',engagement:'No',formatFit:'No'});else if(creator==='pulse')Object.assign(v,{genre:'Yes',audienceFit:'No',activity:'Yes',engagement:'Yes',formatFit:'Yes'});}if(s.id==='outreach'&&!scenario(t)){const c=creators.find(x=>x.id===t.answers.research?.creator);if(c)v.message=v.message.replace('[fictional creator]',c.name);}return v;}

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
function fieldHint(key,t){const generic=scenario(t)?{name:'Use the title of the fictional promotion, not your own name.',audience:'Choose customers likely to be interested; avoid everyone.',goal:'Pick a measurable outcome, such as website or booking-page visits.',creator:'Compare the sample channels for relevance to this promotion.',evidence:'Describe a specific fictional detail that supports your decision.',genre:'Check if the topic matches the promotion.',audienceFit:'Check whether the intended customers match.',formatFit:'Choose a format suitable for the customer channel.',headline:'Keep the promotion headline short and readable.',subhead:'Add one useful detail about the fictional promotion.',personal:'State the benefit the customer would actually receive.',message:'Write an accurate caption with one clear next step, not an invented offer.',deliverables:'Choose what to prepare for your own channels.',fee:'Enter the example content budget. Zero is valid.',terms:'Record permission for photos, accurate claims and approval before publishing.',launch:'Prepare approved posts for the promotion day.'}:{};return generic[key]||fieldHints[key]||'Use the example as a starting point and adapt it to the campaign.';}

return {fieldHint,steps,stepsFor,creators,creatorsFor,practiceProfile,scenario,fresh,normalize,validate,advance,progress,example,score};
});
