// Shared configuration checks. The pilot is deliberately not a production
// deployment: no paid integrations, public newsletter endpoints or cron jobs.
export const pilotOff = [
 'STUDIO_ENABLE_WORKERS_AI','STUDIO_ENABLE_WORKERS_AI_ARTWORK',
 'STUDIO_ENABLE_TAVILY','STUDIO_TAVILY_FREE_CONFIRMED','STUDIO_ENABLE_PEXELS','STUDIO_PEXELS_FREE_CONFIRMED',
 'STUDIO_ENABLE_GEMINI','STUDIO_ENABLE_GROQ','STUDIO_GEMINI_FREE_CONFIRMED','STUDIO_GROQ_FREE_CONFIRMED',
 'STUDIO_ENABLE_PRIVATE_WOO','STUDIO_ENABLE_AUTO_WOO_REPORTS',
 'STUDIO_ENABLE_BUFFER_PUBLISHING','STUDIO_ENABLE_AUTO_METRICS',
 'STUDIO_ENABLE_EMAIL_DELIVERY','STUDIO_ENABLE_CHECKOUT_SIGNUP','STUDIO_ENABLE_FORWARD_EMAIL','STUDIO_ENABLE_FORWARD_EMAIL_NEWSLETTERS','STUDIO_ENABLE_NEWSLETTERS'
];
export const pilotBlank = [
 'STUDIO_PUBLIC_WEBSITE_HOSTS','STUDIO_PUBLIC_CONTENT_TYPES',
 'STUDIO_MAIL_PUBLIC_ORIGIN','STUDIO_TURNSTILE_SITE_KEY',
 'STUDIO_CREDENTIAL_KEY','STUDIO_TURNSTILE_SECRET'
];
export const pilotHost = host => typeof host==='string' && /^studio-pilot\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(host) && !host.endsWith('.invalid') && !host.endsWith('.workers.dev');
export const pilotSafe = env => pilotOff.every(k=>env[k]==='no') &&
 pilotBlank.every(k=>!env[k]) && !env.STUDIO_TAVILY_KEY && !env.STUDIO_PEXELS_KEY && !env.STUDIO_GEMINI_KEY && !env.STUDIO_GROQ_KEY && !env.AI &&
 env.STUDIO_REQUIRE_EMAIL_WEBHOOK==='yes';
