// ============================================================
//  WHERE AM I QUIZ — Content Script
//  Every 5 minutes: pause video, show 4-option quiz.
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
  static async fetch(videoId) {
    if (!videoId) return null;
    try {
      const html = await (await fetch(`https://www.youtube.com/watch?v=${videoId}`,{credentials:'omit',headers:{'Accept-Language':'en-US,en;q=0.9'}})).text();
      const raw  = html.split('\\u0026').join('&').split('\\/').join('/');
      const urls=[]; const re=/"baseUrl":"(https:[^"]*youtube[^"]*timedtext[^"]+)"/g; let m;
      while((m=re.exec(raw))!==null) urls.push(m[1]);
      if (!urls.length) return null;
      const xml = await (await fetch(urls.find(u=>u.includes('lang=en'))||urls[0])).text();
      if (!xml||xml.length<10) return null;
      const segs=[]; const rx=/<text start="([\d.]+)"(?:[^>]*dur="([\d.]+)")?[^>]*>([\s\S]*?)<\/text>/g;
      while((m=rx.exec(xml))!==null){
        const t=m[3].replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/<[^>]+>/g,'').trim();
        if(t) segs.push({s:parseFloat(m[1]),text:t});
      }
      return segs.length?segs:null;
    } catch(e){ return null; }
  }
  static window(segs,s,e){ if(!segs) return null; let w=segs.filter(x=>x.s>=s&&x.s<=e); if(w.length<3) w=segs.filter(x=>x.s<=e).slice(-10); return w.length>=3?w:null; }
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
    const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:'claude-sonnet-4-20250514',max_tokens:350,system:QSYS,messages:[{role:'user',content:prompt}]})});
    if(!r.ok) throw new Error(`API ${r.status}`);
    text=(await r.json()).content?.[0]?.text?.trim()||'';
  } else if(apiKey.startsWith('sk-or-')){
    const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${apiKey}`},body:JSON.stringify({model:'anthropic/claude-sonnet-4',max_tokens:350,messages:[{role:'system',content:QSYS},{role:'user',content:prompt}]})});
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
  const INTERVAL=5*60;
  let adapter=null, apiKey='', cache={vid:null,segs:null}, lastAt=0, watchTimer=null, quiz=null;

  function fmt(s){s=Math.floor(s);return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;}
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  function vis(id,v){const e=document.getElementById(id);if(e)e.hidden=!v;}
  function el(id){return document.getElementById(id);}

  function init(){
    if(document.getElementById(WID)) return;
    chrome.storage.local.get('claudeApiKey',d=>{
      apiKey=d.claudeApiKey||'';
      if(!apiKey){console.log('[QuizWidget] No API key — add one in Options.');return;}
      injectWidget();
      startWatcher();
      // Try to get adapter + prefetch in background
      tryConnect();
    });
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
    if(cache.vid===vid) return;
    cache={vid,segs:await TranscriptQ.fetch(vid)};
  }

  function startWatcher(){
    if(watchTimer) clearInterval(watchTimer);
    watchTimer=setInterval(async()=>{
      try{
        if(!adapter) adapter=new YouTubeAdapterQ();
        if(!adapter.isAvailable()) return;
        const info=adapter.getInfo();
        if(info.paused) return;
        if(info.t-lastAt>=INTERVAL){lastAt=info.t;await fire(info);}
      }catch(e){/* player not ready */}
    },5000);
  }

  async function fire(info){
    if(!adapter||!adapter.isAvailable()){adapter=new YouTubeAdapterQ();}
    if(cache.vid!==info.vid) await prefetch(info.vid);
    const segs=TranscriptQ.window(cache.segs,Math.max(0,info.t-INTERVAL),info.t);
    if(!segs){console.log('[QuizWidget] No transcript — skipping quiz');return;}
    adapter.pause();
    showLoading();
    try{quiz=await generateQuiz(apiKey,info.title,segs);showQ();}
    catch(e){console.warn('[QuizWidget]',e.message);hide();adapter.play();}
  }

  function injectWidget(){
    const w=document.createElement('div');
    w.id=WID;
    w.innerHTML=`
<div id="ae-qz-inner">
  <div id="ae-qz-hdr"><span>🧠 Quick Check</span><button id="ae-qz-x">✕</button></div>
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
    el('ae-qz-fb').innerHTML=ok?`<span class="ae-qz-ok">✓ Correct!</span> ${esc(quiz.explanation)}`:`<span class="ae-qz-bad">✗ Not quite.</span> ${esc(quiz.explanation)}`;
    const ts=quiz.answerTimestamp;
    el('ae-qz-act').innerHTML=ok
      ?`<button class="ae-qz-btn ae-qz-go" id="ae-qz-resume">▶ Keep watching</button>`
      :`<button class="ae-qz-btn ae-qz-seek" id="ae-qz-seek">⏮ Take me there (${fmt(ts)})</button><button class="ae-qz-btn ae-qz-go" id="ae-qz-resume">▶ Skip ahead</button>`;
    vis('ae-qz-fb',true);vis('ae-qz-act',true);
    el('ae-qz-resume')?.addEventListener('click',()=>{hide();adapter?.play();});
    el('ae-qz-seek')?.addEventListener('click',()=>{hide();adapter?.seek(ts);adapter?.play();});
  }

  function hide(){const w=el(WID);if(w)w.style.display='none';quiz=null;}

  document.addEventListener('yt-navigate-finish',()=>{hide();cache={vid:null,segs:null};lastAt=0;if(watchTimer){clearInterval(watchTimer);watchTimer=null;}setTimeout(init,1500);});
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',()=>setTimeout(init,1000));
  else setTimeout(init,1000);
})();
