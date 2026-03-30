window.AE_GAMES=window.AE_GAMES||{};
window.AE_GAMES['color-sort']=function(onDone){
  if(document.getElementById('ae-game-cs')) return;
  const DURATION=120;
  const COLORS=[
    {name:'sky',   bg:'#7dd3fc',bdr:'#38bdf8'},
    {name:'rose',  bg:'#fda4af',bdr:'#fb7185'},
    {name:'amber', bg:'#fcd34d',bdr:'#f59e0b'},
    {name:'emerald',bg:'#6ee7b7',bdr:'#34d399'},
  ];
  const overlay=document.createElement('div');
  overlay.id='ae-game-cs';
  overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:system-ui,sans-serif;';
  const hdr=document.createElement('div');
  hdr.style.cssText='color:#e0ede7;font-size:14px;font-weight:600;margin-bottom:12px;display:flex;gap:24px;';
  hdr.innerHTML='<span id="ae-cs-t">2:00</span><span id="ae-cs-s">Score: 0</span><span style="color:#6b9980;font-size:12px;">Select a chip, then tap a bin</span>';
  const area=document.createElement('div');
  area.style.cssText='background:#0a1a14;border-radius:16px;padding:18px;width:min(440px,92vw);';
  const chipsEl=document.createElement('div');
  chipsEl.style.cssText='display:flex;flex-wrap:wrap;gap:8px;min-height:56px;margin-bottom:14px;padding:10px;background:#111e18;border-radius:10px;border:1px solid #1e3029;';
  const binsEl=document.createElement('div');
  binsEl.style.cssText='display:grid;grid-template-columns:repeat(4,1fr);gap:8px;';
  area.append(chipsEl,binsEl);
  const skip=document.createElement('button');
  skip.textContent='End break ✓';
  skip.style.cssText='margin-top:12px;background:#2f6f5e;color:#fff;border:none;border-radius:8px;padding:9px 22px;font-size:14px;cursor:pointer;';
  skip.onclick=finish;
  overlay.append(hdr,area,skip);
  document.body.appendChild(overlay);

  let score=0,sel=null,tLeft=DURATION,countT=null;
  let chips=[],bins={};
  let id=0;
  COLORS.forEach(c=>{for(let i=0;i<4;i++)chips.push({id:id++,c});});
  // shuffle
  for(let i=chips.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[chips[i],chips[j]]=[chips[j],chips[i]];}
  COLORS.forEach(c=>bins[c.name]=0);

  function render(){
    // chips
    chipsEl.innerHTML='';
    if(!chips.length){
      chipsEl.innerHTML='<span style="color:#5cf0b4;font-weight:600;font-size:14px;padding:8px;">🎉 All sorted!</span>';
    } else {
      chips.forEach(chip=>{
        const el=document.createElement('div');
        el.style.cssText=`width:38px;height:38px;border-radius:8px;background:${chip.c.bg};border:2.5px solid ${sel===chip.id?'#fff':chip.c.bdr};cursor:pointer;transition:transform .1s,border-color .1s;flex-shrink:0;box-sizing:border-box;`;
        if(sel===chip.id)el.style.transform='scale(1.18)';
        el.onclick=()=>{sel=(sel===chip.id)?null:chip.id;render();};
        chipsEl.appendChild(el);
      });
    }
    // bins
    binsEl.innerHTML='';
    COLORS.forEach(c=>{
      const bin=document.createElement('div');
      bin.style.cssText=`border:2px dashed ${c.bdr};border-radius:10px;padding:8px 4px;min-height:68px;display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer;transition:background .15s;`;
      bin.innerHTML=`<div style="width:22px;height:22px;border-radius:6px;background:${c.bg};border:2px solid ${c.bdr};"></div><span style="font-size:10px;color:#9abfb0;">${c.name}</span><span style="font-size:13px;font-weight:700;color:#e0ede7;">${bins[c.name]}</span>`;
      bin.onmouseenter=()=>{if(sel!==null)bin.style.background='rgba(255,255,255,.06)';};
      bin.onmouseleave=()=>bin.style.background='';
      bin.onclick=()=>{
        if(sel===null)return;
        const idx=chips.findIndex(ch=>ch.id===sel);
        if(idx===-1)return;
        if(chips[idx].c.name===c.name){
          bins[c.name]++;chips.splice(idx,1);score+=10;
        } else {
          score=Math.max(0,score-2);
          bin.style.background='rgba(239,68,68,.2)';
          setTimeout(()=>bin.style.background='',400);
        }
        sel=null;
        const sEl=document.getElementById('ae-cs-s');if(sEl)sEl.textContent=`Score: ${score}`;
        render();
      };
      binsEl.appendChild(bin);
    });
  }
  render();

  countT=setInterval(()=>{
    tLeft--;const m=Math.floor(tLeft/60),s=tLeft%60;
    const el=document.getElementById('ae-cs-t');if(el)el.textContent=`${m}:${String(s).padStart(2,'0')}`;
    if(tLeft<=0){clearInterval(countT);finish();}
  },1000);

  function finish(){clearInterval(countT);overlay.remove();onDone&&onDone();}
};
