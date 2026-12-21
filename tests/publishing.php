<?php
define('ABSPATH',__DIR__.'/');
require __DIR__.'/../includes/publishing.php';
function pubcheck($v){if(!$v)throw new RuntimeException('Publishing check failed');}
pubcheck(DTRMS_Publishing::delivery(['service'=>'instagram','type'=>'profile'])==='notification');
pubcheck(DTRMS_Publishing::delivery(['service'=>'facebook','type'=>'group'])==='notification');
pubcheck(DTRMS_Publishing::delivery(['service'=>'instagram','type'=>'business'])==='automatic');
pubcheck(DTRMS_Publishing::delivery(['service'=>'instagram','metadata'=>['defaultToReminders'=>true]])==='notification');
pubcheck(DTRMS_Publishing::delivery(['service'=>'tiktok'])==='automatic');
pubcheck(DTRMS_Publishing::delivery(['service'=>'tiktok','metadata'=>['defaultToReminders'=>true]])==='notification');
pubcheck(DTRMS_Publishing::matches('Short video idea','instagram'));
pubcheck(DTRMS_Publishing::matches('TikTok video','tiktok'));
pubcheck(DTRMS_Publishing::matches('Facebook post','facebook'));
pubcheck(!DTRMS_Publishing::matches('Instagram post','facebook'));
pubcheck(DTRMS_Publishing::matches('Instagram / Facebook Story','facebook'));
pubcheck(DTRMS_Publishing::matches('Instagram / Facebook Story','instagram'));
pubcheck(!DTRMS_Publishing::matches('Instagram / Facebook Story','tiktok'));
pubcheck(DTRMS_Publishing::story_channel(['service'=>'facebook','type'=>'page']));
pubcheck(DTRMS_Publishing::story_channel(['service'=>'instagram','type'=>'business']));
pubcheck(!DTRMS_Publishing::story_channel(['service'=>'facebook','type'=>'group']));
pubcheck(!DTRMS_Publishing::story_channel(['service'=>'instagram','type'=>'profile']));
pubcheck(!DTRMS_Publishing::story_channel(['service'=>'instagram','type'=>'business','metadata'=>['defaultToReminders'=>true]]));
echo "Publishing validation checks passed\n";

pubcheck(DTRMS_Publishing::status_label(['state'=>'queued','status'=>'sent','delivery'=>'notification','notificationStatus'=>'notified'])==='reminder');
pubcheck(DTRMS_Publishing::status_label(['state'=>'queued','status'=>'sent','delivery'=>'notification','notificationStatus'=>'markedAsPublished'])==='marked');
pubcheck(DTRMS_Publishing::status_label(['state'=>'queued','status'=>'sent','delivery'=>'automatic'])==='published');
pubcheck(DTRMS_Publishing::status_label(['state'=>'pending'])==='uncertain');

pubcheck(DTRMS_Publishing::caption_issue("**Facebook**\nHey fans!\nTikTok / Short Video (15 s storyboard)")!=='');
pubcheck(DTRMS_Publishing::caption_issue("FRAME 1 — Introduce\nShow a cleared clip.")!=='');
pubcheck(DTRMS_Publishing::caption_issue("The EP drops today.",'Before launch')!=='');
pubcheck(DTRMS_Publishing::caption_issue("Discover the EP on 5 January.",'Before launch')==='');

// Minimal WordPress option/index fixture: test atomic draft claims and legacy history without external services.
$GLOBALS['fixture_options']=[];$GLOBALS['fixture_user']=7;
function get_current_user_id(){return $GLOBALS['fixture_user'];}
function wp_json_encode($v){return json_encode($v);}
function add_option($key,$v,$deprecated='',$autoload=false){if(array_key_exists($key,$GLOBALS['fixture_options']))return false;$GLOBALS['fixture_options'][$key]=$v;return true;}
function get_option($key,$default=false){return $GLOBALS['fixture_options'][$key]??$default;}
function delete_option($key){unset($GLOBALS['fixture_options'][$key]);return true;}
class DTRMS_PublishingFixtureDB {
 public $options='options';public $last_error='';public $rows=[];
 function esc_like($s){return $s;}
 function prepare($sql,$prefix){return $sql;}
 function get_col($sql){return $this->rows;}
}
$wpdb=new DTRMS_PublishingFixtureDB();
$claim=new ReflectionMethod(DTRMS_Publishing::class,'claim_draft_attempt');$claim->setAccessible(true);
$first=$claim->invoke(null,'campaign','draft','instagram-a');pubcheck(is_string($first));
pubcheck($claim->invoke(null,'campaign','draft','instagram-b')===false);
$GLOBALS['fixture_user']=8;pubcheck(is_string($claim->invoke(null,'campaign','draft','instagram-b')));$GLOBALS['fixture_user']=7;
pubcheck(is_string($claim->invoke(null,'campaign','another-draft','instagram-b')));
delete_option($first);pubcheck(is_string($claim->invoke(null,'campaign','draft','instagram-b')));
$wpdb->rows=['legacy-index'];$GLOBALS['fixture_options']['legacy-index']=['campaign'=>'old','draft'=>'post','key'=>'legacy-receipt'];$GLOBALS['fixture_options']['legacy-receipt']=['state'=>'pending'];
pubcheck($claim->invoke(null,'old','post','new-channel')===false);
delete_option('legacy-receipt');pubcheck(is_string($claim->invoke(null,'old','post','new-channel')));
$wpdb->rows=array_fill(0,251,'legacy-index');pubcheck($claim->invoke(null,'limited','draft','channel')===false);
$wpdb->rows=[];$wpdb->last_error='fixture failure';pubcheck($claim->invoke(null,'db-error','draft','channel')===false);
$wpdb->last_error='';pubcheck(is_string($claim->invoke(null,'db-error','draft','channel')));
echo "Draft-wide publishing attempt checks passed\n";

$parse=new ReflectionMethod(DTRMS_Publishing::class,'slot_page');
if(PHP_VERSION_ID<80100)$parse->setAccessible(true);
$slot=['channelId'=>'fb','dueAt'=>'2027-05-01T12:00:00.000Z'];
$page=['posts'=>['edges'=>[['node'=>$slot+['text'=>'private']]],'pageInfo'=>['hasNextPage'=>true,'endCursor'=>'next']]];
pubcheck($parse->invoke(null,$page,['fb'],'')===['slots'=>[$slot],'cursor'=>'next']);
pubcheck($parse->invoke(null,$page,['ig'],'')===null);
pubcheck($parse->invoke(null,$page,['fb'],'next')===null);
pubcheck($parse->invoke(null,[],['fb'],'')===null);
$page['posts']['pageInfo']=['hasNextPage'=>false,'endCursor'=>null];
pubcheck($parse->invoke(null,$page,['fb'],'')===['slots'=>[$slot],'cursor'=>'']);
$page['posts']['edges'][0]['node']['dueAt']='tomorrow';
pubcheck($parse->invoke(null,$page,['fb'],'')===null);
echo "Buffer schedule page checks passed\n";

$counts=new ReflectionMethod(DTRMS_Publishing::class,'post_counts');
if(PHP_VERSION_ID<80100)$counts->setAccessible(true);
$metricPost=['status'=>'sent','metrics'=>[
 ['type'=>'clicks','value'=>12.0],['type'=>'impressions','value'=>123],
 ['type'=>'shares','value'=>0],['type'=>'comments','value'=>-1],
 ['type'=>'engagementRate','value'=>4],['type'=>'views','value'=>3.5],
 ['type'=>'reach','value'=>'40']
]];
pubcheck($counts->invoke(null,$metricPost)===['clicks'=>12,'impressions'=>123]);
pubcheck($counts->invoke(null,['status'=>'sent','metrics'=>[['type'=>'clicks','value'=>0.0],['type'=>'impressions','value'=>200]]])===['impressions'=>200]);
pubcheck($counts->invoke(null,['status'=>'sent','metrics'=>[['type'=>'impressions','value'=>200]]])===['impressions'=>200]);
$metricPost['status']='scheduled';
pubcheck($counts->invoke(null,$metricPost)===[]);
pubcheck($counts->invoke(null,['status'=>'sent','metrics'=>null])===[]);

function get_user_meta($uid,$key,$single){return $uid===7?'owner-key':($uid===8?'other-key':'');}
class DTRMS_Config {static function decrypt($key,$aad){return $key;}}
class WP_Error {function __construct($code,$message){}}
function is_wp_error($r){return $r instanceof WP_Error;}
function user_can($uid,$cap){return empty($GLOBALS['fixture_revoked'])&&$uid===7&&$cap===DTRMS_Access::CAP;}
function wp_clear_scheduled_hook($hook,$args){$GLOBALS['fixture_paused'][]=$args[0];}
function wp_cache_delete($key,$group){}
function update_option($key,$v,$autoload=false){$GLOBALS['fixture_options'][$key]=$v;}
function sanitize_text_field($v){return trim($v);}
function wp_remote_retrieve_response_code($r){return $r['code'];}
function wp_remote_retrieve_body($r){return $r['body'];}
function wp_remote_post($url,$args){
 $q=json_decode($args['body'],true)['query'];
 pubcheck($url==='https://api.buffer.com'&&$args['headers']['Authorization']==='Bearer owner-key'&&strpos($q,'query { post(')===0&&strpos($q,'mutation')===false);
 preg_match('/id: "([^"]+)"/',$q,$m);$GLOBALS['fixture_requests'][]=$m[1];
 if(!empty($GLOBALS['fixture_api_fails']))return new WP_Error('network','failed');
 $r=['id'=>$m[1],'channelId'=>'fb','status'=>'sent','sentAt'=>gmdate('c',time()-7200),'schedulingType'=>'automatic','metrics'=>[['type'=>'clicks','value'=>7],['type'=>'impressions','value'=>0]]];
 return ['code'=>200,'body'=>json_encode(['data'=>['post'=>$r]])];
}
$keyFor=new ReflectionMethod(DTRMS_Publishing::class,'receipt_key');$keyFor->setAccessible(true);
$rows=[];
$add=function($uid,$id,$status='sent',$delivery='automatic',$hours=2,$checked='')use(&$rows,$keyFor){
 $key=$keyFor->invoke(null,'c',$id,'fb',$uid);
 $index='dtrms_calendar_'.$uid.'_'.substr($key,10);
 $GLOBALS['fixture_options'][$index]=['key'=>$key,'campaign'=>'c','draft'=>$id,'channelId'=>'fb'];
 $GLOBALS['fixture_options'][$key]=['id'=>$id,'status'=>$status,'delivery'=>$delivery,'sentAt'=>gmdate('c',time()-$hours*3600),'dueAt'=>gmdate('c',time()-$hours*3600),'checkedAt'=>$checked,'bufferCounts'=>['clicks'=>2]];
 $rows[]=$index;
 return $key;
};
$k=$add(7,'first','scheduled');
$add(8,'other-user');$add(7,'notified','sent','notification');$add(7,'old','sent','automatic',744);$add(7,'future','scheduled','automatic',-2);$add(7,'recent-check','sent','automatic',2,gmdate('c'));
$add(7,'second');$add(7,'third');$add(7,'fourth');
$wpdb->rows=$rows;$GLOBALS['fixture_requests']=[];
DTRMS_Publishing::metrics_run(7);
pubcheck(!$GLOBALS['fixture_requests']);
add_option('dtrms_buffer_metrics_7',['last'=>'']);
DTRMS_Publishing::metrics_run(7);
pubcheck($GLOBALS['fixture_requests']===['first','second','third']);
pubcheck(get_option($k)['bufferCounts']===['clicks'=>7]&&get_option($k)['status']==='sent');
pubcheck(get_option('dtrms_buffer_metrics_7')['checked']===3);
DTRMS_Publishing::metrics_run(7);
pubcheck(count($GLOBALS['fixture_requests'])===3);
$GLOBALS['fixture_api_fails']=true;update_option('dtrms_buffer_metrics_7',['last'=>'']);
$four=$keyFor->invoke(null,'c','fourth','fb',7);
DTRMS_Publishing::metrics_run(7);
pubcheck(get_option('dtrms_buffer_metrics_7')['outcome']==='unavailable');
pubcheck(get_option($four)['bufferCounts']===['clicks'=>2]&&$GLOBALS['fixture_requests'][3]==='fourth');
$GLOBALS['fixture_revoked']=true;
DTRMS_Publishing::metrics_run(7);
pubcheck(!get_option('dtrms_buffer_metrics_7')&&end($GLOBALS['fixture_paused'])===7&&count($GLOBALS['fixture_requests'])===4);
echo "Daily Buffer figures: opt-in, account isolation, bounded reads, missing figures and pausing passed\n";
