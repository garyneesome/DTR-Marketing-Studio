<?php
if (!defined('ABSPATH')) exit;
/** Local scope decisions for unattended Dex preparation; no network or subscriber reads. */
final class DTRMS_Business_Scope {
    private static function state($uid){$state=get_user_meta($uid,DTR_Marketing_Studio::META,true);return is_array($state)?$state:[];}
    private static function profile($state){$profile=$state['businessProfile']??null;return is_array($profile)&&is_string($profile['id']??null)?$profile:null;}
    public static function music($campaign){if(is_array($campaign['customBusiness']??null)&&($campaign['customBusiness']['id']??'')==='custom')return false;return empty($campaign['businessType'])||in_array($campaign['businessType'],['music','dtr','Recording studio','Dark Trooper Recordings'],true);}
    // Same public enquiry actions as the browser planner, derived only from
    // the saved campaign sector/type; no inferred availability or private notes.
    public static function sector_guidance($campaign){
        $type=$campaign['businessType']??'';
        $custom=$campaign['customBusiness']??null;
        if(is_array($custom)&&($custom['id']??'')==='custom'&&($custom['label']??null)===$type&&is_array($custom['customSettings']??null)){
            $goal=$custom['customSettings']['goal']??'';
            $actions=['Sales'=>'Shop or enquire.','Bookings'=>'Enquire about a booking.','Enquiries'=>'Get in touch.','Visits'=>'Plan a visit.','Signups'=>'Find out how to join.'];
            if(is_string($goal)&&isset($actions[$goal]))return ['linkLabel'=>'More information','action'=>$actions[$goal]];
        }
        if(!is_string($type)||$type===''||in_array($type,['dtr','Dark Trooper Recordings'],true))return null;
        $labels=['Recording studio'=>'music','Hair & beauty'=>'hair','Coffee shop'=>'coffee','Property & real estate'=>'property','Local shops'=>'retail','Online shop'=>'online','Restaurant'=>'restaurant','Pub & bar'=>'pub','Local services'=>'services'];
        $id=$labels[$type]??$type;$promotion=$campaign['type']??'';
        if($id==='music'&&!in_array($promotion,['Other','Education course','Mentoring','Recording session','Studio hire','Mixing & mastering','Production workshop'],true))return null;
        $choices=[
         'music'=>[['Mixing & mastering','Mixing and mastering details','Enquire about a mixing or mastering quote.'],['Studio hire','Studio hire details','Enquire about studio hire.'],['Production workshop','Workshop details','Ask us about the production workshop.'],['Education course|Mentoring','Course or session details','Ask us about learning or mentoring.'],['','Studio booking details','Enquire about a studio session.']],
         'hair'=>[['New product','Product details','Ask us about the product.'],['Before & after','Salon service details','Ask us about this service.'],['','Appointment and service details','Enquire about an appointment.']],
         'coffee'=>[['Local event','Event details','Ask us about the event.'],['','Menu and café details','Ask us about the menu or visiting.']],
         'property'=>[['Valuation service','Valuation details','Enquire about a valuation.'],['Market update','Property market details','Ask us about the local property market.'],['','Property and viewing details','Enquire about a viewing.']],
         'retail'=>[['Shop event','Shop event details','Ask us about visiting the event.'],['','Shop and product details','Ask us about the range.']],
         'online'=>[['Product guide','Product guide','Ask us about the product.'],['','Product details','Ask us about the product.']],
         'restaurant'=>[['Takeaway promotion','Takeaway menu','Enquire about takeaway orders.'],['Menu launch|Dish highlight|Seasonal menu','Menu details','Ask us about the menu or table bookings.'],['','Dining and reservation details','Enquire about a table.']],
         'pub'=>[['Pub event|Live music|Quiz night','Event details','Ask us about the event.'],['','Food and venue details','Ask us about visiting or booking.']],
         'services'=>[['Availability','Availability and enquiry details','Enquire about an appointment.'],['','Service and enquiry details','Enquire about this service.']],
         'custom'=>[['','Further details','Get in touch to find out more.']],
        ];
        foreach($choices[$id]??$choices['custom'] as $row){
            if($row[0]===''||in_array($promotion,explode('|',$row[0]),true))return ['linkLabel'=>$row[1],'action'=>$row[2]];
        }
        return null;
    }
    public static function sector_copy($campaign,$name){
        $g=self::sector_guidance($campaign);
        if(!$g)return null;
        $link=$campaign['link']??null;
        if(!is_string($link)||strlen($link)>1000||preg_match('/[\x00-\x20\x7f\\\\]/',$link)||!filter_var($link,FILTER_VALIDATE_URL))$link='';
        $url=$link!==''?wp_parse_url($link):null;
        if(!$url||!in_array(strtolower($url['scheme']??''),['http','https'],true)||empty($url['host'])||isset($url['user'])||isset($url['pass']))$link='';
        $lead='Discover '.$name.'.';
        $public=$lead."\n\n".$g['action'];
        return ['Facebook'=>$link!==''?$lead."\n\n".$g['linkLabel'].': '.$link:$public,'Instagram'=>$public,'Story'=>$name."\n".$g['action'],'TikTok'=>$public];
    }
    public static function campaign($state,$campaign){
        $profile=self::profile($state);
        if(!$profile)return true;
        if(in_array($profile['id'],['music','dtr'],true)){
            if(($campaign['customBusiness']['id']??'')==='custom'||!self::music($campaign))return false;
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
        if(($campaign['customBusiness']['id']??'')==='custom'&&$profile['id']!=='custom')return false;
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
    public static function native_shop($uid,$require_scope=false){
        $state=self::state($uid);
        if(!self::profile($state)&&!$require_scope)return true; // retain legacy catalogue workflow, require explicit scope for reports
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
