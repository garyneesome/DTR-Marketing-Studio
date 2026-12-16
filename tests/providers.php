<?php
define('ABSPATH',__DIR__);
define('DTRMS_GROQ_KEY','test-fixture');
define('DTRMS_GROQ_FREE_CONFIRMED',true);
define('DTRMS_TAVILY_KEY','test-fixture');
define('DTRMS_TAVILY_FREE_CONFIRMED',true);
define('DTRMS_TAVILY_LIMIT',12);
require __DIR__.'/../includes/providers.php';
function check($condition,$message){if(!$condition){fwrite(STDERR,$message.PHP_EOL);exit(1);}}
check(DTRMS_Providers::configured('groq'),'Groq opt-in failed');
check(DTRMS_Providers::model('groq')==='openai/gpt-oss-20b','Groq default changed');
check(!DTRMS_Providers::configured('gemini'),'Unconfigured Gemini enabled');
check(!DTRMS_Providers::configured('cloudflare'),'Unconfigured Cloudflare enabled');
check(DTRMS_Providers::configured('tavily'),'Tavily opt-in failed');
check(DTRMS_Providers::cap('tavily')===12,'Tavily cap override failed');
check(DTRMS_Providers::cap('groq')===20,'Groq cap changed');
echo "Provider configuration checks passed\n";

class WP_Error {private $code; public function __construct($code,$message=''){$this->code=$code;}public function get_error_code(){return $this->code;}}
function is_wp_error($v){return $v instanceof WP_Error;}
function route_fixture($code,$backup='groq',$late=false,$secondError=false){
    $calls=[];$ticks=0;
    $result=DTRMS_Providers::route('gemini',$backup,'system','prompt',function($provider)use(&$calls,$code,$secondError){
        $calls[]=$provider;return count($calls)===1?($code?new WP_Error($code):'primary answer'):($secondError?new WP_Error('provider_busy'):'backup answer');
    },function($unused)use(&$ticks,$late){return $ticks++===0?0:($late?16:1);});
    return [$result,$calls];
}
foreach(['provider_cap','provider_busy'] as $code){[$r,$calls]=route_fixture($code);check($calls===['gemini','groq']&&$r['provider']==='groq'&&$r['result']==='backup answer','Approved fallback failed');}
foreach(['transport','provider_empty','provider_http','provider_invalid'] as $code){[$r,$calls]=route_fixture($code);check($calls===['gemini']&&is_wp_error($r['result']),'Unsafe fallback attempted');}
foreach(['','gemini'] as $backup){[$r,$calls]=route_fixture('provider_busy',$backup);check(count($calls)===1,'Unapproved or duplicate fallback');}
[$r,$calls]=route_fixture('provider_busy','groq',true);check(count($calls)===1,'Late fallback attempted');
[$r,$calls]=route_fixture('provider_busy','groq',false,true);check(count($calls)===2&&is_wp_error($r['result']),'Repeated retry after backup failure');
[$r,$calls]=route_fixture('');check(count($calls)===1&&$r['result']==='primary answer','Unnecessary fallback');
echo "AI routing checks passed\n";

check(DTRMS_Providers::timeout('gemini',true)===25,'Gemini test timeout');check(DTRMS_Providers::timeout('groq',true)===8,'Groq test timeout');check(DTRMS_Providers::gemini_generation('gemini-3.8-flash',true)['thinkingConfig']['thinkingLevel']==='LOW','Gemini low thinking');check(DTRMS_Providers::gemini_generation('gemini-3.8-flash',false,true)['responseMimeType']==='application/json','Structured response mode');

check(DTRMS_Providers::cap('cloudflare_image')===3,'Image default cap changed');
define('DTRMS_CLOUDFLARE_IMAGE_LIMIT',12);
check(DTRMS_Providers::cap('cloudflare_image')===12,'Explicit image cap override failed');
check(DTRMS_Providers::image_reason(false,true,0,3)==='disabled','Image opt-in reason');
check(DTRMS_Providers::image_reason(true,false,0,3)==='credentials','Image credential reason');
check(DTRMS_Providers::image_reason(true,true,3,3)==='local_cap','Image cap reason');
check(DTRMS_Providers::image_reason(true,true,2,3)==='ready','Image ready reason');

check(DTRMS_Providers::resolve_cap('cloudflare_image',0,3)===0,'Provider managed limit');
check(DTRMS_Providers::resolve_cap('gemini',0,20)===0,'Writing provider managed limit');
check(DTRMS_Providers::resolve_cap('cloudflare_image',200,3)===200,'Expanded image cap');
check(DTRMS_Providers::resolve_cap('tavily',0,100)===1,'Research retains local cap');
check(DTRMS_Providers::within_cap(500,0),'Provider managed readiness');
check(DTRMS_Providers::image_reason(true,true,500,0)==='ready','Provider managed image status');

check(DTRMS_Providers::writing_cooldown_seconds(429)===120,'Rate-limit cooldown');
check(DTRMS_Providers::writing_cooldown_seconds(503)===30,'Temporary outage cooldown');
foreach([200,400,401,403,404,500] as $code)check(DTRMS_Providers::writing_cooldown_seconds($code)===0,'Unexpected provider cooldown');
