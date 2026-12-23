(function(){
'use strict';
const form=document.getElementById('recovery-check'),result=document.getElementById('recovery-result'),summary=document.getElementById('recovery-summary');
if(!form||!result||!summary||!window.DTRMSTransfer)return;
const button=form.querySelector('button'),input=form.querySelector('input[type=file]');if(!button||!input)return;
button.disabled=false;let busy=false;
function row(title,detail){const box=document.createElement('div');box.className='row';const strong=document.createElement('strong');strong.textContent=title;const small=document.createElement('small');small.textContent=detail;box.append(strong,small);summary.append(box);}
button.addEventListener('click',async()=>{
 if(busy)return;const file=input.files[0];if(!file){result.textContent='Choose a portable backup file first.';return;}
 busy=true;button.disabled=true;input.disabled=true;summary.hidden=true;summary.replaceChildren();result.textContent='Checking backup metadata…';
 try{
  const check=await window.DTRMSTransfer.reviewBackup(file,(n,total)=>{result.textContent='Verifying media '+n+' of '+total+'…';});
  const warnings=check.missingRefs+check.omitted+check.skipped;
  result.textContent=warnings?'Backup checked: review the missing or excluded content.':'Backup integrity checked. No missing references found.';
  row(check.brand,check.campaigns+' campaigns · '+check.drafts+' editable drafts');
  row(check.files+' media files verified',(check.bytes/1000000).toFixed(1)+' MB checked against saved fingerprints');
  row(check.metadataChecked?'Metadata checksum verified':'Older backup: metadata not checksummed','These checks detect corruption, not authenticity.');
  row(check.missingRefs+' missing references · '+check.omitted+' originally omitted media',check.skipped+' unsupported or contact-linked drafts were excluded when exported.');
  row('Restore as a new workspace','This check does not import data or verify current consent, delivery history, credentials or live publishing. Test restore separately.');
  summary.hidden=false;
 }catch(ex){result.textContent='Backup could not be verified: '+String(ex.message||'unreadable file').slice(0,200);}
 finally{busy=false;button.disabled=false;input.disabled=false;}
});
})();
