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

function artwork_route_fixture($codes,$late=false){
    $calls=[];$ticks=0;$order=[DTRMS_Artwork::KLEIN,DTRMS_Artwork::SCHNELL,DTRMS_Artwork::POLLI];
    $result=DTRMS_Artwork::route($order,function($model,$number)use(&$calls,$codes){$calls[]=$model;return ['code'=>$codes[$number-1]??200];},function()use(&$ticks,$late){return $ticks++===0?0:($late?21:1);});
    return [$result,$calls];
}
[$r,$calls]=artwork_route_fixture([404,429,200]);check_image($r['attempts']===3&&$r['result']['code']===200&&$calls===[DTRMS_Artwork::KLEIN,DTRMS_Artwork::SCHNELL,DTRMS_Artwork::POLLI]);
[$r,$calls]=artwork_route_fixture([429,200]);check_image($r['attempts']===2&&$calls===[DTRMS_Artwork::KLEIN,DTRMS_Artwork::POLLI]);
[$r,$calls]=artwork_route_fixture([404,404,200]);check_image($r['attempts']===3&&$r['result']['code']===200);
foreach([0,400,403,500,503,200] as $code){[$r,$calls]=artwork_route_fixture([$code]);check_image(count($calls)===1);}
[$r,$calls]=artwork_route_fixture([404,200],true);check_image(count($calls)===1);
[$r,$calls]=artwork_route_fixture([404,0,200]);check_image(count($calls)===2);
echo "Bounded image fallback checks passed\n";


// Distinguish an intentional local skip (no generation sent) from an
// ambiguous timeout. Account failures must skip the other Cloudflare model.
foreach(['local_cap','not_configured','provider_rate_limit'] as $reason){
    $calls=[];$r=DTRMS_Artwork::route([DTRMS_Artwork::KLEIN,DTRMS_Artwork::SCHNELL,DTRMS_Artwork::POLLI],function($model,$n)use(&$calls,$reason){$calls[]=$model;return $n===1?['code'=>0,'reason'=>$reason]:['code'=>200];});
    check_image($calls===[DTRMS_Artwork::KLEIN,DTRMS_Artwork::POLLI]&&$r['result']['code']===200);
}
foreach([401,402,429] as $code){[$r,$calls]=artwork_route_fixture([$code,200]);check_image($calls===[DTRMS_Artwork::KLEIN,DTRMS_Artwork::POLLI]&&$r['result']['code']===200);}
check_image(DTRMS_Artwork::order(['cloudflare_image'=>['ready'=>false,'reason'=>'local_cap'],'pollinations_image'=>['ready'=>true]],'Automatic','square')===[DTRMS_Artwork::POLLI]);
$message=DTRMS_Artwork::unavailable_message(['cloudflare_image'=>['reason'=>'local_cap','used'=>3,'limit'=>3],'pollinations_image'=>['reason'=>'disabled']]);
check_image(strpos($message,'3 / 3 attempts')!==false&&strpos($message,'not the provider credit balance')!==false&&strpos($message,'Pollinations: not enabled')!==false);
$message=DTRMS_Artwork::unavailable_message(['cloudflare_image'=>['reason'=>'provider_rate_limit'],'pollinations_image'=>['reason'=>'credentials']]);
check_image(strpos($message,'provider reported a rate or quota limit')!==false&&strpos($message,'connection details incomplete')!==false);
echo "Independent fallback and quota explanation checks passed\n";

$r=DTRMS_Artwork::route([DTRMS_Artwork::KLEIN,DTRMS_Artwork::POLLI],function($model,$n){return $n===1?['code'=>429,'message'=>'Quota reached.']:['code'=>0,'reason'=>'credit_unavailable','message'=>'Free credits unconfirmed.'];});
check_image($r['attempts']===2&&strpos($r['result']['message'],'Quota reached.')!==false&&strpos($r['result']['message'],'Free credits unconfirmed.')!==false);
