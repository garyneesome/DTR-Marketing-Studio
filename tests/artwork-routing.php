<?php
define('ABSPATH',__DIR__);
require __DIR__.'/../includes/artwork.php';
function check_image($v){if(!$v){fwrite(STDERR,"Image routing test failed\n");exit(1);}}
$cf=['cloudflare_image'=>['ready'=>true],'pollinations_image'=>['ready'=>true]];
check_image(DTRMS_Artwork::order($cf,'Psychedelic','vertical')===[DTRMS_Artwork::KLEIN,DTRMS_Artwork::SCHNELL,DTRMS_Artwork::POLLI]);
check_image(DTRMS_Artwork::order($cf,'Automatic','square')[0]===DTRMS_Artwork::SCHNELL);
check_image(DTRMS_Artwork::order(['pollinations_image'=>['ready'=>true]],'Automatic','square')===[DTRMS_Artwork::POLLI]);
check_image(DTRMS_Artwork::order([],'Automatic','square')===[]);
check_image(DTRMS_Artwork::next_allowed(DTRMS_Artwork::KLEIN,404,DTRMS_Artwork::SCHNELL));
check_image(!DTRMS_Artwork::next_allowed(DTRMS_Artwork::KLEIN,429,DTRMS_Artwork::SCHNELL));
check_image(DTRMS_Artwork::next_allowed(DTRMS_Artwork::KLEIN,429,DTRMS_Artwork::POLLI));
check_image(!DTRMS_Artwork::next_allowed(DTRMS_Artwork::KLEIN,0,DTRMS_Artwork::POLLI));
check_image(DTRMS_Artwork::credit_only(['balance'=>1,'accountBalance'=>['paid'=>0,'tier'=>1]]));
check_image(!DTRMS_Artwork::credit_only(['balance'=>1,'accountBalance'=>['paid'=>1,'tier'=>1]]));
check_image(!DTRMS_Artwork::credit_only(['balance'=>1]));
check_image(!DTRMS_Artwork::credit_only(['balance'=>1,'accountBalance'=>['paid'=>0,'tier'=>0]]));
$spec=DTRMS_Artwork::request_spec(DTRMS_Artwork::KLEIN,'Neon','vertical','test-boundary');
check_image($spec['type']==='multipart/form-data; boundary=test-boundary');
check_image(strpos($spec['body'],"name=\"width\"\r\n\r\n576")!==false);
check_image(strpos($spec['body'],"name=\"height\"\r\n\r\n1024")!==false);
check_image(json_decode(DTRMS_Artwork::request_spec(DTRMS_Artwork::SCHNELL,'Neon','square')['body'],true)===['prompt'=>'Neon','steps'=>4]);
echo "Image routing checks passed\n";

check_image(DTRMS_Artwork::model_label(DTRMS_Artwork::KLEIN)===['provider'=>'Cloudflare','model'=>'FLUX.2 Klein 4B']);
check_image(DTRMS_Artwork::model_label(DTRMS_Artwork::POLLI)['provider']==='Pollinations');
