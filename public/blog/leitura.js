(() => {
  const bar=document.querySelector('progress');
  const article=document.querySelector('article');
  function measure(){
    const end=article.getBoundingClientRect().bottom+scrollY-innerHeight;
    bar.value=Math.max(0,Math.min(1,scrollY/Math.max(1,end)));
  }
  addEventListener('scroll',measure,{passive:true});
  new ResizeObserver(measure).observe(article);
  measure();
})();
