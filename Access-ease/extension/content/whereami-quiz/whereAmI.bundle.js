// ============================================================
//  WHERE AM I QUIZ — Content Script
//  Every 5 minutes of *watched* time: pause video, show quiz.
//  Wrong answer → "Take me there" button seeks to answer time.
// ============================================================

class YouTubeAdapterQ {
  constructor() { this._p = this._find(); }
  _find() {
    try { const e=document.querySelector('#movie_player,.html5-video-player'); if(e&&typeof e.getCurrentTime==='function') return e; } catch(_){}
    return null;
  }
  isAvailable() { this._p=this._find(); return !!this._p; }
  getInfo() {
    const vd=this._p.getVideoData?.()||{};
    return { t:this._p.getCurrentTime(), dur:this._p.getDuration(), title:vd.title||document.title, vid:vd.video_id||new URLSearchParams(location.search).get('v')||'', paused:this._p.getPlayerState?.()!==1 };
  }
  seek(s) { this._p.seekTo(Math.max(0,s),true); }
  pause() { this._p.pauseVideo?.(); }
  play()  { this._p.playVideo?.(); }
}

class TranscriptQ {
  static _readFromDOM() {
    const segs = [];
    const containers = [
      document.querySelector('ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]'),
      document
    ];
    for (const container of containers) {
      if (!container) continue;
      const nodes = container.querySelectorAll('ytd-transcript-segment-renderer');
      if (!nodes.length) continue;
      nodes.forEach(node => {
        const timeEl = node.querySelector('.segment-timestamp, [class*="timestamp"]');
        const textEl = node.querySelector('.segment-text, yt-formatted-string, [class*="text"]');
        if (!timeEl || !textEl) return;
        const timeStr = timeEl.textContent.trim();
        const text = textEl.textContent.trim();
        if (!text || !timeStr) return;
        const parts = timeStr.split(':').map(Number);
        const seconds = parts.length === 3 ? parts[0]*3600+parts[1]*60+parts[2] : (parts[0]||0)*60+(parts[1]||0);
        segs.push({ s: seconds, text });
      });
      if (segs.length) return segs;
    }
    return null;
  }

  static _parseXml(xml) {
    const segs=[]; const rx=/<text start="([\d.]+)"(?:[^>]*dur="([\d.]+)")?[^>]*>([\s\S]*?)<\/text>/g; let m;
    while((m=rx.exec(xml))!==null){
      const t=m[3].replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/<[^>]+>/g,'').trim();
      if(t) segs.push({s:parseFloat(m[1]),text:t});
    }
    return segs.length?segs:null;
  }

  static _parseJson3(data) {
    if(!data?.events) return null;
    const segs = data.events.filter(e=>e.segs)
      .map(e=>({s:(e.tStartMs||0)/1000, text:e.segs.map(x=>x.utf8||'').join('').trim()}))
      .filter(s=>s.text);
    return segs.length?segs:null;
  }

  static async fetch(videoId) {
    if (!videoId) return null;

    // Priority 1: DOM (transcript panel open)
    try {
      const dom = TranscriptQ._readFromDOM();
      if (dom?.length) { console.log('[QuizWidget] Transcript from DOM:', dom.length); return dom; }
    } catch(e) {}

    // Priority 2: ytInitialPlayerResponse (only if matching video)
    try {
      const resp = window.ytInitialPlayerResponse;
      if (resp?.videoDetails?.videoId === videoId) {
        const tracks = resp?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
        if (tracks?.length) {
          const track = tracks.find(t=>t.languageCode==='en'&&t.kind!=='asr') || tracks.find(t=>t.languageCode==='en') || tracks[0];
          if (track?.baseUrl) {
            const jRes = await fetch(track.baseUrl + '&fmt=json3', {credentials:'include'});
            if (jRes.ok) { const s=TranscriptQ._parseJson3(await jRes.json().catch(()=>null)); if(s) return s; }
            const xRes = await fetch(track.baseUrl, {credentials:'include'});
            if (xRes.ok) { const s=TranscriptQ._parseXml(await xRes.text()); if(s) return s; }
          }
        }
      }
    } catch(e) {}

    // Priority 3: Fresh page fetch
    try {
      const html = await (await fetch(`https://www.youtube.com/watch?v=${videoId}`,{credentials:'include',headers:{'Accept-Language':'en-US,en;q=0.9'}})).text();
      const urls=[]; const re=/"baseUrl":"(https:[^"]*timedtext[^"]*)"/g; let m;
      while((m=re.exec(html))!==null) urls.push(m[1].replace(/\\u0026/g,'&').replace(/\\/g,''));
      if(urls.length) {
        const enUrl=urls.find(u=>u.includes('lang=en'))||urls[0];
        const jRes=await fetch(enUrl+'&fmt=json3');
        if(jRes.ok){const s=TranscriptQ._parseJson3(await jRes.json().catch(()=>null));if(s) return s;}
        const xRes=await fetch(enUrl);
        if(xRes.ok){const s=TranscriptQ._parseXml(await xRes.text());if(s) return s;}
      }
    } catch(e) {}
    return null;
  }

  static window(segs,s,e){
    if(!segs) return null;
    let w=segs.filter(x=>x.s>=s&&x.s<=e);
    if(w.length<2) w=segs.filter(x=>x.s<=e).slice(-10);
    return w.length>=2?w:null;
  }
}

const QSYS=`You are a study quiz generator. Given a video transcript, produce ONE multiple-choice question.
Respond ONLY with JSON — no markdown, no explanation outside the JSON:
{"question":"...","options":["A","B","C","D"],"answerIndex":0,"answerTimestamp":42,"explanation":"..."}
Rules: answerIndex=0-3, answerTimestamp=exact second the answer is spoken, question<20 words, options<12 words each.`;

async function generateQuiz(apiKey,title,segs){
  const transcript=segs.map(s=>`[${Math.round(s.s)}s] ${s.text}`).join('\n');
  const prompt=`Video: "${title}"\n\nTranscript:\n${transcript.slice(0,4000)}\n\nGenerate a quiz question. answerTimestamp must be the exact second the answer is spoken in the transcript.`;
  let text='';
  if(apiKey.startsWith('sk-ant-')){
    const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:'claude-haiku-4-5',max_tokens:350,system:QSYS,messages:[{role:'user',content:prompt}]})});
    if(!r.ok) throw new Error(`API ${r.status}`);
    text=(await r.json()).content?.[0]?.text?.trim()||'';
  } else if(apiKey.startsWith('sk-or-')){
    const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${apiKey}`},body:JSON.stringify({model:'anthropic/claude-haiku-4.5',max_tokens:350,messages:[{role:'system',content:QSYS},{role:'user',content:prompt}]})});
    if(!r.ok) throw new Error(`API ${r.status}`);
    text=(await r.json()).choices?.[0]?.message?.content?.trim()||'';
  } else { throw new Error('No valid API key (needs sk-ant-... or sk-or-...)'); }
  const parsed=JSON.parse(text.replace(/```json|```/g,'').trim());
  if(!parsed.question||!Array.isArray(parsed.options)||parsed.options.length!==4) throw new Error('Bad response format');
  return parsed;
}

(function(){
  'use strict';
  const WID='ae-quiz-widget';
  const INTERVAL=2*60; // 2 minutes of watched time
  let adapter=null, apiKey='', cache={vid:null,segs:null};
  let watchedSeconds=0;      // total seconds actually watched (not counting paused time)
  let lastTickTime=null;     // wall-clock ms of last tick where video was playing
  let quizActive=false;
  let watchTimer=null;
  let quiz=null;

  function fmt(s){s=Math.floor(s);return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;}
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  function vis(id,v){const e=document.getElementById(id);if(e)e.hidden=!v;}
  function el(id){return document.getElementById(id);}

  function init(){
    if(document.getElementById(WID)) return;
    if(!window.location.pathname.startsWith('/watch')) return;
    // Load API key but DON'T block on it — watcher starts regardless
    chrome.storage.local.get('claudeApiKey',d=>{
      apiKey=d.claudeApiKey||'';
    });
    injectWidget();
    startWatcher();
    tryConnect();
  }

  function tryConnect(){
    adapter=new YouTubeAdapterQ();
    if(adapter.isAvailable()){
      const {vid}=adapter.getInfo();
      if(vid) prefetch(vid);
    } else {
      setTimeout(tryConnect,800);
    }
  }

  async function prefetch(vid){
    if(cache.vid===vid && cache.segs) return; // only skip if we actually have segments
    cache={vid,segs:await TranscriptQ.fetch(vid)};
    console.log('[QuizWidget] Transcript:', cache.segs ? `${cache.segs.length} segs` : 'unavailable');
  }

  function getRawVideo(){
    return document.querySelector('#movie_player video, .html5-video-player video, video');
  }

  function startWatcher(){
    if(watchTimer) clearInterval(watchTimer);
    watchedSeconds=0;
    lastTickTime=null;
    watchTimer=setInterval(()=>{
      if(quizActive) return;
      try{
        // Use raw video element for reliable paused state — no API dependency
        const vid=getRawVideo();
        if(!vid) return;
        const isPlaying=!vid.paused && !vid.ended && vid.readyState>=2;
        const now=Date.now();
        if(isPlaying){
          if(lastTickTime!==null){
            const elapsed=(now-lastTickTime)/1000;
            // Sanity cap: ignore gaps > 3s (tab was hidden etc)
            if(elapsed<3) watchedSeconds+=elapsed;
          }
          lastTickTime=now;
        } else {
          lastTickTime=null;
        }
        if(watchedSeconds>=INTERVAL){
          watchedSeconds=0;
          lastTickTime=null;
          // Get info for fire() — build lazily
          if(!adapter) adapter=new YouTubeAdapterQ();
          let info;
          try{ info=adapter.getInfo(); } catch(_){
            // Fallback info from raw video
            info={
              t: vid.currentTime,
              dur: vid.duration||0,
              title: document.title.replace(' - YouTube',''),
              vid: new URLSearchParams(location.search).get('v')||'',
              paused: vid.paused
            };
          }
          void fire(info);
        }
      }catch(e){ console.warn('[QuizWidget] watcher error:',e.message); }
    },1000);
  }

  const FALLBACK_QUIZ = {
    question:'Quick check — what is this video mainly about so far?',
    options:['I can summarize it','Loosely following','Zoned out a bit','Just getting started'],
    answerIndex:0,
    answerTimestamp:0,
    explanation:'Keep it up! Staying aware of the main topic helps with retention.'
  };

  async function fire(info){
    // Set quizActive FIRST before any awaits to prevent double-fire
    if(quizActive) return;
    quizActive=true;

    // Pause the video immediately using raw element — no API dependency
    try { const vid=getRawVideo(); if(vid) vid.pause(); } catch(_){}
    try {
      if(!adapter||!adapter.isAvailable()) adapter=new YouTubeAdapterQ();
      if(adapter.isAvailable()) adapter.pause();
    } catch(_){}

    showLoading();

    // Re-read API key fresh in case it was saved after init
    if(!apiKey){
      try {
        const d = await new Promise(r => chrome.storage.local.get('claudeApiKey', r));
        apiKey = d.claudeApiKey || '';
      } catch(_){}
    }

    // Fetch transcript (always retry if not cached)
    if(cache.vid!==info.vid || !cache.segs) await prefetch(info.vid);
    const segs=TranscriptQ.window(cache.segs,Math.max(0,info.t-INTERVAL),info.t);

    // No API key or no transcript — show fallback immediately
    if(!apiKey || !segs){
      quiz = {...FALLBACK_QUIZ, answerTimestamp: Math.max(0, info.t-30)};
      showQ();
      return;
    }

    try{
      quiz=await generateQuiz(apiKey,info.title,segs);
      showQ();
    }catch(e){
      console.warn('[QuizWidget]',e.message);
      quiz = {...FALLBACK_QUIZ, answerTimestamp: Math.max(0, info.t-30)};
      showQ();
    }
  }

  function injectWidget(){
    const w=document.createElement('div');
    w.id=WID;
    w.innerHTML=`
<div id="ae-qz-inner">
  <div id="ae-qz-hdr"><span>🧭 Where Am I?</span><button id="ae-qz-x">✕</button></div>
  <div id="ae-qz-body">
    <div id="ae-qz-load"><span class="ae-qz-spin"></span> Generating question…</div>
    <div id="ae-qz-q" hidden></div>
    <div id="ae-qz-opts" hidden></div>
    <div id="ae-qz-fb" hidden></div>
    <div id="ae-qz-act" hidden></div>
  </div>
</div>`;
    document.body.appendChild(w);
    el('ae-qz-x').onclick=()=>{hide();adapter?.play();};
  }

  function showLoading(){
    const w=el(WID);if(!w)return;
    w.style.display='block';
    vis('ae-qz-load',true);vis('ae-qz-q',false);vis('ae-qz-opts',false);vis('ae-qz-fb',false);vis('ae-qz-act',false);
  }

  function showQ(){
    el('ae-qz-q').textContent=quiz.question;
    const opts=el('ae-qz-opts');opts.innerHTML='';
    quiz.options.forEach((o,i)=>{
      const b=document.createElement('button');
      b.className='ae-qz-opt';b.textContent=o;
      b.onclick=()=>answer(i);opts.appendChild(b);
    });
    vis('ae-qz-load',false);vis('ae-qz-q',true);vis('ae-qz-opts',true);vis('ae-qz-fb',false);vis('ae-qz-act',false);
  }

  function answer(idx){
    if(!quiz) return;
    const ok=idx===quiz.answerIndex;
    document.querySelectorAll('.ae-qz-opt').forEach((b,i)=>{
      b.disabled=true;
      if(i===quiz.answerIndex) b.classList.add('ae-qz-correct');
      else if(i===idx&&!ok) b.classList.add('ae-qz-wrong');
    });
    el('ae-qz-fb').innerHTML=ok
      ?`<span class="ae-qz-ok">✓ Correct!</span> ${esc(quiz.explanation)}`
      :`<span class="ae-qz-bad">✗ Not quite.</span> ${esc(quiz.explanation)}`;
    const ts=quiz.answerTimestamp;
    el('ae-qz-act').innerHTML=ok
      ?`<button class="ae-qz-btn ae-qz-go" id="ae-qz-resume">▶ Keep watching</button>`
      :`<button class="ae-qz-btn ae-qz-seek" id="ae-qz-seek">⏮ Take me there (${fmt(ts)})</button><button class="ae-qz-btn ae-qz-go" id="ae-qz-resume">▶ Skip ahead</button>`;
    vis('ae-qz-fb',true);vis('ae-qz-act',true);
    el('ae-qz-resume')?.addEventListener('click',()=>{hide();adapter?.play();});
    el('ae-qz-seek')?.addEventListener('click',()=>{hide();adapter?.seek(ts);adapter?.play();});
  }

  function hide(){
    const w=el(WID);if(w)w.style.display='none';
    quiz=null;
    quizActive=false;
  }

  document.addEventListener('yt-navigate-finish',()=>{
    hide();
    cache={vid:null,segs:null};
    watchedSeconds=0;
    lastTickTime=null;
    if(watchTimer){clearInterval(watchTimer);watchTimer=null;}
    setTimeout(init,1500);
  });
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',()=>setTimeout(init,1200));
  else setTimeout(init,1200);
})();
