<?php
if (!defined('ABSPATH')) exit;
final class DTRMS_Stock {
    public static function ready() {
        return defined('DTRMS_PEXELS_KEY')&&is_string(DTRMS_PEXELS_KEY)&&preg_match('/^[\x21-\x7e]{1,512}$/D',DTRMS_PEXELS_KEY);
    }
    public static function url($value,$hosts,$prefix='') {
        if(!is_string($value)||strlen($value)>1800||preg_match('/[\x00-\x20\\\\]/',$value))return '';
        $p=parse_url($value);
        if(!$p||($p['scheme']??'')!=='https'||!in_array(strtolower($p['host']??''),$hosts,true)||isset($p['user'])||isset($p['pass'])||isset($p['port'])||($prefix!==''&&strpos($p['path']??'',$prefix)!==0))return '';
        return $value;
    }
    public static function results($payload) {
        $out=[];foreach(array_slice(is_array($payload['videos']??null)?$payload['videos']:[],0,18) as $v){
            if(!is_array($v))continue;$id=(int)($v['id']??0);$duration=(float)($v['duration']??0);
            $page=self::url($v['url']??'',['www.pexels.com','pexels.com'],'/video/');
            if($id<1||$duration<.25||$duration>60||!$page)continue;
            $files=[];foreach(is_array($v['video_files']??null)?$v['video_files']:[] as $file){
                if(!is_array($file)||($file['file_type']??'')!=='video/mp4')continue;
                $w=(int)($file['width']??0);$h=(int)($file['height']??0);
                $url=self::url($file['link']??'',['videos.pexels.com','video.pexels.com','player.vimeo.com']);
                if(!$url||$w<240||$h<240||max($w,$h)>1920||stripos($url,'.m3u8')!==false)continue;
                $files[]=['url'=>$url,'width'=>$w,'height'=>$h,'score'=>abs(max($w,$h)-720)+($w>$h?400:0)];
            }
            usort($files,static function($a,$b){return $a['score']<=>$b['score'];});
            $file=$files[0]??null;
            $out[]=['id'=>$id,'duration'=>$duration,'page'=>$page,'creator'=>substr(strip_tags((string)($v['user']['name']??'Pexels contributor')),0,100),'image'=>self::url($v['image']??'',['images.pexels.com','static-videos.pexels.com']),'download'=>$file['url']??''];
            if(count($out)>=8)break;
        }return $out;
    }
    public static function search() {
        if(!DTRMS_Access::allowed())wp_send_json_error(['message'=>'Access denied.'],403);
        check_ajax_referer('dtrms_save','nonce');
        if(!self::ready())wp_send_json_error(['message'=>'Pexels search is not configured. Use the free browser links instead.'],503);
        $q=isset($_POST['query'])&&is_string($_POST['query'])?trim(sanitize_text_field(wp_unslash($_POST['query']))):'';
        if($q===''||strlen($q)>100||!preg_match('/^[\p{L}\p{N} ,&-]+$/uD',$q))wp_send_json_error(['message'=>'Enter a short footage search phrase.'],400);
        $cache='dtrms_stock_'.hash('sha256',strtolower($q));$cached=get_transient($cache);
        if(is_array($cached))wp_send_json_success(['results'=>$cached]);
        $limit='dtrms_stock_rate_'.get_current_user_id();if(get_transient($limit))wp_send_json_error(['message'=>'Please allow a few seconds between searches.'],429);set_transient($limit,1,8);
        $url=add_query_arg(['query'=>$q,'orientation'=>'portrait','per_page'=>18],'https://api.pexels.com/v1/videos/search');
        $res=wp_safe_remote_get($url,['headers'=>['Authorization'=>DTRMS_PEXELS_KEY,'Accept'=>'application/json'],'timeout'=>12,'redirection'=>0,'limit_response_size'=>524288]);
        if(is_wp_error($res)||(int)wp_remote_retrieve_response_code($res)!==200)wp_send_json_error(['message'=>'Pexels search is unavailable. Use the free browser links instead.'],503);
        $data=json_decode(wp_remote_retrieve_body($res),true);if(!is_array($data)||!is_array($data['videos']??null))wp_send_json_error(['message'=>'Pexels returned an unexpected response.'],502);
        $rows=self::results($data);set_transient($cache,$rows,DAY_IN_SECONDS);wp_send_json_success(['results'=>$rows]);
    }
}
