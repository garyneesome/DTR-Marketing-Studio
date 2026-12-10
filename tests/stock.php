<?php
define('ABSPATH',__DIR__);require __DIR__.'/../includes/stock.php';
function stockcheck($v){if(!$v)throw new RuntimeException('Stock test failed');}
stockcheck(!DTRMS_Stock::ready());
stockcheck(DTRMS_Stock::url('https://www.pexels.com/video/example-1/',['www.pexels.com'],'/video/')!=='');
stockcheck(DTRMS_Stock::url('https://www.pexels.com.evil.test/video/1/',['www.pexels.com'])==='');
stockcheck(DTRMS_Stock::url('https://user@www.pexels.com/video/1/',['www.pexels.com'])==='');
stockcheck(DTRMS_Stock::url('https://www.pexels.com:8080/video/1/',['www.pexels.com'])==='');
$v=['id'=>1,'duration'=>12,'url'=>'https://www.pexels.com/video/example-1/','user'=>['name'=>'Fixture'],'image'=>'https://images.pexels.com/videos/1.jpg','video_files'=>[['file_type'=>'video/mp4','width'=>480,'height'=>720,'link'=>'https://videos.pexels.com/1.mp4'],['file_type'=>'video/mp4','width'=>480,'height'=>720,'link'=>'https://evil.test/1.mp4']]];
$r=DTRMS_Stock::results(['videos'=>[$v,array_merge($v,['duration'=>100]),array_merge($v,['url'=>'https://evil.test/video/1'])]]);
stockcheck(count($r)===1&&$r[0]['download']==='https://videos.pexels.com/1.mp4'&&$r[0]['creator']==='Fixture');
echo "Stock footage checks passed\n";
