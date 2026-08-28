const test = require("node:test");
const assert = require("node:assert/strict");
const handler = require("../api/demo");

function responseMock() {
  return {
    statusCode: 200,
    headers: {},
    body: "",
    setHeader(name, value) { this.headers[name.toLowerCase()] = String(value); },
    end(value = "") { this.body = String(value); },
  };
}

async function call({ method = "POST", body = {}, headers = {}, ip = "test" } = {}) {
  const response = responseMock();
  await handler({
    method,
    body,
    headers: { "content-type": "application/json", "x-forwarded-for": ip, ...headers },
    socket: { remoteAddress: ip },
  }, response);
  return { status: response.statusCode, headers: response.headers, payload: JSON.parse(response.body) };
}

const validBody = () => ({
  nome: "Pessoa Demonstração",
  empresa: "Hospital Exemplo",
  cargo: "Gestão",
  email: "demo@example.com",
  whatsapp: "+55 11 90000-0000",
  website: "",
  form_started_at: String(Date.now() - 5000),
});

test("rejeita métodos diferentes de POST", async () => {
  const result = await call({ method: "GET", ip: "method" });
  assert.equal(result.status, 405);
  assert.equal(result.headers.allow, "POST");
});

test("rejeita tipos de conteúdo diferentes de JSON", async () => {
  const result = await call({ headers: { "content-type": "text/plain" }, ip: "content-type" });
  assert.equal(result.status, 415);
});

test("rejeita corpo maior que 8 KB", async () => {
  const result = await call({ body: { ...validBody(), nome: "x".repeat(9000) }, ip: "payload" });
  assert.equal(result.status, 413);
});

test("honeypot responde sem transmitir o lead", async () => {
  const result = await call({ body: { ...validBody(), website: "bot.example" }, ip: "honeypot" });
  assert.equal(result.status, 200);
  assert.equal(result.payload.ok, true);
  assert.equal(result.payload.lead_recorded, undefined);
});

test("preenchimento rápido demais é tratado como automação", async () => {
  const result = await call({ body: { ...validBody(), form_started_at: String(Date.now()) }, ip: "timing" });
  assert.equal(result.status, 200);
  assert.equal(result.payload.ok, true);
});

test("valida campos obrigatórios sem expor dados", async () => {
  const result = await call({ body: { ...validBody(), cargo: "" }, ip: "required" });
  assert.equal(result.status, 400);
  assert.match(result.payload.error, /obrigatórios/);
});

test("valida formato de e-mail", async () => {
  const result = await call({ body: { ...validBody(), email: "invalido" }, ip: "email" });
  assert.equal(result.status, 400);
});

test("limita a sexta tentativa do mesmo IP", async () => {
  for (let index = 0; index < 5; index += 1) {
    const result = await call({ body: { ...validBody(), website: "bot.example" }, ip: "rate-limit" });
    assert.equal(result.status, 200);
  }
  const limited = await call({ body: { ...validBody(), website: "bot.example" }, ip: "rate-limit" });
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers["retry-after"]) > 0);
});

test("só confirma conversão após aceitação pelo provedor (transporte simulado)", async (t) => {
  // Isola o ambiente inteiro sem ler arquivos .env nem usar credenciais reais.
  t.mock.property(process, 'env', { RESEND_API_KEY: 'synthetic-test-key' });
  const transport = t.mock.method(globalThis, 'fetch', async () => ({ ok: true, status: 200 }));
  const success = await call({ body: validBody(), ip: 'provider-success' });
  assert.equal(success.status, 200);
  assert.deepEqual(success.payload, { ok: true, lead_recorded: true });
  assert.equal(transport.mock.callCount(), 1);
  const bot = await call({ body: { ...validBody(), website: 'bot.example' }, ip: 'provider-bot' });
  assert.equal(bot.payload.lead_recorded, undefined);
  assert.equal(transport.mock.callCount(), 1);
});

test("falha do provedor não confirma conversão (transporte simulado)", async (t) => {
  t.mock.property(process, 'env', { RESEND_API_KEY: 'synthetic-test-key' });
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 503 }));
  const logger = t.mock.method(console, 'error', () => {});
  const result = await call({ body: validBody(), ip: 'provider-error' });
  assert.equal(result.status, 502);
  assert.equal(result.payload.lead_recorded, undefined);
  assert.deepEqual(logger.mock.calls[0].arguments, ['demo_email_provider_failure', { status: 503 }]);
});
