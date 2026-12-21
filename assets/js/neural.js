(() => {
  const links = document.querySelector('.mast nav,.top nav');
  if (links) {
    const header = links.parentElement;
    let toggle = header.querySelector('.navtoggle');
    if (!toggle) {
      toggle = document.createElement('button');
      toggle.className='navtoggle';
      toggle.textContent='☰';
      toggle.setAttribute('aria-label','Menu');
      toggle.setAttribute('aria-expanded','false');
      header.append(toggle);
    }
    const mobile = document.querySelector('.account-links a');
    if (mobile) {
      const shortcut=mobile.cloneNode(true);
      shortcut.className='mobile-gallery';
      links.append(shortcut);
    }
    function menu(open) {
      toggle.setAttribute('aria-expanded',String(open));
      links.classList.toggle('open',open);
    }
    toggle.onclick=()=>menu(!links.classList.contains('open'));
    document.addEventListener('click',e=>{if(!toggle.contains(e.target))menu(false)});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
  }
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const viewer=document.querySelector('#viewer');
  function progress(){
    const max=document.documentElement.scrollHeight-innerHeight;
    document.documentElement.style.setProperty('--read',max>0?Math.min(1,Math.max(0,scrollY/max)):0);
  }
  addEventListener('scroll',progress,{passive:true});
  progress();
  if (!viewer) return;
  const screens=[...document.querySelectorAll('[data-shot]')];
  const image=document.querySelector('#tour img');
  const play=document.querySelector('#play');
  let timer,index=0;
  function show(i) {
    index=i;
    const active=screens[i];
    for(const button of screens)button.setAttribute('aria-pressed',String(button===active));
    image.src='assets/img/neural/'+active.dataset.shot+'.png';
    image.alt='Neural '+active.textContent;
    if(!motion.matches){
      image.getAnimations().forEach(animation=>animation.cancel());
      image.animate([{opacity:.35,clipPath:'polygon(0 0, 40% 0, 10% 100%, 0 100%)'},
        {opacity:1,clipPath:'polygon(0 0, 130% 0, 100% 100%, 0 100%)'}],{duration:480,easing:'cubic-bezier(.2,.8,.2,1)'});
    }
  }
  function stop(){
    clearInterval(timer);
    timer=null;
    if(play)play.querySelector('span').textContent='Take a tour';
  }
  document.addEventListener('keydown',event=>{if(event.key==='Escape')stop()});
  screens.forEach((button,i)=>button.onclick=()=>{stop();show(i)});
  if(play)play.onclick=()=>{
    if(timer){stop();return}
    play.querySelector('span').textContent='Stop tour';
    document.querySelector('#tour').scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});
    show(0);
    timer=setInterval(()=>index+1===screens.length?stop():show(index+1),3400);
  };
  document.querySelectorAll('.frame').forEach(button=>button.onclick=()=>{
    stop();
    const source=button.querySelector('img');
    const full=viewer.querySelector('img');
    full.src=source.src;
    full.alt=source.alt;
    viewer.showModal();
  });
  viewer.onclick=()=>viewer.close();
  if(!motion.matches && window.IntersectionObserver) {
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){
        entry.target.animate([{opacity:.25,transform:'translateY(22px)'},{opacity:1,transform:'none'}],{duration:620,easing:'ease-out'});
        observer.unobserve(entry.target);
      }
    });
    document.querySelectorAll('.feature>div,.feature .frame,.plans article,.maker,.questions').forEach(el=>observer.observe(el));
  }
})();
