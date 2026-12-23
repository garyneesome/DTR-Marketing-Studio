<?php
define('ABSPATH',__DIR__);
define('DAY_IN_SECONDS',86400);
final class DTRMS_Access {const CAP='dtrms_use_studio';}
final class DTR_Marketing_Studio {const META='state';}
final class DexWeeklyResponse extends RuntimeException {public $ok,$data,$http;function __construct($ok,$data,$http){$this->ok=$ok;$this->data=$data;$this->http=$http;}}
$opts=$events=$workspace=[];
$uid=7;$roles=[7=>true,8=>true];$nonce=true;
$clock=new DateTimeImmutable('2026-12-21 08:30',new DateTimeZone('Europe/London'));
function expect_week($condition,$message){if(!$condition)throw new RuntimeException($message);}
function get_option($key,$default=false){return $GLOBALS['opts'][$key]??$default;}
function update_option($key,$value,$auto=null){$GLOBALS['opts'][$key]=$value;return true;}
function delete_option($key){unset($GLOBALS['opts'][$key]);}
function wp_next_scheduled($hook,$args){return $GLOBALS['events'][$args[0]]??false;}
function wp_schedule_event($ts,$period,$hook,$args){$GLOBALS['events'][$args[0]]=$hook;return true;}
function wp_clear_scheduled_hook($hook,$args){unset($GLOBALS['events'][$args[0]]);}
function check_ajax_referer($action,$key){if(!$GLOBALS['nonce']||$action!=='dtrms_save'||$key!=='nonce')wp_send_json_error([],403);}
function get_current_user_id(){return $GLOBALS['uid'];}
function user_can($uid,$cap){return $cap===DTRMS_Access::CAP&&!empty($GLOBALS['roles'][$uid]);}
function get_user_meta($uid,$key,$single){return $GLOBALS['workspace'][$uid]??null;}
function current_datetime(){return $GLOBALS['clock'];}
function sanitize_text_field($s){return trim(strip_tags($s));}
function wp_date($format,$time,$tz){return (new DateTimeImmutable('@'.$time))->setTimezone($tz)->format($format);}
function wp_send_json_success($data){throw new DexWeeklyResponse(true,$data,200);}
function wp_send_json_error($data,$http=400){throw new DexWeeklyResponse(false,$data,$http);}
function action_week($post,$ok=true,$http=200){
 $_POST=$post;
 try{DTRMS_Dex_Weekly::update();}catch(DexWeeklyResponse $r){
  expect_week($r->ok===$ok&&$r->http===$http,'Unexpected weekly endpoint result.');
  return $r->data['weekly']??null;
 }
 throw new RuntimeException('Missing weekly endpoint result.');
}
function status_week($post=[],$ok=true,$http=200){
 $_POST=$post;
 try{DTRMS_Dex_Weekly::status();}catch(DexWeeklyResponse $r){
  expect_week($r->ok===$ok&&$r->http===$http,'Unexpected weekly status result.');
  return $r->data['weekly']??null;
 }
 throw new RuntimeException('Missing weekly status result.');
}
$shop_products=[];$shop_variations=[];$variation_reads=0;$shop_scan=0;$sale_ids=[];$sale_scan=0;
final class DexShopProduct {
 public $id,$name,$visibility='visible',$status='publish',$stock='instock',$password='',$type='simple',$purchasable=true,$created,$link,$saleEnd=null,$salePrice='12.50',$onSale=false,$children=[],$parent=0,$variationVisible=true,$quantity=null;
 function __construct($id,$name){$this->id=$id;$this->name=$name;$this->created=$GLOBALS['clock'];$this->link='https://shop.test/product/'.$id.'/';}
 function get_visible_children(){return $this->children;}
 function get_parent_id(){return $this->parent;}
 function variation_is_visible(){return $this->variationVisible;}
 function variation_is_active(){return true;}
 function managing_stock(){return $this->quantity!==null;}
 function get_stock_quantity(){return $this->quantity;}
 function get_id(){return $this->id;}
 function get_name(){return $this->name;}
 function get_status(){return $this->status;}
 function get_catalog_visibility(){return $this->visibility;}
 function get_stock_status(){return $this->stock;}
 function is_purchasable(){return $this->purchasable;}
 function is_type($type){return $type===$this->type;}
 function get_date_created(){return $this->created;}
 function get_permalink(){return $this->link;}
 function get_date_on_sale_to(){return $this->saleEnd;}
 function get_price(){return $this->salePrice;}
 function get_sale_price(){return $this->salePrice;}
 function is_on_sale(){return $this->onSale;}
}
function wc_get_products($args){$GLOBALS['shop_scan']++;expect_week($args['limit']===20&&$args['status']==='publish'&&$args['type']===['simple','variable'],'Shop scan is not bounded to supported published products.');return array_values($GLOBALS['shop_products']);}
function wc_get_product($id){
 if(isset($GLOBALS['shop_variations'][$id])){$GLOBALS['variation_reads']++;return $GLOBALS['shop_variations'][$id];}
 return $GLOBALS['shop_products'][$id]??false;
}
function get_posts($args){
 $GLOBALS['sale_scan']++;
 expect_week($args['post_type']==='product'&&$args['post_status']==='publish'&&$args['numberposts']===24&&($args['orderby']['sale_until']??'')==='ASC','Sale lookup must be bounded and earliest-ending first.');
 return $GLOBALS['sale_ids'];
}
function get_post($id){$p=wc_get_product($id);return $p?(object)['post_type'=>'product','post_status'=>$p->status,'post_password'=>$p->password]:null;}
function wp_parse_url($url){return parse_url($url);}
function home_url($path){return 'https://shop.test'.$path;}
require __DIR__.'/../includes/dex-weekly.php';
function campaign_week($id,$date,$type='Music release',$other=[]){return ['id'=>$id,'name'=>ucfirst($id),'date'=>$date,'type'=>$type]+$other;}
$workspace[7]=['campaigns'=>[
 campaign_week('first','2026-12-21','Radio show',['drafts'=>[['kind'=>'Facebook post','approved'=>true,'text'=>'Leave this alone']]]),
 campaign_week('second','2026-12-22','Music release',['identity'=>['name'=>'Subsurface Sound'],'link'=>'https://release.example/ep?track=2&source=studio','notes'=>'Do not announce the secret collaboration','audience'=>'Internal customer segment','budget'=>801]),
 campaign_week('shop','2026-12-23','Music release',['nativeProductId'=>17]),
 campaign_week('wrongtype','2026-12-23','Product'),
 campaign_week('invalid','2026-12-99','Event'),
 campaign_week('third','2026-12-24','Event'),
 campaign_week('fourth','2026-12-25','Podcast'),
 campaign_week('past','2026-12-20'),campaign_week('nextweek','2026-12-28'),
]];
$workspace[8]=['campaigns'=>[campaign_week('private','2026-12-22')]];
$source=$workspace;
$nonce=false;action_week(['mode'=>'start'],false,403);$nonce=true;
expect_week(!$events&&!status_week(['refresh'=>'1'])['enabled']&&!$opts,'Weekly queue must be opt-in.');
$q=action_week(['mode'=>'start']);
expect_week($events[7]===DTRMS_Dex_Weekly::HOOK&&$q['prepared']&&$q['week']==='2026-12-21','Start did not register a weekly preparation check.');
expect_week(array_column($q['items'],'id')===['first','second','third'],'Expected a bounded and sorted list from saved eligible campaigns.');
expect_week(array_column($q['items'][0]['drafts'],'platform')===['Instagram'],'Existing Facebook draft was duplicated.');
expect_week(array_column($q['items'][1]['drafts'],'platform')===['Facebook','Instagram'],'Missing pair of platform drafts.');
$releaseCopy=array_column($q['items'][1]['drafts'],'text','platform');
expect_week($releaseCopy['Facebook']==="Second lands on 22 December.\n\nRelease details:\nhttps://release.example/ep?track=2&source=studio\n\n— Subsurface Sound",'Factual release copy must preserve the exact public link and campaign identity.');
expect_week($releaseCopy['Instagram']==="Second lands on 22 December.\n\nSave the release date.\n\n— Subsurface Sound",'Instagram must omit the URL and avoid claiming there is a link in bio.');
foreach($releaseCopy as $copy)expect_week(strpos($copy,'secret collaboration')===false&&strpos($copy,'customer segment')===false&&strpos($copy,'801')===false,'Private campaign inputs leaked into a caption.');
expect_week(strpos($q['items'][0]['drafts'][0]['text'],'Tune in for First on 21 December.')===0&&strpos($q['items'][2]['drafts'][1]['text'],'someone you’d bring')!==false,'Campaign formats are not using distinct copy.');
expect_week($source===$workspace&&!DTRMS_Dex_Weekly::read(8)['enabled'],'Preparing drafts must be private and leave the canonical workspace alone.');
action_week(['mode'=>'skip','week'=>'2026-12-14','key'=>'second|Facebook'],false,409);
action_week(['mode'=>'skip','week'=>$q['week'],'key'=>'third|TikTok'],false,409);
$skipped=action_week(['mode'=>'skip','week'=>$q['week'],'key'=>'second|Facebook']);
expect_week($skipped['skipped']===['second|Facebook'],'Skips were not persisted.');
DTRMS_Dex_Weekly::run(7);
expect_week($skipped===DTRMS_Dex_Weekly::read(7),'Rerunning with the same campaigns changed the queue.');
$workspace[7]['campaigns'][1]['name']='Renamed second';
$workspace[7]['campaigns'][1]['link']='https://release.example/updated';
$workspace[7]['campaigns'][]=campaign_week('late-add','2026-12-22','Event');
$refreshFixture=$workspace;$beforeRefresh=$opts;$sameSchedule=$events;
$nonce=false;status_week(['refresh'=>'1'],false,403);$nonce=true;
expect_week(status_week()===$skipped&&$opts===$beforeRefresh,'Plain status or a bad nonce refreshed the queue.');
$refreshed=status_week(['refresh'=>'1']);
expect_week(array_column($refreshed['items'],'id')===['first','late-add','second'],'Opening review did not include the late-added campaign.');
expect_week($refreshed['items'][2]['name']==='Renamed second'&&strpos($refreshed['items'][2]['drafts'][0]['text'],'Renamed second')!==false,'Opening review used stale wording.');
expect_week(strpos($refreshed['items'][2]['drafts'][0]['text'],'https://release.example/updated')!==false&&strpos($refreshed['items'][2]['drafts'][0]['text'],'track=2')===false,'Review kept a stale destination.');
foreach(['','/relative','//somewhere.example','https://example.org/has a space','https://example.org\\@other.example','https://name:password@example.org','javascript:alert(1)','file:///tmp/file'] as $invalid){
 $workspace[7]['campaigns'][1]['link']=$invalid;
 $copy=status_week(['refresh'=>'1'])['items'][2]['drafts'][0]['text'];
 expect_week($copy==="Renamed second lands on 22 December.\n\nSave the release date.\n\n— Subsurface Sound",'Missing or malformed link did not fall back to standalone text.');
}
$workspace=$refreshFixture;
expect_week(status_week(['refresh'=>'1'])===$refreshed,'Restoring the link did not restore the proposal.');
expect_week($refreshed['skipped']===$skipped['skipped']&&$workspace===$refreshFixture&&$events===$sameSchedule,'Review refresh changed skips, saved drafts or schedule.');
$workspace[7]['campaigns'][1]['date']='2026-12-29';
array_pop($workspace[7]['campaigns']); // Late campaign cancelled; the renamed campaign is rescheduled outside the window.
$updatedFixture=$workspace;$clock=$clock->modify('+1 day');
DTRMS_Dex_Weekly::run(7);
expect_week(array_column(DTRMS_Dex_Weekly::read(7)['items'],'id')===['third','fourth','nextweek']&&$workspace===$updatedFixture,'Closed-Studio run did not remove stale suggestions while preserving saved work.');
$clock=$clock->modify('-1 day');$workspace=$source;
expect_week(status_week(['refresh'=>'1'])===$skipped,'Refreshing the restored campaigns lost the weekly skip.');
$q=action_week(['mode'=>'pause']);
expect_week(!$q['enabled']&&!isset($events[7])&&!$q['items'],'Pause should stop the worker and hide proposals.');
$q=action_week(['mode'=>'start']);
expect_week($q===$skipped,'Start must not recreate skipped drafts in the same week.');
$clock=$clock->modify('+7 days');
DTRMS_Dex_Weekly::run(7);
$q=DTRMS_Dex_Weekly::read(7);
expect_week(array_column($q['items'],'id')===['nextweek']&&!$q['skipped'],'A closed-Studio run did not roll to the next week.');
expect_week($sale_scan===0&&$shop_scan===0&&$q['shopAvailable']&&!$q['shopEnabled']&&!$q['shop'],'WooCommerce scan must be separately opt-in.');
$shop_products=[
 11=>new DexShopProduct(11,'Hidden'),12=>new DexShopProduct(12,'Secret'),13=>new DexShopProduct(13,'Sold out'),14=>new DexShopProduct(14,'Private launch'),
 15=>new DexShopProduct(15,'Backorders only'),16=>new DexShopProduct(16,'Old listing'),17=>new DexShopProduct(17,'Already promoted'),
 18=>new DexShopProduct(18,'External link'),19=>new DexShopProduct(19,'Unavailable'),20=>new DexShopProduct(20,'No variants verified'),21=>new DexShopProduct(21,'Search only'),
 22=>new DexShopProduct(22,'New vinyl'),23=>new DexShopProduct(23,'New cap'),
];
$shop_products[11]->visibility='hidden';$shop_products[12]->password='private';$shop_products[13]->stock='outofstock';
$shop_products[14]->status='private';$shop_products[15]->stock='onbackorder';$shop_products[16]->created=$clock->modify('-15 days');
$shop_products[18]->link='https://external.test/listing';$shop_products[19]->purchasable=false;$shop_products[20]->type='variable';$shop_products[21]->visibility='search';
$q=action_week(['mode'=>'shop-on']);
expect_week($shop_scan===1&&$q['shopEnabled']&&$q['shop']['productId']===22&&count($q['shop']['drafts'])===2,'Only one new, public, purchasable and in-stock product should appear.');
expect_week($q['shop']['link']===$shop_products[22]->link&&strpos($q['shop']['drafts'][0]['text'],$shop_products[22]->link)!==false,'Facebook copy did not use the confirmed store link.');
expect_week(strpos($q['shop']['drafts'][1]['text'],'https://')===false&&$source===$workspace&&!DTRMS_Dex_Weekly::read(8)['shopEnabled'],'Shop preparation leaked, changed a campaign, or copied a raw link into Instagram.');
action_week(['mode'=>'skip','week'=>$q['week'],'key'=>'shop-22|Instagram'],false,409);
$q=action_week(['mode'=>'skip','week'=>$q['week'],'key'=>'product:shop-22|Instagram']);
expect_week($q['skipped']===['product:shop-22|Instagram'],'Shop skip not persisted.');
$shop_products[22]->stock='outofstock';
expect_week(!DTRMS_Dex_Weekly::read(7)['shop'],'Stock was not rechecked on review.');
$shop_products[22]->stock='instock';$shop_products[22]->link='https://shop.test/new-link/';
expect_week(!DTRMS_Dex_Weekly::read(7)['shop'],'Changed link should invalidate the cached suggestion.');
$shop_products[22]->link='https://shop.test/product/22/';
$workspace[7]['campaigns'][]=campaign_week('manual-match','2026-12-28','Merchandise',['link'=>$shop_products[22]->link]);
expect_week(!DTRMS_Dex_Weekly::read(7)['shop'],'A manually saved campaign using the same URL must block a duplicate.');
array_pop($workspace[7]['campaigns']);
$q=action_week(['mode'=>'shop-off']);
expect_week(!$q['shopEnabled']&&!$q['shop'],'Shop toggle did not disable suggestions independently.');
$q=action_week(['mode'=>'shop-on']);
expect_week($q['shop']['productId']===22&&$q['skipped']===['product:shop-22|Instagram']&&$shop_scan===1,'Re-enabling must preserve the weekly limit and skips.');
expect_week(status_week(['refresh'=>'1'])===$q&&$shop_scan===1,'Review refresh rotated the pinned shop suggestion.');
$sameWeek=$clock;$clock=$clock->modify('+7 days');
foreach([11,13,16,22,23] as $id){
 $shop_products[$id]->saleEnd=$clock->modify('+2 days');$shop_products[$id]->onSale=true;
}
$shop_products[22]->saleEnd=$clock->modify('+8 days');
$shop_products[23]->saleEnd=$clock->modify('+3 days');
$sale_ids=[11,13,22,16,23];
DTRMS_Dex_Weekly::run(7);$q=DTRMS_Dex_Weekly::read(7);
expect_week($sale_scan===2&&$shop_scan===1&&$q['shop']['productId']===16&&$q['shop']['reason']==='sale'&&$q['shop']['saleEndsOn']===$clock->modify('+2 days')->format('Y-m-d'),'An older eligible sale should beat the recent fallback; hidden, sold out and distant sales should not qualify.');
expect_week(!isset($q['shop']['salePrice'])&&strpos($q['shop']['drafts'][0]['text'],'12.50')===false,'Copied sale prices or deadline into public caption.');
$shop_products[16]->salePrice='11.50';
expect_week(!DTRMS_Dex_Weekly::read(7)['shop'],'A price change must invalidate the saved suggestion.');
$shop_products[16]->salePrice='12.50';$clock=$clock->modify('+2 days');
expect_week(!DTRMS_Dex_Weekly::read(7)['shop'],'A sale that reached its end time must no longer be offered.');
$clock=$sameWeek->modify('+14 days');
$sale_ids=[];$shop_products=[];
foreach([30=>'No option in stock',31=>'New with options'] as $id=>$name){
 $shop_products[$id]=new DexShopProduct($id,$name);$shop_products[$id]->type='variable';
}
foreach([101=>30,102=>30,103=>30,104=>31,105=>31,106=>31,107=>31] as $id=>$parent){
 $v=$shop_variations[$id]=new DexShopProduct($id,'Option');
 $v->type='variation';$v->parent=$parent;$shop_products[$parent]->children[]=$id;
}
$shop_variations[101]->stock='onbackorder';
$shop_variations[102]->variationVisible=false;
$shop_variations[103]->purchasable=false;
$shop_variations[104]->status='private';
$shop_variations[105]->parent=30;
$shop_variations[106]->quantity=0;
$shop_variations[107]->quantity=1;
// A large listing cannot make the weekly pass load hundreds of variations.
$shop_products[30]->children=array_merge($shop_products[30]->children,array_fill(0,50,101));
DTRMS_Dex_Weekly::run(7);$q=DTRMS_Dex_Weekly::read(7);
expect_week($q['shop']['productId']===31&&$q['shop']['hasOptions']===true&&$q['shop']['reason']==='new','Expected one purchasable in-stock option for a newly listed variable product.');
expect_week($variation_reads===32,'Variation lookups must be bounded and stop upon finding a verified option.');
expect_week(strpos($q['shop']['drafts'][0]['text'],$shop_products[31]->link)!==false&&strpos($q['shop']['drafts'][0]['text'],'12.50')===false,'A variable listing must use the parent link without a price.');
$shop_variations[107]->stock='onbackorder';
expect_week(!DTRMS_Dex_Weekly::read(7)['shop'],'The last option selling out must disqualify the pinned recommendation despite stale parent stock.');
$shop_variations[106]->quantity=2;
expect_week(DTRMS_Dex_Weekly::read(7)['shop']['productId']===31,'A different purchasable option should keep the parent recommendation valid.');
$shop_products[31]->visibility='hidden';
expect_week(!DTRMS_Dex_Weekly::read(7)['shop'],'Hidden variable listings must not be promoted implicitly.');
$q=DTRMS_Dex_Weekly::read(7);
expect_week($q['shopReplacementKey']==='shop-31','An unavailable recommendation must offer a replacement.');
$replace=['mode'=>'shop-replace','week'=>$q['week'],'key'=>$q['shopReplacementKey']];
action_week(array_merge($replace,['week'=>'2020-01-01']),false,409);
action_week(array_merge($replace,['key'=>'shop-30']),false,409);
$q=action_week($replace);
expect_week(!$q['shop']&&$q['shopReplacementKey']==='shop-31','No match should retain the pin for a later retry.');
$shop_products[31]->visibility='visible';
action_week($replace,false,409); // Product recovered since the screen was opened.
$shop_products[31]->visibility='hidden';
$workspace[7]['campaigns'][]=campaign_week('used-product','2026-12-28','Merchandise',['nativeProductId'=>31]);
expect_week(DTRMS_Dex_Weekly::read(7)['shopReplacementKey']==='','An already used shop suggestion should not rotate.');
array_pop($workspace[7]['campaigns']);
$shop_products[32]=new DexShopProduct(32,'Replacement cap');
$before=$workspace;$scheduled=$events;
$q=action_week($replace);
expect_week($q['shop']['productId']===32&&$q['shopReplacementKey']===''&&$workspace===$before&&$events===$scheduled,'A successful replacement must pin another product without saving or scheduling anything.');
action_week($replace,false,409);
$clock=$sameWeek;
$uid=8;$workspace[8]=['campaigns'=>[
 campaign_week('with-story','2026-12-28','Radio show',['drafts'=>[['kind'=>DTRMS_Dex_Weekly::STORY,'approved'=>true,'text'=>'Do not replace this Story']]]),
 campaign_week('new-story','2026-12-29','Event'),
]];$storyFixture=$workspace;
action_week(['mode'=>'story-on'],false,409);
$q=action_week(['mode'=>'start']);$scheduled=$events;
expect_week(!$q['storyEnabled']&&array_column($q['items'][1]['drafts'],'platform')===['Facebook','Instagram'],'Stories must be off by default.');
$nonce=false;action_week(['mode'=>'story-on'],false,403);$nonce=true;
$q=action_week(['mode'=>'story-on']);
expect_week($q['storyEnabled']&&array_column($q['items'][0]['drafts'],'platform')===['Facebook','Instagram'],'The saved Story was duplicated.');
expect_week(array_column($q['items'][1]['drafts'],'platform')===['Facebook','Instagram','Story']&&strpos($q['items'][1]['drafts'][2]['text'],'29 December')!==false,'Missing short, dated Story wording.');
$q=action_week(['mode'=>'skip','week'=>$q['week'],'key'=>'new-story|Story']);
expect_week($q['skipped']===['new-story|Story'],'A Story cannot be skipped independently.');
$q=action_week(['mode'=>'story-off']);
expect_week(!$q['storyEnabled']&&array_column($q['items'][1]['drafts'],'platform')===['Facebook','Instagram'],'Disabling Stories removed feed drafts or kept a Story suggestion.');
$q=action_week(['mode'=>'story-on']);
expect_week($q['skipped']===['new-story|Story']&&$storyFixture===$workspace&&$events===$scheduled,'Story preferences changed weekly skips, saved drafts or the schedule.');
expect_week(!$q['tiktokEnabled'],'TikTok must be off by default.');
$workspace[8]['campaigns'][0]['drafts'][]=['kind'=>DTRMS_Dex_Weekly::TIKTOK,'text'=>'Saved video plan','videoCaption'=>'Saved TikTok wording','approved'=>false];
$tiktokFixture=$workspace;
$q=action_week(['mode'=>'tiktok-on']);
expect_week($q['tiktokEnabled']&&$q['storyEnabled'],'TikTok changed the Story setting.');
expect_week(array_column($q['items'][0]['drafts'],'platform')===['Facebook','Instagram'],'An existing TikTok draft was duplicated.');
expect_week(array_column($q['items'][1]['drafts'],'platform')===['Facebook','Instagram','Story','TikTok']&&strpos($q['items'][1]['drafts'][3]['text'],'Join us for New-story')!==false,'Missing a public TikTok caption.');
$q=action_week(['mode'=>'skip','week'=>$q['week'],'key'=>'new-story|TikTok']);
expect_week($q['skipped']===['new-story|Story','new-story|TikTok'],'TikTok can be skipped without dropping Stories.');
$q=action_week(['mode'=>'tiktok-off']);
expect_week(!$q['tiktokEnabled']&&array_column($q['items'][1]['drafts'],'platform')===['Facebook','Instagram','Story']&&$workspace===$tiktokFixture,'Turning TikTok suggestions off changed other formats or saved drafts.');
action_week(['mode'=>'tiktok-on']);action_week(['mode'=>'pause']);$q=action_week(['mode'=>'start']);
expect_week($q['storyEnabled']&&$q['tiktokEnabled']&&$q['skipped']===['new-story|Story','new-story|TikTok'],'Pausing lost an optional format setting or weekly skip.');
DTRMS_Dex_Weekly::delete_user(8);
$uid=7;
$roles[7]=false;DTRMS_Dex_Weekly::run(7);
expect_week(!DTRMS_Dex_Weekly::read(7)['enabled']&&!isset($events[7]),'Revoked access must stop future preparation.');
DTRMS_Dex_Weekly::delete_user(7);
expect_week(!$opts,'Account deletion must clear weekly review options.');
echo "Dex weekly staging: explicit opt-in, role and user isolation, bounded cron preparation, no overwrite, persistent skips, pause and next-week rollover passed\n";

// New business types must not see old DTR campaigns or staging's WooCommerce catalogue in unattended suggestions.
$roles[7]=true;$uid=7;$clock=$sameWeek;
$workspace[7]=['brand'=>'Riverside Café','businessProfile'=>['id'=>'coffee','label'=>'Coffee shop'],'sourceWebsite'=>'https://external-cafe.test/','campaigns'=>[
 campaign_week('old-release','2026-12-28','Music release',['businessType'=>'Dark Trooper Recordings','identity'=>['name'=>'Dark Trooper Recordings']]),
 campaign_week('cafe-menu','2026-12-29','Menu highlight',['businessType'=>'Coffee shop','identity'=>['name'=>'Riverside Café']]),
 campaign_week('other-cafe','2026-12-29','Menu highlight',['businessType'=>'Coffee shop','identity'=>['name'=>'Another Café']])
]];
$before=$workspace;$q=action_week(['mode'=>'start']);
expect_week(!$q['shopAvailable']&&!$q['shopEnabled']&&array_column($q['items'],'id')===['cafe-menu'],'Wrong business or local staging shop suggested');
expect_week(stripos($q['items'][0]['drafts'][0]['text'],'Discover')!==false,'Missing sector-appropriate draft');
action_week(['mode'=>'shop-on'],false,409);
expect_week($workspace===$before,'Weekly business scope changed saved workspace');
$workspace[7]['sourceWebsite']='https://shop.test/';
expect_week(DTRMS_Dex_Weekly::read(7)['shopAvailable']===true,'Matching local shop unavailable');
$workspace[7]['sourceWebsite']='https://shop.test/other/';
expect_week(DTRMS_Dex_Weekly::read(7)['shopAvailable']===false,'Unrelated subdirectory allowed');
require_once __DIR__.'/../includes/dex.php';
$opts[DTRMS_Dex::key(7)]=['mode'=>'weekly','next'=>'','items'=>[]];DTRMS_Dex::run(7);
$background=DTRMS_Dex::read(7);
expect_week(array_column($background['items'],'id')===['cafe-menu']&&strpos($background['items'][0]['social']['Instagram'],'#IndependentMusic')===false,'Background Dex returned wrong sector');
$workspace[7]['businessProfile']=['id'=>'dtr'];$workspace[7]['brand']='Dark Trooper Recordings';
expect_week(!DTRMS_Dex::read(7)['items']&&!DTRMS_Dex_Weekly::read(7)['items'],'Old cached suggestions survived sector change');
echo "Business scope: local shop gating, weekly and background campaign isolation passed\n";


// Music is a content type, not a shared business: Mike's DTR and an
// independent recording studio must never share unattended suggestions.
$workspace[7]['campaigns']=[
 campaign_week('dtr-release','2026-12-28','Music release',['businessType'=>'Dark Trooper Recordings','businessBrand'=>'Dark Trooper Recordings','identity'=>['name'=>'DJ alias']]),
 campaign_week('legacy-dtr','2026-12-28','Music release',['businessType'=>'Dark Trooper Recordings','identity'=>['name'=>'Earlier DJ alias']]),
 campaign_week('indigo-release','2026-12-29','Music release',['businessType'=>'Recording studio','businessBrand'=>'Indigo Recording','identity'=>['name'=>'Other artist alias']]),
 campaign_week('other-studio','2026-12-29','Music release',['businessType'=>'Recording studio','businessBrand'=>'Other Studio']),
 campaign_week('legacy-indie','2026-12-29','Music release',['identity'=>['name'=>'Indigo Recording']]),
 campaign_week('unknown-legacy','2026-12-29','Music release')
];
expect_week(array_column(DTRMS_Business_Scope::current_campaigns(7),'id')===['dtr-release','legacy-dtr'],'DTR scope leaked independent music campaigns');
DTRMS_Dex::run(7,true);
expect_week(array_column(DTRMS_Dex::read(7)['items'],'id')===['dtr-release','legacy-dtr'],'Background DTR suggestions contained another studio');
DTRMS_Dex_Weekly::run(7);
expect_week(array_column(DTRMS_Dex_Weekly::read(7)['items'],'id')===['dtr-release','legacy-dtr'],'Weekly DTR suggestions contained another studio');
$workspace[7]['businessProfile']=['id'=>'music'];$workspace[7]['brand']='Indigo Recording';
expect_week(!DTRMS_Dex::read(7)['items']&&!DTRMS_Dex_Weekly::read(7)['items'],'Old DTR suggestions survived a switch');
expect_week(array_column(DTRMS_Business_Scope::current_campaigns(7),'id')===['indigo-release','legacy-indie'],'Independent studio scope leaked DTR or other studios');
DTRMS_Dex::run(7,true);
expect_week(array_column(DTRMS_Dex::read(7)['items'],'id')===['indigo-release','legacy-indie'],'Independent background suggestions contained another brand');
DTRMS_Dex_Weekly::run(7);
expect_week(array_column(DTRMS_Dex_Weekly::read(7)['items'],'id')===['indigo-release','legacy-indie'],'Weekly independent studio suggestions contained another brand');
echo "Separate music business campaign filtering passed\n";

// Both unattended planners use the same saved-sector public actions and do not
// claim availability or assume a social account's bio has been configured.
foreach ([
 ['Hair & beauty','Appointments','Enquire about an appointment.'],
 ['Coffee shop','Menu highlight','Ask us about the menu or visiting.'],
 ['Property & real estate','Valuation service','Enquire about a valuation.'],
 ['Local shops','New arrivals','Ask us about the range.'],
 ['Online shop','Restock','Ask us about the product.'],
 ['Restaurant','Takeaway promotion','Enquire about takeaway orders.'],
 ['Pub & bar','Quiz night','Ask us about the event.'],
 ['Local services','Service promotion','Enquire about this service.'],
 ['Garden centre','Announcement','Get in touch to find out more.'],
 ['Recording studio','Other','Enquire about a studio session.'],
 ['Recording studio','Recording session','Enquire about a studio session.'],
 ['Recording studio','Studio hire','Enquire about studio hire.'],
 ['Recording studio','Mixing & mastering','Enquire about a mixing or mastering quote.'],
 ['Recording studio','Production workshop','Ask us about the production workshop.']
] as $fixture){
 [$sector,$type,$action]=$fixture;
 $campaign=['businessType'=>$sector,'type'=>$type,'link'=>'https://example.test/details/'];
 $copy=DTRMS_Business_Scope::sector_copy($campaign,'Test promotion');
 expect_week(strpos($copy['Facebook'],$campaign['link'])!==false,'Missing verified Facebook link for '.$sector);
 foreach(['Instagram','Story','TikTok'] as $platform)expect_week(strpos($copy[$platform],$action)!==false&&strpos($copy[$platform],'https://')===false,'Incorrect social action for '.$sector);
 $campaign['link']='https://user:pass@example.test/private';
 expect_week(strpos(DTRMS_Business_Scope::sector_copy($campaign,'Test promotion')['Facebook'],$action)!==false,'Private URL not replaced by enquiry for '.$sector);
}
expect_week(DTRMS_Business_Scope::sector_copy(['businessType'=>'Dark Trooper Recordings','type'=>'Music release'],'Test')===null,'DTR music copy changed');
$custom=['businessType'=>'Garden centre','businessBrand'=>'Garden brand','type'=>'Plants promotion','customBusiness'=>['id'=>'custom','label'=>'Garden centre','customSettings'=>['goal'=>'Visits','offers'=>['Plants'],'customers'=>['Local gardeners']]]];
expect_week(strpos(DTRMS_Business_Scope::sector_copy($custom,'Test')['Instagram'],'Plan a visit.')!==false,'Custom CTA did not follow saved goal');
expect_week(DTRMS_Business_Scope::campaign(['brand'=>'Garden brand','businessProfile'=>['id'=>'custom','label'=>'Garden centre']],$custom),'Custom campaign did not match its business');
expect_week(!DTRMS_Business_Scope::campaign(['brand'=>'Garden brand','businessProfile'=>['id'=>'coffee','label'=>'Coffee shop']],$custom),'Custom campaign leaked into another business');

echo "All industry-specific background caption actions passed\n";
