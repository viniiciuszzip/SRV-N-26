# 📦 Sistema de Gestão de Estoque (sem venda)

Sistema full-stack para **gestão de estoque** — controle de produtos, categorias,
movimentações de entrada/saída e dashboard com resumo. **Sem módulo de venda**,
conforme solicitado.

Aplicando o conteúdo da disciplina **Front-end Frameworks (ADS — UNAMA)**:

| Conceito | Onde foi aplicado |
|---|---|
| **Node.js + Express** (Event Loop, middlewares) | `backend/src/server.ts` (Aula 10) |
| **API REST** (verbos HTTP, status codes, CRUD) | Todas as rotas `/api/*` (Aula 11) |
| **TypeScript** (interfaces como contratos, tipagem) | Backend e frontend (Aula 6) |
| **SQLite + Prepared Statements** (SQL Injection) | `backend/src/db.ts` (Aula 13) |
| **Fetch API + CORS** (front/back integrados) | `frontend/src/main.ts` (Aula 13) |
| **HTML/CSS** (Box Model, reset, variáveis, hover) | `frontend/index.html`, `frontend/src/style.css` (Aulas 4–5) |
| **Vite** (dev server com proxy, ESM) | `frontend/vite.config.ts` (Aula 6) |

## ✨ Funcionalidades

- **Dashboard** com resumo: total de produtos, valor do estoque (custo), itens abaixo do mínimo e categorias
- **Cadastro de produtos** (CRUD completo): nome, descrição, categoria, quantidade, estoque mínimo, unidade e preço de custo
- **Busca e filtros**: por nome/descrição, por categoria e "apenas abaixo do mínimo"
- **Categorias** com criação via API
- **Movimentações de estoque** (entrada/saída) com histórico e atualização atômica do saldo
- **Alertas de estoque baixo** (quantidade ≤ estoque mínimo)
- **Validações** no front-end e no back-end (400 Bad Request)
- **404 customizado** para rotas inexistentes

## 🏗️ Arquitetura

```
sistema-estoque/
├── backend/                  # Node.js + Express + TypeScript + SQLite
│   ├── src/
│   │   ├── db.ts             # SQLite, tabelas e seed inicial
│   │   └── server.ts         # API REST (CRUD, resumo, movimentações)
│   └── package.json
├── frontend/                 # Vite + TypeScript (vanilla)
│   ├── index.html
│   ├── src/
│   │   ├── main.ts           # Fetch API, renderização, modals
│   │   └── style.css
│   ├── vite.config.ts        # Proxy /api → localhost:3000
│   └── package.json
├── data/                     # banco SQLite (criado automaticamente, não commitado)
└── .gitignore
```

## 🚀 Como executar

### 1. Backend (API)
```bash
cd backend
npm install
npm run server        # rodando em http://localhost:3000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev          # rodando em http://localhost:5173
```

Abra **http://localhost:5173** no navegador. O Vite faz o proxy das requisições
`/api` para a API na porta 3000.

## 📡 API REST

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/resumo` | Dashboard: totais, valor, abaixo do mínimo |
| GET | `/api/categorias` | Listar categorias |
| POST | `/api/categorias` | Criar categoria |
| GET | `/api/produtos?q=&categoria=&abaixo=` | Listar produtos (com filtros) |
| GET | `/api/produtos/:id` | Detalhar produto |
| POST | `/api/produtos` | Criar produto |
| PUT | `/api/produtos/:id` | Atualizar produto |
| DELETE | `/api/produtos/:id` | Excluir produto |
| GET | `/api/movimentos` | Histórico de movimentações |
| POST | `/api/movimentos` | Registrar entrada/saída de estoque |

## 🛠️ Tecnologias

- **Backend:** Node.js, Express, TypeScript, better-sqlite3, CORS
- **Frontend:** Vite, TypeScript, HTML5, CSS3 (theme escuro)
