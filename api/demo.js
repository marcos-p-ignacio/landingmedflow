const MAX_BODY_BYTES = 8 * 1024;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 5;
const MIN_FORM_TIME_MS = 1500;
const MAX_FORM_AGE_MS = 2 * 60 * 60 * 1000;
const fieldLimits = { nome: 100, empresa: 120, cargo: 100, email: 254, whatsapp: 40 };

const rateBuckets = globalThis.__autivisDemoRateBuckets || new Map();
globalThis.__autivisDemoRateBuckets = rateBuckets;

const json = (response, statusCode, payload) => {
  response.statusCode = statusCode;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.end(JSON.stringify(payload));
};

const clean = (value, maxLength) =>
  String(value || "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const getHeader = (request, name) => {
  if (typeof request.headers?.get === "function") return request.headers.get(name);
  return request.headers?.[name] || request.headers?.[name.toLowerCase()];
};

const getClientKey = (request) => {
  const forwarded = getHeader(request, "x-forwarded-for");
  const realIp = getHeader(request, "x-real-ip");
  return String(forwarded || realIp || request.socket?.remoteAddress || "unknown").split(",")[0].trim();
};

const consumeRateLimit = (request, response) => {
  const now = Date.now();
  const key = getClientKey(request);
  const recent = (rateBuckets.get(key) || []).filter((timestamp) => now - timestamp < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    const retryAfter = Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - recent[0])) / 1000));
    response.setHeader("Retry-After", String(retryAfter));
    rateBuckets.set(key, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  if (rateBuckets.size > 1000) {
    for (const [bucketKey, timestamps] of rateBuckets) {
      if (!timestamps.some((timestamp) => now - timestamp < RATE_WINDOW_MS)) rateBuckets.delete(bucketKey);
    }
  }
  return true;
};

const readBody = async (request) => {
  if (request.body && typeof request.body === "object") {
    if (Buffer.byteLength(JSON.stringify(request.body), "utf8") > MAX_BODY_BYTES) {
      const error = new Error("Payload too large");
      error.code = "PAYLOAD_TOO_LARGE";
      throw error;
    }
    return request.body;
  }

  const declaredLength = Number(getHeader(request, "content-length") || 0);
  if (declaredLength > MAX_BODY_BYTES) {
    const error = new Error("Payload too large");
    error.code = "PAYLOAD_TOO_LARGE";
    throw error;
  }

  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of request) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_BODY_BYTES) {
      const error = new Error("Payload too large");
      error.code = "PAYLOAD_TOO_LARGE";
      throw error;
    }
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
};

const looksAutomated = (body) => {
  if (clean(body.website, 200)) return true;
  const startedAt = Number(body.form_started_at);
  const elapsed = Date.now() - startedAt;
  return !Number.isFinite(startedAt) || elapsed < MIN_FORM_TIME_MS || elapsed > MAX_FORM_AGE_MS;
};

module.exports = async (request, response) => {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return json(response, 405, { error: "Método não permitido." });
  }

  const contentType = String(getHeader(request, "content-type") || "").toLowerCase();
  if (!contentType.startsWith("application/json")) {
    return json(response, 415, { error: "Formato de conteúdo não suportado." });
  }

  if (!consumeRateLimit(request, response)) {
    return json(response, 429, { error: "Muitas tentativas. Aguarde alguns minutos e tente novamente." });
  }

  try {
    const body = await readBody(request);
    if (looksAutomated(body)) return json(response, 200, { ok: true });

    const lead = Object.fromEntries(
      Object.entries(fieldLimits).map(([field, limit]) => [field, clean(body[field], limit)]),
    );
    lead.email = lead.email.toLowerCase();

    if (Object.values(lead).some((value) => !value)) {
      return json(response, 400, { error: "Preencha todos os campos obrigatórios." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) {
      return json(response, 400, { error: "Informe um e-mail válido." });
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) return json(response, 500, { error: "Envio de e-mail ainda não configurado." });

    const to = process.env.DEMO_TO_EMAIL || "contato@autivis.ai";
    const from = process.env.DEMO_FROM_EMAIL || "AutiVis Health <onboarding@resend.dev>";
    const submittedAt = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
    const subject = `Nova solicitação de demonstração - ${lead.empresa}`;
    const text = [
      "Nova solicitação de demonstração pela landing page da AutiVis Health.", "",
      `Nome: ${lead.nome}`, `Empresa: ${lead.empresa}`, `Cargo: ${lead.cargo}`,
      `E-mail: ${lead.email}`, `WhatsApp: ${lead.whatsapp}`, `Data/Hora: ${submittedAt}`,
    ].join("\n");
    const html = `
      <div style="font-family: Arial, sans-serif; color: #07152f; line-height: 1.6;">
        <h2 style="margin: 0 0 16px;">Nova solicitação de demonstração</h2>
        <p>Um visitante enviou o formulário da landing page da AutiVis Health.</p>
        <table style="border-collapse: collapse; width: 100%; max-width: 640px;"><tbody>
          <tr><td style="padding: 8px 0; font-weight: 700;">Nome</td><td>${escapeHtml(lead.nome)}</td></tr>
          <tr><td style="padding: 8px 0; font-weight: 700;">Empresa</td><td>${escapeHtml(lead.empresa)}</td></tr>
          <tr><td style="padding: 8px 0; font-weight: 700;">Cargo</td><td>${escapeHtml(lead.cargo)}</td></tr>
          <tr><td style="padding: 8px 0; font-weight: 700;">E-mail</td><td>${escapeHtml(lead.email)}</td></tr>
          <tr><td style="padding: 8px 0; font-weight: 700;">WhatsApp</td><td>${escapeHtml(lead.whatsapp)}</td></tr>
          <tr><td style="padding: 8px 0; font-weight: 700;">Data/Hora</td><td>${escapeHtml(submittedAt)}</td></tr>
        </tbody></table>
      </div>`;

    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, reply_to: lead.email, subject, text, html }),
    });

    if (!resendResponse.ok) {
      console.error("demo_email_provider_failure", { status: resendResponse.status });
      return json(response, 502, { error: "Não foi possível enviar sua solicitação agora. Tente novamente em alguns minutos." });
    }
    return json(response, 200, { ok: true, lead_recorded: true });
  } catch (error) {
    if (error?.code === "PAYLOAD_TOO_LARGE") return json(response, 413, { error: "Conteúdo enviado acima do limite permitido." });
    console.error("demo_request_failure", { name: error?.name || "Error" });
    return json(response, 500, { error: "Não foi possível enviar sua solicitação agora. Tente novamente em alguns minutos." });
  }
};
