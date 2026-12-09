<?php
if (!defined('ABSPATH')) exit;
final class DTRMS_Publishing {
    const KEY='_dtrms_buffer_key';
    const AAD='DTRMS_BUFFER_KEY';
    private static function guard() {
        if (!current_user_can('manage_options')) wp_send_json_error(['message'=>'Access denied.'],403);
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
    public static function receipt() {
        self::guard();$r=get_option(self::receipt_key(self::input('campaign'),self::input('draft'),self::input('channel')),null);
        wp_send_json_success(['receipt'=>is_array($r)?$r:null]);
    }
    public static function schedule() {
        self::guard();
        if(self::input('approved')!=='yes') wp_send_json_error(['message'=>'Review the exact content and confirm before scheduling.']);
        $campaign=self::input('campaign');$draft=self::input('draft');$channel=self::input('channel');$org=self::input('org');
        $d=self::draft($campaign,$draft);
        $video=in_array($d['kind']??'',['TikTok video','Short video idea'],true);$text=$video?($d['videoCaption']??''):($d['text']??'');
        if(!$d||empty($d['approved'])||!is_string($text)||trim($text)===''||strlen($text)>8800||!hash_equals(trim($text),self::input('text'))) wp_send_json_error(['message'=>'Save the reviewed and approved draft before scheduling.']);
        $rows=self::channel_rows($org);
        if(is_wp_error($rows)) wp_send_json_error(['message'=>$rows->get_error_message()]);
        $target=null;foreach(($rows['channels']??[]) as $row) if(($row['id']??null)===$channel) {$target=$row;break;}
        $delivery=self::delivery($target??[]);
        if(!$target||!self::matches($d['kind']??'',$target['service']??'')||!$delivery||$delivery!==self::input('delivery')) wp_send_json_error(['message'=>'The selected channel or publishing method changed. Reopen publishing and check the channel.']);
        if($delivery==='notification'&&empty($target['hasActiveMemberDevice'])) wp_send_json_error(['message'=>'Set up the Buffer mobile app for reminders before scheduling this channel.']);
        $image=$video?DTRMS_AV::video($d['videoId']??''):DTRMS_Media::validate(self::input('image'));
        if(!$image) wp_send_json_error(['message'=>$video?'Save and approve a finished video before scheduling.':'The reviewed artwork could not be read. Try a smaller image.']);
        if($video&&(!hash_equals($d['videoId'],self::input('videoId'))||empty($d['videoApproved'])))wp_send_json_error(['message'=>'Review and save this exact video before scheduling.']);
        $when=self::input('due');if($when!==''&&(!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/D',$when)||strtotime($when)<time()+60))wp_send_json_error(['message'=>'Choose a future publishing time.']);
        $lock=self::receipt_key($campaign,$draft,$channel);
        if(!add_option($lock,['state'=>'pending','at'=>gmdate('c')],'',false)) wp_send_json_error(['message'=>'This draft already has a publishing attempt for this channel. Check Buffer to avoid duplicate posts. Create a new draft for a different post.']);
        $ext=['image/png'=>'png','image/jpeg'=>'jpg','image/webp'=>'webp','video/mp4'=>'mp4','video/webm'=>'webm'][$image['mime']];$assetType=$video?'video':'image';
        $r=wp_remote_post('https://uploads.buffer.com/uploads',['timeout'=>$video?60:30,'redirection'=>0,'headers'=>['Authorization'=>'Bearer '.self::key(),'Tus-Resumable'=>'1.0.0','Content-Type'=>'application/offset+octet-stream','Upload-Length'=>(string)$image['bytes'],'Upload-Metadata'=>'filename '.base64_encode('promotion.'.$ext).',organizationId '.base64_encode($org)],'body'=>$video?$image['raw']:base64_decode($image['payload']),'limit_response_size'=>65536]);
        $asset=is_wp_error($r)?null:json_decode(wp_remote_retrieve_body($r),true);
        if(is_wp_error($r)||wp_remote_retrieve_response_code($r)!==201||($asset['status']??'')!=='ready'||($asset['type']??'')!==$assetType||!preg_match('/^[A-Za-z0-9_-]{1,120}$/D',$asset['id']??'')) {
            delete_option($lock);
            wp_send_json_error(['message'=>'Buffer did not confirm ready media. No post creation was attempted. Check asset permissions, format and upload limits.']);
        }
        $input=['text'=>$text,'channelId'=>$channel,'schedulingType'=>$delivery,'mode'=>'addToQueue','assets'=>[[$assetType=>['id'=>$asset['id']]]]];
        if($target['service']==='instagram') $input['metadata']=['instagram'=>['type'=>$video?'reel':'post','shouldShareToFeed'=>true]];
        if($target['service']==='tiktok')$input['metadata']=['tiktok'=>['isAiGenerated'=>self::input('aiGenerated')==='yes','isBrandOrganic'=>self::input('brandOrganic')==='yes','isBrandedContent'=>self::input('brandedContent')==='yes']];
        if($when!=='') {
            if(!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/D',$when)||strtotime($when)<time()+60) {delete_option($lock);wp_send_json_error(['message'=>'Choose a future publishing time.']);}
            $input['dueAt']=$when;$input['mode']='customScheduled';
        }
        $result=self::graph('mutation CreatePost($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id dueAt status } } ... on MutationError { message } } }',['input'=>$input]);
        if(is_wp_error($result)) wp_send_json_error(['message'=>$result->get_error_message().' The publishing attempt is recorded to prevent duplicates.']);
        $action=$result['createPost']??[];
        if(!empty($action['message'])&&empty($action['post']['id'])) {delete_option($lock);wp_send_json_error(['message'=>'Buffer declined the post. Check the channel, format, free queue allowance and permissions in Buffer.']);}
        if(empty($action['post']['id'])) wp_send_json_error(['message'=>'No post reference was returned. Check Buffer before creating another post.']);
        $receipt=['state'=>'queued','id'=>sanitize_text_field($action['post']['id']),'dueAt'=>sanitize_text_field($action['post']['dueAt']??''),'status'=>sanitize_text_field($action['post']['status']??''),'delivery'=>$delivery,'channel'=>sanitize_text_field($target['name']??''),'at'=>gmdate('c')];
        update_option($lock,$receipt,false);wp_send_json_success(['receipt'=>$receipt]);
    }
}
