import AsciiTitle from "@/components/blog/ascii-title";
import ArticleCard from "@/components/blog/article-card";
import { getAllPosts, formatDate } from "@/lib/blog";

export const revalidate = 60;

const caderno = [
  { href: "/decisoes.html", title: "O que vem primeiro numa interface?" },
  { href: "/caderno.html", title: "10 ferramentas de IA para design e desenvolvimento" },
];

export default async function BlogPage() {
  const posts = await getAllPosts();
  return (
    <main className="max-w-2xl mx-auto px-4 py-4">
      <header className="px-4 pt-6 flex items-center justify-between gap-4">
        <a href="/" className="text-muted-foreground hover:text-foreground font-code text-sm transition-colors">
          <span className="text-primary">&larr;</span> Alexandre Belo
        </a>
        <a href="https://instagram.com/alexandrebelo" target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground font-code text-sm transition-colors">
          por: @alexandrebelo
        </a>
      </header>
      <AsciiTitle />
      <nav aria-label="Estudos reservados" className="px-4 mb-2 flex justify-end">
        <a href="/estudos" title="Acessar estudos com senha" className="inline-flex min-h-11 items-center px-1 text-muted-foreground hover:text-foreground font-code text-xs transition-colors underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
          Estudos
        </a>
      </nav>
      <section className="flex flex-col gap-0 px-4" aria-label="Leituras">
        {caderno.map(({ href, title }, i) => (
          <ArticleCard key={href} number={String(posts.length + caderno.length - i).padStart(2, "0")} title={title} href={href} />
        ))}
        {posts.map((post, i) => (
          <ArticleCard key={post.slug} number={String(posts.length - i).padStart(2, "0")} title={post.title} slug={post.slug} date={post.published_at ? formatDate(post.published_at) : ""} />
        ))}
      </section>
    </main>
  );
}
