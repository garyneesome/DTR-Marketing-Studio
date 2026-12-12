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
