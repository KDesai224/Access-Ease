window.AE_GAMES=window.AE_GAMES||{};
window.AE_GAMES['dinosaur']=function(onDone){
  if(document.getElementById('ae-game-dino')) return;
  const W=500,H=200,GROUND=4,DX=48,DW=36,DSH=44,DDH=26,CW=18,BW=28,BH=18,BY=30,INSET=4;

  // Colour palette — earthy/natural, no more all-blue
  const C = {
    sky:        '#2d4a1e',   // dark forest green canvas
    ground:     '#8b6914',   // earthy brown ground
    dino:       '#5dbd3a',   // bright green dino
    dinoEye:    '#1a1a2e',   // dark eye
    cactus:     '#c0392b',   // red cactus (danger!)
    bird:       '#e67e22',   // orange bird
    text:       '#f0f0e8',   // near-white text
    textMuted:  '#a0b87a',   // muted green hints
    btnBg:      '#2d4a1e',   // button bg
    deadOverlay:'rgba(26,26,46,.65)',
  };

  const overlay=document.createElement('div');
  overlay.id='ae-game-dino';
  overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;background:rgba(26,26,46,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:"Georgia","Times New Roman",serif;';

  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  canvas.style.cssText='background:#2d4a1e;border-radius:12px;display:block;outline:none;';
  canvas.tabIndex=0;

  const hdr=document.createElement('div');
  hdr.style.cssText='color:#f0f0e8;font-size:16px;font-weight:700;margin-bottom:12px;display:flex;gap:24px;align-items:center;font-family:"Courier New",Courier,monospace;';
  hdr.innerHTML='<span id="ae-d-t">2:00</span><span id="ae-d-d">Dist: 0</span><span style="color:#a0b87a;font-size:14px;">Space/↑ jump · ↓ duck</span>';

  const skip=document.createElement('button');
  skip.textContent='End break ✓';
  skip.style.cssText='margin-top:14px;background:#2d4a1e;color:#f0f0e8;border:none;border-radius:10px;padding:11px 24px;font-size:16px;cursor:pointer;font-family:"Courier New",Courier,monospace;font-weight:700;';
  skip.onclick=()=>finish();

  overlay.append(hdr,canvas,skip);document.body.appendChild(overlay);canvas.focus();
  const ctx=canvas.getContext('2d');

  let gs,screen,dead=false,raf=null,countT=null;

  // globalTimeLeft lives OUTSIDE mkGS so it is NEVER reset on crash/restart
  let globalTimeLeft=120;

  function mkGS(){return{dy:0,duck:false,jv:0,jumping:false,obs:[],speed:3.5,dist:0,lastSpawn:0,nid:0,dead:false};}
  gs=mkGS();screen='play';

  const keys={};
  function onKD(e){
    keys[e.code]=true;
    if(screen==='dead')restart();
    if(e.code==='Space'||e.code==='ArrowUp'){e.preventDefault();e.stopPropagation();doJump();}
    else if(e.code==='ArrowDown'){e.preventDefault();e.stopPropagation();gs.duck=true;}
  }
  function onKU(e){keys[e.code]=false;e.stopPropagation();}
  window.addEventListener('keydown',onKD,true);window.addEventListener('keyup',onKU,true);
  canvas.addEventListener('click',()=>{if(screen==='dead')restart();else doJump();});

  function doJump(){if(!gs.jumping&&gs.dy===0){gs.jumping=true;gs.jv=11;}}

  // restart ONLY resets game state — globalTimeLeft and countT are intentionally untouched
  function restart(){
    if(raf){cancelAnimationFrame(raf);raf=null;}
    gs=mkGS();
    screen='play';
    dead=false;
    loop();
  }

  function loop(){if(screen!=='play')return;raf=requestAnimationFrame(tick);}

  function tick(){
    if(screen!=='play')return;
    gs.duck=!!(keys['ArrowDown']||keys['KeyS']);
    if((keys['Space']||keys['ArrowUp'])&&!gs.jumping&&gs.dy===0)doJump();
    if(gs.jumping){gs.dy+=gs.jv;gs.jv-=.7;if(gs.dy<=0){gs.dy=0;gs.jumping=false;gs.jv=0;}}
    gs.dist+=gs.speed;gs.speed=Math.min(10,3.5+gs.dist/3000);
    if(gs.dist-gs.lastSpawn>280+Math.random()*250){
      gs.lastSpawn=gs.dist;
      const type=Math.random()<.35?'bird':'cactus';
      const h=type==='cactus'?20+Math.floor(Math.random()*3)*8:BH;
      gs.obs.push({id:gs.nid++,x:W+20,h,type});
    }
    gs.obs=gs.obs.filter(o=>o.x>-50);
    gs.obs.forEach(o=>o.x-=gs.speed);
    const dH=gs.duck?DDH:DSH;
    for(const o of gs.obs){
      const ox=o.x,ow=o.type==='cactus'?CW:BW,oh=o.type==='cactus'?o.h:BH;
      const obsTop=H-GROUND-(o.type==='bird'?BY+oh:oh);
      const obsBot=H-GROUND-(o.type==='bird'?BY:0);
      const dinoTop=H-GROUND-dH-gs.dy;
      const dinoBot=H-GROUND-gs.dy;
      if(DX+DW-INSET>ox+INSET&&DX+INSET<ox+ow-INSET&&dinoBot-INSET>obsTop&&dinoTop+INSET<obsBot){
        dead=true;screen='dead';cancelAnimationFrame(raf);raf=null;drawDead();return;
      }
    }
    draw();raf=requestAnimationFrame(tick);
    const dEl=document.getElementById('ae-d-d');if(dEl)dEl.textContent='Dist: '+Math.floor(gs.dist);
  }

  function draw(){
    ctx.clearRect(0,0,W,H);
    ctx.fillStyle='#8b6914';ctx.fillRect(0,H-GROUND,W,GROUND);
    const dH=gs.duck?DDH:DSH;
    ctx.fillStyle='#5dbd3a';ctx.fillRect(DX,H-GROUND-dH-gs.dy,DW,dH);
    ctx.fillStyle='#1a1a2e';ctx.fillRect(DX+DW-8,H-GROUND-dH-gs.dy+6,5,5);
    gs.obs.forEach(o=>{
      ctx.fillStyle=o.type==='cactus'?'#c0392b':'#e67e22';
      if(o.type==='cactus')ctx.fillRect(o.x,H-GROUND-o.h,CW,o.h);
      else ctx.fillRect(o.x,H-GROUND-BY-BH,BW,BH);
    });
  }

  function drawDead(){
    draw();
    ctx.fillStyle='rgba(26,26,46,.65)';ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#f0f0e8';ctx.font='bold 18px "Courier New", Courier, monospace';
    ctx.textAlign='center';ctx.fillText('💥 Hit! Click or press any key to retry',W/2,H/2);
  }

  // Timer starts once, runs independently of game state — never reset on crash
  countT=setInterval(()=>{
    if(globalTimeLeft<=0)return;
    globalTimeLeft--;
    const m=Math.floor(globalTimeLeft/60),s=globalTimeLeft%60;
    const el=document.getElementById('ae-d-t');
    if(el)el.textContent=m+':'+String(s).padStart(2,'0');
    if(globalTimeLeft<=0){clearInterval(countT);finish();}
  },1000);

  loop();

  function finish(){
    if(raf){cancelAnimationFrame(raf);raf=null;}
    clearInterval(countT);
    window.removeEventListener('keydown',onKD,true);
    window.removeEventListener('keyup',onKU,true);
    overlay.remove();
    onDone&&onDone();
  }
};
