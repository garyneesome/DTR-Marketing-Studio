(function(){
 'use strict';
 const key='dtr-cloud-newsletter-invitation-seen',box=document.getElementById('dtr-cloud-newsletter-popup');
 if(!box||typeof box.showModal!=='function')return;
 try{
  if(sessionStorage.getItem(key))return;
  window.setTimeout(function(){
   // Never interrupt an active field, another modal, a deep link, or a
   // background tab. If storage is unavailable, don't show repeatedly.
   if(document.hidden||document.activeElement!==document.body||window.scrollY>120||location.hash||document.querySelector('dialog[open],[aria-modal="true"]'))return;
   try{
    if(sessionStorage.getItem(key))return;
    sessionStorage.setItem(key,'shown');
    box.showModal();
   }catch(ignore){}
  },12000);
 }catch(ignore){}
})();
