<?php
define('ABSPATH',__DIR__.'/');
require __DIR__.'/../includes/media.php';
function check_media($v,$label){if(!$v)throw new RuntimeException($label);}
$png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX9sAAAAASUVORK5CYII=';
$img=DTRMS_Media::validate('data:image/png;base64,'.$png);
check_media(is_array($img)&&strlen($img['id'])===64,'valid png');
check_media(!DTRMS_Media::validate('data:image/jpeg;base64,'.$png),'mime mismatch');
check_media(!DTRMS_Media::validate('data:image/svg+xml;base64,'.$png),'svg denied');
check_media(!DTRMS_Media::validate('data:image/png;base64,!!!!'),'invalid base64');
check_media(!DTRMS_Media::validate('data:image/png;base64,'.str_repeat('A',7400000)),'size cap');
$id=$img['id'];
check_media(DTRMS_Media::referenced(['campaigns'=>[['drafts'=>[['imageId'=>$id]],'artworks'=>[['backgroundId'=>$id,'logoId'=>'bad']]]]])===[$id],'reference scan');
echo "Media validation checks passed\n";

check_media(DTRMS_Media::referenced(['campaigns'=>[['drafts'=>[['sceneId'=>$id]]]]])===[$id],'scene reference protected');

check_media(DTRMS_Media::referenced(['mediaFavourites'=>[['kind'=>'Logo','id'=>$id],['kind'=>'Music track','id'=>str_repeat('c',64)]]])===[$id],'pinned logo protected');

check_media(DTRMS_Media::referenced(['defaultLogoId'=>$id,'campaigns'=>[['identity'=>['logoId'=>str_repeat('b',64)]]]])===[$id,str_repeat('b',64)],'default and campaign logo references protected');

function get_option($key) {return $key==='dtrms_media_schema'?'1':null;}
function current_user_can($cap) {return $cap==='dtrms_use_studio';}
function get_current_user_id() {return $GLOBALS['media_test_owner'];}
function check_ajax_referer($action,$arg) {
    check_media($action==='dtrms_save'&&$arg==='nonce','existing nonce guard');
    if (($_POST[$arg]??'')!=='allowed') wp_send_json_error([],403);
}
function wp_unslash($value) {return $value;}
function wp_send_json_error($payload,$code=200) {throw new RuntimeException('ajax failure',$code);}
function wp_send_json_success($payload) {throw new RuntimeException($payload['data'],200);}
define('ARRAY_A','array');
$media_test_owner=17;
$wpdb=new class {
    public $prefix='wp_',$data=[];
    public function prepare($query,$owner,$id) {
        check_media(strpos($query,'WHERE user_id=%d AND id=%s')!==false,'private query scope unchanged');
        return [$owner,$id];
    }
    public function get_row($key,$type) {return $this->data[$key[0]][$key[1]]??null;}
};
function checked_read($id,$variant=null,$nonce='allowed',$code=200) {
    $_POST=['id'=>$id,'nonce'=>$nonce];
    if ($variant!==null) $_POST['variant']=$variant;
    try {DTRMS_Media::read();}
    catch (RuntimeException $error) {
        check_media($error->getCode()===$code,'artwork response: '.$error->getCode().' vs '.$code);
        return $error->getMessage();
    }
    throw new RuntimeException('Missing media response');
}
$wpdb->data[17][$id]=$img;
check_media(checked_read($id,'card')==='data:image/png;base64,'.$img['payload'],'small original fallback');
checked_read($id,'card','invalid',403);
$media_test_owner=21;
checked_read($id,'card','allowed',404);
$media_test_owner=17;

if (function_exists('imagecreatetruecolor')&&function_exists('imagepng')&&function_exists('imagejpeg')) {
    $source=imagecreatetruecolor(1440,960);
    mt_srand(42);
    for ($y=0;$y<960;$y++) for ($x=0;$x<1440;$x++) {
        imagesetpixel($source,$x,$y,mt_rand(0,0xffffff));
    }
    foreach (['png','jpeg'] as $type) {
        if ($type==='png') {
            imagealphablending($source,false);
            imagesavealpha($source,true);
            imagefilledrectangle($source,0,0,140,140,imagecolorallocatealpha($source,16,32,64,110));
        }
        ob_start();
        if ($type==='png') imagepng($source); else imagejpeg($source,null,94);
        $base64=base64_encode(ob_get_clean());
        $original='data:image/'.$type.';base64,'.$base64;
        $asset=DTRMS_Media::validate($original);
        check_media($asset&&$asset['bytes']>=65536,'large '.$type.' fixture');
        $wpdb->data[17][$asset['id']]=$asset;
        $card=checked_read($asset['id'],'card');
        $binary=base64_decode(substr($card,strpos($card,',')+1),true);
        $details=getimagesizefromstring($binary);
        check_media($details[0]===800&&$details[1]===533&&$details['mime']==='image/'.$type,'bounded proportional '.$type.' copy');
        check_media(strlen($card)<strlen($original)/2,'fixture transfers less than half the bytes');
        if ($type==='png') check_media(((imagecolorat(imagecreatefromstring($binary),10,10)>>24)&127)===110,'PNG keeps transparency');
        if ($type==='jpeg') {
            $withMarker=substr_replace(base64_decode($asset['payload']),"\xFF\xE1\x00\x0AExif\0\0AA",2,0);
            $metadata=DTRMS_Media::validate('data:image/jpeg;base64,'.base64_encode($withMarker));
            check_media($metadata&&DTRMS_Media::card_preview($metadata)===null,'JPEG metadata remains on the original path');
        }
        check_media(checked_read($asset['id'])===$original,'original remains byte-identical');
        check_media(checked_read($asset['id'],['card'])===$original,'only an explicit card option resizes');
        echo ucfirst($type).' artwork: '.strlen($original).' → '.strlen($card)." bytes\n";
    }
} else {
    $largeRow=['mime'=>'image/png','bytes'=>70000,'payload'=>str_repeat('A',95000)];
    check_media(DTRMS_Media::card_preview($largeRow)===null,'host without GD falls back without decoding');
}

check_media(DTRMS_Media::referenced(['splashArtworkId'=>$id])===[$id],'splash art is protected from cleanup');
// Use a valid tiny JPEG without depending on the optional GD extension.
$splash='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAADAAMDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDzmiiiuY8c/9k=';
$tiny=DTRMS_Media::validate($splash);
check_media(is_array($tiny),'valid splash JPEG fixture');
$wpdb->data[17][$tiny['id']]=$tiny;
check_media(DTRMS_Media::splash_data(17,$tiny['id'])===$splash,'owner can load splash art');
check_media(DTRMS_Media::splash_data(21,$tiny['id'])==='','other accounts cannot load splash art');
check_media(DTRMS_Media::splash_data(17,$id)==='','wrong type uses the default splash');
$wpdb->data[17][$tiny['id']]['bytes']=60001;
check_media(DTRMS_Media::splash_data(17,$tiny['id'])==='','larger image is never inlined into first-paint HTML');

check_media(DTRMS_Media::brand_data(17,$id)==='data:image/png;base64,'.$png,'PNG logo retained with owner-only read');
check_media(DTRMS_Media::brand_data(21,$id)===''&&DTRMS_Media::brand_data(17,'missing')==='','no private logo for another account or invalid reference');
check_media(DTRMS_Media::referenced(['businessSetups'=>[['defaultLogoId'=>str_repeat('a',64),'splashArtworkId'=>str_repeat('b',64)],['defaultLogoId'=>'invalid']]])===[str_repeat('a',64),str_repeat('b',64)],'saved business logo and splash protected from cleanup');
