<?php
define('ABSPATH',__DIR__.'/');
require __DIR__.'/../includes/publishing.php';
function pubcheck($v){if(!$v)throw new RuntimeException('Publishing check failed');}
pubcheck(DTRMS_Publishing::delivery(['service'=>'instagram','type'=>'profile'])==='notification');
pubcheck(DTRMS_Publishing::delivery(['service'=>'facebook','type'=>'group'])==='notification');
pubcheck(DTRMS_Publishing::delivery(['service'=>'instagram','type'=>'business'])==='automatic');
pubcheck(DTRMS_Publishing::delivery(['service'=>'instagram','metadata'=>['defaultToReminders'=>true]])==='notification');
pubcheck(DTRMS_Publishing::delivery(['service'=>'tiktok'])==='automatic');
pubcheck(DTRMS_Publishing::delivery(['service'=>'tiktok','metadata'=>['defaultToReminders'=>true]])==='notification');
pubcheck(DTRMS_Publishing::matches('Short video idea','instagram'));
pubcheck(DTRMS_Publishing::matches('TikTok video','tiktok'));
pubcheck(DTRMS_Publishing::matches('Facebook post','facebook'));
pubcheck(!DTRMS_Publishing::matches('Instagram post','facebook'));
echo "Publishing validation checks passed\n";

pubcheck(DTRMS_Publishing::status_label(['state'=>'queued','status'=>'sent','delivery'=>'notification','notificationStatus'=>'notified'])==='reminder');
pubcheck(DTRMS_Publishing::status_label(['state'=>'queued','status'=>'sent','delivery'=>'notification','notificationStatus'=>'markedAsPublished'])==='marked');
pubcheck(DTRMS_Publishing::status_label(['state'=>'queued','status'=>'sent','delivery'=>'automatic'])==='published');
pubcheck(DTRMS_Publishing::status_label(['state'=>'pending'])==='uncertain');
