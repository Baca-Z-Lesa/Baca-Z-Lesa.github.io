// The planet textures and star field are generated once per layout.
(() => {
  const canvas = document.querySelector('.universe canvas');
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
  const planets = [planet(false),planet(true)];
  let width,height,scale,sky,points,paths,left,right;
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
  function build() {
    width=canvas.clientWidth;
    height=canvas.clientHeight;
    scale=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(width*scale);
    canvas.height=Math.round(height*scale);
    ctx.scale(scale,scale);
    sky=layer(canvas.width,canvas.height);
    sky.scale(scale,scale);
    seed=176;
    const compact=width<860;
    const base=compact?460:Math.min(570,420+width*.053);
    left=[width*(compact?.016:.087),compact?175:base*.626,compact?28:Math.min(84,width*.052)];
    right=[width*(compact?.975:.909),compact?72:base*.267,compact?21:Math.min(51,width*.032)];
    if(compact && width>620) left[0]=-8;
    haze(sky,width*.11,base*.69,width*.29,'#44269c4a');
    haze(sky,width*.9,base*.67,width*.33,'#4836a446');
    haze(sky,width*.5,base+120,Math.min(width*.48,750),'#743dee49');
    for(let i=0;i<width*1.25;i++){
      const x=random()*width,y=random()*height;
      const r=.2+Math.pow(random(),5)*1.05;
      sky.fillStyle='rgba(215,211,255,'+(.15+random()*.66)+')';
      sky.beginPath();sky.arc(x,y,r,0,tau);sky.fill();
    }
    paths=[];
    // Interleaved filaments with a fine trail of stardust at their leading edges.
    for(const dir of [-1,1]) {
      const point=(u,k)=>{
        const x=dir===1?width*(1-u*.68):width*u*.68;
        const y=base+(dir===1?-82:-60)+u*160+Math.sin(7*u+dir*.78+k*.54)*52
              +k*(38+42*Math.cos(8*u+dir))+54*Math.sin(u*2.7);
        return [x,y];
      };
      for(let i=0;i<48;i++){
        const k=i/24-1;
        const grad=sky.createLinearGradient(0,0,width,0);
        const hue=dir===1?'149,154,255':'187,124,255';
        const opacity=i%9===0?.76:.21;
        const stops=dir===1?[.35,.76,1]:[0,.24,.65];
        stops.forEach((v,n)=>grad.addColorStop(v,'rgba('+hue+','+(n===1?opacity:opacity*.1)+')'));
        sky.strokeStyle=grad;
        sky.lineWidth=i%9===0?1.05:.6;
        sky.beginPath();
        for(let j=0;j<=180;j++)sky.lineTo(...point(j/180,k));
        sky.stroke();
        if(i%9===0)paths.push(u=>point(u,k));
      }
      for(let i=0;i<5200;i++){
        const u=random()*.76;
        const [x,y]=point(u,(random()-.5)*1.8);
        const size=.32+random()**5*1.36;
        sky.fillStyle='rgba(192,163,255,'+(random()*.72)+')';
        sky.fillRect(x,y+(random()-.5)*random()*115,size,size);
      }
    }
    for(const [x,y,r] of [left,right])haze(sky,x,y,r*2.15,'#895eff63');
    points=[[.195,.25,6],[.26,.79,7],[.06,.12,3],[.795,.54,6],[.955,.72,8],[.685,.13,4],[.128,.95,4],[.378,.09,3]];
    points=points.map(([x,y,r])=>[x*width,y*base,compact?r*.53:r]);
    draw();
  }
  function globe([x,y,r],index) {
    ctx.save();
    ctx.translate(x+dx*(index?9:15),y+dy*12+Math.sin(clock*.67+index*3)*4);
    ctx.rotate(index?.42:-.36);
    function ring(front) {
      for(let i=0;i<22;i++){
        ctx.beginPath();
        ctx.ellipse(0,0,r*(1.36+i*.034),r*(.235+i*.008),0,front?0:Math.PI,front?Math.PI:tau);
        ctx.strokeStyle='rgba(206,179,255,'+(i===2||i===15?.75:i>11&&i<15?.02:.13+i%4*.047)+')';
        ctx.lineWidth=r*.014;
        ctx.stroke();
      }
    }
    if(!index)ring(false);
    ctx.drawImage(planets[index],-r,-r,r*2,r*2);
    if(!index)ring(true);
    ctx.restore();
  }
  function draw(){
    ctx.clearRect(0,0,width,height);
    ctx.drawImage(sky.canvas,0,0,width,height);
    points.forEach(([x,y,r],i)=>flare(ctx,x+dx*4,y+dy*4,r*(.85+.24*Math.sin(clock*1.8+i*7)),i%2));
    paths.forEach((path,i)=>{
      const u=(clock*.046+i*.173)%1;
      const [x,y]=path(u);
      flare(ctx,x,y,2.7*Math.sin(Math.PI*u),i>5);
    });
    globe(left,0);globe(right,1);
  }
  function tick(time){
    if(time-previous>32){
      clock+=Math.min(.06,(time-previous)/1000);
      previous=time;
      dx+=(px-dx)*.08;dy+=(py-dy)*.08;
      draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(frame);
    if(visible && !document.hidden && !reduced.matches)frame=requestAnimationFrame(tick);
    else draw();
  }
  addEventListener('pointermove',e=>{px=e.clientX/innerWidth-.5;py=e.clientY/innerHeight-.5},{passive:true});
  build();
  new ResizeObserver(()=>{if(width!==canvas.clientWidth || height!==canvas.clientHeight)build()}).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(canvas);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
})();
