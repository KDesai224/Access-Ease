window.AE_GAMES=window.AE_GAMES||{};
window.AE_GAMES['bubble-pop']=function(onDone){
  if(document.getElementById('ae-game-bp')) return;
  const DURATION=120;
  // Colourful bubble palette — purples, pinks, teals, ambers
  const COLORS=['#9b59b6','#e91e8c','#1abc9c','#f39c12','#e74c3c','#3498db','#2ecc71','#e67e22'];
  const overlay=document.createElement('div');
  overlay.id='ae-game-bp';
  overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;background:rgba(15,15,30,.90);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:"Georgia","Times New Roman",serif;';
  const canvas=document.createElement('canvas');
  const CW=Math.min(500,window.innerWidth-32),CH=Math.min(380,window.innerHeight-140);
  canvas.width=CW;canvas.height=CH;
  canvas.style.cssText='background:#0f0f1e;border-radius:14px;display:block;cursor:crosshair;';
  const hdr=document.createElement('div');
  hdr.style.cssText='color:#f0f0e8;font-size:16px;font-weight:700;margin-bottom:12px;display:flex;gap:24px;font-family:"Courier New",Courier,monospace;';
  hdr.innerHTML='<span id="ae-bp-t">2:00</span><span id="ae-bp-s">Popped: 0</span><span style="color:#9b8fc0;font-size:14px;">Click the bubbles!</span>';
  const skip=document.createElement('button');
  skip.textContent='End break ✓';
  skip.style.cssText='margin-top:14px;background:#1a1a3e;color:#f0f0e8;border:none;border-radius:10px;padding:11px 24px;font-size:16px;cursor:pointer;font-family:"Courier New",Courier,monospace;font-weight:700;';
  skip.onclick=finish;
  overlay.append(hdr,canvas,skip);document.body.appendChild(overlay);
  const ctx=canvas.getContext('2d');
  let bubbles=[],score=0,tLeft=DURATION,raf,spawnT,countT;
  function mkb(){return{x:50+Math.random()*(CW-100),y:CH+30,r:22+Math.random()*18,speed:.5+Math.random()*.5,color:COLORS[Math.floor(Math.random()*COLORS.length)],pop:false,pa:1};}
  function draw(){
    ctx.clearRect(0,0,CW,CH);
    ctx.fillStyle='#2a2a4a';ctx.fillRect(0,CH-4,CW,4);
    bubbles.forEach(b=>{
      if(!b.pop)b.y-=b.speed;else b.pa-=.06;
      if(b.pa<=0)return;
      ctx.globalAlpha=b.pop?b.pa:1;
      ctx.beginPath();ctx.arc(b.x,b.y,b.r*(b.pop?1.4:1),0,Math.PI*2);
      ctx.fillStyle=b.color;ctx.fill();
      ctx.strokeStyle='rgba(255,255,255,.25)';ctx.lineWidth=2;ctx.stroke();
      if(!b.pop){ctx.beginPath();ctx.arc(b.x-b.r*.3,b.y-b.r*.35,b.r*.22,0,Math.PI*2);ctx.fillStyle='rgba(255,255,255,.35)';ctx.fill();}
    });
    ctx.globalAlpha=1;
    bubbles=bubbles.filter(b=>b.y>-60&&(!b.pop||b.pa>0));
    raf=requestAnimationFrame(draw);
  }
  canvas.addEventListener('click',e=>{
    const r=canvas.getBoundingClientRect();
    const mx=(e.clientX-r.left)*(CW/r.width),my=(e.clientY-r.top)*(CH/r.height);
    for(let i=bubbles.length-1;i>=0;i--){const b=bubbles[i];if(!b.pop&&Math.hypot(mx-b.x,my-b.y)<b.r){b.pop=true;score++;document.getElementById('ae-bp-s').textContent='Popped: '+score;break;}}
  });
  spawnT=setInterval(()=>{if(bubbles.filter(b=>!b.pop).length<10)bubbles.push(mkb());},700);
  countT=setInterval(()=>{tLeft--;const m=Math.floor(tLeft/60),s=tLeft%60;const el=document.getElementById('ae-bp-t');if(el)el.textContent=m+':'+String(s).padStart(2,'0');if(tLeft<=0){clearInterval(countT);finish();}},1000);
  for(let i=0;i<5;i++)bubbles.push(mkb());
  draw();
  function finish(){clearInterval(spawnT);clearInterval(countT);cancelAnimationFrame(raf);overlay.remove();onDone&&onDone();}
};
