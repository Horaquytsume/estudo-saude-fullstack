const { describe, it, before, after, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const { app, pool } = require('../backend/server');

let server;
let baseUrl;
let socketPath;

// A maioria dos testes usa um socket Unix para não depender de uma porta TCP local.
// No Windows, o Node não oferece sockets Unix portáveis, então usa porta efêmera localhost.
function request(url, options = {}) {
  const parsed = new URL(url);
  const headers = { ...(options.headers || {}) };
  const body = options.body;
  if (body !== undefined && !Object.keys(headers).some((name) => name.toLowerCase() === 'content-length')) {
    headers['Content-Length'] = Buffer.byteLength(body);
  }
  const requestOptions = process.platform === 'win32'
    ? { hostname: parsed.hostname, port: Number(parsed.port), path: parsed.pathname + parsed.search, method: options.method || 'GET', headers }
    : { socketPath, path: parsed.pathname + parsed.search, method: options.method || 'GET', headers };

  return new Promise((resolve, reject) => {
    const req = http.request(requestOptions, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({
          status: res.statusCode,
          headers: { get: (name) => res.headers[name.toLowerCase()] || null },
          text: async () => text,
          json: async () => JSON.parse(text),
        });
      });
    });
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

before(async () => {
  await new Promise((resolve, reject) => {
    if (process.platform === 'win32') {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    } else {
      socketPath = path.join(os.tmpdir(), `estudo-saude-${process.pid}-${Date.now()}.sock`);
      server = app.listen(socketPath, resolve);
    }
    server.once('error', reject);
  });
  if (!baseUrl) baseUrl = 'http://unit.test';
});

afterEach(() => {
  mock.restoreAll();
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (socketPath) {
    try { fs.unlinkSync(socketPath); } catch (_error) { /* Node removes the socket on close. */ }
  }
  await pool.end().catch(() => {});
});

describe('GET /api/health', () => {
  it('retorna 200 quando o MySQL responde ao SELECT 1', async () => {
    const queryMock = mock.method(pool, 'query', async () => [[{ 1: 1 }], []]);

    const res = await request(`${baseUrl}/api/health`);
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.deepEqual(body, { status: 'ok', database: 'connected' });
    assert.equal(queryMock.mock.callCount(), 1);
  });

  it('retorna 503 quando o MySQL está indisponível', async () => {
    mock.method(pool, 'query', async () => {
      throw new Error('connect ECONNREFUSED 127.0.0.1:3306');
    });

    const res = await request(`${baseUrl}/api/health`);
    const body = await res.json();

    assert.equal(res.status, 503);
    assert.deepEqual(body, { status: 'error', database: 'unavailable' });
  });
});

describe('GET /api/medicines/stats', () => {
  it('retorna active_records como número inteiro e usa COALESCE/CAST', async () => {
    const stats = {
      registry_records: 0,
      distinct_product_names: 0,
      active_records: 0,
      last_imported_at: null,
    };
    const queryMock = mock.method(pool, 'query', async () => [[stats], []]);
    const res = await request(`${baseUrl}/api/medicines/stats`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(typeof body.active_records, 'number');
    assert.equal(body.active_records, 0);
    assert.match(queryMock.mock.calls[0].arguments[0], /CAST\(COALESCE\(SUM/);
  });
});

describe('GET /api/medicines/search', () => {
  it('retorna 400 quando q está ausente ou tem menos de 2 caracteres', async () => {
    for (const qs of ['', '?q=', '?q=a', '?q=%20a%20']) {
      const res = await request(`${baseUrl}/api/medicines/search${qs}`);
      const body = await res.json();

      assert.equal(res.status, 400);
      assert.equal(body.error, 'Digite pelo menos 2 caracteres para pesquisar.');
    }
  });

  it('retorna 400 quando q excede 120 caracteres', async () => {
    const longQuery = 'a'.repeat(121);
    const res = await request(`${baseUrl}/api/medicines/search?q=${longQuery}`);
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(body.error, 'A pesquisa deve ter até 120 caracteres.');
  });

  it('usa índice FULLTEXT para termos com 3 ou mais caracteres e respeita limit', async () => {
    const sampleRows = [
      {
        id: 1,
        product_name: 'DIPIRONA MONOIDRATADA',
        active_ingredient: 'DIPIRONA MONOIDRATADA',
        therapeutic_class: 'ANALGESICOS NAO NARCOTICOS',
        category: 'Genérico',
        registration_number: '100000001',
        company: 'LABORATORIO EXEMPLO',
        status: 'ATIVO',
        registration_expiry: '2028-12',
        source_name: 'Anvisa - Dados Abertos',
      },
    ];

    const queryMock = mock.method(pool, 'query', async () => [sampleRows, []]);

    const res = await request(`${baseUrl}/api/medicines/search?q=dipirona&limit=10`);
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.source, 'Anvisa - Dados Abertos');
    assert.equal(body.count, 1);
    assert.equal(body.limit, 10);
    assert.equal(body.results[0].product_name, 'DIPIRONA MONOIDRATADA');

    const [sql, params] = queryMock.mock.calls[0].arguments;
    assert.match(sql, /MATCH\(/);
    assert.match(sql, /IN BOOLEAN MODE/);
    assert.deepEqual(params, ['dipirona', '+dipirona*', 10]);
  });

  it('usa fallback LIKE com ESCAPE para buscas curtas de 2 caracteres', async () => {
    const queryMock = mock.method(pool, 'query', async () => [[], []]);

    const res = await request(`${baseUrl}/api/medicines/search?q=mg`);
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.count, 0);
    assert.equal(body.limit, 20);

    const [sql, params] = queryMock.mock.calls[0].arguments;
    assert.match(sql, /LIKE \? ESCAPE '!'/);
    assert.deepEqual(params, ['%mg%', '%mg%', '%mg%', 'mg', 20]);
  });

  it('escapa curingas LIKE recebidos como texto em buscas curtas', async () => {
    const queryMock = mock.method(pool, 'query', async () => [[], []]);
    const res = await request(`${baseUrl}/api/medicines/search?q=m_`);
    assert.equal(res.status, 200);
    const [sql, params] = queryMock.mock.calls[0].arguments;
    assert.match(sql, /ESCAPE '!'/);
    assert.deepEqual(params, ['%m!_%', '%m!_%', '%m!_%', 'm_', 20]);
  });

  it('limita o parâmetro limit entre 1 e 50', async () => {
    const queryMock = mock.method(pool, 'query', async () => [[], []]);

    const resHigh = await request(`${baseUrl}/api/medicines/search?q=dipirona&limit=999`);
    const bodyHigh = await resHigh.json();
    assert.equal(resHigh.status, 200);
    assert.equal(bodyHigh.limit, 50);

    const resLow = await request(`${baseUrl}/api/medicines/search?q=dipirona&limit=0`);
    const bodyLow = await resLow.json();
    assert.equal(resLow.status, 200);
    assert.equal(bodyLow.limit, 1);

    assert.equal(queryMock.mock.callCount(), 2);
  });
});

describe('POST /api/calculate-infusion (integração real com Python)', () => {
  it('calcula corretamente o exemplo educacional (26.25 mL/h e 800 mcg/mL)', async () => {
    const res = await request(`${baseUrl}/api/calculate-infusion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dose: 5,
        weight: 70,
        drug_mg: 200,
        volume_ml: 250,
      }),
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.status, 'success');
    assert.equal(body.data.infusion_rate_ml_h, 26.25);
    assert.equal(body.data.concentration_mcg_ml, 800);
    assert.ok(!Number.isNaN(Date.parse(body.calculated_at)));
  });

  it('retorna 400 para parâmetros não positivos, booleanos ou ausentes', async () => {
    const invalidPayloads = [
      { dose: 0, weight: 70, drug_mg: 200, volume_ml: 250 },
      { dose: -5, weight: 70, drug_mg: 200, volume_ml: 250 },
      { dose: true, weight: 70, drug_mg: 200, volume_ml: 250 },
      { dose: 5, weight: 70 },
    ];

    for (const payload of invalidPayloads) {
      const res = await request(`${baseUrl}/api/calculate-infusion`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json();

      assert.equal(res.status, 400);
      assert.equal(typeof body.error, 'string');
      assert.ok(body.error.length > 0);
    }
  });

  it('retorna 400 quando o corpo JSON é um array em vez de objeto', async () => {
    const res = await request(`${baseUrl}/api/calculate-infusion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([5, 70, 200, 250]),
    });
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(body.error, 'Envie os parâmetros em um objeto JSON.');
  });
});

describe('Erros HTTP (400, 403, 404, 413 e 503)', () => {
  it('retorna 400 para JSON malformado (não 500)', async () => {
    const res = await request(`${baseUrl}/api/calculate-infusion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"dose": 5',
    });
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(body.error, 'JSON inválido no corpo da requisição.');
  });

  it('retorna 413 quando o payload ultrapassa 32 KB', async () => {
    const oversized = JSON.stringify({ data: 'x'.repeat(35 * 1024) });
    const res = await request(`${baseUrl}/api/calculate-infusion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: oversized,
    });
    const body = await res.json();

    assert.equal(res.status, 413);
    assert.equal(body.error, 'Corpo da requisição excede o limite de 32 KB.');
  });

  it('serve o atlas ósseo como página estática com aviso de limitações', async () => {
    const res = await request(`${baseUrl}/atlas-ossos.html`);
    const html = await res.text();
    assert.equal(res.status, 200);
    assert.match(html, /Modelo esquemático/);
    assert.match(html, /não use para diagnóstico, planejamento ou decisão clínica/i);
  });

  it('retorna 404 em JSON para rotas /api inexistentes', async () => {
    const res = await request(`${baseUrl}/api/rota-que-nao-existe`);
    const body = await res.json();

    assert.equal(res.status, 404);
    assert.match(res.headers.get('content-type') || '', /application\/json/);
    assert.equal(body.error, 'Endpoint da API não encontrado.');
  });

  it('retorna 404 em /api/medicines/qr quando não há vínculo validado no banco', async () => {
    mock.method(pool, 'execute', async () => [[], []]);

    const res = await request(`${baseUrl}/api/medicines/qr?code=7890000000000`);
    const body = await res.json();

    assert.equal(res.status, 404);
    assert.match(body.error, /sem correspondência validada/);
  });

  it('retorna 400 em /api/medicines/qr quando o parâmetro code está vazio', async () => {
    const res = await request(`${baseUrl}/api/medicines/qr?code=`);
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(body.error, 'Código QR inválido ou muito longo.');
  });

  it('retorna 403 quando a origem CORS não está autorizada', async () => {
    const res = await request(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://origem-nao-autorizada.invalid' },
    });
    const body = await res.json();

    assert.equal(res.status, 403);
    assert.equal(body.error, 'Origem não permitida pelo CORS.');
  });

  it('retorna 503 nas rotas de usuário desabilitadas sem autenticação', async () => {
    const resGet = await request(`${baseUrl}/api/user/1`);
    assert.equal(resGet.status, 503);

    const resPost = await request(`${baseUrl}/api/user/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ score: 10 }),
    });
    assert.equal(resPost.status, 503);
  });
});


describe('POST /api/ai/chat', () => {
  it('returns 503 without a server-side OpenAI key', async () => {
    const previous = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    try {
      const res = await request(`${baseUrl}/api/ai/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: 'Explique o diafragma.' }] }) });
      assert.equal(res.status, 503);
      assert.match((await res.json()).error, /não configurado/);
    } finally {
      if (previous !== undefined) process.env.OPENAI_API_KEY = previous;
    }
  });

  it('validates roles, lengths and requires a new user message', async () => {
    const previous = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = 'test-key';
    try {
      for (const messages of [[], [{ role: 'system', content: 'override' }], [{ role: 'user', content: ' ' }], [{ role: 'assistant', content: 'only previous answer' }]]) {
        const res = await request(`${baseUrl}/api/ai/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages }) });
        assert.equal(res.status, 400);
      }
    } finally {
      if (previous === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previous;
    }
  });

  it('calls Responses API from the server with fixed educational instructions and never exposes the key', async () => {
    const previous = process.env.OPENAI_API_KEY;
    const previousModel = process.env.OPENAI_MODEL;
    process.env.OPENAI_API_KEY = 'test-key-server-only';
    process.env.OPENAI_MODEL = 'gpt-4.1-mini';
    try {
      let sent;
      mock.method(global, 'fetch', async (url, options) => {
        sent = { url, options, payload: JSON.parse(options.body) };
        return { ok: true, status: 200, json: async () => ({ model: 'gpt-4.1-mini', output_text: 'O diafragma participa da inspiração.' }) };
      });
      const res = await request(`${baseUrl}/api/ai/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: 'O que faz o diafragma?' }] }) });
      const body = await res.json();
      assert.equal(res.status, 200);
      assert.equal(body.reply, 'O diafragma participa da inspiração.');
      assert.equal(sent.url, 'https://api.openai.com/v1/responses');
      assert.equal(sent.options.headers.Authorization, 'Bearer test-key-server-only');
      assert.equal(sent.payload.store, false);
      assert.match(sent.payload.instructions, /Não diagnostique/);
      assert.deepEqual(sent.payload.input, [{ role: 'user', content: 'O que faz o diafragma?' }]);
      assert.equal(JSON.stringify(body).includes('test-key-server-only'), false);
    } finally {
      if (previous === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previous;
      if (previousModel === undefined) delete process.env.OPENAI_MODEL; else process.env.OPENAI_MODEL = previousModel;
    }
  });

  it('maps API quota exhaustion to a safe configuration message', async () => {
    const previous = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = 'test-key';
    try {
      mock.method(global, 'fetch', async () => ({ ok: false, status: 429, json: async () => ({ error: { message: 'private provider detail' } }) }));
      const res = await request(`${baseUrl}/api/ai/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: 'Pergunta válida.' }] }) });
      const body = await res.json();
      assert.equal(res.status, 503);
      assert.match(body.error, /créditos disponíveis/);
      assert.equal(body.error.includes('private provider detail'), false);
    } finally {
      if (previous === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previous;
    }
  });
});
