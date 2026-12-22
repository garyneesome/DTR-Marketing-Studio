<?php
if (!defined('ABSPATH')) exit;
/** Public installation metadata and a private workspace display helper. Public endpoints expose no workspace data or credentials. */
final class DTRMS_PWA {
    /** Private workspace heading only. Device installation metadata stays site-wide. */
    public static function workspace_title($state){
        $profile=$state['businessProfile']??null;
        $name=$state['brand']??'';
        if(!is_array($profile)||!is_string($profile['id']??null)||$profile['id']==='dtr'||!is_string($name)||trim($name)===''||strlen($name)>480)return 'DTR Marketing Studio';
        return trim($name).' · Marketing Studio';
    }

    public static function colour($value) {
        return is_string($value)&&preg_match('/^#?[0-9a-fA-F]{6}$/D',$value)?'#'.strtolower(ltrim($value,'#')):'#137855';
    }
    public static function splash_colour($value) {
        return is_string($value)&&preg_match('/^#[0-9a-f]{6}$/iD',$value)?strtolower($value):'';
    }
    public static function splash_ink($colour) {
        $lum=0;
        foreach(array_map('hexdec',str_split(substr(self::colour($colour),1),2)) as $i=>$c){
            $n=$c/255;$lum+=($n<=.04045?$n/12.92:pow(($n+.055)/1.055,2.4))*[.2126,.7152,.0722][$i];
        }
        return $lum>.179?'#000000':'#ffffff';
    }
    public static function theme($value) {
        $hex=self::colour($value);$rgb=array_map('hexdec',str_split(substr($hex,1),2));
        $luminance=function($rgb){$v=array_map(function($n){$n/=255;return $n<=.04045?$n/12.92:pow(($n+.055)/1.055,2.4);},$rgb);return .2126*$v[0]+.7152*$v[1]+.0722*$v[2];};
        while(1.05/($luminance($rgb)+.05)<4.5)$rgb=array_map(function($n){return (int)floor($n*.94);},$rgb);
        return ['accent'=>sprintf('#%02x%02x%02x',...$rgb),'deep'=>sprintf('#%02x%02x%02x',...array_map(function($n){return (int)round($n*.57);},$rgb))];
    }
    public static function endpoint($type,$colour=null) {
        $url=add_query_arg('dtrms_pwa',$type,home_url('/'));
        if($type!=='worker'){$url=add_query_arg('dtrms_colour',substr(self::colour($colour),1),$url);$url=add_query_arg('art',$type==='manifest'?'3':'2',$url);}
        return $url;
    }
    const SITE_ICON_OPTION='dtrms_pwa_use_site_icon';
    public static function use_site_icon() {return get_option(self::SITE_ICON_OPTION)==='1';}
    // A launcher icon is public. Only reuse an existing public WordPress Site Icon, never a private Studio upload.
    public static function site_icons() {
        $id=(int)get_option('site_icon');
        if(!$id||get_post_mime_type($id)!=='image/png')return [];
        $site=wp_parse_url(home_url('/'));$upload=wp_get_upload_dir();
        $base=wp_parse_url($upload['baseurl']??'');$dir=$upload['basedir']??'';
        $folder=is_string($dir)&&$dir!==''?realpath($dir):false;
        if(!$folder||empty($base['path']))return [];
        $base_path=rtrim($base['path'],'/').'/';$icons=[];
        foreach([192,512] as $size){
            $url=get_site_icon_url($size);$parts=wp_parse_url($url);$path=$parts['path']??'';
            if(($parts['scheme']??'')!=='https'||empty($parts['host'])||strtolower($parts['host'])!==strtolower($site['host']??'')||($parts['port']??443)!==($site['port']??443)||isset($parts['user'])||isset($parts['pass'])||isset($parts['query'])||isset($parts['fragment'])||strpos($path,$base_path)!==0||!preg_match('/\.png$/i',$path))return [];
            $relative=rawurldecode(substr($path,strlen($base_path)));
            if(strpos($relative,chr(0))!==false||strpos($relative,chr(92))!==false||in_array('..',explode('/',$relative),true))return [];
            $file=realpath($folder.DIRECTORY_SEPARATOR.$relative);
            if(!$file||strpos($file,$folder.DIRECTORY_SEPARATOR)!==0||!is_file($file))return [];
            $info=@getimagesize($file);
            if(!$info||$info[0]!==$size||$info[1]!==$size||$info['mime']!=='image/png')return [];
            $icons[]=['src'=>$url,'sizes'=>$size.'x'.$size,'type'=>'image/png','purpose'=>'any'];
        }
        return $icons;
    }
    const BRAND_OPTION='dtrms_pwa_launch_brand';
    public static function branding() {
        $value=get_option(self::BRAND_OPTION);
        if(!is_array($value))return ['mode'=>self::use_site_icon()?'site':'built-in','colour'=>'','barAccent'=>'','images'=>[]];
        return ['mode'=>in_array($value['mode']??'',['built-in','site','upload'],true)?$value['mode']:'built-in',
            'colour'=>self::splash_colour($value['colour']??null),
            'barAccent'=>self::splash_colour($value['barAccent']??null),
            'images'=>is_array($value['images']??null)?$value['images']:[]];
    }
    public static function custom_icon($size,$brand) {
        if(($brand['mode']??'')!=='upload'||!in_array($size,[180,192,512],true))return '';
        $image=$brand['images'][$size]??'';
        if(!is_string($image)||$image===''||strlen($image)>1400000)return '';
        $png=base64_decode($image,true);
        return is_string($png)&&substr($png,0,8)==="\x89PNG\r\n\x1a\n"?$png:'';
    }
    public static function icon_url($size,$colour,$brand) {
        if($brand['mode']==='site'){
            foreach(self::site_icons() as $icon)if($icon['sizes']===$size.'x'.$size)return $icon['src'];
        }
        $url=self::endpoint('icon-'.$size,$colour);
        $image=self::custom_icon($size,$brand);
        return $image===''?$url:add_query_arg('brand',substr(hash('sha256',$image),0,16),$url);
    }
    public static function public_mark($colour) {
        $brand=self::branding();
        if(($brand['mode']==='upload'&&self::custom_icon(192,$brand)!=='')||($brand['mode']==='site'&&self::site_icons()))
            return self::icon_url(192,$brand['barAccent']?:$colour,$brand);
        return '';
    }
    public static function appearance($colour=null) {
        $brand=self::branding();$background=$brand['colour']?:self::theme($colour)['deep'];
        return ['mode'=>$brand['mode'],'colour'=>$background,'siteAvailable'=>!empty(self::site_icons()),
            'hasUpload'=>self::custom_icon(512,$brand)!=='','preview'=>self::icon_url(192,$brand['barAccent']?:$colour,$brand),
            'mark'=>self::public_mark($colour),
            'defaultIcon'=>self::endpoint('icon-192',$colour),'sitePreview'=>self::site_icons()[0]['src']??''];
    }
    // Re-encode only an explicitly uploaded Android icon. No private media IDs or remote URLs.
    public static function prepare_icon($file) {
        if(!is_array($file)||($file['error']??-1)!==UPLOAD_ERR_OK||empty($file['tmp_name'])||!is_uploaded_file($file['tmp_name']))
            return new WP_Error('icon-upload','Choose an image to upload.');
        $src=$file['tmp_name'];$size=filesize($src);$info=@getimagesize($src);
        if(!$size||$size>1050000||!$info||$info[0]!==512||$info[1]!==512||$info['mime']!=='image/png')
            return new WP_Error('icon-size','The app icon could not be prepared. Try a different image.');
        require_once ABSPATH.'wp-admin/includes/file.php';
        $editor=wp_get_image_editor($src,['mime_type'=>'image/png']);
        if(is_wp_error($editor))return new WP_Error('icon-editor','WordPress could not read the icon. Check its image editor or try another image.');
        $icons=[];
        // Public launcher files must stay PNG even when a site's media optimiser prefers WebP.
        $keep_png=static function($formats){unset($formats['image/png']);return $formats;};
        add_filter('image_editor_output_format',$keep_png,PHP_INT_MAX);
        try {
            foreach([512,192,180] as $px){
                if($px!==512&&is_wp_error($editor->resize($px,$px,true)))break;
                $temp=wp_tempnam('dtr-studio-icon.png');
                if(!$temp)break;
                $target=$temp.'.png';
                try {
                    $out=$editor->save($target,'image/png');
                    if(is_wp_error($out)||($out['path']??'')!==$target)break;
                    $raw=is_file($target)&&filesize($target)<=1040000?file_get_contents($target):false;
                    $image=$raw?@getimagesizefromstring($raw):false;
                    if(!$image||$image[0]!==$px||$image[1]!==$px||$image['mime']!=='image/png')break;
                    $icons[$px]=base64_encode($raw);
                }finally{
                    if(is_file($target))unlink($target);
                    if(is_file($temp))unlink($temp);
                }
            }
        }finally{remove_filter('image_editor_output_format',$keep_png,PHP_INT_MAX);}
        return count($icons)===3?$icons:new WP_Error('icon-resize','WordPress could not create the Android icon sizes. The existing icon was not changed.');
    }
    public static function manifest($start,$scope,$colour=null) {
        $brand=self::branding();$chrome=$brand['barAccent']?:$colour;
        $theme=self::theme($chrome)['deep'];$background=$brand['colour']?:$theme;
        $icons=[];
        foreach ([192,512] as $size) $icons[]=['src'=>self::icon_url($size,$chrome,$brand),'sizes'=>$size.'x'.$size,'type'=>'image/png','purpose'=>'any'];
        return ['id'=>add_query_arg('dtrms_app','marketing-studio',home_url('/')),'name'=>'DTR Marketing Studio','short_name'=>'DTR Studio','description'=>'Private marketing workspace','start_url'=>$start,'scope'=>$scope,'display'=>'standalone','background_color'=>$background,'theme_color'=>$theme,'icons'=>$icons];
    }
    private static function chunk($type,$data) {return pack('N',strlen($data)).$type.$data.pack('N',crc32($type.$data));}
    // Truecolour record / sound-wave mark, with an edge-to-edge branded
    // background. No GD, external services, user identity or private content.
    public static function icon($size,$colour=null) {
        if (!in_array($size,[180,192,512],true)) return '';
        $theme=self::theme($colour);$rgb=array_map('hexdec',str_split(substr($theme['accent'],1),2));$deep=array_map('hexdec',str_split(substr($theme['deep'],1),2));
        $wave=[[22,50],[34,50],[40,39],[47,63],[54,32],[62,56],[68,46],[78,46]];
        $rows='';$mix=function($a,$b,$f){return (int)round($a*(1-$f)+$b*$f);};
        for($y=0;$y<$size;$y++){
            $rows.="\x00";$v=100*($y+.5)/$size;
            for($x=0;$x<$size;$x++){
                $h=100*($x+.5)/$size;$r=hypot($h-50,$v-50);
                $f=max(0,min(1,1-hypot($h-35,$v-30)/92));
                $col=[];for($k=0;$k<3;$k++)$col[$k]=$mix($deep[$k],$rgb[$k],$f*.75);
                // Record grooves and a soft rim, inside the launcher safe area.
                $groove=0;foreach([24,29,34] as $ring)$groove=max($groove,max(0,1-abs($r-$ring)/.65));
                for($k=0;$k<3;$k++)$col[$k]=$mix($col[$k],255,$groove*.20);
                $rim=max(0,min(1,(1.6-abs($r-38))*$size/100));for($k=0;$k<3;$k++)$col[$k]=$mix($col[$k],255,$rim*.75);
                $dist=100;for($i=1;$i<count($wave);$i++){[$ax,$ay]=$wave[$i-1];[$bx,$by]=$wave[$i];$vx=$bx-$ax;$vy=$by-$ay;$t=max(0,min(1,(($h-$ax)*$vx+($v-$ay)*$vy)/($vx*$vx+$vy*$vy)));$dist=min($dist,hypot($h-$ax-$t*$vx,$v-$ay-$t*$vy));}
                $alpha=max(0,min(1,(2.2-$dist)*$size/100));for($k=0;$k<3;$k++)$col[$k]=$mix($col[$k],255,$alpha);
                $rows.=chr($col[0]).chr($col[1]).chr($col[2]);
            }
        }
        return "\x89PNG\r\n\x1a\n".self::chunk('IHDR',pack('NNCCCCC',$size,$size,8,2,0,0,0)).self::chunk('IDAT',gzcompress($rows,6)).self::chunk('IEND','');
    }
    public static function worker($scope) {
        // Exact private navigation only. No Cache Storage, no AJAX interception.
        $path=wp_json_encode($scope,JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT);
        return "const STUDIO_PATH=".$path.";\n".file_get_contents(__DIR__.'/../assets/studio-worker.js');
    }
}
