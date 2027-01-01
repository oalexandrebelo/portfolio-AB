import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { publishPosts } from '../../caderno.mjs';
import catalog from '../../catalogo.json' with { type: 'json' };

const dist = new URL('../../dist/', import.meta.url);
const source = fileURLToPath(new URL('../../../conteudo/blog/', import.meta.url));
const read = path => readFileSync(path, 'utf8');
const home = read(new URL('index.html', dist));
const attr = (tag, key) => tag.match(new RegExp('\\s' + key + '="([^"]*)"'))?.[1];
const links = html => [...html.matchAll(/<a\s[^>]*>/g)].map(([tag]) => attr(tag, 'href')).filter(Boolean);
function schema(html, type) {
  const objects = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .map(([, json]) => JSON.parse(json)).flatMap(item => item['@graph'] ?? [item]);
  const node = objects.find(item => item['@type'] === type);
  assert.ok(node, 'JSON-LD ausente para ' + type);
  return node;
}

test('A LP, o índice público e a gestão apontam para as mesmas leituras e páginas canônicas', t => {
  const dest = mkdtempSync(join(tmpdir(), 'ab-landing-'));
  t.after(() => rmSync(dest, { recursive: true, force: true }));
  const output = file => read(join(dest, file));
  for (const file of ['index.html', 'decisoes.html', 'caderno.html', 'llms.txt']) {
    const text = read(new URL(file, dist)).replaceAll('href="index.html#', 'href="/#');
    writeFileSync(join(dest, file === 'index.html' ? 'ab-inicio.html' : file), text);
  }
  publishPosts(source, dest);
  const landing = output('ab-inicio.html');
  const posts = JSON.parse(output('blog/artigos.json'));
  const index = JSON.parse(output('blog/indice.json'));
  assert.ok(index.length > 0);
  assert.deepEqual(index.map(p => p.slug), posts.map(p => p.slug));
  assert.equal(new Set(index.map(p => p.href)).size, posts.length);
  const section = landing.match(/<section\b[^>]*id="caderno"[^>]*>[\s\S]*?<\/section>/)[0];
  assert.ok(links(section).includes('/blog'));
  assert.deepEqual(links(section).filter(href => href !== '/blog'), index.slice(0, 3).map(p => p.href));
  const profile = schema(landing, 'ProfilePage');
  assert.deepEqual(profile.hasPart.filter(p => p['@type'] === 'BlogPosting').map(p => p.url),
    index.slice(0, 3).map(p => new URL(p.href, profile.url).href));
  for (const [i, post] of index.entries()) {
    if (i) assert.ok(index[i - 1].published_at >= post.published_at);
    assert.equal(post.title, posts[i].title);
    assert.ok(posts[i].content.trim() && !('content' in post));
    const page = output(post.href);
    const article = schema(page, 'BlogPosting');
    const canonical = attr(page.match(/<link\b[^>]*rel="canonical"[^>]*>/)[0], 'href');
    assert.equal(canonical, new URL(post.href, schema(landing, 'ProfilePage').url).href);
    assert.equal(article.mainEntityOfPage, canonical);
    assert.equal(article.headline, post.title);
    assert.ok(links(page).includes('/blog'), post.href);
    for (const href of links(page).filter(h => h.startsWith('/#') || h.startsWith('#'))) {
      const target = href.startsWith('/#') ? landing : page;
      assert.ok(target.includes('id="' + href.split('#')[1] + '"'), post.href + ' → ' + href);
    }
  }
});

test('Os projetos em JSON-LD levam à obra certa e só expõem endereços públicos', () => {
  const list = schema(home, 'ItemList');
  assert.equal(list.numberOfItems, catalog.length);
  assert.equal(list.itemListElement.length, catalog.length);
  for (const [i, { item, position }] of list.itemListElement.entries()) {
    assert.equal(position, i + 1);
    assert.equal(new URL(item.url).hash, '#obra-' + catalog[i].id);
    assert.equal(item.sameAs, catalog[i].url);
  }
});

test('Cada proposta tem uma mensagem própria e o WhatsApp inicial corresponde à seleção', () => {
  const section = home.match(/<section\b[^>]*id="contratar"[^>]*>[\s\S]*?<\/section>/)[0];
  const buttons = [...section.matchAll(/<button\b[^>]*data-message="[^"]*"[^>]*>/g)].map(([tag]) => tag);
  const selected = buttons.filter(btn => attr(btn, 'aria-pressed') === 'true');
  assert.equal(selected.length, 1);
  const items = [...section.matchAll(/<li>(.*?)<\/li>/g)].map(([, text]) => text);
  assert.ok(buttons.length >= 3 && items.length > 0);
  assert.deepEqual(attr(selected[0], 'data-list').split('|'), items);
  for (const btn of buttons) {
    const entries = attr(btn, 'data-list').split('|');
    assert.equal(entries.length, items.length);
    assert.ok(entries.every(text => text.trim()) && attr(btn, 'data-message').trim());
  }
  assert.equal(new Set(buttons.map(btn => attr(btn, 'data-message'))).size, buttons.length);
  const proposal = new URL(links(section).find(href => href.startsWith('https://wa.me/')));
  const contact = new URL(attr(home.match(/<form\b[^>]*id="briefing"[^>]*>/)[0], 'action'));
  assert.equal(proposal.pathname, contact.pathname);
  assert.ok(proposal.searchParams.get('text').endsWith(attr(selected[0], 'data-message')));
});
