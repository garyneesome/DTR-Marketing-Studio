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
require __DIR__.'/../includes/dex-weekly.php';
function campaign_week($id,$date,$type='Music release',$other=[]){return ['id'=>$id,'name'=>ucfirst($id),'date'=>$date,'type'=>$type]+$other;}
$workspace[7]=['campaigns'=>[
 campaign_week('first','2026-12-21','Radio show',['drafts'=>[['kind'=>'Facebook post','approved'=>true,'text'=>'Leave this alone']]]),
 campaign_week('second','2026-12-22','Music release'),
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
expect_week(!$events&&!DTRMS_Dex_Weekly::read(7)['enabled'],'Weekly queue must be opt-in.');
$q=action_week(['mode'=>'start']);
expect_week($events[7]===DTRMS_Dex_Weekly::HOOK&&$q['prepared']&&$q['week']==='2026-12-21','Start did not register a weekly preparation check.');
expect_week(array_column($q['items'],'id')===['first','second','third'],'Expected a bounded and sorted list from saved eligible campaigns.');
expect_week(array_column($q['items'][0]['drafts'],'platform')===['Instagram'],'Existing Facebook draft was duplicated.');
expect_week(array_column($q['items'][1]['drafts'],'platform')===['Facebook','Instagram'],'Missing pair of platform drafts.');
expect_week($source===$workspace&&!DTRMS_Dex_Weekly::read(8)['enabled'],'Preparing drafts must be private and leave the canonical workspace alone.');
action_week(['mode'=>'skip','week'=>'2026-12-14','key'=>'second|Facebook'],false,409);
action_week(['mode'=>'skip','week'=>$q['week'],'key'=>'third|TikTok'],false,409);
$skipped=action_week(['mode'=>'skip','week'=>$q['week'],'key'=>'second|Facebook']);
expect_week($skipped['skipped']===['second|Facebook'],'Skips were not persisted.');
DTRMS_Dex_Weekly::run(7);
expect_week($skipped===DTRMS_Dex_Weekly::read(7),'Rerunning the same week changed the queue.');
$q=action_week(['mode'=>'pause']);
expect_week(!$q['enabled']&&!isset($events[7])&&!$q['items'],'Pause should stop the worker and hide proposals.');
$q=action_week(['mode'=>'start']);
expect_week($q===$skipped,'Start must not recreate skipped drafts in the same week.');
$clock=$clock->modify('+7 days');
DTRMS_Dex_Weekly::run(7);
$q=DTRMS_Dex_Weekly::read(7);
expect_week(array_column($q['items'],'id')===['nextweek']&&!$q['skipped'],'A closed-Studio run did not roll to the next week.');
$roles[7]=false;DTRMS_Dex_Weekly::run(7);
expect_week(!DTRMS_Dex_Weekly::read(7)['enabled']&&!isset($events[7]),'Revoked access must stop future preparation.');
DTRMS_Dex_Weekly::delete_user(7);
expect_week(!$opts,'Account deletion must clear weekly review options.');
echo "Dex weekly staging: explicit opt-in, role and user isolation, bounded cron preparation, no overwrite, persistent skips, pause and next-week rollover passed\n";
