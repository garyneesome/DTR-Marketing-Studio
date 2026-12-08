(function(){
const assert=require('node:assert/strict'),M=require('../assets/model.js');
const c=M.newCampaign({name:'Test EP',type:'Music release',date:'2027-02-01',genre:'DnB',audience:'UK fans',goal:'100 clicks',budget:'100',notes:'PRIVATE'});
assert.equal(M.progress(c),20);assert.equal(M.next(c).id,'research');assert.equal(M.offsetDate('2027-02-01',-21),'2027-01-11');assert.equal(M.offsetDate('2027-02-30',0),'');
assert.equal(M.taskList(c).length,9);assert.deepEqual(M.budget(c),{content:25,creators:45,test:20,reserve:10});
for(const budget of ['0','0.01','1.23','99.99']){const b=M.budget({...c,budget});assert.equal(Math.round(Object.values(b).reduce((a,v)=>a+v,0)*100),Math.round(Number(budget)*100));}
assert.ok(M.freeAdvice(c,'DTR','plan').includes('£45.00'));assert.ok(M.freeAdvice({...c,budget:0},'DTR','plan').includes('Zero-budget'));
assert.ok(!JSON.stringify(M.context(c,'DTR','research')).includes('PRIVATE'));assert.ok(!JSON.stringify(M.context({...c,contacts:[{name:'SECRET'}]},'DTR','research')).includes('SECRET'));
const old=M.normalize({id:'legacy',done:[],checked:[],results:[],contacts:[{id:'a'}],drafts:[{id:'b'}]});assert.equal(old.contacts[0].id,'a');assert.equal(old.drafts[0].id,'b');assert.deepEqual(old.advice,[]);
for(const a of Object.keys(M.titles))assert.ok(M.freeAdvice(c,'DTR',a).length>50);
console.log('Model checks passed');
const p={name:'Reviewed test',evidence:'Checked public examples',reviewedOn:'2027-01-01',fit:{genre:'Yes',audience:'Yes',activity:'Yes',engagement:'No',format:'Yes'},permission:'Public business contact available'};
assert.equal(M.assess(p).points,85);assert.equal(M.assess(p).candidate,true);assert.equal(M.assess({...p,fit:{genre:'Yes'}}).candidate,false);assert.equal(M.assess({...p,permission:'Do not contact'}).candidate,false);assert.equal(M.assess({...p,fit:{...p.fit,audience:'No'}}).candidate,false);assert.equal(M.shortlist([{...p,shortlisted:true},{...p,shortlisted:true,permission:'Do not contact'}]).length,1);assert.equal(M.profileKey('https://www.instagram.com/test/?utm_source=x'),'instagram.com/test');assert.equal(M.platformHint('https://www.tiktok.com/@test'),'TikTok');assert.equal(M.platformHint('https://evil-tiktok.com'),'Other');console.log('Fit scoring checks passed');
const opp={id:'op1',action:'Prepare original video',due:'2027-01-20',kind:'formats'};const oc=M.normalize({...c,opportunities:[opp]});assert.equal(M.taskList(oc,'content').find(t=>t.id==='opp-op1').date,'2027-01-20');assert.ok(M.opportunityQuery(c,'trends').includes('DnB'));assert.equal(M.opportunityTasks({...oc,checked:{'opp-op1':true}})[0].done,true);assert.equal(M.opportunityTasks({...oc,opportunities:[{...opp,due:'bad'}]}).length,0);assert.deepEqual(M.normalize({}).opportunities,[]);console.log('Opportunity checks passed');
})();

