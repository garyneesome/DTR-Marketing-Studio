<?php
define('ABSPATH',__DIR__);
function wp_salt($scheme){return 'test-only-salt-'.$scheme;}
function get_current_blog_id(){return 1;}
function get_option($name,$default=[]){return $GLOBALS['fixture'][$name]??$default;}
require __DIR__.'/../includes/config.php';
require __DIR__.'/../includes/providers.php';
function check($ok,$msg){if(!$ok){fwrite(STDERR,$msg.PHP_EOL);exit(1);}}
check(DTRMS_Config::crypto_ready(),'OpenSSL support required for tests');
$key='fixture-secret-not-real';
$encrypted=DTRMS_Config::encrypt($key,'DTRMS_GEMINI_KEY');
check(is_string($encrypted)&&strpos($encrypted,$key)===false,'Encryption failed');
check(DTRMS_Config::decrypt($encrypted,'DTRMS_GEMINI_KEY')===$key,'Round trip failed');
check(DTRMS_Config::decrypt($encrypted,'DTRMS_GROQ_KEY')==='','Wrong field accepted');
$raw=base64_decode(substr($encrypted,3));$raw[28]=chr(ord($raw[28])^1);
check(DTRMS_Config::decrypt('v1:'.base64_encode($raw),'DTRMS_GEMINI_KEY')==='','Tamper accepted');
$GLOBALS['fixture'][DTRMS_Config::OPTION]=['DTRMS_GEMINI_KEY'=>$encrypted,'DTRMS_GEMINI_MODEL'=>'gemini-fixture','DTRMS_GEMINI_FREE_CONFIRMED'=>true,'DTRMS_GEMINI_LIMIT'=>5];
check(DTRMS_Providers::configured('gemini'),'Stored config not used');
check(DTRMS_Providers::cap('gemini')===5,'Stored cap not used');
define('DTRMS_GEMINI_FREE_CONFIRMED',false);
check(!DTRMS_Providers::configured('gemini'),'Constant opt-out not respected');
define('DTRMS_GEMINI_KEY','constant-fixture');
check(DTRMS_Providers::val('DTRMS_GEMINI_KEY')==='constant-fixture','Constant precedence failed');
echo "Encrypted configuration checks passed\n";

check(DTRMS_Config::model_ids(['models'=>[['name'=>'models/gemini-3.8-flash','supportedGenerationMethods'=>['generateContent']],['name'=>'models/gemini-flash-image','supportedGenerationMethods'=>['generateContent']],['name'=>'models/gemini-flash-live','supportedGenerationMethods'=>['generateContent']],['name'=>'models/gemini-flash-embedding','supportedGenerationMethods'=>['embedContent']]]])===['gemini-3.8-flash'],'Model filtering failed');

check(DTRMS_Providers::default_model('gemini')==='gemini-3.8-flash','Gemini default mismatch');check(DTRMS_Providers::default_model('groq')==='openai/gpt-oss-20b','Groq default mismatch');check(DTRMS_Providers::default_model('cloudflare')==='@cf/meta/llama-3.1-8b-instruct','Cloudflare default mismatch');

check(DTRMS_Config::model_candidates(['gemini-3.5-flash-lite','gemini-3.8-flash','gemini-unknown-flash'])===['gemini-3.8-flash','gemini-3.5-flash-lite'],'Preferred catalogue order failed');check(DTRMS_Config::model_candidates(['gemini-3.5-flash-lite'],'gemini-3.8-flash')===['gemini-3.5-flash-lite'],'Unavailable default not excluded');
