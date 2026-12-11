<?php
// WordPress-shaped fixture: exercise the real plugin entry point and save handler
// with legacy user metadata. No real database or external provider is contacted.
define('ABSPATH',__DIR__.'/');
$GLOBALS['writes']=0;$GLOBALS['uid']=7;
$GLOBALS['fixture_meta']=[
 7=>['_dtr_marketing_studio_v1'=>['revision'=>11,'campaigns'=>[['id'=>'release-old','name'=>'Existing EP','drafts'=>[['id'=>'post-old','kind'=>'Instagram post','approved'=>true,'text'=>'Original caption','imageId'=>str_repeat('a',64),'manualHandoffAt'=>'2026-12-01T10:00:00Z'],['id'=>'video-old','kind'=>'TikTok video','videoId'=>str_repeat('b',64),'audioId'=>str_repeat('c',64),'videoApproved'=>true]]]],'mediaFavourites'=>[['kind'=>'Logo','id'=>str_repeat('d',64)]]], '_dtrms_buffer_key'=>'legacy-encrypted-fixture'],
 8=>['_dtr_marketing_studio_v1'=>['revision'=>4,'campaigns'=>[['id'=>'other','name'=>'Other account']]]]
];
$GLOBALS['fixture_options']=['dtrms_media_schema'=>'1','dtrms_av_schema'=>'1','_dtrms_provider_config_v1'=>['DTRMS_GEMINI_KEY'=>'legacy-encrypted-fixture'],'dtrms_calendar_7_fixture'=>['key'=>'receipt-fixture'],'receipt-fixture'=>['state'=>'pending']];
function add_action($name,$cb,$priority=10,$args=1){}
function add_filter($name,$cb,$priority=10,$args=1){}
function current_user_can($cap){return $cap==='dtrms_use_studio';}
function check_ajax_referer($action,$field){if($action!=='dtrms_save'||$field!=='nonce')throw new RuntimeException('Wrong nonce contract');}
function get_current_user_id(){return $GLOBALS['uid'];}
function wp_cache_delete($key,$group=''){return true;}
class DTRMS_UpgradeDB {
 public $usermeta='fixture_usermeta';public $options='fixture_options';public $held=false;public $deny=false;
 function prepare($sql,$key){return $sql;}
 function get_var($sql){
  if(strpos($sql,'GET_LOCK')!==false){if($this->deny||$this->held)return '0';$this->held=true;return '1';}
  if(strpos($sql,'RELEASE_LOCK')!==false){$this->held=false;return '1';}
  throw new RuntimeException('Unexpected database call');
 }
}
$wpdb=new DTRMS_UpgradeDB();

function get_user_meta($uid,$key,$single=true){return $GLOBALS['fixture_meta'][$uid][$key]??'';}
function get_option($key,$default=false){return $GLOBALS['fixture_options'][$key]??$default;}
function wp_unslash($value){return is_string($value)?stripslashes($value):array_map('wp_unslash',$value);}
function wp_slash($value){return is_string($value)?addslashes($value):(is_array($value)?array_map('wp_slash',$value):$value);}
function wp_check_invalid_utf8($value){return $value;}
function update_user_meta($uid,$key,$value,$previous){
 if(get_user_meta($uid,$key,true)!==$previous)return false;
 $GLOBALS['fixture_meta'][$uid][$key]=wp_unslash_fixture($value);$GLOBALS['writes']++;return true;
}
function wp_unslash_fixture($value){return is_string($value)?stripslashes($value):(is_array($value)?array_map('wp_unslash_fixture',$value):$value);}
function add_user_meta($uid,$key,$value,$unique){if(isset($GLOBALS['fixture_meta'][$uid][$key]))return false;$GLOBALS['fixture_meta'][$uid][$key]=wp_unslash_fixture($value);$GLOBALS['writes']++;return true;}
class StudioSaveResult extends RuntimeException {public $data;public function __construct($data,$status){parent::__construct('', $status);$this->data=$data;}}
function wp_send_json_success($data){throw new StudioSaveResult($data,200);}
function wp_send_json_error($data,$status=400){throw new StudioSaveResult($data,$status);}
function check_upgrade($condition,$message){if(!$condition)throw new RuntimeException($message);}
$before=$GLOBALS['fixture_meta'];$options=$GLOBALS['fixture_options'];
require __DIR__.'/../dtr-marketing-studio.php';
check_upgrade(DTR_Marketing_Studio::META==='_dtr_marketing_studio_v1','Workspace storage key changed');
check_upgrade(DTRMS_Config::OPTION==='_dtrms_provider_config_v1','Provider configuration key changed');
check_upgrade(DTRMS_Publishing::KEY==='_dtrms_buffer_key','Buffer credential key changed');
check_upgrade($GLOBALS['fixture_meta']===$before&&$GLOBALS['fixture_options']===$options&&$GLOBALS['writes']===0,'Plugin bootstrap mutated saved data');
function save_fixture($state){
 $_POST=['state'=>wp_slash(json_encode($state)),'nonce'=>'fixture'];
 try{DTR_Marketing_Studio::save();throw new RuntimeException('No save response');}catch(StudioSaveResult $r){return [$r->getCode(),$r->data];}
}
$state=$before[7][DTR_Marketing_Studio::META];$state['campaigns'][0]['name']="Existing EP — updated";
$wpdb->deny=true;[$code,$data]=save_fixture($state);
check_upgrade($code===503&&$GLOBALS['writes']===0&&!$wpdb->held,'Busy workspace accepted save');
$wpdb->deny=false;

[$code,$data]=save_fixture($state);check_upgrade($code===200&&$data['revision']===12,'Existing workspace failed to save');
$expected=$state;$expected['revision']=12;
check_upgrade(get_user_meta(7,DTR_Marketing_Studio::META,true)===$expected,'Existing media references or publishing flags changed');
[$code,$data]=save_fixture($state);check_upgrade($code===200&&!empty($data['replayed'])&&$GLOBALS['writes']===1,'Lost response retry duplicated save');
$state['campaigns'][0]['name']='Stale conflicting edit';
[$code,$data]=save_fixture($state);check_upgrade($code===409&&get_user_meta(7,DTR_Marketing_Studio::META,true)===$expected,'Stale save overwrote data');
check_upgrade($GLOBALS['fixture_meta'][8]===$before[8]&&$GLOBALS['fixture_meta'][7]['_dtrms_buffer_key']===$before[7]['_dtrms_buffer_key']&&$GLOBALS['fixture_options']===$options,'Another account, credential or receipt changed');
check_upgrade(!$wpdb->held,'Workspace lock not released');
echo "Legacy workspace bootstrap, busy lock, save, replay and conflict preservation checks passed\n";
