(() => {
  const bar=document.querySelector('progress');
  const article=document.querySelector('article');
  const sections=[...document.querySelectorAll('.reader aside a[href^="#"]')].map(link=>({
    link,heading:document.getElementById(link.hash.slice(1))
  })).filter(section=>section.heading);
  let frame=0, end=0, current=null;
  function measure(){
    frame=0;
    const position=scrollY+Math.min(innerHeight*.25,140);
    const atEnd=scrollY>=end;
    bar.value=atEnd?1:Math.max(0,scrollY/end);
    let active=null;
    for(const section of sections){
      if(section.top>position&&!atEnd)break;
      active=section;
    }
    if(active===current)return;
    current?.link.removeAttribute('aria-current');
    current=active;
    current?.link.setAttribute('aria-current','location');
  }
  function layout(){
    end=article.getBoundingClientRect().bottom+scrollY-innerHeight;
    for(const section of sections)section.top=section.heading.getBoundingClientRect().top+scrollY;
    schedule();
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(measure)}
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',layout);
  addEventListener('pageshow',layout);
  if('ResizeObserver' in window)new ResizeObserver(layout).observe(article);
  layout();
})();
