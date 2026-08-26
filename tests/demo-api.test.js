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
