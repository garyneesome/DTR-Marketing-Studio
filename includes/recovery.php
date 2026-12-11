<?php
if (!defined('ABSPATH')) exit;
final class DTRMS_Recovery {
    // The same per-site/user database lock serializes workspace saves and Buffer submission.
    // A production wp_die exits PHP rather than throwing, so also release at shutdown.
    public static function workspace_lock() {
        global $wpdb;
        $uid=get_current_user_id();
        $key='dtrms_work_'.substr(hash('sha256',$wpdb->usermeta.':'.$wpdb->options.':'.$uid),0,40);
        if((string)$wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s, 3)',$key))!=='1')
            wp_send_json_error(['message'=>'Studio is completing another save or publishing request. Keep this tab open and retry after checking the publishing calendar.'],503);
        $lock=(object)['key'=>$key,'active'=>true];
        register_shutdown_function(static function()use($lock){self::workspace_unlock($lock);});
        wp_cache_delete($uid,'user_meta');
        return $lock;
    }
    public static function workspace_unlock($lock) {
        if(!$lock->active)return;
        $lock->active=false;
        global $wpdb;
        $wpdb->get_var($wpdb->prepare('SELECT RELEASE_LOCK(%s)',$lock->key));
    }
    // A retry can acknowledge only the identical immediately preceding state.
    public static function replay($old,$clean,$revision) {
        if(!is_array($old)||!is_array($clean)||$revision<0||(int)($old['revision']??0)!==$revision+1)return false;
        $clean['revision']=$revision+1;
        return $old===$clean;
    }
}
