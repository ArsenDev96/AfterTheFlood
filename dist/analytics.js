'use strict';
// Game analytics: Google Analytics 4 through gtag.js (no Tag Manager), only on the production site and
// only after the player chooses Allow. README.md ("Analytics") lists the events and the GA4 setup.
//
// Play never depends on this file. game.js and install.js call GameAnalytics.report(name, detail) through
// a guard that swallows every error, and nothing here touches the game's state, saves or drawing. If this
// file is missing, blocked, declined or offline, the game plays exactly the same.
//
// Consent (basic consent mode): before an affirmative choice gtag.js is not loaded, nothing is sent and nothing is
// queued: gameplay that happens before Allow is simply not recorded. Declining discards nothing because nothing
// was kept. The choice is stored in localStorage and can be changed in Help > Privacy.
(()=>{
const MEASUREMENT_ID='G-LPJT7RSZWC';
const PRODUCTION_HOST='aftertheflood.onrender.com';
const CONSENT_KEY='after-the-flood-analytics-consent';   // 'granted' or 'denied'; absent until the player chooses
const UTM_KEYS=['utm_source','utm_medium','utm_campaign','utm_term','utm_content','utm_id'];
const FAILURE_REASONS=['missed_gap','out_of_order','guide_rope_lost','gate_closed','raft_lost'];
const CHAPTER=1;

const attempt=(action,fallback)=>{try{return action();}catch{return fallback;}};
const production=attempt(()=>location.protocol==='https:'&&location.hostname===PRODUCTION_HOST,false);
const debug=attempt(()=>new URLSearchParams(location.search).get('analytics_debug')==='1',false);
let consent=attempt(()=>localStorage.getItem(CONSENT_KEY),null);
if(consent!=='granted'&&consent!=='denied')consent=null;
let started=false;           // gtag.js requested and configured: at most once per page load (one page_view)
const sent=new Set();        // events that happen at most once per page load

// --- Transport ------------------------------------------------------------------------------------
function gtag(){window.dataLayer.push(arguments);}
// A campaign value is kept only if it looks like a plain label: letters, digits, dot, dash, underscore, tilde, at most 64
// characters, and not an email address, a phone-like number or anything else that could identify a person.
const campaignValue=value=>/^[A-Za-z0-9][A-Za-z0-9._~-]{0,63}$/.test(value)&&!/\d{10,}/.test(value);
// The page address without anything personal: origin and path, plus only approved UTM parameters with clean values (first
// occurrence of each). The fragment, every other parameter and any credentials in the address are dropped.
function pageLocation(){
  const here=new URL(location.href),clean=new URL(here.origin+here.pathname);
  for(const key of UTM_KEYS){
    const value=here.searchParams.get(key);
    if(value&&campaignValue(value))clean.searchParams.set(key,value);
  }
  return clean.href;
}
// Only the referring site's origin (never a path or query), and only for an ordinary public web host.
function pageReferrer(){
  const from=attempt(()=>new URL(document.referrer),null);
  if(!from||!/^https?:$/.test(from.protocol)||from.origin===location.origin)return '';
  if(!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(from.hostname)||!from.hostname.includes('.')||/^[\d.]+$/.test(from.hostname))return '';
  return from.origin+'/';
}
function startGoogleAnalytics(){
  if(started)return;
  started=true;
  window.dataLayer=window.dataLayer||[];
  window['ga-disable-'+MEASUREMENT_ID]=false;
  const location_=pageLocation(),referrer=pageReferrer();
  // gtag.js reads the address bar for some automatic hits. Make it the clean address before gtag.js exists (the game has
  // no routes, so nothing depends on the query or fragment).
  attempt(()=>{if(location_!==location.href)history.replaceState(history.state,'',location_);});
  gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  gtag('set','allow_google_signals',false);
  gtag('set','allow_ad_personalization_signals',false);
  // Set on every hit, so GA4's own automatic events (session_start, first_visit, user_engagement ...) carry the clean
  // values too and not only the ones we send ourselves.
  gtag('set',{page_location:location_,page_referrer:referrer,page_title:'After the Flood'});
  gtag('js',new Date());
  // config sends this load's single page_view.
  gtag('config',MEASUREMENT_ID,{
    page_location:location_,page_referrer:referrer,page_title:'After the Flood',
    allow_google_signals:false,allow_ad_personalization_signals:false,
    ...(debug?{debug_mode:true}:{})
  });
  const script=document.createElement('script');
  script.async=true;
  script.src='https://www.googletagmanager.com/gtag/js?id='+MEASUREMENT_ID;
  script.onerror=()=>{};       // blocked or offline: the queued commands are simply never sent
  document.head.appendChild(script);
}
// Only numbers, booleans and short strings; nothing undefined.
function tidy(params){
  const out={};
  for(const [key,value] of Object.entries(params??{})){
    if(typeof value==='number'&&Number.isFinite(value)||typeof value==='boolean')out[key]=value;
    else if(typeof value==='string'&&value)out[key]=value.slice(0,100);
  }
  return out;
}
// Nothing is recorded, queued or sent unless this is the production site and the player has allowed analytics.
const canSend=()=>production&&consent==='granted';
function send(name,params){
  if(!canSend())return false;
  startGoogleAnalytics();
  gtag('event',name,tidy(params));
  return true;
}
// An event that happens at most once per page load. It is marked as used only when it was actually sent, so a moment
// before consent does not use it up.
function once(key,name,params){
  if(!canSend()||sent.has(key))return;
  sent.add(key);
  send(name,params);
}
function launch(){
  const standalone=attempt(()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,false);
  once('game_launch','game_launch',{launch_mode:standalone?'standalone':'browser'});
}

// --- Consent --------------------------------------------------------------------------------------
function clearCookies(){
  const names=attempt(()=>document.cookie.split(';').map(part=>part.split('=')[0].trim()),[])
    .filter(name=>/^_ga(_|$)|^_gid$/.test(name));
  for(const name of names)for(const domain of ['',';domain='+location.hostname,';domain=.'+location.hostname])
    attempt(()=>{document.cookie=name+'=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/'+domain;});
}
function choose(choice){
  if(choice!=='granted'&&choice!=='denied')return;
  consent=choice;
  attempt(()=>localStorage.setItem(CONSENT_KEY,choice));
  if(choice==='granted'){
    if(started){
      window['ga-disable-'+MEASUREMENT_ID]=false;
      gtag('consent','update',{analytics_storage:'granted'});
    }
    if(production){
      startGoogleAnalytics();
      launch();                  // this visit's launch, recorded from the moment of consent: nothing earlier is kept
    }
  }else{
    if(started){
      gtag('consent','update',{analytics_storage:'denied'});
      window['ga-disable-'+MEASUREMENT_ID]=true;
    }
    clearCookies();
  }
  showChoice();
}
function showChoice(){
  const status=document.getElementById('analytics-status');
  if(status)status.textContent=(consent==='granted'?'Analytics is allowed.':consent==='denied'?'Analytics is declined.':'You have not chosen yet.')+
    (production?'':' Analytics only ever runs on '+PRODUCTION_HOST+'.');
  for(const button of attempt(()=>document.querySelectorAll('[data-consent]'),[]))
    button.setAttribute('aria-pressed',String(button.dataset.consent===consent));
}

// --- Game events ----------------------------------------------------------------------------------
const attempts=new Map();    // board index -> attempts started in this page load
let current=null,lastBoard=null,installMethod=null;
const board=index=>({level_name:current?.name,level_number:index+1});
const handlers={
  // Every start of a board: the first of this visit, a restart, Try again, Replay, Continue or a pick from the list.
  // A start of the same board as the attempt before it is also a retry. A reopened finished save is not a start.
  level_start({index,name,replay}){
    const number=(attempts.get(index)??0)+1,retry=lastBoard===index;
    attempts.set(index,number);lastBoard=index;
    current={index,name,attempt:number,replay:Boolean(replay),ended:false,hinted:false};
    if(retry)send('level_retry',{...board(index),attempt_number:number});
    send('level_start',{...board(index),chapter_number:CHAPTER,attempt_number:number,is_replay:current.replay});
  },
  // The board's result, once per attempt, at the moment it is decided (not when its restoration finishes).
  level_end({index,won,cause,ropesCut,seconds}){
    if(!current||current.index!==index||current.ended)return;
    current.ended=true;
    const params={...board(index),success:Boolean(won),attempt_number:current.attempt,
      duration_seconds:Math.round(Math.max(0,Number(seconds)||0)*10)/10,ropes_cut:Math.max(0,ropesCut|0),is_replay:current.replay};
    if(!won)params.failure_reason=FAILURE_REASONS.includes(cause)?cause:'raft_lost';
    send('level_end',params);
  },
  tutorial_begin(){once('tutorial_begin','tutorial_begin',board(current?.index??0));},
  tutorial_complete(){once('tutorial_complete','tutorial_complete',board(current?.index??0));},
  chapter_complete({chapter,levels}){
    once('chapter_complete','chapter_complete',{chapter_number:chapter??CHAPTER,levels_completed:levels});
  },
  pwa_install_requested({method}){
    installMethod=method;
    once('install:'+method,'pwa_install_requested',{installation_method:method});
  },
  // Chromium's appinstalled: after our prompt, or from the browser's own menu.
  pwa_installed(){
    once('pwa_installed','pwa_installed',{installation_method:installMethod??'browser_menu'});
  }
};
function hintUsed(){
  if(!current||current.hinted||!canSend())return;
  current.hinted=true;
  send('hint_used',board(current.index));
}

// --- Start ----------------------------------------------------------------------------------------
window.GameAnalytics=Object.freeze({
  report(name,detail){attempt(()=>{if(Object.prototype.hasOwnProperty.call(handlers,name))handlers[name](detail??{});});},
  consent:()=>consent,
  choose:choice=>attempt(()=>choose(choice))
});
attempt(launch);
// One listener each, at the document: no per-touch events are sent, only the first interaction and Help.
attempt(()=>{
  const begin=event=>{
    if(!event.target?.closest?.('canvas,#cut-buttons'))return;
    once('game_start','game_start',current?board(current.index):{});
  };
  document.addEventListener('pointerdown',event=>attempt(()=>begin(event)),{capture:true,passive:true});
  document.addEventListener('click',event=>attempt(()=>{
    begin(event);
    const target=event.target;
    if(target?.closest?.('#open-help'))hintUsed();
    const choice=target?.closest?.('[data-consent]');
    if(choice){
      choose(choice.dataset.consent);
      if(choice.closest('#consent-sheet'))globalThis.GameSheets?.close?.();
    }
  }),{capture:true});
  showChoice();
  // Ask once the page is ready (after ui.js), only where analytics can run, and only until the player chooses.
  if(production&&consent===null)
    document.addEventListener('DOMContentLoaded',()=>attempt(()=>globalThis.GameSheets?.open?.('consent-sheet')));
});
})();
