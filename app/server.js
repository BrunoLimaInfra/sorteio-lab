// Servidor do sistema de sorteio
// - Pagina publica: lista os produtos e recebe os cadastros
// - Pagina /admin (com senha): mostra os inscritos e faz o sorteio

const express = require("express");
const crypto = require("crypto");
const path = require("path");
const { Pool } = require("pg");

const app = express();
const PORTA = 3000;

// Conexao com o banco (o endereco vem do docker-compose.yml)
const banco = new Pool({ connectionString: process.env.DATABASE_URL });

// Se o banco cair, registra o erro em vez de derrubar o site
banco.on("error", (erro) => console.error("Conexao com o banco perdida:", erro.message));

app.use(express.json({ limit: "10kb" }));

// ---------------------------------------------------------------
// Protecao simples contra abuso: no maximo 10 cadastros por minuto
// vindos do mesmo IP.
// ---------------------------------------------------------------
const tentativas = new Map();
function limitarCadastros(req, res, next) {
  const agora = Date.now();
  const ip = req.ip;
  const lista = (tentativas.get(ip) || []).filter((t) => agora - t < 60_000);
  if (lista.length >= 10) {
    return res.status(429).json({ erro: "Muitas tentativas. Aguarde um minuto." });
  }
  lista.push(agora);
  tentativas.set(ip, lista);
  next();
}

// ---------------------------------------------------------------
// Login da area administrativa (usuario e senha do arquivo .env)
// ---------------------------------------------------------------
function compararSeguro(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function exigirAdmin(req, res, next) {
  const usuario = process.env.ADMIN_USER;
  const senha = process.env.ADMIN_PASSWORD;
  if (!usuario || !senha) {
    return res.status(503).send("Area admin desativada: defina ADMIN_USER e ADMIN_PASSWORD no .env");
  }
  const [tipo, credenciais] = (req.headers.authorization || "").split(" ");
  if (tipo === "Basic" && credenciais) {
    const texto = Buffer.from(credenciais, "base64").toString();
    const separador = texto.indexOf(":");
    const u = texto.slice(0, separador);
    const s = texto.slice(separador + 1);
    if (separador > 0 && compararSeguro(u, usuario) && compararSeguro(s, senha)) {
      return next();
    }
  }
  res.set("WWW-Authenticate", 'Basic realm="Admin do sorteio"');
  res.status(401).send("Login necessario");
}

// ---------------------------------------------------------------
// Rotas publicas
// ---------------------------------------------------------------

// Verifica se o site e o banco estao funcionando
app.get("/saude", async (req, res) => {
  try {
    await banco.query("SELECT 1");
    res.json({ status: "ok" });
  } catch (erro) {
    res.status(500).json({ status: "erro", detalhe: "banco indisponivel" });
  }
});

// Lista os produtos do sorteio
app.get("/api/produtos", async (req, res) => {
  const { rows } = await banco.query(
    "SELECT id, nome, descricao, imagem FROM produtos ORDER BY id"
  );
  res.json(rows);
});

// Recebe um cadastro
app.post("/api/inscricoes", limitarCadastros, async (req, res) => {
  const corpo = req.body || {};
  const nome = String(corpo.nome || "").trim();
  const email = String(corpo.email || "").trim().toLowerCase();
  const telefone = String(corpo.telefone || "").replace(/\D/g, "");
  const produtoId = Number(corpo.produto_id);
  const aceite = corpo.aceite_lgpd === true;

  // Validacoes
  if (nome.length < 3 || nome.length > 120) {
    return res.status(400).json({ erro: "Informe seu nome completo." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    return res.status(400).json({ erro: "Informe um e-mail válido." });
  }
  if (telefone && (telefone.length < 10 || telefone.length > 13)) {
    return res.status(400).json({ erro: "Telefone inválido. Use DDD + número." });
  }
  if (!Number.isInteger(produtoId) || produtoId <= 0) {
    return res.status(400).json({ erro: "Escolha um produto." });
  }
  if (!aceite) {
    return res.status(400).json({ erro: "É preciso aceitar o uso dos dados para participar." });
  }

  try {
    await banco.query(
      `INSERT INTO participantes (nome, email, telefone, produto_id, aceite_lgpd)
       VALUES ($1, $2, $3, $4, $5)`,
      [nome, email, telefone || null, produtoId, aceite]
    );
    res.status(201).json({ mensagem: "Inscrição realizada! Boa sorte 🍀" });
  } catch (erro) {
    if (erro.code === "23505") {
      return res.status(409).json({ erro: "Este e-mail já está inscrito neste produto." });
    }
    if (erro.code === "23503") {
      return res.status(400).json({ erro: "Produto inexistente." });
    }
    console.error("Erro ao salvar inscricao:", erro.message);
    res.status(500).json({ erro: "Erro interno. Tente novamente." });
  }
});

// ---------------------------------------------------------------
// Area administrativa (tudo abaixo exige login)
// ---------------------------------------------------------------
app.get("/admin", exigirAdmin, (req, res) => {
  res.sendFile(path.join(__dirname, "privado", "admin.html"));
});

// Resumo: quantos inscritos por produto
app.get("/api/admin/resumo", exigirAdmin, async (req, res) => {
  const { rows } = await banco.query(`
    SELECT p.id, p.nome, p.imagem, COUNT(pa.id)::int AS inscritos
    FROM produtos p
    LEFT JOIN participantes pa ON pa.produto_id = p.id
    GROUP BY p.id
    ORDER BY p.id`);
  res.json(rows);
});

// Lista de inscritos
app.get("/api/admin/participantes", exigirAdmin, async (req, res) => {
  const { rows } = await banco.query(`
    SELECT pa.id, pa.nome, pa.email, pa.telefone, p.nome AS produto, pa.criado_em
    FROM participantes pa
    JOIN produtos p ON p.id = pa.produto_id
    ORDER BY pa.criado_em DESC`);
  res.json(rows);
});

// Historico de sorteios
app.get("/api/admin/sorteios", exigirAdmin, async (req, res) => {
  const { rows } = await banco.query(`
    SELECT s.id, p.nome AS produto, pa.nome AS vencedor, pa.email, s.sorteado_em
    FROM sorteios s
    JOIN produtos p ON p.id = s.produto_id
    JOIN participantes pa ON pa.id = s.participante_id
    ORDER BY s.sorteado_em DESC`);
  res.json(rows);
});

// Realiza o sorteio de um produto
app.post("/api/admin/sortear", exigirAdmin, async (req, res) => {
  const produtoId = Number((req.body || {}).produto_id);
  if (!Number.isInteger(produtoId) || produtoId <= 0) {
    return res.status(400).json({ erro: "Produto inválido." });
  }

  // Candidatos: inscritos no produto que ainda nao ganharam esse produto
  const { rows: candidatos } = await banco.query(
    `SELECT id, nome, email FROM participantes
     WHERE produto_id = $1
       AND id NOT IN (SELECT participante_id FROM sorteios WHERE produto_id = $1)`,
    [produtoId]
  );
  if (candidatos.length === 0) {
    return res.status(400).json({ erro: "Nenhum participante disponível para este produto." });
  }

  // Sorteio com numero aleatorio criptograficamente seguro
  const vencedor = candidatos[crypto.randomInt(candidatos.length)];
  await banco.query(
    "INSERT INTO sorteios (produto_id, participante_id) VALUES ($1, $2)",
    [produtoId, vencedor.id]
  );
  res.json({ vencedor, total_candidatos: candidatos.length });
});

// Arquivos da pagina publica (index.html, estilo etc.)
app.use(express.static(path.join(__dirname, "public")));

// Erros inesperados
app.use((erro, req, res, next) => {
  console.error("Erro:", erro.message);
  res.status(500).json({ erro: "Erro interno." });
});

app.listen(PORTA, () => {
  console.log(`Site do sorteio rodando na porta ${PORTA}`);
});
