// Servidor Node.js + Express (Aula 10) e API REST (Aula 11)
// Sistema de Gestão de Estoque (sem venda) - CRUD de produtos, categorias,
// movimentações de entrada/saída e dashboard com resumo.
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares (Aula 10): parse de JSON + liberação CORS
app.use(express.json());
app.use(cors());

// ---------------------------------------------------------------------------
// Tipos (TypeScript - Aula 3/6): contratos de dados
// ---------------------------------------------------------------------------
interface Produto {
  id: number;
  nome: string;
  descricao?: string | null;
  categoria_id?: number | null;
  quantidade: number;
  estoque_minimo: number;
  unidade: string;
  preco_custo: number;
  criado_em: string;
  categoria_nome?: string | null;
}

// ---------------------------------------------------------------------------
// ROTA: Resumo do dashboard (GET /api/resumo)
// ---------------------------------------------------------------------------
app.get('/api/resumo', (_req, res) => {
  const totalItens = db
    .prepare('SELECT COALESCE(SUM(quantidade), 0) as total FROM produtos')
    .get() as { total: number };

  const valorEstoque = db
    .prepare('SELECT COALESCE(SUM(quantidade * preco_custo), 0) as total FROM produtos')
    .get() as { total: number };

  const abaixoMinimo = db
    .prepare('SELECT COUNT(*) as c FROM produtos WHERE quantidade <= estoque_minimo')
    .get() as { c: number };

  const categoriasCount = db
    .prepare('SELECT COUNT(*) as c FROM categorias')
    .get() as { c: number };

  res.status(200).json({
    produtos: totalItens.total,
    valorEstoque: Number(valorEstoque.total.toFixed(2)),
    abaixoDoMinimo: abaixoMinimo.c,
    categorias: categoriasCount.c,
  });
});

// ---------------------------------------------------------------------------
// ROTAS: Categorias
// ---------------------------------------------------------------------------
app.get('/api/categorias', (_req, res) => {
  const rows = db.prepare('SELECT * FROM categorias ORDER BY nome').all();
  res.status(200).json(rows);
});

app.post('/api/categorias', (req, res) => {
  const { nome } = req.body ?? {};
  if (!nome || !String(nome).trim()) {
    return res.status(400).json({ erro: 'O nome da categoria é obrigatório!' });
  }
  try {
    const stmt = db.prepare('INSERT INTO categorias (nome) VALUES (?)');
    const info = stmt.run(String(nome).trim());
    res.status(201).json({ id: info.lastInsertRowid, nome: String(nome).trim() });
  } catch (err) {
    return res.status(400).json({ erro: 'Categoria já existe ou erro ao inserir!' });
  }
});

// ---------------------------------------------------------------------------
// ROTAS: Produtos (CRUD completo - Aula 11)
// ---------------------------------------------------------------------------

// Listar produtos com filtros: ?q=busca, ?categoria=nome, ?abaixo=1
app.get('/api/produtos', (req, res) => {
  const { q, categoria, abaixo } = req.query;

  let sql = `
    SELECT p.*, c.nome as categoria_nome
    FROM produtos p
    LEFT JOIN categorias c ON c.id = p.categoria_id
  `;
  const where: string[] = [];
  const params: unknown[] = [];

  if (q && String(q).trim()) {
    where.push('(p.nome LIKE ? OR p.descricao LIKE ?)');
    params.push(`%${String(q).trim()}%`, `%${String(q).trim()}%`);
  }
  if (categoria && String(categoria).trim()) {
    where.push('c.nome = ?');
    params.push(String(categoria).trim());
  }
  if (String(abaixo) === '1') {
    where.push('p.quantidade <= p.estoque_minimo');
  }

  if (where.length > 0) {
    sql += ` WHERE ${where.join(' AND ')}`;
  }
  sql += ' ORDER BY p.nome';

  const rows = db.prepare(sql).all(...params);
  res.status(200).json(rows);
});

// Detalhar um produto
app.get('/api/produtos/:id', (req, res) => {
  const { id } = req.params;
  const produto = db
    .prepare('SELECT p.*, c.nome as categoria_nome FROM produtos p LEFT JOIN categorias c ON c.id = p.categoria_id WHERE p.id = ?')
    .get(Number(id)) as Produto | undefined;

  if (!produto) {
    return res.status(404).json({ erro: 'Produto não encontrado!' });
  }
  res.status(200).json(produto);
});

// Validação de payload de produto
function validarProduto(body: Record<string, unknown>): string | null {
  const nome = body?.nome as string | undefined;
  if (!nome || !String(nome).trim()) return 'O nome do produto é obrigatório!';

  const quantidade = Number(body?.quantidade ?? 0);
  if (!Number.isFinite(quantidade) || quantidade < 0) return 'A quantidade deve ser um número >= 0!';

  const estoqueMinimo = Number(body?.estoque_minimo ?? 0);
  if (!Number.isFinite(estoqueMinimo) || estoqueMinimo < 0) return 'O estoque mínimo deve ser um número >= 0!';

  const precoCusto = Number(body?.preco_custo ?? 0);
  if (!Number.isFinite(precoCusto) || precoCusto < 0) return 'O preço de custo deve ser um número >= 0!';

  return null;
}

// Criar produto (POST - 201 Created)
app.post('/api/produtos', (req, res) => {
  const erro = validarProduto(req.body ?? {});
  if (erro) return res.status(400).json({ erro });

  const { nome, descricao, categoria_id, quantidade, estoque_minimo, unidade, preco_custo } = req.body;

  const stmt = db.prepare(`
    INSERT INTO produtos (nome, descricao, categoria_id, quantidade, estoque_minimo, unidade, preco_custo)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const info = stmt.run(
    String(nome).trim(),
    descricao ? String(descricao).trim() : null,
    categoria_id ? Number(categoria_id) : null,
    Number(quantidade),
    Number(estoque_minimo),
    unidade && String(unidade).trim() ? String(unidade).trim() : 'un',
    Number(preco_custo),
  );

  res.status(201).json({ id: info.lastInsertRowid, mensagem: 'Produto criado com sucesso!' });
});

// Atualizar produto (PUT - caminho completo)
app.put('/api/produtos/:id', (req, res) => {
  const { id } = req.params;
  const erro = validarProduto(req.body ?? {});
  if (erro) return res.status(400).json({ erro });

  const existe = db.prepare('SELECT id FROM produtos WHERE id = ?').get(Number(id));
  if (!existe) return res.status(404).json({ erro: 'Produto não encontrado!' });

  const { nome, descricao, categoria_id, quantidade, estoque_minimo, unidade, preco_custo } = req.body;

  const stmt = db.prepare(`
    UPDATE produtos
    SET nome = ?, descricao = ?, categoria_id = ?, quantidade = ?,
        estoque_minimo = ?, unidade = ?, preco_custo = ?
    WHERE id = ?
  `);
  const info = stmt.run(
    String(nome).trim(),
    descricao ? String(descricao).trim() : null,
    categoria_id ? Number(categoria_id) : null,
    Number(quantidade),
    Number(estoque_minimo),
    unidade && String(unidade).trim() ? String(unidade).trim() : 'un',
    Number(preco_custo),
    Number(id),
  );

  if (info.changes === 0) return res.status(404).json({ erro: 'Produto não encontrado!' });
  res.status(200).json({ mensagem: 'Produto atualizado com sucesso!' });
});

// Excluir produto (DELETE)
app.delete('/api/produtos/:id', (req, res) => {
  const { id } = req.params;
  const stmt = db.prepare('DELETE FROM produtos WHERE id = ?');
  const info = stmt.run(Number(id));

  if (info.changes === 0) return res.status(404).json({ erro: 'Produto não encontrado!' });
  res.status(200).json({ mensagem: 'Produto removido do estoque!' });
});

// ---------------------------------------------------------------------------
// ROTAS: Movimentações de estoque (entrada/saída — ajustes, SEM VENDA)
// ---------------------------------------------------------------------------
app.get('/api/movimentos', (req, res) => {
  const { produto } = req.query;
  let sql = `
    SELECT m.*, p.nome as produto_nome
    FROM movimentacoes m
    JOIN produtos p ON p.id = m.produto_id
  `;
  const params: unknown[] = [];
  if (produto && String(produto).trim()) {
    sql += ' WHERE p.id = ?';
    params.push(Number(produto));
  }
  sql += ' ORDER BY m.criado_em DESC, m.id DESC LIMIT 100';
  const rows = db.prepare(sql).all(...params);
  res.status(200).json(rows);
});

app.post('/api/movimentos', (req, res) => {
  const { produto_id, tipo, quantidade, motivo } = req.body ?? {};

  if (!produto_id) return res.status(400).json({ erro: 'Informe o produto_id!' });
  if (tipo !== 'entrada' && tipo !== 'saida') {
    return res.status(400).json({ erro: "O tipo deve ser 'entrada' ou 'saida'!" });
  }
  const qtd = Number(quantidade);
  if (!Number.isFinite(qtd) || qtd <= 0) {
    return res.status(400).json({ erro: 'A quantidade deve ser um número maior que zero!' });
  }

  const produto = db.prepare('SELECT * FROM produtos WHERE id = ?').get(Number(produto_id)) as
    | { id: number; quantidade: number; nome: string }
    | undefined;
  if (!produto) return res.status(404).json({ erro: 'Produto não encontrado!' });

  if (tipo === 'saida' && produto.quantidade < qtd) {
    return res.status(400).json({ erro: `Estoque insuficiente! Disponível: ${produto.quantidade} ${'un'}` });
  }

  // Atualização de quantidade atômica no banco (com transaction)
  const aplicarMovimento = db.transaction(() => {
    const atualizar = db.prepare('UPDATE produtos SET quantidade = quantidade + ? WHERE id = ?');
    const inserir = db.prepare(
      'INSERT INTO movimentacoes (produto_id, tipo, quantidade, motivo) VALUES (?, ?, ?, ?)',
    );
    atualizar.run(tipo === 'entrada' ? qtd : -qtd, produto.id);
    inserir.run(produto.id, tipo, qtd, motivo ? String(motivo).trim() : null);
  });
  aplicarMovimento();

  res.status(201).json({ mensagem: `Movimentação de ${tipo} registrada com sucesso!` });
});

// ---------------------------------------------------------------------------
// Tratamento de rotas inexistentes da API (404 customizado - Aula 14, Ex. 5)
// ---------------------------------------------------------------------------
app.use('/api', (req, res) => {
  res.status(404).json({ erro: 404, mensagem: `A rota '${req.method} ${req.originalUrl}' não existe neste servidor.` });
});

// ---------------------------------------------------------------------------
// Servir o frontend buildado (Vite → dist) em produção (ex.: Render)
// As rotas da API acima são priorizadas; o restante serve os arquivos staticos.
// ---------------------------------------------------------------------------
const frontendDist = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  // SPA fallback: qualquer rota não-API retorna o index.html (roteamento client-side)
  app.get('*', (_req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
  console.log(`[static] Servindo frontend buildado de ${frontendDist}`);
}

app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`🚀 Sistema de estoque rodando em http://localhost:${PORT}`);
});
