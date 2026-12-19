<?php
if (!defined('ABSPATH')) exit;
/** Public installation metadata only; no workspace data or credentials. */
final class DTRMS_PWA {
    public static function colour($value) {
        return is_string($value)&&preg_match('/^#?[0-9a-fA-F]{6}$/D',$value)?'#'.strtolower(ltrim($value,'#')):'#137855';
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
    public static function manifest($start,$scope,$colour=null) {
        $theme=self::theme($colour);
        $icons=[];
        foreach ([192,512] as $size) $icons[]=['src'=>self::endpoint('icon-'.$size,$colour),'sizes'=>$size.'x'.$size,'type'=>'image/png','purpose'=>'any'];
        if(self::use_site_icon())$icons=self::site_icons()?:$icons;
        return ['id'=>add_query_arg('dtrms_app','marketing-studio',home_url('/')),'name'=>'DTR Marketing Studio','short_name'=>'DTR Studio','description'=>'Private marketing workspace','start_url'=>$start,'scope'=>$scope,'display'=>'standalone','background_color'=>$theme['deep'],'theme_color'=>$theme['deep'],'icons'=>$icons];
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
