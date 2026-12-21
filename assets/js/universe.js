// The planet textures and star field are generated once per layout.
(() => {
  const canvas = document.querySelector('.orbit canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  let seed = 41;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function layer(width, height) {
    const target = document.createElement('canvas');
    target.width = width;
    target.height = height;
    return target.getContext('2d');
  }
  function haze(c,x,y,r,color) {
    const gradient = c.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,color);
    gradient.addColorStop(1,'#4822ba00');
    c.fillStyle = gradient;
    c.fillRect(x-r,y-r,2*r,2*r);
  }
  function planet(icy) {
    const size = 440;
    const c = layer(size,size);
    const image = c.createImageData(size,size);
    const pixels = image.data;
    const tint = icy ? [124,174,255] : [177,129,255];
    for(let i=0;i<size*size;i++) {
      const x = (i%size+.5)*2/size-1;
      const y = (Math.floor(i/size)+.5)*2/size-1;
      const r = Math.hypot(x,y);
      if(r>1) continue;
      const z = Math.sqrt(1-r*r);
      const light = (icy?-x:x)*.65-y*.69-z*.35;
      const latitude = y+.16*z+.02*Math.sin(13*x+y*9)+.005*Math.sin(x*52);
      const bands = .85+.08*Math.sin(latitude*39)+.06*Math.sin(latitude*93)+.05*Math.cos(latitude*228);
      const grain = (random()-.5)*.11;
      const shadow = .047+.08*(1-z);
      const power = shadow + Math.max(light,0)*(bands+grain) + Math.pow(1-z,3)*Math.max(0,light+.16)*1.5;
      for(let channel=0;channel<3;channel++) {
        pixels[i*4+channel] = tint[channel]*power + Math.max(0,light-.49)*100 + (channel===2?10:2);
      }
      pixels[i*4+3]=255;
    }
    c.putImageData(image,0,0);
    return c.canvas;
  }
  const icy = canvas.parentElement.classList.contains('ice');
  const globe = planet(icy);
  let width,height,scale,sky;
  let px=0,py=0,dx=0,dy=0,clock=0,previous=0,frame=0,visible=true;
  function flare(c,x,y,size,blue=false) {
    c.save();
    c.translate(x,y);
    haze(c,0,0,size*5,blue?'#589dff99':'#af73ffad');
    c.fillStyle=blue?'#c5ecff':'#f7eaff';
    c.beginPath();
    for(let n=0;n<4;n++){
      c.moveTo(-size*.17,0);
      c.quadraticCurveTo(0,-size*.06,0,-size*(n%2?.72:1));
      c.quadraticCurveTo(0,-size*.06,size*.17,0);
      c.rotate(Math.PI/2);
    }
    c.fill();
    c.restore();
  }
  const scene=canvas.parentElement;
  const pause=scene.querySelector('.pause');
  let paused=false, burst=-10, focus=0;
  const nodes=[...scene.querySelectorAll('.satellite')];
  const note=scene.querySelector('output');
  function select(index){
    focus=index;
    nodes.forEach((node,i)=>node.setAttribute('aria-pressed',String(i===index)));
    note.textContent=nodes[index].dataset.note;
    if(!paused&&!reduced.matches){
      burst=clock;
      note.animate([{opacity:0,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:360});
    }
    draw();
  }
  nodes.forEach((node,i)=>node.onclick=()=>select(i));
  pause.onclick=()=>{
    paused=!paused;
    pause.setAttribute('aria-label',paused?'Resume animation':'Pause animation');
    pause.textContent=paused?'▶':'Ⅱ';
    sync();
  };
  // Two transparent layers keep the far side of the rings behind the planet.
  const rings=[0,1].map(side=>{
    const c=layer(1440,480);
    c.translate(720,240);
    for(let i=0;i<42000;i++){
      const radius=320+random()*375;
      if(radius>482&&radius<512 || radius>590&&radius<600)continue;
      const a=(side?0:Math.PI)+random()*Math.PI;
      const alpha=.13+.33*Math.pow(Math.sin(radius*.084),4)+(radius<460?.22:0);
      c.fillStyle=(icy?'rgba(152,206,255,':'rgba(208,194,255,')+alpha+')';
      c.fillRect(Math.cos(a)*radius,Math.sin(a)*radius*.27+(random()-.5)*random()*35,random()*3+.6,1.3);
    }
    return c.canvas;
  });
  // The gallery uses a single still texture for projects without artwork.
  if(document.querySelector('.ap,.cm,#cmLive')){
    const cover=layer(640,420);
    cover.translate(320,210);
    cover.rotate(-.43);
    cover.drawImage(rings[0],-312,-104,624,208);
    cover.drawImage(globe,-130,-130,260,260);
    cover.drawImage(rings[1],-312,-104,624,208);
    document.documentElement.style.setProperty('--cover-globe','url('+cover.canvas.toDataURL('image/webp',.9)+')');
  }
  function build(){
    width=canvas.clientWidth;height=canvas.clientHeight;
    if(!width||!height)return;
    scale=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
    ctx.scale(scale,scale);
    sky=layer(canvas.width,canvas.height);sky.scale(scale,scale);
    seed=176;
    haze(sky,width*.57,height*.4,width*.43,icy?'#386fbd85':'#7444cb80');
    for(let i=0;i<1050;i++){
      sky.fillStyle='rgba(226,219,255,'+random()*.65+')';
      sky.fillRect(random()*width,random()*height,random()*1.5,.9);
    }
    draw();
  }
  function draw(){
    if(!sky)return;
    const r=Math.min(width*.208,height*.251);
    ctx.clearRect(0,0,width,height);
    ctx.drawImage(sky.canvas,0,0,width,height);
    ctx.save();
    ctx.translate(width*.5+dx*18,height*.48+dy*15+4*Math.sin(clock*.75));
    ctx.rotate(-.43+dy*.08+.024*Math.sin(clock*.45));
    for(let j=0;j<2;j++){
      if(j)ctx.drawImage(globe,-r,-r,r*2,r*2);
      ctx.drawImage(rings[j],-2.4*r,-.8*r,4.8*r,1.6*r);
      for(let i=0;i<240;i++){
        const a=(i*2.39+clock*(.19+i%7*.023))%tau;
        if((a<Math.PI)!==Boolean(j))continue;
        const radius=r*(1.15+(i%33)/29);
        const x=radius*Math.cos(a),y=radius*.27*Math.sin(a);
        if(i%35===0)flare(ctx,x,y,r*.036,icy);
        else {ctx.fillStyle='#eee6ffac';ctx.fillRect(x,y,1.6,1.5)}
      }
    }
    ctx.restore();
    const t=clock-burst;
    if(t<1.1&&!reduced.matches){
      const target=nodes[focus];
      const x=target.offsetLeft,y=target.offsetTop;
      for(let i=0;i<22;i++){
        const u=(t-i*.014)/.76;
        if(u<0||u>1)continue;
        flare(ctx,x+(width*.5-x)*u,y+(height*.48-y)*u-r*.46*Math.sin(u*Math.PI),3.7-i*.15);
      }
    }
  }
  function tick(time){
    if(time-previous>15){
      clock+=Math.min(.06,(time-previous)/1000);
      previous=time;
      dx+=(px-dx)*.08;dy+=(py-dy)*.08;
      draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(frame);
    if(visible && !paused && !document.hidden && !reduced.matches)frame=requestAnimationFrame(tick);
    else draw();
  }
  addEventListener('pointermove',e=>{px=e.clientX/innerWidth-.5;py=e.clientY/innerHeight-.5},{passive:true});
  build();
  new ResizeObserver(()=>{if(width!==canvas.clientWidth || height!==canvas.clientHeight)build()}).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(canvas);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
})();
