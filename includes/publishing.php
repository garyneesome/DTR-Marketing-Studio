<?php
if (!defined('ABSPATH')) exit;
require_once __DIR__.'/access.php';
final class DTRMS_Publishing {
    const KEY='_dtrms_buffer_key';
    const METRICS_HOOK='dtrms_buffer_daily_figures';
    const AAD='DTRMS_BUFFER_KEY';
    public static function caption_issue($text,$phase='') {
        if(!is_string($text)||trim($text)==='')return 'Enter the public wording.';
        if(preg_match('~(?:\*\*|__|```|^\s*#{1,6}\s|</?[a-z][^>]*>)~im',$text))return 'Remove formatting or AI headings from the public caption.';
        if(preg_match('~^\s*(?:[-*]\s*)?(?:(?:facebook|instagram|tiktok(?:\s*/\s*short video)?|short video|general promotion|story(?:board)?|video script|caption|post wording|image prompt|visual prompt|prompt|creative brief|call to action|hashtags|hook|preview|end frame)(?:\s+(?:post|caption|storyboard|video|script))?\s*(?::|$|\(|—)|frame\s+\d+\b|\d+\s*[–—-]\s*\d+\s*(?:s\b|sec(?:onds?)?\b))~imu',$text)||preg_match('~\b(?:storyboard|text overlay|camera angle|voiceover|shot list|image prompt|link sticker)\s*:|\b(?:add|insert|show|use)\s+(?:a |your |the )?(?:cleared clip|link sticker|camera shot|text overlay)\b~i',$text))return 'Remove planning instructions or platform headings before publishing.';
        if($phase==='Before launch'&&preg_match('~\b(?:out now|available now|drops today|released today|launches today|stream now|listen now|buy now|is now available)\b~i',$text))return 'Check the release timing: this caption claims current availability.';
        if($phase==='Launch day / available now'&&preg_match('~\b(?:coming soon|drops tomorrow|coming tomorrow|not yet released)\b~i',$text))return 'Check the release timing: this caption says the release is still to come.';
        return '';
    }
    private static function guard() {
        if (!DTRMS_Access::allowed()) wp_send_json_error(['message'=>'Access denied.'],403);
        check_ajax_referer('dtrms_save','nonce');
        if (!is_ssl()) wp_send_json_error(['message'=>'Secure HTTPS is required for publishing.']);
    }
    private static function input($k) {return isset($_POST[$k])&&is_string($_POST[$k])?trim(wp_unslash($_POST[$k])):'';}
    // Browser multipart form serialization changes LF to CRLF. Compare the
    // actual wording and paragraph structure, not platform newline encoding.
    private static function canonical_caption($text) {
        return is_string($text)?trim(str_replace(["\r\n","\r"],"\n",$text)):'';
    }
    private static function caption_hash($text) {
        return hash('sha256',self::canonical_caption($text));
    }
    private static function key($uid=null) {return DTRMS_Config::decrypt(get_user_meta($uid??get_current_user_id(),self::KEY,true),self::AAD);}
    public static function settings() {
        self::guard();
        $key=self::input('key');$checked=null;
        if (self::input('disconnect')==='yes') {self::metrics_pause(get_current_user_id());delete_user_meta(get_current_user_id(),self::KEY);}
        elseif ($key!=='') {
            if (strlen($key)>512||preg_match('/[\s\x00-\x1f]/',$key)||self::input('free')!=='yes') wp_send_json_error(['message'=>'Enter the API key and confirm that you are using the free plan.']);
            if(self::input('verify')==='yes'){
                $result=self::graph(self::ORGANIZATIONS,[],null,$key);
                if(is_wp_error($result))wp_send_json_error(['message'=>$result->get_error_message().' Your previous key was not changed.']);
                $checked=$result['account']['organizations']??null;
                if(!is_array($checked))wp_send_json_error(['message'=>'Buffer did not return workspaces. Your previous key was not changed.']);
            }
            $encrypted=DTRMS_Config::encrypt($key,self::AAD);
            if (!$encrypted) wp_send_json_error(['message'=>'Secure key storage is unavailable. Check OpenSSL.']);
            update_user_meta(get_current_user_id(),self::KEY,$encrypted);
        }
        wp_send_json_success(['connected'=>self::key()!=='']+($checked!==null?['organizations'=>$checked]:[]));
    }
    private const ORGANIZATIONS='query { account { organizations { id name } } }';
    private static function graph($query,$variables=[],$status_query=null,$candidate=null,$timeout=20) {
        $key=$candidate??self::key();
        if (!$key) return new WP_Error('rejected','Connect your Buffer account first.');
        $r=wp_remote_post('https://api.buffer.com',['timeout'=>$timeout,'redirection'=>0,'headers'=>['Authorization'=>'Bearer '.$key,'Content-Type'=>'application/json'],'body'=>wp_json_encode(['query'=>$query,'variables'=>(object)$variables]),'limit_response_size'=>524288]);
        if (is_wp_error($r)) return new WP_Error('unknown','Buffer did not return a response. Check Buffer before attempting the same action again.');
        $code=wp_remote_retrieve_response_code($r);$data=json_decode(wp_remote_retrieve_body($r),true);
        if ($code!==200||!is_array($data)||!empty($data['errors'])||!isset($data['data'])) {
            // A missing response or execution error is NOT proof that a mutation failed.
            $errors=is_array($data['errors']??null)?$data['errors']:[];
            $known=['UNAUTHORIZED','FORBIDDEN','RATE_LIMIT_EXCEEDED','GRAPHQL_VALIDATION_FAILED','GRAPHQL_PARSE_FAILED'];
            $rejected=in_array($code,[401,403,429],true)&&empty($data['data']);
            if($errors&&!isset($data['data']['createPost'])){
                $all=true;
                foreach($errors as $error)if(!is_array($error)||!empty($error['path'])||!in_array($error['extensions']['code']??'',$known,true)){$all=false;break;}
                $rejected=$rejected||$all;
            }
            $reason=$errors[0]['extensions']['code']??'';
            if($status_query!==null&&in_array($code,[200,400],true)&&($reason==='GRAPHQL_VALIDATION_FAILED'||in_array($errors[0]['path'][1]??null,['metrics','metricsUpdatedAt'],true)))return self::graph($status_query,[],null,$candidate,$timeout);
            $hint=in_array($reason,$known,true)?' '.$reason.'.':'';
            return new WP_Error($rejected?'rejected':'unknown','Buffer could not confirm the request (HTTP '.$code.').'.$hint.' Check the key permissions, plan limits and Buffer dashboard.');
        }
        return $data['data'];
    }
    public static function organizations() {
        self::guard();$r=self::graph(self::ORGANIZATIONS);
        if(is_wp_error($r)) wp_send_json_error(['message'=>$r->get_error_message()]);
        wp_send_json_success(['organizations'=>$r['account']['organizations']??[]]);
    }
    private static function channel_rows($org) {
        if (!preg_match('/^[A-Za-z0-9_-]{1,100}$/D',$org)) return new WP_Error('invalid','Select a Buffer workspace.');
        return self::graph('query { channels(input: { organizationId: '.wp_json_encode($org).' }) { id name service type hasActiveMemberDevice metadata { ... on InstagramMetadata { defaultToReminders } ... on TiktokMetadata { defaultToReminders } } } }');
    }
    public static function slots() {
        self::guard();
        $org=self::input('org');
        $ids=array_unique(explode(',',self::input('accounts')));
        $cursor=self::input('cursor');
        foreach(array_merge([$org],$ids) as $id){
            if(!preg_match('/^[A-Za-z0-9_-]{1,100}$/D',$id))wp_send_json_error(['message'=>'Select valid Buffer accounts.'],400);
        }
        if(count($ids)>50||strlen($cursor)>2048)wp_send_json_error(['message'=>'Check a smaller selection.'],400);
        $after=$cursor===''?'':' after: '.wp_json_encode($cursor);
        $result=self::graph('query { posts(first: 50'.$after.' input: { organizationId: '.wp_json_encode($org).' filter: { status: [scheduled] channelIds: '.wp_json_encode(array_values($ids)).' } }) { edges { node { channelId dueAt } } pageInfo { hasNextPage endCursor } } }');
        $failure=['message'=>'Could not verify scheduled times with Buffer.'];
        if(is_wp_error($result))wp_send_json_error($failure,502);
        $parsed=self::slot_page($result,$ids,$cursor);
        if($parsed===null)wp_send_json_error($failure,502);
        wp_send_json_success($parsed);
    }
    private static function slot_page($result,$ids,$cursor){
        $page=$result['posts']??null;
        $more=$page['pageInfo']['hasNextPage']??null;
        $next=$page['pageInfo']['endCursor']??'';
        if(!is_array($page['edges']??null)||!is_bool($more)||($more&&(!is_string($next)||$next===''||$next===$cursor)))return null;
        $slots=[];
        foreach($page['edges'] as $edge){
            $id=$edge['node']['channelId']??null;
            $due=$edge['node']['dueAt']??null;
            if(!in_array($id,$ids,true)||!is_string($due)||!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/D',$due)||strtotime($due)===false)return null;
            $slots[]=['channelId'=>$id,'dueAt'=>$due];
        }
        return ['slots'=>$slots,'cursor'=>$more?$next:''];
    }
    public static function channels() {
        self::guard();$r=self::channel_rows(self::input('org'));
        if(is_wp_error($r)) wp_send_json_error(['message'=>$r->get_error_message()]);
        wp_send_json_success(['channels'=>$r['channels']??[]]);
    }
    public static function delivery($channel) {
        $service=$channel['service']??'';$type=$channel['type']??'';
        if (!in_array($service,['facebook','instagram','tiktok'],true)) return '';
        if (($service==='instagram'&&$type==='profile')||($service==='facebook'&&$type==='group')||(in_array($service,['instagram','tiktok'],true)&&!empty($channel['metadata']['defaultToReminders']))) return 'notification';
        return 'automatic';
    }
    public static function matches($kind,$service) {
        return ($kind==='Instagram / Facebook Story'&&in_array($service,['facebook','instagram'],true))||($kind==='Instagram post'&&$service==='instagram')||($kind==='Facebook post'&&$service==='facebook')||($kind==='TikTok video'&&$service==='tiktok')||($kind==='Short video idea'&&in_array($service,['instagram','tiktok'],true));
    }
    public static function story_channel($channel) {
        return self::delivery($channel)==='automatic'&&(($channel['service']??'')==='facebook'&&($channel['type']??'')==='page'||($channel['service']??'')==='instagram'&&($channel['type']??'')==='business');
    }
    private static function draft($campaign,$draft) {
        $state=get_user_meta(get_current_user_id(),DTR_Marketing_Studio::META,true);
        foreach (($state['campaigns']??[]) as $c) if (($c['id']??null)===$campaign) foreach (($c['drafts']??[]) as $d) if (($d['id']??null)===$draft) return $d;
        return null;
    }
    private static function receipt_key($campaign,$draft,$channel,$uid=null) {return 'dtrms_pub_'.hash('sha256',($uid??get_current_user_id()).'|'.$campaign.'|'.$draft.'|'.$channel);}

    // A draft represents one publishing attempt, even if its account is changed.
    private static function draft_attempt_key($campaign,$draft){
        return 'dtrms_attempt_'.hash('sha256',wp_json_encode([get_current_user_id(),$campaign,$draft]));
    }
    private static function claim_draft_attempt($campaign,$draft,$channel){
        $key=self::draft_attempt_key($campaign,$draft);
        // Atomic option creation prevents concurrent requests for different channels.
        if(!add_option($key,['channel'=>$channel,'at'=>gmdate('c')],'',false))return false;
        global $wpdb;
        $prefix=self::index_prefix();
        $rows=$wpdb->get_col($wpdb->prepare("SELECT option_name FROM {$wpdb->options} WHERE option_name LIKE %s ORDER BY option_id DESC LIMIT 251",$wpdb->esc_like($prefix).'%'));
        // Older installations have per-channel receipts only; respect those as well.
        if(!is_array($rows)||!empty($wpdb->last_error)||count($rows)>250){delete_option($key);return false;}
        foreach($rows as $name){
            $entry=get_option($name,null);
            if(!is_array($entry)||($entry['campaign']??null)!==$campaign||($entry['draft']??null)!==$draft||empty($entry['key']))continue;
            if(is_array(get_option($entry['key'],null))){delete_option($key);return false;}
        }
        return $key;
    }
    // Called while the workspace lock is held. Only a new/changed manual action
    // is checked, so ordinary saves and unchanged historic manual records still work.
    public static function check_manual_transitions($old,$next) {
        $previous=[];$changed=[];
        foreach((is_array($old['campaigns']??null)?$old['campaigns']:[]) as $c)foreach((is_array($c['drafts']??null)?$c['drafts']:[]) as $d){
            if(is_string($c['id']??null)&&is_string($d['id']??null))$previous[$c['id']][$d['id']]=$d;
        }
        foreach((is_array($next['campaigns']??null)?$next['campaigns']:[]) as $c)foreach((is_array($c['drafts']??null)?$c['drafts']:[]) as $d){
            if(!is_string($c['id']??null)||!is_string($d['id']??null))continue;
            $before=$previous[$c['id']][$d['id']]??[];
            foreach(['manualHandoffAt','manualReminderAt','manualPublishedOn'] as $field){
                if(!empty($d[$field])&&($before[$field]??null)!==$d[$field]){$changed[$c['id']][$d['id']]=true;break;}
            }
        }
        if(!$changed)return;
        global $wpdb;
        $rows=$wpdb->get_col($wpdb->prepare("SELECT option_name FROM {$wpdb->options} WHERE option_name LIKE %s ORDER BY option_id DESC LIMIT 251",$wpdb->esc_like(self::index_prefix()).'%'));
        if(!is_array($rows)||!empty($wpdb->last_error)||count($rows)>250)
            wp_send_json_error(['message'=>'Publishing history could not be fully checked. No new phone handover or manual reminder was saved.'],503);
        // Discard option caches potentially populated before acquiring the lock.
        wp_cache_delete('notoptions','options');wp_cache_delete('alloptions','options');
        foreach($changed as $campaign=>$drafts)foreach($drafts as $draft=>$_){
            $key=self::draft_attempt_key((string)$campaign,(string)$draft);
            wp_cache_delete($key,'options');
            if(get_option($key,null)!==null)
                wp_send_json_error(['message'=>'A Buffer publishing attempt already exists for this post. Reload Studio and check the calendar before using your phone.'],409);
        }
        foreach($rows as $name){
            wp_cache_delete($name,'options');$entry=get_option($name,null);
            if(!is_array($entry)||!is_string($entry['campaign']??null)||!is_string($entry['draft']??null)||!is_string($entry['key']??null))
                wp_send_json_error(['message'=>'Publishing history could not be checked. No manual publishing action was saved.'],503);
            if(empty($changed[$entry['campaign']][$entry['draft']]))continue;
            wp_cache_delete($entry['key'],'options');
            if(is_array(get_option($entry['key'],null)))
                wp_send_json_error(['message'=>'A Buffer publishing record already exists for this post. Reload Studio and check the calendar before using your phone.'],409);
        }
    }
    private static function index_prefix($uid=null){return 'dtrms_calendar_'.($uid??get_current_user_id()).'_';}
    private static function index($campaign,$draft,$channel,$kind='',$name=''){
        $key=self::receipt_key($campaign,$draft,$channel);
        $index=self::index_prefix().substr($key,10);
        $row=self::record($campaign,$draft,$channel,$kind,$name);
        $old=get_option($index,null);if(is_array($old))return true;
        return add_option($index,$row,'',false)||is_array(get_option($index,null));
    }
    private static function record($campaign,$draft,$channel,$kind,$name){
        return ['key'=>self::receipt_key($campaign,$draft,$channel),'campaign'=>$campaign,'draft'=>$draft,'channelId'=>$channel,'kind'=>$kind,'channel'=>$name];
    }
    private static function receipt_response($r,$campaign,$draft,$channel,$kind){
        $summary=is_array($r)?self::summary($r):null;
        return ['receipt'=>$summary,'record'=>$summary?self::record($campaign,$draft,$channel,$kind,$r['channel']??'')+['receipt'=>$summary]:null];
    }
    private static function summary($r){unset($r['preview']);return $r;}
    public static function preview(){
        self::guard();$key=self::input('key');if(!self::owned_entry($key))wp_send_json_error(['message'=>'Publishing record unavailable.'],404);
        $r=get_option($key,null);if(!is_array($r)||empty($r['preview']))wp_send_json_error(['message'=>'No saved submission preview.'],404);
        wp_send_json_success($r['preview']);
    }
    private static function check_revision($required=false){
        $revision=self::input('revision');if($revision===''){if($required)wp_send_json_error(['message'=>'Reload and review the saved workspace before publishing.'],409);return;}
        $state=get_user_meta(get_current_user_id(),DTR_Marketing_Studio::META,true);
        if(!ctype_digit($revision)||(int)$revision!==(int)($state['revision']??0))wp_send_json_error(['message'=>'This workspace has changed in another tab or device. Reload the saved workspace before publishing.'],409);
    }
    public static function calendar(){
        self::guard();self::check_revision();global $wpdb;
        $prefix=self::index_prefix();
        $rows=$wpdb->get_col($wpdb->prepare("SELECT option_name FROM {$wpdb->options} WHERE option_name LIKE %s ORDER BY option_id DESC LIMIT 251",$wpdb->esc_like($prefix).'%'));
        if(!is_array($rows)||!empty($wpdb->last_error))wp_send_json_error(['message'=>'Publishing history is unavailable. Check again before publishing.'],503);
        $items=[];$seen=[];foreach(array_slice($rows,0,250) as $name){
            $entry=get_option($name,null);if(!is_array($entry)||empty($entry['key']))continue;
            $r=get_option($entry['key'],null);if(is_array($r)){
                $items[]=array_merge($entry,['receipt'=>self::summary($r)]);
                $seen[$entry['campaign']??''][$entry['draft']??'']=true;
            }
        }
        $limited=count($rows)>250||self::restore_calendar_receipts($items,$seen);
        wp_send_json_success(['items'=>$items,'limited'=>$limited,'bufferConfigured'=>self::key()!=='']);
    }
    private static function restore_calendar_receipts(&$items,$seen){
        // An exact draft's stored claim locates its receipt even if the calendar
        // index is missing. Never infer a successful publication from a claim alone.
        $state=get_user_meta(get_current_user_id(),DTR_Marketing_Studio::META,true);
        $claims=[];
        foreach(($state['campaigns']??[]) as $c)foreach(($c['drafts']??[]) as $d){
            $cid=$c['id']??'';$did=$d['id']??'';
            if($cid!==''&&$did!==''&&!empty($d['approved'])&&empty($seen[$cid][$did]))$claims[self::draft_attempt_key($cid,$did)]=[$cid,$did,$d['kind']??''];
        }
        foreach(array_chunk($claims,250,true) as $batch){
            if(function_exists('wp_prime_option_caches'))wp_prime_option_caches(array_keys($batch));
            foreach($batch as $claim_key=>[$cid,$did,$kind]){
                $claim=get_option($claim_key,null);$channel=$claim['channel']??'';
                if(!is_string($channel)||$channel==='')continue;
                $r=get_option(self::receipt_key($cid,$did,$channel),null);
                if(!is_array($r)||empty($r['state']))continue;
                if(count($items)>=250)return true;
                self::index($cid,$did,$channel,$kind,$r['channel']??'');
                $items[]=self::receipt_response($r,$cid,$did,$channel,$kind)['record'];
            }
        }
        return false;
    }
    public static function status_label($r){
        if(($r['state']??'')==='pending')return 'uncertain';
        $s=$r['status']??'';
        if($s==='error')return 'error';
        if($s==='needs_approval'||$s==='draft')return 'approval';
        if($s==='sent'){
            if(($r['delivery']??'')==='notification')return ($r['notificationStatus']??'')==='markedAsPublished'?'marked':'reminder';
            return ($r['delivery']??'')==='automatic'?'published':'uncertain';
        }
        if($s==='scheduled')return 'scheduled';
        if($s==='sending')return 'sending';
        return 'uncertain';
    }
    private static function owned_entry($key,$uid=null){
        if(!preg_match('/^dtrms_pub_[a-f0-9]{64}$/D',$key))return null;
        $r=get_option(self::index_prefix($uid).substr($key,10),null);
        return is_array($r)&&($r['key']??'')===$key&&hash_equals(self::receipt_key($r['campaign'],$r['draft'],$r['channelId'],$uid),$key)?$r:null;
    }
    private static function post_counts($post){
        if(($post['status']??'')!=='sent'||!is_array($post['metrics']??null))return [];
        // Buffer uses zero when a network did not report the metric. Do not count that as a measured zero.
        $counts=[];
        foreach($post['metrics'] as $metric){
            $type=$metric['type']??null;
            $value=$metric['value']??null;
            if(!in_array($type,['impressions','reach','views','reactions','comments','shares','reposts','saves','clicks'],true))continue;
            if(!(is_int($value)||is_float($value))||$value<=0||$value>9007199254740991||floor($value)!=(float)$value)continue;
            $counts[$type]=(int)$value;
        }
        return $counts;
    }
    public static function refresh(){
        self::guard();$key=self::input('key');$entry=self::owned_entry($key);
        if(!$entry)wp_send_json_error(['message'=>'Publishing record unavailable.']);
        $result=self::refresh_record($key,$entry);
        if(is_wp_error($result))wp_send_json_error(['message'=>$result->get_error_message()]);
        wp_send_json_success(['receipt'=>self::summary($result)]);
    }
    private static function refresh_record($key,$entry,$candidate=null,$uid=null){
        $r=get_option($key,null);$id=$r['id']??'';
        if(!is_string($id)||!preg_match('/^[A-Za-z0-9_-]{1,120}$/D',$id))return new WP_Error('missing','No confirmed Buffer post ID. Check the Buffer queue before scheduling again.');
        $query='query { post(input: { id: '.wp_json_encode($id).' }) { id channelId status dueAt sentAt schedulingType notificationStatus';
        $data=self::graph($query.' metricsUpdatedAt metrics { type value } } }',[],$uid===null?$query.' } }':null,$candidate,$uid===null?20:8);
        if(is_wp_error($data))return $data;
        $post=$data['post']??null;
        if(!is_array($post)||($post['id']??'')!==$id||($post['channelId']??'')!==$entry['channelId'])return new WP_Error('mismatch','Buffer did not return this saved post. Previous figures were kept.');
        if(!in_array($post['status']??'',['draft','error','needs_approval','scheduled','sending','sent'],true))return new WP_Error('status','Unrecognised Buffer status. Check Buffer.');
        wp_cache_delete($key,'options');
        if(get_option($key,null)!==$r||($uid!==null&&!self::metrics_active($uid,$candidate)))return new WP_Error('changed','The saved record or collection setting changed. Previous figures were kept.');
        foreach(['status','dueAt','sentAt','notificationStatus'] as $field)$r[$field]=sanitize_text_field($post[$field]??'');
        $r['delivery']=in_array($post['schedulingType']??'',['automatic','notification'],true)?$post['schedulingType']:'unknown';
        $counts=self::post_counts($post);
        $updated=sanitize_text_field($post['metricsUpdatedAt']??'');
        if($counts&&(!$updated||empty($r['metricsUpdatedAt'])||strtotime($updated)>=strtotime($r['metricsUpdatedAt']))){
            $r['bufferCounts']=$counts;
            $r['countsAt']=gmdate('c');
            $r['metricsUpdatedAt']=$updated;
        }
        $r['checkedAt']=gmdate('c');update_option($key,$r,false);
        return $r;
    }
    private static function metrics_key($uid){return 'dtrms_buffer_metrics_'.(int)$uid;}
    public static function metrics_pause($uid){
        delete_option(self::metrics_key($uid));
        wp_clear_scheduled_hook(self::METRICS_HOOK,[(int)$uid]);
    }
    private static function metrics_active($uid,$candidate){
        return $candidate!==''&&(user_can($uid,'manage_options')||user_can($uid,DTRMS_Access::CAP))
            &&is_array(get_option(self::metrics_key($uid),null))&&self::key($uid)===$candidate;
    }
    public static function metrics_settings(){
        self::guard();$uid=get_current_user_id();$mode=self::input('mode');$connected=self::key()!=='';
        if($mode==='off')self::metrics_pause($uid);
        elseif($mode==='on'){
            if(!$connected)wp_send_json_error(['message'=>'Connect your Buffer account first.'],409);
            if(!wp_next_scheduled(self::METRICS_HOOK,[$uid])&&!wp_schedule_event(time()+300,'daily',self::METRICS_HOOK,[$uid]))
                wp_send_json_error(['message'=>'WordPress could not start automatic collection.'],500);
            add_option(self::metrics_key($uid),['last'=>'','checked'=>0,'outcome'=>''], '',false);
        }elseif($mode!=='')wp_send_json_error(['message'=>'Choose on or off.'],400);
        $saved=get_option(self::metrics_key($uid),null);
        wp_send_json_success(['connected'=>$connected,'enabled'=>is_array($saved)&&(bool)wp_next_scheduled(self::METRICS_HOOK,[$uid]),'last'=>$saved['last']??'','checked'=>$saved['checked']??0,'outcome'=>$saved['outcome']??'']);
    }
    private static function metrics_due($r,$now){
        if(!is_array($r)||empty($r['id'])||($r['delivery']??'')!=='automatic')return false;
        $status=$r['status']??'';
        if(!in_array($status,['sent','scheduled','sending'],true))return false;
        $date=strtotime(($status==='sent'?$r['sentAt']??'':$r['dueAt']??''));
        $checked=strtotime($r['checkedAt']??'')?:0;
        return $date&&$date<=$now-3600&&$date>=$now-30*86400&&$checked<=$now-23*3600;
    }
    public static function metrics_run($uid){
        $uid=(int)$uid;if(!$uid)return;
        $candidate=self::key($uid);
        if(!self::metrics_active($uid,$candidate)){self::metrics_pause($uid);return;}
        $settings=get_option(self::metrics_key($uid),null);
        if((strtotime($settings['last']??'')?:0)>time()-23*3600)return;
        global $wpdb;$now=time();$checked=0;$outcome='ok';$due=[];$seen=[];
        $rows=$wpdb->get_col($wpdb->prepare("SELECT option_name FROM {$wpdb->options} WHERE option_name LIKE %s ORDER BY option_id DESC LIMIT 250",$wpdb->esc_like(self::index_prefix($uid)).'%'));
        if(!is_array($rows)||!empty($wpdb->last_error))$outcome='unavailable';
        else foreach($rows as $name){
            $key=get_option($name,null)['key']??'';
            if(!is_string($key)||!($entry=self::owned_entry($key,$uid)))continue;
            $r=get_option($key,null);if(!self::metrics_due($r,$now)||isset($seen[$r['id']]))continue;
            $seen[$r['id']]=true;
            $due[]=['key'=>$key,'entry'=>$entry,'checked'=>strtotime($r['checkedAt']??'')?:0];
        }
        usort($due,static function($a,$b){return $a['checked']<=>$b['checked'];});
        foreach(array_slice($due,0,3) as $row){
            if(!self::metrics_active($uid,$candidate))return;
            if(!self::metrics_due(get_option($row['key'],null),time()))continue;
            $r=self::refresh_record($row['key'],$row['entry'],$candidate,$uid);
            if(is_wp_error($r)){$outcome='unavailable';break;}
            $checked++;
        }
        if(self::metrics_active($uid,$candidate))update_option(self::metrics_key($uid),['last'=>gmdate('c'),'checked'=>$checked,'outcome'=>$outcome],false);
    }

    // A human-confirmed recovery only. Never resubmit from this action.
    public static function resolve() {
        self::guard();$workspace_lock=DTRMS_Recovery::workspace_lock();
        try {
            $key=self::input('key');$entry=self::owned_entry($key);$r=$entry?get_option($key,null):null;
            if(!$entry||!is_array($r)||($r['state']??'')!=='pending'||!empty($r['id'])||!hash_equals((string)($r['at']??''),self::input('at')))
                wp_send_json_error(['message'=>'This attempt has changed. Reload the publishing calendar.'],409);
            $at=strtotime($r['at']??'');if(!$at||time()-$at<180)wp_send_json_error(['message'=>'The earlier request may still be running. Check Buffer again after three minutes.'],409);
            if(self::input('checked')!=='yes')wp_send_json_error(['message'=>'Confirm you checked the correct Buffer account, queue, drafts, sent posts and social account.']);
            $attempt=self::draft_attempt_key($entry['campaign'],$entry['draft']);
            $claim=get_option($attempt,null);
            if($claim!==null&&(!is_array($claim)||($claim['channel']??'')!==$entry['channelId']))wp_send_json_error(['message'=>'Another publishing attempt exists. No record was cleared.'],409);
            // Optional exact Buffer post ID: attach a verified existing post instead of releasing it.
            $id=self::input('postId');
            if($id!==''){
                if(!preg_match('/^[A-Za-z0-9_-]{1,120}$/D',$id))wp_send_json_error(['message'=>'Enter a valid Buffer post ID.']);
                $data=self::graph('query { post(input: { id: '.wp_json_encode($id).' }) { id channelId text assets { id } status dueAt sentAt schedulingType notificationStatus } }');
                if(is_wp_error($data))wp_send_json_error(['message'=>$data->get_error_message()]);
                $post=$data['post']??null;
                $draft=self::draft($entry['campaign'],$entry['draft']);
                $text=in_array($draft['kind']??'',['TikTok video','Short video idea'],true)?($draft['videoCaption']??''):($draft['text']??'');
                $hash=$r['captionHash']??self::caption_hash($text);
                if(!is_array($post)||($post['id']??'')!==$id||($post['channelId']??'')!==$entry['channelId']||!is_string($post['text']??null)||!hash_equals($hash,self::caption_hash($post['text']))||(!empty($r['assetId'])&&!in_array($r['assetId'],array_column($post['assets']??[],'id'),true)))
                    wp_send_json_error(['message'=>'That Buffer post does not match the saved account and content. Nothing was changed.']);
                $receipt=['state'=>'queued','id'=>$id,'at'=>$r['at'],'channel'=>$entry['channel']??'','checkedAt'=>gmdate('c'),'delivery'=>$post['schedulingType']??'unknown','reconciled'=>true];
                foreach(['status','dueAt','sentAt','notificationStatus'] as $field)$receipt[$field]=sanitize_text_field($post[$field]??'');
                if(!update_option($key,$receipt,false))wp_send_json_error(['message'=>'Could not save the verified receipt. Nothing was sent.']);
                wp_send_json_success(['receipt'=>self::summary($receipt)]);
            }
            if(self::input('absent')!=='yes')wp_send_json_error(['message'=>'Confirm the post is absent from Buffer and the social account.']);
            // Keep an audit record without treating it as an active publishing receipt.
            $audit='dtrms_resolved_'.hash('sha256',$key.'|'.$r['at']);
            if(!add_option($audit,['key'=>$key,'at'=>$r['at'],'resolvedAt'=>gmdate('c'),'user'=>get_current_user_id()],'',false)&&!is_array(get_option($audit,null)))
                wp_send_json_error(['message'=>'Could not record the recovery. Nothing was cleared.']);
            // Delete the draft-wide claim first: the receipt still prevents a new send.
            if($claim!==null&&!delete_option($attempt))wp_send_json_error(['message'=>'Could not release the draft lock. Try recovery again.']);
            if(!delete_option($key))wp_send_json_error(['message'=>'Could not release the previous receipt. Try recovery again.']);
            wp_send_json_success(['released'=>true]);
        } finally {DTRMS_Recovery::workspace_unlock($workspace_lock);}
    }

    public static function receipt() {
        self::guard();$campaign=self::input('campaign');$draft=self::input('draft');$channel=self::input('channel');
        $r=get_option(self::receipt_key($campaign,$draft,$channel),null);
        $kind='';
        if(is_array($r)){ $d=self::draft($campaign,$draft);$kind=$d['kind']??'';self::index($campaign,$draft,$channel,$kind,$r['channel']??''); }
        wp_send_json_success(self::receipt_response($r,$campaign,$draft,$channel,$kind));
    }
    public static function schedule() {
        self::guard();$workspace_lock=DTRMS_Recovery::workspace_lock();
        try {self::schedule_locked();} finally {DTRMS_Recovery::workspace_unlock($workspace_lock);}
    }
    private static function schedule_locked() {
        self::check_revision(true);
        if(self::input('approved')!=='yes') wp_send_json_error(['retrySafe'=>true,'message'=>'Review the exact content and confirm before scheduling.']);
        $campaign=self::input('campaign');$draft=self::input('draft');$channel=self::input('channel');$org=self::input('org');
        $d=self::draft($campaign,$draft);
        $video=in_array($d['kind']??'',['TikTok video','Short video idea'],true);$text=$video?($d['videoCaption']??''):($d['text']??'');
        if(!$d)wp_send_json_error(['retrySafe'=>true,'reason'=>'draft_missing','message'=>'The saved post could not be found. Return to Content Studio and reopen it.'],409);
        if(!empty($d['manualPublishedOn']))wp_send_json_error(['retrySafe'=>true,'reason'=>'manual_published','message'=>'This post is already recorded as published. Check the publishing calendar.'],409);
        if(!empty($d['manualHandoffAt']))wp_send_json_error(['retrySafe'=>true,'reason'=>'manual_handoff','message'=>'Resolve the previous phone handover in the publishing calendar before sending to Buffer.'],409);
        if(!empty($d['manualReminderAt']))wp_send_json_error(['retrySafe'=>true,'reason'=>'manual_reminder','message'=>'Cancel the manual reminder before sending this post to Buffer.'],409);
        if(empty($d['approved']))wp_send_json_error(['retrySafe'=>true,'reason'=>'draft_not_approved','message'=>'The saved post is not approved. Return to the editor and approve it.'],409);
        if(!is_string($text)||self::canonical_caption($text)==='')wp_send_json_error(['retrySafe'=>true,'reason'=>'caption_empty','message'=>'The saved caption is empty. Add your public wording and approve the post.'],400);
        if(strlen(self::canonical_caption($text))>8800)wp_send_json_error(['retrySafe'=>true,'reason'=>'caption_length','message'=>'The saved caption exceeds the supported length. Shorten it and approve again.'],400);
        if(!hash_equals(self::canonical_caption($text),self::canonical_caption(self::input('text'))))wp_send_json_error(['retrySafe'=>true,'reason'=>'caption_mismatch','message'=>'The reviewed caption differs from the saved caption. Return to Content Studio and reopen the saved post. Nothing was sent to Buffer.'],409);
        // Send the saved, approved wording, never the browser-supplied copy.
        $text=self::canonical_caption($text);
        if($video&&(!empty($d['musicSettings']['footageDirty'])||empty($d['videoApproved'])||empty($d['videoId'])))wp_send_json_error(['retrySafe'=>true,'message'=>'Create and approve a current video before scheduling.'],400);
        $caption_issue=self::caption_issue($text,$d['post']['postPhase']??'');if($caption_issue!=='')wp_send_json_error(['retrySafe'=>true,'message'=>$caption_issue],400);
        $rows=self::channel_rows($org);
        if(is_wp_error($rows)) wp_send_json_error(['retrySafe'=>true,'message'=>$rows->get_error_message()]);
        $target=null;foreach(($rows['channels']??[]) as $row) if(($row['id']??null)===$channel) {$target=$row;break;}
        $delivery=self::delivery($target??[]);
        if(!$target||!self::matches($d['kind']??'',$target['service']??'')||!$delivery||$delivery!==self::input('delivery')) wp_send_json_error(['retrySafe'=>true,'message'=>'The selected channel or publishing method changed. Reopen publishing and check the channel.']);
        $story=($d['kind']??'')==='Instagram / Facebook Story';
        if($story&&(!self::story_channel($target)||self::input('storyArtworkOnly')!=='yes'))wp_send_json_error(['retrySafe'=>true,'message'=>'Stories require a connected Facebook Page or Instagram business account with automatic publishing enabled. Confirm that only the finished artwork will be published.']);
        if($delivery==='notification'&&empty($target['hasActiveMemberDevice'])) wp_send_json_error(['retrySafe'=>true,'message'=>'Set up the Buffer mobile app for reminders before scheduling this channel.']);
        $image=$video?DTRMS_AV::video($d['videoId']??''):DTRMS_Media::validate(self::input('image'));
        if(!$image) wp_send_json_error(['retrySafe'=>true,'message'=>$video?'Save and approve a finished video before scheduling.':'The reviewed artwork could not be read. Try a smaller image.']);
        if($video&&(!hash_equals($d['videoId'],self::input('videoId'))||empty($d['videoApproved'])))wp_send_json_error(['retrySafe'=>true,'message'=>'Review and save this exact video before scheduling.']);
        $when=self::input('due');$send_now=self::input('sendNow')==='yes';if($send_now&&($when!==''||$delivery!=='automatic'))wp_send_json_error(['retrySafe'=>true,'message'=>'Send now requires an automatic account and no scheduled time.']);if($when!==''&&(!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/D',$when)||strtotime($when)<time()+60))wp_send_json_error(['retrySafe'=>true,'message'=>'Choose a future publishing time.']);
        $attempt=self::claim_draft_attempt($campaign,$draft,$channel);
        if(!$attempt)wp_send_json_error(['message'=>'An existing draft attempt or incomplete publishing history prevents another submission. Check Buffer and saved records. Create a separate draft for a different post.'],409);
        $lock=self::receipt_key($campaign,$draft,$channel);
        if(!add_option($lock,['state'=>'pending','at'=>gmdate('c')],'',false)){delete_option($attempt);wp_send_json_error(['message'=>'This draft already has a publishing attempt. Check Buffer to avoid duplicates.']);}
        if(!self::index($campaign,$draft,$channel,$d['kind']??'',$target['name']??'')){delete_option($lock);delete_option($attempt);wp_send_json_error(['retrySafe'=>true,'message'=>'Could not record the publishing attempt. Nothing was sent.']);}
        $ext=['image/png'=>'png','image/jpeg'=>'jpg','image/webp'=>'webp','video/mp4'=>'mp4','video/webm'=>'webm'][$image['mime']];$assetType=$video?'video':'image';
        $r=wp_remote_post('https://uploads.buffer.com/uploads',['timeout'=>$video?60:30,'redirection'=>0,'headers'=>['Authorization'=>'Bearer '.self::key(),'Tus-Resumable'=>'1.0.0','Content-Type'=>'application/offset+octet-stream','Upload-Length'=>(string)$image['bytes'],'Upload-Metadata'=>'filename '.base64_encode('promotion.'.$ext).',organizationId '.base64_encode($org)],'body'=>$video?$image['raw']:base64_decode($image['payload']),'limit_response_size'=>65536]);
        $asset=is_wp_error($r)?null:json_decode(wp_remote_retrieve_body($r),true);
        if(is_wp_error($r)||wp_remote_retrieve_response_code($r)!==201||($asset['status']??'')!=='ready'||($asset['type']??'')!==$assetType||!preg_match('/^[A-Za-z0-9_-]{1,120}$/D',$asset['id']??'')) {
            delete_option($lock);delete_option($attempt);
            wp_send_json_error(['retrySafe'=>true,'message'=>'Buffer did not confirm ready media. No post creation was attempted. Check asset permissions, format and upload limits.']);
        }
        wp_cache_delete(get_current_user_id(),'user_meta');
        $latest=self::draft($campaign,$draft);
        if($latest!==$d){delete_option($lock);delete_option($attempt);wp_send_json_error(['retrySafe'=>true,'message'=>'The saved draft changed during upload. No post creation was attempted. Reload and review the latest version.'],409);}
        // Standard Story artwork is the entire publication; captions and stickers cannot be sent.
        if($story)$text='';
        $input=['text'=>$text,'channelId'=>$channel,'schedulingType'=>$delivery,'mode'=>$send_now?'shareNow':'addToQueue','assets'=>[[$assetType=>['id'=>$asset['id']]]]];
        // Facebook requires an explicit channel-specific post type even for ordinary image posts.
        if($target['service']==='facebook') $input['metadata']=['facebook'=>['type'=>$story?'story':($video?'reel':'post')]];
        if($target['service']==='instagram') $input['metadata']=['instagram'=>['type'=>$story?'story':($video?'reel':'post'),'shouldShareToFeed'=>!$story]];
        if($target['service']==='tiktok')$input['metadata']=['tiktok'=>['isAiGenerated'=>self::input('aiGenerated')==='yes','isBrandOrganic'=>self::input('brandOrganic')==='yes','isBrandedContent'=>self::input('brandedContent')==='yes']];
        if($when!=='') {
            if(!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/D',$when)||strtotime($when)<time()+60) {delete_option($lock);delete_option($attempt);wp_send_json_error(['retrySafe'=>true,'message'=>'Choose a future publishing time.']);}
            $input['dueAt']=$when;$input['mode']='customScheduled';
        }
        // Persist the asset and caption fingerprint before the irreversible request.
        $pending=['state'=>'pending','at'=>gmdate('c'),'channel'=>sanitize_text_field($target['name']??''),'assetId'=>$asset['id'],'captionHash'=>self::caption_hash($text)];
        if(!update_option($lock,$pending,false)){delete_option($lock);delete_option($attempt);wp_send_json_error(['retrySafe'=>true,'message'=>'Could not save the submission record. Nothing was sent.']);}
        $result=self::graph('mutation CreatePost($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id channelId text dueAt status assets { id } } } ... on MutationError { message } } }',['input'=>$input]);
        if(is_wp_error($result)){
            if($result->get_error_code()==='rejected'){delete_option($lock);delete_option($attempt);wp_send_json_error(['retrySafe'=>true,'message'=>$result->get_error_message().' No post was created.']);}
            wp_send_json_error(['message'=>$result->get_error_message().' The publishing attempt is recorded to prevent duplicates.']);
        }
        $action=$result['createPost']??[];
        if(!empty($action['message'])&&empty($action['post']['id'])) {delete_option($lock);delete_option($attempt);wp_send_json_error(['retrySafe'=>true,'message'=>'Buffer declined the post: '.substr(sanitize_text_field($action['message']),0,500)]);}
        if(empty($action['post']['id'])) wp_send_json_error(['message'=>'No post reference was returned. Check Buffer before creating another post.']);
        $receipt=['state'=>'queued','id'=>sanitize_text_field($action['post']['id']),'dueAt'=>sanitize_text_field($action['post']['dueAt']??''),'status'=>sanitize_text_field($action['post']['status']??''),'delivery'=>$delivery,'checkedAt'=>gmdate('c'),'channel'=>sanitize_text_field($target['name']??''),'at'=>gmdate('c')];
        $returned=$action['post'];
        $returned_ids=array_column(is_array($returned['assets']??null)?$returned['assets']:[],'id');
        $receipt['contentVerified']=($returned['channelId']??'')===$channel&&is_string($returned['text']??null)&&hash_equals($pending['captionHash'],self::caption_hash($returned['text']))&&in_array($asset['id'],$returned_ids,true);
        $preview=self::input('preview');$small=strlen($preview)<=140000?DTRMS_Media::validate($preview):false;if($small){$receipt['hasPreview']=true;$receipt['preview']=['image'=>$preview,'text'=>$text,'video'=>$video];}
        if(!update_option($lock,$receipt,false))wp_send_json_error(['message'=>'Buffer returned a post ID but Studio could not save it. Check Buffer before trying again.']);wp_send_json_success(self::receipt_response($receipt,$campaign,$draft,$channel,$d['kind']??''));
    }
}
