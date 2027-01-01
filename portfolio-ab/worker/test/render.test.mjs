import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { discoveryHTML, renderLanding, renderPost } from '../../../lib/caderno-render.mjs';

const home = readFileSync(new URL('../../dist/index.html', import.meta.url), 'utf8');
const root = 'https://alexandrebelo.com.br';
const sample = {
  title: 'Como conferir uma proposta?', description: 'Cada campo deve ter uma fonte.',
  tags: ['Contratos', 'Extração'], published_at: '2027-01-01', updated_at: '2027-01-03T13:10:00Z',
  content: 'Primeiro, confira se o valor está atualizado.\n\n## Conferência\n\nConfirme o prazo na proposta.',
  slug: 'validar-a-proposta', href: '/blog/validar-a-proposta.html', minutes: 1,
};
const graph = html => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const linked = html => graph(html).find(node => node['@type'] === 'ProfilePage').hasPart.filter(p => p['@type'] === 'BlogPosting');
const section = html => html.match(/<section id="caderno"[^>]*>[\s\S]*?<\/section>/)[0];

test('O HTML da LP e o JSON-LD seguem as três leituras atuais, mesmo depois de retirar todos os artigos', () => {
  const items = [1, 2, 3, 4].map(n => ({
    ...sample, title: 'Título ' + n, description: 'Resumo ' + n, slug: 'texto-' + n, href: '/blog/texto-' + n + '.html',
  }));
  const first = renderLanding(home, items);
  const again = renderLanding(first, items);
  assert.equal(again, first);
  assert.equal((section(first).match(/class="article-link"/g) || []).length, 3);
  assert.equal((section(first).match(/class="article-deck"/g) || []).length, 3);
  assert.deepEqual(linked(first).map(node => node.url), items.slice(0, 3).map(post => root + post.href));
  assert.match(section(first), /<p class="article-deck">Resumo 1<\/p>/);
  assert.doesNotMatch(first, /Título 4/);
  const reduced = renderLanding(first, [sample]);
  assert.equal(linked(reduced).length, 1);
  assert.doesNotMatch(reduced, /Resumo 1|texto-2\.html/);
  const empty = renderLanding(reduced, []);
  assert.deepEqual(linked(empty), []);
  assert.doesNotMatch(section(empty), /article-link|validar-a-proposta/);
  assert.match(section(empty), /href="\/blog"/);
  assert.equal(renderLanding(empty, items), first);
});

test('Os metadados públicos identificam autor, navegação e alterações de data', () => {
  const doc = renderPost(sample);
  const nodes = graph(doc);
  const post = nodes.find(n => n['@type'] === 'BlogPosting');
  const person = nodes.find(n => n['@type'] === 'Person');
  const index = nodes.find(n => n['@type'] === 'Blog');
  const trail = nodes.find(n => n['@type'] === 'BreadcrumbList');
  assert.equal(post.author['@id'], person['@id']);
  assert.equal(person['@id'], graph(home).find(n => n['@type'] === 'Person')['@id']);
  assert.equal(post.isPartOf['@id'], index['@id']);
  assert.equal(post.dateModified, new Date(sample.updated_at).toISOString());
  assert.equal(trail.itemListElement.at(-1).item, root + sample.href);
  assert.match(doc, /Atualizado em .*03\/01\/2027/);
  assert.match(doc, /href="#parte-1">Conferência<\/a>/);
  assert.match(doc, /id="parte-1">Conferência<\/h2>/);
  assert.equal(discoveryHTML(doc), doc);
  for (const page of [doc, renderLanding(home, [sample]), discoveryHTML(home)]) {
    assert.ok(page.includes('name="agent:endpoint" content="' + root + '/.well-known/search?q={query}"'));
    assert.equal((page.match(/href="\/feed.xml"/g) || []).length, 1);
    assert.match(page, /href="\/llms\.txt"/);
  }
});

test('Os textos e os destinos são seguros no HTML, no sumário, nas tags sociais e no JSON-LD', () => {
  const special = {
    ...sample, title: 'A & B </script><script>foo()</script> $&',
    description: '"><strong>Sem marcação</strong>', tags: ['<i>Especial</i>'],
    content: '## [Trecho](/blog) & <teste>\n\n![Marca "AB"](/media/marca.svg)\n\n[Exemplo](javascript:erro)\n\n<strong>Teste</strong>',
  };
  const doc = renderPost(special);
  const landing = renderLanding(home, [special]);
  for (const html of [doc, landing]) {
    assert.doesNotMatch(html, /<script>foo\(\)|<strong>Sem marcação|<i>Especial|href="javascript:/);
  }
  assert.match(doc, /href="#parte-1">Trecho &amp; &lt;teste&gt;<\/a>/);
  assert.match(doc, /property="og:image:alt" content="Marca &quot;AB&quot;"/);
  assert.equal(linked(landing)[0].headline, special.title);
  assert.throws(() => renderPost({ ...sample, href: '//externo.example' }));
  assert.throws(() => renderLanding(home, [{ ...sample, slug: 'gestao' }]));
});
