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
