// Módulo de conexão com o SQLite (Aula 13)
// better-sqlite3: banco relacional leve, persistido em arquivo local
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const dataDir = path.join(__dirname, '..', '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'estoque.db');
export const db = new Database(dbPath);

// Habilita modo WAL para melhor desempenho em leituras/escritas concorrentes
db.pragma('journal_mode = WAL');

// Criação das tabelas (CREATE TABLE IF NOT EXISTS - Aula 13)
db.exec(`
  CREATE TABLE IF NOT EXISTS categorias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS produtos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    descricao TEXT,
    categoria_id INTEGER,
    quantidade INTEGER NOT NULL DEFAULT 0 CHECK (quantidade >= 0),
    estoque_minimo INTEGER NOT NULL DEFAULT 0 CHECK (estoque_minimo >= 0),
    unidade TEXT NOT NULL DEFAULT 'un',
    preco_custo REAL NOT NULL DEFAULT 0 CHECK (preco_custo >= 0),
    criado_em TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (categoria_id) REFERENCES categorias(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS movimentacoes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    produto_id INTEGER NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('entrada', 'saida')),
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    motivo TEXT,
    criado_em TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE CASCADE
  );
`);

// Seed inicial: categorias e produtos de exemplo
const seed = db.transaction(() => {
  const count = db.prepare('SELECT COUNT(*) as c FROM produtos').get() as { c: number };
  if (count.c === 0) {
    const insertCat = db.prepare('INSERT OR IGNORE INTO categorias (nome) VALUES (?)');
    ['Periféricos', 'Componentes', 'Eletrônicos', 'Escritório', 'Geral'].forEach((c) => insertCat.run(c));

    const insertProd = db.prepare(`
      INSERT INTO produtos (nome, descricao, categoria_id, quantidade, estoque_minimo, unidade, preco_custo)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const produtos = [
      ['Mouse Óptico USB', 'Mouse óptico com cabo USB', 1, 45, 10, 'un', 35.5],
      ['Teclado Memobra', 'Teclado mecânico 87 teclas', 1, 18, 10, 'un', 120.0],
      ['HD 1TB SATA', 'Disco rígido 1TB 7200rpm', 2, 6, 8, 'un', 280.0],
      ['Memória RAM 8GB DDR4', 'Painel de memória 8GB 3200MHz', 2, 4, 10, 'un', 180.0],
      ['Monitor 27" Full HD', 'Monitor LED 27 polegadas IPS', 3, 12, 5, 'un', 750.0],
      ['Cadeira de Escritório', 'Cadeira ergonômica com apoio de braço', 4, 3, 2, 'un', 450.0],
      ['Notebook 14"', 'Notebook 8GB RAM 256GB SSD', 3, 2, 3, 'un', 2600.0],
    ];
    produtos.forEach((p) => insertProd.run(...p));
  }
});
seed();

console.log('[db] SQLite inicializado em:', dbPath);
