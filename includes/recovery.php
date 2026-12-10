<?php
if (!defined('ABSPATH')) exit;
final class DTRMS_Recovery {
    // A retry can acknowledge only the identical immediately preceding state.
    public static function replay($old,$clean,$revision) {
        if(!is_array($old)||!is_array($clean)||$revision<0||(int)($old['revision']??0)!==$revision+1)return false;
        $clean['revision']=$revision+1;
        return $old===$clean;
    }
}
