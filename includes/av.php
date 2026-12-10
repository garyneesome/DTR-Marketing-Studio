<?php
if (!defined('ABSPATH')) exit;
require_once __DIR__.'/access.php';
/** Private chunked audio/video library. No public file URLs or executable uploads. */
final class DTRMS_AV {
    const CHUNK=524288;
    const MAX_TOTAL=160000000;
    const MAX_COUNT=30;
    public static function limit($mime) {
        return in_array($mime,['audio/mpeg','audio/wav'],true)?40000000:(in_array($mime,['video/mp4','video/webm'],true)?16000000:0);
    }
    public static function header_ok($mime,$raw) {
        if(strlen($raw)<12) return false;
        if($mime==='audio/wav') return substr($raw,0,4)==='RIFF'&&substr($raw,8,4)==='WAVE';
        if($mime==='audio/mpeg') return substr($raw,0,3)==='ID3'||(ord($raw[0])===255&&(ord($raw[1])&224)===224);
        if($mime==='video/mp4') return substr($raw,4,4)==='ftyp';
        if($mime==='video/webm') return substr($raw,0,4)==="\x1a\x45\xdf\xa3"&&strpos(substr($raw,0,4096),'webm')!==false;
        return false;
    }
    private static function guard() {if(!DTRMS_Access::allowed())wp_send_json_error(['message'=>'Access denied.'],403);check_ajax_referer('dtrms_save','nonce');}
    private static function input($k) {return isset($_POST[$k])&&is_string($_POST[$k])?wp_unslash($_POST[$k]):'';}
    private static function id() {$id=self::input('id');if(!preg_match('/^[a-f0-9]{64}$/D',$id))wp_send_json_error(['message'=>'Invalid media reference.']);return $id;}
    private static function table() {
        global $wpdb;$t=$wpdb->prefix.'dtrms_av';
        if(get_option('dtrms_av_schema')!=='1'){
            require_once ABSPATH.'wp-admin/includes/upgrade.php';$charset=$wpdb->get_charset_collate();
            dbDelta("CREATE TABLE $t (
                user_id bigint(20) unsigned NOT NULL,
                id char(64) NOT NULL,
                part int NOT NULL,
                mime varchar(32) NOT NULL,
                bytes int unsigned NOT NULL,
                ready tinyint unsigned NOT NULL DEFAULT 0,
                payload mediumtext NOT NULL,
                touched datetime NOT NULL,
                PRIMARY KEY  (user_id,id,part)
            ) $charset;");
            if($wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s',$wpdb->esc_like($t)))!==$t)wp_send_json_error(['message'=>'Private video storage could not be created. Check database permissions.']);
            update_option('dtrms_av_schema','1',false);
        }return $t;
    }
    private static function manifest($id) {global $wpdb;$t=self::table();return $wpdb->get_row($wpdb->prepare("SELECT mime,bytes,ready FROM $t WHERE user_id=%d AND id=%s AND part=-1",get_current_user_id(),$id),ARRAY_A);}
    private static function chunk($id,$part) {global $wpdb;$t=self::table();return $wpdb->get_var($wpdb->prepare("SELECT payload FROM $t WHERE user_id=%d AND id=%s AND part=%d",get_current_user_id(),$id,$part));}
    private static function lock($id='') {global $wpdb;$key='dtrms_av_'.substr(hash('sha256',self::table().':'.get_current_user_id().':'.$id),0,40);if((string)$wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s, 3)',$key))!=='1')wp_send_json_error(['message'=>'Media storage is busy. Try again.']);return $key;}
    private static function unlock($key) {global $wpdb;$wpdb->get_var($wpdb->prepare('SELECT RELEASE_LOCK(%s)',$key));}
    public static function begin() {
        self::guard();global $wpdb;$t=self::table();$uid=get_current_user_id();$id=self::id();$mime=self::input('mime');$bytes=(int)self::input('bytes');
        if($bytes<12||$bytes>self::limit($mime))wp_send_json_error(['message'=>'Audio/video exceeds the private library file limit.']);
        $lock=self::lock();$result=null;$error='';
        try{
            $row=self::manifest($id);
            if($row){
                if($row['mime']!==$mime||(int)$row['bytes']!==$bytes)$error='Media reference conflict.';
                else $result=['ready'=>(bool)$row['ready']];
            }else{
                $sum=$wpdb->get_row($wpdb->prepare("SELECT COUNT(*) AS n,COALESCE(SUM(bytes),0) AS total FROM $t WHERE user_id=%d AND part=-1",$uid),ARRAY_A);
                if(!$sum||(int)$sum['n']>=self::MAX_COUNT||(int)$sum['total']+$bytes>self::MAX_TOTAL)$error='Private audio/video library is full. Remove unused media in Help & settings.';
                elseif($wpdb->insert($t,['user_id'=>$uid,'id'=>$id,'part'=>-1,'mime'=>$mime,'bytes'=>$bytes,'ready'=>0,'payload'=>'','touched'=>gmdate('Y-m-d H:i:s')]))$result=['ready'=>false];
                else $error='Could not reserve private media storage.';
            }
        }finally{self::unlock($lock);}
        if($error)wp_send_json_error(['message'=>$error]);wp_send_json_success($result);
    }
    public static function put() {
        self::guard();global $wpdb;$t=self::table();$uid=get_current_user_id();$id=self::id();$part=self::input('part');$payload=self::input('payload');
        if(!preg_match('/^\d{1,3}$/D',$part)||strlen($payload)>700000)wp_send_json_error(['message'=>'Invalid media chunk.']);
        $part=(int)$part;$lock=self::lock();$error='';
        try{
            $row=self::manifest($id);
            if(!$row)$error='Media reservation missing.';
            elseif($row['ready']){} // immutable finished asset
            else{
                $raw=base64_decode($payload,true);$expected=min(self::CHUNK,(int)$row['bytes']-$part*self::CHUNK);
                if($expected<=0||$raw===false||strlen($raw)!==$expected||($part===0&&!self::header_ok($row['mime'],$raw)))$error='Invalid or unsupported audio/video data.';
                elseif($wpdb->replace($t,['user_id'=>$uid,'id'=>$id,'part'=>$part,'mime'=>'','bytes'=>$expected,'ready'=>0,'payload'=>base64_encode($raw),'touched'=>gmdate('Y-m-d H:i:s')])===false)$error='Could not store media chunk.';
                else $wpdb->update($t,['touched'=>gmdate('Y-m-d H:i:s')],['user_id'=>$uid,'id'=>$id,'part'=>-1]);
            }
        }finally{self::unlock($lock);}
        if($error)wp_send_json_error(['message'=>$error]);wp_send_json_success(['part'=>$part]);
    }
    public static function finish() {
        self::guard();global $wpdb;$id=self::id();$lock=self::lock();$error='';
        try{
            $row=self::manifest($id);
            if(!$row)$error='Media reservation missing.';
            elseif(!$row['ready']){
                $hash=hash_init('sha256');$count=(int)ceil($row['bytes']/self::CHUNK);
                for($i=0;$i<$count;$i++){
                    $data=self::chunk($id,$i);$raw=is_string($data)?base64_decode($data,true):false;
                    if($raw===false||strlen($raw)!==min(self::CHUNK,(int)$row['bytes']-$i*self::CHUNK)||($i===0&&!self::header_ok($row['mime'],$raw))){$error='Incomplete media upload. Retry saving.';break;}
                    hash_update($hash,$raw);
                }
                if(!$error&&!hash_equals($id,hash_final($hash)))$error='Media verification failed. Retry saving.';
                if(!$error&&$wpdb->update(self::table(),['ready'=>1,'touched'=>gmdate('Y-m-d H:i:s')],['user_id'=>get_current_user_id(),'id'=>$id,'part'=>-1])===false)$error='Could not finalize media.';
            }
        }finally{self::unlock($lock);}
        if($error)wp_send_json_error(['message'=>$error]);wp_send_json_success(['id'=>$id]);
    }
    public static function info() {self::guard();$r=self::manifest(self::id());if(!$r||!$r['ready'])wp_send_json_error(['message'=>'Saved media is unavailable.']);wp_send_json_success(['mime'=>$r['mime'],'bytes'=>(int)$r['bytes'],'chunk'=>self::CHUNK]);}
    public static function read() {
        self::guard();$id=self::id();$r=self::manifest($id);$p=self::input('part');
        if(!$r||!$r['ready']||!preg_match('/^\d{1,3}$/D',$p)||(int)$p>=ceil($r['bytes']/self::CHUNK))wp_send_json_error(['message'=>'Saved media part unavailable.']);
        $data=self::chunk($id,(int)$p);if(!is_string($data))wp_send_json_error(['message'=>'Saved media is incomplete.']);wp_send_json_success(['payload'=>$data]);
    }
    // Only ready, owned video referenced by an approved saved draft is used for publication.
    public static function video($id) {
        if(!is_string($id)||!preg_match('/^[a-f0-9]{64}$/D',$id))return false;
        $r=self::manifest($id);if(!$r||!$r['ready']||!in_array($r['mime'],['video/mp4','video/webm'],true)||(int)$r['bytes']>16000000)return false;
        $raw='';for($i=0;$i<ceil($r['bytes']/self::CHUNK);$i++){$p=self::chunk($id,$i);$v=is_string($p)?base64_decode($p,true):false;if($v===false)return false;$raw.=$v;}
        if(strlen($raw)!==(int)$r['bytes']||!hash_equals($id,hash('sha256',$raw))||!self::header_ok($r['mime'],$raw))return false;
        return ['mime'=>$r['mime'],'bytes'=>strlen($raw),'raw'=>$raw];
    }
    public static function referenced($state) {
        $refs=[];foreach(($state['campaigns']??[]) as $c)foreach(($c['drafts']??[]) as $d){foreach(['audioId','videoId'] as $k)if(is_string($d[$k]??null)&&preg_match('/^[a-f0-9]{64}$/D',$d[$k]))$refs[]=$d[$k];foreach((is_array($d['footageClips']??null)?$d['footageClips']:[]) as $clip)if(is_array($clip)&&is_string($clip['id']??null)&&preg_match('/^[a-f0-9]{64}$/D',$clip['id']))$refs[]=$clip['id'];}foreach((is_array($state['mediaFavourites']??null)?$state['mediaFavourites']:[]) as $asset)if(is_array($asset)&&in_array($asset['kind']??null,['Music track','Footage','Finished video'],true)&&is_string($asset['id']??null)&&preg_match('/^[a-f0-9]{64}$/D',$asset['id']))$refs[]=$asset['id'];return array_unique($refs);
    }
    public static function cleanup() {
        self::guard();global $wpdb;$uid=get_current_user_id();$t=self::table();$lock=self::lock();$removed=0;
        try{$state=get_user_meta($uid,DTR_Marketing_Studio::META,true);$refs=self::referenced(is_array($state)?$state:[]);
            $ids=$wpdb->get_col($wpdb->prepare("SELECT id FROM $t WHERE user_id=%d AND part=-1 AND touched < %s",$uid,gmdate('Y-m-d H:i:s',time()-86400)));
            foreach($ids as $id)if(!in_array($id,$refs,true)){if($wpdb->delete($t,['user_id'=>$uid,'id'=>$id]))$removed++;}
        }finally{self::unlock($lock);}wp_send_json_success(['removed'=>$removed]);
    }
}
