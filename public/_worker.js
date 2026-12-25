// Cloudflare Pages advanced mode. Only /api/* reaches this worker in production.
const failure = (error, status) => Response.json({ error }, {
  status, headers: { "Cache-Control": "no-store" }
});

function config(env) {
  const models = [...new Set((env.AI_MODELS || "").split(",").map(s => s.trim()).filter(Boolean))];
  if (!env.AI_API_KEY?.trim() || !env.ACCESS_PASSWORD?.trim() || !models.length) return;
  try {
    const url = new URL(env.AI_BASE_URL);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return;
    url.pathname = url.pathname.replace(/\/+$/, "");
    if (!url.pathname.endsWith("/chat/completions")) {
      url.pathname = url.pathname.replace(/\/$/, "") + "/chat/completions";
    }
    return { url, models };
  } catch { return; }
}

async function authorized(value, password) {
  if (!value || value.length > 1024) return false;
  const bytes = new TextEncoder();
  const hash = async s => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.encode(s)));
  const [a, b] = await Promise.all([hash(value), hash(password)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function readRequest(request) {
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, raw = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 512 * 1024) {
      await reader.cancel();
      return;
    }
    raw += decoder.decode(value, { stream: true });
  }
  return JSON.parse(raw + decoder.decode());
}

export default {
  async fetch(request, env) {
    const { pathname, origin } = new URL(request.url);
    if (!pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    const site = config(env);
    if (pathname === "/api/config" && request.method === "GET") {
      return Response.json({ models: site?.models ?? [] }, { headers: { "Cache-Control": "no-store" } });
    }
    if (pathname !== "/api/chat") return failure("接口不存在", 404);
    if (request.method !== "POST") return failure("请使用 POST 请求", 405);
    if (!site) return failure("站点尚未配置模型服务，请使用个人直连。", 503);
    const from = request.headers.get("origin");
    if (from && from !== origin) return failure("请从本站发起请求。", 403);
    if (!await authorized(request.headers.get("x-workspace-access"), encodeURIComponent(env.ACCESS_PASSWORD.trim()))) {
      return failure("访问口令有误，请在设置中重新输入。", 401);
    }
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
      return failure("需要 JSON 格式。", 415);
    }
    let payload;
    try { payload = await readRequest(request); }
    catch { return failure("请求内容无效。", 400); }
    if (payload === undefined) return failure("内容过长，请精简对话。", 413);
    const { messages, model, stream } = payload || {};
    if (!site.models.includes(model) || !Array.isArray(messages) || !messages.length || messages.length > 64 ||
        messages.at(-1)?.role !== "user" || messages.some((m, i) =>
          !m || !["system", "user", "assistant"].includes(m.role) || (m.role === "system" && i !== 0) ||
          typeof m.content !== "string" || !m.content.trim() || m.content.length > 60000)) {
      return failure("请检查模型名称和消息内容。", 400);
    }
    try {
      const result = await fetch(site.url, {
        // Older Pages compatibility dates support manual redirects but not redirect: "error".
        method: "POST", redirect: "manual", signal: request.signal,
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + env.AI_API_KEY.trim() },
        body: JSON.stringify({
          model, stream: stream !== false,
          messages: messages.map(({ role, content }) => ({ role, content }))
        })
      });
      if (!result.ok) {
        await result.body?.cancel();
        if (result.status >= 300 && result.status < 400) return failure("模型服务返回了重定向，请配置最终的 API 地址。", 502);
        if (result.status === 429) return failure("模型服务限流或额度不足，请稍后再试。", 429);
        if ([401, 403].includes(result.status)) return failure("请检查站点配置的 API Key 和模型权限。", 502);
        return failure("模型服务返回 " + result.status + "，请检查站点配置和输入长度。", 502);
      }
      const type = result.headers.get("content-type") || "";
      if (!/^(text\/event-stream|application\/json)\b/i.test(type)) {
        await result.body?.cancel();
        return failure("模型没有返回聊天数据，请检查 API 地址。", 502);
      }
      return new Response(result.body, { headers: {
        "Content-Type": type, "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store, no-transform"
      }});
    } catch { return failure("暂时无法连接模型服务，请检查站点的 API 地址。", 502); }
  }
};
