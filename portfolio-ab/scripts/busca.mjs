import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=fileURLToPath(new URL('..',import.meta.url));
const base='https://alexandrebelo.com.br/';
const path=n=>resolve(root,'dist',n);
const get=n=>readFileSync(path(n),'utf8');
const text=h=>h.replace(/<[^>]+>/g,'').replace(/\s+/g,' ').replaceAll('&amp;','&').trim();
const html=v=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const urlList=['','decisoes.html','caderno.html'];
const page=['inicio','decisoes','caderno'];
const photo=base+'media/ab-portfolio.jpg';
const person={'@type':'Person','@id':base+'#alexandre-belo',name:'Alexandre Belo',url:base,jobTitle:'Designer de produto e desenvolvedor',email:'contato@alexandrebelo.com.br',knowsAbout:['Pesquisa de UX','Design de produto','Desenvolvimento de software','Inteligência artificial aplicada'],sameAs:['https://github.com/oalexandrebelo','https://www.linkedin.com/in/alexandrebelo/']};
const website={'@type':'WebSite','@id':base+'#website',name:'Alexandre Belo',url:base,inLanguage:'pt-BR',author:{'@id':person['@id']}};
const pages=urlList.map((permalink,i)=>{
  const filename=permalink||'index.html';
  const doc=get(filename).replace(/<!-- metadados -->[\s\S]*?<!-- fim dos metadados -->\n/g,'');
  const title=text(doc.match(/<title>(.*?)<\/title>/)[1]);
  const headline=text(doc.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)[1].replaceAll('<br>',' '));
  const desc=doc.match(/<meta name="description" content="([^"]+)"/)[1];
  return {filename,id:page[i],doc,title,headline,desc,url:base+permalink};
});
const questions=[...pages[0].doc.matchAll(/<summary><span class="mono">P\.\d+ \/<\/span>(.*?)<\/summary><p>(.*?)<\/p>/g)]
.map(([,q,a])=>({'@type':'Question',name:text(q),acceptedAnswer:{'@type':'Answer',text:text(a)}}));
if(questions.length!==18)throw Error('Confira as perguntas e respostas publicadas');
const catalog=JSON.parse(get('../catalogo.json'));
const items=catalog.map((p,i)=>({'@type':'ListItem',position:i+1,item:{'@type':'CreativeWork',name:p.name,description:p.desc,url:base+'#obra-'+p.id,...(p.url?{sameAs:p.url}:{}),creator:{'@id':person['@id']}}}));
const work={'@type':'ItemList','@id':base+'#projetos',name:'Projetos selecionados',numberOfItems:items.length,itemListElement:items};
const faq={'@type':'FAQPage','@id':base+'#duvidas',inLanguage:'pt-BR',mainEntity:questions};
const services=[...pages[0].doc.matchAll(/<article><h3 class="mono"><span>\d+ \/<\/span> (.+?)<\/h3><p>(.*?)<\/p><\/article>/g)].map(([,name,details])=>({'@type':'Offer',itemOffered:{'@type':'Service',name:text(name),description:text(details),provider:{'@id':person['@id']}}}));
if(services.length!==10) throw Error('Confira as entregas publicadas');
const serviceList={'@type':'OfferCatalog','@id':base+'#entregas',name:'Design, automação e inteligência artificial',itemListElement:services};
const outputs=new Map();
for(const {filename,id,doc,title,headline,desc,url} of pages){
 const home=id==='inicio';
 const article={'@type':'BlogPosting','@id':url+'#artigo',url,mainEntityOfPage:url,headline,description:desc,inLanguage:'pt-BR',author:{'@id':person['@id']},image:photo,isPartOf:{'@id':website['@id']}};
 const profile={'@type':'ProfilePage','@id':base+'#inicio',url,name:title,description:desc,inLanguage:'pt-BR',isPartOf:{'@id':website['@id']},mainEntity:{'@id':person['@id']},hasPart:[{'@type':'Blog',name:'Caderno AB',url:base+'blog'},{'@id':work['@id']},{'@id':faq['@id']},...pages.slice(1).map(p=>({'@type':'BlogPosting',url:p.url,headline:p.headline}))]};
 const breadcrumb={'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Alexandre Belo',item:base},{'@type':'ListItem',position:2,name:'Caderno AB',item:base+'blog'},{'@type':'ListItem',position:3,name:headline,item:url}]};
 const json={'@context':'https://schema.org','@graph':[website,person,...(home?[profile,work,serviceList,faq]:[article,breadcrumb])]};
 const tags=[
   '<!-- metadados -->',
   '<link rel="canonical" href="'+url+'">',
   '<meta name="ab:page" content="'+id+'">',
   '<meta name="author" content="Alexandre Belo">',
   '<meta name="robots" content="index,follow,max-image-preview:large">',
   ...Object.entries({title,description:desc,url,locale:'pt_BR',type:home?'website':'article',site_name:'Alexandre Belo',image:photo,'image:width':'1200','image:height':'630','image:alt':'Alexandre Belo. Design com DNA técnico.'}).map(([k,v])=>'<meta property="og:'+k+'" content="'+html(v)+'">'),
   '<meta name="twitter:card" content="summary_large_image">',
   '<meta name="twitter:image" content="'+photo+'">',
   '<script type="application/ld+json">'+JSON.stringify(json).replaceAll('<','\\u003c')+'</script>',
   '<script src="medir.js" defer></script>',
   '<!-- fim dos metadados -->'
 ].join('\n');
 outputs.set(filename,doc.replace('</head>',()=>tags+'\n</head>'));
}
outputs.set('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+pages.map(p=>'  <url><loc>'+p.url+'</loc></url>').join('\n')+'\n</urlset>\n');
outputs.set('robots.txt','User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /insights\nSitemap: '+base+'sitemap.xml\n');
outputs.set('llms.txt',['# Alexandre Belo','', '> '+pages[0].desc,'','## Páginas','',...pages.map(p=>'- ['+p.title+']('+p.url+')'),'','## Projetos','',...catalog.map(p=>'- ['+p.name+']('+base+'#obra-'+p.id+') — '+p.desc),'','## Perguntas e respostas','',...questions.map(q=>'### '+q.name+'\n\n'+q.acceptedAnswer.text+'\n'),'## Contato','','- [Contato profissional]('+base+'#contato)','- [Perfil GitHub]('+person.sameAs[0]+')',''].join('\n'));
for(const [name,value] of outputs){
 if(process.argv.includes('--check')){
   if(get(name)!==value)throw Error('Execute node scripts/busca.mjs para atualizar '+name);
 }else writeFileSync(path(name),value);
}
console.log('SEO · 3 páginas · '+questions.length+' respostas · '+items.length+' projetos.');
