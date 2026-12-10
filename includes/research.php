<?php
if (!defined('ABSPATH')) exit;
require_once __DIR__.'/access.php';
final class DTRMS_Research {
    public static function search() {
        if (!DTRMS_Access::allowed()) wp_send_json_error(['message'=>'Access denied.'],403);
        check_ajax_referer('dtrms_save','nonce');
        if (!DTRMS_Providers::configured('tavily')) wp_send_json_error(['message'=>'Live search is not enabled. Use the free search links.'],503);
        $query=isset($_POST['query'])&&is_string($_POST['query'])?trim(sanitize_text_field(wp_unslash($_POST['query']))):'';
        if (strlen($query)<3||strlen($query)>300) wp_send_json_error(['message'=>'Enter a search between 3 and 300 characters.'],400);
        $scope=isset($_POST['scope'])&&is_string($_POST['scope'])?sanitize_key($_POST['scope']):'all';
        $domains=['tiktok'=>['tiktok.com'],'instagram'=>['instagram.com'],'youtube'=>['youtube.com'],'all'=>[]];
        if (!isset($domains[$scope])) wp_send_json_error(['message'=>'Unknown research scope.'],400);
        if (!DTRMS_Providers::reserve('tavily')) wp_send_json_error(['message'=>'Studio monthly search cap reached. Use free search links.'],429);
        $body=['query'=>$query,'search_depth'=>'basic','max_results'=>8,'include_answer'=>false,'include_raw_content'=>false,'auto_parameters'=>false];
        if ($domains[$scope]) $body['include_domains']=$domains[$scope];
        $res=wp_remote_post('https://api.tavily.com/search',['timeout'=>25,'redirection'=>0,'limit_response_size'=>262144,'headers'=>['Content-Type'=>'application/json','Authorization'=>'Bearer '.DTRMS_Providers::val('DTRMS_TAVILY_KEY')],'body'=>wp_json_encode($body)]);
        if (is_wp_error($res)) wp_send_json_error(['message'=>'Search provider did not respond. No automatic retry.'],502);
        if (wp_remote_retrieve_response_code($res)!==200) wp_send_json_error(['message'=>'Search provider rejected the request. Check your free allowance or use the free links.'],502);
        $data=json_decode(wp_remote_retrieve_body($res),true);
        if (!is_array($data['results']??null)) wp_send_json_error(['message'=>'No usable search response.'],502);
        $out=[];$seen=[];
        foreach (array_slice($data['results'],0,8) as $r) {
            if (!is_array($r)||!is_string($r['url']??null)||!is_string($r['title']??null)) continue;
            $url=esc_url_raw($r['url'],['http','https']);
            $parts=wp_parse_url($url);
            if (!$url||empty($parts['host'])||isset($parts['user'])||isset($parts['pass'])||isset($seen[$url])) continue;
            $seen[$url]=true;
            $out[]=['url'=>$url,'title'=>sanitize_text_field(substr($r['title'],0,300)),'snippet'=>sanitize_textarea_field(substr(is_string($r['content']??null)?$r['content']:'',0,1000)),'date'=>gmdate('Y-m-d')];
        }
        wp_send_json_success(['results'=>$out]);
    }
}
