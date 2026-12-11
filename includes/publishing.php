<?php
if (!defined('ABSPATH')) exit;
require_once __DIR__.'/access.php';
final class DTRMS_Publishing {
    const KEY='_dtrms_buffer_key';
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
    private static function key() {return DTRMS_Config::decrypt(get_user_meta(get_current_user_id(),self::KEY,true),self::AAD);}
    public static function settings() {
        self::guard();
        $key=self::input('key');
        if (self::input('disconnect')==='yes') delete_user_meta(get_current_user_id(),self::KEY);
        elseif ($key!=='') {
            if (strlen($key)>512||preg_match('/[\s\x00-\x1f]/',$key)||self::input('free')!=='yes') wp_send_json_error(['message'=>'Enter the API key and confirm that you are using the free plan.']);
            $encrypted=DTRMS_Config::encrypt($key,self::AAD);
            if (!$encrypted) wp_send_json_error(['message'=>'Secure key storage is unavailable. Check OpenSSL.']);
            update_user_meta(get_current_user_id(),self::KEY,$encrypted);
        }
        wp_send_json_success(['connected'=>self::key()!=='']);
    }
    private static function graph($query,$variables=[]) {
        $key=self::key();
        if (!$key) return new WP_Error('config','Connect your Buffer account first.');
        $r=wp_remote_post('https://api.buffer.com',['timeout'=>20,'redirection'=>0,'headers'=>['Authorization'=>'Bearer '.$key,'Content-Type'=>'application/json'],'body'=>wp_json_encode(['query'=>$query,'variables'=>(object)$variables]),'limit_response_size'=>524288]);
        if (is_wp_error($r)) return new WP_Error('unknown','Buffer did not return a response. Check Buffer before attempting the same action again.');
        $code=wp_remote_retrieve_response_code($r);$data=json_decode(wp_remote_retrieve_body($r),true);
        if ($code!==200||!is_array($data)||!empty($data['errors'])||!isset($data['data'])) return new WP_Error('unknown','Buffer could not confirm the request (HTTP '.$code.'). Check the key permissions, plan limits and Buffer dashboard.');
        return $data['data'];
    }
    public static function organizations() {
        self::guard();$r=self::graph('query { account { organizations { id name } } }');
        if(is_wp_error($r)) wp_send_json_error(['message'=>$r->get_error_message()]);
        wp_send_json_success(['organizations'=>$r['account']['organizations']??[]]);
    }
    private static function channel_rows($org) {
        if (!preg_match('/^[A-Za-z0-9_-]{1,100}$/D',$org)) return new WP_Error('invalid','Select a Buffer workspace.');
        return self::graph('query { channels(input: { organizationId: '.wp_json_encode($org).' }) { id name service type hasActiveMemberDevice metadata { ... on InstagramMetadata { defaultToReminders } ... on TiktokMetadata { defaultToReminders } } } }');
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
        return ($kind==='Instagram post'&&$service==='instagram')||($kind==='Facebook post'&&$service==='facebook')||($kind==='TikTok video'&&$service==='tiktok')||($kind==='Short video idea'&&in_array($service,['instagram','tiktok'],true));
    }
    private static function draft($campaign,$draft) {
        $state=get_user_meta(get_current_user_id(),DTR_Marketing_Studio::META,true);
        foreach (($state['campaigns']??[]) as $c) if (($c['id']??null)===$campaign) foreach (($c['drafts']??[]) as $d) if (($d['id']??null)===$draft) return $d;
        return null;
    }
    private static function receipt_key($campaign,$draft,$channel) {return 'dtrms_pub_'.hash('sha256',get_current_user_id().'|'.$campaign.'|'.$draft.'|'.$channel);}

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
    private static function index_prefix(){return 'dtrms_calendar_'.get_current_user_id().'_';}
    private static function index($campaign,$draft,$channel,$kind='',$name=''){
        $key=self::receipt_key($campaign,$draft,$channel);
        $index=self::index_prefix().substr($key,10);
        $row=['key'=>$key,'campaign'=>$campaign,'draft'=>$draft,'channelId'=>$channel,'kind'=>$kind,'channel'=>$name];
        $old=get_option($index,null);if(is_array($old))return true;
        return add_option($index,$row,'',false)||is_array(get_option($index,null));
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
        $items=[];foreach(array_slice($rows,0,250) as $name){
            $entry=get_option($name,null);if(!is_array($entry)||empty($entry['key']))continue;
            $r=get_option($entry['key'],null);if(is_array($r))$items[]=array_merge($entry,['receipt'=>self::summary($r)]);
        }
        wp_send_json_success(['items'=>$items,'limited'=>count($rows)>250]);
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
    private static function owned_entry($key){
        if(!preg_match('/^dtrms_pub_[a-f0-9]{64}$/D',$key))return null;
        $r=get_option(self::index_prefix().substr($key,10),null);
        return is_array($r)&&($r['key']??'')===$key&&hash_equals(self::receipt_key($r['campaign'],$r['draft'],$r['channelId']),$key)?$r:null;
    }
    public static function refresh(){
        self::guard();$key=self::input('key');$entry=self::owned_entry($key);
        if(!$entry)wp_send_json_error(['message'=>'Publishing record unavailable.']);
        $r=get_option($key,null);$id=$r['id']??'';
        if(!is_string($id)||!preg_match('/^[A-Za-z0-9_-]{1,120}$/D',$id))wp_send_json_error(['message'=>'No confirmed Buffer post ID. Check the Buffer queue before scheduling again.']);
        $data=self::graph('query { post(input: { id: '.wp_json_encode($id).' }) { id channelId status dueAt sentAt schedulingType notificationStatus } }');
        if(is_wp_error($data))wp_send_json_error(['message'=>$data->get_error_message().' Previous status retained.']);
        $post=$data['post']??null;
        if(!is_array($post)||($post['id']??'')!==$id||($post['channelId']??'')!==$entry['channelId'])wp_send_json_error(['message'=>'Buffer did not return this post. It may have been removed or access changed. Previous status retained; check Buffer.']);
        if(!in_array($post['status']??'',['draft','error','needs_approval','scheduled','sending','sent'],true))wp_send_json_error(['message'=>'Unrecognised Buffer status. Check Buffer.']);
        foreach(['status','dueAt','sentAt','notificationStatus'] as $field)$r[$field]=sanitize_text_field($post[$field]??'');
        $r['delivery']=in_array($post['schedulingType']??'',['automatic','notification'],true)?$post['schedulingType']:'unknown';
        $r['checkedAt']=gmdate('c');update_option($key,$r,false);
        wp_send_json_success(['receipt'=>self::summary($r)]);
    }

    public static function receipt() {
        self::guard();$r=get_option(self::receipt_key(self::input('campaign'),self::input('draft'),self::input('channel')),null);
        if(is_array($r)){ $d=self::draft(self::input('campaign'),self::input('draft'));self::index(self::input('campaign'),self::input('draft'),self::input('channel'),$d['kind']??'',$r['channel']??''); }
        wp_send_json_success(['receipt'=>is_array($r)?self::summary($r):null]);
    }
    public static function schedule() {
        self::guard();$workspace_lock=DTRMS_Recovery::workspace_lock();
        try {self::schedule_locked();} finally {DTRMS_Recovery::workspace_unlock($workspace_lock);}
    }
    private static function schedule_locked() {
        self::check_revision(true);
        if(self::input('approved')!=='yes') wp_send_json_error(['message'=>'Review the exact content and confirm before scheduling.']);
        $campaign=self::input('campaign');$draft=self::input('draft');$channel=self::input('channel');$org=self::input('org');
        $d=self::draft($campaign,$draft);
        $video=in_array($d['kind']??'',['TikTok video','Short video idea'],true);$text=$video?($d['videoCaption']??''):($d['text']??'');
        if(!$d||!empty($d['manualPublishedOn'])||!empty($d['manualHandoffAt'])||!empty($d['manualReminderAt'])||empty($d['approved'])||!is_string($text)||trim($text)===''||strlen($text)>8800||!hash_equals(trim($text),self::input('text'))) wp_send_json_error(['message'=>'Save the reviewed and approved draft before scheduling.']);
        if($video&&(!empty($d['musicSettings']['footageDirty'])||empty($d['videoApproved'])||empty($d['videoId'])))wp_send_json_error(['message'=>'Create and approve a current video before scheduling.'],400);
        $caption_issue=self::caption_issue($text,$d['post']['postPhase']??'');if($caption_issue!=='')wp_send_json_error(['message'=>$caption_issue],400);
        $rows=self::channel_rows($org);
        if(is_wp_error($rows)) wp_send_json_error(['message'=>$rows->get_error_message()]);
        $target=null;foreach(($rows['channels']??[]) as $row) if(($row['id']??null)===$channel) {$target=$row;break;}
        $delivery=self::delivery($target??[]);
        if(!$target||!self::matches($d['kind']??'',$target['service']??'')||!$delivery||$delivery!==self::input('delivery')) wp_send_json_error(['message'=>'The selected channel or publishing method changed. Reopen publishing and check the channel.']);
        if($delivery==='notification'&&empty($target['hasActiveMemberDevice'])) wp_send_json_error(['message'=>'Set up the Buffer mobile app for reminders before scheduling this channel.']);
        $image=$video?DTRMS_AV::video($d['videoId']??''):DTRMS_Media::validate(self::input('image'));
        if(!$image) wp_send_json_error(['message'=>$video?'Save and approve a finished video before scheduling.':'The reviewed artwork could not be read. Try a smaller image.']);
        if($video&&(!hash_equals($d['videoId'],self::input('videoId'))||empty($d['videoApproved'])))wp_send_json_error(['message'=>'Review and save this exact video before scheduling.']);
        $when=self::input('due');$send_now=self::input('sendNow')==='yes';if($send_now&&($when!==''||$delivery!=='automatic'))wp_send_json_error(['message'=>'Send now requires an automatic account and no scheduled time.']);if($when!==''&&(!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/D',$when)||strtotime($when)<time()+60))wp_send_json_error(['message'=>'Choose a future publishing time.']);
        $attempt=self::claim_draft_attempt($campaign,$draft,$channel);
        if(!$attempt)wp_send_json_error(['message'=>'An existing draft attempt or incomplete publishing history prevents another submission. Check Buffer and saved records. Create a separate draft for a different post.'],409);
        $lock=self::receipt_key($campaign,$draft,$channel);
        if(!add_option($lock,['state'=>'pending','at'=>gmdate('c')],'',false)){delete_option($attempt);wp_send_json_error(['message'=>'This draft already has a publishing attempt. Check Buffer to avoid duplicates.']);}
        if(!self::index($campaign,$draft,$channel,$d['kind']??'',$target['name']??'')){delete_option($lock);delete_option($attempt);wp_send_json_error(['message'=>'Could not record the publishing attempt. Nothing was sent.']);}
        $ext=['image/png'=>'png','image/jpeg'=>'jpg','image/webp'=>'webp','video/mp4'=>'mp4','video/webm'=>'webm'][$image['mime']];$assetType=$video?'video':'image';
        $r=wp_remote_post('https://uploads.buffer.com/uploads',['timeout'=>$video?60:30,'redirection'=>0,'headers'=>['Authorization'=>'Bearer '.self::key(),'Tus-Resumable'=>'1.0.0','Content-Type'=>'application/offset+octet-stream','Upload-Length'=>(string)$image['bytes'],'Upload-Metadata'=>'filename '.base64_encode('promotion.'.$ext).',organizationId '.base64_encode($org)],'body'=>$video?$image['raw']:base64_decode($image['payload']),'limit_response_size'=>65536]);
        $asset=is_wp_error($r)?null:json_decode(wp_remote_retrieve_body($r),true);
        if(is_wp_error($r)||wp_remote_retrieve_response_code($r)!==201||($asset['status']??'')!=='ready'||($asset['type']??'')!==$assetType||!preg_match('/^[A-Za-z0-9_-]{1,120}$/D',$asset['id']??'')) {
            delete_option($lock);delete_option($attempt);
            wp_send_json_error(['message'=>'Buffer did not confirm ready media. No post creation was attempted. Check asset permissions, format and upload limits.']);
        }
        wp_cache_delete(get_current_user_id(),'user_meta');
        $latest=self::draft($campaign,$draft);
        if($latest!==$d){delete_option($lock);delete_option($attempt);wp_send_json_error(['message'=>'The saved draft changed during upload. No post creation was attempted. Reload and review the latest version.'],409);}
        $input=['text'=>$text,'channelId'=>$channel,'schedulingType'=>$delivery,'mode'=>$send_now?'shareNow':'addToQueue','assets'=>[[$assetType=>['id'=>$asset['id']]]]];
        if($target['service']==='instagram') $input['metadata']=['instagram'=>['type'=>$video?'reel':'post','shouldShareToFeed'=>true]];
        if($target['service']==='tiktok')$input['metadata']=['tiktok'=>['isAiGenerated'=>self::input('aiGenerated')==='yes','isBrandOrganic'=>self::input('brandOrganic')==='yes','isBrandedContent'=>self::input('brandedContent')==='yes']];
        if($when!=='') {
            if(!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/D',$when)||strtotime($when)<time()+60) {delete_option($lock);delete_option($attempt);wp_send_json_error(['message'=>'Choose a future publishing time.']);}
            $input['dueAt']=$when;$input['mode']='customScheduled';
        }
        $result=self::graph('mutation CreatePost($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id dueAt status } } ... on MutationError { message } } }',['input'=>$input]);
        if(is_wp_error($result)) wp_send_json_error(['message'=>$result->get_error_message().' The publishing attempt is recorded to prevent duplicates.']);
        $action=$result['createPost']??[];
        if(!empty($action['message'])&&empty($action['post']['id'])) {delete_option($lock);delete_option($attempt);wp_send_json_error(['message'=>'Buffer declined the post. Check the channel, format, free queue allowance and permissions in Buffer.']);}
        if(empty($action['post']['id'])) wp_send_json_error(['message'=>'No post reference was returned. Check Buffer before creating another post.']);
        $receipt=['state'=>'queued','id'=>sanitize_text_field($action['post']['id']),'dueAt'=>sanitize_text_field($action['post']['dueAt']??''),'status'=>sanitize_text_field($action['post']['status']??''),'delivery'=>$delivery,'checkedAt'=>gmdate('c'),'channel'=>sanitize_text_field($target['name']??''),'at'=>gmdate('c')];
        $preview=self::input('preview');$small=strlen($preview)<=140000?DTRMS_Media::validate($preview):false;if($small){$receipt['hasPreview']=true;$receipt['preview']=['image'=>$preview,'text'=>$text,'video'=>$video];}
        update_option($lock,$receipt,false);wp_send_json_success(['receipt'=>self::summary($receipt)]);
    }
}
