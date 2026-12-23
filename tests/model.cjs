(function(){
const assert=require('node:assert/strict'),M=require('../assets/model.js');
{
 const rows=['scheduled','ready','manual','draft','published'].map((status,i)=>({campaign:'a',draft:String(i),exists:true,status}));
 const queue={overdue:[{kind:'task',id:'old'}],due:[...rows.map(r=>({kind:'promotion',campaignId:r.campaign,draftId:r.draft,id:r.status})),{kind:'followup',id:'call'}]};
 assert.deepEqual(M.focusTasks(queue,rows).map(t=>t.id),['call','ready','draft']);
 assert.deepEqual(M.focusTasks(queue,rows,{campaignId:'a',draftId:'1'}).map(t=>t.id),['call','manual','draft']);
 assert.deepEqual(M.focusTasks(queue,rows,{id:'call',campaignId:'a'}).map(t=>t.id),['old']);
 assert.deepEqual(M.focusTasks(queue,rows.map(r=>({...r,receipt:{}}))).map(t=>t.id),['call','old']);
}
{const rows=M.audienceResearchPlan({genre:'Jungle',audience:'UK music fans',goal:'Increase radio listeners'});assert.equal(rows.length,5);assert.equal(rows[0].id,'djs');assert.equal(rows.filter(o=>o.recommended).length,1);assert.equal(new Set(rows.map(o=>o.query)).size,5);assert.ok(rows.every(o=>o.query.includes('Jungle')&&o.query.length<=300));assert.equal(M.audienceResearchPlan({type:'Mentoring',goal:'5 enquiries'})[0].id,'community');assert.equal(M.audienceResearchPlan({goal:'50 new followers'})[0].id,'creators');assert.match(rows.find(o=>o.id==='playlists').query,/playlist curators/);}
{const profile={title:'Jungle DJ',profile:true,host:'instagram.com',reason:'Jungle music matches the campaign.'};assert.equal(M.researchResultGuide(profile,true).label,'Recommended to review');assert.match(M.researchResultGuide(profile,true).next,/recent posts/);assert.equal(M.researchResultGuide({...profile,alreadySaved:true},true).label,'Already in this campaign');assert.equal(M.researchResultGuide({title:'Radio directory',host:'example.org'},true).label,'Reference only');assert.match(M.researchResultGuide({title:'Unknown source'}).next,/actual person/);}
{const p={name:'Test DJ',url:'https://example.org/dj',fit:{genre:'Yes',audience:'Yes',activity:'Yes',engagement:'Yes',format:'Yes'},evidence:'Checked original profile',reviewedOn:'2026-01-01',permission:'Public business contact available'};assert.equal(M.contactVerificationGuide(p,'2027-01-01').step,'ready');assert.equal(M.contactVerificationGuide({...p,fit:{}},'2027-01-01').step,'fit');assert.equal(M.contactVerificationGuide({...p,permission:'Not checked'},'2027-01-01').step,'permission');assert.equal(M.contactVerificationGuide({...p,permission:'Do not contact'},'2027-01-01').step,'restricted');assert.equal(M.contactVerificationGuide({...p,reviewedOn:'2028-01-01'},'2027-01-01').step,'date');assert.equal(M.nextPotentialContact([{...p,id:'low',reviewDecision:'potential',leadPriority:40},{...p,id:'blocked',reviewDecision:'potential',leadPriority:99,permission:'Do not contact'},{...p,id:'high',reviewDecision:'potential',leadPriority:80}]).id,'high');}
{const profiles=M.audienceProfiles({type:'Music release',genre:'Jungle'});assert.equal(profiles.length,3);assert.match(profiles[0].name,/Jungle/);assert.equal(M.audienceProfiles({type:'Mentoring',genre:'Production'})[0].route,'community');assert.equal(M.audienceProfiles({type:'Radio show',genre:'DnB'})[0].route,'djs');const p={id:'a',name:'DJ A',stage:'Identified',shortlisted:true,fit:{genre:'Yes',audience:'Yes',activity:'Yes',engagement:'Yes',format:'Yes'},evidence:'Checked',reviewedOn:'2026-01-01',permission:'Public business contact available'};assert.equal(M.shortlistNextAction({contacts:[p]},'2027-01-10').kind,'introduction');assert.equal(M.shortlistNextAction({contacts:[{...p,history:[{kind:'Message sent'}]}]},'2027-01-10'),null);assert.equal(M.shortlistNextAction({contacts:[{...p,permission:'Do not contact'}]},'2027-01-10'),null);const due={...p,id:'b',name:'DJ B',followup:'2027-01-09',history:[{kind:'Message sent'}]};assert.equal(M.shortlistNextAction({contacts:[p,due]},'2027-01-10').id,'b');assert.equal(M.shortlistNextAction({contacts:[p,due],checked:{'follow-b':true}},'2027-01-10').id,'a');}
{const a={id:'a',name:'Old Jungle',genre:'Jungle',contacts:[{id:'p',name:'DJ A',url:'https://www.example.org/dj/',permission:'Invited contact',history:[{kind:'Message sent'}],fit:{genre:'Yes'},evidence:'Old evidence',reviewedOn:'2026-01-01'}]},b={id:'b',name:'New Jungle',genre:'Jungle',contacts:[],drafts:[],checked:{}};let rows=M.contactDirectory([a,b],b);assert.equal(rows.length,1);assert.equal(rows[0].previousSends,1);assert.ok(rows[0].matches.includes('jungle'));const reused=M.reuseContact(rows[0]);assert.equal(reused.permission,'Not checked');assert.equal(reused.evidence,'');assert.equal(reused.history,undefined);assert.equal(reused.shortlisted,false);assert.equal(M.canOutreach(reused),false);b.contacts.push(reused);assert.equal(M.reuseContact(M.contactDirectory([a,b],b)[0]),null);a.contacts[0].permission='Do not contact';b.drafts.push({contactId:reused.id,approved:true});M.applyContactRestrictions([a,b]);assert.equal(reused.permission,'Do not contact');assert.equal(b.drafts[0].approved,false);assert.equal(M.restrictedContactSource([a,b],'https://example.org/dj'),true);assert.equal(M.contactDirectory([a,b],b)[0].restricted,true);}
{const x={id:'new',genre:'Jungle',contacts:[],done:{}};assert.equal(M.researchWorkspaceAction(x,[]).kind,'search');const old={id:'old',genre:'Jungle',contacts:[{id:'p',name:'DJ',url:'https://example.org/dj'}]};assert.equal(M.researchWorkspaceAction(x,[old,x]).kind,'reuse');assert.equal(M.researchWorkspaceAction({...x,done:{research:true}},[old]).kind,'complete');assert.equal(M.researchWorkspaceAction({...x,contacts:[{id:'q',name:'DJ',reviewDecision:'potential'}]},[]).kind,'verify');assert.equal(M.researchWorkspaceAction({...x,contacts:[{id:'q',name:'DJ'}]},[]).kind,'review');}
{
 const link='https://example.com/release?edition=vinyl%20deluxe#listen';
 const tagged='https://example.com/release?edition=vinyl%20deluxe&utm_source=facebook&utm_medium=social&utm_campaign=winter-release#listen';
 assert.equal(M.campaignTrackingLabel('  Fête / live  '),'');
 assert.equal(M.campaignTrackingLabel('  Fête live  '),'fete-live');
 assert.equal(M.campaignTrackingLabel(' hi@example.test '),'');
 assert.deepEqual(M.facebookCampaignLink(link,'Winter Release','Listen ('+link+').'),{link:tagged,text:'Listen ('+tagged+').'});
 assert.deepEqual(M.facebookCampaignLink(link,'Winter Release','Listen now.'),{link:tagged,text:'Listen now.\n\n'+tagged});
 assert.match(M.facebookCampaignLink(tagged,'New label','Keep this').error,/already has campaign tags/);
 assert.match(M.facebookCampaignLink('https://example.com/?preview=1','Winter Release','Keep this').error,/public page/);
 assert.match(M.facebookCampaignLink(link,'Winter Release','Try https://other.example/').error,/different link/);
 assert.match(M.facebookCampaignLink(link,'Winter Release','a'.repeat(2200)).error,/too long/);
 assert.match(M.facebookCampaignLink(link,'private@example.com','Keep this').error,/not an email address/);
}
const c=M.newCampaign({name:'Test EP',type:'Music release',date:'2027-02-01',genre:'DnB',audience:'UK fans',goal:'100 clicks',budget:'100',notes:'PRIVATE'});
assert.equal(M.progress(c),20);assert.equal(M.next(c).id,'research');assert.equal(M.offsetDate('2027-02-01',-21),'2027-01-11');assert.equal(M.offsetDate('2027-02-30',0),'');
const pack=M.promotionalPackage(c,'2027-01-20');assert.equal(pack.length,5);assert.equal(pack[0].date,'2027-01-25');assert.equal(pack[1].kind,'Facebook post');assert.equal(pack[1].date,'2027-02-01');const prepared=M.packageDraft(c,'DTR',pack[0]);assert.equal(prepared.approved,false);assert.equal(prepared.packageDate,pack[0].date);assert.equal(prepared.post.postPhase,M.instagramPhases[0]);assert.ok(M.promotionalPackage({...c,drafts:[prepared]},'2027-01-20')[0].existingId===prepared.id);assert.ok(M.promotionalPackage(c,'2027-02-10').every(r=>r.date>='2027-02-10'&&r.phase===M.instagramPhases[2]));assert.deepEqual(M.promotionalPackage({...c,date:'invalid'},'2027-01-20'),[]);
const plannedCampaign={...c,drafts:[prepared,{...M.packageDraft(c,'DTR',pack[3]),id:'story-test',approved:true}]};const plannedRows=M.publishingRows([plannedCampaign],[]);const plannedAction=M.publicationAction(plannedRows.find(r=>r.draft===prepared.id),'2027-01-20');assert.equal(plannedAction.date,'2027-01-23');assert.ok(M.dailyQueue([plannedCampaign],'2027-01-20',plannedRows).upcoming.some(t=>t.kind==='promotion'&&t.draftId===prepared.id));const storyRow=plannedRows.find(r=>r.draft==='story-test');assert.equal(storyRow.status,'ready');assert.equal(M.publishingMethods(plannedCampaign.drafts[1],[],c.id).server,true);assert.equal(M.publicationAction(storyRow,'2027-01-20').date,'2027-01-31');plannedCampaign.drafts[1].manualPublishedOn='2027-02-01';assert.equal(M.publishingRows([plannedCampaign],[]).find(r=>r.draft==='story-test').status,'manualDone');const receivedRows=M.publishingRows([plannedCampaign],[{campaign:c.id,draft:prepared.id,key:'receipt-test',receipt:{state:'queued',status:'sent',delivery:'automatic'}}]);assert.equal(receivedRows.find(r=>r.draft===prepared.id).status,'published');assert.ok(!M.dailyQueue([plannedCampaign],'2027-02-02',receivedRows).overdue.some(t=>t.kind==='promotion'));assert.equal(M.publicationAction({status:'reminder',suggested:'2027-01-25'},'2027-02-02').date,'2027-02-02');
const reuseOld={...c,id:'reuse-old',date:'2026-11-01',name:'OLD RELEASE',link:'https://old.example/',drafts:[{id:'old-draft',kind:'Instagram post',approved:true,text:'OLD CAPTION',imageId:'old-image',videoId:'old-video',post:{postTone:'Friendly',postTheme:'Purple pulse',postFormat:'Square post',postLink:'https://old.example/',postDetail:'OLD DETAILS'}}]};const reuseNew={...c,id:'reuse-new',link:'https://new.example/'};const reuseChoices=M.reusableStyles(reuseNew,[reuseOld],'Instagram post');assert.equal(reuseChoices.length,1);const reused=M.applyPromotionStyle(reuseNew,'DTR','Instagram post',{postPhase:M.instagramPhases[0],postLink:reuseNew.link},reuseChoices[0].style);assert.equal(reused.post.postTone,'Friendly');assert.equal(reused.post.postTheme,'Purple pulse');assert.equal(reused.post.postLink,'https://new.example/');assert.equal(reused.post.postDetail,'');assert.equal(reused.approved,false);assert.ok(!JSON.stringify(reused).includes('OLD'));assert.ok(!reused.imageId);assert.equal(M.reusableStyles(reuseNew,[reuseOld],'TikTok video').length,0);assert.equal(M.reusableStyles(reuseNew,[{...reuseOld,drafts:[{...reuseOld.drafts[0],approved:false}]}],'Instagram post').length,0);const reviewPack={...c,drafts:[{...prepared,approved:true},{...M.packageDraft(c,'DTR',pack[4]),id:'video-pending',approved:true}]};assert.equal(M.pendingPackage(reviewPack).length,1);reviewPack.drafts[1].videoId='video';reviewPack.drafts[1].videoApproved=true;reviewPack.drafts[1].videoCaption='Public caption';assert.equal(M.pendingPackage(reviewPack).length,0);
const weeklyFixture={...c,id:'weekly-fixture',date:'2027-02-01',drafts:[],results:{}};const weeklyFuture={...weeklyFixture,id:'weekly-future',date:'2027-02-14'};const weeklyUnknown=M.weeklyReview([weeklyFixture,weeklyFuture],[],'2027-02-10',false);assert.equal(weeklyUnknown.start,'2027-02-08');assert.equal(weeklyUnknown.end,'2027-02-14');assert.equal(weeklyUnknown.priority.kind,'load');assert.equal(weeklyUnknown.launches.length,1);assert.equal(weeklyUnknown.results.length,1);const weeklyIssue=M.weeklyReview([weeklyFixture],[{campaign:weeklyFixture.id,draft:'old',key:'weekly-receipt',receipt:{state:'queued',status:'sent',delivery:'notification'}}],'2027-02-10',true);assert.equal(weeklyIssue.priority.kind,'publishing');assert.equal(weeklyIssue.issues.length,1);assert.equal(M.weeklyReview([],[],'2027-02-10',true).priority.kind,'plan');assert.equal(M.weeklyReview([weeklyFixture],[],'2027-03-15',true).results.length,0);
{
 const draft={id:'previous-phone',kind:'Facebook post',text:'A saved phone caption',approved:true,manualHandoffAt:'2027-02-10T10:00:00Z'};
 const campaign={...weeklyFixture,drafts:[draft]};
 const waiting=M.homeRecommendation([campaign],[],'2027-02-10',true);
 assert.deepEqual([waiting.manual,waiting.campaignId,waiting.draftId,waiting.handoffAt],[true,campaign.id,draft.id,draft.manualHandoffAt]);
 const pending={key:'pending-existing',campaign:campaign.id,draft:draft.id,receipt:{state:'pending'}};
 assert.equal(M.homeRecommendation([campaign],[pending],'2027-02-10',true).manual,undefined);
 assert.equal(M.homeRecommendation([campaign],[],'2027-02-10',false).manual,undefined);
}
assert.equal(M.homeRecommendation([],[],'2027-02-10',false).kind,'new');const dashboardCampaign={...weeklyFixture,drafts:[{id:'home-draft',kind:'Instagram post',approved:true}]};assert.equal(M.homeRecommendation([dashboardCampaign],[],'2027-02-10',false).kind,'load');assert.equal(M.homeRecommendation([dashboardCampaign],[{campaign:dashboardCampaign.id,draft:'home-draft',key:'home-receipt',receipt:{state:'pending'}}],'2027-02-10',true).kind,'publishing');assert.equal(M.homeRecommendation([weeklyFixture],[],'2027-02-10',true).kind,'task');const completeHome={...weeklyFixture,date:'2026-10-01',checked:Object.fromEntries(M.taskList(weeklyFixture).map(t=>[t.id,true])),done:Object.fromEntries(M.steps.map(t=>[t.id,true]))};assert.equal(M.homeRecommendation([completeHome],[],'2027-02-10',true).kind,'weekly');assert.equal(M.homeRecommendation([completeHome],[],'2027-02-10',true,[{week:'2027-02-08',note:'Plan'}]).kind,'new');
const existingBriefFixture={...c,drafts:[{id:'approved-brief',kind:'Creator brief',approved:true},{id:'pending-brief',kind:'Creator brief',approved:false},{id:'contact-brief',kind:'Creator brief',contactId:'contact',approved:false}]};assert.equal(M.stageDraft(existingBriefFixture,'Creator brief').id,'pending-brief');assert.equal(M.stageDraft({...existingBriefFixture,drafts:[existingBriefFixture.drafts[0]]},'Creator brief').id,'approved-brief');assert.equal(M.stageDraft(existingBriefFixture,'Instagram post'),null);
assert.equal(M.helpArticles.length,28);assert.equal(new Set(M.helpArticles.map(a=>a.id)).size,28);assert.equal(M.helpSearch().length,25);assert.equal(M.helpSearch('','',true).length,28);assert.equal(M.helpSearch('','',false,'Administrator').length,0);assert.equal(M.helpSearch('','',true,'Administrator').length,3);assert.ok(M.editorHelp('video').includes('footage'));assert.ok(M.helpText().includes('Publish using your phone'));assert.ok(!M.helpText().includes('DTRMS_PEXELS_KEY'));assert.ok(M.helpText(true).includes('DTRMS_PEXELS_KEY'));assert.ok(M.helpSearch('saving failed').some(a=>a.id==='save'));assert.ok(M.helpSearch('Buffer','publishing').some(a=>a.id==='publish'));assert.ok(M.helpSearch('','research').some(a=>a.id==='research'));assert.equal(M.helpSearch('zzzz-no-match').length,0);assert.equal(M.helpSearch('','not-a-view').length,0);
assert.equal(M.guideAction(c,{kind:'results',detail:'Enter figures'}).label,'Enter my results');assert.ok(M.guideAction(c,{kind:'create'}).label);const completePromotion={...c,drafts:M.promotionalPackage(c,'2026-01-01').map(r=>({...M.packageDraft(c,'DTR',r),approved:true,videoId:'video',videoApproved:true,videoCaption:'Reviewed'}))};assert.equal(M.promotionReviewReady(completePromotion,'2026-01-01'),true);assert.equal(M.promotionReviewReady({...completePromotion,drafts:completePromotion.drafts.slice(1)},'2026-01-01'),false);const reuseFixture={...c,drafts:M.promotionalPackage(c,'2026-01-01').map(r=>M.packageDraft(c,'DTR',r))};const reuseSource=reuseFixture.drafts.find(d=>d.kind==='Instagram post');reuseSource.approved=true;reuseSource.imageId='image-fixture';reuseSource.post.postLink='https://example.com/release';const reuseRows=M.reuseTargets(reuseFixture,reuseSource,'DTR');const reuseFacebook=reuseRows.find(r=>r.kind==='Facebook post'&&r.existingId);assert.ok(reuseFacebook);const adapted=M.adaptedDraft(reuseFixture,'DTR',reuseSource,reuseFacebook);assert.equal(adapted.imageId,'image-fixture');assert.equal(adapted.approved,false);assert.equal(adapted.post.postLink,'https://example.com/release');assert.equal(adapted.post.postPhase,reuseFacebook.phase);assert.equal(adapted.packageDate,reuseFacebook.date);const editedTarget=reuseFixture.drafts.find(d=>d.id===reuseFacebook.existingId);editedTarget.text='Manually edited';assert.ok(!M.reuseTargets(reuseFixture,reuseSource,'DTR').some(r=>r.existingId===editedTarget.id));assert.ok(M.draftGroups(reuseFixture).length>0);const qp=M.quickPost(reuseFixture,reuseSource,{date:'2027-01-18',link:'https://example.com/new',text:'A fresh version',phase:M.instagramPhases[2]});assert.equal(qp.approved,false);assert.equal(qp.imageId,reuseSource.imageId);assert.equal(qp.packageDate,'2027-01-18');assert.equal(qp.post.postLink,'https://example.com/new');assert.ok(!qp.id&&!qp.manualPublishedOn);assert.equal(M.quickPost(reuseFixture,reuseSource,{date:'bad',link:'',text:'Test',phase:M.instagramPhases[0]}),null);assert.equal(M.studioPosts({drafts:[{kind:'Instagram post',text:'Hello new release',approved:true},{kind:'Creator brief',text:'Hello'},{kind:'TikTok video',approved:true} ]},'ready').length,1);assert.equal(M.studioPosts({drafts:[{kind:'Instagram post',text:'Hello new release'},{kind:'Facebook post',text:'Hello'}]},'all','Instagram post','new release').length,1);const batch=M.promotionBatch(c,'DTR',{kinds:['Facebook post','Instagram post','Instagram post','TikTok video'],label:'Launch promo',date:'2027-01-05',phase:M.instagramPhases[1],audience:'Jungle fans'});assert.equal(batch.length,3);assert.equal(batch[0].kind,'Instagram post');assert.equal(batch[0].batchMaster,true);const bc={...c,drafts:batch};batch[0].approved=true;batch[0].imageId='fixture-image';batch[0].text='My approved promotion';assert.equal(M.seedBatch(bc,'DTR',batch[0]),2);assert.equal(batch[1].imageId,'fixture-image');assert.equal(batch[1].approved,false);assert.equal(batch[2].videoApproved,false);assert.equal(M.seedBatch(bc,'DTR',batch[0]),0);assert.equal(M.batchGroups(bc).length,1);const cg=M.contactGroups([{id:'a',name:'Archive',reviewDecision:'deferred'},{id:'b',name:'Article',reviewDecision:'background'},{id:'d',name:'Potential',reviewDecision:'potential'},{id:'e',name:'Opt out',permission:'Do not contact'}]);assert.equal(cg.deferred.length,1);assert.equal(cg.background.length,1);assert.equal(cg.potential.length,1);assert.equal(cg.closed.length,1);assert.equal(M.taskList(c).length,9);assert.deepEqual(M.budget(c),{content:25,creators:45,test:20,reserve:10});
for(const budget of ['0','0.01','1.23','99.99']){const b=M.budget({...c,budget});assert.equal(Math.round(Object.values(b).reduce((a,v)=>a+v,0)*100),Math.round(Number(budget)*100));}
assert.ok(M.freeAdvice(c,'DTR','plan').includes('£45.00'));assert.ok(M.freeAdvice({...c,budget:0},'DTR','plan').includes('Zero-budget'));
assert.ok(!JSON.stringify(M.context(c,'DTR','research')).includes('PRIVATE'));assert.ok(!JSON.stringify(M.context({...c,contacts:[{name:'SECRET'}]},'DTR','research')).includes('SECRET'));
const old=M.normalize({id:'legacy',done:[],checked:[],results:[],contacts:[{id:'a'}],drafts:[{id:'b'}]});assert.equal(old.contacts[0].id,'a');assert.equal(old.drafts[0].id,'b');assert.deepEqual(old.advice,[]);
for(const a of Object.keys(M.titles))assert.ok(M.freeAdvice(c,'DTR',a).length>50);
console.log('Model checks passed');
const p={name:'Reviewed test',evidence:'Checked public examples',reviewedOn:'2027-01-01',fit:{genre:'Yes',audience:'Yes',activity:'Yes',engagement:'No',format:'Yes'},permission:'Public business contact available'};
assert.equal(M.assess(p).points,85);assert.equal(M.assess(p).candidate,true);assert.equal(M.assess({...p,fit:{genre:'Yes'}}).candidate,false);assert.equal(M.assess({...p,permission:'Do not contact'}).candidate,false);assert.equal(M.assess({...p,fit:{...p.fit,audience:'No'}}).candidate,false);assert.equal(M.shortlist([{...p,shortlisted:true},{...p,shortlisted:true,permission:'Do not contact'}]).length,1);assert.equal(M.profileKey('https://www.instagram.com/test/?utm_source=x'),'instagram.com/test');assert.equal(M.platformHint('https://www.tiktok.com/@test'),'TikTok');assert.equal(M.platformHint('https://evil-tiktok.com'),'Other');console.log('Fit scoring checks passed');
const opp={id:'op1',action:'Prepare original video',due:'2027-01-20',kind:'formats'};const oc=M.normalize({...c,opportunities:[opp]});assert.equal(M.taskList(oc,'content').find(t=>t.id==='opp-op1').date,'2027-01-20');assert.ok(M.opportunityQuery(c,'trends').includes('DnB'));assert.equal(M.opportunityTasks({...oc,checked:{'opp-op1':true}})[0].done,true);assert.equal(M.opportunityTasks({...oc,opportunities:[{...opp,due:'bad'}]}).length,0);assert.deepEqual(M.normalize({}).opportunities,[]);console.log('Opportunity checks passed');
const rp={id:'rel1',name:'Example DJ',permission:'Invited contact',reviewedOn:'2027-01-01',evidence:'Reviewed a public mix',stage:'Contacted',followup:'2027-01-14',history:[{kind:'Message sent'}],collaborations:[{stage:'Agreed externally',fee:25},{stage:'Proposed',fee:100}]};assert.equal(M.canOutreach(rp),true);assert.equal(M.canOutreach({...rp,permission:'Do not contact'}),false);assert.ok(M.outreachDraft(c,rp,'Initial introduction','DTR','I reviewed your mix.').includes('I reviewed your mix.'));assert.equal(M.followupTasks({...c,contacts:[rp]})[0].id,'follow-rel1');assert.equal(M.followupTasks({...c,contacts:[{...rp,permission:'Do not contact'}]}).length,0);assert.equal(M.collaborationTotals({...c,contacts:[rp]}),25);assert.equal(M.sentCount(rp),1);assert.equal(M.followupReviewState({checked:{}},rp,'2027-01-14').status,'due');assert.equal(M.followupReviewState({checked:{}},rp,'2027-01-15').status,'overdue');assert.equal(M.followupReviewState({checked:{}},rp,'2027-01-13').status,'upcoming');assert.equal(M.followupReviewState({checked:{['follow-'+rp.id]:true}},rp,'2027-01-15').status,'completed');assert.equal(M.followupReviewState({checked:{}},{...rp,permission:'Do not contact'},'2027-01-15').status,'unavailable');const freshRel={...rp,stage:'Identified',history:[],followup:''},relDraft={id:'d1',contactId:rp.id,text:'Saved message'};assert.equal(M.relationshipGuide({drafts:[relDraft]},freshRel,'2027-01-10').kind,'draft');assert.equal(M.relationshipGuide({drafts:[relDraft]},rp,'2027-01-14').kind,'due');assert.equal(M.relationshipGuide({drafts:[relDraft]}, {...rp,permission:'Do not contact'},'2027-01-14').kind,'restricted');assert.equal(M.relationshipDrafts({drafts:[relDraft,{id:'other',contactId:'other',text:'Other'}]},rp).length,1);assert.equal(M.suggestedOutreachKind(rp),'Follow-up');assert.equal(M.suggestedOutreachKind({...rp,stage:'Replied'}),'Creator brief');assert.equal(M.suggestedOutreachKind({stage:'Identified'}),'Initial introduction');assert.ok(M.outreachMessageIssue('Thanks, [Your name]'));assert.equal(M.outreachMessageIssue('Thanks, Gary'),'');assert.equal(M.outreachMessageGuide(rp,'Follow-up','A specific detail','Thanks, Gary',true).title,'Ready to copy');console.log('Outreach checks passed');
const dc=M.normalize({...M.newCampaign({name:'Daily fixture',date:'2027-01-10'}),id:'daily',contacts:[{id:'contact',name:'Fixture creator',permission:'Invited contact',reviewedOn:'2026-12-01',evidence:'Checked source',stage:'Contacted',followup:'2027-01-01',collaborations:[{id:'deal',stage:'Agreed externally',due:'2027-01-01'},{id:'done',stage:'Delivered',due:'2026-12-01'}]}]});const dq=M.dailyQueue([dc],'2027-01-01');assert.ok(dq.overdue.length>0);assert.ok(dq.due.some(t=>t.kind==='followup'));assert.ok(dq.due.some(t=>t.kind==='collaboration'));assert.ok(!dq.overdue.some(t=>t.dealId==='done'));dc.checked['follow-contact']=true;assert.ok(!M.dailyQueue([dc],'2027-01-01').due.some(t=>t.kind==='followup'));assert.equal(M.dailyQueue([],'2027-01-01').recommended,null);assert.ok(!M.dailyQueue([dc],'2027-01-01').launches.length);console.log('Daily queue checks passed');
assert.equal(M.metric(''),null);assert.equal(M.metric('0'),0);assert.equal(M.metric(-1),null);assert.equal(M.metrics({spend:50,clicks:100,views:1000,viewKind:'Impressions'}).cpc,.5);assert.equal(M.metrics({spend:0,clicks:0}).cpc,null);assert.equal(M.metrics({views:100,clicks:20,viewKind:'Video views'}).ctr,null);assert.equal(M.metrics({views:100,clicks:20,viewKind:'Impressions'}).ctr,20);const pr={spend:'50',clicks:'100',from:'2026-11-01',to:'2026-11-07',source:'Report',complete:'yes',clickKind:'Outbound link clicks'};const pc={...c,results:pr};assert.equal(M.comparable(pc),true);assert.equal(M.comparable({...pc,results:{...pr,source:''}}),false);assert.equal(M.compareGroups(M.performance([pc,{...pc,id:'second',results:{...pr,spend:'60'}}]).records).length,1);assert.equal(M.compareGroups(M.performance([pc,{...pc,id:'second',results:{...pr,to:'2026-11-08'}}]).records).length,0);assert.equal(M.performance([pc,{...pc,id:'empty',results:{}}]).unmeasured,1);assert.equal(M.performanceAdvice({...pc,budget:'10'}).some(x=>x.includes('exceeds')),true);console.log('Performance checks passed');
const learningPast={...pc,id:'learn-past',name:'Earlier EP',date:'2026-11-01',genre:'DnB',results:{...pr,improve:'Test a shorter opening line'}};const learningNew={...c,id:'learn-new',date:'2027-02-01',genre:'DnB'};
const learningChoices=M.learningSuggestions(learningNew,[learningPast,{...learningPast,id:'wrong-type',type:'Other'},{...learningPast,id:'unknown',results:{...pr,complete:''}}],'2027-02-20');assert.equal(learningChoices.length,1);assert.equal(learningChoices[0].action,'Test a shorter opening line');assert.equal(learningChoices[0].baseline.startOffset,0);assert.equal(learningChoices[0].baseline.endOffset,6);
const learningExperiment={...learningNew,experiment:{baseline:learningChoices[0].baseline,action:learningChoices[0].action},results:{...pr,from:'2027-02-01',to:'2027-02-07',clicks:'125'}};assert.equal(M.experimentResult(learningExperiment,'2027-02-20').percent,25);assert.equal(M.experimentResult({...learningExperiment,results:{...learningExperiment.results,source:'Different report'}},'2027-02-20').state,'different');assert.equal(M.experimentResult({...learningExperiment,results:{...learningExperiment.results,to:'2027-02-08'}},'2027-02-20').state,'different');assert.equal(M.experimentResult({...learningExperiment,results:{}},'2027-02-20').state,'waiting');assert.equal(M.experimentResult({...learningExperiment,experiment:{...learningExperiment.experiment,baseline:{...learningExperiment.experiment.baseline,value:0}}},'2027-02-20').percent,null);assert.equal(M.learningBaseline({...learningPast,results:{...pr,clickKind:'Other clicks'}},'2027-02-20'),null);



assert.deepEqual(M.aiOrder(['cloudflare','groq','gemini']),['gemini','groq','cloudflare']);assert.equal(M.usableAdvice('OK'),false);assert.equal(M.usableAdvice("A practical campaign plan: prepare a short release teaser, check the official release link and music rights, identify relevant creators, then measure outbound clicks and review the recorded campaign budget."),true);

const leads=M.researchCards([{title:'### Radio listing',url:'https://example.com/radio',snippet:'### Radio listing '+('Long text '.repeat(100))},{title:'Creator',url:'https://youtube.com/@creator'},{title:'Duplicate',url:'https://www.youtube.com/@creator?ref=foo'},{title:'unsafe',url:'javascript:alert(1)'}],[{url:'https://example.com/radio'}]);
assert.equal(leads.length,2);assert.equal(leads[0].profile,true);assert.equal(leads[1].alreadySaved,true);assert.ok(leads[1].excerpt.length<=190);assert.ok(!leads[1].excerpt.includes('###'));const lead=M.researchLead(leads[0]);assert.equal(M.canOutreach(lead),false);assert.equal(M.assess(lead).candidate,false);assert.equal(lead.shortlisted,false);
const guided=M.newCampaign({name:'Guided fixture',date:'2027-01-05'});assert.equal(M.guidedNext(guided,'research').kind,'discovery');guided.checked.r1=true;assert.equal(M.guidedNext(guided,'research').kind,'shortlist');guided.checked.r2=true;assert.equal(M.guidedNext(guided,'research').kind,'finish');assert.equal(M.guidedNext(guided,'content').kind,'create');
const ranked=M.rankResearch(leads,{genre:'jungle',audience:'DJs'});assert.equal(ranked.length,2);const review=ranked.map(z=>({id:z.rankId,score:z.profile?80:20,reason:'Review the source for campaign relevance.',evidence:z.title}));assert.equal(M.applyResearchReview(ranked,JSON.stringify(review))[0].score,80);assert.equal(M.applyResearchReview(ranked,JSON.stringify(review.slice(0,1))),null);assert.equal(M.applyResearchReview(ranked,JSON.stringify(review.map(r=>({...r,evidence:'invented quote'})))),null);assert.equal(M.applyResearchReview(ranked,JSON.stringify([review[0],review[0]])),null);
const queue=M.newCampaign({name:'Review fixture',date:'2027-01-05'});queue.contacts=[{...M.researchLead({...leads[0],score:50}),id:'low'},{...M.researchLead({...leads[1],score:90}),id:'high'}];assert.equal(M.researchQueue(queue)[0].id,'high');assert.equal(M.guidedNext(queue,'research').kind,'shortlist');queue.contacts[1].reviewDecision='background';assert.equal(M.researchQueue(queue)[0].id,'low');queue.contacts[0].reviewDecision='deferred';assert.equal(M.researchQueue(queue).length,0);assert.equal(M.guidedNext(queue,'research').kind,'research-summary');assert.equal(M.reviewCounts(queue).background,1);assert.equal(M.reviewCounts(queue).deferred,1);assert.equal(M.canOutreach(queue.contacts[0]),false);
const deferredFit={id:'deferred',reviewDecision:'deferred',permission:'Invited contact',reviewedOn:'2026-12-01',evidence:'Checked',fit:Object.fromEntries(M.fitCriteria.map(k=>[k.id,'Yes']))};assert.equal(M.assess(deferredFit).candidate,false);assert.equal(M.canOutreach(deferredFit),false);assert.equal(M.assess({...deferredFit,reviewDecision:undefined}).candidate,true);
const aiLead={name:'Example radio station — listen live',url:'https://example.com/radio',leadExcerpt:'Radio listing for jungle music',sourceLead:true};const src=M.leadSources(aiLead);assert.equal(M.leadPlatform(aiLead),'Radio');assert.equal(M.localLeadReview(aiLead,{}).recommendation,'background');const assessment={recommendation:'potential',reason:'A promising lead, but identity is not yet verified.',findings:M.fitCriteria.map(k=>({key:k.id,value:'Unknown',source:0,quote:'',reason:'Not established.'}))};assert.ok(M.parseLeadReview(JSON.stringify(assessment),src,aiLead));assessment.findings[0]={key:'genre',value:'Yes',source:1,quote:'invented quote',reason:'Invalid evidence'};assert.equal(M.parseLeadReview(JSON.stringify(assessment),src,aiLead),null);assert.equal(M.canOutreach({...deferredFit,reviewDecision:'potential'}),false);assert.deepEqual(M.targetSuggestion({goal:'100 release link clicks'}),{target:100,targetMetric:'clicks'});assert.equal(M.proposalDefaults({date:'2027-01-05'},{platform:'Radio'}).fee,'');
const historic=M.rankResearch(M.researchCards([{title:'DJ Trickles 2006 Drum & Bass Demo Mix',url:'https://youtube.com/watch?v=abc',snippet:'Drum bass jungle'},{title:'Current jungle DJ',url:'https://youtube.com/@dj',snippet:'Drum bass jungle'}]),{genre:'drum bass jungle',audience:'DJs'});assert.equal(historic[0].profile,true);assert.ok(historic[1].score<=25);assert.ok(M.targetedSearch({genre:'jungle',audience:'DJs'},1).includes('playlist curators'));assert.notEqual(M.targetedSearch({genre:'jungle'},0),M.targetedSearch({genre:'jungle'},1));
const directory={name:'244+ Drum & Bass Playlist Curators with Contact Info | PlaylistLookup',url:'https://playlistlookup.com/curators/dnb',leadExcerpt:'Playlist curator database'};assert.equal(M.leadType(directory),'directory');assert.equal(M.localLeadReview(directory,{}).recommendation,'background');assert.ok(M.leadNextSearch(directory,{genre:'jungle'}).includes('Spotify playlist curator'));assert.ok(M.leadRisk({title:directory.name,host:'playlistlookup.com'}).cap<=39);
for(const kind of ['plan','discovery','shortlist','research-summary','create','brief','outreach','followup','launch','engagement','results','opportunity','finish']){const lesson=M.marketingLesson(kind);assert.ok(lesson.purpose&&lesson.why&&lesson.assistant&&lesson.you&&lesson.done&&lesson.example);assert.ok(lesson.steps.length>=3);}assert.equal(M.marketingLesson('unknown'),null);assert.equal(M.campaignLesson(M.newCampaign({name:'Lesson fixture',date:'2027-01-05'}),'research'),M.marketingLesson('discovery'));
const rec=M.recoveryPlan({genre:'jungle'},'jungle radio show submit music');assert.ok(rec.query.includes('playlist'));assert.notEqual(rec.query,'jungle radio show submit music');assert.equal(M.parseRecoveryPlan(JSON.stringify({query:'jungle radio show submit music',reason:'Look for current public submission instructions.'}),['Jungle radio show submit music']),null);assert.ok(M.parseRecoveryPlan(JSON.stringify({query:'jungle music blogs submit tracks',reason:'Find official pages for new release submissions.'})));assert.equal(M.parseRecoveryPlan('not JSON'),null);
const routeLead={name:'Submit Music to DRUM N BASS | Free Spotify Playlist Submission',url:'https://example.com/submit',leadExcerpt:'Submit your music',permission:'Not checked'};assert.equal(M.leadType(routeLead),'submission');assert.equal(M.researchDecision(routeLead,{}).decision,'submission');assert.equal(M.canOutreach({...routeLead,reviewDecision:'submission'}),false);assert.equal(M.refinementAvailable({}),true);assert.equal(M.refinementAvailable({researchRefinements:1}),false);const batchFixture=M.newCampaign({name:'Batch fixture',date:'2027-01-05'});batchFixture.contacts=Array.from({length:8},(_,i)=>({...routeLead,id:'route'+i}));assert.equal(M.researchSuggestions(batchFixture).length,5);assert.deepEqual(M.researchDecisionOptions(routeLead,{}).map(o=>o.value),['submission','deferred','background','rejected']);assert.ok(!M.researchDecisionOptions({name:'Radio directory',url:'https://example.org/directory'},{}).some(o=>o.value==='potential'));assert.ok(M.researchSuggestions(batchFixture).every(r=>r.options.some(o=>o.value===r.decision)));batchFixture.contacts[0].reviewDecision='submission';assert.equal(M.reviewCounts(batchFixture).submission,1);assert.equal(M.researchQueue(batchFixture).length,7);
assert.equal(M.searchPurpose('jungle spotify playlist submit music'),'Find places to submit music to playlists');assert.equal(M.searchPurpose('jungle radio show contact'),'Find relevant radio shows and music submission opportunities');
const igC={name:'Underground Frequencies EP',genre:'Drum & bass / jungle',date:'2027-01-05',type:'Music release',link:'https://example.com/release'};const ig=M.instagramOptions(igC);assert.equal(ig.postFormat,'Portrait feed');assert.ok(M.instagramCaption(igC,'DTR',ig).includes('#DrumAndBass'));assert.ok(M.instagramCaption(igC,'DTR',ig).includes('link in our bio'));assert.ok(!M.instagramCaption(igC,'DTR',ig).includes('https://'));assert.equal(M.instagramLink('javascript:alert(1)'),'');assert.equal(M.instagramLink('https://user:password@example.com/'),'');assert.ok(M.usableInstagram('Turn it up. Discover the new release from DTR.'));assert.equal(M.usableInstagram('Sorry, I cannot write this.'),false);
assert.equal(M.instagramOptions(igC,{post:{postImageMode:'Image only'}}).postImageMode,'Image only');assert.equal(M.instagramOptions(igC).postImageMode,'Add campaign text');
for(const kind of ['Instagram post','Facebook post','TikTok video','Instagram / Facebook Story','Short video idea','General promotion']){assert.ok(M.promotionProfile(kind));assert.deepEqual(M.promotionOptions(igC,null,kind),M.promotionOptions(igC,{},kind));assert.ok(M.promotionText(igC,'DTR',kind,M.promotionOptions(igC,null,kind)).includes(igC.name));}assert.equal(M.promotionOptions(igC,{},'TikTok video').postFormat,'Story / short video cover');assert.ok(M.promotionText(igC,'DTR','Facebook post').includes('https://example.com/release'));assert.ok(M.promotionText(igC,'DTR','TikTok video').includes('0–3 seconds'));assert.ok(!M.promotionText(igC,'DTR','Instagram / Facebook Story').includes('FRAME 3'));assert.ok(M.promotionCTA('Instagram / Facebook Story',M.promotionOptions(igC)).includes('link sticker'));assert.ok(!M.promotionText(igC,'DTR','TikTok video').includes('https://'));
assert.equal(M.publicationStatus({state:'queued',status:'sent',delivery:'notification'}),'reminder');assert.equal(M.publicationStatus({state:'queued',status:'sent',delivery:'automatic'}),'published');const hybrid={id:'h',kind:'Instagram post',approved:true};assert.equal(M.publishingMethods(hybrid,[],'c').phone,true);assert.equal(M.publishingMethods(hybrid,[],'c').server,true);const handed={...hybrid,manualHandoffAt:'2027-01-05T12:00:00Z'};assert.equal(M.publishingMethods(handed,[],'c').phone,false);assert.equal(M.publishingMethods(handed,[],'c').server,false);assert.equal(M.publishingMethods(handed,[],'c').record,true);assert.equal(M.publishingMethods(handed,[{campaign:'c',draft:'h'}],'c').record,undefined);const handRow=M.publishingRows([{id:'c',drafts:[handed]}],[])[0];assert.equal(handRow.status,'manualCheck');assert.equal(M.publishingAgenda([handRow],'attention').length,1);assert.equal(M.publishingPreference('Instagram post',{instagram:'Use my phone'}),'Use my phone');assert.equal(M.publishingPreference('Instagram / Facebook Story',{story:'Schedule through Buffer'}),'Schedule through Buffer');const manualAt='2027-01-05T12:00:00Z',planned={...hybrid,manualReminderAt:manualAt};assert.equal(M.publishingMethods(planned,[],'c').server,false);assert.equal(M.publishingMethods(planned,[],'c').phone,true);const plannedRow=M.publishingRows([{id:'c',drafts:[planned]}],[])[0];assert.equal(plannedRow.status,'manualPlanned');assert.equal(plannedRow.due,manualAt);assert.equal(M.publicationAction(plannedRow).date,M.localDay(manualAt));assert.equal(M.reminderTime('invalid'), '');assert.match(M.reminderICS(manualAt,'test@fixture','https://fixture.test/studio/'),/BEGIN:VALARM\r\nTRIGGER:-PT0M/);assert.equal(M.publishingMethods(hybrid,[{campaign:'c',draft:'h'}],'c').phone,false);assert.equal(M.publishingMethods(hybrid,[],'c',true,true).server,false);assert.equal(M.publishingMethods({...hybrid,manualPublishedOn:'2027-01-05'},[],'c').server,false);assert.equal(M.publishingRows([{id:'c',drafts:[{...hybrid,manualPublishedOn:'2027-01-05'}]}],[])[0].status,'manualDone');assert.equal(M.publicationStatus({state:'queued',status:'draft'}),'approval');const publicationRowsFixture=M.publishingRows([{id:'c',name:'Campaign',drafts:[{id:'d',kind:'TikTok video',approved:true},{id:'e',kind:'Facebook post',approved:true}]}],[]);assert.equal(publicationRowsFixture[0].status,'ready');assert.equal(publicationRowsFixture[1].status,'draft');assert.equal(M.publishingAgenda(publicationRowsFixture,'ready')[0].items.length,1);const agenda=M.publishingAgenda([{status:'ready',suggested:'2027-01-10'},{status:'scheduled',suggested:'2027-01-01',due:'2027-01-05T12:00:00Z'},{status:'draft'}]);assert.equal(agenda[0].day,M.localDay('2027-01-05T12:00:00Z'));assert.equal(agenda.at(-1).day,'');

const mixed='**Facebook**\nHey DnB fam! The EP drops today.\n\n**TikTok / Short Video (15 s storyboard)**\n- **Hook (0-3 s):** Quick close-up.';
assert.equal(M.cleanAICaption(mixed,'Facebook post','Before launch'),null);
assert.equal(M.cleanAICaption('Our new release is available now. Enjoy the music.','Facebook post','Before launch'),null);
assert.equal(M.cleanAICaption('Discover **Underground Frequencies** on 5 January. Get ready for the release.','Facebook post','Before launch'),'Discover Underground Frequencies on 5 January. Get ready for the release.');
assert.ok(M.captionIssue('FRAME 1 — Introduce\nShow a cleared clip.'));
assert.ok(M.captionIssue('TikTok / Short Video (15 s storyboard)\nQuick close-up.'));
assert.equal(M.captionIssue('Discover new jungle music on Facebook and Instagram.'),'');
assert.equal(M.postReady({kind:'Facebook post',approved:true,text:mixed}),false);
assert.equal(M.postReady({kind:'TikTok video',approved:true,videoApproved:true,videoId:'abc',text:'0–3 seconds • HOOK',videoCaption:'Discover our new music.'}),true);


{const a='a'.repeat(64),b='b'.repeat(64),d='d'.repeat(64),state={mediaFavourites:[{kind:'Logo',id:b,name:'Brand logo'},{kind:'Footage',id:d,name:'Pinned clip'}],campaigns:[{id:'c1',name:'First',genre:'Jungle',drafts:[{imageId:a,footageClips:[{id:d,name:'Clip',source:{provider:'Pexels',page:'https://www.pexels.com/video/example-1/'}}]}]},{id:'c2',name:'Second',genre:'Jungle',drafts:[{imageId:a,audioId:b,audioName:'Track'}]}]};const rows=M.mediaCatalogue(state,'c2');assert.equal(rows.length,4);assert.equal(rows[0].related,true);const image=rows.find(r=>r.kind==='Artwork');assert.equal(image.references,2);assert.equal(image.campaignName,'Second');const clip=rows.find(r=>r.kind==='Footage');assert.equal(clip.pinned,true);assert.equal(clip.references,1);assert.equal(clip.source.provider,'Pexels');assert.equal(M.mediaCatalogue({mediaFavourites:state.mediaFavourites},'').length,2);assert.equal(M.mediaRecord({kind:'Artwork',id:'bad'}),null);}

{const draft={kind:'TikTok video',approved:true,videoApproved:true,videoId:'abc',videoCaption:'Discover our new music.',musicSettings:{footageDirty:true}};assert.equal(M.postReady(draft),false);assert.equal(M.videoNeedsRender(draft),true);assert.equal(M.pendingPackage({drafts:[{...draft,packageDate:'2027-01-10'}]}).length,1);assert.equal(M.resumePromotionStep({resumeStep:'video'},'TikTok video'),2);assert.equal(M.resumePromotionStep({resumeStep:'review'},'TikTok video'),2);assert.equal(M.resumePromotionStep({resumeStep:'review'},'Facebook post'),2);assert.equal(M.resumePromotionStep({resumeStep:'video'},'Facebook post'),0);}
{const campaign={id:'resume-c',name:'Release',drafts:[{id:'master',kind:'Instagram post',batchId:'b1',batchMaster:true,text:'Release announcement'},{id:'second',kind:'Facebook post',batchId:'b1',text:'Release announcement',approved:true}]};const group=M.batchGroups(campaign)[0];assert.deepEqual(M.resumeWorkspace([campaign],{campaignId:'resume-c',batchId:'b1'}),{campaignId:'resume-c',batchId:'b1'});assert.deepEqual(M.resumeWorkspace([campaign],{campaignId:'resume-c',batchId:'missing'}),{campaignId:'resume-c',batchId:''});assert.equal(M.resumeWorkspace([],{campaignId:'resume-c',batchId:'b1'}).campaignId,'');assert.equal(M.batchJourney(campaign,group,[],false).action,'check-records');assert.equal(M.batchJourney(campaign,group,[],true,true).action,'check-records');assert.equal(M.batchJourney(campaign,group,[],true).next.d.id,'master');const rec={campaign:'resume-c',draft:'master',receipt:{status:'error',state:'done'}};assert.equal(M.batchJourney(campaign,group,[rec],true).action,'check-post');assert.equal(M.batchJourney(campaign,group,[rec],true).pending.length,0);}
{const day='2027-01-10',draft=(id,batchId,extra={})=>({id,batchId,kind:'Facebook post',text:'Release announcement',...extra}),a={id:'a',drafts:[draft('one','a1')]},b={id:'b',drafts:[draft('two','b1')]},future={id:'future',drafts:[draft('future-post','f1',{approved:true,packageDate:'2027-02-01'})]},done={id:'done',drafts:[draft('sent','d1',{approved:true,manualPublishedOn:day})]};assert.equal(M.resumablePromotion([a,b],[],false,false,'',day),null);assert.equal(M.resumablePromotion([a,b],[],true,true,'',day),null);assert.equal(M.resumablePromotion([a,b],[],true,false,'',day).x.id,'b');assert.equal(M.resumablePromotion([a,b],[],true,false,'a',day).x.id,'a');assert.equal(M.resumablePromotion([future,done],[],true,false,'',day),null);assert.equal(M.resumablePromotion([future,done,a],[],true,false,'',day).g.id,'a1');assert.equal(M.resumablePromotion([future],[],true,false,'','2027-02-01').g.id,'f1');}
{const v={kind:'TikTok video',step:'wording',caption:'A new release is coming.',phase:'Before launch'};assert.equal(M.promotionGuidance(v).state,'ready');assert.equal(M.promotionGuidance({...v,caption:'**TikTok**'}).target,'caption');assert.equal(M.promotionGuidance({...v,link:'not a url'}).target,'link');assert.equal(M.promotionGuidance({...v,step:'video'}).target,'music');assert.equal(M.promotionGuidance({...v,step:'video',hasAudio:true}).target,'rights');assert.equal(M.promotionGuidance({...v,step:'video',hasAudio:true,rights:true}).target,'create-video');assert.equal(M.promotionGuidance({...v,step:'video',hasVideo:true,staleVideo:true,hasAudio:true,rights:true}).target,'create-video');assert.equal(M.promotionGuidance({...v,step:'video',hasVideo:true}).target,'video-approval');assert.equal(M.promotionGuidance({...v,step:'video',hasVideo:true,videoApproved:true}).state,'ready');assert.equal(M.promotionGuidance({...v,step:'review',hasVideo:true,videoApproved:true,approved:true}).target,'save');assert.equal(M.promotionGuidance({...v,busy:true}).state,'working');assert.equal(M.promotionGuidance({...v,imageError:true}).target,'artwork-step');}
{const x={id:'phone-c',name:'Campaign',drafts:[{id:'draft',kind:'Facebook post',text:'A draft'},{id:'ready',kind:'Instagram post',text:'Ready',approved:true},{id:'sent',kind:'Instagram post',text:'Sent',approved:true,manualPublishedOn:'2026-12-01'},{id:'batch',kind:'Facebook post',text:'Grouped',batchId:'batch-1'}]};assert.equal(M.phoneLibrary(x,[],true).length,3);assert.equal(M.phoneLibrary(x,[],true,false,'review').length,2);assert.equal(M.phoneLibrary(x,[],true,false,'ready').length,1);assert.equal(M.phoneLibrary(x,[],false,false,'ready').length,0);assert.equal(M.phoneLibrary(x,[],true,true,'review').length,0);assert.equal(M.phoneLibrary(x,[],true,false,'all','all','Grouped').length,1);assert.equal(M.phonePostStatus(x,x.drafts[2],[],true).status,'manualDone');assert.equal(M.phonePostStatus(x,x.drafts[1],[],false).status,'unchecked');const rec={campaign:x.id,draft:'ready',receipt:{status:'error',state:'done'}};assert.equal(M.phonePostStatus(x,x.drafts[1],[rec],true).status,'error');assert.equal(M.phoneLibrary(x,[rec],true,false,'ready').length,0);}
{const recovery=M.operationRecovery;assert.equal(recovery('save').action,'retry-save');assert.equal(recovery('save',{code:409}).retry,false);assert.equal(recovery('save',{conflict:true,offline:true}).action,'export');assert.equal(recovery('save',{code:413}).action,'export');assert.equal(recovery('save',{session:true}).action,'session');assert.equal(recovery('media-save',{offline:true}).action,'reconnect');assert.equal(recovery('media-read').action,'editor');assert.equal(recovery('publish-uncertain',{offline:true,session:true}).action,'check-publishing');assert.equal(recovery('publish-uncertain').retry,false);assert.equal(recovery('publishing-read').action,'check-records');assert.match(recovery('ai').retained,/not been replaced/);}

// Cross-platform reuse preserves the user's wording and source media while
// starting an independent, unapproved destination draft.
{const c={name:'Release',date:'2027-01-05',genre:'Drum & bass',link:'https://example.com/release'},source={id:'original',kind:'Facebook post',text:'My custom caption.\n\nFind out more: https://example.com/release',approved:true,imageId:'fixture-image',manualPublishedOn:'2026-12-12',packageDate:'2026-12-12',batchId:'batch',post:{postLink:c.link,postFormat:'Square post',postPhase:'Before launch'}};
const original=JSON.stringify(source);
assert.deepEqual(M.crossPlatformTargets(source),['Instagram post','Instagram / Facebook Story','TikTok video']);
const ig=M.crossPlatformDraft(c,'DTR',source,'Instagram post');assert.equal(ig.text,'My custom caption.\n\nVisit our profile for more information.\n\n#DrumAndBass #DnB');assert.equal(ig.post.postImageFit,'Preserve artwork');assert.equal(ig.post.postFormat,'Square post');assert.equal(ig.imageId,source.imageId);assert.equal(ig.reusedFrom,source.id);assert.equal(ig.approved,false);assert.equal(ig.packageDate,'');assert.equal(ig.batchId,undefined);assert.equal(ig.manualPublishedOn,undefined);
const video=M.crossPlatformDraft(c,'DTR',source,'TikTok video');assert.equal(video.videoCaption,ig.text);assert.equal(video.resumeStep,'video');assert.equal(video.videoApproved,false);assert.equal(M.postReady(video),false);assert.equal(video.post.postFormat,'Story / short video cover');
const story=M.crossPlatformDraft(c,'DTR',source,'Instagram / Facebook Story');assert.equal(story.post.postFormat,'Story / short video cover');assert.equal(story.imageId,source.imageId);assert.equal(M.crossPlatformDraft(c,'DTR',source,'Facebook post'),null);assert.equal(M.crossPlatformDraft(c,'DTR',{...source,approved:false},'Instagram post'),null);assert.equal(JSON.stringify(source),original);}
// Multiple destinations share a new group, never the source's publishing identity.
{const c={id:'c',name:'EP',date:'2027-01-05',drafts:[]},source={id:'src',kind:'Facebook post',approved:true,text:'Our new EP is coming soon.',post:{postPhase:'Before launch',postFormat:'Square post'},imageId:'image',manualPublishedOn:'2026-12-12'};
const original=JSON.stringify(source),selection=[{kind:'Instagram post',text:'Our new EP is coming soon.'},{kind:'Instagram / Facebook Story',text:'Discover the EP.'},{kind:'TikTok video',text:'Listen to the preview.'}];
const copies=M.crossPlatformBatch(c,'DTR',source,selection);assert.equal(copies.length,3);assert.equal(new Set(copies.map(d=>d.batchId)).size,1);assert.equal(new Set(copies.map(d=>d.id)).size,3);assert.ok(copies.every(d=>d.reusedFrom==='src'&&d.imageId==='image'&&!d.manualPublishedOn&&d.crossBatch));assert.ok(copies.slice(0,2).every(M.postReady));assert.equal(M.postReady(copies[2]),false);assert.equal(copies[2].resumeStep,'video');assert.equal(copies[2].videoCaption,'Listen to the preview.');
assert.equal(M.crossPlatformBatch(c,'DTR',source,[selection[0],selection[0]]),null);assert.equal(M.crossPlatformBatch(c,'DTR',source,[{kind:'Facebook post',text:'Again'}]),null);assert.equal(M.crossPlatformBatch(c,'DTR',source,[selection[0],{kind:'TikTok video',text:'Caption: instructions'}]),null);assert.equal(JSON.stringify(source),original);
c.drafts=[source,...copies];const g=M.batchGroups(c)[0];assert.equal(M.batchJourney(c,g,[],true).action,'publish');assert.equal(M.batchJourney(c,g,[],false).action,'check-records');}
// Quick Create: defaults are validated, dates are calculated afresh, and new
// posts inherit style without copying old text, media or approval.
{const c={name:'EP',date:'2027-01-05',genre:'DnB'},p=M.creationDefaults({platforms:['Facebook post','Facebook post','bad','TikTok video'],tone:'Friendly',theme:'Jungle green',videoStyle:'Aurora Flow'});
assert.deepEqual(p.platforms,['Facebook post','TikTok video']);assert.equal(M.creationDefaults(null).theme,'Dark Trooper red');
const plan=M.quickCreationPlan(c,p,'2026-12-12');assert.equal(plan.date,'2026-12-12');assert.equal(plan.phase,'Before launch');assert.equal(M.quickCreationPlan(c,p,'2027-01-05').phase,'Launch day / available now');
const posts=M.promotionBatch(c,'DTR',{...plan,kinds:plan.platforms,defaults:p});
assert.equal(posts.length,2);assert.ok(posts.every(d=>d.post.postTone==='Friendly'&&d.post.postTheme==='Jungle green'&&!d.approved&&!d.imageId));
assert.equal(posts[0].kind,'Facebook post');assert.equal(posts[1].kind,'TikTok video');}
// Recommendations use saved evidence, never suggest an existing format, and expire.
{const c=M.newCampaign({name:'Launch',type:'Music release',date:'2026-12-13'});
 const today='2026-12-12';
 assert.equal(M.homeCreativeActions([c],today)[0].kind,'create');
 const source={id:'src',kind:'Facebook post',approved:true,text:'Listen to the new release.',post:{}};
 c.drafts=[source,{id:'ig',kind:'Instagram post',approved:false,text:'Draft'}];
 const before=JSON.stringify(c),a=M.homeCreativeActions([c],today)[0];
 assert.equal(a.kind,'reuse');assert.equal(a.draftId,'src');assert.deepEqual(a.targets,['Instagram / Facebook Story','TikTok video']);
 assert.equal(JSON.stringify(c),before);
 c.drafts.push({kind:'Instagram / Facebook Story'},{kind:'TikTok video'});
 assert.deepEqual(M.homeCreativeActions([c],today),[]);
 assert.deepEqual(M.homeCreativeActions([{...c,date:'2026-10-01',drafts:[]}],today),[]);
 assert.deepEqual(M.homeCreativeActions([{...c,date:'2026-12-13',drafts:[{...source,approved:false}]}],today),[]);
 assert.deepEqual(M.homeCreativeActions([c],'bad'),[]);
}
// Campaign identities are reusable snapshots, not global style mutations.
{const defaults={platforms:['Facebook post'],theme:'Jungle green',tone:'Friendly',videoStyle:'Aurora Flow'};
 const base=M.campaignIdentityFromForm([],{},'Label',defaults);
 assert.equal(base.name,'Label');assert.equal(base.theme,'Jungle green');
 const a={id:'artist',identity:M.campaignIdentityFromForm([],{identityName:'DJ Example',identityTheme:'Purple pulse'},'Label',defaults)};
 const b=M.campaignIdentityFromForm([a],{identitySource:'artist'},'Different label',{theme:'Midnight blue'});
 assert.deepEqual(b,a.identity);assert.notEqual(b,a.identity);
 const custom=M.campaignIdentityFromForm([a],{identitySource:'artist',identityTone:'Professional'},'Label',defaults);
 assert.equal(custom.tone,'Professional');assert.equal(a.identity.tone,'Friendly');
 assert.equal(M.identityChoices([a,{...a,id:'other'}]).length,1);
 assert.deepEqual(M.campaignCreationDefaults(a,{...defaults,theme:'Midnight blue'}),{...defaults,theme:'Purple pulse'});
 assert.deepEqual(M.campaignCreationDefaults({},defaults),M.creationDefaults(defaults));
 assert.equal(M.packageDraft({...a,name:'Release',date:'2026-12-15'},'DJ Example',{kind:'Facebook post',phase:'Before launch',date:'2026-12-12'}).post.postTheme,'Purple pulse');
}
// Brand logos remain private references, never implicitly inherited by a renamed artist.
{const logo='a'.repeat(64),other='b'.repeat(64),defaults={logoId:logo};
 const label=M.campaignIdentityFromForm([],{},'Label',defaults,[logo]);
 assert.equal(label.logoId,logo);
 assert.equal(M.campaignIdentityFromForm([],{identityName:'Other artist'},'Label',defaults,[logo]).logoId,undefined);
 assert.equal(M.campaignIdentityFromForm([],{identityLogo:'none'},'Label',defaults,[logo]).logoId,undefined);
 const c={id:'a',name:'Release',identity:label};
 assert.equal(M.campaignIdentityFromForm([c],{identitySource:'a'},'Other',{},[logo]).logoId,logo);
 assert.equal(M.campaignIdentityFromForm([c],{identitySource:'a',identityName:'Other',identityLogo:other},'Other',{},[logo,other]).logoId,other);
 assert.equal(M.campaignIdentityFromForm([],{identityLogo:other},'Label',defaults,[logo]).logoId,undefined);
 assert.equal(M.mediaCatalogue({defaultLogoId:logo,campaigns:[{...c,identity:{...label,logoId:other}}]}).filter(r=>r.kind==='Logo').length,2);
}
// The assistant is local, deterministic and never produces a publishing command.
{const campaigns=[{id:'a',name:'Underground EP'},{id:'b',name:'Radio Friday'}];
 let p=M.marketingIntent('Create a Facebook and Instagram post for Underground EP',campaigns);
 assert.equal(p.intent,'create');assert.equal(p.campaignId,'a');assert.deepEqual(p.platforms,['Instagram post','Facebook post']);
 assert.equal(M.marketingIntent('Reuse my approved post').intent,'reuse');
 assert.equal(M.marketingIntent('Schedule a TikTok video').intent,'publishing');
 assert.equal(M.marketingIntent('Find DJs for Radio Friday',campaigns).campaignId,'b');
 assert.equal(M.marketingIntent('What should I do today?').intent,'daily');
 assert.equal(M.marketingIntent('delete my posts').intent,'unknown');
 assert.equal(M.marketingIntent('Buffer failed to publish').intent,'help');
 assert.equal(M.marketingIntent('Create a new event "Launch Night" on 2027-01-15').name,'Launch Night');
 assert.equal(M.marketingIntent('Create a new event "Launch Night" on 2027-01-15').date,'2027-01-15');
 assert.equal(M.marketingIntent('Create posts for Underground EP and Radio Friday',campaigns).campaignId,'');
}
{const campaigns=[{id:'a',name:'Underground EP'},{id:'b',name:'Radio Friday'}],p=M.marketingIntent('Create a Facebook post');
 assert.equal(M.marketingFollowup(p,'Underground EP',campaigns).campaignId,'a');
 assert.deepEqual(M.marketingFollowup(p,'also TikTok',campaigns).platforms,['Facebook post','TikTok video']);
 assert.deepEqual(M.marketingFollowup(p,'only Instagram',campaigns).platforms,['Instagram post']);
 assert.equal(M.marketingFollowup(p,'delete it',campaigns).intent,'unknown');
 assert.equal(M.marketingFollowup(p,'check publishing calendar',campaigns).intent,'publishing');
 assert.equal(M.parseMarketingRoute('{"intent":"create","platforms":["Facebook post"]}','Give my release some exposure',campaigns).intent,'create');
 assert.equal(M.parseMarketingRoute('{"intent":"publish","platforms":[]}','send it',campaigns),null);
 assert.equal(M.parseMarketingRoute('{"intent":"create","platforms":[],"command":"delete"}','send it',campaigns),null);
 assert.equal(M.parseMarketingRoute('{"intent":"create","platforms":[]}','delete it',campaigns),null);
}
{const day='2026-12-12',p=M.marketingIntent('Create a marketing campaign for my new drum and bass release "Test EP" next Friday',[],day);
 assert.equal(p.intent,'new');assert.equal(p.date,'2026-12-18');assert.equal(p.genre,'Drum & bass');assert.equal(p.name,'Test EP');
 assert.equal(M.marketingDate('next Friday','2026-12-18'),'2026-12-25');assert.equal(M.marketingDate('tomorrow',day),'2026-12-13');assert.equal(M.marketingDate('2026-02-30',day),'');
 const c={name:'Test EP',date:p.date,type:'Music release',genre:p.genre,audience:'Jungle fans',drafts:[]},k=['Facebook post','TikTok video'],rows=M.marketingCampaignPlan(c,k,{},day);
 assert.deepEqual(rows.map(r=>r.date),[day,p.date,'2026-12-21']);assert.deepEqual(rows.map(r=>r.label),['Teaser','Launch day','Follow-up']);
 const drafts=M.marketingCampaignDrafts(c,'Label',k,{},day);
 assert.equal(drafts.length,4);assert.ok(drafts.every(d=>!d.approved&&!d.manualPublishedOn));assert.equal(new Set(drafts.map(d=>d.id)).size,4);assert.equal(new Set(drafts.map(d=>d.batchId)).size,3);assert.equal(c.drafts.length,0);
 assert.equal(M.marketingCampaignPlan({...c,date:'2026-12-01'},k,{},day)[0].date,day);
 assert.deepEqual(M.marketingCampaignPlatforms('Music release',['Facebook post'],{}),['Facebook post']);
 assert.equal(M.marketingCampaignPlan(c,[],{},day).length,0);
}
{const day='2026-12-12',c={id:'sc',name:'Release',date:'2026-12-16',drafts:[{id:'old',kind:'Facebook post',packageDate:'2026-12-10',post:{postPhase:M.instagramPhases[0]}},{id:'crowd',kind:'Facebook post',packageDate:'2026-12-14',post:{postPhase:M.instagramPhases[0]}},{id:'queued',kind:'Facebook post',packageDate:'2026-12-14'}]};
 const records=[{campaign:'sc',draft:'queued',kind:'Facebook post',receipt:{state:'queued',status:'scheduled',dueAt:'2026-12-14T12:00:00'}}],before=JSON.stringify(c),p=M.schedulingInsights([c],records,day,true);
 assert.equal(p.days.length,7);assert.equal(p.days[2].booked,1);assert.equal(p.days[2].planned,1);assert.equal(p.issues.find(i=>i.draftId==='old').alternative,day);assert.equal(p.issues.find(i=>i.draftId==='crowd').alternative,'2026-12-15');assert.ok(p.issues.some(i=>i.kind==='launch'));assert.ok(!p.issues.some(i=>i.draftId==='queued'));assert.equal(JSON.stringify(c),before);assert.equal(M.schedulingInsights([c],records,day,false).known,false);
 const late={...c,date:day,drafts:[{id:'old',kind:'Facebook post',packageDate:'2026-12-10',post:{postPhase:M.instagramPhases[0]}}]};assert.equal(M.schedulingInsights([late],[],day,true).issues[0].alternative,'');
}
{const base='https://example.com/music/';
 assert.equal(M.websiteBase(base),base);assert.equal(M.websiteBase('https://user:pass@example.com/'),'');assert.equal(M.websiteBase('https://127.0.0.1/'),'');assert.equal(M.websiteBase('https://example.local/'),'');assert.equal(M.websiteBase('http://example.com/'),'');
 assert.ok(M.websiteEndpoint(base,'Posts','jungle').startsWith(base+'wp-json/wp/v2/posts?'));assert.ok(M.websiteEndpoint(base,'Products','').includes('wc/store/v1/products'));assert.equal(M.websiteEndpoint(base,'constructor',''),'');
 assert.deepEqual(M.websiteTarget('example.com/shop?utm_source=test#products'),{link:'https://example.com/shop/',base:'https://example.com/',kind:'shop',slug:'',preferredBase:'',page:1});
 assert.equal(M.websiteTarget('https://example.com/shop/page/2/').page,2);
 assert.equal(M.websiteTarget('https://example.com/shop/?product-page=3').page,3);
 assert.equal(M.websiteTarget('https://example.com/lesson/?product-page=3'),null);
 assert.equal(M.websitePage(101),100);assert.equal(M.websiteTotalPages(0),0);assert.equal(M.websiteTotalPages(null),null);
 assert.equal(new URL(M.websiteEndpoint(base,'Products','','','',false,2)).searchParams.get('page'),'2');
 assert.equal(M.websiteTarget('https://example.com/shop/hidden-course/').kind,'product');
 assert.equal(M.websiteTarget('https://example.com/shop/hidden-course/').slug,'hidden-course');
 assert.equal(M.websiteTarget('https://example.com/wp/shop/').preferredBase,'https://example.com/wp/');
 assert.equal(M.websiteTarget('https://example.com/product-category/clothes/').kind,'shop');
 assert.equal(M.websiteTarget('https://example.com/?token=secret'),null);
 assert.equal(M.websiteTarget('https://user:pass@example.com/shop/'),null);
 assert.equal(M.websiteTarget('https://127.0.0.1/shop/'),null);
 const slugEndpoint=new URL(M.websiteEndpoint('https://example.com/','Products','','','hidden-course'));
 assert.equal(slugEndpoint.pathname,'/wp-json/wc/store/v1/products');assert.equal(slugEndpoint.searchParams.get('slug'),'hidden-course');
 assert.equal(new URL(M.websiteEndpoint(base,'Pages','','','',true)).searchParams.get('rest_route'),'/wp/v2/pages');
 assert.deepEqual(M.websiteTypes({release:{name:'Music releases',rest_base:'releases',rest_namespace:'wp/v2'},guest:{name:'People',rest_base:'users',rest_namespace:'wp/v2'}}),[{collection:'Custom content',custom:'releases',label:'Music releases'}]);
 const rows=M.websiteItems([{id:1,status:'publish',title:{rendered:'Jungle &amp; Bass'},excerpt:{rendered:'<p>New release</p>'},link:'https://example.com/music/release/'},{id:2,status:'private',title:{rendered:'Private'},link:'https://example.com/private'},{id:3,status:'publish',title:{rendered:'Wrong link'},link:'https://elsewhere.test/'}],'Posts',base);
 assert.equal(rows.length,1);assert.equal(rows[0].title,'Jungle & Bass');assert.equal(rows[0].summary,'New release');assert.equal(rows[0].type,'Music release');assert.equal(M.websiteCustomCollection('users'),'');assert.equal(M.websiteCustomCollection('../posts'),'');assert.ok(M.websiteEndpoint(base,'Custom content','','releases').includes('/wp/v2/releases?'));assert.equal(M.websiteEndpoint(base,'Custom content','','users'),'');assert.equal(M.websiteItems([{id:4,status:'publish',title:{rendered:'New EP'},link:'https://example.com/releases/new-ep/'}],'Custom content',base)[0].type,'Music release');
 const products=M.websiteItems([{id:2,name:'Hoodie',permalink:'https://example.com/product/hoodie/',short_description:'Cotton &amp; print',images:[{src:'https://cdn.example.com/hoodie.png',thumbnail:'https://cdn.example.com/small-hoodie.png'}]}],'Products',base);assert.equal(products[0].type,'Merchandise');assert.equal(products[0].image,'https://cdn.example.com/hoodie.png');assert.equal(products[0].thumbnail,'https://cdn.example.com/small-hoodie.png');
}
{const day='2026-12-12',base={kind:'Channel',from:'2026-12-01',to:'2026-12-07',source:'Report',complete:'yes',clickKind:'Outbound link clicks',spend:'20',clicks:'10'},c={id:'x',name:'Test',measurements:[{...base,id:'a',label:'Facebook'},{...base,id:'b',label:'Instagram',clicks:'20'},{...base,id:'c',label:'Unknown',complete:''}]};
 const groups=M.promotionalComparisons([c],day);assert.equal(groups.length,1);assert.equal(groups[0].rows[0].label,'Instagram');assert.equal(groups[0].rows[0].metrics.cpc,1);assert.equal(M.promotionalComparisons([{...c,measurements:[...c.measurements,{...base,id:'d',label:'Instagram'}]}],day).length,0);
 const approved={kind:'Facebook post',approved:true,post:{postTone:'Friendly',postTheme:'Purple pulse'}},items=[{id:'a',date:'2026-12-01',drafts:[approved,approved]},{id:'b',date:'2026-12-05',drafts:[approved]}];const evidence=M.preferenceEvidence(items,day);assert.equal(evidence.sample,2);assert.deepEqual(evidence.platforms,['Facebook post']);assert.equal(evidence.tone,'Friendly');assert.equal(M.preferenceEvidence(items.slice(0,1),day).platforms.length,0);
 assert.equal(M.proactiveLearning([],day),null);
}
{const day='2026-12-12',c={id:'s',name:'Release',date:'2026-12-18',drafts:[{id:'old',kind:'Facebook post',packageDate:'2026-12-10',post:{postPhase:M.instagramPhases[0]}}]};
 assert.equal(M.suggestedDayChange([c],[],'s','old','2026-12-10',day,day,true),true);
 assert.equal(M.suggestedDayChange([c],[],'s','old','2026-12-10',day,day,false),false);
 assert.equal(M.suggestedDayChange([c],[],'s','old','2026-12-11',day,day,true),false);
 assert.equal(M.suggestedDayChange([c],[{campaign:'s',draft:'old',receipt:{state:'pending'}}],'s','old','2026-12-10',day,day,true),false);
 assert.equal(M.suggestedDayChange([{...c,drafts:[{...c.drafts[0],manualReminderAt:'2026-12-13T12:00:00Z'}]}],[],'s','old','2026-12-10',day,day,true),false);
 assert.equal(c.drafts[0].packageDate,'2026-12-10');
}
{const source={id:'a',batchId:'batch',kind:'Facebook post',approved:true,text:'A release announcement',manualPublishedOn:'2026-12-12'},ready={id:'b',batchId:'batch',kind:'Instagram post',approved:true,text:'Another release announcement'},review={id:'c',batchId:'batch',kind:'TikTok video',approved:false,text:'Video draft'},c={id:'c',drafts:[source,review,ready]};
 assert.deepEqual(M.nextPlatformDraft(c,source,[],true),{draftId:'b',kind:'Instagram post',action:'publish'});
 assert.deepEqual(M.nextPlatformDraft(c,source,[{campaign:'c',draft:'b',receipt:{state:'pending'}}],true),{draftId:'c',kind:'TikTok video',action:'review'});
 assert.equal(M.nextPlatformDraft(c,source,[],false),null);assert.equal(M.nextPlatformDraft(c,source,[],true,true),null);
 assert.equal(M.nextPlatformDraft({...c,drafts:[source,{...ready,manualHandoffAt:'2026-12-12T12:00:00Z'}]},source,[],true),null);
 assert.equal(M.nextPlatformDraft(c,{...source,batchId:''},[],true),null);
 const lone={...source,batchId:''},other={...ready,batchId:''},loose={...c,drafts:[lone,{...review,batchId:''},{...ready,id:'other-batch'},other]};
 assert.deepEqual(M.nextPlatformDraft(loose,lone,[],true),{draftId:'b',kind:'Instagram post',action:'publish'});
 assert.equal(M.nextPlatformDraft(loose,lone,[{campaign:'c',draft:'b',receipt:{state:'queued',id:'existing'}}],true),null);
 assert.equal(M.nextPlatformDraft({...loose,drafts:[lone,{...other,manualReminderAt:'2027-01-02T16:00:00Z'}]},lone,[],true),null);
 assert.equal(M.nextPlatformDraft({...loose,drafts:[lone,{...other,contactId:'contact'}]},lone,[],true),null);
}
{const cs=[{id:'a',name:'Underground EP'},{id:'b',name:'Radio Friday'}];
 assert.equal(M.contextualMarketingIntent('Create a Facebook post',cs,'a').campaignId,'a');
 assert.equal(M.contextualMarketingIntent('Create a Facebook post for Radio Friday',cs,'a').campaignId,'b');
 assert.equal(M.contextualMarketingIntent('Create posts for Underground EP and Radio Friday',cs,'a').campaignId,'');
 assert.equal(M.contextualMarketingIntent('Create posts for Unknown Artist',cs,'a').campaignId,'');
 assert.equal(M.contextualMarketingIntent('Review campaign results',cs,'a').campaignId,'a');
 assert.equal(M.contextualMarketingIntent('Continue this campaign',cs,'a').campaignId,'a');
 assert.equal(M.contextualMarketingIntent('Delete this campaign',cs,'a').intent,'unknown');
 assert.equal(M.marketingIntent('Import content from my website').intent,'website');
}
// Current release guidance must include the safety-critical labels used by the UI.
assert.ok(M.helpSearch('start phone handover').some(a=>a.id==='phone-publish'));
assert.ok(M.helpSearch('retry & continue').some(a=>a.id==='save'));
assert.ok(M.helpSearch('reload studio').some(a=>a.id==='save'));
assert.ok(M.helpSearch('keep my wording').some(a=>a.id==='ai'));
assert.ok(M.helpSearch('editable image project').some(a=>a.id==='art'));
assert.ok(M.helpSearch('group name & audience').some(a=>a.id==='drafts'));
assert.ok(!M.helpText(false).includes('admin AJAX'));assert.ok(M.helpText(true).includes('admin AJAX'));
// Cross-platform adaptation, music selection and compatibility.
{const c={name:'Release',genre:'DnB',drafts:[{audioId:'a'.repeat(64),audioName:'Track'}]},source={id:'source',kind:'Facebook post',approved:true,text:'A new release. '+('Extra context for the release. '.repeat(40))+'\n\nFind out more: https://example.com/release',post:{postLink:'https://example.com/release',postPhase:'Before launch',postFormat:'Landscape promotion'}};
const v=M.crossPlatformDraft(c,'DTR',source,'TikTok video'),story=M.crossPlatformDraft(c,'DTR',source,'Instagram / Facebook Story');
assert.equal(v.audioId,'a'.repeat(64));assert.equal(v.post.postImageFit,'Preserve artwork');assert.ok(v.videoCaption.length<=350);assert.ok(story.text.length<=180);assert.ok(!v.videoCaption.includes('https://'));assert.equal(M.postReady(v),false);assert.equal(M.crossCompatibility(v.kind,v.post,v.videoCaption).issue,'');assert.ok(M.videoCompatibility(v.kind,{width:1920,height:1080,duration:45,type:'video/webm'}).length===3);assert.deepEqual(M.relatedReuseTrack({...c,drafts:[...c.drafts,{audioId:'b'.repeat(64)}]},source),{});}

{const a=M.newCampaign({name:'First'}),b=M.newCampaign({name:'Second'});a.id='a';b.id='b';
const draft={id:'draft',kind:'Instagram post',text:'A new release',approved:false,resumeStep:'artwork'};
a.drafts=[draft];b.drafts=[{...draft,id:'second',resumeStep:'wording'}];
assert.equal(M.savedDraftStep(draft),'Artwork');assert.equal(M.resumableStandalone([a,b],[],true,false,'a').draftId,'draft');
assert.equal(M.resumableStandalone([a,b],[],false,false,'a'),null);assert.equal(M.resumableStandalone([a,b],[],true,true,'a'),null);
assert.equal(M.resumableStandalone([a],[],true,false,'a').step,'Artwork');
a.drafts=[{...draft,batchId:'batch'}];assert.equal(M.resumableStandalone([a],[],true,false),null);
a.drafts=[{...draft,manualPublishedOn:'2026-12-01'}];assert.equal(M.resumableStandalone([a],[],true,false),null);
a.drafts=[draft];assert.equal(M.resumableStandalone([a],[{campaign:'a',draft:'draft',receipt:{state:'pending'}}],true,false),null);
}


// Calendar priority matches dashboard publishing checks, not fresh creation.
{
 const day='2027-02-10',now=Date.parse('2027-02-10T12:00:00Z'),ready={status:'ready',draft:'ready'},queued={status:'scheduled',draft:'queued',receipt:{id:'buffer'},due:'2027-02-08T12:00:00Z'},future={...queued,draft:'future',due:'2027-02-14T12:00:00Z'},handoff={status:'manualCheck',draft:'handoff'},due={status:'manualPlanned',draft:'due',due:'2027-02-08T12:00:00Z'},later={...due,draft:'later',due:'2027-02-14T12:00:00Z'};
 assert.equal(M.nextPublishingAction([ready,handoff,queued],day,now),queued);
 assert.equal(M.nextPublishingAction([ready,handoff,future],day,now),handoff);
 assert.equal(M.nextPublishingAction([ready,due,future],day,now),due);
 assert.equal(M.nextPublishingAction([ready,later,future],day,now),ready);
 assert.deepEqual(M.publishingAgenda([ready,queued,future,handoff,due,later],'attention',day,now).flatMap(g=>g.items.map(r=>r.draft)).sort(),['due','handoff','queued']);
}

// Bulk status indexing must preserve individual status semantics and scope checks to the chosen campaign.
{const x={id:'status-c',name:'Status campaign',drafts:[{id:'one',kind:'Instagram post',approved:true,text:'Ready'},{id:'two',kind:'Facebook post',approved:true,text:'Handover',manualHandoffAt:'2026-12-01T12:00:00Z'},{id:'three',kind:'Facebook post',text:'Draft'}]};const other={campaign:'different',draft:'one',receipt:{status:'error',state:'done'}};const records=[other];for(const [loaded,limited] of [[true,false],[false,false],[true,true]]){const indexed=M.phonePostStatuses(x,records,loaded,limited);for(const d of x.drafts)assert.deepEqual(indexed.get(d.id),M.phonePostStatus(x,d,records,loaded,limited));}assert.equal(M.phoneStudioPriority(x,records,true).draft,'two');assert.equal(M.phoneStudioPriority(x,records,false),null);assert.equal(M.phoneStudioPriority(x,records,true,true),null);const readyOnly={...x,drafts:[x.drafts[0]]};assert.equal(M.phoneStudioPriority(readyOnly,records,true),null);}
 // Reuse checks are identical for single and multiple platform choices.
 {const source={id:'src',kind:'Instagram post'},copy={id:'copy',kind:'Facebook post',reusedFrom:'src'},c={id:'c',drafts:[source,copy]};
 const rec=(draft,status,campaign='c',extra={})=>({draft,campaign,receipt:{state:'done',status,delivery:'automatic',...extra}});
 const check=(records,kinds=['Facebook post'],loaded=true,limited=false)=>M.reusePublishingBlock(c,source,kinds,records,loaded,limited);
 assert.equal(check([]),'');assert.ok(check([],['Facebook post'],false));assert.ok(check([],['Facebook post'],true,true));
 for(const state of ['scheduled','sending','error','needs_approval']){assert.ok(check([rec('copy',state)]));assert.ok(check([rec('copy',state)],['Facebook post','TikTok video']));assert.equal(check([rec('copy',state)],['TikTok video']),'');}
 assert.ok(check([rec('src','sending')]));assert.ok(check([rec('copy','sent','c',{delivery:'notification'})]));assert.equal(check([rec('copy','sent')]),'');assert.equal(check([rec('copy','scheduled','other')]),'');
 copy.manualReminderAt='2027-01-01T12:00:00Z';assert.ok(check([]));delete copy.manualReminderAt;source.manualHandoffAt='2026-12-01T12:00:00Z';assert.ok(check([]));delete source.manualHandoffAt;}

 // Recommendations must reflect current coverage and the saved publishing state.
 {const day='2026-12-12',c=M.newCampaign({name:'Recommendation fixture',type:'Music release',date:'2026-12-13'}),source={id:'src',kind:'Facebook post',approved:true,text:'Listen to the new release.',post:{}};
 c.drafts=[source,{id:'ig',kind:'Instagram post',approved:false,text:'Draft'}];
 assert.deepEqual(M.recommendedReuseTargets(c,source),['Instagram / Facebook Story','TikTok video']);
 assert.deepEqual(M.homeCreativeActions([c],day,[],false),[]);
 assert.deepEqual(M.homeCreativeActions([c],day,[],true,true),[]);
 const uncertain={campaign:c.id,draft:source.id,receipt:{state:'pending'}};
 assert.deepEqual(M.recommendedReuseTargets(c,source,[uncertain]),[]);assert.deepEqual(M.homeCreativeActions([c],day,[uncertain]),[]);
 source.manualHandoffAt='2026-12-12T12:00:00Z';assert.deepEqual(M.recommendedReuseTargets(c,source),[]);delete source.manualHandoffAt;
 c.drafts.push({id:'story',kind:'Instagram / Facebook Story',text:'Already planned'});
 assert.deepEqual(M.recommendedReuseTargets(c,source),['TikTok video']);}

 {const education=M.audienceResearchPlan({type:'Mentoring',genre:'Music production',goal:'5 enquiries'}),merch=M.audienceResearchPlan({type:'Merchandise',genre:'Jungle'});assert.equal(education[0].id,'community');assert.match(education[0].query,/education learning communities/);assert.match(education.find(o=>o.id==='creators').query,/tutorial creators/);assert.equal(merch[0].id,'community');assert.match(merch[0].query,/merchandise public groups/);
 assert.equal(new URL(M.freeResearchUrl('jungle & bass','Instagram')).searchParams.get('q'),'site:instagram.com jungle & bass');assert.equal(new URL(M.freeResearchUrl('test','YouTube')).searchParams.get('q'),'site:youtube.com test');assert.equal(new URL(M.freeResearchUrl('test','TikTok')).searchParams.get('q'),'site:tiktok.com test');assert.equal(new URL(M.freeResearchUrl('test')).searchParams.get('q'),'test');assert.equal(new URL(M.freeResearchUrl('test','invalid')).searchParams.get('q'),'test');}

 {const p={name:'DJ',url:'https://example.org/dj',fit:{genre:'Yes',audience:'Yes',activity:'Yes',engagement:'Yes',format:'Yes'},evidence:'Checked original source',reviewedOn:'2026-01-01',permission:'Public business contact available'},day='2026-12-14';
 assert.equal(M.contactVerificationGuide({...p,name:''},day).field,'name');assert.equal(M.contactVerificationGuide({...p,url:''},day).field,'url');assert.equal(M.contactVerificationGuide({...p,fit:{genre:'Yes'}},day).field,'fit_audience');assert.equal(M.contactVerificationGuide({...p,evidence:''},day).field,'evidence');assert.equal(M.contactVerificationGuide({...p,reviewedOn:''},day).field,'reviewedOn');assert.equal(M.contactVerificationGuide({...p,permission:'Not checked'},day).field,'permission');assert.equal(M.contactVerificationGuide(p,day).field,'save');}

 {const a='a'.repeat(64),b='b'.repeat(64),d='d'.repeat(64),state={campaigns:[{id:'one',name:'First',drafts:[{imageId:a,audioId:b,audioName:'Track'}]},{id:'two',name:'Second',drafts:[{imageId:d}]}]};
 let choices=M.mediaReuseChoices(state,'one',['Artwork','Logo'],'cover');assert.equal(choices.recommended.id,a);assert.equal(choices.other[0].id,d);assert.equal(M.mediaReuseChoices(state,'one',['Music track'],'track').recommended.id,b);assert.equal(M.mediaReuseChoices(state,'missing',['Artwork'],'cover').recommended,null);state.campaigns[0].drafts.push({imageId:d});assert.equal(M.mediaReuseChoices(state,'one',['Artwork'],'cover').recommended,null);}

assert.ok(M.helpSearch('reuse campaign track').some(a=>a.id==='library'));
assert.ok(M.helpSearch('preview the exact image').some(a=>a.id==='phone-publish'));
assert.ok(M.helpSearch('pollinations').some(a=>a.id==='ai'));
assert.ok(M.helpText(true).includes('RELEASE-CHECKLIST.md'));
assert.ok(!M.helpText(false).includes('RELEASE-CHECKLIST.md'));

 // The standalone release guides must stay aligned with the actual role-specific in-app guide.
 {
 const fs=require('node:fs'),path=require('node:path');
 const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
 const php=read('dtr-marketing-studio.php'),version=php.match(/^ \* Version: (\d+\.\d+\.\d+)$/m)?.[1];
 assert.ok(version,'Plugin header version');
 assert.ok(php.includes("const VERSION = '"+version+"';"),'Plugin constant matches header');
 assert.ok(read('readme.txt').split(/\r?\n/).includes('Stable tag: '+version),'Stable tag matches header');
 assert.ok(read('README.md').includes('## Current quick start ('+version+')'),'Current quick start matches header');
 const user=read('USER-GUIDE.md'),admin=read('ADMIN-GUIDE.md'),checklist=read('RELEASE-CHECKLIST.md');
 for(const [name,guide] of [['User guide',user],['Admin guide',admin]]) assert.ok(guide.includes('Release candidate '+version+'.'),name+' version');
 assert.ok(checklist.includes('Candidate: '+version+'.'),'Acceptance checklist version');
 const userArticles=M.helpSearch('','',false),allArticles=M.helpSearch('','',true),userIds=new Set(userArticles.map(a=>a.id));
 assert.ok(userArticles.length>0&&allArticles.length>userArticles.length,'Both guide roles present');
 assert.equal(new Set(allArticles.map(a=>a.id)).size,allArticles.length,'Unique help IDs');
 for(const a of allArticles){
 const isUser=userIds.has(a.id),guide=isUser?user:admin,role=isUser?'User':'Admin';
 const heading='## '+a.title;
 const start=guide.indexOf(heading+'\n');
 assert.ok(start>=0,role+' guide missing '+a.id);
 const next=guide.indexOf('\n## ',start+heading.length);
 const section=guide.slice(start,next<0?undefined:next);
 for(const line of [a.intro,...a.steps,a.example,a.note]) assert.ok(section.includes(line),role+' guide differs from help '+a.id+': '+line);
 if(!isUser) assert.ok(!user.includes(heading+'\n'),'Admin article leaked into user guide: '+a.id);
 }
 }
 // Natural-language help uses local ranked search, not external AI or additional permissions.
 assert.equal(M.helpSearch('Why is my Facebook post missing text?')[0].id,'phone-publish');
 assert.equal(M.helpSearch('How do I log in?')[0].id,'phone-start');
 assert.equal(M.helpSearch('My video is frozen!')[0].id,'render-recovery');
 assert.equal(M.helpSearch('How can I find contacts?')[0].id,'research');
 assert.ok(M.helpSearch('How do I reuse a post?').some(a=>a.id==='drafts'));
 assert.equal(M.helpSearch('why is my Facebook post missing text?','',false,'Administrator').length,0);
 assert.equal(M.helpSearch('why is my Facebook post missing text?','research').length,0);
 assert.equal(M.helpSearch('!!!').length,M.helpSearch().length);
 assert.equal(M.helpSearch('zzzz-no-match').length,0);

 // All quick help choices must open a real, manager-visible answer and retain the best search match.
 {
 const topics=M.helpQuickTopics();
 assert.equal(topics.length,4);
 assert.equal(new Set(topics.map(t=>t.id)).size,topics.length);
 for(const topic of topics){
 assert.ok(M.helpSearch().some(a=>a.id===topic.id));
 assert.equal(M.helpSearch(topic.query)[0]?.id,topic.id);
 }
 }

 // A completed or uncertain handover cannot silently start another transfer.
 {
 const action=M.phoneTransferActions;
 assert.deepEqual(action(),{transfer:true,record:false,check:false});
 for(const ref of [{shareDelivered:true,shareAttempted:true},{shareDownloaded:true}]){
 assert.deepEqual(action(ref),{transfer:false,record:true,check:true});
 }
 for(const ref of [{shareAttempted:true},{shareUncertain:true},{shareUncertain:true,shareDelivered:true}]){
 assert.deepEqual(action(ref),{transfer:false,record:false,check:true});
 }
 assert.equal(action({shareAttempted:false,shareUncertain:false}).transfer,true);
 }

 // The caption step is required before either media transfer, but caption-free posts remain possible.
 assert.equal(M.phoneCaptionReady({shareCaption:'Release out now'}),false);
 assert.equal(M.phoneCaptionReady({shareCaption:'Release out now',captionReady:true}),true);
 assert.equal(M.phoneCaptionReady({shareCaption:'Release out now',captionReady:'true'}),false);
 assert.equal(M.phoneCaptionReady({shareCaption:'  '}),true);
 assert.equal(M.phoneCaptionReady(),true);

})();

// Shop campaign identity survives a rename, permalink change and pre-launch state.
{
 const assert=require("node:assert/strict"),M=require("../assets/model.js");
 const rows=[{id:'early',nativeProductId:22,link:''},{id:'previous',nativeProductId:22,link:'https://example.com/old'},{id:'legacy',link:'https://example.com/new'},{id:'other-product',nativeProductId:23,link:'https://example.com/new'},{id:'no-link',link:''}];
 assert.deepEqual(M.websiteCampaignMatches({nativeProductId:22,link:''},rows).map(c=>c.id),['early','previous']);
 assert.deepEqual(M.websiteCampaignMatches({nativeProductId:22,link:'https://example.com/new'},rows).map(c=>c.id),['early','previous','legacy']);
 assert.deepEqual(M.websiteCampaignMatches({id:22,link:''},rows),[],'Public product ID is not a native product identity');
 assert.equal(M.nativeProductId('22'),0);assert.equal(M.nativeProductId(-1),0);assert.equal(M.nativeProductId(1.5),0);
 assert.equal(M.shopCampaignType('DTR one-to-one mentoring'),'Mentoring');
 assert.equal(M.shopCampaignType('DJ production masterclass'),'Education course');
 assert.equal(M.shopCampaignType('Academy hoodie'),'Merchandise');
 assert.equal(M.shopCampaignType('Dark Trooper unknown product'),'Merchandise');
 assert.equal(M.normalize(M.newCampaign({nativeProductId:22})).nativeProductId,22);
}
console.log('Native product identity and classification checks passed');

// Shop product review is read-only and rejects mismatched or unsafe product links.
{
 const assert=require('node:assert/strict'),M=require('../assets/model.js');
 const campaign={nativeProductId:22,link:'https://example.com/old',drafts:[{id:'facebook-old',kind:'Facebook post',text:'Visit https://example.com/old',approved:true},{id:'video-old',kind:'TikTok video',videoCaption:'Visit https://example.com/old'},{id:'clean',kind:'Instagram post',text:'Other text'}]};
 const snapshot=JSON.stringify(campaign);
 const p={id:22,status:'publish',visibility:'hidden',passwordProtected:false,link:'https://example.com/new'};
 const r=M.shopLinkReview(campaign,p);
 assert.equal(r.link,'https://example.com/new');assert.equal(r.saved,campaign.link);assert.equal(r.changed,true);assert.equal(r.hidden,true);assert.equal(r.affected,2);
 assert.equal(M.shopLinkReview(campaign,{...p,id:21}),null);
 assert.equal(M.shopLinkReview(campaign,{...p,link:'javascript:alert(1)'}),null);
 assert.equal(M.shopLinkReview(campaign,{...p,link:'https://user:pass@example.com/new'}),null);
 assert.equal(M.shopLinkReview(campaign,{...p,link:''}),null);
 assert.equal(M.shopLinkReview(campaign,{...p,status:'trash'}),null);
 assert.equal(M.shopLinkReview(campaign,{...p,status:'draft'}).link,'');
 assert.equal(M.shopLinkReview(campaign,{...p,passwordProtected:true}).unavailable,true);
 assert.equal(M.shopLinkReview(campaign,{...p,passwordProtected:true}).link,'');
 assert.equal(M.shopLinkReview(campaign,{...p,link:campaign.link}).changed,false);
 assert.equal(JSON.stringify(campaign),snapshot,'Review must not edit saved posts or campaign');
}
console.log('Shop link review checks passed');

// Remember previous links without changing drafts or confusing URL prefixes.
{
 const assert=require('node:assert/strict'),M=require('../assets/model.js');
 const c={nativeProductId:22,link:'https://example.com/new',shopLinkHistory:['https://example.com/old','https://example.com/old','https://example.com/new','javascript:bad','https://name:pass@example.com/secret'],drafts:[
  {id:'caption',kind:'Facebook post',text:'See (https://example.com/old).',approved:true},
  {id:'destination',kind:'Instagram post',text:'No link here',post:{postLink:'https://example.com/old'}},
  {id:'prefix',kind:'Facebook post',text:'https://example.com/older'},
  {id:'current',kind:'Facebook post',text:'https://example.com/new'},
  {id:'video',kind:'TikTok video',videoCaption:'Visit https://example.com/old!'},
  {id:'unrelated',kind:'Creator outreach',text:'https://example.com/old'}
 ]};
 const snapshot=JSON.stringify(c);
 assert.deepEqual(M.shopLinkHistory(c,c.link),['https://example.com/old']);
 assert.deepEqual(M.shopDraftLinkIssues(c).map(x=>x.id),['caption','destination','video']);
 assert.equal(M.shopDraftLinkIssues(c)[1].destination,true);
 assert.deepEqual(M.shopLinkHistory(c,'https://example.com/newer'),['https://example.com/old','https://example.com/new']);
 assert.deepEqual(M.shopDraftLinkIssues(c,'https://example.com/newer').map(x=>x.id),['caption','destination','current','video']);
 assert.equal(M.shopDraftLinkIssues({...c,nativeProductId:0}).length,0);
 assert.equal(M.shopLinkHistory({...c,shopLinkHistory:Array.from({length:25},(_,i)=>'https://example.com/'+i)},c.link).length,20);
 assert.equal(JSON.stringify(c),snapshot,'Review must not mutate campaigns or posts');
}
console.log('Shop link history and affected post review checks passed');

// Calendar tiles and agenda filters must select the same work without conflating drafts and publication checks.
{
 const assert=require('node:assert/strict'),M=require('../assets/model.js');
 const day='2027-02-10',now=Date.parse(day+'T12:00:00Z');
 const row=(draft,status,extra={})=>({draft,status,...extra});
 const rows=[row('draft','draft'),row('ready','ready'),row('error','error',{receipt:{id:'err'}}),row('due','scheduled',{receipt:{id:'due'},due:'2027-02-09T12:00:00Z'}),row('future','scheduled',{receipt:{id:'future'},due:'2027-02-12T12:00:00Z'}),row('manual','manualCheck'),row('reminder','manualPlanned',{due:'2027-02-09T12:00:00Z'}),row('later','manualPlanned',{due:'2027-02-14T12:00:00Z'}),row('done','manualDone')];
 const snapshot=JSON.stringify(rows),pick=key=>M.publishingWorkRows(rows,key,day,now).map(r=>r.draft).sort();
 assert.deepEqual(pick('check'),['due','error','manual','reminder']);
 assert.deepEqual(pick('review'),['draft']);assert.deepEqual(pick('ready'),['ready']);
 assert.deepEqual(pick('priority'),['draft','due','error','manual','ready','reminder']);
 assert.deepEqual(pick('scheduled'),['due','future']);assert.deepEqual(pick('manual'),['later','manual','reminder']);assert.deepEqual(pick('published'),['done']);
 for(const key of ['check','review','ready','scheduled','manual','published','priority','all'])assert.deepEqual(M.publishingAgenda(rows,key,day,now).flatMap(g=>g.items.map(r=>r.draft)).sort(),pick(key));
 assert.equal(M.nextPublishingAction(rows,day,now).draft,'error');assert.equal(JSON.stringify(rows),snapshot);
}
console.log('Distinct calendar work filters passed');

// Calendar reads fail closed, and a bulk read is bounded to confirmed due references.
{
 const assert=require('node:assert/strict'),M=require('../assets/model.js');
 const record={key:'key-1',campaign:'campaign',draft:'draft',receipt:{state:'queued',id:'id-1'}};
 assert.deepEqual(M.calendarSnapshot({items:[record],limited:false}),{items:[record],limited:false});
 assert.deepEqual(M.calendarSnapshot({items:[],limited:true}),{items:[],limited:true});
 for(const bad of [null,{}, {items:[]},{items:[],limited:'false'},{items:[null],limited:false},{items:[{...record,receipt:null}],limited:false},{items:[record,record],limited:false}])assert.equal(M.calendarSnapshot(bad),null);
 const day='2027-02-10',now=Date.parse(day+'T12:00:00Z');
 const due={...record,status:'scheduled',due:'2027-02-09T12:00:00Z'};
 const candidates=[{...due,key:'missing-id',receipt:{state:'pending'}},{...due,key:'future',due:'2027-02-12T12:00:00Z'},{...due,key:'recent',receipt:{...record.receipt,checkedAt:'2027-02-10T11:55:00Z'}},{...due,key:'published',status:'published'},...Array.from({length:8},(_,i)=>({...due,key:'due-'+i,receipt:{...record.receipt,id:'id-'+i}}))];
 const snapshot=JSON.stringify(candidates);
 assert.deepEqual(M.dueBufferChecks(candidates,day,now).map(r=>r.key),['due-0','due-1','due-2','due-3','due-4']);
 assert.equal(M.dueBufferChecks(candidates,day,now,2).length,2);assert.equal(M.dueBufferChecks(candidates,day,now,200).length,5);assert.equal(JSON.stringify(candidates),snapshot);
}
console.log('Publishing snapshot and bounded read-only checks passed');

// Quick edits and copies use fresh history and replace only complete destination URLs.
{
 const assert=require('node:assert/strict'),M=require('../assets/model.js');
 const old='https://example.com/product',next='https://example.com/new',text='Visit ('+old+'). or '+old+'/variant and '+old+'?colour=blue.';
 assert.deepEqual(M.captionLinkChange(text,old,next),{text:'Visit ('+next+'). or '+old+'/variant and '+old+'?colour=blue.',matches:1});
 assert.equal(M.captionLinkChange('Visit '+old+'/variant',old,'').matches,0);
 assert.equal(M.captionLinkChange('Visit '+old+'!',old,'').matches,1);
 assert.equal(M.captionLinkChange(text,old,'javascript:bad').text,text);
 const source={id:'source',kind:'Facebook post',text,post:{postLink:old,postPhase:M.instagramPhases[1]},approved:false},c={id:'campaign',drafts:[source],link:old};
 const data={date:'',link:next,phase:M.instagramPhases[1],text};
 const value=M.quickPost(c,source,data);assert.equal(value.text,M.captionLinkChange(text,old,next).text);assert.equal(value.packageDate,'');
 assert.equal(M.quickPost(c,source,{...data,link:'',text:'Visit '+old+'/variant'}).text,'Visit '+old+'/variant');assert.equal(M.quickPost(c,source,{...data,link:''}),null);
 assert.equal(M.quickPostBlock(c,source,false,[],true,false),'');assert.ok(M.quickPostBlock(c,source,false,[],false,false));assert.ok(M.quickPostBlock(c,source,true,[],true,true));
 const receipt={campaign:c.id,draft:source.id,receipt:{state:'pending'}};
 assert.ok(M.quickPostBlock(c,source,false,[receipt],true,false));assert.ok(M.quickPostBlock(c,source,true,[receipt],true,false));
 assert.ok(M.quickPostBlock(c,{...source,approved:true},false,[],true,false));assert.equal(M.quickPostBlock(c,{...source,approved:true},true,[],true,false),'');
}
console.log('Quick edit safety and exact caption link checks passed');
{
 const assert=require('node:assert/strict'),M=require('../assets/model.js');
 const day='2026-12-16',opts={start:day,days:7,platforms:['Facebook post']},product={id:50,title:'DTR Hoodie',status:'publish',visibility:'visible',passwordProtected:false,inStock:true,link:'https://shop.example/hoodie',onSale:true};
 assert.equal(M.marketingIntent('Plan next week’s marketing',[],day).intent,'autopilot');
 assert.equal(M.marketingIntent('Plan next week’s marketing',[],day).autopilot.start,'2026-12-21');
 assert.equal(M.marketingIntent('Promote my mentoring courses over the next two weeks',[],day).autopilot.days,14);
 assert.equal(M.marketingIntent('Do not plan next week’s marketing',[],day).intent,'unknown');
 const existing=[{id:'launch',name:'Upcoming EP',type:'Music release',date:'2026-12-18',drafts:[]},{id:'recent',name:'Recent EP',type:'Music release',date:'2026-12-12',drafts:[{id:'d',kind:'Facebook post',packageDate:day,approved:false}]},{id:'hidden',name:'Hidden course',type:'Education course',date:day,nativeProductId:51,link:'https://shop.example/hidden',drafts:[]}];
 const products=[product,{...product,id:51,title:'Hidden course',link:'https://shop.example/hidden',visibility:'hidden'},{...product,id:52,passwordProtected:true},{...product,id:53,inStock:false},{...product,id:54,status:'draft'},{...product,id:55,passwordProtected:undefined}];
 const monthOpts=M.autopilotRequest('Plan next month',[],day);
 assert.equal(monthOpts.start,'2027-01-01');
 assert.equal(monthOpts.days,31);
 assert.equal(M.autopilotRequest('Plan next month',[],'2028-01-29').days,29);
 const monthlyProducts=Array.from({length:10},(_,i)=>({...product,id:200+i,title:'Hoodie '+i,link:'https://shop.example/h'+i,visibility:'visible'}));
 const rotation=monthlyProducts.slice(0,4).map(p=>({...p,onSale:false}));
 rotation[1].createdOn='2026-12-10';
 rotation[2].onSale=true;rotation[2].saleEndsOn=day;
 rotation[3].onSale=true;rotation[3].saleEndsOn='2026-12-15';
 const picks=M.autopilotPlan([],rotation,[],opts,{},day);
 assert.deepEqual(picks.map(r=>r.productId),[202,201,200,203]);
 assert.equal(picks[0].date,day);
 assert.match(picks[1].reason,/Added to the shop/);
 const linked=rotation.map((p,i)=>({id:'linked'+i,name:p.title,type:'Merchandise',date:'2026-09-01',link:p.link,nativeProductId:p.id,drafts:[{id:'post'+i,kind:'Facebook post',packageDate:['2026-11-14','2026-10-01','2026-12-15','2026-09-02'][i]}]}));
 assert.deepEqual(M.autopilotPlan(linked,rotation.map(p=>({...p,onSale:false,createdOn:''})),[],opts,{},day).map(r=>r.productId),[203,201,200]);
 const vertical=M.autopilotPlan([],monthlyProducts,[],{...monthOpts,vertical:true},{},day);
 assert.equal(vertical.length,8);
 assert.ok(vertical.every(row=>row.platforms.length===4&&row.platforms.includes('TikTok video')&&row.platforms.includes('Instagram / Facebook Story')));
 const monthlyPlan=M.autopilotPlan([],monthlyProducts,[],monthOpts,{},day);
 assert.equal(monthlyPlan.length,8);
 assert.equal(new Set(monthlyPlan.map(r=>r.productId)).size,8);
 assert.equal(monthlyPlan[7].date,'2027-01-28');
 const plan=M.autopilotPlan(existing,products,[],opts,{},day);
 assert.deepEqual(plan.map(r=>r.key),['campaign:hidden','campaign:launch','product:50']);
 assert.equal(plan[0].visibility,'hidden');
 const scoped={...opts,shopQuery:'sku:OLD-DTR'};
 assert.deepEqual(M.autopilotPlan(existing,[products[1]],[],scoped,{},day).map(r=>r.key),['campaign:hidden']);
 assert.deepEqual(M.autopilotPlan(existing,[],[],scoped,{},day),[]);
 assert.deepEqual(M.autopilotPlan(existing,[{...products[1],inStock:false}],[],scoped,{},day),[]);

 assert.equal(M.autopilotProduct({...product,visibility:'hidden',status:'private'}),false);
 assert.equal(M.autopilotProduct({...product,visibility:'hidden',passwordProtected:true}),false);
 assert.equal(M.autopilotProduct({...product,visibility:'hidden',inStock:false}),false);
 assert.equal(M.autopilotProduct({...product,visibility:'unknown'}),false);
 assert.equal(M.autopilotPlan([], [{...product,visibility:'hidden'}],[],opts,{},day)[0].visibility,'hidden');
 assert.equal(plan[1].date,'2026-12-18');assert.notEqual(plan[2].date,day);assert.equal(new Set(plan.map(r=>r.date)).size,3);
 assert.deepEqual(M.autopilotPlan(existing,products,[],{...opts,type:'Mentoring'},{},day),[]);
 assert.deepEqual(M.autopilotPlan(existing,products,[],{...opts,ids:['launch']},{},day).map(r=>r.key),['campaign:launch']);
 assert.equal(M.autopilotProduct({...product,link:'https://user:pw@shop.example/'}),false);
 const prepared=M.promotionBatch(existing[0],'DTR',{kinds:plan[0].platforms,date:plan[0].date,phase:plan[0].phase,label:'Dex weekly promotion'});
 assert.ok(prepared.every(d=>!d.approved));
 assert.ok(!M.autopilotPlan([...existing,{id:'new',name:product.title,type:'Merchandise',nativeProductId:50,date:day,link:product.link,drafts:[{id:'recent-product',kind:'Facebook post',packageDate:plan[1].date}]}],products,[],opts,{},day).some(r=>r.productId===50));
 console.log('Dex autopilot intent, product eligibility, duplicate avoidance and planning checks passed');
}

{
 const assert=require('node:assert/strict'),M=require('../assets/model.js');
 const product={id:65,title:'Production mentoring',status:'publish',visibility:'hidden',passwordProtected:false,inStock:true,link:'https://shop.example/mentoring',onSale:true,price:'1',summary:'Unverified discount claim'};
 const c=M.newCampaign({name:product.title,type:'Mentoring',date:'2026-12-18',link:product.link});
 const drafts=M.autopilotDrafts(c,'DTR',{kinds:M.batchPlatforms,date:c.date,phase:M.instagramPhases[1]},product);
 assert.equal(drafts.length,4);
 for(const d of drafts){assert.equal(d.approved,false);assert.equal(d.post.postLink,product.link);assert.ok(!M.draftCaptionIssue(d),M.draftCaptionIssue(d));assert.ok(M.publicCaption(d).includes(product.title));assert.ok(!/discount|on sale|£1|\$1/.test(M.publicCaption(d)));}
 const fb=drafts.find(d=>d.kind==='Facebook post'),ig=drafts.find(d=>d.kind==='Instagram post'),video=drafts.find(d=>d.kind==='TikTok video');
 assert.ok(fb.text.includes(product.link));assert.ok(!ig.text.includes(product.link));assert.ok(!video.videoCaption.includes(product.link));assert.equal(video.videoApproved,false);
 assert.match(ig.text,/mentoring programme/);
 console.log('Dex verified product captions, platform link handling and approval checks passed');
}

{
 const M=require('../assets/model.js'),assert=require('node:assert/strict');
 const title='DTR hoodie',good='Wear your DTR hoodie on the way to the next gig.';
 assert.equal(M.dexCaption(good,title),good);
 for(const bad of [good+' Save 20% today.',good+' Visit https://example.org',good.replace(title,'other item'),null])assert.equal(M.dexCaption(bad,title),null);
}

{
 const M=require('../assets/model.js'),assert=require('node:assert/strict');
 const now=+new Date(2026,11,17,15);
 const sent=(day,hour=13,channelId='fb',delivery='automatic')=>({channelId,receipt:{delivery,status:'sent',sentAt:new Date(2026,11,day,hour,36).toISOString()}});
 const rows=[sent(1),sent(2),sent(2),sent(3,13,'ig'),sent(4,13,'fb','notification'),sent(20),sent(-110)];
 assert.equal(M.dexUsualTime(rows,'fb',now),null);
 rows.push(sent(3));
 assert.deepEqual(M.dexUsualTime(rows,'fb',now),{time:'13:30',days:3});
 assert.equal(M.dexUsualTime([...rows,sent(4,8),sent(5,8),sent(6,8)],'fb',now),null);
}

{
 const M=require('../assets/model.js'),assert=require('node:assert/strict');
 const results={complete:'yes',source:'Facebook',from:'2026-11-01',to:'2026-11-07',spend:'0',clickKind:'Outbound link clicks',viewKind:'Impressions',views:'1000'};
 const examples=['A','B','C'].map((name,i)=>({id:name,name,type:'Music release',goal:'Awareness',date:results.from,drafts:[],results:{...results,clicks:[20,10,15][i],views:i===2?300:1000}}));
 const rank=rows=>M.autopilotPlan(rows,[],[],{start:'2026-12-16'},{},'2026-12-16');
 assert.deepEqual(rank(examples).map(r=>r.title),['C','A','B']);
 assert.match(rank(examples)[0].reason,/15 clicks from 300 impressions/);
 for(const patch of [{source:'Instagram'},{complete:'no'},{spend:2},{views:50},{clicks:6},{clickKind:'All clicks'},{to:'2026-11-06'}]){
  const rows=rank(examples.map((c,i)=>i===2?{...c,results:{...c.results,...patch}}:c));
  assert.equal(rows[0].title,'A');
  assert.ok(!rows.some(r=>r.reason.includes('Highest outbound')));
 }
 assert.equal(rank([...examples,{...examples[0],id:'new',name:'Launch',date:'2026-12-18'}])[0].title,'Launch');
}

{
 const M=require('../assets/model.js'),assert=require('node:assert/strict');
 const campaigns=[{id:'a',name:'Radio'},{id:'b',name:'Release'}];
 const entry=(id,campaign,clicks,channelId='fb',day=10,kind='Facebook post')=>({key:'key-'+id,campaign,kind,channelId,receipt:{id,hasPreview:id==='2',status:'sent',sentAt:new Date(2026,11,day,12).toISOString(),delivery:'automatic',bufferCounts:{clicks,impressions:150}}});
 const list=[entry('1','a',5),entry('2','b',10),entry('3','a',40,'other'),entry('4','a',50,'fb',14),entry('5','a',30,'fb',9,'Story')];
 const last=rows=>M.weeklyBuffer(campaigns,rows,'2026-12-14');
 const summary=last([...list,list[0]]);
 assert.equal(summary.sent,4);
 assert.equal(summary.counted,4);
 assert.equal(summary.leaders.length,1);
 assert.match(summary.leaders[0],/^Release/);
 assert.equal(summary.eligible,4);
 assert.equal(summary.wins[0].peers,2);
 assert.equal(summary.wins[0].key,'key-2');
 assert.equal(summary.wins[0].hasPreview,true);
 const missing=entry('missing','a',undefined);
 missing.receipt.bufferCounts={impressions:200};
 const incomplete=last([list[1],missing]);
 assert.equal(incomplete.counted,2);
 assert.equal(incomplete.eligible,1);
 assert.deepEqual(incomplete.wins,[]);
 const zero=entry('zero','a',0),secondZero=entry('other-zero','b',0);
 const explicit=last([list[1],zero]);
 assert.equal(explicit.eligible,2);
 assert.equal(explicit.wins[0].id,'b');
 assert.equal(explicit.wins[0].peers,2);
 assert.deepEqual(last([zero,secondZero]).wins,[]);
 const mismatch=entry('mismatch','a',70);mismatch.receipt.contentVerified=false;
 assert.equal(last([list[1],zero,mismatch]).wins[0].id,'b','A known content mismatch cannot win');
 assert.equal(last([list[1],mismatch]).eligible,1,'A mismatch cannot create a comparison group');
 assert.equal(last([list[1],mismatch]).wins.length,0);

 const none=entry('none','a',1);delete none.receipt.bufferCounts;
 const low=entry('low','a',5);low.receipt.bufferCounts.impressions=80;
 const viewsMissing=entry('views','a',5);delete viewsMissing.receipt.bufferCounts.impressions;
 const inconsistent=entry('bad','a',500);
 const lost=entry('lost','deleted',5);
 const exclusions=last([list[1],none,missing,low,viewsMissing,inconsistent,mismatch,lost,list[1]]);
 assert.equal(exclusions.sent,8);
 assert.equal(exclusions.counted,7);
 assert.equal(exclusions.eligible,1);
 assert.deepEqual(exclusions.wins,[]);
 assert.deepEqual(exclusions.excluded.map(p=>p.reason).sort(),['content-mismatch','inconsistent','low-impressions','missing-context','no-clicks','no-figures','no-impressions','no-peer']);
 assert.equal(exclusions.excluded.find(p=>p.reason==='no-peer').name,'Release');
 assert.equal(exclusions.excluded.find(p=>p.reason==='missing-context').name,'Saved post');
 const timing=(date,type='Music release')=>M.weeklyPromotionTiming({release:'2026-12-16',date,type});
 assert.equal(timing('2026-12-15').label,'Before launch');
 assert.equal(timing('2026-12-16').label,'On the launch date');
 assert.equal(timing('2026-12-17').label,'After the launch date');
 assert.equal(timing('2026-12-15','Radio show').label,'Before the event');
 assert.equal(timing('2026-12-16','Radio show').label,'On the event date');
 assert.match(timing('2026-12-17','Radio show').tip,/Only mention a replay if/);
 assert.equal(timing('invalid'),null);
 const show={id:'radio',name:'Thursday Radio',type:'Radio show',date:'2026-12-16',link:'https://example.test/tune-in'};
 const timed={kinds:['Facebook post','Instagram post','TikTok video','Instagram / Facebook Story'],date:'2026-12-17',phase:'Launch day / available now',weeklyRecommendation:true};
 const followUp=M.autopilotDrafts(show,'DTR',timed);
 assert.equal(followUp.length,4);
 for(const d of followUp){
  assert.equal(d.post.postPhase,'After launch');
  assert.equal(d.post.postLink,'');
  assert.equal(d.approved,false);
  assert.match(d.videoCaption||d.text,/Thursday Radio[\s\S]*future edition/);
  assert.doesNotMatch(d.videoCaption||d.text,/tune-in|available now|replay|tickets/i);
  assert.equal(M.draftCaptionIssue(d),'');
 }
 const onEvent=M.autopilotDrafts(show,'DTR',{...timed,date:show.date});
 assert.equal(onEvent.length,4);
 for(const d of onEvent){
  const caption=d.videoCaption||d.text;
  assert.match(caption,/Thursday Radio[\s\S]*16 December 2026/);
  assert.doesNotMatch(caption,/available now|live now|link in bio|tickets|today/i);
  assert.equal(caption.includes(show.link),d.kind==='Facebook post');
  assert.equal(d.post.postLink,show.link);
  assert.equal(d.approved,false);
  assert.equal(M.draftCaptionIssue(d),'');
 }
 const datedEventDraft={...onEvent[0],dexReviewWeek:'2026-12-14'};
 assert.equal(M.weeklyEventDraftNeedsReview(show,datedEventDraft,'2026-12-17'),true);
 assert.equal(M.weeklyEventDraftNeedsReview(show,datedEventDraft,'2026-12-16'),false);
 assert.equal(M.weeklyEventDraftNeedsReview(show,onEvent[0],'2026-12-17'),false);
 assert.equal(M.weeklyEventDraftNeedsReview({...show,type:'Music release'},datedEventDraft,'2026-12-17'),false);
 assert.equal(M.weeklyEventDraftNeedsReview(show,{...followUp[0],dexReviewWeek:'2026-12-14'},'2026-12-18'),false);
 const noEventLink=M.autopilotDrafts({...show,link:''},'DTR',{...timed,date:show.date,kinds:['Facebook post']})[0];
 assert.equal(noEventLink.post.postLink,'');
 assert.doesNotMatch(noEventLink.text,/Event details:|https?:/);
 const onRelease=M.autopilotDrafts({...show,type:'Music release'},'DTR',{...timed,date:show.date,kinds:['Facebook post']})[0];
 assert.match(onRelease.text,/Available now/);
 const normal=M.autopilotDrafts(show,'DTR',{...timed,kinds:['Facebook post'],weeklyRecommendation:false})[0];
 assert.equal(normal.post.postLink,show.link);
 assert.equal(normal.post.postPhase,'Launch day / available now');
 const afterRelease=M.autopilotDrafts({...show,type:'Music release'},'DTR',{...timed,kinds:['Facebook post']})[0];
 assert.equal(afterRelease.post.postPhase,'After launch');
 assert.equal(afterRelease.post.postLink,show.link);
 const pool=campaigns.map(c=>({campaignId:c.id,platforms:['Facebook post'],release:'2026-11-01'}));
 assert.equal(M.weeklyPick(pool,summary.wins,'2026-12-14').campaignId,'b');
 assert.equal(M.weeklyPick(pool,summary.wins,'2026-12-14').evidence.key,'key-2');
 assert.equal(M.weeklyPick(pool,[summary.wins[0],{id:'a',kind:'Facebook post'}],'2026-12-14').campaignId,'a');
 assert.equal(M.weeklyPick(pool,[],'2026-12-14').campaignId,'a');
 pool[0].release='2026-12-16';
 assert.equal(M.weeklyPick(pool,summary.wins,'2026-12-14').campaignId,'a');
 assert.match(summary.leaders[0],/Posted 2026-12-10/);
 assert.deepEqual(last([...list,entry('6','a',10)]).leaders,[]);
}

// Weekly hand-off must keep the day and platform the manager reviewed.
{
 const M=require("../assets/model.js"),assert=require("node:assert/strict");
 const day='2026-12-17',campaign={id:'radio',name:'Radio special',date:'2026-12-20',type:'Radio show',drafts:[]};
 const opts={start:day,days:7,ids:['radio'],platforms:['Instagram post'],exactDay:'2026-12-21'};
 const check=(records=[],patch={})=>M.autopilotPlan([campaign],[],records,{...opts,...patch},{},day);
 assert.deepEqual(check().map(r=>[r.campaignId,r.date,r.platforms]),[['radio','2026-12-21',['Instagram post']]]);
 assert.deepEqual(check([{campaign:'other',draft:'booked',kind:'Instagram post',receipt:{state:'queued',status:'scheduled',dueAt:'2026-12-21T15:00:00Z'}}]),[]);
 for(const patch of [{exactDay:'2026-12-24'},{exactDay:'2026-12-16'},{exactDay:'invalid'},{ids:[]},{ids:['radio','other']}])assert.deepEqual(check([],patch),[]);
}

const assert=require("node:assert/strict");
const M=require("../assets/model.js");
const weeklyVideo={id:'target',kind:'TikTok video',batchLabel:'Dex weekly TikTok',videoCaption:'New caption'};
const completedClip={id:'source',kind:'Short video idea',videoId:'1'.repeat(64),videoCaption:'Original caption',videoApproved:true,approved:true};
assert.equal(M.dexReusableVideo({drafts:[weeklyVideo,completedClip]},weeklyVideo),completedClip);
for(const invalid of [{contactId:'c1'},{kind:'Facebook post'},{videoApproved:false},{videoId:'bad'},{musicSettings:{footageDirty:true}},{id:weeklyVideo.id}])
 assert.equal(M.dexReusableVideo({drafts:[{...completedClip,...invalid}]},weeklyVideo),null);
for(const busyTarget of [{videoId:'2'.repeat(64)},{audioId:'3'.repeat(64)},{footageClips:[{id:'4'.repeat(64)}]},{sceneId:'5'.repeat(64)},{batchLabel:'Other'}])
 assert.equal(M.dexReusableVideo({drafts:[completedClip]},{...weeklyVideo,...busyTarget}),null);
assert.equal(M.dexReusableVideo({drafts:[weeklyVideo]},weeklyVideo),null);
console.log('Dex weekly TikTok same-campaign video reuse eligibility passed');

const handoff=(id,date,kind,nativeProductId)=>({x:{id,date,nativeProductId},drafts:[{kind}]});
const feed1=handoff('first-feed','2026-12-21','Instagram post'),
 feed2=handoff('later-feed','2026-12-22','Facebook post'),
 shopReview=handoff('shop','2026-12-20','Facebook post',1),
 storyReview=handoff('story','2026-12-20','Instagram / Facebook Story'),
 tiktokReview=handoff('clip','2026-12-19','TikTok video');
const justSaved=[tiktokReview,shopReview,feed2,storyReview,feed1];
assert.deepEqual(M.dexWeeklyHandoff(justSaved),[feed1,feed2,shopReview,storyReview,tiktokReview]);
assert.equal(justSaved[0],tiktokReview);
assert.deepEqual(M.dexWeeklyHandoff([tiktokReview]),[tiktokReview]);
assert.deepEqual(M.dexWeeklyHandoff([{x:{},drafts:[]},null]),[]);
console.log('Dex weekly handoff prioritises campaign feeds and preserves the saved promotion list');

const reviewWeek='2026-12-21';
const sample=(id,kind,{day=reviewWeek,approved=false,manual=false,label='Dex weekly drafts',date=reviewWeek}={})=>({
 id,name:id,date,drafts:[{id:'draft-'+id,batchId:'batch-'+id,batchLabel:label,kind,packageDate:day,text:'Post wording.',approved,...(manual?{manualHandoffAt:'2026-12-21T10:00:00Z'}:{})}]
});
const prior=sample('prior','Facebook post',{day:'2026-12-16'});
const outside=sample('outside','Facebook post',{day:'2026-12-12'});
const real=sample('feed','Facebook post'),ready=sample('ready','Instagram post',{approved:true}),manual=sample('manual','Facebook post',{manual:true}),short=sample('short','TikTok video',{label:'Dex weekly TikTok'}),unrelated=sample('unrelated','Instagram post',{label:'Not from weekly review'});
const resumeGroups=M.dexWeeklySavedGroups([prior,outside,real,ready,manual,short,unrelated],reviewWeek);
assert.deepEqual(resumeGroups.map(r=>r.x.id).sort(),['feed','manual','prior','ready','short']);
const getNext=(items=[],limited=false,rows=resumeGroups)=>M.dexWeeklyNextAction(rows,reviewWeek,{items,limited});
assert.equal(getNext().review.id,'draft-feed');
assert.equal(getNext().action,'review');
const receipt=(id,status)=>({key:'receipt-'+id,campaign:id,draft:'draft-'+id,receipt:{state:'confirmed',status,id:'post-'+id,delivery:'automatic'}});
const finished=receipt('feed','sent'),booked=receipt('ready','scheduled');
assert.equal(getNext([finished]).action,'publish');
assert.deepEqual(getNext([finished]).drafts.map(d=>d.id),['draft-ready']);
assert.equal(getNext([finished,booked]).review.id,'draft-short');
assert.equal(getNext([finished,booked],false,resumeGroups.filter(r=>r.x!==short)).review.id,'draft-prior');
assert.equal(getNext([finished,receipt('ready','error')]).review.id,'draft-short');
assert.equal(getNext([],true),null);
assert.equal(getNext([{},finished]),null);
assert.equal(getNext([finished,booked],false,resumeGroups.filter(r=>r.x!==short&&r.x!==prior)),null);
assert.equal(getNext([finished],false,resumeGroups.filter(r=>r.x===ready)).action,'publish','A week of only approved work must still offer a next step.');
console.log('Dex weekly next action skips published, scheduled and uncertain work; approved feed posts remain accessible without sending');
const getRecovery=(items=[],limited=false,rows=resumeGroups)=>M.dexWeeklyNextAction(rows,reviewWeek,{items,limited},{recovery:true});
const lock={...receipt('ready','unknown'),key:'pending-ready',receipt:{state:'pending',id:''}};
assert.equal(getRecovery([lock,booked]).check.r.key,lock.key,'An uncertain receipt takes precedence over a booking for the same draft.');
assert.equal(getRecovery([lock]).action,'check');
assert.equal(getRecovery([lock]).check.r.status,'uncertain');
assert.equal(getRecovery([booked]).check.r.status,'manualCheck');
assert.equal(getRecovery([lock],true),null);
assert.equal(getRecovery([lock,{}]),null);
assert.equal(getRecovery([booked,receipt('feed','sending')],false,resumeGroups.filter(r=>r.x!==manual)),null);
console.log('Dex recovers prior publishing attempts only with complete records, independently of ordinary draft work');
{
 const now=Date.parse('2026-12-21T14:00:00Z');
 const local=sample('local-reminder','Facebook post',{approved:true});
 local.drafts[0].manualReminderAt='2026-12-21T13:00:00Z';
 const future=sample('future-reminder','Facebook post',{approved:true});
 future.drafts[0].manualReminderAt='2026-12-21T16:00:00Z';
 const mobile={...receipt('ready','sent'),channel:'Instagram account',channelId:'ig',receipt:{...receipt('ready','sent').receipt,delivery:'notification'}};
 const review=receipt('feed','needs_approval');
 const groups=M.dexWeeklySavedGroups([local,future,ready,manual,real],reviewWeek);
 const get=(items,limited=false)=>M.dexWeeklyFollowups(groups,{items,limited},now);
 assert.deepEqual(get([mobile,review]).map(r=>r.status),['manualCheck','reminder','approval','manualPlanned']);
 assert.deepEqual(get([mobile,review]).map(r=>r.x.id),['manual','ready','feed','local-reminder']);
 assert.notEqual(get([mobile]).find(r=>r.key===mobile.key).stamp,get([{...mobile,channelId:'changed'}]).find(r=>r.key===mobile.key).stamp);
 assert.ok(!get([mobile,{...mobile,key:'second'}]).some(r=>r.x===ready),'Duplicate receipts cannot open a targeted follow-up');
 assert.ok(!get([{...mobile,receipt:{...mobile.receipt,contentVerified:false}}]).some(r=>r.x===ready));
 assert.ok(!get([receipt('manual','scheduled')]).some(r=>r.x===manual),'A Buffer receipt blocks the phone handoff shortcut');
 assert.ok(!get([{...mobile,receipt:{...mobile.receipt,notificationStatus:'markedAsPublished'}}]).some(r=>r.x===ready));
 assert.deepEqual(get([mobile],true),[]);
 assert.deepEqual(get([mobile,{}]),[]);
}
{
 const today='2026-12-22',late=sample('missed','Instagram post',{day:'2026-12-21',approved:true,date:'2026-12-21'});
 late.drafts[0].post={postPhase:M.instagramPhases[1]};
 const group=M.batchGroups(late)[0];
 const guide=(records=[],loaded=true,c=late)=>M.dexMissedDay([c],records,c,M.batchGroups(c)[0],today,loaded);
 assert.deepEqual(guide(),{draft:late.drafts[0],alternative:today,pastEvent:false});
 assert.equal(guide([],false),null);
 assert.equal(guide([receipt('missed','scheduled')]),null);
 assert.equal(guide([receipt('missed','sent')]),null);
 assert.equal(guide([],true,{...late,type:'Event'}).alternative,'');
 assert.equal(guide([],true,{...late,type:'Radio show'}).pastEvent,true);
 assert.equal(guide([],true,{...late,drafts:[{...late.drafts[0],manualReminderAt:'2026-12-23T12:00:00Z'}]}),null);
 assert.equal(M.dexMissedDay([late],[],late,{...group,label:'Generic posts'},today,true),null);
 const upcoming=sample('next-week','Facebook post',{day:'2026-12-30',approved:true});
 const carry=M.dexWeeklySavedGroups([late,upcoming],reviewWeek);
 assert.deepEqual(carry.map(row=>row.x.id),['next-week','missed']);
 assert.equal(getNext([],false,carry).x.id,'missed','A next-week plan stays visible without jumping ahead of current work.');
 const crowded=Array.from({length:9},(_,i)=>sample('older'+i,'Facebook post',{day:'2026-12-10'}));
 assert.ok(!M.schedulingInsights([...crowded,late],[],today,true).issues.some(r=>r.campaignId===late.id));
 assert.ok(M.suggestedDayChange([...crowded,late],[],late.id,late.drafts[0].id,'2026-12-21',today,today,true));
 console.log('Dex missed suggestions remain local, respect existing bookings and passed events, and future review stays visible.');
}
{
 const confirmedDate='2026-12-21', source=sample('source-dex','Instagram post',{approved:true}), after=sample('next-dex','Facebook post'), other=sample('next-dex-ready','Instagram post',{approved:true});
 const paired={...source,drafts:[...source.drafts,{...source.drafts[0],id:'source-facebook',kind:'Facebook post',manualPublishedOn:confirmedDate}]};
 const bookedSource=receipt('source-dex','scheduled');
 const getAfter=(items=[],limited=false,c=paired,rest=[after,other])=>M.dexWeeklyAfterGroup([c,...rest],c.id,c.drafts[0].id,reviewWeek,{items,limited});
 assert.equal(getAfter([bookedSource]).x.id,after.id);
 assert.equal(getAfter([bookedSource],false,paired,[other]).action,'publish');
 assert.equal(getAfter([bookedSource],true),null);
 assert.equal(getAfter([]),null);
 assert.equal(getAfter([receipt('source-dex','sending')]),null);
 assert.equal(getAfter([{...bookedSource,receipt:{...bookedSource.receipt,delivery:'notification'}}]),null);
 assert.equal(getAfter([{...bookedSource,receipt:{...bookedSource.receipt,contentVerified:false}}]),null);
 assert.equal(getAfter([bookedSource],false,{...paired,drafts:[paired.drafts[0],{...paired.drafts[1],manualPublishedOn:undefined,manualReminderAt:'2026-12-21T13:00:00Z'}]}),null);
 const manualBoth={...paired,drafts:paired.drafts.map(d=>({...d,manualPublishedOn:confirmedDate}))};
 assert.equal(getAfter([],false,manualBoth).x.id,after.id);
 const now=Date.parse('2026-12-21T12:00:00Z'),g=M.batchGroups(paired)[0];
 const at=(time,status='scheduled')=>({...bookedSource,receipt:{...bookedSource.receipt,dueAt:new Date(time).toISOString(),status}});
 const journey=(items,loaded=true,limited=false)=>M.batchJourney(paired,g,items,loaded,limited,now);
 assert.equal(journey([at(now+1000)]).action,'done');
 assert.equal(journey([at(now)]).check.d.id,paired.drafts[0].id);
 assert.equal(journey([at(now-1000,'sending')]).overdue.r.key,bookedSource.key);
 assert.equal(journey([at(now)],true,true).overdue,null);
 assert.equal(journey([{...at(now),campaign:'wrong-campaign'}]).overdue,undefined);
 assert.equal(journey([at(now),{...at(now),key:'another-booking'}]).overdue,undefined);
 const phoneAt=time=>({...paired,drafts:[{...paired.drafts[0],manualReminderAt:new Date(time).toISOString()},paired.drafts[1]]});
 function phoneJourney(time,records=[],loaded=true,limited=false){
  const c=phoneAt(time);return M.batchJourney(c,M.batchGroups(c)[0],records,loaded,limited,now);
 }
 assert.equal(phoneJourney(now).check.d.id,paired.drafts[0].id);
 assert.equal(phoneJourney(now).phoneDue.r.status,'manualPlanned');
 assert.equal(phoneJourney(now+1000).action,'done');
 assert.equal(phoneJourney(now,[],true,true).phoneDue,null);
 assert.equal(phoneJourney(now,[at(now-1000)]).phoneDue,undefined);
 assert.equal(M.dexWeeklyAfterGroup([paired,after],paired.id,paired.drafts[0].id,reviewWeek,{items:[at(now)],limited:false},now),null);
 assert.equal(M.dexWeeklyAfterGroup([paired,after],paired.id,paired.drafts[0].id,reviewWeek,{items:[at(now+1000)],limited:false},now).x.id,after.id);
 const pendingSibling={key:'unresolved',campaign:paired.id,draft:'source-facebook',receipt:{state:'pending'}};
 assert.equal(getAfter([bookedSource,pendingSibling]),null);
 assert.equal(getAfter([bookedSource,receipt('next-dex','sent'),receipt('next-dex-ready','scheduled')]),null);
 assert.equal(M.dexWeeklyAfterGroup([paired],paired.id,'unknown',reviewWeek,{items:[],limited:false}),null);
 console.log('Dex offers another campaign only once all source-platform posts are booked or recorded and a different saved promotion is actionable.');
}
{
 const now=Date.parse('2026-12-21T12:00:00Z');
 const manualDone={...manual,drafts:[{...manual.drafts[0],manualPublishedOn:reviewWeek}]};
 const nextWeek=sample('future','Facebook post',{day:'2026-12-28'});
 const hybrid={...real,drafts:[...real.drafts,{...real.drafts[0],id:'later-other-platform',kind:'Instagram post',packageDate:'2026-12-28'}]};
 const weekGroups=M.dexWeeklySavedGroups([manualDone,hybrid,ready,prior,nextWeek,unrelated],reviewWeek);
 const future={...booked,receipt:{...booked.receipt,dueAt:'2026-12-22T12:00:00Z'}};
 const progress=(items=[finished,future],limited=false,groups=weekGroups)=>M.dexWeeklyProgress(groups,reviewWeek,{items,limited},now);
 assert.deepEqual(progress(),{total:3,published:1,recorded:1,booked:1,remaining:0});
 assert.deepEqual(progress([finished,booked]),{total:3,published:1,recorded:1,booked:0,remaining:1},'A booking without a verified future time still needs a check');
 assert.equal(progress([finished,{...future,receipt:{...future.receipt,dueAt:'2026-12-21T11:00:00Z'}}]).remaining,1);
 assert.equal(progress([finished,{...future,receipt:{...future.receipt,delivery:'notification'}}]).remaining,1);
 assert.equal(progress([finished,{...future,receipt:{...future.receipt,id:''}}]).remaining,1);
 assert.equal(progress([finished,{...future,receipt:{...future.receipt,contentVerified:false}}]).remaining,1);
 assert.equal(progress([finished,future,{...lock,key:'another-route'}]).remaining,1,'A clean booking must not hide an unresolved alternative attempt');
 assert.equal(progress([finished,{...future,receipt:{...future.receipt,status:'sending'}}]).remaining,1);
 const marked={...finished,receipt:{...finished.receipt,delivery:'notification',notificationStatus:'markedAsPublished'}};
 assert.deepEqual(progress([marked,future]),{total:3,published:0,recorded:2,booked:1,remaining:0});
 assert.deepEqual(progress([],false,M.dexWeeklySavedGroups([manualDone],reviewWeek)),{total:1,published:0,recorded:1,booked:0,remaining:0});
 assert.equal(progress([],false,M.dexWeeklySavedGroups([prior,nextWeek],reviewWeek)),null);
 assert.equal(progress([finished,future],true),null);
 assert.equal(progress([{}]),null);
 const overdue={...future,receipt:{...future.receipt,dueAt:'2026-12-21T11:00:00Z'}};
 const due=(items=[finished,overdue],limited=false)=>M.dexWeeklyDueBooking(weekGroups,reviewWeek,{items,limited},now);
 assert.equal(due().key,overdue.key);
 assert.equal(due([finished,future]),null,'Future bookings must not appear overdue');
 assert.equal(due([finished,booked]),null,'Require an actual saved time');
 assert.equal(due([finished,overdue,{...lock,key:'another-route'}]),null,'Do not select among multiple attempts');
 assert.equal(due([finished,{...overdue,receipt:{...overdue.receipt,contentVerified:false}}]),null);
 assert.equal(due([finished,{...overdue,receipt:{...overdue.receipt,delivery:'notification'}}]),null);
 assert.equal(due([overdue],true),null);
 assert.equal(due([overdue,{...overdue}]),null);

 console.log('Dex weekly progress counts only this week’s saved suggestions; manual, confirmed, and future booked posts remain separate.');
}
{
 const c={id:'preflight',drafts:[
  {id:'image',kind:'Instagram post',batchId:'p',text:'A saved caption',approved:true},
  {id:'video',kind:'TikTok video',batchId:'p',text:'A saved video caption',approved:true},
  {id:'fb',kind:'Facebook post',batchId:'p',text:'A saved Facebook caption',approved:true},
  {id:'story',kind:'Instagram / Facebook Story',batchId:'p',text:'Our story',manualHandoffAt:'2027-01-01T12:00:00Z'},
 ]}, g=M.batchGroups(c)[0];
 const booked=(key,campaign=c.id,draft='fb')=>({key,campaign,draft,receipt:{state:'queued',status:'scheduled',id:key,delivery:'automatic'}});
 const check=(items,limited=false)=>M.promotionPreflight(c,g,{items,limited});
 assert.equal(check([booked('already')],true),null);
 assert.equal(check([{}]),null);
 const stages=items=>Object.fromEntries(check(items).map(row=>[row.kind,row.state]));
 assert.deepEqual(stages([booked('already'),booked('unrelated','other','image')]),{'Instagram post':'ready','TikTok video':'review','Facebook post':'planned','Instagram / Facebook Story':'check'});
 assert.equal(stages([booked('one'),booked('two')])['Facebook post'],'check');
 assert.equal(stages([{...booked('mismatch'),receipt:{...booked('mismatch').receipt,contentVerified:false}}])['Facebook post'],'check');
 console.log('No-send promotion checks distinguish reviews, saved bookings and unresolved attempts without mixing campaigns.');
}

// Starter ideas stay within the selected sector, use local rules, and never create a real campaign.
for(const preset of M.businessPresets){
 const profile=M.businessProfile({id:preset.id,label:'Garden centre'});
 const ideas=M.businessStarterPlan(profile);
 assert.equal(ideas.length,3);
 for(const idea of ideas){assert.ok(preset.types.includes(idea.type));assert.ok(preset.topics.includes(idea.genre));assert.ok(preset.audiences.includes(idea.audience));assert.ok(preset.goals.includes(idea.goal));assert.ok(idea.help);assert.ok(idea.platforms.includes('Facebook post'));}
}
assert.ok(M.businessStarterPlan({id:'dtr'}).some(row=>row.type==='Radio show'));
const cafe={name:'Cinnamon cake',type:'Menu highlight',genre:'Coffee and cake',businessType:'Coffee shop',link:'https://example.test/menu',date:M.today()};
for(const platform of ['Instagram post','Facebook post','TikTok video','Instagram / Facebook Story']){
 const draft=M.promotionText(cafe,'Riverside Café',platform,M.promotionOptions(cafe,{post:{postDetail:'Freshly baked cinnamon cake.'}},platform));
 assert.ok(draft.includes('Cinnamon cake'));
 assert.ok(!/independentmusic|for fans of|what are you listening to/i.test(draft));
}
console.log('Business starter idea and sector-appropriate public copy checks passed');

// A non-music campaign is not forced through DJ/creator outreach or video production.
const localBusiness=M.normalize(M.newCampaign({name:'Salon bookings',type:'Appointments',businessType:'Hair & beauty',genre:'Salon appointments',audience:'Local clients',goal:'Increase appointment bookings',date:M.offsetDate(M.today(),4)}));
assert.equal(M.campaignBusinessProfile(localBusiness).id,'hair');
assert.deepEqual(M.campaignBusinessProfile({businessType:'Garden centre'}),{id:'custom',label:'Garden centre'});
assert.equal(M.campaignBusinessProfile({name:'Old DTR promotion'}).id,'music');
assert.equal(M.taskList(localBusiness,'content').length,1);
assert.ok(M.taskList(localBusiness).every(t=>t.date>=localBusiness.created));
assert.deepEqual(M.taskList(localBusiness,'outreach').map(t=>t.id),['o3','o4']);
assert.equal(M.guidedNext(localBusiness,'outreach').kind,'launch');
assert.match(M.guidedNext(localBusiness,'research').title,/customer channels/);
assert.equal(M.promotionalPackage(localBusiness).length,3);
assert.ok(M.promotionalPackage(localBusiness).every(r=>['Facebook post','Instagram post'].includes(r.kind)));
localBusiness.drafts=[{kind:'Facebook post',post:{postPhase:'Launch day / available now'}}];
assert.ok(M.promotionalPackage(localBusiness).every(r=>r.kind==='Facebook post'));
assert.ok(M.taskList({...localBusiness,contacts:[{id:'existing'}]},'outreach').some(t=>t.id==='o1'));
for(const text of [M.targetedSearch(localBusiness),M.recoveryPlan(localBusiness).query,M.opportunityQuery(localBusiness,'communities'),M.freeAdvice(localBusiness,'Salon','research'),M.freeAdvice(localBusiness,'Salon','plan')])
 assert.ok(!/playlist|radio show|DJ|music promotion/i.test(text),text);
assert.ok(M.audienceProfiles(localBusiness).some(r=>r.name==='Local clients'));
assert.ok(M.opportunityKindsFor(localBusiness).some(r=>r.title==='Customer communities'));
assert.match(M.instagramOptions(localBusiness).postImageBrief,/natural lighting/);
assert.match(M.marketingLesson('discovery',localBusiness).example,/café/);
assert.ok(M.taskList(M.normalize(M.newCampaign({businessType:'Dark Trooper Recordings',date:M.today()})),'outreach').some(t=>t.id==='o1'));
console.log('Business campaign own-channel path, sector research, small package and saved sector checks passed');

const externalCafe={brand:'Riverside Café',businessProfile:{id:'coffee'},sourceWebsite:'https://cafe.example.test/'};
assert.equal(M.businessNativeShop(externalCafe,'https://staging.example.test/'),false);
assert.equal(M.businessNativeShop({...externalCafe,sourceWebsite:'https://staging.example.test/'},'https://staging.example.test/'),true);
assert.equal(M.businessNativeShop({...externalCafe,sourceWebsite:'https://staging.example.test/other/'},'https://staging.example.test/'),false);
assert.equal(M.businessNativeShop({brand:'Legacy DTR'},'https://staging.example.test/'),true);
assert.equal(M.businessNativeShop({...externalCafe,sourceWebsite:'https://staging.example.test/cafe/'},'https://staging.example.test/cafe/'),true);
assert.equal(M.businessNativeShop({...externalCafe,sourceWebsite:'https://staging.example.test/other/shop/'},'https://staging.example.test/cafe/'),false);
assert.equal(M.businessWebsiteTarget('https://site.example.test/sub/','https://site.example.test/sub/','').kind,'site');
assert.equal(M.businessWebsiteTarget('https://site.example.test/sub/menu/','https://site.example.test/sub/','').preferredBase,'https://site.example.test/sub/');
assert.deepEqual(M.businessImportCollections({id:'coffee'},M.websiteTarget('https://cafe.example.test/')),['Pages','Posts']);
assert.deepEqual(M.businessImportCollections({id:'coffee'},M.websiteTarget('https://cafe.example.test/shop/')),['Products']);
assert.equal(M.businessImportType('Book a hair appointment','https://salon.example.test/book/','Pages',{id:'hair'}),'Appointments');
assert.equal(M.businessImportType('Cinnamon cake','https://cafe.example.test/product/cake/','Products',{id:'coffee'}),'Menu highlight');
assert.equal(M.businessImportType('DJ course','https://darktrooperrecordings.co.uk/product/dj-course/','Products',{id:'dtr'}),'');
const businessProduct={id:987,title:'Cinnamon cake',status:'publish',visibility:'visible',passwordProtected:false,inStock:true,link:'https://cafe.example.test/product/cake/'};
const oldDtr=M.normalize(M.newCampaign({name:'Earlier radio show',businessType:'Dark Trooper Recordings',type:'Radio show',date:M.today(),link:'https://darktrooperrecordings.co.uk/show/'}));
const cafeOptions={start:M.today(),days:7,businessProfile:{id:'coffee'},brandName:'Riverside Café'};
const newPlan=M.autopilotPlan([oldDtr],[businessProduct],[],cafeOptions);
assert.ok(newPlan.length&&newPlan.every(r=>r.type==='Menu highlight'));
assert.equal(M.autopilotPlan([oldDtr],[],[],cafeOptions).length,0);
const newCafe=M.normalize(M.newCampaign({name:businessProduct.title,businessType:'Coffee shop',type:'Menu highlight',date:M.today(),link:businessProduct.link}));
const cafeDrafts=M.autopilotDrafts(newCafe,'Riverside Café',{kinds:['Facebook post','Instagram post'],date:M.today(),phase:'Launch day / available now'},businessProduct);
assert.ok(cafeDrafts.every(d=>d.text.includes('Cinnamon cake')&&!/#IndependentMusic|MusicMentoring|MusicEducation/.test(d.text)));
console.log('Business import site scope, sector classification, cross-workspace Dex filtering and verified local product caption checks passed');

{
 const state={brand:'Riverside Café',businessProfile:{id:'coffee'},defaultPromotionUrl:'https://cafe.example.test/',launchSetup:{social:true,email:true,socialMode:'buffer'}};
 const checks={buffer:true,mailAvailable:true,mail:{signups:true,sending:true,identityMatches:false,emailBrand:'Dark Trooper Recordings',deliveryCheck:'receipt-confirmed'}};
 const row=(id,c=checks)=>M.setupHealthRows(state,c).find(r=>r.id===id);
 assert.equal(M.setupHealthRows()[0].badge,'Choose business');
 assert.equal(row('social').badge,'Key saved');assert.equal(row('email').badge,'Different business');
 checks.live={status:'success',usable:2};checks.mail.identityMatches=true;
 assert.equal(row('social').badge,'Select business accounts');assert.equal(row('email').badge,'Test confirmed');
 checks.mail.deliveryCheck='accepted';assert.equal(row('email').badge,'Confirm inbox receipt');assert.equal(row('email').kind,'review');
 checks.mail.deliveryCheck='uncertain';assert.equal(row('email').badge,'Check test outcome');
 checks.live={status:'choose',workspaces:2};assert.equal(row('social').badge,'Choose workspace');
}
console.log('Read-only setup readiness distinguishes saved settings from verification');

{
 const cafe={businessType:'Coffee shop',genre:'Coffee and cake'},music={businessType:'Dark Trooper Recordings'};
 assert.equal(M.businessVideoDirection(cafe).intensity,'Subtle');
 assert.equal(M.businessVideoDirection(music),null);
 assert.equal(M.businessFootageTerms(cafe)[0],'Coffee pouring');
 assert.equal(M.businessFootageTerms(music),null);
 assert.equal(M.promotionArtworkCTA(cafe,M.instagramPhases[1]),'Find out more');
 assert.equal(M.promotionArtworkCTA(music,M.instagramPhases[1]),'Out now');
 assert.equal(M.promotionGuidance({kind:'TikTok video',step:'video',business:true}).target,'silent-video');
 assert.equal(M.promotionGuidance({kind:'TikTok video',step:'video',business:false}).target,'music');
}
console.log('Business artwork CTA, footage and silent video guidance checks passed');

{
 const profile={id:'coffee',label:'Coffee shop'};
 const defaultIdeas=M.businessStarterPlan(profile,M.businessCreationDefaults(profile));
 assert.deepEqual(defaultIdeas[0].platforms,['Instagram post','Facebook post']);
 assert.deepEqual(M.businessStarterPlan(profile,{platforms:['TikTok video']})[0].platforms,['TikTok video']);
 assert.deepEqual(M.businessStarterPlan(profile,{platforms:['Facebook post','Instagram / Facebook Story']})[0].platforms,['Facebook post','Instagram / Facebook Story']);
 assert.equal(M.marketingIntent('What should I promote today?').intent,'ideas');
 assert.equal(M.marketingIntent('Give me campaign ideas').intent,'ideas');
 assert.equal(M.marketingIntent('What should I do today?').intent,'daily');
 assert.equal(M.marketingIntent('Schedule campaign ideas').intent,'publishing');
 assert.ok(M.helpSearch('business setup').some(a=>a.id==='business-setup'));
}
console.log('Local business idea requests, saved platform preferences and business help checks passed');

{
 const state={brand:'Riverside Café',businessProfile:{id:'coffee'},campaigns:[
  {id:'active',businessType:'Coffee shop',identity:{name:'Riverside Café'}},
  {id:'another-cafe',businessType:'Coffee shop',identity:{name:'Another Café'}},
  {id:'legacy',type:'Music release',drafts:[{id:'d',text:'Do not change',approved:true}]}
 ]};
 const groups=M.businessCampaignGroups(state);
 assert.deepEqual(groups.active.map(c=>c.id),['active']);assert.deepEqual(groups.older.map(c=>c.id),['another-cafe','legacy']);
 const before={...state,brand:'Dark Trooper Recordings',creationDefaults:{tone:'Friendly',theme:'Jungle green'},defaultLogoId:'a'.repeat(64)};
 const migrated=M.snapshotLegacyCampaigns(before);
 assert.equal(migrated[2].identity.name,'Dark Trooper Recordings');assert.equal(migrated[2].identity.theme,'Jungle green');assert.equal(migrated[2].identity.logoId,'a'.repeat(64));
 assert.deepEqual(migrated[2].drafts,state.campaigns[2].drafts);assert.equal(migrated[0],state.campaigns[0]);assert.equal(state.campaigns[2].identity,undefined);
 const custom={brand:'Local Business',businessProfile:{id:'custom',label:'Garden centre'}};
 assert.equal(M.currentBusinessCampaign(custom,{businessType:'Garden centre',identity:{name:'Local Business'}}),true);
 assert.equal(M.currentBusinessCampaign(custom,{businessType:'Dog grooming',identity:{name:'Local Business'}}),false);
 assert.equal(M.currentBusinessCampaign({},state.campaigns[2]),true);
}
console.log('Current business campaign separation and legacy identity snapshot checks passed');

{
 const cafe={businessProfile:{id:'coffee',label:'Coffee shop'},brand:'Riverside Café'};
 const rows=[{id:'cafe-fb',name:'Riverside Facebook',service:'facebook'},{id:'cafe-ig',name:'Riverside Instagram',service:'instagram'},{id:'other-fb',name:'Other Facebook',service:'facebook'}];
 cafe.bufferBusinessAccounts=M.rememberBufferBusiness(cafe,'fixture-org','Shared workspace',rows.slice(0,2));
 const x={id:'coffee',businessType:'Coffee shop',businessBrand:'Riverside Café',identity:{name:'Seasonal campaign'}};
 const older={id:'old',businessType:'Coffee shop',identity:{name:'Other Café'}};
 assert.equal(M.matchingBusinessChannel(cafe,x,'fixture-org','facebook',rows),'cafe-fb');
 assert.equal(M.matchingBusinessChannel(cafe,older,'fixture-org','facebook',rows),'');
 assert.equal(M.matchingBusinessChannel(cafe,x,'other-org','facebook',rows),'');
 assert.equal(M.matchingBusinessChannel(cafe,x,'fixture-org','facebook',rows.slice(1)),'');
 assert.notEqual(M.bufferPreferenceScope(cafe,x),M.bufferPreferenceScope(cafe,older));
 const salon={...cafe,businessProfile:{id:'hair',label:'Hair & beauty'},brand:'Salon'};
 salon.bufferBusinessAccounts=M.rememberBufferBusiness(salon,'fixture-org','Shared workspace',[rows[2]]);
 assert.equal(M.savedBufferBusiness(salon).channels[0].id,'other-fb');
 assert.equal(M.savedBufferBusiness(salon,x).channels[0].id,'cafe-fb');
 assert.equal(M.savedBufferBusiness({...salon,bufferBusinessAccounts:M.rememberBufferBusiness(salon,'','',[])}),null);
 assert.equal(M.currentBusinessCampaign(cafe,x),true);
}
console.log('Business-scoped Buffer account suggestions, live matching and old-business preservation passed');

{
 const cafe={brand:'Riverside Café',businessProfile:{id:'coffee'},launchSetup:{social:true,socialMode:'buffer'},publishingPrefs:{facebook:'Use my phone'}},fb={id:'cafe',service:'facebook',name:'Café Page',type:'page'},ig={id:'ig',service:'instagram',name:'Café Instagram',type:'business'},org=[{id:'one'}];
 cafe.bufferBusinessAccounts=M.rememberBufferBusiness(cafe,'one','Shared',[fb,ig]);
 cafe.businessPublishingSettings=M.rememberBusinessPublishing(cafe,'buffer',{facebook:'Schedule through Buffer',instagram:'Schedule through Buffer'});
 const salon={...cafe,businessProfile:{id:'hair'},brand:'Salon'};
 salon.businessPublishingSettings=M.rememberBusinessPublishing(salon,'phone',{facebook:'Use my phone'});
 const cafeCampaign={businessType:'Coffee shop',businessBrand:'Riverside Café'};
 assert.equal(M.businessPublishingMethods(salon).facebook,'Use my phone');
 assert.equal(M.businessPublishingMethods(salon,cafeCampaign).facebook,'Schedule through Buffer');
 assert.deepEqual(M.businessPublishingMethods(salon,{businessType:'Hair & beauty',identity:{name:'Another salon'}}),{});
 assert.equal(M.businessPublishingMethods({publishingPrefs:{facebook:'Use my phone'}}).facebook,'Use my phone');
 assert.equal(M.checkSavedBusinessChannels(cafe,org,[fb,ig]).status,'saved-verified');
 assert.deepEqual(M.checkSavedBusinessChannels(cafe,org,[fb]).missing,['Café Instagram']);
 assert.equal(M.checkSavedBusinessChannels(cafe,[{id:'different'}],[fb,ig]).status,'saved-missing');
 assert.equal(M.checkSavedBusinessChannels(cafe,org,[fb,{...ig,type:'profile'}]).status,'saved-missing');
 assert.equal(M.matchingBusinessChannel(cafe,cafeCampaign,'one','instagram',[{...ig,type:'profile'}]),'');
 assert.equal(M.checkSavedBusinessChannels(cafe,org,[fb,{...ig,type:'profile',hasActiveMemberDevice:true}]).status,'saved-verified');
 assert.equal(M.setupHealthRows(cafe,{buffer:true,live:M.checkSavedBusinessChannels(cafe,org,[fb])}).find(r=>r.id==='social').badge,'Saved account missing');
 assert.equal(M.setupHealthRows(cafe,{buffer:true,live:M.checkSavedBusinessChannels(cafe,org,[fb,ig])}).find(r=>r.id==='social').badge,'Saved accounts checked');
}
console.log('Business publishing methods and exact account health verification passed');

{
 const prior={brand:'Dark Trooper Recordings',choiceLibrary:{goal:['100 release clicks'],audience:['Underground fans']},campaigns:[]};
 const seeded=M.seedLegacyBusinessChoices(prior);
 const cafe={...prior,businessProfile:{id:'coffee'},brand:'Riverside Café',businessChoiceLibraries:seeded};
 const cScope=M.businessChoiceScope(cafe);
 assert.deepEqual(M.savedChoiceLibrary(cafe,cScope),{});
 const next=M.withBusinessChoice(cafe,cScope,'goal','30 table visits');
 cafe.businessChoiceLibraries=M.saveBusinessChoiceLibrary(cafe,cScope,next.library);
 assert.deepEqual(M.savedChoiceLibrary(cafe,cScope).goal,['30 table visits']);
 const dtr={...cafe,businessProfile:{id:'dtr'},brand:'Dark Trooper Recordings'};
 assert.deepEqual(M.savedChoiceLibrary(dtr).goal,['100 release clicks']);
 assert.equal(M.withBusinessChoice(cafe,cScope,'goal','30 TABLE VISITS').added,false);
 assert.deepEqual(prior.choiceLibrary.goal,['100 release clicks']);
 cafe.campaigns=[{id:'good',businessType:'Coffee shop',businessBrand:'Riverside Café',identity:{name:'Café'}},{id:'other',businessType:'Coffee shop',businessBrand:'Different Café',identity:{name:'Other Café'}},{id:'dtr',businessType:'Dark Trooper Recordings',identity:{name:'DJ alias'}}];
 assert.deepEqual(M.identityCampaignsForBusiness(cafe).map(c=>c.id),['good']);
 assert.deepEqual(M.identityCampaignsForBusiness({...dtr,campaigns:cafe.campaigns}).map(c=>c.id),['dtr']);
 assert.deepEqual(M.savedChoiceLibrary(cafe,M.businessChoiceScope(cafe,cafe.campaigns[2])).goal,['100 release clicks']);
}
console.log('Business dropdown memories, preserved earlier answers and scoped identity reuse checks passed');


{
 const dtr={brand:'Dark Trooper Recordings',businessProfile:{id:'dtr'}};
 const studio={brand:'Indigo Recording',businessProfile:{id:'music'}};
 const campaigns=[
  {id:'dtr',businessType:'Dark Trooper Recordings',businessBrand:'Dark Trooper Recordings',identity:{name:'DJ alias'}},
  {id:'legacy-dtr',businessType:'Dark Trooper Recordings',identity:{name:'Another DJ alias'}},
  {id:'indigo',businessType:'Recording studio',businessBrand:'Indigo Recording',identity:{name:'Artist account'}},
  {id:'other-studio',businessType:'Recording studio',businessBrand:'Other Studio'},
  {id:'legacy-indie',identity:{name:'Indigo Recording'}},
  {id:'unknown-legacy',name:'Unknown legacy mix'}
 ];
 assert.deepEqual(M.businessCampaignGroups(dtr,campaigns).active.map(c=>c.id),['dtr','legacy-dtr']);
 assert.deepEqual(M.businessCampaignGroups(studio,campaigns).active.map(c=>c.id),['indigo','legacy-indie']);
 assert.deepEqual(M.identityCampaignsForBusiness({...dtr,campaigns}).map(c=>c.id),['dtr','legacy-dtr']);
 const legacy={brand:'Indigo Recording',campaigns:[{id:'old',identity:{name:'Artist alias'},drafts:[{text:'Saved'}]}]};
 const migrated=M.snapshotLegacyCampaigns(legacy)[0];
 assert.equal(migrated.businessType,'Recording studio');assert.equal(migrated.businessBrand,'Indigo Recording');
 assert.deepEqual(migrated.identity,legacy.campaigns[0].identity);assert.deepEqual(migrated.drafts,legacy.campaigns[0].drafts);
 assert.ok(M.currentBusinessCampaign(studio,migrated));assert.ok(!M.currentBusinessCampaign(dtr,migrated));
}
console.log('Different music businesses and their legacy artist campaigns stay separate');

{
 const dtr={brand:'Dark Trooper Recordings',businessProfile:{id:'dtr'},defaultPromotionUrl:'https://dtr.test/releases',sourceWebsite:'https://dtr.test/',studioTheme:{accent:'#123456',background:'#eeeeee',text:'#243456',sections:'brand'},creationDefaults:{platforms:['TikTok video'],tone:'Friendly',theme:'Jungle green',videoStyle:'Liquid Chrome'},defaultLogoId:'a'.repeat(64),splashArtworkId:'b'.repeat(64),splashBackground:'#112233',launchSetup:{social:true,email:false},providerKey:'private-fixture',campaigns:[{id:'dtr',drafts:[{text:'Saved'}]}]};
 const saved=M.rememberBusinessSetup(dtr);assert.equal(saved.length,1);
 assert.ok(!JSON.stringify(saved).includes('private-fixture'));assert.ok(!JSON.stringify(saved).includes('drafts'));
 const cafe={...dtr,brand:'Riverside Café',businessProfile:{id:'coffee'},defaultPromotionUrl:'https://cafe.test/',sourceWebsite:'https://cafe.test/shop',studioTheme:{accent:'#995533',background:'#fedcba',text:'#334455',sections:'sections'},creationDefaults:M.businessCreationDefaults({id:'coffee'}),defaultLogoId:'c'.repeat(64),splashArtworkId:'d'.repeat(64),splashBackground:'#ffeeaa',businessSetups:saved,launchSetup:{social:false,email:true}};
 const restored=M.restoreBusinessSetup(cafe,saved[0].key);assert.equal(restored.brand,dtr.brand);
 for(const field of ['defaultPromotionUrl','sourceWebsite','studioTheme','creationDefaults','defaultLogoId','splashArtworkId','splashBackground'])assert.deepEqual(restored[field],dtr[field]);
 assert.deepEqual(restored.channels,{social:true,email:false});
 assert.equal(restored.businessSetups[0].brand,cafe.brand);assert.equal(cafe.brand,'Riverside Café');
 assert.ok(M.mediaCatalogue(cafe).some(r=>r.id===dtr.defaultLogoId&&r.kind==='Logo'));
 const second=M.restoreBusinessSetup({...cafe,...restored,launchSetup:restored.channels},restored.businessSetups[0].key);
 assert.equal(second.brand,'Riverside Café');assert.equal(second.splashArtworkId,'d'.repeat(64));assert.equal(second.defaultLogoId,'c'.repeat(64));
 assert.equal(M.restoreBusinessSetup(cafe,'does-not-exist'),null);
 const full={...cafe,businessSetups:Array.from({length:24},(_,i)=>({...saved[0],brand:'Studio '+i}))};assert.equal(M.rememberBusinessSetup(full),null);
 assert.equal(M.captureBusinessSetup({...cafe,defaultPromotionUrl:'https://user:secret@cafe.test/'}).defaultPromotionUrl,'');
}
console.log('Saved business setup snapshots preserve appearance, links and artwork without copying credentials');


// All ten alternative businesses receive distinct, usable secondary choices.
{
 const kinds=['platform','deliverables','action','brief','learning','source','label','promotionLabel','sceneBrief'];
 const presets=M.businessPresets.filter(p=>p.id!=='dtr');
 for(const p of presets){
  const profile=M.businessProfile({id:p.id,label:p.id==='custom'?'Garden centre':p.title});
  for(const key of [...kinds,'type','genre','audience','goal','cta','format']){
   const values=M.businessChoiceValues(profile,key);
   assert.ok(Array.isArray(values)&&values.length>=3,p.id+' '+key);
   assert.equal(values.length,new Set(values).size,p.id+' duplicate '+key);
  }
  assert.ok(M.businessChoiceValues(profile,'genre').includes(p.topics[0]));
  assert.ok(M.businessChoiceValues(profile,'cta').includes(p.cta[0]));
  if(p.id!=='music'){
   for(const key of kinds)assert.ok(!M.businessChoiceValues(profile,key).some(v=>/dark trooper|drum & bass|spotify for artists|pre-save|playlist curator/i.test(v)),p.id+' leaked music choices '+key);
   assert.ok(!M.businessArtworkLayouts(profile).includes('Release announcement'));
   assert.ok(!M.businessToneOptions(profile).includes('Energetic / underground'));
   assert.ok(M.businessToneOptions(profile,'Energetic / underground').includes('Energetic / underground'),'existing saved style preserved');
  }
  assert.ok(M.businessVideoOptions(profile,['Liquid Chrome','Artwork pulse','Release showcase','Aurora Flow']).length===4);
 }
 for(const key of ['deliverables','action','brief','learning','source','label','promotionLabel','sceneBrief'])assert.equal(new Set(presets.map(p=>M.businessChoiceValues(p,key)[0])).size,presets.length,key+' suggestions not distinct');
 assert.equal(M.businessChoiceValues({id:'dtr'},'genre'),null);
 assert.ok(M.businessChoiceValues({id:'music'},'genre').includes('Recording sessions'));
 assert.ok(!M.businessChoiceValues({id:'music'},'genre').includes('UK underground drum & bass and jungle fans'));
 assert.equal(M.artworkLayoutForCampaign({businessType:'Property & real estate',type:'Open house'}),'Viewing invitation');
 assert.equal(M.artworkLayoutForCampaign({businessType:'Hair & beauty',type:'Before & after'}),'Client transformation');
 assert.equal(M.creationDefaults({tone:'Warm and welcoming'}).tone,'Warm and welcoming');
 assert.equal(M.instagramOptions({businessType:'Coffee shop',type:'Menu highlight',name:'Breakfast'}).postTheme,'Warm café');
}
console.log('Every alternative business has distinct secondary dropdowns, creative layouts and suggested tone choices');

// Sector-specific calls to action follow the campaign type; never infer live
// inventory, booking status or a social profile link from a campaign date.
{
 const day='2026-12-23',url='https://example.test/verified/';
 for(const preset of M.businessPresets)for(const type of preset.types){
  const c={businessType:preset.title,name:'Fixture promotion',date:'2026-12-26',type,link:url};
  const guide=M.businessCampaignGuidance(c);
  if(!guide){assert.ok(preset.id==='dtr'||preset.id==='music');continue;}
  assert.ok(guide.check&&guide.visual&&guide.action&&guide.linkLabel);
  const drafts=M.marketingCampaignDrafts(c,'Fixture business',['Facebook post','Instagram post','TikTok video','Instagram / Facebook Story'],M.businessCreationDefaults({id:preset.id}),day);
  assert.ok(drafts.length>=4);
  for(const d of drafts){
   const text=d.kind==='TikTok video'?d.videoCaption:d.text;
   assert.ok(text.includes('Fixture promotion'),preset.id+' '+type);
   assert.ok(text.includes(d.kind==='Facebook post'?guide.linkLabel+': '+url:guide.action),preset.id+' '+type+' '+d.kind);
   assert.equal(text.includes(url),d.kind==='Facebook post');
   assert.ok(!/available now|coming 26\/12|link in our bio/i.test(text));
   assert.equal(d.approved,false);
   assert.equal(M.captionIssue(text,d.post.postPhase),'');
  }
  assert.equal(M.promotionCTA('Facebook post',{postLink:'javascript:alert(1)'},c),guide.action);
  const fb=drafts.find(d=>d.kind==='Facebook post');
  const cross=M.crossCaption(c,fb,'Instagram post',{postLink:url});
  assert.ok(cross.includes(guide.action)&&!cross.includes(url));
  assert.ok(M.marketingCampaignPlan(c,['Facebook post'],{},day).some(r=>r.label==='Main promotion'));
 }
 assert.equal(M.businessCampaignGuidance({businessType:'Property & real estate',type:'Valuation service'}).action,'Enquire about a valuation.');
 assert.equal(M.businessCampaignGuidance({businessType:'Hair & beauty',type:'Appointments'}).action,'Enquire about an appointment.');
 assert.equal(M.businessCampaignGuidance({businessType:'Recording studio',type:'Other'}).action,'Enquire about a studio session.');
 assert.equal(M.businessCampaignGuidance({businessType:'Dark Trooper Recordings',type:'Mentoring'}),null);
}
console.log('Sector campaign planning, honest public CTAs, safe destinations and new video captions passed');

// Business outcome metrics are explicit, compared only within an equivalent
// definition and source, and never blend similar businesses or unknown counts.
{
 const report={spend:'40',conversions:'5',conversionKind:'Appointment bookings',from:'2026-12-01',to:'2026-12-07',source:'Salon booking records',complete:'yes'};
 const salon={id:'salon1',name:'December salon offer',businessType:'Hair & beauty',businessBrand:'Fixture Salon',type:'Appointments',date:'2026-12-01',results:report};
 const other={...salon,id:'salon2',date:'2026-12-08',results:{...report,from:'2026-12-08',to:'2026-12-14',conversions:'10'}};
 const fixtures=[salon,other,{...salon,id:'foreign',businessBrand:'Another Salon'},{...salon,id:'different',results:{...report,conversionKind:'Enquiries'}},{...salon,id:'unknown',results:{...report,conversionKind:''}},{...salon,id:'different-source',results:{...report,source:'Social analytics'}},{...salon,id:'zero',results:{...report,conversions:'0'}}];
 assert.equal(M.outcomeLabel(salon,fixtures[4].results),'Outcomes (definition not recorded)');
 const g=M.outcomeComparisons(fixtures,'2026-12-23');
 assert.equal(g.length,1);assert.equal(g[0].kind,'Appointment bookings');assert.deepEqual(g[0].rows.map(r=>r.id),['salon2','salon1']);assert.equal(g[0].rows[0].metrics.cpa,4);
 const c={...other,id:'next',date:'2026-12-15',results:{...report,from:'2026-12-15',to:'2026-12-21',conversions:'8'}};
 const learn=M.learningSuggestions(c,[salon,fixtures[2]],'2026-12-23');
 assert.equal(learn.length,1);assert.equal(learn[0].baseline.conversionKind,'Appointment bookings');
 c.experiment={baseline:learn[0].baseline,action:learn[0].action};
 assert.equal(M.experimentResult(c,'2026-12-23').label,'Appointment bookings');
 assert.equal(M.experimentResult(c,'2026-12-23').difference,3);
 assert.equal(M.experimentResult({...c,results:{...c.results,conversionKind:'Enquiries'}},'2026-12-23').state,'different');
 assert.match(M.performanceAdvice(salon).join(' '),/appointment bookings: 5/);
 for(const p of M.businessPresets){
  const choices=M.businessOutcomeChoices({businessType:p.title,type:p.types[0]});
  if(p.id==='dtr')assert.deepEqual(choices,[]);else assert.ok(choices.length>=4&&new Set(choices).size===choices.length,p.id);
 }
 assert.equal(M.businessOutcomeChoices({businessType:'Property & real estate',type:'Valuation service'})[0],'Valuation enquiries');
 assert.equal(M.businessOutcomeChoices({businessType:'Restaurant',type:'Takeaway promotion'})[0],'Takeaway orders');
}
console.log('Sector outcome metrics, reporting comparability, brand isolation and explicit outcome experiments passed');

// Real website promotion ideas use published destinations and verified
// sellable products only, from the selected site and not another business.
{
 const home='https://fixture-cafe.test/',state={brand:'Fixture Café',businessProfile:{id:'coffee'},sourceWebsite:home,campaigns:[]};
 const site={home,links:[{label:'Homepage',url:home},{label:'Menu',title:'Our café menu',url:home+'menu/'},{label:'Events',title:'Events at the café',url:home+'events/'},{label:'Bookings',title:'Other site',url:'https://unrelated.test/bookings/'},{label:'Services',title:'Irrelevant',url:home+'services/'}]};
 const item={id:42,title:'Cinnamon cake',link:home+'product/cake/',status:'publish',visibility:'visible',passwordProtected:false,inStock:true,stockStatus:'instock',promotionReady:true};
 const cards=M.businessWebsiteIdeas(state,site,[item,{...item,id:43,title:'Backorder',link:home+'product/backorder/',stockStatus:'onbackorder',promotionReady:false},{...item,id:44,title:'Hidden',link:home+'product/hidden/',visibility:'hidden'},{...item,id:45,title:'Unpublished',link:home+'product/draft/',status:'draft'}, {...item,id:46,title:'No confirmation',link:home+'product/unknown/',promotionReady:undefined}]);
 assert.deepEqual(cards.map(r=>r.title),['Our café menu','Events at the café','Cinnamon cake']);
 assert.equal(cards[0].type,'Menu highlight');assert.match(cards[0].reason,/actual drink or dish/);
 assert.equal(cards[2].nativeProductId,42);
 const weekly=M.weeklyWebsiteIdeas(state,site,[item],[{link:home+'menu/'},{productId:42}]);
 assert.deepEqual(weekly.map(r=>r.title),['Events at the café']);
 assert.deepEqual(M.weeklyWebsiteIdeas({...state,sourceWebsite:'https://other-business.test/'},site,[item],[]),[]);
 assert.equal(M.weeklyWebsiteIdeas(state,site,[{...item,promotionReady:false}],[]).some(r=>r.nativeProductId===42),false);
 assert.ok(!M.autopilotProduct({...item,stockStatus:'onbackorder'}));
 assert.ok(!M.autopilotProduct({...item,promotionReady:false}));
 assert.deepEqual(M.businessWebsiteIdeas({...state,sourceWebsite:'https://external-cafe.test/'},site,[item]),[]);
 assert.equal(M.businessWebsiteIdeas({...state,campaigns:[{id:'saved',businessType:'Coffee shop',businessBrand:'Fixture Café',link:home+'menu/'}]},site,[item]).some(r=>r.title==='Our café menu'),false);
 for(const preset of M.businessPresets){
  const s={...state,businessProfile:{id:preset.id},brand:preset.title};
  const links=['Bookings','Services','Menu','Events','Property listings','Valuations','Shop','Offers','Courses','Studio sessions','Takeaway'].map((label,i)=>({label,url:home+'page-'+i+'/'}));
  const result=M.businessWebsiteIdeas(s,{home,links},[]);
  assert.ok(result.length>0,preset.id+' real destinations');
  assert.ok(result.every(r=>preset.types.includes(r.type)),preset.id+' type mismatch');
 }
}
console.log('Verified website destinations, stock/backorder gating, existing campaigns and external website isolation passed');

// Less conventional page names, custom property listings and event posts can
// be proposed without reading private records or guessing actual availability.
{
 for(const [id,title,slug,contentType,expect] of [
  ['hair','The art of balayage','colour-work','page','Salon service'],
  ['coffee','Afternoon cream teas','afternoon','page','Menu highlight'],
  ['property','18 Orchard Road','18-orchard-road','fixture_property','Property listing'],
  ['restaurant','Sunday roast','our-kitchen','page','Seasonal menu'],
  ['pub',"What's on this weekend",'weekend','post','Pub event'],
  ['services','Boiler installation','heating','page','Service promotion'],
  ['music','Vocal recording sessions','vocal-sessions','page','Recording session']
 ]){
  assert.equal(M.relevantWebsiteType({title,url:'https://example.test/'+slug+'/',contentType},{id}),expect,id);
 }
 assert.equal(M.relevantWebsiteType({title:'Privacy policy for the salon',url:'https://example.test/privacy/'},{id:'hair'}),'');
 assert.equal(M.relevantWebsiteType({title:'Meet our team',url:'https://example.test/salon/team/'},{id:'hair'}),'');
 assert.equal(M.relevantWebsiteType({title:'Invalid link',url:'not-a-url'},{id:'hair'}),'');
 const home='https://cafe-fixture.test/',state={brand:'Café',businessProfile:{id:'coffee'},sourceWebsite:home,campaigns:[]};
 const site={home,links:[{label:'Menu',url:home+'menu/'}],pages:[{title:'Afternoon cream teas',url:home+'afternoon/',contentType:'page'},{title:'Privacy policy',url:home+'privacy/',contentType:'page'},{title:'Coffee favourites',url:'https://other.test/menu/',contentType:'page'},...Array.from({length:9},(_,i)=>({title:'Café menu '+i,url:home+'menu-'+i+'/',contentType:'page'}))]};
 const products=[{id:11,title:'Fresh fixture cake',link:home+'product/cake/',status:'publish',visibility:'visible',passwordProtected:false,inStock:true,stockStatus:'instock',promotionReady:true}];
 const rows=M.businessWebsiteIdeas(state,site,products);
 assert.ok(rows.some(r=>r.title==='Afternoon cream teas'));
 assert.ok(rows.some(r=>r.nativeProductId===11));
 assert.ok(!rows.some(r=>/Privacy|Coffee favourites/.test(r.title)));
 assert.ok(rows.length<=6);
}
console.log('Nonstandard page titles, public custom content, privacy exclusion and diverse suggestion cards passed');

// Every alternative business has a free-first plan and finite, cent-exact
// illustrative spending ceilings, including the independent recording studio.
{
 const labels=new Set();
 for(const preset of M.businessPresets){
  const c=M.normalize(M.newCampaign({name:'Fixture promotion',businessType:preset.title,type:preset.types[0],date:M.today(),budget:'99.99'}));
  const plan=M.businessMarketingFocus(c);
  if(preset.id==='dtr'){assert.equal(plan,null);assert.match(M.freeAdvice(c,'DTR','plan'),/creator collaborations/);continue;}
  assert.equal(plan.steps.length,3);
  assert.ok(plan.steps.every(step=>step.length>30),preset.id);
  assert.ok(M.businessOutcomeChoices(c).includes(plan.metric),preset.id);
  const key=plan.caps.map(r=>r.label).join('|');assert.ok(!labels.has(key));labels.add(key);
  for(const amount of [0,0.01,1.23,99.99,1000000000,Infinity,-100]){
   const f=M.businessMarketingFocus(c,amount);
   assert.ok(f.caps.every(r=>Number.isFinite(r.amount)&&r.amount>=0));
   assert.equal(Math.round(f.caps.reduce((a,r)=>a+r.amount,0)*100),Math.round(f.maximum*100));
   assert.ok(!amount||!Number.isFinite(amount)||amount<0||f.caps[2].amount>=f.caps[1].amount||preset.id==='online');
  }
  assert.match(M.freeAdvice(c,'Fixture','plan'),/Start free/);
  assert.match(M.businessPlanAdvice(c,M.businessMarketingFocus(c,0)),/Zero-budget/);
  assert.ok(!M.freeAdvice(c,'Fixture','plan').includes('creator collaborations'));
 }
 assert.equal(labels.size,10);
 assert.equal(M.businessMarketingFocus({businessType:'Restaurant',type:'Takeaway promotion'},80).metric,'Takeaway orders');
 assert.equal(M.businessMarketingFocus({businessType:'Property & real estate',type:'Valuation service'},100).metric,'Valuation enquiries');
 assert.equal(M.businessMarketingFocus({businessType:'Recording studio',type:'Music release'},80).metric,'Music streams');
 assert.equal(M.businessMarketingFocus({businessType:'Recording studio',type:'Other'},80).metric,'Studio bookings');
 assert.equal(M.businessMarketingFocus({name:'Legacy music'}),null);
}
console.log('Ten sector-specific free-first plans, exact spending ceilings and DTR compatibility passed');

{
 const row={days:7,from:'2026-10-21',to:'2026-10-27',previousFrom:'2026-10-14',previousTo:'2026-10-20',paidOrders:9,previousPaidOrders:4,timezone:'Europe/London',checkedAt:'2026-10-28T17:25:00+00:00'};
 assert.equal(M.shopPerformanceSummary(row,7).difference,5);
 assert.match(M.shopPerformanceSummary(row,7).detail,/5 more paid orders/);
 assert.match(M.shopPerformanceSummary({...row,paidOrders:0},7).detail,/4 fewer/);
 assert.equal(M.shopPerformanceSummary({...row,paidOrders:0,previousPaidOrders:0},7).difference,0);
 for(const invalid of [{paidOrders:null},{paidOrders:'9'},{previousPaidOrders:-1},{previousTo:'2026-10-19'},{to:'2026-10-26'},{checkedAt:'bad'},{days:30}])assert.equal(M.shopPerformanceSummary({...row,...invalid},7),null);
}
console.log('Shop-wide order totals, equal periods, zero and unknown validation passed');

{
 const c={id:'track-fixture',link:'https://fixture-shop.test/product/tea/'},tag='dtrms-'+'a'.repeat(32);
 const links=Object.fromEntries(['facebook','instagram','tiktok'].map(p=>[p,c.link+'?utm_source='+p+'&utm_medium=social&utm_campaign='+tag]));
 const row={campaign:c.id,source:'all',links,reason:'Your role does not have WooCommerce report permission.',report:null};
 const verified=M.shopCampaignTrackingInfo(row,c,'https://fixture-shop.test/',7,'all');
 assert.ok(verified);assert.equal(verified.links.instagram,links.instagram);assert.equal(verified.report,null);
 assert.equal(M.shopCampaignTrackingInfo({...row,campaign:'another'},c,'https://fixture-shop.test/',7,'all'),null);
 assert.equal(M.shopCampaignTrackingInfo({...row,links:{...links,tiktok:links.tiktok.replace(tag,'dtrms-'+'b'.repeat(32))}},c,'https://fixture-shop.test/',7,'all'),null);
 assert.equal(M.shopCampaignTrackingInfo({...row,links:{...links,facebook:links.facebook+'&token=private'}},c,'https://fixture-shop.test/',7,'all'),null);
 assert.equal(M.shopCampaignTrackingInfo(row,c,'https://another-business.test/',7,'all'),null);
}
console.log('Campaign tracking link scope, tags, platform and unavailable report validation passed');

{
 const old='https://example.com/product/old/',tagged=old+'?utm_source=facebook&utm_medium=social&utm_campaign=dtrms-'+'a'.repeat(32);
 const c={nativeProductId:14,link:'https://example.com/product/new/',shopLinkHistory:[old],drafts:[
  {id:'tagged',kind:'Facebook post',text:'Visit ('+tagged+').',post:{postLink:tagged},approved:true},
  {id:'caption',kind:'Facebook post',text:'Visit '+tagged+'!'},
  {id:'extra',kind:'Facebook post',text:tagged+'&variation=8'},
  {id:'manual',kind:'Facebook post',text:tagged.replace('dtrms-'+'a'.repeat(32),'our-release')},
  {id:'duplicate',kind:'Facebook post',text:tagged+'&utm_source=facebook'},
  {id:'fragment',kind:'Facebook post',text:tagged+'#area'},
  {id:'other',kind:'Facebook post',text:tagged.replace('example.com','other.test')}
 ]};
 const snapshot=JSON.stringify(c),issues=M.shopDraftLinkIssues(c);
 assert.deepEqual(issues.map(i=>i.id),['tagged','caption']);
 assert.deepEqual(issues[0].links,[tagged]);assert.equal(issues[0].destination,true);
 assert.equal(issues[1].destination,false);assert.equal(JSON.stringify(c),snapshot);
}
console.log('Previous product links with exact campaign tags are flagged without changing approved posts');

{
 const link='https://fixture-shop.test/product/tea/',tag='dtrms-'+'a'.repeat(32),fb=link+'?utm_source=facebook&utm_medium=social&utm_campaign='+tag;
 const c=M.newCampaign({name:'Tea',type:'Menu highlight',businessType:'Coffee shop',link,date:M.today()}),source={id:'fb-source',kind:'Facebook post',approved:true,text:'Try the tea! Details: '+fb+'.',post:{postLink:fb,postDetail:'See '+fb,postPhase:'Launch day / available now',postFormat:'Square post'}};
 const snapshot=JSON.stringify(source);
 for(const kind of ['Instagram post','Instagram / Facebook Story','TikTok video']){
  const reused=M.crossPlatformDraft(c,'Fixture Café',source,kind);
  assert.equal(reused.post.postLink,link);
  assert.equal(reused.post.postDetail,'See '+link);
  assert.ok(reused.shopTrackingReset);
  assert.ok(!JSON.stringify(reused).includes('utm_source=facebook'));
  assert.equal(M.crossCompatibility(kind,reused.post,M.publicCaption(reused)).issue,'');
  assert.match(M.crossCompatibility(kind,reused.post,'Wrong link '+fb+'.').issue,/other platform/);
  const adapted=M.adaptedDraft(c,'Fixture Café',source,{kind,phase:M.instagramPhases[1],same:true});
  assert.ok(!JSON.stringify(adapted).includes('utm_source=facebook'));
 }
 assert.equal(JSON.stringify(source),snapshot);
 const ig=link+'?utm_source=instagram&utm_medium=social&utm_campaign='+tag;
 assert.equal(M.crossCompatibility('Instagram post',{postLink:ig,postFormat:'Square post'},'See our profile').issue,'');
 const unknown={...source,post:{...source.post,postLink:fb+'&variation=2'},text:'Tea'};
 assert.equal(M.crossPlatformDraft(c,'Cafe',unknown,'Instagram post').post.postLink,unknown.post.postLink);
}
console.log('Reused and batch-seeded posts remove only exact Studio tracking tags; mismatched platform tags are rejected');

{
 const home='https://fixture-shop.test/',day='2026-12-23',state={brand:'Fixture Café',businessProfile:{id:'coffee'},campaigns:[]};
 for(let i=0;i<10;i++)state.campaigns.push({id:'c'+i,name:'Tea '+i,businessType:'Coffee shop',businessBrand:'Fixture Café',date:M.offsetDate(day,-i),link:home+'menu/'});
 state.campaigns.push({id:'foreign',name:'Other',businessType:'Coffee shop',businessBrand:'Another café',date:day,link:home+'menu/'});
 state.campaigns.push({id:'external',name:'External',businessType:'Coffee shop',businessBrand:'Fixture Café',date:day,link:'https://external.test/'});
 const selected=M.weeklyShopCandidates(state,home,day);assert.deepEqual(selected.map(c=>c.id),['c0','c1','c2','c3','c4','c5']);
 const report={days:7,from:'2026-12-16',to:'2026-12-22',previousFrom:'2026-12-09',previousTo:'2026-12-15',paidOrders:4,previousPaidOrders:2,timezone:'Europe/London',checkedAt:'2026-12-23T11:00:00Z'};
 const rows=selected.map((c,i)=>({campaign:c.id,report:i?null:report}));
 assert.equal(M.weeklyShopSummary({rows},selected).rows[0].report.paidOrders,4);
 assert.equal(M.weeklyShopSummary({rows},selected).rows[1].report,null);
 assert.equal(M.weeklyShopSummary({rows:[...rows.slice(0,-1),rows[0]]},selected),null);
 assert.equal(M.weeklyShopSummary({rows:rows.map((r,i)=>i===1?{...r,report:{...report,checkedAt:'2026-12-23T10:00:00Z'}}:r)},selected),null);
}
console.log('Weekly shop report bounds, active business, exact response IDs and consistent reporting windows passed');

{
 const r={from:'2026-12-16',to:'2026-12-22',timezone:'Europe/London',checkedAt:'2026-12-23T11:00:00Z',active:12,joined:3,withdrawn:1,campaigns:[{start:'2026-12-19',state:'paused',subject:'',total:10,accepted:8,failed:1,skipped:0,uncertain:0,visits:4}]};
 const result=M.weeklyMailSummary(r);assert.equal(result.active,12);assert.equal(result.campaigns[0].accepted,8);
 assert.match(result.advice,/Do not resend/);
 for(const invalid of [{active:null},{joined:-1},{to:'2026-12-23'},{checkedAt:'not-a-date'},{campaigns:[{...r.campaigns[0],accepted:11}]},{campaigns:[{...r.campaigns[0],visits:-1}]},{campaigns:[{...r.campaigns[0],state:'invalid'}]}])assert.equal(M.weeklyMailSummary({...r,...invalid}),null);
 assert.equal(M.weeklyMailSummary({...r,campaigns:[{...r.campaigns[0],visits:null}]}).campaigns[0].visits,null);
}
console.log('Email weekly report validates date ranges, queue counts and unavailable visit tracking');

{
 const a={id:'a',name:'Café',businessType:'Coffee shop',businessBrand:'Café'},b={id:'b',name:'Other',businessType:'Coffee shop',businessBrand:'Other'};
 const state={brand:'Café',businessProfile:{id:'coffee'},campaigns:[a,b]},records=[{campaign:'a',key:'a1'},{campaign:'b',key:'b1'},{campaign:'unknown',key:'unknown'}];
 assert.deepEqual(M.weeklyBusinessScope(state,records),{campaigns:[a],records:[records[0]]});
 assert.deepEqual(M.weeklyBusinessScope({...state,businessProfile:null},records).records,records);
}
console.log('Weekly reporting scope filters both campaigns and Buffer receipts for the active business');

{
 const home='https://fixture-shop.test/',link=home+'book/';
 assert.equal(M.localDestinationForCheck(link,home),link);
 assert.equal(M.localDestinationForCheck(home+'?page_id=17',home),home+'?page_id=17');
 assert.equal(M.localDestinationForCheck(link+'?utm_source=facebook&utm_medium=social&utm_campaign=dtrms-'+'a'.repeat(32),home),link);
 for(const bad of ['https://other.test/book/',home+'?token=private',link+'#calendar',home+'?page_id=17&other=1',home+'a/../private?private=1'])assert.equal(M.localDestinationForCheck(bad,home),'');
 assert.match(M.destinationCheckMessage({status:'published'}),/Still check the actual booking/);
 assert.match(M.destinationCheckMessage({status:'product-review'}),/could not confirm/);
 assert.equal(M.destinationCheckMessage({status:'forged'}),'');
}
console.log('Local destination checks accept only exact safe local addresses and distinguish real publication from availability');

{
 const home='https://fixture-cafe.test/',state={brand:'Fixture Café',businessProfile:{id:'coffee',label:'Coffee shop'},sourceWebsite:home,campaigns:[]};
 const c={name:'Menu',businessType:'Coffee shop',businessBrand:'Fixture Café',type:'Menu highlight',link:home+'menu/'};
 const site={home,links:[{label:'Homepage',url:home},{label:'Menu',title:'Our menu',url:home+'menu/'},{label:'Bookings',title:'Reservations',url:home+'?page_id=17'},{label:'Contact',url:home+'contact/'}],pages:[{title:'Afternoon tea',url:home+'tea/',contentType:'page'},{title:'Privacy policy',url:home+'privacy/',contentType:'page'},{title:'Other café menu',url:'https://other.test/menu/',contentType:'page'}]};
 const choices=M.destinationChoices(state,c,site,home);
 assert.equal(choices[0].link,home+'menu/');
 assert.ok(choices.some(r=>r.link===home+'?page_id=17'));
 assert.ok(!choices.some(r=>/privacy|other.test/.test(r.link)));
 assert.deepEqual(M.destinationChoices(state,{...c,nativeProductId:12},site,home),[]);
 assert.deepEqual(M.destinationChoices(state,{...c,businessBrand:'Different café'},site,home),[]);
 assert.deepEqual(M.destinationChoices(state,c,{...site,home:'https://other.test/'},home),[]);
}
console.log('Destination picker prioritises campaign-relevant pages, supports plain links, protects product and business scope');

{
 const home='https://fixture-shop.test/',state={brand:'Fixture Café',businessProfile:{id:'coffee'},defaultPromotionUrl:home+'menu/',sourceWebsite:home};
 const targets=M.setupWebsiteTargets(state,home,[]);
 assert.deepEqual(targets,[{role:'Promotion link',link:home+'menu/',check:home+'menu/'},{role:'Import source',link:home,check:home}]);
 const checked=targets.map((r,i)=>({...r,status:i?'home':'published'})),row=M.setupHealthRows(state,{website:checked}).find(r=>r.id==='website');
 assert.equal(row.badge,'WordPress checked');assert.equal(row.kind,'ready');
 assert.equal(M.setupHealthRows(state,{website:[{...checked[0],status:'unavailable'},checked[1]]}).find(r=>r.id==='website').badge,'Review destination');
 assert.equal(M.setupHealthRows({...state,defaultPromotionUrl:'https://other.test/'},{website:checked}).find(r=>r.id==='website').badge,'Link saved');
 const external={...state,sourceWebsite:'https://other.test/',defaultPromotionUrl:'https://other.test/menu/'};
 assert.ok(M.setupWebsiteTargets(external,home,[]).every(r=>!r.check));
 assert.equal(M.setupHealthRows(external,{website:M.setupWebsiteTargets(external,home,[]).map(r=>({...r,status:'manual'}))}).find(r=>r.id==='website').badge,'Manual check needed');
}
console.log('Setup health verifies exact saved local links, flags changed destinations and does not check external sites');

{
 const state={brand:'Fixture Café',businessProfile:{id:'coffee'},launchSetup:{done:true,email:true,social:false},campaigns:[{id:'archived',businessType:'Dark Trooper Recordings',businessBrand:'Dark Trooper Recordings'}]};
 assert.equal(M.firstBusinessStart(state,true).mode,'email');
 assert.equal(M.firstBusinessStart(state,false).mode,'setup');
 assert.equal(M.firstBusinessStart({...state,launchSetup:{social:true,email:true}},true).mode,'social');
 assert.equal(M.firstBusinessStart({...state,launchSetup:{}},true).mode,'social');
 assert.equal(M.firstBusinessStart({...state,campaigns:[{id:'active',businessType:'Coffee shop',businessBrand:'Fixture Café'}]},true),null);
 for(const preset of M.businessPresets){
  const profile={id:preset.id,label:preset.title};
  assert.equal(M.firstBusinessStart({businessProfile:profile,launchSetup:{email:true},campaigns:[]},true).mode,'email');
  assert.equal(M.firstBusinessStart({businessProfile:profile,launchSetup:{social:true},campaigns:[]},true).steps.length,3);
 }
}
console.log('First-use channel guidance follows explicit email/social choices and ignores archived business campaigns');

{
 const s={brand:'Café',businessProfile:{id:'coffee'},launchSetup:{email:true,social:false},campaigns:[]},m={identityMatches:true,sending:true,queueState:'none'};
 for(const [status,title] of [['not-tested','Continue your first newsletter'],['accepted','Check your private email test'],['rejected','Review your email test'],['uncertain','Review your email test'],['receipt-confirmed','Review your newsletter before sending']])assert.equal(M.firstBusinessStart(s,true,{...m,deliveryCheck:status}).title,title);
 assert.equal(M.firstBusinessStart(s,true,{...m,deliveryCheck:'receipt-confirmed',sending:false}).step,'setup');
 assert.equal(M.firstBusinessStart(s,true,{...m,deliveryCheck:'accepted',queueState:'queued'}).title,'Your newsletter is queued');
 assert.equal(M.firstBusinessStart(s,true,{...m,queueState:'paused'}).title,'Your newsletter needs a check');
 assert.equal(M.firstBusinessStart(s,true,{...m,queueState:'complete'}).title,'Review your newsletter results');
 assert.equal(M.firstBusinessStart(s,true,{...m,identityMatches:false,queueState:'queued'}).mode,'setup');
}
console.log('Email-first journey follows verified draft, test and queue state without cross-brand access');

// Independent recording studios start with real studio services, not Mike’s DTR release workflow.
{
 const profile={id:'music'},studio={businessType:'Recording studio',businessBrand:'Independent Audio'};
 assert.equal(M.businessPresets.find(p=>p.id==='music').types[0],'Recording session');
 assert.ok(!M.businessPresets.find(p=>p.id==='dtr').types.includes('Studio hire'));
 assert.deepEqual(M.businessImportCollections(profile,{kind:'site'}),['Pages','Posts']);
 assert.equal(M.businessImportType('Recording sessions','https://studio.example.test/recording-sessions/','Pages',profile),'Recording session');
 assert.equal(M.businessImportType('Mixing and mastering','https://studio.example.test/mixing/','Pages',profile),'Mixing & mastering');
 for(const type of ['Recording session','Studio hire','Mixing & mastering','Production workshop']){
  const c={...studio,type};assert.ok(M.isBusinessCampaign(c));assert.ok(M.businessCampaignGuidance(c));assert.notEqual(M.artworkLayoutForCampaign(c),'Release announcement');
 }
 assert.equal(M.isBusinessCampaign({...studio,type:'Music release'}),false);
 assert.equal(M.isBusinessCampaign({businessType:'Dark Trooper Recordings',type:'Music release'}),false);
 assert.equal(M.businessStarterPlan(profile)[0].type,'Recording session');
}
console.log('Independent recording studio service entry points and DTR music isolation passed');

// Custom businesses have no AI dependency. Their answers build the full
// local suggestion library and are captured with the campaign and workspace.
{
 const garden=M.businessProfile({id:'custom',label:'Garden centre',customSettings:{model:'Products and services',reach:'Local',goal:'Visits',offers:'Plants, Garden design, Plants',customers:'Local gardeners, New homeowners'}});
 const repair=M.businessProfile({id:'custom',label:'Bike repair',customSettings:{model:'Services',reach:'Local',goal:'Bookings',offers:'Bike servicing, Puncture repairs',customers:'Cyclists'}});
 assert.deepEqual(garden.customSettings.offers,['Plants','Garden design']);
 assert.equal(M.customBusinessSettings({offers:['Plants']}),null);
 assert.equal(M.businessPreset(garden).types[0],'Plants promotion');
 assert.equal(M.businessPreset(repair).types[0],'Bike servicing promotion');
 assert.equal(M.businessChoiceValues(garden,'genre')[0],'Plants');
 assert.equal(M.businessChoiceValues(repair,'audience')[0],'Cyclists');
 assert.equal(M.businessChoiceValues(repair,'goal')[0],'Increase bookings');
 for(const key of ['type','genre','deliverables','action','brief','learning','source','label','promotionLabel','sceneBrief','cta']){
   assert.notEqual(M.businessChoiceValues(garden,key)[0],M.businessChoiceValues(repair,key)[0],key);
 }
 assert.equal(M.businessStarterPlan(garden)[0].genre,'Plants');
 assert.equal(M.businessStarterPlan(repair)[0].audience,'Cyclists');
 assert.equal(M.businessImportCollections(repair,{kind:'site'})[0],'Pages');
 assert.equal(M.businessImportType('Bike servicing','https://example.test/services/','Pages',repair),'Bike servicing promotion');
 assert.equal(M.relevantWebsiteType({title:'Plants',url:'https://example.test/plants/'},garden),'Plants promotion');
 const c={businessType:garden.label,businessBrand:'My Garden',customBusiness:garden,type:'Plants promotion',genre:'Plants'};
 assert.equal(M.businessCampaignGuidance(c).action,'Plan a visit.');
 assert.equal(M.businessOutcomeChoices(c)[0],'Visits');
 const state={brand:'My Garden',businessProfile:garden,campaigns:[c],welcome:true};
 const saved=M.rememberBusinessSetup(state);
 assert.deepEqual(saved[0].profile,garden);
 assert.deepEqual(M.restoreBusinessSetup({brand:'My Bike Repair',businessProfile:repair,businessSetups:saved},saved[0].key).businessProfile,garden);
 assert.equal(M.currentBusinessCampaign({...state,businessProfile:repair},c),false);
 assert.equal(M.businessCampaignGuidance(c).action,'Plan a visit.');
 assert.ok(!JSON.stringify(M.businessChoiceValues(repair,'brief')).includes('Plants'));
 assert.equal(M.businessChoiceValues({id:'dtr'},'type'),null);
}
console.log('Custom business questionnaire creates scoped local choices, starter ideas, captions, outcome metrics and preserved setup snapshots');
