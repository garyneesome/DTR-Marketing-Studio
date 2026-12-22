<?php
if (!defined('ABSPATH')) exit;
require_once __DIR__.'/business-scope.php';

/** Private, review-only copy. Cron never writes the Studio workspace or calls a provider. */
final class DTRMS_Dex_Weekly {
 const HOOK='dtrms_weekly_drafts';
 const KINDS=['Facebook'=>'Facebook post','Instagram'=>'Instagram post'];
 const STORY='Instagram / Facebook Story';
 const TIKTOK='TikTok video';
 private static function key($uid,$suffix){return 'dtrms_dex_week_'.(int)$uid.'_'.$suffix;}
 private static function enabled($uid){return (bool)get_option(self::key($uid,'on'),false);}
 private static function formats($uid){return ['Story'=>(bool)get_option(self::key($uid,'story_on'),false),'TikTok'=>(bool)get_option(self::key($uid,'tiktok_on'),false)];}
 private static function monday($now){return $now->modify('monday this week')->format('Y-m-d');}
 private static function valid_day($c){return is_string($c)&&preg_match('/^\d{4}-\d{2}-\d{2}$/D',$c)&&checkdate((int)substr($c,5,2),(int)substr($c,8,2),(int)substr($c,0,4));}
 private static function shop_available($uid){return function_exists('wc_get_products')&&function_exists('wc_get_product')&&DTRMS_Business_Scope::native_shop($uid);}
 private static function shop_enabled($uid){return self::shop_available($uid)&&(bool)get_option(self::key($uid,'shop_on'),false);}
 private static function in_stock($product){
  return $product->get_stock_status()==='instock'&&(!$product->managing_stock()||$product->get_stock_quantity()>0);
 }
 private static function has_buyable_option($product){
  foreach(array_slice($product->get_visible_children(),0,24) as $id){
   $option=wc_get_product($id);
   if($option&&$option->is_type('variation')&&(int)$option->get_parent_id()===(int)$product->get_id()&&
    $option->get_status()==='publish'&&$option->variation_is_visible()&&$option->variation_is_active()&&
    self::in_stock($option)&&$option->is_purchasable())return true;
  }
  return false;
 }
 private static function shop_item($product,$now,$campaigns,$reason='new'){
  if(!$product||$product->get_status()!=='publish'||!in_array($product->get_catalog_visibility(),['visible','catalog'],true)||!self::in_stock($product)||!$product->is_purchasable())return null;
  $hasOptions=$product->is_type('variable');
  if(!$product->is_type('simple')&&(!$hasOptions||$reason==='sale'))return null;
  $id=(int)$product->get_id();$post=get_post($id);
  if(!$id||!$post||$post->post_type!=='product'||$post->post_status!=='publish'||$post->post_password!=='')return null;
  $saleEnd=0;$salePrice='';
  if($reason==='sale'){
   $ends=$product->get_date_on_sale_to();$price=$product->get_price();
   if(!$ends||!$product->is_on_sale()||$price===''||$price!==$product->get_sale_price())return null;
   $saleEnd=$ends->getTimestamp();
   if($saleEnd<=$now->getTimestamp()||$saleEnd>$now->modify('+7 days')->getTimestamp())return null;
   $salePrice=(string)$price;
  }else{
   $created=$product->get_date_created();
   if(!$created||$created->getTimestamp()<$now->modify('-14 days')->getTimestamp()||$created->getTimestamp()>$now->getTimestamp())return null;
  }
  $name=sanitize_text_field(html_entity_decode($product->get_name(),ENT_QUOTES,'UTF-8'));
  $link=$product->get_permalink();
  if(!$name||strlen($name)>320||!is_string($link)||!$link||strlen($link)>1000)return null;
  $url=wp_parse_url($link);$home=wp_parse_url(home_url('/'));
  if(!in_array($url['scheme']??'',['http','https'],true)||empty($url['host'])||strcasecmp($url['host'],$home['host']??'')!==0||isset($url['user'])||isset($url['pass']))return null;
  if(self::has_shop_campaign($campaigns,$id,$link))return null;
  if($hasOptions&&!self::has_buyable_option($product))return null;
  return ['id'=>'shop-'.$id,'productId'=>$id,'name'=>$name,'link'=>$link,'date'=>$now->format('Y-m-d'),'type'=>'Shop product',
   'reason'=>$reason,'hasOptions'=>$hasOptions,'saleEndsAt'=>$saleEnd,'saleEndsOn'=>$saleEnd?wp_date('Y-m-d',$saleEnd,$now->getTimezone()):'','salePrice'=>$salePrice,'drafts'=>[
   ['platform'=>'Facebook','text'=>"Take a closer look at ".$name.".\n\n".$link],
   ['platform'=>'Instagram','text'=>"Get to know ".$name.".\n\nFind it in the shop."]
  ]];
 }
 private static function campaigns($uid){
  $state=get_user_meta($uid,DTR_Marketing_Studio::META,true);
  return (array)($state['campaigns']??[]);
 }
 private static function has_shop_campaign($campaigns,$id,$link){
  foreach($campaigns as $c)if(is_array($c)&&((int)($c['nativeProductId']??0)===$id||($c['link']??'')===$link))return true;
  return false;
 }
 // Candidate lookup is bounded and uses only public product data, never orders or customers.
 private static function ending_sale($now,$campaigns,$exclude){
  $ids=get_posts(['post_type'=>'product','post_status'=>'publish','has_password'=>false,'fields'=>'ids','numberposts'=>24,
   'tax_query'=>[['taxonomy'=>'product_type','field'=>'slug','terms'=>['simple']]],
   'meta_query'=>['sale_until'=>['key'=>'_sale_price_dates_to','value'=>[$now->getTimestamp()+1,$now->modify('+7 days')->getTimestamp()],'compare'=>'BETWEEN','type'=>'NUMERIC']],
   'orderby'=>['sale_until'=>'ASC','ID'=>'ASC']]);
  foreach(array_slice((array)$ids,0,24) as $id){
   if((int)$id===$exclude)continue;
   $item=self::shop_item(wc_get_product($id),$now,$campaigns,'sale');
   if($item)return $item;
  }
  return null;
 }
 private static function prepare_shop($uid,$now,$replace=''){
  if(!self::shop_enabled($uid))return;
  // Pin the first suggestion for the week; toggling preferences or saving one caption does not rotate it.
  $key=self::key($uid,'shop_queue');$week=self::monday($now);$prior=get_option($key,[]);
  if($replace!==''){
   if(self::read($uid)['shopReplacementKey']!==$replace||($prior['item']['id']??'')!==$replace)return;
  }elseif(($prior['week']??'')===$week&&!empty($prior['item']))return;
  $exclude=$replace!==''?(int)$prior['item']['productId']:0;
  $campaigns=self::campaigns($uid);$item=null;
  if(count($campaigns)<100){
   $item=self::ending_sale($now,$campaigns,$exclude);
   if(!$item)foreach(wc_get_products(['status'=>'publish','type'=>['simple','variable'],'limit'=>20,'orderby'=>'date','order'=>'DESC','date_created'=>'>='.$now->modify('-14 days')->getTimestamp()]) as $product){
    if((int)$product->get_id()===$exclude)continue;
    $item=self::shop_item($product,$now,$campaigns);
    if($item)break;
   }
  }
  // Keep the original pin if no replacement exists, or if the original became eligible again.
  if($replace!==''&&(!$item||self::read($uid)['shopReplacementKey']!==$replace))return;
  if(self::enabled($uid)&&self::shop_enabled($uid)&&get_option($key,[])===$prior)update_option($key,['week'=>$week,'item'=>$item],false);
 }
 static function read($uid){
  $on=self::enabled($uid);
  $now=current_datetime();$week=self::monday($now);
  $queue=get_option(self::key($uid,'queue'),[]);
  $ready=($queue['week']??'')===$week;
  $shopOn=self::shop_enabled($uid);$shop=null;$replace='';
  // Read-only live eligibility check, also used just before a draft is saved.
  if($on&&$shopOn){
   $saved=get_option(self::key($uid,'shop_queue'),[]);
   $item=($saved['week']??'')===$week?($saved['item']??null):null;
   if($item){
    $reason=($item['reason']??'')==='sale'?'sale':'new';
    $fresh=self::shop_item(wc_get_product($item['productId']),$now,self::campaigns($uid),$reason);
    if($fresh&&$fresh['name']===$item['name']&&$fresh['link']===$item['link']&&
     ($reason==='new'||($item['saleEndsAt']??null)===$fresh['saleEndsAt']&&($item['salePrice']??null)===$fresh['salePrice'])){
     // Public captions stay evergreen; no price or deadline is baked into them.
     $item['date']=$fresh['date'];$item['reason']=$reason;$item['hasOptions']=$fresh['hasOptions'];$item['saleEndsOn']=$fresh['saleEndsOn'];
     unset($item['salePrice']);$shop=$item;
    }elseif(!self::has_shop_campaign(self::campaigns($uid),(int)$item['productId'],$item['link'])){
     $replace=$item['id'];
    }
   }
  }
  $formats=self::formats($uid);$items=$on&&$ready?DTRMS_Business_Scope::current_items($uid,$queue['items']??[]):[];
  // A concurrent refresh must not revive a suggestion after turning its option off.
  foreach($items as &$item)$item['drafts']=array_values(array_filter($item['drafts'],static function($draft)use($formats){return $formats[$draft['platform']]??true;}));
  unset($item);
  $items=array_values(array_filter($items,static function($item){return !empty($item['drafts']);}));
  return ['enabled'=>$on,'week'=>$week,'prepared'=>$on&&($ready||$shop!==null),'items'=>$items,
   'storyEnabled'=>$formats['Story'],'tiktokEnabled'=>$formats['TikTok'],'shopAvailable'=>self::shop_available($uid),'shopEnabled'=>$shopOn,'shop'=>$shop,'shopReplacementKey'=>$replace,
   'skipped'=>$on&&($ready||$shop!==null)?(array)get_option(self::key($uid,'skip_'.$week),[]):[]];
 }
 static function run($uid){
  $uid=(int)$uid;
  if(!$uid||!self::enabled($uid))return;
  if(!user_can($uid,'manage_options')&&!user_can($uid,DTRMS_Access::CAP)){self::pause($uid);return;}
  $now=current_datetime();
  self::prepare_shop($uid,$now);
  self::prepare_campaigns($uid,$now);
 }
 // Only use the public-facing fields from this saved campaign. Never use notes,
 // private plans or another campaign's brand, and never fetch or guess a URL.
 private static function caption_link($loose){
  if(!is_string($loose))return '';
  $link=trim($loose);
  if(!$link||strlen($link)>1000||preg_match('/[\x00-\x20\x7f\\\\]/',$link)||!filter_var($link,FILTER_VALIDATE_URL))return '';
  $url=wp_parse_url($link);
  return in_array(strtolower($url['scheme']??''),['http','https'],true)&&!empty($url['host'])&&!isset($url['user'])&&!isset($url['pass'])?$link:'';
 }
 private static function caption_copy($campaign,$name,$date){
  $type=$campaign['type'];
  if(!DTRMS_Business_Scope::music($campaign)){
   $link=self::caption_link($campaign['link']??null);
   $lead='Discover '.$name.'.';
   return ['Facebook'=>$lead.($link!==''?"\n\nFind out more: ".$link:"\n\nGet in touch to find out more."),'Instagram'=>$lead."\n\nFind out more via our profile.",'Story'=>$name."\nFind out more",'TikTok'=>$lead."\n\nLearn more about the business."];
  }
  $specific=[
   'Music release'=>[$name.' lands on '.$date.'.','Release details:','Save the release date.','Save this for release day.'],
   'Radio show'=>['Tune in for '.$name.' on '.$date.'.','Where to tune in:','Save the date and share it with someone who’ll tune in.','Save this for the next show.'],
   'Event'=>['Join us for '.$name.' on '.$date.'.','Event details:','Save the date and share it with someone you’d bring.','Who would you bring?'],
   'Podcast'=>[$name.' is on the calendar for '.$date.'.','Podcast details:','Save the date for your next listen.','Save this for your next listen.'],
  ][$type];
  [$lead,$linkLabel,$socialAction,$videoAction]=$specific;
  $identity=$campaign['identity']['name']??null;
  $identity=is_string($identity)&&strlen($identity)<=480?sanitize_text_field($identity):'';
  // The identity may already be in the title; avoid repeating it as a sign-off.
  $signature=$identity!==''&&stripos($name,$identity)===false?"\n\n— ".$identity:'';
  $link=self::caption_link($campaign['link']??null);
  return [
   'Facebook'=>$lead.($link!==''?"\n\n".$linkLabel."\n".$link:"\n\n".$socialAction).$signature,
   'Instagram'=>$lead."\n\n".$socialAction.$signature,
   'Story'=>$name."\n".$date.($identity!==''&&$signature!==''?"\n".$identity:''),
   'TikTok'=>$lead."\n\n".$videoAction,
  ];
 }
 private static function prepare_campaigns($uid,$now){
  $week=self::monday($now);$day=$now->format('Y-m-d');
  $end=$now->modify('+7 days')->format('Y-m-d');
  $key=self::key($uid,'queue');$prior=get_option($key,[]);
  $items=[];$seen=[];$formats=self::formats($uid);
  $kinds=self::KINDS+array_intersect_key(['Story'=>self::STORY,'TikTok'=>self::TIKTOK],array_filter($formats));
  $eligible=['Music release','Radio show','Event','Podcast'];
  foreach(DTRMS_Business_Scope::current_campaigns($uid) as $c){
   if(!is_array($c)||!empty($c['nativeProductId'])||!is_string($c['id']??null)||!preg_match('/^[a-zA-Z0-9_-]{1,80}$/D',$c['id'])||isset($seen[$c['id']])||!is_string($c['name']??null)||!self::valid_day($c['date']??null)||!is_string($c['type']??null)||DTRMS_Business_Scope::music($c)&&!in_array($c['type'],$eligible,true)||$c['date']<$day||$c['date']>=$end)continue;
   $seen[$c['id']]=true;
   $name=sanitize_text_field($c['name']);if($name==='')continue;
   $already=[];foreach((array)($c['drafts']??[]) as $d){if(is_array($d)&&empty($d['contactId'])&&is_string($d['kind']??null))$already[$d['kind']]=true;}
   $days=new DateTimeImmutable($c['date'].' 12:00:00',new DateTimeZone('UTC'));
   $copy=self::caption_copy($c,$name,wp_date('j F',$days->getTimestamp(),$days->getTimezone()));
   $drafts=[];foreach($kinds as $platform=>$kind){if(!isset($already[$kind]))$drafts[]=['platform'=>$platform,'text'=>$copy[$platform]];}
   if(count($drafts))$items[]=['id'=>$c['id'],'name'=>$name,'date'=>$c['date'],'type'=>$c['type'],'drafts'=>$drafts];
  }
  usort($items,static function($a,$b){return strcmp($a['date'],$b['date'])?:strcmp($a['id'],$b['id']);});
  $queue=['week'=>$week,'items'=>array_slice($items,0,3)];
  // Leave skips, existing drafts and an unchanged queue alone. Only prune last week's skips on rollover.
  if($queue!==$prior&&self::enabled($uid)&&self::formats($uid)===$formats&&get_option($key,[])===$prior){
   if(!empty($prior['week'])&&$prior['week']!==$week)delete_option(self::key($uid,'skip_'.$prior['week']));
   update_option($key,$queue,false);
  }
 }
 static function delete_user($uid){
  self::pause($uid);$q=get_option(self::key($uid,'queue'),[]);
  $shop=get_option(self::key($uid,'shop_queue'),[]);
  foreach(array_unique([$q['week']??null,$shop['week']??null,self::monday(current_datetime())]) as $week)if(self::valid_day($week))delete_option(self::key($uid,'skip_'.$week));
  foreach(['queue','shop_queue','shop_on','story_on','tiktok_on'] as $key)delete_option(self::key($uid,$key));
 }
 private static function pause($uid){delete_option(self::key($uid,'on'));wp_clear_scheduled_hook(self::HOOK,[$uid]);}
 static function status(){
  check_ajax_referer('dtrms_save','nonce');
  $uid=get_current_user_id();
  // Opening the review can refresh canonical campaigns now without rotating the pinned shop suggestion.
  // Plain status calls (including the pre-save check) do not rebuild the queue.
  if(($_POST['refresh']??'')==='1'&&self::enabled($uid)&&(user_can($uid,'manage_options')||user_can($uid,DTRMS_Access::CAP)))self::prepare_campaigns($uid,current_datetime());
  wp_send_json_success(['weekly'=>self::read($uid)]);
 }
 static function update(){
  check_ajax_referer('dtrms_save','nonce');$uid=get_current_user_id();
  $mode=$_POST['mode']??'';
  if($mode==='start'){
   if(!wp_next_scheduled(self::HOOK,[$uid])&&!wp_schedule_event(time()+DAY_IN_SECONDS,'daily',self::HOOK,[$uid]))wp_send_json_error(['message'=>'WordPress could not schedule weekly preparation.'],500);
   update_option(self::key($uid,'on'),1,false);self::run($uid);
  }elseif($mode==='pause'){self::pause($uid);}
  elseif($mode==='shop-on'||$mode==='shop-off'){
   if($mode==='shop-on'&&(!self::enabled($uid)||!self::shop_available($uid)))wp_send_json_error(['message'=>'Choose this WordPress site as the business shop before enabling shop suggestions.'],409);
   if($mode==='shop-on'){update_option(self::key($uid,'shop_on'),1,false);self::run($uid);}
   else delete_option(self::key($uid,'shop_on'));
  }elseif($mode==='shop-replace'){
   $data=self::read($uid);$key=$_POST['key']??'';
   if(!is_string($key)||$key===''||$key!==$data['shopReplacementKey']||($_POST['week']??'')!==$data['week'])
    wp_send_json_error(['message'=>'This shop suggestion changed. Reopen your weekly review.'],409);
   self::prepare_shop($uid,current_datetime(),$key);
  }elseif(in_array($mode,['story-on','story-off','tiktok-on','tiktok-off'],true)){
   if(!self::enabled($uid))wp_send_json_error(['message'=>'Start weekly preparation first.'],409);
   $option=strpos($mode,'story-')===0?'story_on':'tiktok_on';
   if(substr($mode,-3)==='-on')update_option(self::key($uid,$option),1,false);
   else delete_option(self::key($uid,$option));
   self::prepare_campaigns($uid,current_datetime());
  }elseif($mode==='skip'){
   $data=self::read($uid);$week=$_POST['week']??'';$key=$_POST['key']??'';
   if(!$data['enabled']||$data['week']!==$week||!is_string($key))wp_send_json_error(['message'=>'This review has changed. Reopen your weekly drafts.'],409);
   $items=$data['shop']?array_merge($data['items'],[$data['shop']]):$data['items'];
   $known=false;foreach($items as $item)foreach($item['drafts'] as $draft){if($key===(!empty($item['productId'])?'product:':'').$item['id'].'|'.$draft['platform'])$known=true;}
   if(!$known)wp_send_json_error(['message'=>'That draft is no longer in this review.'],409);
   $skipped=array_values(array_unique(array_merge($data['skipped'],[$key])));
   update_option(self::key($uid,'skip_'.$week),$skipped,false);
  }else wp_send_json_error(['message'=>'Choose a weekly draft action.'],400);
  wp_send_json_success(['weekly'=>self::read($uid)]);
 }
}
