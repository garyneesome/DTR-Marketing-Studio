<?php
if (!defined('ABSPATH')) exit;
final class DTRMS_Access {
    const CAP='dtrms_use_studio';
    const ROLE='dtrms_manager';
    public static function allowed() {return current_user_can('manage_options')||current_user_can(self::CAP);}
    public static function can_configure() {return current_user_can('manage_options');}
    public static function register_role() {
        if (!get_role(self::ROLE)) add_role(self::ROLE,'Marketing Studio Manager',['read'=>true,self::CAP=>true]);
    }
    public static function matches_route($request,$query,$occupied) {
        return $query==='1'||(!$occupied&&trim((string)$request,'/')==='studio');
    }
}
