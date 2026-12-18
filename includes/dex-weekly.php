<?php
if (!defined('ABSPATH')) exit;

/** Private, review-only copy. Cron never writes the Studio workspace or calls a provider. */
final class DTRMS_Dex_Weekly {
 const HOOK='dtrms_weekly_drafts';
 const KINDS=['Facebook'=>'Facebook post','Instagram'=>'Instagram post'];
 private static function key($uid,$suffix){return 'dtrms_dex_week_'.(int)$uid.'_'.$suffix;}
 private static function enabled($uid){return (bool)get_option(self::key($uid,'on'),false);}
 private static function monday($now){return $now->modify('monday this week')->format('Y-m-d');}
 private static function valid_day($c){return is_string($c)&&preg_match('/^\d{4}-\d{2}-\d{2}$/D',$c)&&checkdate((int)substr($c,5,2),(int)substr($c,8,2),(int)substr($c,0,4));}
 static function read($uid){
  $on=self::enabled($uid);
  $week=self::monday(current_datetime());
  $queue=get_option(self::key($uid,'queue'),[]);
  $ready=($queue['week']??'')===$week;
  return ['enabled'=>$on,'week'=>$week,'prepared'=>$on&&$ready,'items'=>$on&&$ready?$queue['items']:[],
   'skipped'=>$on&&$ready?(array)get_option(self::key($uid,'skip_'.$week),[]):[]];
 }
 static function run($uid){
  $uid=(int)$uid;
  if(!$uid||!self::enabled($uid))return;
  if(!user_can($uid,'manage_options')&&!user_can($uid,DTRMS_Access::CAP)){self::pause($uid);return;}
  $now=current_datetime();$week=self::monday($now);$day=$now->format('Y-m-d');
  $end=$now->modify('+7 days')->format('Y-m-d');
  $key=self::key($uid,'queue');$prior=get_option($key,[]);
  if(($prior['week']??'')===$week&&!empty($prior['items']))return;
  $state=get_user_meta($uid,DTR_Marketing_Studio::META,true);
  $items=[];$seen=[];
  $hooks=['Music release'=>'Listen out for ','Radio show'=>'Tune in for ','Event'=>'Join us for ','Podcast'=>'Listen out for '];
  foreach((array)($state['campaigns']??[]) as $c){
   if(!is_array($c)||!empty($c['nativeProductId'])||!is_string($c['id']??null)||!preg_match('/^[a-zA-Z0-9_-]{1,80}$/D',$c['id'])||isset($seen[$c['id']])||!is_string($c['name']??null)||!self::valid_day($c['date']??null)||!is_string($c['type']??null)||!isset($hooks[$c['type']])||$c['date']<$day||$c['date']>=$end)continue;
   $seen[$c['id']]=true;
   $name=sanitize_text_field($c['name']);if($name==='')continue;
   $already=[];foreach((array)($c['drafts']??[]) as $d){if(is_array($d)&&empty($d['contactId'])&&is_string($d['kind']??null))$already[$d['kind']]=true;}
   $days=new DateTimeImmutable($c['date'].' 12:00:00',new DateTimeZone('UTC'));
   $lead=$hooks[$c['type']].$name.' on '.wp_date('j F',$days->getTimestamp(),$days->getTimezone()).'.';
   $copy=['Facebook'=>$lead."\n\nWho would you share this with?",'Instagram'=>$lead."\n\nSave the date and tag someone who should know. #IndependentMusic"];
   $drafts=[];foreach(self::KINDS as $platform=>$kind){if(!isset($already[$kind]))$drafts[]=['platform'=>$platform,'text'=>$copy[$platform]];}
   if(count($drafts))$items[]=['id'=>$c['id'],'name'=>$name,'date'=>$c['date'],'type'=>$c['type'],'drafts'=>$drafts];
  }
  usort($items,static function($a,$b){return strcmp($a['date'],$b['date'])?:strcmp($a['id'],$b['id']);});
  if(self::enabled($uid)&&get_option($key,[])===$prior){
   if(!empty($prior['week'])&&$prior['week']!==$week)delete_option(self::key($uid,'skip_'.$prior['week']));
   update_option($key,['week'=>$week,'items'=>array_slice($items,0,3)],false);
  }
 }
 static function delete_user($uid){
  self::pause($uid);$q=get_option(self::key($uid,'queue'),[]);
  if(self::valid_day($q['week']??null))delete_option(self::key($uid,'skip_'.$q['week']));
  delete_option(self::key($uid,'queue'));
 }
 private static function pause($uid){delete_option(self::key($uid,'on'));wp_clear_scheduled_hook(self::HOOK,[$uid]);}
 static function status(){
  check_ajax_referer('dtrms_save','nonce');
  wp_send_json_success(['weekly'=>self::read(get_current_user_id())]);
 }
 static function update(){
  check_ajax_referer('dtrms_save','nonce');$uid=get_current_user_id();
  $mode=$_POST['mode']??'';
  if($mode==='start'){
   if(!wp_next_scheduled(self::HOOK,[$uid])&&!wp_schedule_event(time()+DAY_IN_SECONDS,'daily',self::HOOK,[$uid]))wp_send_json_error(['message'=>'WordPress could not schedule weekly preparation.'],500);
   update_option(self::key($uid,'on'),1,false);self::run($uid);
  }elseif($mode==='pause'){self::pause($uid);}
  elseif($mode==='skip'){
   $data=self::read($uid);$week=$_POST['week']??'';$key=$_POST['key']??'';
   if(!$data['enabled']||$data['week']!==$week||!is_string($key))wp_send_json_error(['message'=>'This review has changed. Reopen your weekly drafts.'],409);
   $known=false;foreach($data['items'] as $item)foreach($item['drafts'] as $draft){if($key===$item['id'].'|'.$draft['platform'])$known=true;}
   if(!$known)wp_send_json_error(['message'=>'That draft is no longer in this review.'],409);
   $skipped=array_values(array_unique(array_merge($data['skipped'],[$key])));
   update_option(self::key($uid,'skip_'.$week),$skipped,false);
  }else wp_send_json_error(['message'=>'Choose a weekly draft action.'],400);
  wp_send_json_success(['weekly'=>self::read($uid)]);
 }
}
