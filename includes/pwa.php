<?php
if (!defined('ABSPATH')) exit;
/** Public installation metadata only; no workspace data or credentials. */
final class DTRMS_PWA {
    public static function endpoint($type) {return add_query_arg('dtrms_pwa',$type,home_url('/'));}
    public static function manifest($start,$scope) {
        $icons=[];
        foreach ([192,512] as $size) $icons[]=['src'=>self::endpoint('icon-'.$size),'sizes'=>$size.'x'.$size,'type'=>'image/png','purpose'=>'any'];
        return ['id'=>add_query_arg('dtrms_app','marketing-studio',home_url('/')),'name'=>'DTR Marketing Studio','short_name'=>'DTR Studio','description'=>'Private marketing workspace','start_url'=>$start,'scope'=>$scope,'display'=>'standalone','background_color'=>'#f1f5f9','theme_color'=>'#14263d','icons'=>$icons];
    }
    private static function chunk($type,$data) {return pack('N',strlen($data)).$type.$data.pack('N',crc32($type.$data));}
    // Small indexed PNG, generated without GD or external image dependencies.
    public static function icon($size) {
        if (!in_array($size,[180,192,512],true)) return '';
        $letters=['D'=>['1110','1001','1001','1001','1001','1001','1110'],'T'=>['11111','00100','00100','00100','00100','00100','00100'],'R'=>['1110','1001','1001','1110','1010','1001','1001']];
        $wave=[[18,43],[27,43],[33,33],[40,55],[48,23],[56,57],[64,37],[72,43],[82,43]];
        $rows='';for($y=0;$y<$size;$y++){
            $rows.="\x00";$v=100*($y+.5)/$size;
            for($x=0;$x<$size;$x++){
                $h=100*($x+.5)/$size;$color=0;
                $dx=max(0,abs($h-50)-29);$dy=max(0,abs($v-50)-29);
                if($dx*$dx+$dy*$dy<=100)$color=1;
                if($dx*$dx+$dy*$dy<=100&&$dx*$dx+$dy*$dy>81)$color=2;
                for($i=1;$i<count($wave);$i++){[$ax,$ay]=$wave[$i-1];[$bx,$by]=$wave[$i];$vx=$bx-$ax;$vy=$by-$ay;$t=max(0,min(1,(($h-$ax)*$vx+($v-$ay)*$vy)/($vx*$vx+$vy*$vy)));if(($h-$ax-$t*$vx)**2+($v-$ay-$t*$vy)**2<=1.35**2){$color=3;break;}}
                if($v>=64&&$v<78&&$h>=29&&$h<71){$col=(int)floor(($h-29)/2);$row=(int)floor(($v-64)/2);$glyph=$col<4?'D':($col>=6&&$col<11?'T':($col>=13&&$col<17?'R':''));$index=$glyph==='D'?$col:($glyph==='T'?$col-6:$col-13);if($glyph!==''&&$letters[$glyph][$row][$index]==='1')$color=4;}
                $rows.=chr($color);
            }
        }
        return "\x89PNG\r\n\x1a\n".self::chunk('IHDR',pack('NNCCCCC',$size,$size,8,3,0,0,0)).self::chunk('PLTE',hex2bin('14263d203e6091badb68d3eeffffff')).self::chunk('IDAT',gzcompress($rows,6)).self::chunk('IEND','');
    }
    public static function worker($scope) {
        // Exact private navigation only. No Cache Storage, no AJAX interception.
        $path=wp_json_encode($scope,JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT);
        return "const STUDIO_PATH=".$path.";\n".file_get_contents(__DIR__.'/../assets/studio-worker.js');
    }
}
