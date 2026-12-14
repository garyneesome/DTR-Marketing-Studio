<?php
if (!defined('ABSPATH')) exit;
require_once __DIR__.'/access.php';
final class DTRMS_Artwork {
    public static function decode($body) {
        if (!is_string($body)||strlen($body)>8000000) return false;
        $data=json_decode($body,true);
        $encoded=is_array($data)?($data['result']['image']??''):base64_encode($body);
        if (!is_string($encoded)||!$encoded||strlen($encoded)>8000000) return false;
        $bytes=base64_decode($encoded,true);
        $info=$bytes?@getimagesizefromstring($bytes):false;
        if (!$info||!in_array($info['mime'],['image/jpeg','image/png','image/webp'],true)||$info[0]*$info[1]>16000000) return false;
        return ['image'=>$encoded,'mime'=>$info['mime']];
    }
    const SCHNELL='@cf/black-forest-labs/flux-1-schnell';
    const KLEIN='@cf/black-forest-labs/flux-2-klein-4b';
    const POLLI='black-forest-labs/flux.1-schnell';
    public static function order($status,$style,$format,$variant=false) {
        $cf=!empty($status['cloudflare_image']['ready']);$polli=!empty($status['pollinations_image']['ready']);
        $klein=$format==='vertical'||$format==='landscape'||$format==='portrait'||$variant||in_array($style,['Psychedelic','Futuristic','Photorealistic'],true);
        $rows=$cf?($klein?[self::KLEIN,self::SCHNELL]:[self::SCHNELL,self::KLEIN]):[];
        if($polli)$rows[]=self::POLLI;return $rows;
    }
    public static function model_label($model){
        return ['provider'=>$model===self::POLLI?'Pollinations':'Cloudflare','model'=>$model===self::KLEIN?'FLUX.2 Klein 4B':'FLUX.1 Schnell'];
    }
    public static function progress_key($job){
        return is_string($job)&&preg_match('/^[a-f0-9]{32}$/D',$job)?'dtrms_art_progress_'.get_current_user_id().'_'.$job:'';
    }
    private static function progress($job,$model,$attempt){
        $key=self::progress_key($job);if($key)set_transient($key,self::model_label($model)+['attempt'=>$attempt],180);
    }
    public static function dimensions($format){return ['vertical'=>[576,1024],'portrait'=>[768,960],'landscape'=>[1024,576]][$format]??[1024,1024];}
    public static function credit_only($data){
        $a=$data['accountBalance']??null;
        return is_array($a)&&isset($a['paid'],$a['tier'],$data['balance'])&&is_numeric($a['paid'])&&is_numeric($a['tier'])&&is_numeric($data['balance'])&&(float)$a['paid']===0.0&&(float)$a['tier']>0&&(float)$data['balance']>0;
    }
    public static function next_allowed($current,$code,$next){
        // A rate limit on Cloudflare applies to the shared account, not a particular model.
        return $code===404||($code===429&&$current!==self::POLLI&&$next===self::POLLI);
    }
    // Continue only after a definite rejection. Never repeat a request whose
    // outcome (and possible credit usage) is unknown. Each approved model is tried at most once.
    public static function route($order,$attempt,$clock=null){
        $clock=$clock?:function(){return microtime(true);};$start=$clock();$previous=null;$result=[];$attempts=0;
        foreach(array_unique(array_slice($order,0,3)) as $model){
            if($previous!==null&&(!self::next_allowed($previous,(int)($result['code']??0),$model)))continue;
            if($attempts&&$clock()-$start>20)break;
            $result=$attempt($model,++$attempts);$previous=$model;
            if(($result['code']??0)===200)break;
        }
        return ['result'=>$result,'attempts'=>$attempts];
    }
    public static function request_spec($model,$prompt,$format,$boundary=''){
        [$width,$height]=self::dimensions($format);
        if($model===self::KLEIN){
            $boundary=$boundary?:'dtrms-'.bin2hex(random_bytes(16));$body='';
            foreach(['prompt'=>$prompt,'width'=>$width,'height'=>$height] as $key=>$value)$body.="--".$boundary."\r\nContent-Disposition: form-data; name=\"".$key."\"\r\n\r\n".$value."\r\n";
            return ['type'=>'multipart/form-data; boundary='.$boundary,'body'=>$body."--".$boundary."--\r\n"];
        }
        return ['type'=>'application/json','body'=>json_encode(['prompt'=>$prompt,'steps'=>4])];
    }
    private static function call($model,$prompt,$format){
        $polli=$model===self::POLLI;$provider=$polli?'pollinations_image':'cloudflare_image';
        if(!DTRMS_Providers::configured($provider))return ['code'=>0,'message'=>'Image service is not configured.'];
        if($polli){
            $key=DTRMS_Providers::val('DTRMS_POLLINATIONS_IMAGE_KEY');
            $auth=['Authorization'=>'Bearer '.$key];
            $balance=wp_remote_get('https://gen.pollinations.ai/account/balance',['timeout'=>8,'redirection'=>0,'limit_response_size'=>16384,'headers'=>$auth]);
            if(is_wp_error($balance)||wp_remote_retrieve_response_code($balance)!==200||!self::credit_only(json_decode(wp_remote_retrieve_body($balance),true)?:[]))return ['code'=>0,'message'=>'Pollinations free-credit eligibility could not be confirmed. No image requested.'];
            if(!DTRMS_Providers::reserve($provider))return ['code'=>0,'message'=>'Studio image limit reached.'];
            [$width,$height]=self::dimensions($format);
            $url='https://gen.pollinations.ai/image/'.rawurlencode($prompt).'?'.http_build_query(['model'=>self::POLLI,'width'=>$width,'height'=>$height,'seed'=>random_int(1,2147483647),'safe'=>'true']);
            $res=wp_remote_get($url,['timeout'=>35,'redirection'=>0,'limit_response_size'=>8000000,'headers'=>$auth]);
        }else{
            if(!DTRMS_Providers::reserve($provider))return ['code'=>0,'message'=>'Studio image limit reached.'];
            $spec=self::request_spec($model,$prompt,$format);
            $url='https://api.cloudflare.com/client/v4/accounts/'.DTRMS_Providers::val('DTRMS_CLOUDFLARE_ACCOUNT_ID').'/ai/run/'.$model;
            $res=wp_remote_post($url,['timeout'=>35,'redirection'=>0,'limit_response_size'=>8000000,'headers'=>['Authorization'=>'Bearer '.DTRMS_Providers::val('DTRMS_CLOUDFLARE_TOKEN'),'Content-Type'=>$spec['type']],'body'=>$spec['body']]);
        }
        if(is_wp_error($res))return ['code'=>0,'message'=>'The image service did not confirm a response. No automatic retry was made.'];
        $code=(int)wp_remote_retrieve_response_code($res);
        if($code===429)set_transient('dtrms_image_cooldown_'.$provider,1,60);
        if($code!==200)return ['code'=>$code,'message'=>$code===429?'Image service reported a rate or quota limit.':'Image service returned HTTP '.$code.'.'];
        $image=self::decode(wp_remote_retrieve_body($res));
        return $image?['code'=>200,'image'=>$image,'provider'=>$polli?'Pollinations':'Cloudflare','model'=>$model===self::KLEIN?'FLUX.2 Klein 4B':'FLUX.1 Schnell']:['code'=>0,'message'=>'No valid image was returned.'];
    }
    public static function generate() {
        if (!DTRMS_Access::allowed()) wp_send_json_error(['message'=>'Access denied.'],403);
        check_ajax_referer('dtrms_save','nonce');
        $brief=isset($_POST['brief'])&&is_string($_POST['brief'])?trim(sanitize_textarea_field(wp_unslash($_POST['brief']))):'';
        $style=isset($_POST['style'])&&is_string($_POST['style'])?sanitize_text_field(wp_unslash($_POST['style'])):'Automatic';
        $format=isset($_POST['format'])&&is_string($_POST['format'])?sanitize_text_field(wp_unslash($_POST['format'])):'square';
        $variant=isset($_POST['variant'])&&$_POST['variant']==='yes';$job=isset($_POST['job'])&&is_string($_POST['job'])?$_POST['job']:'';
        $prompt=$brief."\nBackground artwork only. No letters, words, logos, watermarks or text. Leave negative space for an editable title and logo.";
        if (!$brief||strlen($prompt)>2048) wp_send_json_error(['message'=>'Enter a shorter visual description. No image was requested.'],400);
        $order=self::order(DTRMS_Providers::status(),$style,$format,$variant);
        if(!$order)wp_send_json_error(['message'=>'No approved image service is available within its Studio limit.','providers'=>DTRMS_Providers::status()],429);
        $lock='_dtrms_artwork_lock_'.get_current_user_id();
        if(!add_option($lock,time(),'','no')){if(time()-(int)get_option($lock)>180)delete_option($lock);wp_send_json_error(['message'=>'An image request is already active. Check again shortly.'],429);}
        $result=[];$attempts=0;
        try{
            $route=self::route($order,function($model,$number)use($job,$prompt,$format){
                self::progress($job,$model,$number);
                return self::call($model,$prompt,$format);
            });
            $result=$route['result'];$attempts=$route['attempts'];
        }catch(Throwable $ex){$result=['code'=>0,'message'=>'WordPress could not complete image generation. Check the hosting error log.'];}
        finally{delete_option($lock);}
        $status=DTRMS_Providers::status();
        if(($result['code']??0)!==200)wp_send_json_error(['message'=>($result['message']??'Image unavailable.').' Existing artwork is unchanged.','providers'=>$status],502);
        wp_send_json_success($result['image']+['provider'=>$result['provider'],'model'=>$result['model'],'attempts'=>$attempts,'providers'=>$status]);
    }
}
