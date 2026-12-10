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
    public static function generate() {
        if (!DTRMS_Access::allowed()) wp_send_json_error(['message'=>'Access denied.'],403);
        check_ajax_referer('dtrms_save','nonce');
        if (!DTRMS_Providers::configured('cloudflare_image')) wp_send_json_error(['message'=>'Cloudflare artwork is not enabled or its credentials are incomplete. No image request was sent.','providers'=>DTRMS_Providers::status()],503);
        $brief=isset($_POST['brief'])&&is_string($_POST['brief'])?trim(sanitize_textarea_field(wp_unslash($_POST['brief']))):'';
        $prompt=$brief."\nBackground artwork only. No letters, words, logos, watermarks or text. Leave negative space for an editable title and logo.";
        if (!$brief||strlen($prompt)>2048) wp_send_json_error(['message'=>'Enter a shorter visual description. No image was requested.'],400);
        if (!DTRMS_Providers::reserve('cloudflare_image')) wp_send_json_error(['message'=>'Studio’s own daily image-attempt limit was reached. No image request was sent. This is not a provider quota check.','providers'=>DTRMS_Providers::status()],429);
        $url='https://api.cloudflare.com/client/v4/accounts/'.DTRMS_Providers::val('DTRMS_CLOUDFLARE_ACCOUNT_ID').'/ai/run/@cf/black-forest-labs/flux-1-schnell';
        $res=wp_remote_post($url,['timeout'=>90,'redirection'=>0,'limit_response_size'=>8000000,'headers'=>['Authorization'=>'Bearer '.DTRMS_Providers::val('DTRMS_CLOUDFLARE_TOKEN'),'Content-Type'=>'application/json'],'body'=>wp_json_encode(['prompt'=>$prompt,'steps'=>4])]);
        $status=DTRMS_Providers::status();
        if (is_wp_error($res)) wp_send_json_error(['message'=>'WordPress could not obtain a response from Cloudflare. Existing artwork is unchanged; the attempt may count towards usage.','providers'=>$status],502);
        $code=(int)wp_remote_retrieve_response_code($res);if($code!==200){$message=$code===429?'Cloudflare reported a rate limit or quota restriction.':(in_array($code,[401,403],true)?'Cloudflare rejected the credentials or permissions.':($code===404?'Cloudflare image model or account resource unavailable.':'Cloudflare image request failed.'));wp_send_json_error(['message'=>$message.' Provider HTTP '.$code.'. Existing artwork is unchanged; no automatic retry was made.','providers'=>$status],502);}
        $image=self::decode(wp_remote_retrieve_body($res));
        if (!$image) wp_send_json_error(['message'=>'No valid image was returned. Existing artwork is unchanged.','providers'=>$status],502);
        wp_send_json_success($image+['providers'=>$status]);
    }
}
