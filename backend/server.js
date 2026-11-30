const path = require('path');
const { spawn } = require('child_process');
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

// Carrega backend/.env primeiro e usa .env da raiz como fallback sem sobrescrever variaveis do ambiente/Docker.
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
const port = Number(process.env.PORT || 3000);

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable('x-powered-by');

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origem não permitida pelo CORS.'));
    },
  })
);

app.use(express.json({ limit: '32kb' }));

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'estudo_saude_app',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'estudo_saude',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 10000,
});

function buildBooleanFulltextQuery(raw) {
  const tokens = raw
    .replace(/[+\-><()~*"@]+/g, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 3);

  if (!tokens.length) return null;
  return tokens.map((token) => `+${token}*`).join(' ');
}

function escapeLikePattern(raw) {
  return raw.replace(/[!%_]/g, '!$&');
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (_error) {
    res.status(503).json({ status: 'error', database: 'unavailable' });
  }
});

app.get('/api/medications', async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, med_class, indication, contraindications, nursing_care FROM medications ORDER BY name'
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

app.get('/api/medicines/stats', async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT
        COUNT(*) AS registry_records,
        COUNT(DISTINCT LOWER(product_name)) AS distinct_product_names,
        CAST(COALESCE(SUM(CASE WHEN status = 'ATIVO' THEN 1 ELSE 0 END), 0) AS UNSIGNED) AS active_records,
        MAX(imported_at) AS last_imported_at
      FROM anvisa_medicines`
    );
    res.json({ source: 'Anvisa - Dados Abertos', ...rows[0] });
  } catch (error) {
    next(error);
  }
});

// Pesquisa no catálogo oficial importado da Anvisa; retorna somente registros ativos.
app.get('/api/medicines/search', async (req, res, next) => {
  const q = String(req.query.q || '').trim();
  const parsedLimit = Number.parseInt(req.query.limit, 10);
  const limit = Math.min(Math.max(Number.isNaN(parsedLimit) ? 20 : parsedLimit, 1), 50);

  if (q.length < 2) {
    return res.status(400).json({ error: 'Digite pelo menos 2 caracteres para pesquisar.' });
  }
  if (q.length > 120) {
    return res.status(400).json({ error: 'A pesquisa deve ter até 120 caracteres.' });
  }

  try {
    const ftQuery = buildBooleanFulltextQuery(q);
    let rows;

    if (ftQuery) {
      [rows] = await pool.query(
        `SELECT id, product_name, active_ingredient, therapeutic_class, category,
                registration_number, company, status, registration_expiry, source_name
         FROM anvisa_medicines
         WHERE status = 'ATIVO'
           AND (
             registration_number = ?
             OR MATCH(product_name, active_ingredient, therapeutic_class, company)
                AGAINST(? IN BOOLEAN MODE)
           )
         ORDER BY product_name
         LIMIT ?`,
        [q, ftQuery, limit]
      );
    } else {
      const like = `%${escapeLikePattern(q)}%`;
      [rows] = await pool.query(
        `SELECT id, product_name, active_ingredient, therapeutic_class, category,
                registration_number, company, status, registration_expiry, source_name
         FROM anvisa_medicines
         WHERE status = 'ATIVO'
           AND (
             product_name LIKE ? ESCAPE '!'
             OR active_ingredient LIKE ? ESCAPE '!'
             OR therapeutic_class LIKE ? ESCAPE '!'
             OR registration_number = ?
           )
         ORDER BY product_name
         LIMIT ?`,
        [like, like, like, q, limit]
      );
    }

    res.json({ source: 'Anvisa - Dados Abertos', results: rows, count: rows.length, limit });
  } catch (error) {
    next(error);
  }
});

// Um código de QR/GTIN só resolve para medicamento se houver vínculo validado em medicine_barcodes.
app.get('/api/medicines/qr', async (req, res, next) => {
  const code = String(req.query.code || '').trim();
  if (!code || code.length > 300) {
    return res.status(400).json({ error: 'Código QR inválido ou muito longo.' });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT m.id, m.product_name, m.active_ingredient, m.therapeutic_class, m.category,
              m.registration_number, m.company, m.status, m.source_name
       FROM medicine_barcodes b
       JOIN anvisa_medicines m ON m.id = b.medicine_id
       WHERE b.code = ? AND m.status = 'ATIVO'
       LIMIT 1`,
      [code]
    );

    if (!rows.length) {
      return res.status(404).json({
        error: 'Código lido, mas sem correspondência validada no catálogo. Pesquise pelo nome ou princípio ativo.',
      });
    }

    res.json({ source: 'Anvisa - Dados Abertos', medicine: rows[0] });
  } catch (error) {
    next(error);
  }
});


// Assistente educacional por OpenAI Responses API. A chave existe apenas no servidor.
const aiRateLimits = new Map();
const AI_LIMIT_WINDOW_MS = 60 * 1000;
const AI_LIMIT_REQUESTS = 8;
const AI_SYSTEM_INSTRUCTIONS = [
  'Você é um assistente educacional do projeto Estudo Saúde, em português brasileiro.',
  'Explique anatomia, fisiologia e o funcionamento do aplicativo de forma simples, com escopo didático.',
  'Não diagnostique, não interprete valores de simulação como medições reais, não prescreva e não recomende medicamentos, doses ou tratamentos.',
  'Se houver pergunta sobre sintomas, diagnóstico, tratamento ou dose, explique brevemente que isso depende de avaliação de profissional de saúde e redirecione para informação geral segura.',
  'Em uma possível emergência no Brasil, oriente ligar para o SAMU pelo 192.',
  'Não solicite nomes, documentos, dados de saúde identificáveis ou outros dados pessoais. Não repita dados pessoais que apareçam na conversa.',
  'As animações e modelos deste projeto são simplificações educacionais, sem validação clínica.'
].join(' ');

function allowAiRequest(ip) {
  const now = Date.now();
  let state = aiRateLimits.get(ip);
  if (!state || now - state.startedAt >= AI_LIMIT_WINDOW_MS) {
    state = { startedAt: now, count: 0 };
    aiRateLimits.set(ip, state);
  }
  state.count += 1;
  if (aiRateLimits.size > 2000) {
    for (const [key, value] of aiRateLimits) {
      if (now - value.startedAt >= AI_LIMIT_WINDOW_MS) aiRateLimits.delete(key);
    }
  }
  return state.count <= AI_LIMIT_REQUESTS;
}

app.post('/api/ai/chat', async (req, res) => {
  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({ error: 'Assistente IA não configurado no servidor.' });
  }
  if (!allowAiRequest(req.ip || req.socket.remoteAddress || 'unknown')) {
    return res.status(429).json({ error: 'Muitas mensagens em pouco tempo. Aguarde um minuto e tente novamente.' });
  }

  const messages = req.body && req.body.messages;
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 10) {
    return res.status(400).json({ error: 'Envie de 1 a 10 mensagens recentes.' });
  }
  let totalChars = 0;
  const input = [];
  for (const item of messages) {
    if (!item || !['user', 'assistant'].includes(item.role) || typeof item.content !== 'string') {
      return res.status(400).json({ error: 'Formato de conversa inválido.' });
    }
    const content = item.content.trim();
    if (!content || content.length > 1200) {
      return res.status(400).json({ error: 'Cada mensagem deve ter entre 1 e 1.200 caracteres.' });
    }
    totalChars += content.length;
    input.push({ role: item.role, content });
  }
  if (totalChars > 6000 || input[input.length - 1].role !== 'user') {
    return res.status(400).json({ error: 'Conversa muito longa ou sem uma pergunta nova.' });
  }

  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
        instructions: AI_SYSTEM_INSTRUCTIONS,
        input,
        max_output_tokens: 500,
        store: false,
      }),
      signal: AbortSignal.timeout(25000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 429) {
        return res.status(503).json({ error: 'A API de IA está sem créditos disponíveis ou atingiu um limite. Verifique o uso e o faturamento da API.' });
      }
      if (response.status === 401 || response.status === 403) {
        return res.status(503).json({ error: 'A chave ou as permissões da API de IA precisam ser verificadas no servidor.' });
      }
      return res.status(502).json({ error: 'Não foi possível obter uma resposta da API de IA.' });
    }
    const text = typeof data.output_text === 'string' ? data.output_text : (data.output || [])
      .flatMap((item) => item.content || [])
      .filter((item) => item.type === 'output_text' && typeof item.text === 'string')
      .map((item) => item.text).join('\n').trim();
    if (!text) return res.status(502).json({ error: 'A API de IA retornou uma resposta vazia. Tente novamente.' });
    return res.json({ reply: text, model: data.model || process.env.OPENAI_MODEL || 'gpt-4.1-mini' });
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      return res.status(504).json({ error: 'A resposta da IA demorou demais. Tente novamente.' });
    }
    return res.status(502).json({ error: 'Não foi possível conectar à API de IA.' });
  }
});

// Mantido desabilitado até implementação de autenticação e autorização por usuário.
app.get('/api/user/:id', (_req, res) =>
  res.status(503).json({ error: 'Recurso de usuário indisponível: autenticação ainda não implementada.' })
);
app.post('/api/user/score', (_req, res) =>
  res.status(503).json({ error: 'Pontuação indisponível: autenticação ainda não implementada.' })
);

function calculateWithPython(payload, callback) {
  const scriptPath = path.resolve(__dirname, '../python-engine/calculator.py');
  const pythonBin = process.env.PYTHON_BIN || 'python3';
  const child = spawn(pythonBin, [scriptPath], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: {
      ...process.env,
      PYTHONIOENCODING: 'utf-8',
      PYTHONUTF8: '1',
    },
  });

  const MAX_OUTPUT_BYTES = 64 * 1024;
  let stdout = '';
  let stderr = '';
  let stdoutBytes = 0;
  let stderrBytes = 0;
  let finished = false;
  let timedOut = false;

  const done = (error, data) => {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    callback(error, data);
  };

  const timeout = setTimeout(() => {
    timedOut = true;
    child.kill('SIGKILL');
  }, 5000);

  child.stdin.on('error', () => {
    // Evita crash por EPIPE caso o processo Python encerre antes de consumir o stdin.
  });

  child.stdout.setEncoding('utf8').on('data', (chunk) => {
    stdoutBytes += Buffer.byteLength(chunk, 'utf8');
    if (stdoutBytes > MAX_OUTPUT_BYTES) {
      child.kill('SIGKILL');
      return done(new Error('Saída do motor de cálculo excedeu o limite permitido.'));
    }
    stdout += chunk;
  });

  child.stderr.setEncoding('utf8').on('data', (chunk) => {
    const remaining = MAX_OUTPUT_BYTES - stderrBytes;
    if (remaining <= 0) return;
    const bytes = Buffer.byteLength(chunk, 'utf8');
    if (bytes > remaining) {
      stderr += Buffer.from(chunk, 'utf8').subarray(0, remaining).toString('utf8');
      stderrBytes = MAX_OUTPUT_BYTES;
    } else {
      stderr += chunk;
      stderrBytes += bytes;
    }
  });

  child.on('error', (error) => {
    done(error);
  });

  child.on('close', (code) => {
    if (timedOut) {
      const err = new Error('Tempo limite excedido no motor de cálculo.');
      err.statusCode = 504;
      return done(err);
    }
    if (code !== 0) {
      return done(new Error(stderr.trim() || `Processo Python terminou com código ${code}.`));
    }
    try {
      done(null, JSON.parse(stdout));
    } catch (_error) {
      done(new Error('Resposta inválida do motor de cálculo.'));
    }
  });

  child.stdin.end(JSON.stringify(payload));
}

app.post('/api/calculate-infusion', (req, res, next) => {
  const payload = req.body;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return res.status(400).json({ error: 'Envie os parâmetros em um objeto JSON.' });
  }

  calculateWithPython(payload, (error, result) => {
    if (error) return next(error);
    if (result.status === 'error') {
      return res.status(400).json({ error: result.message });
    }
    res.json({ success: true, data: result, calculated_at: new Date().toISOString() });
  });
});

// Garante resposta JSON 404 para rotas inexistentes sob /api em vez de HTML.
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Endpoint da API não encontrado.' });
});

app.use(express.static(path.resolve(__dirname, '../frontend'), { extensions: ['html'] }));

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON inválido no corpo da requisição.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Corpo da requisição excede o limite de 32 KB.' });
  }
  if (err.message === 'Origem não permitida pelo CORS.') {
    return res.status(403).json({ error: err.message });
  }
  if (err.statusCode === 504) {
    return res.status(504).json({ error: err.message });
  }

  console.error(err.message);
  return res.status(500).json({ error: 'Erro interno do servidor.' });
});

let server;
let shuttingDown = false;

async function start() {
  try {
    await pool.query('SELECT 1');
    server = app.listen(port, () => {
      console.log(`API disponível na porta ${port}`);
    });
  } catch (error) {
    console.error(
      'Não foi possível conectar ao MySQL. Confira as variáveis DB_* e o schema.',
      error.message
    );
    process.exit(1);
  }
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Encerrando servidor (${signal})...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  try {
    await pool.end();
  } finally {
    process.exit(0);
  }
}

if (require.main === module) {
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  start();
}

module.exports = { app, pool, start };
