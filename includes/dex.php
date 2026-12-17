<?php
if (!defined('ABSPATH')) exit;
final class DTRMS_Dex {
 const HOOK='dtrms_background_copy';
 static function key($uid){return 'dtrms_copy_'.(int)$uid;}
 static function read($uid){return get_option(self::key($uid),[]);}
 static function change(){
  check_ajax_referer('dtrms_save','nonce');
  $uid=get_current_user_id();
  $mode=$_POST['mode']??'';
  if(!in_array($mode,['off','weekly','monthly'],true))wp_send_json_error(['message'=>'Choose a repeat period.'],400);
  $key=self::key($uid);
  if($mode==='off'){
   delete_option($key);
   wp_clear_scheduled_hook(self::HOOK,[$uid]);
  }else{
   if(!wp_next_scheduled(self::HOOK,[$uid])&&!wp_schedule_event(time()+DAY_IN_SECONDS,'daily',self::HOOK,[$uid]))wp_send_json_error(['message'=>'WordPress could not schedule Dex.'],500);
   update_option($key,['mode'=>$mode,'next'=>'','items'=>[]],false);
   self::run($uid);
  }
  wp_send_json_success(['background'=>self::read($uid)]);
 }
 static function run($uid){
  $old=self::read($uid);
  if(!$old||!(user_can($uid,'manage_options')||user_can($uid,DTRMS_Access::CAP))){
   delete_option(self::key($uid));wp_clear_scheduled_hook(self::HOOK,[$uid]);return;
  }
  $today=current_datetime();
  $day=$today->format('Y-m-d');
  if($old['next']>$day)return;
  $monthly=$old['mode']==='monthly';
  $next=$today->modify($monthly?'first day of next month':'+7 days')->format('Y-m-d');
  $state=get_user_meta($uid,DTR_Marketing_Studio::META,true);
  $rows=[];
  foreach(($state['campaigns']??[]) as $c){
   if(!is_array($c)||!empty($c['nativeProductId'])||!is_string($c['name']??null)||!is_string($c['id']??null)||!is_string($c['date']??null)||!is_string($c['type']??null))continue;
   if(!in_array($c['type'],['Music release','Radio show','Event','Podcast'],true)||$c['date']<$day||$c['date']>=$next)continue;
   $name=sanitize_text_field($c['name']);
   if(!$name||!preg_match('/^[a-zA-Z0-9_-]{1,80}$/D',$c['id']))continue;
   $hook=['Radio show'=>'Tune in for ','Music release'=>'Get ready to hear ','Event'=>'Join us for ','Podcast'=>'Listen out for '][$c['type']];
   $rows[]=['id'=>$c['id'],'name'=>$name,'date'=>$c['date'], 'social'=>[
    'Instagram'=>$hook.$name." on ".wp_date('j F',strtotime($c['date'].' 12:00 UTC'),new DateTimeZone('UTC')).".\n\nTag your listening partner. #IndependentMusic",
    'Story'=>$name."\n".$c['date']."\nSave the date",
    'TikTok'=>$hook.$name." 🎧 ".$c['date']." — who needs to hear this? #MusicTok"
   ],'copy'=>$hook.$name.' on '.wp_date('j F',strtotime($c['date'].' 12:00 UTC'),new DateTimeZone('UTC')).".\n\nWho would you share this with?"];
  }
  usort($rows,static function($a,$b){return strcmp($a['date'],$b['date']);});
  if(self::read($uid)===$old)update_option(self::key($uid),['mode'=>$old['mode'],'next'=>$next,'items'=>array_slice($rows,0,3)],false);
 }
}
