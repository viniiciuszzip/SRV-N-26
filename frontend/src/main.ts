// Front-end em TypeScript (Aula 6) consuming a API REST com Fetch API (Aula 13)

interface Produto {
  id: number;
  nome: string;
  descricao: string | null;
  categoria_id: number | null;
  categoria_nome: string | null;
  quantidade: number;
  estoque_minimo: number;
  unidade: string;
  preco_custo: number;
  criado_em: string;
}

interface Categoria {
  id: number;
  nome: string;
}

interface Movimentacao {
  id: number;
  produto_id: number;
  produto_nome: string;
  tipo: 'entrada' | 'saida';
  quantidade: number;
  motivo: string | null;
  criado_em: string;
}

// ---- API base: em dev o Vite faz proxy de /api para o Express (porta 3000)
const API = '/api';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${url}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const erro = data?.erro ?? `Erro ${res.status}: ${res.statusText}`;
    throw new Error(erro);
  }
  return data as T;
}

const $ = <T extends HTMLElement = HTMLElement>(sel: string): T => document.querySelector<T>(sel)!;

function postJSON(url: string, body: unknown): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

// ---------------------------------------------------------------- RENDERIZAR

async function carregarResumo(): Promise<void> {
  try {
    const r = await request<{ produtos: number; valorEstoque: number; abaixoDoMinimo: number; categorias: number }>('/resumo');
    $('#stat-produtos').textContent = r.produtos.toLocaleString('pt-BR');
    $('#stat-valor').textContent = `R$ ${r.valorEstoque.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
    $('#stat-abaixo').textContent = r.abaixoDoMinimo.toLocaleString('pt-BR');
    $('#stat-categorias').textContent = r.categorias.toLocaleString('pt-BR');
  } catch (e) {
    console.error('Falha ao carregar resumo:', e);
  }
}

async function carregarCategorias(): Promise<Categoria[]> {
  try {
    const categorias = await request<Categoria[]>('/categorias');
    const selFiltro = $<HTMLSelectElement>('#filtro-categoria');
    const selProduto = $<HTMLSelectElement>('#produto-categoria');
    selFiltro.innerHTML = '<option value="">Todas as categorias</option>';
    selProduto.innerHTML = '<option value="">Nenhuma</option>';
    for (const c of categorias) {
      const optF = document.createElement('option');
      optF.value = c.nome;
      optF.textContent = c.nome;
      selFiltro.appendChild(optF);
      const optP = document.createElement('option');
      optP.value = String(c.id);
      optP.textContent = c.nome;
      selProduto.appendChild(optP);
    }
    return categorias;
  } catch (e) {
    console.error('Falha ao carregar categorias:', e);
    return [];
  }
}

async function carregarProdutos(): Promise<void> {
  const q = $<HTMLInputElement>('#busca').value;
  const categoria = $<HTMLSelectElement>('#filtro-categoria').value;
  const abaixo = $<HTMLInputElement>('#filtro-abaixo').checked ? '1' : '';

  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (categoria) params.set('categoria', categoria);
  if (abaixo) params.set('abaixo', abaixo);

  try {
    const produtos = await request<Produto[]>(`/produtos?${params.toString()}`);
    const tbody = $('#corpo-tabela');
    tbody.innerHTML = '';
    $('#vazio').hidden = produtos.length > 0;

    for (const p of produtos) {
      const abaixoDoMinimo = p.quantidade <= p.estoque_minimo;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${escapeHtml(p.nome)}</strong><br><small class="muted">${escapeHtml(p.descricao ?? '')}</small></td>
        <td>${escapeHtml(p.categoria_nome ?? '—')}</td>
        <td class="${abaixoDoMinimo ? 'qtd-critica' : ''}">${p.quantidade.toLocaleString('pt-BR')}</td>
        <td>${p.estoque_minimo.toLocaleString('pt-BR')}</td>
        <td>${escapeHtml(p.unidade)}</td>
        <td>R$ ${p.preco_custo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
        <td>${abaixoDoMinimo ? '<span class="badge badge-alert">⚠️ Abaixo do mínimo</span>' : '<span class="badge badge-ok">✅ Em estoque</span>'}</td>
        <td>
          <button class="btn btn-mini" data-edit="${p.id}">Editar</button>
          <button class="btn btn-mini btn-danger" data-del="${p.id}">Excluir</button>
        </td>
      `;
      tbody.appendChild(tr);
    }
  } catch (e) {
    alert(`Erro ao carregar produtos: ${e instanceof Error ? e.message : e}`);
  }
}

async function carregarMovimentacoes(): Promise<void> {
  try {
    const movimentos = await request<Movimentacao[]>('/movimentos');
    const tbody = $('#corpo-movimentos');
    tbody.innerHTML = '';
    if (movimentos.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="muted">Nenhuma movimentação registrada.</td></tr>';
      return;
    }
    for (const m of movimentos) {
      const tr = document.createElement('tr');
      const tipoClasse = m.tipo === 'entrada' ? 'entrada' : 'saida';
      const sinal = m.tipo === 'entrada' ? '+' : '−';
      tr.innerHTML = `
        <td>${new Date(m.criado_em + 'Z').toLocaleString('pt-BR')}</td>
        <td>${escapeHtml(m.produto_nome)}</td>
        <td><span class="badge badge-${tipoClasse}">${m.tipo === 'entrada' ? 'Entrada' : 'Saída'}</span></td>
        <td class="${tipoClasse === 'saida' ? 'qtd-critica' : ''}">${sinal}${m.quantidade.toLocaleString('pt-BR')}</td>
        <td>${escapeHtml(m.motivo ?? '—')}</td>
      `;
      tbody.appendChild(tr);
    }
  } catch (e) {
    console.error('Falha ao carregar movimentações:', e);
  }
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ---------------------------------------------------------------- FORMULÁRIOS

let produtosCache: Produto[] = [];

async function abrirModalProduto(produto?: Produto): Promise<void> {
  const overlay = $('#overlay-produto');
  overlay.hidden = false;
  $('#modal-titulo').textContent = produto ? '✏️ Editar Produto' : '＋ Novo Produto';
  $<HTMLInputElement>('#produto-id').value = produto ? String(produto.id) : '';
  $<HTMLInputElement>('#produto-nome').value = produto?.nome ?? '';
  $<HTMLTextAreaElement>('#produto-descricao').value = produto?.descricao ?? '';
  $<HTMLInputElement>('#produto-quantidade').value = String(produto?.quantidade ?? 0);
  $<HTMLInputElement>('#produto-minimo').value = String(produto?.estoque_minimo ?? 0);
  $<HTMLInputElement>('#produto-unidade').value = produto?.unidade ?? 'un';
  $<HTMLInputElement>('#produto-preco').value = String(produto?.preco_custo ?? 0);
  $<HTMLSelectElement>('#produto-categoria').value = produto?.categoria_id ? String(produto.categoria_id) : '';
}

async function salvarProduto(event: Event): Promise<void> {
  event.preventDefault();
  const id = $<HTMLInputElement>('#produto-id').value;
  const payload = {
    nome: $<HTMLInputElement>('#produto-nome').value,
    descricao: $<HTMLInputElement>('#produto-descricao').value,
    categoria_id: Number($<HTMLSelectElement>('#produto-categoria').value) || null,
    quantidade: Number($<HTMLInputElement>('#produto-quantidade').value),
    estoque_minimo: Number($<HTMLInputElement>('#produto-minimo').value),
    unidade: $<HTMLInputElement>('#produto-unidade').value,
    preco_custo: Number($<HTMLInputElement>('#produto-preco').value),
  };

  try {
    if (id) {
      await request(`/produtos/${id}`, { ...postJSON('/produtos/' + id, payload), method: 'PUT' });
    } else {
      await request('/produtos', postJSON('/produtos', payload));
    }
    $('#overlay-produto').hidden = true;
    await refreshAll();
  } catch (e) {
    alert(`Erro: ${e instanceof Error ? e.message : e}`);
  }
}

async function deletarProduto(id: number): Promise<void> {
  if (!confirm('Excluir este produto? As movimentações associadas também serão removidas.')) return;
  try {
    await request(`/produtos/${id}`, { method: 'DELETE' });
    await refreshAll();
  } catch (e) {
    alert(`Erro: ${e instanceof Error ? e.message : e}`);
  }
}

function abrirModalMovimento(): void {
  const sel = $<HTMLSelectElement>('#movimento-produto');
  sel.innerHTML = '';
  for (const p of produtosCache) {
    const opt = document.createElement('option');
    opt.value = String(p.id);
    opt.textContent = `${p.nome} (est. ${p.quantidade})`;
    sel.appendChild(opt);
  }
  $('#overlay-movimento').hidden = false;
}

async function salvarMovimentacao(event: Event): Promise<void> {
  event.preventDefault();
  const produtoId = Number($<HTMLSelectElement>('#movimento-produto').value);
  const payload = {
    produto_id: produtoId,
    tipo: $<HTMLSelectElement>('#movimento-tipo').value,
    quantidade: Number($<HTMLInputElement>('#movimento-quantidade').value),
    motivo: $<HTMLInputElement>('#movimento-motivo').value,
  };
  try {
    await request('/movimentos', postJSON('/movimentos', payload));
    $('#overlay-movimento').hidden = true;
    $<HTMLInputElement>('#movimento-quantidade').value = '1';
    $<HTMLInputElement>('#movimento-motivo').value = '';
    await refreshAll();
  } catch (e) {
    alert(`Erro: ${e instanceof Error ? e.message : e}`);
  }
}

async function refreshAll(): Promise<void> {
  await Promise.all([carregarResumo(), carregarProdutos(), carregarMovimentacoes()]);
  produtosCache = await request<Produto[]>('/produtos');
}

// ---------------------------------------------------------------- INÍCIO

async function init(): Promise<void> {
  await carregarCategorias();
  produtosCache = await request<Produto[]>('/produtos');
  await refreshAll();

  // Eventos (Aula 6: manipulação de eventos tipada)
  $<HTMLInputElement>('#busca').addEventListener('input', () => void carregarProdutos());
  $<HTMLSelectElement>('#filtro-categoria').addEventListener('change', () => void carregarProdutos());
  $<HTMLInputElement>('#filtro-abaixo').addEventListener('change', () => void carregarProdutos());

  $('#btn-novo-produto').addEventListener('click', () => void abrirModalProduto());
  $('#btn-cancelar-produto').addEventListener('click', () => { $('#overlay-produto').hidden = true; });
  $('#form-produto').addEventListener('submit', (e) => void salvarProduto(e));

  $('#btn-novo-movimento').addEventListener('click', abrirModalMovimento);
  $('#btn-cancelar-movimento').addEventListener('click', () => { $('#overlay-movimento').hidden = true; });
  $('#form-movimento').addEventListener('submit', (e) => void salvarMovimentacao(e));

  // Eventos delegados para editar/excluir na tabela
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const editId = target.getAttribute('data-edit');
    const delId = target.getAttribute('data-del');
    if (editId) {
      const produto = produtosCache.find((p) => p.id === Number(editId));
      if (produto) void abrirModalProduto(produto);
    } else if (delId) {
      void deletarProduto(Number(delId));
    }
  });

  // Fechar overlay ao clicar fora do modal
  for (const overlay of document.querySelectorAll('.overlay')) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) (overlay as HTMLElement).hidden = true;
    });
  }
}

init();
