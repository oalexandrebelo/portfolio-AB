const PROJECT_KEYS = new Set(/* @catalogo-ids */ []);

const EVENT_KEYS = new Map([
  ["page_view", new Set(["inicio", "caderno","decisoes"])],
  ["arrival", new Set(["busca", "ia", "social", "github", "direto", "outros"])],
  ["nav_click", new Set([
    "inicio", "processo", "entregas", "codigo", "atividade", "projetos",
    "decisoes", "sobre", "contratar", "duvidas", "caderno", "contato",
  ])],
  ["section_view", new Set([
    "projetos", "entregas", "atividade", "contato", "codigo", "sobre",
    "contratar", "caderno",
  ])],
  ["project_open", PROJECT_KEYS],
  ["project_link", PROJECT_KEYS],
  ["preview_mode", new Set(["ascii", "imagem"])],
  ["performance", new Set([
    "lcp-bom", "lcp-medio", "lcp-ruim", "cls-bom", "cls-medio", "cls-ruim",
  ])],
  ["search", new Set(["vazio", "resultado"])],
  ["contact_click", new Set(["whatsapp", "email", "briefing"])],
]);

const BRAZIL_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  calendar: "gregory",
  numberingSystem: "latn",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const MAX_EVENT_BYTES = 256;
const RESPONSE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const INCREMENT = `
  INSERT INTO metricas_diarias (day, event, key, count)
  VALUES (?, ?, ?, 1)
  ON CONFLICT (day, event, key)
  DO UPDATE SET count = count + 1
`;
const LAST_30_DAYS = `
  SELECT day, event, key, count
  FROM metricas_diarias
  WHERE day BETWEEN ? AND ?
  ORDER BY day, event, key
`;

function response(status, headers = {}) {
  return new Response(null, {
    status,
    headers: { ...RESPONSE_HEADERS, ...headers },
  });
}

export function nowInBrazil() {
  const parts = BRAZIL_DATE.formatToParts(new Date());
  return ["year", "month", "day"]
    .map(part => parts.find(item => item.type === part).value)
    .join("-");
}

export function isSameOriginPost(request, url) {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite !== null && fetchSite !== "same-origin") return false;
  if (origin === null || origin === "null") return fetchSite === "same-origin";
  return origin === url.origin;
}

export async function readEvent(request, projectKeys = PROJECT_KEYS) {
  if (Number(request.headers.get("content-length")) > MAX_EVENT_BYTES) {
    return { status: 413 };
  }

  if (!request.body) return { status: 400 };
  const reader = request.body.getReader();
  const bytes = new Uint8Array(MAX_EVENT_BYTES);
  let length = 0;
  let data;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (length + value.byteLength > bytes.byteLength) {
        void reader.cancel().catch(() => {});
        return { status: 413 };
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
    const decoder = new TextDecoder("utf-8", { fatal: true });
    data = JSON.parse(decoder.decode(bytes.subarray(0, length)));
  } catch {
    return { status: 400 };
  } finally {
    reader.releaseLock();
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { status: 400 };
  }
  const fields = Object.keys(data);
  const { event } = data;
  if (event === "page_view" && fields.length === 1 && fields[0] === "event") {
    return { event, key: "inicio" };
  }
  const { key } = data;
  if (fields.length !== 2 || typeof event !== "string" || typeof key !== "string") {
    return { status: 400 };
  }
  const projectAnchor = event === "nav_click" && key.startsWith("obra-")
    && projectKeys.has(key.slice(5));
  const validKeys = EVENT_KEYS.get(event);
  if (!(validKeys === PROJECT_KEYS ? projectKeys : validKeys)?.has(key) && !projectAnchor) {
    return { status: 400 };
  }
  return { event, key };
}

async function readMetrics(request, env) {
  const ownerId = env.METRICS_OWNER_ID;
  const ownerEmail = env.METRICS_OWNER_EMAIL;
  if (!ownerId && !ownerEmail) return response(405, { Allow: "POST" });

  const userId = request.headers.get("oai-authenticated-user-id");
  if (!userId) return response(401);

  const owner = ownerId
    ? userId === ownerId
    : request.headers.get("oai-authenticated-user-email") === ownerEmail;
  if (!owner) return response(403);
  if (!env.DB) return response(503);

  const endDay = nowInBrazil();
  const start = new Date(endDay + "T00:00:00.000Z");
  start.setUTCDate(start.getUTCDate() - 29);
  const startDay = start.toISOString().slice(0, 10);

  try {
    const result = await env.DB.prepare(LAST_30_DAYS).bind(startDay, endDay).all();
    if (!result.success) return response(503);
    return Response.json(
      { startDay, endDay, rows: result.results },
      { headers: RESPONSE_HEADERS },
    );
  } catch {
    return response(503);
  }
}

export async function metrics(request, env) {
  if (request.method === "GET") return readMetrics(request, env);
  if (request.method !== "POST") {
    return response(405, { Allow: env.METRICS_OWNER_ID || env.METRICS_OWNER_EMAIL ? "GET, POST" : "POST" });
  }

  const url = new URL(request.url);
  if (!isSameOriginPost(request, url)) return response(403);
  if (url.search) return response(400);
  if (request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1") {
    return response(204);
  }
  const mediaType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (mediaType !== "application/json") return response(415);

  const { event, key, status } = await readEvent(request);
  if (status) return response(status);
  if (!env.DB) return response(503);

  try {
    const result = await env.DB.prepare(INCREMENT).bind(nowInBrazil(), event, key).run();
    return response(result.success ? 204 : 503);
  } catch {
    return response(503);
  }
}
