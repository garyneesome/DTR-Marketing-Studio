<?php
if (!defined('ABSPATH')) exit;
/** Local scope decisions for unattended Dex preparation; no network or subscriber reads. */
final class DTRMS_Business_Scope {
    private static function state($uid){$state=get_user_meta($uid,DTR_Marketing_Studio::META,true);return is_array($state)?$state:[];}
    private static function profile($state){$profile=$state['businessProfile']??null;return is_array($profile)&&is_string($profile['id']??null)?$profile:null;}
    public static function music($campaign){return empty($campaign['businessType'])||in_array($campaign['businessType'],['music','dtr','Recording studio','Dark Trooper Recordings'],true);}
    public static function campaign($state,$campaign){
        $profile=self::profile($state);
        if(!$profile)return true;
        if(in_array($profile['id'],['music','dtr'],true)){
            if(!self::music($campaign))return false;
            $brand=strtolower(trim((string)($state['brand']??'')));
            $identity=strtolower(trim((string)(!empty($campaign['businessBrand'])?$campaign['businessBrand']:($campaign['identity']['name']??''))));
            if(!$brand)return false;
            $type=$campaign['businessType']??'';
            $dtr=in_array($type,['dtr','Dark Trooper Recordings'],true);
            if($dtr&&empty($campaign['businessBrand']))return $profile['id']==='dtr'&&($brand==='dark trooper recordings'||$brand===$identity);
            if(!$type&&empty($campaign['businessBrand']))return $identity!==''&&$identity===$brand;
            return $profile['id']===($dtr?'dtr':'music')&&$identity!==''&&$identity===$brand;
        }
        $labels=['hair'=>'Hair & beauty','coffee'=>'Coffee shop','property'=>'Property & real estate','retail'=>'Local shops','online'=>'Online shop','restaurant'=>'Restaurant','pub'=>'Pub & bar','services'=>'Local services','custom'=>$profile['label']??'Custom business'];
        $type=$campaign['businessType']??'';
        if(!is_string($type)||!isset($labels[$profile['id']])||!in_array($type,[$profile['id'],$labels[$profile['id']]],true))return false;
        $brand=$state['brand']??'';$identity=$campaign['businessBrand']??$campaign['identity']['name']??'';
        return !$brand||!$identity||(is_string($brand)&&is_string($identity)&&strcasecmp($brand,$identity)===0);
    }
    public static function current_campaigns($uid){
        $state=self::state($uid);
        return array_values(array_filter((array)($state['campaigns']??[]),static function($campaign)use($state){return is_array($campaign)&&self::campaign($state,$campaign);}));
    }
    public static function current_items($uid,$items){
        $ids=array_column(self::current_campaigns($uid),'id');
        return array_values(array_filter((array)$items,static function($item)use($ids){return is_array($item)&&in_array($item['id']??null,$ids,true);}));
    }
    private static function canonical($value){
        if(!is_string($value)||strlen($value)>300)return '';
        $p=wp_parse_url($value);
        if(!$p||!isset($p['scheme'],$p['host'])||strtolower($p['scheme'])!=='https'||isset($p['user'])||isset($p['pass'])||isset($p['port'])||isset($p['query'])||isset($p['fragment']))return '';
        $path=$p['path']??'/';
        if(!preg_match('~^/(?:[a-zA-Z0-9_-]+/?)*$~D',$path))return '';
        return 'https://'.strtolower($p['host']).rtrim($path,'/').'/';
    }
    public static function native_shop($uid){
        $state=self::state($uid);
        if(!self::profile($state))return true; // retain legacy single-site Studio
        $home=self::canonical(home_url('/'));
        $source=self::canonical(!empty($state['sourceWebsite'])?$state['sourceWebsite']:($state['defaultPromotionUrl']??''));
        if(!$home||!$source||strpos($source,$home)!==0)return false;
        if($source===$home)return true;
        $relative=substr($source,strlen($home));
        if(preg_match('~^(?:shop|store|products|product-category)(?:/page/\d+)?/$~iD',$relative))return true;
        if(class_exists('DTRMS_Website_Brand')){
            $details=DTRMS_Website_Brand::details();
            foreach($details['links']??[] as $row)if(self::canonical($row['url']??'')===$source)return true;
        }
        return false;
    }
}
