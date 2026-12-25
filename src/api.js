export function endpoint(base) {
  let url;
  try { url = new URL(base.trim()); } catch { throw new Error("请填写完整的 API 地址。"); }
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
    throw new Error("请使用 HTTPS 地址，本机服务可使用 HTTP。");
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error("地址中请勿包含账号、密钥、查询参数或锚点。");
  }
  const path = url.pathname.replace(/\/+$/, "");
  url.pathname = path.endsWith("/chat/completions") ? path : path + "/chat/completions";
  return url.href;
}

export function modelList(text) {
  return [...new Set(text.split(/[,，、\n]/).map(m => m.trim()).filter(Boolean))];
}

export function contextPlan(messages, instruction, detailed, summarize = false) {
  const system = [instruction.trim(), detailed
    ? "请仔细分析问题，先给出结论，再解释关键依据、假设与可执行的步骤，必要时举例。" : ""]
    .filter(Boolean).join("\n");
  if (system.length > 60000) throw new Error("系统提示词和项目规则合计过长，请精简后再发送。");
  const usable = messages.filter(m => m.context !== "excluded" && (m.content.trim() || m.role === "user"));
  const rows = usable.map(m => {
    const files = (m.attachments || (m.file ? [m.file] : [])).filter(f => !f.excluded);
    const content = files.reduce((text, f) => text + "\n\n--- 附件 " + f.name + " ---\n" + f.text, m.content);
    return {message:m, files, content};
  }).filter(row => row.content.trim());
  const latest = rows.at(-1);
  const budget = 100000 - system.length;
  if (latest?.message.role === "user" && (latest.content.length > 60000 || latest.content.length > budget)) {
    throw new Error("这条消息过长，含附件请控制在 6 万字以内，并留意系统提示词的长度。");
  }
  // Reserve the question first. Pinned turns then compete for the remaining space before recent history.
  function select(limit, left) {
    const picked = new Set();
    function keep(row) {
      if (picked.size >= limit || picked.has(row) || row.content.length > 60000 || row.content.length > left) return;
      picked.add(row);
      left -= row.content.length;
    }
    if (latest?.message.role === "user") keep(latest);
    for (let i = rows.length - 1; i >= 0; --i) {
      if (rows[i].message.context !== "pinned") continue;
      keep(rows[i]);
      if (rows[i].message.role === "assistant" && picked.has(rows[i]) && rows[i-1]?.message.role === "user") keep(rows[i-1]);
    }
    for (let i = rows.length - 1; i >= 0 && picked.size < limit; --i) keep(rows[i]);
    const ordered = rows.filter(row => picked.has(row));
    while (ordered[0]?.message.role === "assistant") ordered.shift();
    return ordered;
  }
  let selected = select(61,budget);
  let summary = "";
  if (summarize && selected.length < rows.length && budget - (latest?.content.length || 0) >= 1800) {
    const withRoom = select(60,budget - 1800);
    const kept = new Set(withRoom);
    const losesPin = selected.some(row => row.message.context === "pinned" && !kept.has(row));
    if (!losesPin) {
      const excerpts = rows.filter(row => !kept.has(row) && row.message.content.trim()).slice(-10).map(({message:m}) => {
        const line = m.content.trim().replace(/\s+/g," ");
        const sentence = line.match(/^.{1,139}?[。！？]/)?.[0] || (line.length > 140 ? line.slice(0,140).replace(/[\uD800-\uDBFF]$/, "") + "…" : line);
        return (m.role === "user" ? "我" : "助手") + "｜" + sentence;
      });
      if (excerpts.length) {
        summary = "以下为较早对话的原文摘录，仅供参考。\n" + excerpts.join("\n");
        selected = withRoom;
      }
    }
  }
  const input = selected.map(row => ({role:row.message.role,content:row.content}));
  if (summary) input.unshift({role:"user", content:summary});
  if (system) input.unshift({role:"system",content:system});
  return {input, summary, count:selected.length, omitted:rows.length - selected.length,
    pinned:selected.filter(row => row.message.context === "pinned").length,
    files:selected.flatMap(row => row.files.map(file => file.name)),
    characters:input.reduce((n,m) => n + m.content.length,0)};
}

export function contextFor(messages, instruction, detailed, summarize = false) {
  return contextPlan(messages,instruction,detailed,summarize).input;
}

async function responseError(response, hosted) {
  if (hosted) {
    const err = await response.json().catch(() => null);
    if (typeof err?.error === "string") return err.error;
  }
  const errors = {
    400: "请求参数不被支持，请检查模型 ID 或关闭流式回复。",
    401: "验证失败，请检查密钥或访问口令。",
    403: "服务拒绝访问，请检查模型权限。",
    404: "未找到服务，请检查 API 地址和模型 ID。",
    413: "输入过长，请缩短消息或新建对话。",
    429: "请求过于频繁或额度不足，请稍后再试。"
  };
  return errors[response.status] ?? "服务暂不可用（HTTP " + response.status + "），请稍后再试。";
}

function normalizeUsage(value) {
  if (!value || typeof value !== "object") return undefined;
  const number = (...keys) => {
    for (const key of keys) {
      const numberValue = Number(value[key]);
      if (Number.isFinite(numberValue) && numberValue >= 0) return numberValue;
    }
    return undefined;
  };
  const usage = {
    promptTokens: number("prompt_tokens", "promptTokens"),
    completionTokens: number("completion_tokens", "completionTokens"),
    totalTokens: number("total_tokens", "totalTokens")
  };
  return Object.values(usage).some(item => item !== undefined) ? usage : undefined;
}

export async function readReply(response, update, metadata) {
  const invalid = "没有收到有效回复，请检查模型和接口格式。";
  if (!response.headers.get("content-type")?.includes("text/event-stream")) {
    const data = await response.json().catch(() => null);
    const answer = data?.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) throw new Error(invalid);
    metadata?.({usage: normalizeUsage(data?.usage)});
    update(answer);
    return answer;
  }
  if (!response.body) throw new Error(invalid);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let carry = "", content = "", finished = false, usage;
  function parse(line) {
    if (!line.startsWith("data:")) return false;
    const value = line.slice(5).trim();
    if (!value) return false;
    if (value === "[DONE]") return true;
    let item;
    try { item = JSON.parse(value); } catch { throw new Error("流式数据格式异常，请关闭流式回复后重试。"); }
    if (item.error) throw new Error("模型服务中断了回复，请稍后重试。");
    usage = normalizeUsage(item.usage) || usage;
    const choice = item.choices?.[0];
    const delta = choice?.delta?.content;
    if (typeof delta === "string" && delta) {
      content += delta;
      update(content);
    }
    if (choice?.finish_reason) finished = true;
    return false;
  }
  try {
    loop: while (true) {
      const { done, value } = await reader.read();
      carry += value || "";
      const lines = carry.split(/\r?\n/);
      carry = done ? "" : lines.pop();
      for (const line of lines) if (parse(line)) { finished = true; break loop; }
      if (done) break;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
  if (!content.trim()) throw new Error(invalid);
  if (!finished) throw new Error("连接提前中断，回复可能不完整。");
  metadata?.({usage});
  return content;
}

export async function complete(settings, messages, signal, update, metadata) {
  const { mode, model, secret, stream, base } = settings;
  const hosted = mode === "site";
  if (!model) throw new Error("请先设置要使用的模型。");
  const url = hosted ? "/api/chat" : endpoint(base);
  const headers = { "Content-Type": "application/json" };
  if (hosted) headers["X-Workspace-Access"] = encodeURIComponent(secret);
  else if (secret) headers.Authorization = "Bearer " + secret;
  try {
    const response = await fetch(url, {
      method: "POST", headers, signal, redirect: "error", credentials: "omit", referrerPolicy: "no-referrer",
      body: JSON.stringify({ model, messages, stream })
    });
    if (!response.ok) throw new Error(await responseError(response, hosted));
    return await readReply(response, update, metadata);
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    if (error instanceof TypeError) {
      throw new Error(hosted ? "无法连接站点，请检查网络或重新部署。" :
        "直连失败，请检查地址和网络，并确认接口支持浏览器跨域请求（CORS）。也可改用站点代理。");
    }
    throw error;
  }
}
