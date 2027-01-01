import type { Metadata } from 'next';
import { getAllPosts } from '@/lib/blog';
import indice from '../../public/blog/indice.json';

export const revalidate = 300;
export const metadata: Metadata = {
  title: {absolute: 'Caderno AB | Design, código e IA por Alexandre Belo'},
  description:'O que aprendi ao desenhar e desenvolver produtos. Decisões de interface, pesquisa com usuários e ferramentas de IA.',
  alternates: {canonical:'/blog'},
  openGraph: {title:'Caderno AB · Alexandre Belo',url:'/blog',images:['/media/ab-portfolio.jpg']},
};

export default async function BlogPage(){
  const anteriores=await getAllPosts();
  const links=[...indice,...anteriores.filter(p=> !indice.some(i=>i.slug===p.slug)).map(post=>({
    slug:post.slug,href:'/blog/'+encodeURIComponent(post.slug),title:post.title,description:post.description,
    tags:post.tags??[], minutes:parseInt(post.reading_time,10)||Math.max(1,Math.ceil(post.content.split(/\s+/).length/200)),
    published_at:post.published_at?.slice(0,10)||'',
  }))].sort((a,b)=>b.published_at.localeCompare(a.published_at));
  return <div className="ab-journal">
    <link rel="stylesheet" href="/blog/caderno.css" precedence="default" />
    <header><a className="brand-ab" href="/"><img width="62" height="35" src="/media/marca.svg" alt="Alexandre Belo" /></a>
    <nav><a href="/#projetos">Projetos</a><a href="/estudos">Estudos</a><a href="/#contato">Contato ↗</a></nav></header>
    <main>
      <div className="ab-intro"><div><p className="meta">✳ &nbsp; Alexandre Belo</p><h1>Caderno <em>AB.</em></h1></div>
      <p>Escrevo sobre as decisões que tomo ao desenhar e desenvolver produtos. Aqui eu mostro o que testei, o que funcionou e o que eu faria diferente.</p></div>
      <section aria-label="Leituras" className="post-list">{links.map((post,i)=>
        <a href={post.href} key={post.href}>
          <div className="meta"><span>{String(links.length-i).padStart(2,'0')} / {post.tags[0]||'Produto'}</span>
          <span>{post.minutes} min de leitura</span></div>
          <div><h2>{post.title}</h2><p>{post.description}</p></div><b aria-hidden="true">↗</b>
        </a>)}</section>
    </main>
    <footer><a href="/">← Portfólio</a><a href="/#contratar">Fale sobre seu projeto ↗</a></footer>
  </div>
}
