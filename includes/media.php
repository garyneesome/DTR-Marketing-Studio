<?php
if (!defined('ABSPATH')) exit;
require_once __DIR__.'/access.php';
/** Private, per-user, content-addressed artwork; never exposes a public URL. */
final class DTRMS_Media {
    const MAX_IMAGE=5500000;
    const MAX_TOTAL=30000000;
    const MAX_COUNT=100;
    const PREVIEW_EDGE=800;
    const MAX_SPLASH=60000;
    public static function validate($data) {
        if (!is_string($data)||strlen($data)>7400000||!preg_match('#^data:(image/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$#D',$data,$m)) return false;
        $raw=base64_decode($m[2],true);
        if (!$raw||strlen($raw)>self::MAX_IMAGE) return false;
        $info=@getimagesizefromstring($raw);
        if (!$info||$info['mime']!==$m[1]||$info[0]<1||$info[1]<1||$info[0]*$info[1]>16000000) return false;
        return ['id'=>hash('sha256',$raw),'mime'=>$m[1],'bytes'=>strlen($raw),'payload'=>base64_encode($raw)];
    }
    private static function guard() {
        if (!DTRMS_Access::allowed()) wp_send_json_error(['message'=>'Access denied.'],403);
        check_ajax_referer('dtrms_save','nonce');
    }
    private static function table() {
        global $wpdb;
        $table=$wpdb->prefix.'dtrms_media';
        if (get_option('dtrms_media_schema')!=='1') {
            require_once ABSPATH.'wp-admin/includes/upgrade.php';
            $charset=$wpdb->get_charset_collate();
            dbDelta("CREATE TABLE $table (
                user_id bigint(20) unsigned NOT NULL,
                id char(64) NOT NULL,
                mime varchar(32) NOT NULL,
                bytes int unsigned NOT NULL,
                payload longtext NOT NULL,
                created_at datetime NOT NULL,
                PRIMARY KEY  (user_id,id)
            ) $charset;");
            if ($wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s',$wpdb->esc_like($table)))!==$table) wp_send_json_error(['message'=>'Private artwork storage could not be created. Your previous draft is unchanged. Check database permissions.']);
            update_option('dtrms_media_schema','1',false);
        }
        return $table;
    }
    public static function store() {
        self::guard();
        $data=isset($_POST['image'])&&is_string($_POST['image'])?wp_unslash($_POST['image']):'';
        $image=self::validate($data);
        if (!$image) wp_send_json_error(['message'=>'Invalid image or image too large (maximum 5.5 MB and 16 million pixels).']);
        $saved=self::store_for(get_current_user_id(),$image);
        if (is_wp_error($saved)) wp_send_json_error(['message'=>$saved->get_error_message()]);
        wp_send_json_success(['id'=>$saved]);
    }
    /** Internal storage called only after authenticating the owner and validating the image. */
    public static function store_for($uid,$image) {
        global $wpdb;
        $table=self::table();$id=$image['id'];
        // A site/user-specific advisory lock prevents simultaneous uploads bypassing the quota.
        $lock='dtrms_media_'.substr(hash('sha256',$table.':'.$uid),0,40);
        if ((string)$wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s, 3)',$lock))!=='1') return new WP_Error('media_busy','Artwork storage is busy. Please try saving again.');
        $error='';$ok=false;
        try {
            $found=$wpdb->get_var($wpdb->prepare("SELECT id FROM $table WHERE user_id=%d AND id=%s",$uid,$id));
            if ($found===$id) $ok=true;
            else {
                $totals=$wpdb->get_row($wpdb->prepare("SELECT COUNT(*) AS n, COALESCE(SUM(bytes),0) AS total FROM $table WHERE user_id=%d",$uid),ARRAY_A);
                if (!is_array($totals)) $error='Could not check storage capacity.';
                elseif ((int)$totals['n']>=self::MAX_COUNT||(int)$totals['total']+$image['bytes']>self::MAX_TOTAL) $error='Private artwork library is full. Use Help & settings to remove unused images, or export and remove older drafts.';
                else $ok=(bool)$wpdb->insert($table,['user_id'=>$uid,'id'=>$id,'mime'=>$image['mime'],'bytes'=>$image['bytes'],'payload'=>$image['payload'],'created_at'=>gmdate('Y-m-d H:i:s')],['%d','%s','%s','%d','%s','%s']);
            }
        } finally { $wpdb->get_var($wpdb->prepare('SELECT RELEASE_LOCK(%s)',$lock)); }
        return $ok?$id:new WP_Error('media_store_failed',$error?:'Could not save the artwork. Your previous draft is unchanged.');
    }
    public static function read() {
        self::guard();
        $id=isset($_POST['id'])&&is_string($_POST['id'])?wp_unslash($_POST['id']):'';
        if (!preg_match('/^[a-f0-9]{64}$/D',$id)) wp_send_json_error(['message'=>'Invalid image reference.'],400);
        $row=self::read_for(get_current_user_id(),$id);
        if (!$row) wp_send_json_error(['message'=>'Saved artwork could not be found. Restore a project file or upload the image again.'],404);
        $preview=($_POST['variant']??'')==='card'?self::card_preview($row):null;
        wp_send_json_success(['data'=>$preview??('data:'.$row['mime'].';base64,'.$row['payload'])]);
    }
    /** Return a smaller, transient copy, never a separate file or a replacement for the original. */
    public static function card_preview($row,$edge=self::PREVIEW_EDGE,$minBytes=65536) {
        $mime=$row['mime'];
        if (!in_array($mime,['image/png','image/jpeg'],true)||$row['bytes']<$minBytes||$row['bytes']>self::MAX_IMAGE||!function_exists('imagecreatefromstring')||!function_exists('imagecreatetruecolor')||!function_exists('imagecopyresampled')) return null;
        if (($mime==='image/png'&&!function_exists('imagepng'))||($mime==='image/jpeg'&&!function_exists('imagejpeg'))) return null;
        $raw=base64_decode($row['payload'],true);
        if (!$raw||strlen($raw)!==(int)$row['bytes']) return null;
        // Don't strip orientation, colour profiles or animation: use the original for these.
        foreach ($mime==='image/png'?['eXIf','iCCP','acTL']:["\xFF\xE1","\xFF\xE2"] as $marker) if (strpos($raw,$marker)!==false) return null;
        $size=@getimagesizefromstring($raw);
        if (!$size||$size['mime']!==$mime||max($size[0],$size[1])<=$edge||$size[0]*$size[1]>8500000) return null;
        $limit=function_exists('wp_convert_hr_to_bytes')?wp_convert_hr_to_bytes(ini_get('memory_limit')):0;
        if ($limit>0&&memory_get_usage(true)+$size[0]*$size[1]*8+12000000>$limit) return null;
        $scale=$edge/max($size[0],$size[1]);
        $width=max(1,(int)round($size[0]*$scale));$height=max(1,(int)round($size[1]*$scale));
        $source=@imagecreatefromstring($raw);
        if (!$source) return null;
        $card=@imagecreatetruecolor($width,$height);
        if (!$card) return null;
        if ($mime==='image/png') {
            imagealphablending($card,false);
            imagesavealpha($card,true);
        }
        if (!@imagecopyresampled($card,$source,0,0,0,0,$width,$height,$size[0],$size[1])) return null;
        ob_start();
        try {
            $ok=$mime==='image/png'?@imagepng($card,null,3):@imagejpeg($card,null,82);
        } finally {
            $encoded=ob_get_clean();
        }
        return $ok&&$encoded!==''&&strlen($encoded)<strlen($raw)?'data:'.$mime.';base64,'.base64_encode($encoded):null;
    }
    /** Internal read. Callers must pass the authenticated draft or queue owner. */
    public static function read_for($uid,$id) {
        global $wpdb;
        if (!$uid||!is_string($id)||!preg_match('/^[a-f0-9]{64}$/D',$id)||get_option('dtrms_media_schema')!=='1') return null;
        $table=$wpdb->prefix.'dtrms_media';
        return $wpdb->get_row($wpdb->prepare("SELECT mime,payload,bytes FROM $table WHERE user_id=%d AND id=%s",$uid,$id),ARRAY_A);
    }
    /** Small private first-paint image, fetched only for the current authorized workspace. */
    public static function splash_data($uid,$id) {
        if (!is_string($id)||!preg_match('/^[a-f0-9]{64}$/D',$id)) return '';
        $row=self::read_for($uid,$id);
        if (!$row||$row['mime']!=='image/jpeg'||$row['bytes']<1||$row['bytes']>self::MAX_SPLASH||strlen($row['payload'])>80000||!preg_match('#^[A-Za-z0-9+/=]+$#D',$row['payload'])) return '';
        $raw=base64_decode($row['payload'],true);$info=$raw?@getimagesizefromstring($raw):false;
        if(!$info||$info['mime']!=='image/jpeg'||max($info[0],$info[1])>640)return '';
        return 'data:image/jpeg;base64,'.$row['payload'];
    }
    public static function has_image($uid,$id) {
        global $wpdb;
        if (!$uid||!is_string($id)||!preg_match('/^[a-f0-9]{64}$/D',$id)||get_option('dtrms_media_schema')!=='1') return false;
        $table=$wpdb->prefix.'dtrms_media';
        return $wpdb->get_var($wpdb->prepare("SELECT id FROM $table WHERE user_id=%d AND id=%s",$uid,$id))===$id;
    }
    /** Small selected logo for the authorized workspace, never part of the public app manifest. */
    public static function brand_data($uid,$id) {
        $row=self::read_for($uid,$id);
        if (!$row||!in_array($row['mime'],['image/png','image/jpeg','image/webp'],true)||$row['bytes']<1||$row['bytes']>self::MAX_IMAGE||strlen($row['payload'])>7400000) return '';
        if ($row['bytes']<=self::MAX_SPLASH&&strlen($row['payload'])<=80000&&preg_match('#^[A-Za-z0-9+/=]+$#D',$row['payload'])) {
            $raw=base64_decode($row['payload'],true);$info=$raw?@getimagesizefromstring($raw):false;
            if ($info&&$info['mime']===$row['mime']&&strlen($raw)===(int)$row['bytes']&&max($info[0],$info[1])<=640) return 'data:'.$row['mime'].';base64,'.$row['payload'];
        }
        $preview=self::card_preview($row,160,1);
        return is_string($preview)&&strlen($preview)<=80000?$preview:'';
    }
    public static function referenced($state) {
        $ids=[];
        if(is_string($state['defaultLogoId']??null))$ids[]=$state['defaultLogoId'];
        if(is_string($state['splashArtworkId']??null))$ids[]=$state['splashArtworkId'];
        foreach(array_slice(is_array($state['businessSetups']??null)?$state['businessSetups']:[],0,24) as $setup)if(is_array($setup))foreach(['defaultLogoId','splashArtworkId'] as $key)if(is_string($setup[$key]??null))$ids[]=$setup[$key];
        foreach (($state['campaigns']??[]) as $c) {
            if(is_string($c['identity']['logoId']??null))$ids[]=$c['identity']['logoId'];
            foreach (($c['drafts']??[]) as $d) foreach(['imageId','sceneId'] as $k) if (is_string($d[$k]??null)) $ids[]=$d[$k];
            foreach (($c['artworks']??[]) as $a) foreach (['backgroundId','logoId'] as $k) if (is_string($a[$k]??null)) $ids[]=$a[$k];
        }
        foreach((is_array($state['mediaFavourites']??null)?$state['mediaFavourites']:[]) as $asset)if(is_array($asset)&&in_array($asset['kind']??null,['Artwork','Logo','Scene image'],true)&&is_string($asset['id']??null))$ids[]=$asset['id'];
        return array_values(array_unique(array_filter($ids,function($id){return preg_match('/^[a-f0-9]{64}$/D',$id);})));
    }
    public static function cleanup() {
        self::guard();global $wpdb;
        $table=self::table();$uid=get_current_user_id();
        $lock='dtrms_media_'.substr(hash('sha256',$table.':'.$uid),0,40);
        if ((string)$wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s, 3)',$lock))!=='1') wp_send_json_error(['message'=>'Artwork storage is busy. Try again.']);
        $removed=0;
        try {
            $state=get_user_meta($uid,DTR_Marketing_Studio::META,true);
            $refs=self::referenced(is_array($state)?$state:[]);
            $draft=get_user_meta($uid,'_dtrms_newsletter_draft_'.get_current_blog_id(),true);
            if(!empty($draft['image']['id']))$refs[]=$draft['image']['id'];
            $job=get_option('dtrms_newsletter_job',[]);
            if((int)($job['owner']??0)===(int)$uid&&in_array($job['state']??'',['queued','paused'],true)&&!empty($job['draft']['image']['id']))$refs[]=$job['draft']['image']['id'];
            // Grace period protects recently uploaded assets and partially completed saves.
            $rows=$wpdb->get_col($wpdb->prepare("SELECT id FROM $table WHERE user_id=%d AND created_at < %s",$uid,gmdate('Y-m-d H:i:s',time()-86400)));
            foreach ($rows as $id) if (!in_array($id,$refs,true)) $removed+=(int)$wpdb->delete($table,['user_id'=>$uid,'id'=>$id],['%d','%s']);
        } finally {$wpdb->get_var($wpdb->prepare('SELECT RELEASE_LOCK(%s)',$lock));}
        wp_send_json_success(['removed'=>$removed]);
    }
}
