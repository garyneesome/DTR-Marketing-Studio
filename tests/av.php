<?php
define('ABSPATH',__DIR__.'/');require __DIR__.'/../includes/av.php';
function avcheck($v){if(!$v)throw new RuntimeException('AV test failed');}
avcheck(DTRMS_AV::header_ok('audio/wav','RIFF1234WAVE'));
avcheck(DTRMS_AV::header_ok('video/mp4',"\x00\x00\x00\x18ftypisom"));
avcheck(DTRMS_AV::header_ok('video/webm',"\x1a\x45\xdf\xa3xxxxwebm"));
avcheck(!DTRMS_AV::header_ok('video/mp4','<?php echo 1;'));
avcheck(DTRMS_AV::limit('image/png')===0);
$id=str_repeat('a',64);avcheck(DTRMS_AV::referenced(['campaigns'=>[['drafts'=>[['audioId'=>$id,'videoId'=>$id]]]]])===[$id]);
echo "Private media checks passed\n";
