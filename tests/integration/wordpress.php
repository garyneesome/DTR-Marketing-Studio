<?php
// Run only through WP-CLI in the isolated CI WordPress installation.
if(!defined('WP_CLI')||!WP_CLI||!defined('ABSPATH'))exit(1);
function dtrms_ci_check($ok,$label){if(!$ok)throw new RuntimeException($label);}
class DTRMS_CI_Response extends RuntimeException {}
if(!defined('DOING_AJAX'))define('DOING_AJAX',true);
add_filter('wp_die_ajax_handler',function(){return function($message='',$title='',$args=[]){if(is_scalar($message))echo $message;throw new DTRMS_CI_Response();};});
add_filter('pre_http_request',function(){return new WP_Error('ci_external_disabled','External calls disabled during integration checks');},PHP_INT_MAX);
function dtrms_ci_ajax($action,$fields=[],$success=true,$nonce=true){
 $_SERVER['HTTPS']='on';$_SERVER['REQUEST_METHOD']='POST';
 $_POST=wp_slash(array_merge($fields,['action'=>'dtrms_'.$action,'nonce'=>$nonce?wp_create_nonce('dtrms_save'):'invalid']));
 $_REQUEST=$_POST;http_response_code(200);
 ob_start();
 try{do_action('wp_ajax_dtrms_'.$action);throw new RuntimeException('No response from '.$action);}
 catch(DTRMS_CI_Response $e){$raw=ob_get_contents();}
 finally{ob_end_clean();}
 if(!$nonce){dtrms_ci_check(trim($raw)==='-1','Invalid nonce accepted');return null;}
 $result=json_decode($raw,true);
 dtrms_ci_check(is_array($result)&&($result['success']??null)===$success,'Unexpected response for '.$action.': '.substr($raw,0,300));
 return $result['data'];
}
// Verify the actual WordPress AJAX/save boundary, not the browser's mocked state.
function dtrms_ci_weekly_handoff($owner,$other,$week,$fixture){
 $png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAD0lEQVR4nGNg+M8AQhAKABvyA/1tVLjHAAAAAElFTkSuQmCC'; // Distinct from the upgrade fixture owned by the other manager.
 $providerCalls=0;$sentMail=0;
 $blockHttp=static function()use(&$providerCalls){++$providerCalls;return new WP_Error('ci_external_disabled','External calls disabled');};
 $blockMail=static function()use(&$sentMail){++$sentMail;return false;};
 add_filter('pre_http_request',$blockHttp,PHP_INT_MAX);
 add_filter('pre_wp_mail',$blockMail,PHP_INT_MAX);
 try{
  wp_set_current_user($owner);
  dtrms_ci_check(!current_user_can('manage_options'),'Weekly fixture accidentally has admin access');
  dtrms_ci_ajax('dex_weekly_update',['mode'=>'skip','key'=>'weekly-event|Instagram','week'=>'1999-01-01'],false);
  dtrms_ci_ajax('dex_weekly_update',['mode'=>'skip','key'=>'weekly-event|Facebook','week'=>$week['week']],false);
  dtrms_ci_check(dtrms_ci_ajax('dex_weekly_status')['weekly']['skipped']===[],'Bad weekly skip changed the queue');
  $id=dtrms_ci_ajax('media_store',['image'=>$png])['id'];
  $next=$fixture;$next['revision']=0;
  $next['campaigns'][0]['link']='https://studio.test/listen/';
  $next['campaigns'][0]['drafts'][0]+= ['id'=>'kept-facebook'];
  $next['campaigns'][0]['drafts'][]=['id'=>'weekly-instagram','kind'=>'Instagram post','text'=>$week['items'][0]['drafts'][0]['text'],
   'approved'=>false,'imageId'=>$id,'batchId'=>'weekly-exact','batchLabel'=>'Dex weekly drafts','packageDate'=>current_datetime()->format('Y-m-d')];
  $stored=dtrms_ci_ajax('save',['state'=>wp_json_encode($next)]);
  dtrms_ci_check($stored['revision']===1,'Manager could not save the exact Dex draft');
  wp_set_current_user($other);
  dtrms_ci_check(dtrms_ci_ajax('dex_weekly_status')['weekly']['items']===[],'Another manager saw the private suggestion');
  dtrms_ci_ajax('media_read',['id'=>$id],false);
  dtrms_ci_check(!DTRMS_Newsletter::plan_copy(get_user_meta($other,DTR_Marketing_Studio::META,true),'weekly-event','weekly-exact'),'Another manager saw the newsletter source');
  wp_set_current_user($owner);
  $next=get_user_meta($owner,DTR_Marketing_Studio::META,true);
  $drafts=$next['campaigns'][0]['drafts'];
  dtrms_ci_check(count($drafts)===2&&$drafts[0]['text']==='Keep saved Facebook wording'&&$drafts[0]['approved']===true&&$drafts[1]['approved']===false&&$drafts[1]['batchId']==='weekly-exact','Saving Dex changed adjacent content or approval');
  dtrms_ci_check(dtrms_ci_ajax('media_read',['id'=>$id])['data']===$png,'Manager could not reopen the exact private image');
  $mail=DTRMS_Newsletter::plan_copy($next,'weekly-event','weekly-exact');
  dtrms_ci_check($mail&&$mail['url']==='https://studio.test/listen/'&&$mail['topic']==='radio'&&strpos($mail['body'],'Weekly fixture show')!==false,'Saved weekly draft could not seed the correct newsletter');
  dtrms_ci_check(dtrms_ci_ajax('pub_calendar',['revision'=>'1'])===['items'=>[],'limited'=>false,'bufferConfigured'=>false],'Saving a Dex draft created a publishing receipt');
  $approved=$next;$approved['campaigns'][0]['drafts'][1]['approved']=true;
  dtrms_ci_check(dtrms_ci_ajax('save',['state'=>wp_json_encode($approved)])['revision']===2,'Explicit approval failed');
  $next['campaigns'][0]['drafts'][1]['text']='Stale edit';
  dtrms_ci_ajax('save',['state'=>wp_json_encode($next)],false);
  dtrms_ci_check(get_user_meta($owner,DTR_Marketing_Studio::META,true)['campaigns'][0]['drafts'][1]['text']!=='Stale edit','A stale tab overwrote approved copy');
  $approved['revision']=2;
  $approved['campaigns'][0]['drafts'][1]['manualHandoffAt']=gmdate('Y-m-d\TH:i:s\Z');
  dtrms_ci_check(dtrms_ci_ajax('save',['state'=>wp_json_encode($approved)])['revision']===3,'Phone handover failed');
  $confirmed=$approved;$confirmed['revision']=3;
  unset($confirmed['campaigns'][0]['drafts'][1]['manualHandoffAt']);
  $confirmed['campaigns'][0]['drafts'][1]['manualPublishedOn']=current_datetime()->format('Y-m-d');
  dtrms_ci_check(dtrms_ci_ajax('save',['state'=>wp_json_encode($confirmed)])['revision']===4,'Manual confirmation failed');
  $confirmed['revision']=4;
  $paused=dtrms_ci_ajax('dex_weekly_update',['mode'=>'pause'])['weekly'];
  dtrms_ci_check(!$paused['enabled']&&$paused['items']===[]&&!wp_next_scheduled(DTRMS_Dex_Weekly::HOOK,[$owner]),'Weekly pause did not clear the schedule');
  dtrms_ci_check(get_user_meta($owner,DTR_Marketing_Studio::META,true)===$confirmed,'Pause changed the saved promotion or phone confirmation');
  dtrms_ci_check(dtrms_ci_ajax('pub_calendar',['revision'=>'4'])===['items'=>[],'limited'=>false,'bufferConfigured'=>false]&&$providerCalls===0&&$sentMail===0,'Dex contacted a provider or created a remote publishing record');
 }finally{
  remove_filter('pre_http_request',$blockHttp,PHP_INT_MAX);
  remove_filter('pre_wp_mail',$blockMail,PHP_INT_MAX);
 }
 echo "Dex manager: exact saved draft, private artwork, newsletter copy, stale save, manual confirmation and pause passed without sending\n";
}
function dtrms_ci_user($login,$role){
 $id=wp_insert_user(['user_login'=>$login,'user_pass'=>'ci-only-fixture-password','role'=>$role]);
 dtrms_ci_check(!is_wp_error($id),'Could not create fixture user');return $id;
}
function dtrms_ci_existing($login){$user=get_user_by('login',$login);dtrms_ci_check($user instanceof WP_User,'Missing fixture user');return $user->ID;}
function dtrms_ci_roles($with_launch=false){
 dtrms_ci_check((bool)get_role('dtrms_manager'),'Manager role not registered');
 wp_set_current_user(dtrms_ci_existing('studioadmin'));
 dtrms_ci_check(DTRMS_Access::allowed()&&DTRMS_Access::can_configure(),'Administrator permissions missing');
 wp_set_current_user(dtrms_ci_existing('studio-manager'));
 dtrms_ci_check(DTRMS_Access::allowed()&&!DTRMS_Access::can_configure(),'Manager permissions incorrect');
 dtrms_ci_ajax('config_read',[],false);
 dtrms_ci_ajax('pub_calendar',[],false,false);
 wp_set_current_user(dtrms_ci_existing('studio-customer'));
 dtrms_ci_check(!DTRMS_Access::allowed(),'Customer allowed');
 dtrms_ci_ajax('pub_calendar',[],false);
 if($with_launch){dtrms_ci_ajax('launch_status',[],false);dtrms_ci_ajax('launch_website_logo',[],false);}
}

// Exercise the registered release endpoint and the WordPress upgrader download
// filter against the actual candidate ZIP, with all external traffic mocked.
function dtrms_ci_release_update(){
 require_once ABSPATH.'wp-admin/includes/file.php';
 $previous=get_current_user_id();
 $zip='/fixtures/current.zip';
 dtrms_ci_check(is_file($zip),'Missing candidate ZIP for updater verification');
 $hash=hash_file('sha256',$zip);
 dtrms_ci_check(is_string($hash)&&strlen($hash)===64,'Candidate ZIP checksum unavailable');
 $tag='v99.0.0'; // Synthetic release metadata, not a real release or version claim.
 $base=DTRMS_Updates::REPO.'/releases/download/'.$tag.'/';
 $package=$base.'dtr-marketing-studio.zip';$checksum=$base.'SHA256SUMS.txt';
 $release=['draft'=>false,'prerelease'=>false,'tag_name'=>$tag,'assets'=>[
  ['name'=>'dtr-marketing-studio.zip','state'=>'uploaded','size'=>filesize($zip),'browser_download_url'=>$package],
  ['name'=>'SHA256SUMS.txt','state'=>'uploaded','size'=>strlen($hash)+27,'browser_download_url'=>$checksum]
 ]];
 $calls=[];$checksumMode='valid';
 $mock=function($pre,$args,$url)use(&$calls,&$checksumMode,$release,$package,$checksum,$zip,$hash){
  $calls[]=$url;
  $response=function($code,$body,$filename=null){return ['headers'=>[],'body'=>$body,'response'=>['code'=>$code,'message'=>'Fixture'],'cookies'=>[],'filename'=>$filename];};
  if($url===DTRMS_Updates::API)return $response(200,wp_json_encode($release));
  if($url===$checksum){
   if($checksumMode==='missing')return $response(404,'');
   return $response(200,($checksumMode==='invalid'?str_repeat('0',64):$hash)."  dtr-marketing-studio.zip\n");
  }
  if($url===$package){
   dtrms_ci_check(!empty($args['stream'])&&is_string($args['filename']??null),'WordPress download did not request a temporary file');
   dtrms_ci_check(copy($zip,$args['filename']),'Could not stream candidate package into fixture');
   return $response(200,'',$args['filename']);
  }
  throw new RuntimeException('Unexpected HTTP request in release fixture: '.$url);
 };
 delete_site_transient(DTRMS_Updates::CACHE);
 add_filter('pre_http_request',$mock,PHP_INT_MAX,3);
 try{
  wp_set_current_user(dtrms_ci_existing('studio-customer'));
  dtrms_ci_ajax('release_status',[],false);
  dtrms_ci_check($calls===[],'Unauthorised release status reached GitHub');
  wp_set_current_user(dtrms_ci_existing('studio-manager'));
  dtrms_ci_ajax('release_status',[],false,false);
  dtrms_ci_check($calls===[],'Invalid release nonce reached GitHub');
  $manager=dtrms_ci_ajax('release_status');
  dtrms_ci_check($manager['status']==='ok'&&$manager['version']==='99.0.0'&&$manager['canInstall']===false&&!isset($manager['installUrl']),'Manager release permission incorrect');
  wp_set_current_user(dtrms_ci_existing('studioadmin'));
  $admin=dtrms_ci_ajax('release_status');
  dtrms_ci_check($admin['version']==='99.0.0'&&$admin['canInstall']===true,'Admin release status incorrect');
  $query=[];parse_str((string)wp_parse_url($admin['installUrl']??'',PHP_URL_QUERY),$query);
  dtrms_ci_check(($query['action']??'')==='dtrms_install_release'&&wp_verify_nonce($query['_wpnonce']??'','dtrms_install_release'),'Admin installation URL nonce invalid');
  dtrms_ci_check($calls===[DTRMS_Updates::API],'Release cache failed to reuse the API response');
  $plugin=DTRMS_Updates::plugin();
  $offer=apply_filters('update_plugins_github.com',false,[],$plugin,[]);
  dtrms_ci_check(is_array($offer)&&$offer['new_version']==='99.0.0'&&$offer['package']===$package,'WordPress update filter did not offer the official package');
  dtrms_ci_check(apply_filters('update_plugins_github.com',false,[],'other/plugin.php',[])===false,'Unrelated plugin update was intercepted');
  $file=apply_filters('upgrader_pre_download',false,$package,null,[]);
  dtrms_ci_check(is_string($file)&&is_file($file)&&hash_file('sha256',$file)===$hash,'WordPress download hook did not verify the actual ZIP');
  unlink($file);
  $checksumMode='invalid';
  $bad=apply_filters('upgrader_pre_download',false,$package,null,[]);
  dtrms_ci_check(is_wp_error($bad)&&$bad->get_error_code()==='dtrms_checksum_mismatch','WordPress download hook accepted a mismatched checksum');
  $checksumMode='missing';$before=count($calls);
  $bad=apply_filters('upgrader_pre_download',false,$package,null,[]);
  dtrms_ci_check(is_wp_error($bad)&&$bad->get_error_code()==='dtrms_checksum_unavailable'&&count($calls)===$before+1,'Missing checksum did not block package download');
  dtrms_ci_check(apply_filters('upgrader_pre_download',false,'https://example.test/other.zip',null,[])===false,'Unrelated package download was intercepted');
 }finally{
  remove_filter('pre_http_request',$mock,PHP_INT_MAX);
  delete_site_transient(DTRMS_Updates::CACHE);
  wp_set_current_user($previous);
 }
 echo "WordPress release discovery, permissions, cache and package integrity checks passed\n";
}

// Exercise actual WordPress private state and cleanup for saved business setups.
function dtrms_ci_saved_businesses($original,$other){
 global $wpdb;
 $owner=dtrms_ci_user('studio-setup-fixture','dtrms_manager');
 wp_set_current_user($owner);
 dtrms_ci_check(!current_user_can('manage_options'),'Setup fixture must be a manager');
 $png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX9sAAAAASUVORK5CYII=';
 $second='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAD0lEQVR4nGNg+M8AQhAKABvyA/1tVLjHAAAAAElFTkSuQmCC';
 $orphan='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAADAAMDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDzmiiiuY8c/9k=';
 $logo=dtrms_ci_ajax('media_store',['image'=>$png])['id'];
 $splash=dtrms_ci_ajax('media_store',['image'=>$second])['id'];
 $unused=dtrms_ci_ajax('media_store',['image'=>$orphan])['id'];
 dtrms_ci_check(count(array_unique([$logo,$splash,$unused]))===3,'Invalid setup image fixture');
 $previous=['key'=>'["dtr","","dark trooper recordings"]','profile'=>['id'=>'dtr','label'=>'Dark Trooper Recordings'],'brand'=>'Dark Trooper Recordings','defaultPromotionUrl'=>'https://dtr.example.test/','sourceWebsite'=>'https://dtr.example.test/','studioTheme'=>['accent'=>'#123456','background'=>'#eeeeee','text'=>'#222222','sections'=>'brand'],'creationDefaults'=>['tone'=>'Friendly','theme'=>'Jungle green','videoStyle'=>'Liquid Chrome','platforms'=>['TikTok video']],'defaultLogoId'=>$logo,'splashArtworkId'=>$splash,'splashBackground'=>'#222222','social'=>true,'email'=>false];
 $drafts=[['id'=>'fixture-release','name'=>'Saved artist campaign','businessType'=>'Dark Trooper Recordings','businessBrand'=>'Dark Trooper Recordings','drafts'=>[['id'=>'saved-post','kind'=>'Facebook post','text'=>'Do not replace this draft.','approved'=>true]]]];
 $state=['revision'=>0,'brand'=>'Riverside Café','businessProfile'=>['id'=>'coffee','label'=>'Coffee shop'],'defaultPromotionUrl'=>'https://cafe.example.test/','campaigns'=>$drafts,'businessSetups'=>[$previous],'launchSetup'=>['social'=>false,'email'=>true,'done'=>true]];
 dtrms_ci_check(dtrms_ci_ajax('save',['state'=>wp_json_encode($state)])['revision']===1,'Saved setup metadata did not persist');
 $state['revision']=1;
 dtrms_ci_check(get_user_meta($owner,DTR_Marketing_Studio::META,true)===$state,'Saved setup metadata changed after saving');
 // Make the three independent fixture images eligible for cleanup.
 $table=$wpdb->prefix.'dtrms_media';
 dtrms_ci_check($wpdb->update($table,['created_at'=>gmdate('Y-m-d H:i:s',time()-172800)],['user_id'=>$owner])===3,'Could not age setup media fixture');
 dtrms_ci_check(dtrms_ci_ajax('media_cleanup')['removed']===1,'Cleanup did not remove only the unused artwork');
 dtrms_ci_check(dtrms_ci_ajax('media_read',['id'=>$logo])['data']===$png,'Saved business logo was removed');
 dtrms_ci_check(dtrms_ci_ajax('media_read',['id'=>$splash])['data']===$second,'Saved business splash was removed');
 dtrms_ci_ajax('media_read',['id'=>$unused],false);
 wp_set_current_user($other);
 dtrms_ci_ajax('media_read',['id'=>$logo],false);dtrms_ci_ajax('media_read',['id'=>$splash],false);
 dtrms_ci_check(get_user_meta($other,DTR_Marketing_Studio::META,true)==='','Another manager received the saved business setup');
 dtrms_ci_check(dtrms_ci_ajax('session')['revision']===0,'Other manager received an incorrect revision');
 wp_set_current_user($owner);
 // Simulate the confirmed restoration of only the saved brand settings.
 $state['brand']=$previous['brand'];$state['businessProfile']=$previous['profile'];
 foreach(['defaultPromotionUrl','sourceWebsite','studioTheme','creationDefaults','defaultLogoId','splashArtworkId','splashBackground'] as $field)$state[$field]=$previous[$field];
 dtrms_ci_check(dtrms_ci_ajax('save',['state'=>wp_json_encode($state)])['revision']===2,'Could not restore saved business setup');
 $actual=get_user_meta($owner,DTR_Marketing_Studio::META,true);
 dtrms_ci_check($actual['campaigns']===$drafts&&$actual['defaultLogoId']===$logo&&$actual['splashArtworkId']===$splash,'Restoring the saved setup changed campaign drafts or artwork references');
 dtrms_ci_check(dtrms_ci_ajax('pub_calendar',['revision'=>'2'])['items']===[],'Saving a business setup created a publishing record');
 $session=dtrms_ci_ajax('session');
 dtrms_ci_check($session['revision']===2&&(int)$session['user']===$owner&&!isset($session['state'])&&!isset($session['brand']),'Session revision leaked workspace data or was incorrect');
 $state['brand']='Stale café tab';
 dtrms_ci_ajax('save',['state'=>wp_json_encode($state)],false);
 dtrms_ci_check(get_user_meta($owner,DTR_Marketing_Studio::META,true)===$actual,'Stale tab replaced newer workspace');
 wp_set_current_user($original);
 echo "Saved business setups: actual WordPress save, manager isolation and artwork cleanup passed\n";
}

$mode=$args[0]??'';$version=$args[1]??'';
dtrms_ci_check(DTR_Marketing_Studio::VERSION===$version,'Wrong installed plugin version');
if($mode==='seed'){
 dtrms_ci_user('studio-manager','dtrms_manager');dtrms_ci_user('studio-other','dtrms_manager');dtrms_ci_user('studio-customer','subscriber');
 dtrms_ci_roles();$uid=dtrms_ci_existing('studio-manager');wp_set_current_user($uid);
 $png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX9sAAAAASUVORK5CYII=';
 $image=dtrms_ci_ajax('media_store',['image'=>$png])['id'];
 $wav='RIFF'.pack('V',40).'WAVEfmt '.pack('VvvVVvv',16,1,1,8000,8000,1,8).'data'.pack('V',4).str_repeat(chr(128),4);
 $audio=hash('sha256',$wav);
 dtrms_ci_ajax('av_begin',['id'=>$audio,'mime'=>'audio/wav','bytes'=>(string)strlen($wav)]);
 dtrms_ci_ajax('av_put',['id'=>$audio,'part'=>'0','payload'=>base64_encode($wav)]);
 dtrms_ci_ajax('av_finish',['id'=>$audio]);
 $state=['revision'=>0,'campaigns'=>[['id'=>'release','name'=>"Existing EP — Mike's release",'drafts'=>[['id'=>'post','kind'=>'Instagram post','text'=>'Original caption','approved'=>true,'imageId'=>$image,'manualHandoffAt'=>'2026-12-01T10:00:00Z'],['id'=>'audio','kind'=>'TikTok video','audioId'=>$audio]]]],'mediaFavourites'=>[['kind'=>'Logo','id'=>$image]]];
 dtrms_ci_check(dtrms_ci_ajax('save',['state'=>wp_json_encode($state)])['revision']===1,'Initial save failed');
 $state['revision']=1;dtrms_ci_check(get_user_meta($uid,DTR_Marketing_Studio::META,true)===$state,'Database state differs');
 $receipt='dtrms_pub_'.hash('sha256',$uid.'|release|post|fixture-channel');
 add_option($receipt,['state'=>'pending','channel'=>'Fixture channel'],'',false);
 dtrms_ci_ajax('pub_receipt',['campaign'=>'release','draft'=>'post','channel'=>'fixture-channel']);
 $provider=DTRMS_Config::encrypt('fixture-only-provider','DTRMS_GEMINI_KEY');
 $buffer=DTRMS_Config::encrypt('fixture-only-buffer',DTRMS_Publishing::AAD);
 dtrms_ci_check(is_string($provider)&&is_string($buffer),'Encryption unavailable');
 update_option(DTRMS_Config::OPTION,['DTRMS_GEMINI_KEY'=>$provider],false);
 update_user_meta($uid,DTRMS_Publishing::KEY,$buffer);
 update_option('dtrms_ci_expected',['state'=>$state,'png'=>$png,'wav'=>base64_encode($wav),'receipt'=>$receipt,'provider'=>$provider,'buffer'=>$buffer],false);
}elseif(in_array($mode,['verify','restored','rollback-code'],true)){
 dtrms_ci_roles($mode==='verify');$expected=get_option('dtrms_ci_expected');dtrms_ci_check(is_array($expected),'Missing pre-upgrade fixture');
 $uid=dtrms_ci_existing('studio-manager');wp_set_current_user($uid);
 $state=get_user_meta($uid,DTR_Marketing_Studio::META,true);
 $wanted=$expected['state'];if($mode==='rollback-code'){$wanted['revision']=2;$wanted['campaigns'][0]['name']='Updated after upgrade';}
 dtrms_ci_check($state===$wanted,'Upgrade or recovery changed saved workspace unexpectedly');
 $image=$state['campaigns'][0]['drafts'][0]['imageId'];$audio=$state['campaigns'][0]['drafts'][1]['audioId'];
 dtrms_ci_check(dtrms_ci_ajax('media_read',['id'=>$image])['data']===$expected['png'],'Artwork not preserved');
 dtrms_ci_check(dtrms_ci_ajax('av_read',['id'=>$audio,'part'=>'0'])['payload']===$expected['wav'],'Audio not preserved');
 $calendar=dtrms_ci_ajax('pub_calendar',['revision'=>(string)$wanted['revision']]);
 if($mode==='verify')dtrms_ci_check($calendar['bufferConfigured']===true,'A saved Buffer key was not detected');
 dtrms_ci_check(count($calendar['items'])===1&&$calendar['items'][0]['key']===$expected['receipt']&&$calendar['items'][0]['receipt']['state']==='pending','Publishing record not preserved');
 dtrms_ci_check(get_option(DTRMS_Config::OPTION)['DTRMS_GEMINI_KEY']===$expected['provider']&&DTRMS_Config::decrypt($expected['provider'],'DTRMS_GEMINI_KEY')==='fixture-only-provider','Provider configuration not preserved');
 dtrms_ci_check(get_user_meta($uid,DTRMS_Publishing::KEY,true)===$expected['buffer']&&DTRMS_Config::decrypt($expected['buffer'],DTRMS_Publishing::AAD)==='fixture-only-buffer','Buffer credentials not preserved');
 wp_set_current_user(dtrms_ci_existing('studio-other'));
 dtrms_ci_ajax('media_read',['id'=>$image],false);dtrms_ci_ajax('av_read',['id'=>$audio,'part'=>'0'],false);
 dtrms_ci_check(dtrms_ci_ajax('pub_calendar',['revision'=>'0'])['items']===[],'Other user can see publishing records');
 if($mode==='verify')dtrms_ci_check(dtrms_ci_ajax('pub_calendar',['revision'=>'0'])['bufferConfigured']===false,'Buffer setup should remain private to each user');
 dtrms_ci_check(get_user_meta(get_current_user_id(),DTR_Marketing_Studio::META,true)==='','Other user can see workspace');
 wp_set_current_user($uid);
 // A code-only rollback must preserve subsequent saves. A database restore must
 // return exactly to the snapshot, including readable encrypted configuration.
 if($mode!=='verify'){
  echo 'WordPress integration '.$mode.' passed on '.get_bloginfo('version').' / Studio '.$version.PHP_EOL;
  return;
 }
 dtrms_ci_release_update();
 dtrms_ci_saved_businesses($uid,dtrms_ci_existing('studio-other'));
 foreach(['535 login'=>'authentication','451 retry'=>'temporary','550 5.1.1 unknown'=>'invalid mailbox','unknown'=>'connection'] as $response=>$expectedHint)
  dtrms_ci_check(strpos(DTRMS_Newsletter::failure_hint($response),$expectedHint)!==false,'Incorrect delivery guidance');
 wp_set_current_user(dtrms_ci_existing('studio-other'));
 $owner=get_current_user_id();
 $sample=['campaigns'=>[['id'=>'music','type'=>'Music release','date'=>current_datetime()->format('Y-m-d'),'name'=>'Test single']]];
 update_user_meta($owner,DTR_Marketing_Studio::META,$sample);
 dtrms_ci_ajax('background',['mode'=>'weekly'],false,false);
 $batch=dtrms_ci_ajax('background',['mode'=>'weekly'])['background'];
 dtrms_ci_check(count($batch['items'])===1&&count($batch['items'][0]['social'])===3&&wp_next_scheduled(DTRMS_Dex::HOOK,[$owner]),'Missing background caption');
 do_action(DTRMS_Dex::HOOK,$owner);
 dtrms_ci_check(DTRMS_Dex::read($owner)===$batch&&!DTRMS_Dex::read($uid),'Repeat or isolation error');
 $schedule=wp_next_scheduled(DTRMS_Dex::HOOK,[$owner]);
 $sample['campaigns'][0]['name']='Renamed single';
 $sample['campaigns'][]=['id'=>'bad-date','type'=>'Music release','date'=>current_datetime()->format('Y-m-d').'junk','name'=>'Invalid date'];
 $sample['campaigns'][]=['id'=>'next-window','type'=>'Event','date'=>$batch['next'],'name'=>'Next window'];
 update_user_meta($owner,DTR_Marketing_Studio::META,$sample);
 dtrms_ci_ajax('background',['mode'=>'refresh'],false,false);
 $refreshed=dtrms_ci_ajax('background',['mode'=>'refresh'])['background'];
 dtrms_ci_check(count($refreshed['items'])===1&&$refreshed['items'][0]['name']==='Renamed single'&&strpos($refreshed['items'][0]['copy'],'Renamed single')!==false,'Refresh did not use the current campaign');
 dtrms_ci_check($refreshed['next']===$batch['next']&&wp_next_scheduled(DTRMS_Dex::HOOK,[$owner])===$schedule&&!DTRMS_Dex::read($uid),'Refresh changed schedule or another workspace');
 dtrms_ci_ajax('background',['mode'=>'off']);
 dtrms_ci_check(!wp_next_scheduled(DTRMS_Dex::HOOK,[$owner])&&!DTRMS_Dex::read($owner),'Schedule still active');
 dtrms_ci_ajax('background',['mode'=>'refresh'],false);
 delete_user_meta($owner,DTR_Marketing_Studio::META);
 dtrms_ci_ajax('dex_weekly_update',['mode'=>'start'],false,false);
 $initial=dtrms_ci_ajax('dex_weekly_update',['mode'=>'start'])['weekly'];
 dtrms_ci_check($initial['enabled']&&$initial['items']===[]&&wp_next_scheduled(DTRMS_Dex_Weekly::HOOK,[$owner]),'Dex weekly opt-in failed');
 $weekFixture=['campaigns'=>[['id'=>'weekly-event','type'=>'Radio show','name'=>'Weekly fixture show','date'=>current_datetime()->format('Y-m-d'),'drafts'=>[['kind'=>'Facebook post','text'=>'Keep saved Facebook wording','approved'=>true]]]]];
 update_user_meta($owner,DTR_Marketing_Studio::META,$weekFixture);
 wp_set_current_user(0);
 do_action(DTRMS_Dex_Weekly::HOOK,$owner);
 do_action(DTRMS_Dex_Weekly::HOOK,$owner);
 wp_set_current_user($owner);
 $week=dtrms_ci_ajax('dex_weekly_status')['weekly'];
 dtrms_ci_check(count($week['items'])===1&&array_column($week['items'][0]['drafts'],'platform')===['Instagram'],'Background Dex did not prepare a new platform with Studio closed');
 dtrms_ci_check(get_user_meta($owner,DTR_Marketing_Studio::META,true)===$weekFixture,'Background Dex edited the canonical workspace');
 $skipped=dtrms_ci_ajax('dex_weekly_update',['mode'=>'skip','key'=>'weekly-event|Instagram','week'=>$week['week']])['weekly'];
 dtrms_ci_check($skipped['skipped']===['weekly-event|Instagram'],'Weekly skip lost');
 $laterFixture=$weekFixture;
 $laterFixture['campaigns'][]=['id'=>'weekly-late','type'=>'Event','name'=>'Later campaign addition','date'=>current_datetime()->modify('+1 day')->format('Y-m-d'),'link'=>'https://example.org/event/?ref=studio&show=1','identity'=>['name'=>'Studio QA identity'],'notes'=>'Private event note'];
 $weeklySchedule=wp_next_scheduled(DTRMS_Dex_Weekly::HOOK,[$owner]);
 update_user_meta($owner,DTR_Marketing_Studio::META,$laterFixture);
 dtrms_ci_ajax('dex_weekly_status',['refresh'=>'1'],false,false);
 dtrms_ci_check(dtrms_ci_ajax('dex_weekly_status')['weekly']===$skipped,'Plain or invalid status refreshed the weekly queue');
 $reopened=dtrms_ci_ajax('dex_weekly_status',['refresh'=>'1'])['weekly'];
 dtrms_ci_check(array_column($reopened['items'],'id')===['weekly-event','weekly-late']&&$reopened['skipped']===$skipped['skipped'],'Reopening Dex did not pick up the late campaign or lost a skip');
 $eventCaptions=array_column($reopened['items'][1]['drafts'],'text','platform');
 dtrms_ci_check(strpos($eventCaptions['Facebook'],"Event details:\nhttps://example.org/event/?ref=studio&show=1")!==false&&strpos($eventCaptions['Facebook'],'— Studio QA identity')!==false,'Weekly Facebook draft did not preserve the saved destination and identity');
 dtrms_ci_check(strpos($eventCaptions['Instagram'],'https://')===false&&strpos(implode(' ',$eventCaptions),'Private event note')===false,'Private fields or raw Instagram URL leaked into a draft');
 dtrms_ci_check(wp_next_scheduled(DTRMS_Dex_Weekly::HOOK,[$owner])===$weeklySchedule&&get_user_meta($owner,DTR_Marketing_Studio::META,true)===$laterFixture,'Refreshing Dex changed saved campaigns or schedule');
 $laterFixture['campaigns'][1]['date']=current_datetime()->modify('+10 days')->format('Y-m-d');
 update_user_meta($owner,DTR_Marketing_Studio::META,$laterFixture);
 wp_set_current_user(0);
 do_action(DTRMS_Dex_Weekly::HOOK,$owner);
 wp_set_current_user($owner);
 dtrms_ci_check(dtrms_ci_ajax('dex_weekly_status')['weekly']===$skipped,'Background Dex did not remove a rescheduled suggestion');
 update_user_meta($owner,DTR_Marketing_Studio::META,$weekFixture);
 wp_set_current_user($uid);
 dtrms_ci_check(dtrms_ci_ajax('dex_weekly_status')['weekly']['items']===[],'Weekly drafts leaked between managers');
 wp_set_current_user(dtrms_ci_existing('studio-customer'));
 dtrms_ci_ajax('dex_weekly_status',[],false);
 wp_set_current_user($owner);
 dtrms_ci_ajax('dex_weekly_update',['mode'=>'pause']);
 dtrms_ci_check(!wp_next_scheduled(DTRMS_Dex_Weekly::HOOK,[$owner]),'Paused weekly event remained scheduled');
 DTRMS_Dex_Weekly::delete_user($owner);
 $freshWeek=dtrms_ci_ajax('dex_weekly_update',['mode'=>'start'])['weekly'];
 dtrms_ci_check(!$freshWeek['storyEnabled'],'Weekly Story suggestions were on by default');
 $withStory=dtrms_ci_ajax('dex_weekly_update',['mode'=>'story-on'])['weekly'];
 dtrms_ci_check($withStory['storyEnabled']&&array_column($withStory['items'][0]['drafts'],'platform')===['Instagram','Story'],'Weekly Story opt-in did not keep feed suggestions');
 $storySkip=dtrms_ci_ajax('dex_weekly_update',['mode'=>'skip','key'=>'weekly-event|Story','week'=>$withStory['week']])['weekly'];
 dtrms_ci_check($storySkip['skipped']===['weekly-event|Story'],'Weekly Story skip was not persisted');
 $withoutStory=dtrms_ci_ajax('dex_weekly_update',['mode'=>'story-off'])['weekly'];
 dtrms_ci_check(!$withoutStory['storyEnabled']&&$withoutStory['items']===$freshWeek['items']&&get_user_meta($owner,DTR_Marketing_Studio::META,true)===$weekFixture,'Turning Stories off affected feed or saved drafts');
 dtrms_ci_check(!$freshWeek['tiktokEnabled'],'TikTok must be off by default');
 dtrms_ci_ajax('dex_weekly_update',['mode'=>'tiktok-on'],false,false);
 $withVideo=dtrms_ci_ajax('dex_weekly_update',['mode'=>'tiktok-on'])['weekly'];
 dtrms_ci_check($withVideo['tiktokEnabled']&&!$withVideo['storyEnabled']&&array_column($withVideo['items'][0]['drafts'],'platform')===['Instagram','TikTok'],'Weekly TikTok opt-in changed the regular feed or other format');
 $withoutVideo=dtrms_ci_ajax('dex_weekly_update',['mode'=>'tiktok-off'])['weekly'];
 dtrms_ci_check(!$withoutVideo['tiktokEnabled']&&$withoutVideo['items']===$freshWeek['items']&&get_user_meta($owner,DTR_Marketing_Studio::META,true)===$weekFixture,'Turning TikTok suggestions off changed saved campaigns');
 DTRMS_Dex_Weekly::delete_user($owner);
 $freshWeek=dtrms_ci_ajax('dex_weekly_update',['mode'=>'start'])['weekly'];
 dtrms_ci_weekly_handoff($owner,$uid,$freshWeek,$weekFixture);
 DTRMS_Dex_Weekly::delete_user($owner);
 delete_user_meta($owner,DTR_Marketing_Studio::META);
 wp_set_current_user($uid);
 // Exercise local double opt-in with all outgoing mail intercepted.
 global $wpdb;
 $shopItem=['id'=>42,'title'=>'Mentoring course','status'=>'publish','visibility'=>'hidden','passwordProtected'=>false,'inStock'=>true,'link'=>'https://example.org/course','summary'=>'<b>Guided sessions</b>','priceLabel'=>'£125','onSale'=>true,'image'=>'https://example.org/course.jpg'];
 $emailCopy=DTRMS_Newsletter::product_copy($shopItem);
 dtrms_ci_check($emailCopy['topic']==='education'&&$emailCopy['product']['visibility']==='hidden'&&strpos($emailCopy['body'],'Guided sessions')!==false,'Newsletter product draft');
 foreach([['status'=>'draft'],['inStock'=>false],['passwordProtected'=>true],['link'=>'']] as $invalid)
  dtrms_ci_check(!DTRMS_Newsletter::product_copy($invalid+$shopItem),'Unavailable newsletter product accepted');
 $revised=DTRMS_Newsletter::product_copy(['priceLabel'=>'£135']+$shopItem);
 dtrms_ci_check($revised['snapshot']!==$emailCopy['snapshot'],'Stale price not detected');
 $renderMail=new ReflectionMethod(DTRMS_Newsletter::class,'preview');
 if(PHP_VERSION_ID<80100)$renderMail->setAccessible(true);
 dtrms_ci_check(strpos($renderMail->invoke(null,$emailCopy),'<img')===false&&strpos($renderMail->invoke(null,['art'=>true]+$emailCopy),'course.jpg')!==false,'Newsletter artwork permission');
 $planned=['campaigns'=>[['id'=>'radio1','type'=>'Radio show','name'=>'Breakbeat Kulture','link'=>'https://example.org/listen','drafts'=>[['batchId'=>'monthly','batchLabel'=>'Dex monthly promotion','kind'=>'Facebook post','text'=>"Tune in on Friday! #music\nhttps://example.org/listen"]]]]];
 $prepared=DTRMS_Newsletter::plan_copy($planned,'radio1','monthly');
 dtrms_ci_check($prepared['topic']==='radio'&&strpos($prepared['body'],'Tune in')!==false&&strpos($prepared['body'],'#music')===false&&strpos($prepared['body'],'https://')===false,'Newsletter adaptation');
 $weeklyPlan=['campaigns'=>[['id'=>'wk','type'=>'Radio show','name'=>'Radio this week','link'=>'https://example.org/listen','drafts'=>[
  ['batchId'=>'selected','batchLabel'=>'Dex weekly drafts','kind'=>'Facebook post','contactId'=>'private','text'=>'Never include private outreach'],
  ['batchId'=>'selected','batchLabel'=>'Dex weekly drafts','kind'=>'Instagram post','text'=>"Tune in this Friday.\n\nSave the date and tag someone who should know. #IndependentMusic"]
 ]]]];
 $weeklyCopy=DTRMS_Newsletter::plan_copy($weeklyPlan,'wk','selected');
 dtrms_ci_check($weeklyCopy&&$weeklyCopy['topic']==='radio'&&$weeklyCopy['url']==='https://example.org/listen'&&strpos($weeklyCopy['body'],'Tune in')!==false&&strpos($weeklyCopy['body'],'tag someone')===false&&strpos($weeklyCopy['body'],'private outreach')===false,'Wrong weekly newsletter copy, link or audience topic');
 dtrms_ci_check(!DTRMS_Newsletter::plan_copy($weeklyPlan,['wk'],'selected')&&!DTRMS_Newsletter::plan_copy($weeklyPlan,'wk','unselected'),'Unexpected newsletter source accepted');
 dtrms_ci_check(!DTRMS_Newsletter::plan_copy($planned,'other','monthly')&&!DTRMS_Newsletter::plan_copy($planned,'radio1','old'),'Unrelated plan selected');
 foreach(['radio'=>'RADIO & EVENTS','music'=>'RELEASE NEWS','shop'=>'FROM THE SHOP','education'=>'MENTORING & EDUCATION'] as $topic=>$heading){
  $html=$renderMail->invoke(null,['topic'=>$topic]+$prepared,'https://example.org/manage');
  dtrms_ci_check(strpos($html,$heading)!==false&&strpos($html,'https://example.org/manage')!==false,'Email layout or unsubscribe missing');
 }
 $planned['campaigns'][]=['id'=>'ep','type'=>'Music release','name'=>'Test EP','link'=>'https://example.org/ep','drafts'=>[['batchId'=>'weekly','batchLabel'=>'Dex weekly promotion','kind'=>'Instagram post','text'=>'New release']]];
 $digest=DTRMS_Newsletter::roundup($planned,[['radio1','monthly'],['ep','weekly']]);
 $digestHtml=$renderMail->invoke(null,$digest,'https://example.org/manage');
 dtrms_ci_check(count($digest['sections'])===2&&strpos($digestHtml,'Breakbeat Kulture')!==false&&strpos($digestHtml,'Test EP')!==false&&substr_count($digestHtml,'href="https://example.org/manage"')===1&&substr_count($digestHtml,'href="https://example.org/manage?view=unsubscribe"')===1,'Roundup sections');
 dtrms_ci_check(!DTRMS_Newsletter::roundup($planned,[['radio1','monthly'],['radio1','monthly']]),'Duplicate campaign in roundup');
 $calendarPlan=$planned;
 $calendarPlan['campaigns'][0]['drafts'][0]['packageDate']='2027-01-14';
 $calendarPlan['campaigns'][1]['drafts'][0]['packageDate']='2027-01-03';
 $calendarPlan['campaigns'][1]['drafts'][]=$calendarPlan['campaigns'][1]['drafts'][0];
 $suggestion=DTRMS_Newsletter::monthly($calendarPlan,'2026-12-22');
 dtrms_ci_check(count($suggestion['sections'])===2&&$suggestion['sections'][0]['subject']==='Test EP'&&strpos($suggestion['subject'],'2027')!==false,'Monthly selection or year rollover');
 dtrms_ci_check(!DTRMS_Newsletter::monthly($calendarPlan,'2027-01-04'),'Past date or duplicate in monthly digest');
 $calendarPlan['campaigns'][0]['drafts'][0]['packageDate']='2026-12-24';
 dtrms_ci_check(!DTRMS_Newsletter::monthly($calendarPlan,'2026-12-22'),'Combined different months');
 // A weekly preview does not infer approval from a different platform in the same promotion.
 $digestDraft=['id'=>'ig-current','batchId'=>'selected','batchLabel'=>'Dex weekly drafts','kind'=>'Instagram post','approved'=>true,'packageDate'=>'2027-01-01','text'=>'Public tune-in details'];
 $futureDigest=['campaigns'=>[
  ['id'=>'current','name'=>'Current radio','type'=>'Radio show','date'=>'2027-01-02','link'=>'https://example.org/listen','drafts'=>[
   ['id'=>'fb-unapproved','kind'=>'Facebook post','approved'=>false,'text'=>'Unapproved sibling text']+$digestDraft,
   ['id'=>'fb-contact','kind'=>'Facebook post','contactId'=>'outreach','text'=>'Private outreach']+$digestDraft,
   $digestDraft,
   ['id'=>'ig-duplicate','text'=>'Duplicate campaign']+$digestDraft]],
  ['id'=>'too-late','name'=>'Too late','date'=>'2027-01-07','drafts'=>[['packageDate'=>'2027-01-07']+$digestDraft]],
  ['id'=>'past','name'=>'Past campaign','date'=>'2026-12-29','drafts'=>[$digestDraft]],
  ['id'=>'unavailable','name'=>'Missing product','nativeProductId'=>999999,'drafts'=>[$digestDraft]],
  ['id'=>'next','name'=>'Weekend release','date'=>'2027-01-05','drafts'=>[['packageDate'=>'2027-01-05','text'=>'Next public release']+$digestDraft]],
 ]];
 $digestMeta=get_user_meta($uid,'_dtrms_newsletter_draft_'.get_current_blog_id(),true);
 $digestQueue=get_option(DTRMS_Newsletter::JOB);
 $roundWeek=DTRMS_Newsletter::weekly_digest($futureDigest,'2026-12-31');
 dtrms_ci_check($roundWeek&&array_column($roundWeek['sections'],'subject')===['Current radio','Weekend release']&&$roundWeek['sections'][0]['body']==='Public tune-in details'&&$roundWeek['personalised'],'Wrong weekly newsletter approval, order, deduplication or dates');
 dtrms_ci_check(!DTRMS_Newsletter::weekly_digest($futureDigest,'2027-01-08')&&!DTRMS_Newsletter::weekly_digest($futureDigest,'2027-02-30'),'Weekly newsletter should skip when there are no eligible sources');
 dtrms_ci_check(get_user_meta($uid,'_dtrms_newsletter_draft_'.get_current_blog_id(),true)===$digestMeta&&get_option(DTRMS_Newsletter::JOB)===$digestQueue,'Reading weekly newsletter changed draft or queue');
 $mailbox=[];
 $capture=function($unused,$args)use(&$mailbox){$mailbox[]=$args;return true;};
 add_filter('pre_wp_mail',$capture,999,2);
 // Run the saved-preview delivery feedback through WordPress's mail hook without SMTP.
 $sendPreview=new ReflectionMethod(DTRMS_Newsletter::class,'preview_test_notice');
 if(PHP_VERSION_ID<80100)$sendPreview->setAccessible(true);
 $previewAddress='preview-operator@example.org';
 $queueBefore=get_option(DTRMS_Newsletter::JOB);
 $previewResult=$sendPreview->invoke(null,$previewAddress,$prepared);
 dtrms_ci_check(count($mailbox)===1&&$mailbox[0]['to']===$previewAddress&&strpos($mailbox[0]['subject'],'[Test] ')===0,'Preview reached the wrong address');
 dtrms_ci_check(strpos($previewResult,'Check your inbox')!==false&&get_option(DTRMS_Newsletter::JOB)===$queueBefore,'Preview was treated as inbox proof or changed the queue');
 $rejectPreview=static function($result,$args){
  do_action('wp_mail_failed',new WP_Error('wp_mail_failed','535 fixture-only provider detail',$args));
  return false;
 };
 add_filter('pre_wp_mail',$rejectPreview,1000,2);
 try{$previewResult=$sendPreview->invoke(null,$previewAddress,$prepared);}
 finally{remove_filter('pre_wp_mail',$rejectPreview,1000);}
 dtrms_ci_check(strpos($previewResult,'authentication')!==false&&strpos($previewResult,'fixture-only')===false,'Unsafe or missing preview failure hint');
 dtrms_ci_check(count($mailbox)===2&&get_option(DTRMS_Newsletter::JOB)===$queueBefore,'Failed preview changed the queue');
 $mailbox=[];

 dtrms_ci_check(shortcode_exists('dtr_newsletter_signup'),'Missing signup shortcode');
 dtrms_ci_check(DTRMS_Newsletter::install(),'Newsletter table creation');
 // Isolated business-mail fixture before the original DTR list is enabled.
 $brandCheck=new ReflectionMethod(DTRMS_Newsletter::class,'can_brand');
 if(PHP_VERSION_ID<80100)$brandCheck->setAccessible(true);
 dtrms_ci_check($brandCheck->invoke(null),'Fresh disabled mailing list should accept its first business identity');
 $business=['name'=>'Riverside Café','type'=>'coffee'];
 dtrms_ci_check(add_option(DTRMS_Newsletter::BRAND,$business,'',false),'Could not configure fixture email identity');
 $businessAddress='business-fixture@example.org';
 $joinLimit='dtrms_join_'.hash_hmac('sha256',$_SERVER['REMOTE_ADDR']??'local',wp_salt());
 $oldLimit=get_transient($joinLimit);
 try{
  update_option('dtrms_mail_enabled',true);
  $businessState=['brand'=>'Riverside Café','businessProfile'=>['id'=>'coffee','label'=>'Coffee shop']];
  dtrms_ci_check(DTRMS_Newsletter::identity_status($businessState)===['emailBrand'=>'Riverside Café','identityMatches'=>true],'Business mailing-list identity did not match');
  dtrms_ci_check(DTRMS_Newsletter::identity_status(['brand'=>'Different shop','businessProfile'=>['id'=>'retail']])['identityMatches']===false,'Wrong workspace authorised to send');
  dtrms_ci_check(DTRMS_Newsletter::identity_status(['brand'=>'Riverside Café','businessProfile'=>['id'=>'retail']])['identityMatches']===false,'Same name in different sector authorised to send');
  $businessState['campaigns']=[['id'=>'cafe-menu','name'=>'Menu feature','businessType'=>'Coffee shop','businessBrand'=>'Riverside Café','identity'=>['name'=>'Chef alias'],'type'=>'Menu highlight','link'=>'https://example.org/menu','drafts'=>[['kind'=>'Facebook post','text'=>'Verified menu update','approved'=>true]]],['id'=>'other','name'=>'Other sector','businessType'=>'Restaurant','businessBrand'=>'Riverside Café','type'=>'Menu launch','drafts'=>[['kind'=>'Facebook post','text'=>'Do not import','approved'=>true]]]];
  dtrms_ci_check(count($sectorSources=DTRMS_Newsletter::sources($businessState))===1&&reset($sectorSources)['body']==='Verified menu update','Newsletter source brand alias or cross-industry isolation failed');

  dtrms_ci_check(!DTRMS_Newsletter::request($businessAddress,'Fixture','music','signup')&&count($mailbox)===0,'Old music consent entered new list');
  dtrms_ci_check(DTRMS_Newsletter::request($businessAddress,'Fixture','business_offers','signup'),'New business opt-in failed');
  $record=$wpdb->get_row($wpdb->prepare('SELECT topics,wording,status FROM '.DTRMS_Newsletter::table().' WHERE email=%s',$businessAddress));
  dtrms_ci_check($record&&$record->status==='pending'&&$record->topics==='business_offers'&&strpos($record->wording,'Riverside Café')!==false&&count($mailbox)===1&&strpos($mailbox[0]['subject'],'Riverside Café')!==false,'Business signup consent or confirmation identity wrong');
  dtrms_ci_check(!$brandCheck->invoke(null),'Configured list should not be rebrandable');
 }finally{
  $wpdb->delete(DTRMS_Newsletter::table(),['email'=>$businessAddress]); // CI fixture only.
  delete_option(DTRMS_Newsletter::BRAND);
  delete_option('dtrms_mail_enabled');
  delete_transient($joinLimit);if($oldLimit!==false)set_transient($joinLimit,$oldLimit,HOUR_IN_SECONDS);
  $mailbox=[];
 }
 update_option('dtrms_mail_enabled',true);
 $httpsBefore=$_SERVER['HTTPS']??null;
 $_SERVER['HTTPS']='on';
 $compact=do_shortcode('[dtr_newsletter_signup layout="compact"]');
 dtrms_ci_check(strpos($compact,'<details')!==false&&strpos($compact,'name="first"')===false&&strpos($compact,'name="agree"')!==false&&strpos($compact,'value="footer"')!==false,'Footer form consent');
 dtrms_ci_check(strpos(do_shortcode('[dtr_newsletter_signup]'),'name="first"')!==false,'Full signup form');
 ob_start();DTRMS_Newsletter::popup();$popup=ob_get_clean();
 dtrms_ci_check($popup===''&&!get_option('dtrms_mail_popup'),'Popup enabled by default');
 if($httpsBefore===null)unset($_SERVER['HTTPS']);else $_SERVER['HTTPS']=$httpsBefore;
 $addr='fixture@example.org';
 $tbl=DTRMS_Newsletter::table();
 $wpdb->delete($tbl,['email'=>$addr]);
 dtrms_ci_check(DTRMS_Newsletter::request($addr,'Fixture','music,shop','signup'),'Initial confirmation');
 $extract=function($mail){preg_match('/key=([a-f0-9]{64})/',$mail['message'],$found);return $found[1]??'';};
 $token=$extract($mailbox[0]);
 $read=function()use($tbl,$wpdb,$addr){return $wpdb->get_row($wpdb->prepare("SELECT * FROM $tbl WHERE email=%s",$addr));};
 dtrms_ci_check($read()->status==='pending'&&$read()->proof===hash('sha256',$token),'Pending record invalid');
 dtrms_ci_check(!DTRMS_Newsletter::confirm(str_repeat('0',64))&&DTRMS_Newsletter::confirm($token),'Confirmation failure');
 dtrms_ci_check(!DTRMS_Newsletter::confirm($token)&&!DTRMS_Newsletter::request($addr,'Changed','radio','signup'),'Duplicate signup');
 $member=$read();
 dtrms_ci_check(count($mailbox)===2&&$member->status==='active'&&$member->topics==='music,shop','Unexpected mail or topic changes');
 $previousUser=get_current_user_id();
 wp_set_current_user(dtrms_ci_existing('studioadmin'));
 $invoke=function($name,...$values){
  $method=new ReflectionMethod(DTRMS_Newsletter::class,$name);
  if(PHP_VERSION_ID<80100)$method->setAccessible(true);
  return $method->invoke(null,...$values);
 };
 $accountEmail=wp_get_current_user()->user_email;
 $wpdb->update($tbl,['email'=>$accountEmail],['id'=>$member->id]);
 $_POST['email']='unrelated@example.org';
 dtrms_ci_check($invoke('send_preferences')&&!$invoke('send_preferences'),'Account preferences cooldown');
 $preferenceMail=array_pop($mailbox);
 foreach([$mailbox[0],$mailbox[1],$preferenceMail] as $branded){
  dtrms_ci_check(strpos($branded['message'],'DARK TROOPER RECORDINGS')!==false&&in_array('Content-Type: text/html; charset=UTF-8',$branded['headers'],true),'Branded subscriber mail');
 }
 dtrms_ci_check(strpos($mailbox[1]['message'],'Music releases')!==false&&strpos($mailbox[1]['message'],'Radio and events')===false,'Welcome email interests');
 $earlierMail=$mailbox;$mailbox=[];
 $customAddress='custom-welcome-fixture@example.org';
 $wpdb->delete($tbl,['email'=>$customAddress]);
 update_option(DTRMS_Newsletter::WELCOME,['subject'=>'Welcome to the crew','body'=>"Thanks for joining.\nSee you at the next show."],false);
 dtrms_ci_check(DTRMS_Newsletter::request($customAddress,'Fixture','radio','signup')&&count($mailbox)===1,'Custom welcome must not send before consent');
 $customToken=$extract($mailbox[0]);
 dtrms_ci_check(DTRMS_Newsletter::confirm($customToken)&&!DTRMS_Newsletter::confirm($customToken)&&count($mailbox)===2,'Custom welcome must send once per confirmation');
 dtrms_ci_check($mailbox[1]['to']===$customAddress&&$mailbox[1]['subject']==='Welcome to the crew'&&strpos($mailbox[1]['message'],'See you at the next show.')!==false&&strpos($mailbox[1]['message'],'Radio and events')!==false&&strpos($mailbox[1]['message'],'Change interests or unsubscribe')!==false&&$extract($mailbox[1])!=='','Custom welcome wording, topic or private unsubscribe link missing');
 delete_option(DTRMS_Newsletter::WELCOME);
 $wpdb->delete($tbl,['email'=>$customAddress]);
 $mailbox=$earlierMail;
 $now=time();
 $visibleCopy=DTRMS_Newsletter::product_copy(['visibility'=>'visible']+$shopItem);
 $newCopy=DTRMS_Newsletter::product_copy(['visibility'=>'visible','onSale'=>false]+$shopItem);
 dtrms_ci_check(!$invoke('announcement',$emailCopy,$now,$now),'Hidden item suggested');
 dtrms_ci_check($invoke('announcement',$visibleCopy,$now,$now)['announcement']==='Special offer','Missing offer');
 dtrms_ci_check($invoke('announcement',$newCopy,$now-14*DAY_IN_SECONDS,$now)['announcement']==='New in the shop','Missing recent item');
 dtrms_ci_check(!$invoke('announcement',$newCopy,$now-15*DAY_IN_SECONDS,$now)&&!$invoke('announcement',$newCopy,$now+1,$now),'Incorrect new product dates');
 dtrms_ci_check($preferenceMail['to']===$accountEmail&&strpos($preferenceMail['message'],'member='.$member->id)!==false&&strpos($preferenceMail['message'],$invoke('signature',$member))!==false,'Preferences link or recipient mismatch');
 unset($_POST['email']);
 $wpdb->update($tbl,['email'=>$addr],['id'=>$member->id]);
 $previewDraft=['subject'=>'Saved test history','body'=>'Only intercepted mail','topic'=>'music','url'=>''];
 $mailCountBefore=count($mailbox);
 $stateBefore=get_option(DTRMS_Newsletter::JOB);
 dtrms_ci_check(strpos($invoke('preview_history',get_current_user_id(),$previewDraft),'No test recorded')!==false,'New draft has an invented test history');
 $previewUid=get_current_user_id();
 $signature=$invoke('preview_request_signature',$previewUid,$previewDraft,$accountEmail);
 dtrms_ci_check(strpos($invoke('preview_recipient',$accountEmail),$accountEmail)!==false,'Preview did not show the account recipient');
 dtrms_ci_check(strpos($invoke('submit_preview_test',$previewUid,$previewDraft,'invalid'),'Nothing was sent')!==false&&count($mailbox)===$mailCountBefore,'Preview sent without a matching recipient binding');
 delete_transient('dtrms_test_'.$previewUid);
 $invoke('submit_preview_test',$previewUid,$previewDraft,$signature);
 $history=$invoke('preview_history',get_current_user_id(),$previewDraft);
 dtrms_ci_check(count($mailbox)===$mailCountBefore+1&&end($mailbox)['to']===$accountEmail&&strpos($history,'WordPress accepted')!==false&&strpos($history,'Test time:')!==false,'Saved preview evidence or recipient incorrect');
 dtrms_ci_check(get_option(DTRMS_Newsletter::JOB)===$stateBefore&&strpos($history,$accountEmail)===false,'Test history changed the queue or exposed the address');
 dtrms_ci_check(strpos($invoke('preview_history',get_current_user_id(),['body'=>'Edited text']+$previewDraft),'No test recorded')!==false,'Old test accepted for edited draft');
 $readiness=$invoke('readiness_panel',$previewUid,$previewDraft,'fixture-nonce',$accountEmail,1,true,true,false);
 preg_match('/name="receipt" value="([a-f0-9]{64})"/',$readiness,$receiptMatch);
 $receipt=$receiptMatch[1]??'';
 $beforeReceiptMail=count($mailbox);
 dtrms_ci_check($receipt&&strpos($readiness,'1 confirmed subscriber matches')!==false&&strpos($readiness,'Subscriber sending is off')!==false,'Expected a no-send readiness panel for the actual account and saved preview');
 dtrms_ci_check(strpos($invoke('record_receipt',$previewUid,['body'=>'Changed']+$previewDraft,$receipt),'test changed')!==false,'An old receipt form confirmed an edited newsletter');
 dtrms_ci_check(strpos($invoke('record_receipt',$previewUid,$previewDraft,$receipt),'Test marked as received')!==false,'Exact inbox receipt failed to persist');
 dtrms_ci_check(strpos($invoke('preview_history',$previewUid,$previewDraft),'You marked this test as received')!==false&&count($mailbox)===$beforeReceiptMail&&get_option(DTRMS_Newsletter::JOB)===$stateBefore,'Recording receipt sent email, changed the queue or did not persist');
 array_pop($mailbox);
 $draftMail=['subject'=>'Queue fixture','body'=>'Only intercepted mail','topic'=>'music','url'=>''];
 $jobKey=DTRMS_Newsletter::JOB;
 delete_option($jobKey);
 $audience=$invoke('audience','music');
 dtrms_ci_check($invoke('audience',['music','shop'])===$audience&&!$invoke('audience',['music','radio']),'Roundup interest intersection');
 $matches=$invoke('recipients',$digest);
 dtrms_ci_check(count($matches)===1&&reset($matches)['topics']===['music'],'Single-interest audience');
 $legacy=$digest;unset($legacy['personalised']);
 dtrms_ci_check(!$invoke('recipients',$legacy)&&!$invoke('edition',$legacy,['music']),'Legacy audience expanded');
 dtrms_ci_check(!$invoke('edition',$digest,['education'])&&count($invoke('edition',$digest,['radio','music'])['sections'])===2,'Roundup preference filtering');
 dtrms_ci_check($invoke('csv_cell'," =1+1")==="' =1+1"&&$invoke('csv_cell','normal')==='normal','Unsafe spreadsheet cell');
 dtrms_ci_check(!get_option('dtrms_mail_visits')&&DTRMS_Newsletter::install_visits(),'Visit analytics default or schema');
 update_option('dtrms_mail_visits',true);
 dtrms_ci_check(DTRMS_Newsletter::install_sales(),'Sales table unavailable');
 update_option('dtrms_mail_sales_ready',true);
 update_option('dtrms_mail_sales',true);
 update_option('dtrms_mail_opens',true);
 $fingerprint=$invoke('fingerprint',$draftMail,$audience);
 $invoke('transition','queue',$draftMail,$fingerprint,time());
 dtrms_ci_check(!get_option($jobKey),'Sending enabled by default');
 update_option('dtrms_mail_limits',['hour'=>1,'day'=>2]);
 $invoke('transition','queue',$draftMail,$fingerprint,time()+600);
 $testJob=get_option($jobKey);
 dtrms_ci_check($testJob['state']==='queued'&&$testJob['total']===1,'Queue creation');
 DTRMS_Newsletter::tick();
 dtrms_ci_check(count($mailbox)===2,'Sent before scheduled time');
 $testJob['start']=time()-1;update_option($jobKey,$testJob);
 $invoke('transition','pause',[],$testJob['id']);
 DTRMS_Newsletter::tick();
 dtrms_ci_check(count($mailbox)===2,'Sent while paused');
 $invoke('transition','resume',[],$testJob['id']);
 DTRMS_Newsletter::tick();DTRMS_Newsletter::tick();
 dtrms_ci_check(count($mailbox)===3&&strpos($mailbox[2]['message'],'>Unsubscribe</a>')!==false&&strpos($mailbox[2]['message'],'view=unsubscribe')!==false&&strpos($mailbox[2]['message'],'>Email preferences</a>')!==false&&get_option($jobKey)['accepted']===1,'Queue delivery or duplicate');
 preg_match_all('/href="([^"]+)"[^>]*>(Subscribe|Unsubscribe|Email preferences)<\/a>/', $mailbox[2]['message'],$footerLinks,PREG_SET_ORDER);
 $links=[];
 foreach($footerLinks as $link){
  $query=wp_parse_url(html_entity_decode($link[1],ENT_QUOTES,'UTF-8'),PHP_URL_QUERY);
  parse_str($query,$links[$link[2]]);
 }
 dtrms_ci_check(($links['Subscribe']??[])===['dtrms_mail'=>'subscribe'],'Signup link in the sent email must have no member, proof or campaign tracking');
 dtrms_ci_check(($links['Unsubscribe']['view']??'')==='unsubscribe'&&($links['Unsubscribe']['member']??'')===(string)$member->id&&($links['Unsubscribe']['key']??'')===$invoke('signature',$member)&&empty($links['Email preferences']['view']),'Real newsletter does not separate private unsubscribe from preferences');
 dtrms_ci_check(strpos($mailbox[1]['message'],'>Subscribe</a>')!==false&&strpos($mailbox[1]['message'],'view=unsubscribe')!==false&&strpos($mailbox[0]['message'],'view=unsubscribe')===false,'Welcome should include subscription controls, not the pending confirmation');
 $invoke('transition','queue',$draftMail,$fingerprint,time());
 dtrms_ci_check(get_option($jobKey)['state']==='complete','Repeat campaign accepted');
 $draftMail['subject']='Second fixture';
 $invoke('transition','queue',$draftMail,$invoke('fingerprint',$draftMail,$audience),time());
 $archived=get_option($jobKey)['archive'][0];
 dtrms_ci_check($archived['accepted']===1&&!isset($archived['pending'])&&!isset($archived['draft']),'Campaign summary archive');
 $snapshot=get_option($jobKey);$dtrState=['brand'=>'Dark Trooper Recordings','businessProfile'=>['id'=>'dtr']];
 $mailWeekly=DTRMS_Newsletter::weekly_report($dtrState,current_datetime());
 dtrms_ci_check($mailWeekly&&count($mailWeekly['campaigns'])===2&&$mailWeekly['campaigns'][1]['accepted']===1&&$mailWeekly['campaigns'][0]['state']==='queued','Weekly report lost the actual queued and archived mailer counters');
 $journey=DTRMS_Newsletter::journey_status(get_current_user_id(),$dtrState);
 dtrms_ci_check($journey['identityMatches']&&$journey['queueState']==='queued','Email-first guidance lost current queue');
 dtrms_ci_check(DTRMS_Newsletter::journey_status(get_current_user_id(),['brand'=>'Riverside Café','businessProfile'=>['id'=>'coffee']])['queueState']==='none','Email-first guidance exposed another mailing list queue');

 dtrms_ci_check(strpos(wp_json_encode($mailWeekly),$addr)===false&&get_option($jobKey)===$snapshot,'Weekly report exposed subscriber data or changed the queue');
 dtrms_ci_check(DTRMS_Newsletter::weekly_report(['brand'=>'Riverside Café','businessProfile'=>['id'=>'coffee']],current_datetime())===null,'Wrong business read newsletter activity');
 $reportOwner=get_current_user_id();wp_set_current_user(dtrms_ci_existing('studio-manager'));
 $managerReport=DTRMS_Newsletter::weekly_report($dtrState,current_datetime());
 dtrms_ci_check($managerReport&&$managerReport['campaigns'][0]['subject']===''&&$managerReport['campaigns'][1]['subject']==='','Manager saw administrator-only newsletter subject');
 wp_set_current_user(dtrms_ci_existing('studio-customer'));
 dtrms_ci_check(DTRMS_Newsletter::weekly_report($dtrState,current_datetime())===null,'Customer accessed private email activity');
 wp_set_current_user($reportOwner);

 $linkDraft=$draftMail;$linkDraft['url']=home_url('/release/','https');
 $tagged=$invoke('tag_links',$linkDraft,$archived['id']);
 parse_str(wp_parse_url($tagged['url'],PHP_URL_QUERY),$params);
 $outside=['url'=>'https://offsite.invalid/test']+$draftMail;
 dtrms_ci_check($invoke('tag_links',$outside,$archived['id'])===$outside&&isset($params['dtrms_visit']),'Visit scope');
 $withSales=$invoke('tag_links',$linkDraft,$archived['id'],true);
 dtrms_ci_check(strpos($withSales['url'],'utm_campaign='.$archived['id'])!==false,'Missing WooCommerce campaign tag');
 $orderFixture=new class {
  public $ref;public $refund=0;
  public function get_id(){return 99123;}
  public function get_currency(){return 'GBP';}
  public function is_paid(){return true;}
  public function get_total(){return 50;}
  public function get_total_refunded(){return $this->refund;}
  public function get_meta($key){return ['_wc_order_attribution_utm_source'=>'dtrms','_wc_order_attribution_utm_medium'=>'email','_wc_order_attribution_utm_campaign'=>$this->ref][$key]??'';}
 };
 $orderFixture->ref=$archived['id'];
 $invoke('save_sale',$orderFixture);
 $orderFixture->refund=10;
 $invoke('save_sale',$orderFixture);
 dtrms_ci_check($invoke('sales_report')[$archived['id']][0]==='1 paid · GBP 40.00','Wrong order count or refund');
 $orderFixture->refund=50;$invoke('save_sale',$orderFixture);
 dtrms_ci_check(!$invoke('sales_report'),'Full refund retained');
 dtrms_ci_check($invoke('open_image',$archived,$member)==='','Tracking without opt in');
 $image=$invoke('open_image',$archived,(object)['open_consent'=>time()]);
 dtrms_ci_check(strpos($image,'dtrms_visit')!==false&&strpos($image,$addr)===false,'Opt-in image');
 $oldMethod=$_SERVER['REQUEST_METHOD']??'GET';$_SERVER['REQUEST_METHOD']='GET';
 $_GET['dtrms_visit']=$params['dtrms_visit'].'x';
 DTRMS_Newsletter::record_visit();
 $_GET['dtrms_visit']=$params['dtrms_visit'];
 DTRMS_Newsletter::record_visit();
 unset($_GET['dtrms_visit']);$_SERVER['REQUEST_METHOD']=$oldMethod;
 $totals=$invoke('visit_totals');
 dtrms_ci_check(($totals[$archived['id']]['music']??0)===1,'Signed campaign visit');
 $report=$invoke('report',false);
 dtrms_ci_check(strpos($report,'Website visits')!==false&&strpos($report,'Dex suggests')!==false,'Engagement report');
 delete_option('dtrms_mail_visits');delete_option('dtrms_mail_opens');delete_option('dtrms_mail_sales');
 dtrms_ci_check(strpos($report,'Signup form · 1')!==false&&strpos($report,'1 active subscriber')!==false&&strpos($report,'Queue fixture')===false&&strpos($report,$addr)===false,'Manager report privacy');
 $testJob=get_option($jobKey);$testJob['start']=time()-1;$testJob['attempts']=[time()-90];update_option($jobKey,$testJob);
 DTRMS_Newsletter::tick();
 dtrms_ci_check(count($mailbox)===3&&count(get_option($jobKey)['pending'])===1,'Hourly cap bypassed');
 dtrms_ci_check(DTRMS_Newsletter::withdraw($member->id,hash('sha256',$extract($mailbox[1])))&&$read()->status==='unsubscribed','Unsubscribe failure');
 $testJob['attempts']=[];update_option($jobKey,$testJob);
 DTRMS_Newsletter::tick();
 dtrms_ci_check(count($mailbox)===3&&get_option($jobKey)['skipped']===1,'Unsubscribed recipient was sent mail');
 delete_option($jobKey);
 $wpdb->update($tbl,['status'=>'active','topics'=>'music','proof'=>$member->proof],['id'=>$member->id]);
 $invoke('transition','queue',$digest,$invoke('fingerprint',$digest,$matches),time());
 $job=get_option($jobKey);$job['start']=time()-2;update_option($jobKey,$job);
 $wpdb->update($tbl,['topics'=>'music,radio'],['id'=>$member->id]);
 DTRMS_Newsletter::tick();
 dtrms_ci_check(count($mailbox)===4&&strpos($mailbox[3]['message'],'Test EP')!==false&&strpos($mailbox[3]['message'],'Breakbeat Kulture')===false,'New preference expanded approved email');
 delete_option($jobKey);
 $both=$invoke('recipients',$digest);
 dtrms_ci_check(count($both)===1,'Duplicate subscriber in mixed audience');
 $invoke('transition','queue',$digest,$invoke('fingerprint',$digest,$both),time());
 $job=get_option($jobKey);$job['start']=time()-2;update_option($jobKey,$job);
 $wpdb->update($tbl,['topics'=>'radio'],['id'=>$member->id]);
 DTRMS_Newsletter::tick();
 dtrms_ci_check(count($mailbox)===5&&strpos($mailbox[4]['message'],'Test EP')===false&&strpos($mailbox[4]['message'],'Breakbeat Kulture')!==false,'Removed topic still delivered');
 $other=(array)$read();
 unset($other['id']);
 $other['email']='queue-fixture@example.org';
 $other['proof']=hash('sha256','second fixture proof');
 dtrms_ci_check($wpdb->insert($tbl,$other)===1,'Second queue fixture missing');
 $otherId=$wpdb->insert_id;
 foreach(['rejected','uncertain'] as $outcome){
  delete_option($jobKey);
  $draftFailure=['subject'=>'Queue '.$outcome,'body'=>'Only intercepted mail','topic'=>'radio','url'=>''];
  $eligible=$invoke('recipients',$draftFailure);
  dtrms_ci_check(count($eligible)===2,'Missing radio queue recipients');
  $invoke('transition','queue',$draftFailure,$invoke('fingerprint',$draftFailure,$eligible),time());
  $job=get_option($jobKey);$job['start']=time()-2;update_option($jobKey,$job);
  $interrupted=static function($result,$args)use($outcome){
   if($outcome==='uncertain')throw new RuntimeException('fixture-only transport exception');
   do_action('wp_mail_failed',new WP_Error('wp_mail_failed','535 fixture-only provider detail',$args));
   return false;
  };
  $before=count($mailbox);
  add_filter('pre_wp_mail',$interrupted,1000,2);
  try{DTRMS_Newsletter::tick();}
  finally{remove_filter('pre_wp_mail',$interrupted,1000);}
  $paused=get_option($jobKey);
  dtrms_ci_check(count($mailbox)===$before+1&&$paused['state']==='paused'&&count($paused['pending'])===1&&$paused['accepted']===0,'Failed or uncertain mail did not halt remaining queue');
  dtrms_ci_check($paused['failed']===($outcome==='rejected'?1:0)&&$paused['uncertain']===($outcome==='uncertain'?1:0)&&strpos($paused['note'],'fixture-only')===false,'Provider outcome misclassified or leaked');
  DTRMS_Newsletter::tick();
  dtrms_ci_check(count($mailbox)===$before+1,'Paused campaign sent without resuming');
  $paused['attempts']=[];update_option($jobKey,$paused);
  $invoke('transition','resume',[],$paused['id']);DTRMS_Newsletter::tick();
  dtrms_ci_check(count($mailbox)===$before+2&&end($mailbox)['to']===$other['email']&&get_option($jobKey)['state']==='complete','Resume retried the uncertain/rejected recipient or ignored remaining mail');
 }
 $wpdb->delete($tbl,['id'=>$otherId]);
 $secret=bin2hex(random_bytes(32));
 $event=['type'=>'hard_bounce','timestamp'=>time(),'failed_at'=>time(),'email'=>$addr];
 $body=wp_json_encode($event);
 dtrms_ci_check(!$invoke('bounce',$body,'bad',$secret),'Unsigned bounce accepted');
 $soft=wp_json_encode(['type'=>'temporary']+$event);
 dtrms_ci_check(!$invoke('bounce',$soft,hash_hmac('sha256',$soft,$secret),$secret),'Temporary failure accepted');
 $oldBounce=wp_json_encode(['failed_at'=>1]+$event);
 dtrms_ci_check($invoke('bounce',$oldBounce,hash_hmac('sha256',$oldBounce,$secret),$secret)&&$read()->status==='active','Old bounce affected later subscription');
 dtrms_ci_check($invoke('bounce',$body,hash_hmac('sha256',$body,$secret),$secret)&&$read()->status==='blocked'&&!$invoke('audience','music')&&!DTRMS_Newsletter::request($addr,'Blocked','music','signup'),'Hard bounce suppression');
 wp_unschedule_hook(DTRMS_Newsletter::TICK);
 delete_option($jobKey);delete_option('dtrms_mail_limits');
 wp_set_current_user($previousUser);
 $exported=DTRMS_Newsletter::export($addr);
 dtrms_ci_check(count($exported['data'])===1&&strpos(wp_json_encode($exported),$addr)!==false&&strpos(wp_json_encode($exported),'proof')===false,'Newsletter privacy export');
 dtrms_ci_check(DTRMS_Newsletter::erase($addr)['items_removed']&&!$read(),'Newsletter privacy erasure');
 $copies=DTRMS_Newsletter::sources(['campaigns'=>[['name'=>'New release','link'=>'https://example.org/listen','drafts'=>[
  ['kind'=>'Facebook post','text'=>'Listen now','approved'=>true],
  ['kind'=>'Instagram post','text'=>'Unapproved','approved'=>false]
 ]]]]);
 dtrms_ci_check(count($copies)===1&&reset($copies)['body']==='Listen now','Email reuse included unapproved content');
 delete_option('dtrms_mail_enabled');
 remove_filter('pre_wp_mail',$capture,999);

 // Existing pre-0.93 receipt has no draft-wide claim. A new manual action must still be refused.
 $conflict=$state;$conflict['campaigns'][0]['drafts'][0]['manualPublishedOn']='2026-12-02';
 $blocked=dtrms_ci_ajax('save',['state'=>wp_json_encode($conflict)],false);
 dtrms_ci_check(strpos($blocked['message'],'Buffer publishing record')!==false,'Legacy receipt did not block manual publication');
 dtrms_ci_check(get_user_meta($uid,DTR_Marketing_Studio::META,true)===$state,'Rejected manual action changed the workspace');
 // A newer attempt claim without a receipt must block a phone handover too.
 $attempt='dtrms_attempt_'.hash('sha256',wp_json_encode([$uid,'release','audio']));
 add_option($attempt,['channel'=>'fixture-channel'],'',false);
 $conflict=$state;$conflict['campaigns'][0]['drafts'][1]['manualHandoffAt']='2026-12-02T12:00:00Z';
 $blocked=dtrms_ci_ajax('save',['state'=>wp_json_encode($conflict)],false);
 dtrms_ci_check(strpos($blocked['message'],'Buffer publishing attempt')!==false,'Pending claim did not block phone handover');
 delete_option($attempt);
 // A real pending receipt must be recoverable only by its owner, after an
 // explicit account check, and only once the grace period has passed.
 $key='dtrms_pub_'.hash('sha256',$uid.'|release|audio|fixture-channel');
 $at=gmdate('c',time()-300);
 add_option($attempt,['channel'=>'fixture-channel','at'=>$at],'',false);
 add_option($key,['state'=>'pending','at'=>$at,'channel'=>'Fixture channel'],'',false);
 dtrms_ci_ajax('pub_receipt',['campaign'=>'release','draft'=>'audio','channel'=>'fixture-channel']);
 $fields=['key'=>$key,'at'=>$at,'checked'=>'yes','absent'=>'yes'];
 wp_set_current_user(dtrms_ci_existing('studio-other'));
 dtrms_ci_ajax('pub_resolve',$fields,false);
 wp_set_current_user($uid);
 dtrms_ci_ajax('pub_resolve',array_merge($fields,['checked'=>'no']),false);
 dtrms_ci_ajax('pub_resolve',array_merge($fields,['at'=>'stale']),false);
 dtrms_ci_check(is_array(get_option($key))&&is_array(get_option($attempt)),'Invalid recovery removed a pending attempt');
 $recent=gmdate('c');
 update_option($key,['state'=>'pending','at'=>$recent,'channel'=>'Fixture channel'],false);
 dtrms_ci_ajax('pub_resolve',array_merge($fields,['at'=>$recent]),false);
 update_option($key,['state'=>'pending','at'=>$at,'channel'=>'Fixture channel'],false);
 dtrms_ci_check(!empty(dtrms_ci_ajax('pub_resolve',$fields)['released']),'Valid recovery did not release');
 dtrms_ci_check(get_option($key,false)===false&&get_option($attempt,false)===false,'Recovery did not clear both locks');
 dtrms_ci_ajax('pub_resolve',$fields,false);
 dtrms_ci_ajax('pub_schedule',[],false);
 // Complete isolated Buffer publishing regression: multipart FormData
 // sends CRLF even though the saved JSON caption contains LF.
 $other=dtrms_ci_existing('studio-other');wp_set_current_user($other);
 $caption="Discover Underground Frequencies EP (example)\n\nComing soon — Mike's release.\n\nFind out more: https://darktrooperrecordings.co.uk/\n\nWhat are you listening to?";
 $fixture=['revision'=>0,'campaigns'=>[['id'=>'buffer-ci','name'=>'Buffer CI','drafts'=>[['id'=>'multiline','kind'=>'Facebook post','approved'=>true,'text'=>$caption],['id'=>'story','kind'=>'Instagram / Facebook Story','approved'=>true,'text'=>$caption]]]]];
 update_user_meta($other,DTRMS_Publishing::KEY,$expected['buffer']);
 dtrms_ci_check(dtrms_ci_ajax('save',['state'=>wp_json_encode($fixture)])['revision']===1,'Buffer fixture save failed');
 $calls=[];
 $mock=function($pre,$args,$url)use(&$calls,$caption,$expected){
     $calls[]=$url;
     $http=function($code,$data){return ['headers'=>[],'body'=>wp_json_encode($data),'response'=>['code'=>$code,'message'=>'Fixture'],'cookies'=>[],'filename'=>null];};
     if($url==='https://uploads.buffer.com/uploads'){
         dtrms_ci_check($args['body']===base64_decode(substr($expected['png'],strpos($expected['png'],',')+1)),'Wrong artwork bytes sent to Buffer');
         return $http(201,['status'=>'ready','type'=>'image','id'=>'fixture-asset']);
     }
     dtrms_ci_check($url==='https://api.buffer.com','Unexpected HTTP destination');
     $request=json_decode($args['body'],true);
     if(strpos($request['query'],'query { channels')===0)return $http(200,['data'=>['channels'=>[['id'=>'fixture-channel','name'=>'Test page','service'=>'facebook','type'=>'page']]]]);
     dtrms_ci_check(strpos($request['query'],'mutation CreatePost')===0,'Unexpected Buffer query');
     $input=$request['variables']['input'];
     // Only artwork is sent for a Story, with explicit story metadata and no feed caption.
     if(($input['metadata']['facebook']['type']??null)==='story'){
         dtrms_ci_check($input['text']===''&&$input['channelId']==='fixture-channel'&&$input['mode']==='shareNow'&&$input['assets']===[['image'=>['id'=>'fixture-asset']]],'Story did not send exact artwork-only payload');
         return $http(200,['data'=>['createPost'=>['post'=>['id'=>'fixture-story','channelId'=>'fixture-channel','text'=>'','dueAt'=>'','status'=>'sent','assets'=>[['id'=>'fixture-asset']]]]]]);
     }
     // Mirror Buffer's actual validation: a Facebook image post needs metadata.facebook.type.
     if(($input['metadata']['facebook']['type']??null)!=='post')return $http(200,['data'=>['createPost'=>['message'=>'Invalid post: Facebook posts require a type (post, story, or reel).']]]);
     dtrms_ci_check($input['metadata']===['facebook'=>['type'=>'post']],'Wrong Facebook metadata');
     dtrms_ci_check($input['text']===$caption,'Approved caption or paragraph breaks changed');
     dtrms_ci_check($input['channelId']==='fixture-channel'&&$input['mode']==='shareNow'&&$input['assets']===[['image'=>['id'=>'fixture-asset']]],'Wrong createPost payload');
     return $http(200,['data'=>['createPost'=>['post'=>['id'=>'fixture-post','channelId'=>'fixture-channel','text'=>$caption,'dueAt'=>'','status'=>'sent','assets'=>[['id'=>'fixture-asset']]]]]]);
 };
 add_filter('pre_http_request',$mock,PHP_INT_MAX,3);
 $fields=['campaign'=>'buffer-ci','draft'=>'multiline','org'=>'fixture-org','channel'=>'fixture-channel','delivery'=>'automatic','revision'=>'1','approved'=>'yes','sendNow'=>'yes','text'=>str_replace("\n","\r\n",$caption),'image'=>$expected['png']];
 try{
     // The setup wizard reads the configured theme logo, not arbitrary attachment IDs or URLs.
     $previousLogo=get_theme_mod('custom_logo',0);
     $brandingImage='iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAD0lEQVR4nGNg+M8AQhAKABvyA/1tVLjHAAAAAElFTkSuQmCC';
     $upload=wp_upload_bits('setup-logo-fixture.png',null,base64_decode($brandingImage));
     dtrms_ci_check(empty($upload['error']),'Could not create website logo fixture');
     $logoId=wp_insert_attachment(['post_mime_type'=>'image/png','post_title'=>'Website logo fixture','post_status'=>'inherit'],$upload['file'],0,true);
     dtrms_ci_check(!is_wp_error($logoId)&&$logoId>0,'Could not create logo attachment');
     try{
         set_theme_mod('custom_logo',$logoId);
         $website=DTRMS_Website_Brand::details();
         dtrms_ci_check($website['home']===home_url('/')&&$website['logo']===true,'Website identity not discovered in WordPress');
         dtrms_ci_ajax('launch_website_logo',[],false,false);
         dtrms_ci_check(dtrms_ci_ajax('launch_website_logo',['id'=>999999])['data']==='data:image/png;base64,'.$brandingImage,'Configured logo was not returned');
         // Fresh website discovery is scoped to the saved workspace and cannot
         // turn a foreign URL into a local catalogue read.
         $siteOwner=get_current_user_id();$priorWorkspace=get_user_meta($siteOwner,DTR_Marketing_Studio::META,true);$publicScanIds=[];
         try{
             foreach([['CI Afternoon cream teas','publish',''],['CI Private menu','private',''],['CI Locked menu','publish','fixture-secret']] as $page){
                 $createdPage=wp_insert_post(['post_type'=>'page','post_status'=>$page[1],'post_title'=>$page[0],'post_password'=>$page[2]],true);
                 dtrms_ci_check(!is_wp_error($createdPage)&&$createdPage>0,'Could not create public scan fixture');$publicScanIds[]=$createdPage;
             }
             update_user_meta($siteOwner,DTR_Marketing_Studio::META,['businessProfile'=>['id'=>'coffee'],'brand'=>'Fixture café','sourceWebsite'=>home_url('/')]);
             $scopeScan=dtrms_ci_ajax('business_website_ideas');
             dtrms_ci_check($scopeScan['site']['home']===home_url('/')&&is_array($scopeScan['products']),'Selected local site was not discovered');
             $pageTitles=array_column($scopeScan['site']['pages'],'title');
             dtrms_ci_check(in_array('CI Afternoon cream teas',$pageTitles,true)&&!in_array('CI Private menu',$pageTitles,true)&&!in_array('CI Locked menu',$pageTitles,true),'Public scan missed an eligible page or leaked restricted content');
             $publicURL=get_permalink($publicScanIds[0]);$privateURL=get_permalink($publicScanIds[1]);$lockedURL=get_permalink($publicScanIds[2]);
             dtrms_ci_check(dtrms_ci_ajax('business_destination_check',['link'=>$publicURL])===['status'=>'published'],'Public page publication metadata not confirmed');
             dtrms_ci_check(DTRMS_Website_Brand::destination_status($privateURL)==='unavailable'&&DTRMS_Website_Brand::destination_status($lockedURL)==='unavailable','Restricted destination exposed');
             dtrms_ci_check(DTRMS_Website_Brand::destination_status('https://external-coffee.test/')==='unsupported'&&DTRMS_Website_Brand::destination_status(home_url('/').'?token=private')==='unsupported','External or private query was treated as a local destination');
             wp_update_post(['ID'=>$publicScanIds[0],'post_status'=>'draft']);
             dtrms_ci_check(DTRMS_Website_Brand::destination_status($publicURL)==='unavailable','Unpublished destination was still confirmed');

             update_user_meta($siteOwner,DTR_Marketing_Studio::META,['businessProfile'=>['id'=>'coffee'],'brand'=>'Foreign café','sourceWebsite'=>'https://external-coffee.test/']);
             dtrms_ci_ajax('business_website_ideas',[],false);
             dtrms_ci_ajax('business_destination_check',['link'=>home_url('/')],false);
         }finally{foreach($publicScanIds as $pageId)wp_delete_post($pageId,true);update_user_meta($siteOwner,DTR_Marketing_Studio::META,wp_slash($priorWorkspace));}

     }finally{
         set_theme_mod('custom_logo',$previousLogo);
         wp_delete_attachment($logoId,true);
     }
     $mailStatus=dtrms_ci_ajax('launch_status');
     dtrms_ci_check(array_keys($mailStatus)===['signups','sending','deliveryCheck','emailBrand','identityMatches','queueState']&&is_bool($mailStatus['signups'])&&is_bool($mailStatus['sending'])&&is_string($mailStatus['deliveryCheck'])&&is_string($mailStatus['emailBrand'])&&is_bool($mailStatus['identityMatches']),'Setup status returned private or invalid mail data');
     $oldKey=get_user_meta($other,DTRMS_Publishing::KEY,true);
     $candidateCalls=0;
     $checkCandidate=function($pre,$args,$url)use(&$candidateCalls){
         $body=json_decode($args['body'],true);
         dtrms_ci_check($url==='https://api.buffer.com'&&strpos($body['query'],'query { account')===0,'Setup attempted a non-read operation');
         ++$candidateCalls;
         $valid=$args['headers']['Authorization']==='Bearer fixture-valid-key';
         return ['headers'=>[],'body'=>wp_json_encode($valid?['data'=>['account'=>['organizations'=>[['id'=>'fixture-org','name'=>'Fixture']]]]]:['errors'=>[['message'=>'Invalid fixture key']]]),'response'=>['code'=>$valid?200:401,'message'=>'Fixture'],'cookies'=>[],'filename'=>null];
     };
     remove_filter('pre_http_request',$mock,PHP_INT_MAX);
     add_filter('pre_http_request',$checkCandidate,PHP_INT_MAX,3);
     try{
         dtrms_ci_ajax('pub_settings',['key'=>'fixture-invalid-key','free'=>'yes','verify'=>'yes'],false);
         dtrms_ci_check(get_user_meta($other,DTRMS_Publishing::KEY,true)===$oldKey,'Bad setup key replaced the saved key');
         $verified=dtrms_ci_ajax('pub_settings',['key'=>'fixture-valid-key','free'=>'yes','verify'=>'yes']);
         dtrms_ci_check($candidateCalls===2&&$verified===['connected'=>true,'organizations'=>[['id'=>'fixture-org','name'=>'Fixture']]],'Setup did not return only verified workspace data');
     }finally{
         remove_filter('pre_http_request',$checkCandidate,PHP_INT_MAX);
         update_user_meta($other,DTRMS_Publishing::KEY,$oldKey);
         add_filter('pre_http_request',$mock,PHP_INT_MAX,3);
     }
     $changed=dtrms_ci_ajax('pub_schedule',array_merge($fields,['text'=>$fields['text'].' changed']),false);
     dtrms_ci_check(($changed['reason']??'')==='caption_mismatch'&&$calls===[],'Changed caption passed approval check or reached Buffer');
     $submitted=dtrms_ci_ajax('pub_schedule',$fields);
     $receipt=$submitted['receipt'];
     dtrms_ci_check($receipt['id']==='fixture-post'&&$receipt['contentVerified']===true&&count($calls)===3,'Multiline caption did not complete verified Buffer publishing');
     $exactKey='dtrms_pub_'.hash('sha256',$other.'|buffer-ci|multiline|fixture-channel');
     dtrms_ci_check($submitted['record']['key']===$exactKey&&$submitted['record']['draft']==='multiline'&&$submitted['record']['channelId']==='fixture-channel'&&$submitted['record']['receipt']===$receipt,'Submission response did not identify its exact durable receipt');
     $indexKey='dtrms_calendar_'.$other.'_'.substr($exactKey,10);
     delete_option($indexKey);
     wp_set_current_user($uid);
     dtrms_ci_check(!in_array($exactKey,array_column(dtrms_ci_ajax('pub_calendar')['items'],'key'),true),'Another workspace recovered a private Buffer receipt');
     wp_set_current_user($other);
     $recovered=dtrms_ci_ajax('pub_calendar',['revision'=>'1']);
     dtrms_ci_check($recovered['items']===[$submitted['record']]&&!$recovered['limited']&&is_array(get_option($indexKey))&&count($calls)===3,'Calendar did not restore the saved Facebook receipt without contacting Buffer');
     dtrms_ci_ajax('pub_schedule',$fields,false);
     dtrms_ci_check(count($calls)===4,'Duplicate attempt reached upload or mutation');
     $storyFields=array_merge($fields,['draft'=>'story']);
     dtrms_ci_ajax('pub_schedule',$storyFields,false);
     dtrms_ci_check(count($calls)===5,'Unconfirmed artwork-only Story reached upload or mutation');
     $storyReceipt=dtrms_ci_ajax('pub_schedule',array_merge($storyFields,['storyArtworkOnly'=>'yes']))['receipt'];
     dtrms_ci_check($storyReceipt['id']==='fixture-story'&&$storyReceipt['contentVerified']===true&&count($calls)===8,'Story did not complete verified Buffer submission');
 }finally{
     remove_filter('pre_http_request',$mock,PHP_INT_MAX);
     $receiptKey='dtrms_pub_'.hash('sha256',$other.'|buffer-ci|multiline|fixture-channel');
     delete_option($receiptKey);
     delete_option('dtrms_calendar_'.$other.'_'.substr($receiptKey,10));
     delete_option('dtrms_attempt_'.hash('sha256',wp_json_encode([$other,'buffer-ci','multiline'])));
     $storyKey='dtrms_pub_'.hash('sha256',$other.'|buffer-ci|story|fixture-channel');
     delete_option($storyKey);delete_option('dtrms_calendar_'.$other.'_'.substr($storyKey,10));
     delete_option('dtrms_attempt_'.hash('sha256',wp_json_encode([$other,'buffer-ci','story'])));
     delete_user_meta($other,DTR_Marketing_Studio::META);delete_user_meta($other,DTRMS_Publishing::KEY);
     wp_set_current_user($uid);
 }
 $state['campaigns'][0]['name']='Updated after upgrade';
 dtrms_ci_check(dtrms_ci_ajax('save',['state'=>wp_json_encode($state)])['revision']===2,'Post-upgrade save failed');
 dtrms_ci_check(!empty(dtrms_ci_ajax('save',['state'=>wp_json_encode($state)])['replayed']),'Identical retry failed');
 $state['campaigns'][0]['name']='Conflicting change';dtrms_ci_ajax('save',['state'=>wp_json_encode($state)],false);
 dtrms_ci_check(get_user_meta($uid,DTR_Marketing_Studio::META,true)['campaigns'][0]['name']==='Updated after upgrade','Stale edit overwrote workspace');
}else{throw new RuntimeException('Unknown integration mode');}
echo "WordPress integration ".$mode." passed on ".get_bloginfo('version')." / Studio ".$version.PHP_EOL;
