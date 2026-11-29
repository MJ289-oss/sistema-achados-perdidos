const alertaEl = document.getElementById('alerta');
const formItem = document.getElementById('form-item');
const listaItensEl = document.getElementById('lista-itens');

const selectCategoria = document.getElementById('categoria_id');
const selectLocal = document.getElementById('local_id');
const filtroStatus = document.getElementById('filtro-status');
const filtroCategoria = document.getElementById('filtro-categoria');

const modalDevolucao = document.getElementById('modal-devolucao');
const formDevolucao = document.getElementById('form-devolucao');

// Define a data de hoje como padrao nos inputs de data
const hoje = new Date().toISOString().split('T')[0];
document.getElementById('data').value = hoje;
document.getElementById('data_devolucao').value = hoje;

function mostrarAlerta(mensagem, tipo = 'sucesso') {
  alertaEl.textContent = mensagem;
  alertaEl.className = `alerta ${tipo}`;
  setTimeout(() => {
    alertaEl.className = 'alerta oculto';
  }, 4000);
}

// ---------------------------------------------------------------------
// CARREGAR CATEGORIAS E LOCAIS
// ---------------------------------------------------------------------
async function carregarOpcoes() {
  try {
    const [resCat, resLoc] = await Promise.all([
      fetch('/api/categorias'),
      fetch('/api/locais'),
    ]);

    const categorias = await resCat.json();
    const locais = await resLoc.json();

    if (!resCat.ok || !resLoc.ok) {
      mostrarAlerta('Erro ao consultar o banco. Verifique o RLS no Supabase.', 'erro');
      return;
    }

    const listaCatEl = document.getElementById('lista-categorias');
    const listaLocEl = document.getElementById('lista-locais');

    selectCategoria.innerHTML = '<option value="">Selecione...</option>';
    filtroCategoria.innerHTML = '<option value="">Todas</option>';
    listaCatEl.innerHTML = '';

    categorias.forEach((cat) => {
      selectCategoria.innerHTML += `<option value="${cat.id}">${cat.nome}</option>`;
      filtroCategoria.innerHTML += `<option value="${cat.id}">${cat.nome}</option>`;
      listaCatEl.innerHTML += `
        <li class="tag-item">
          <span>${cat.nome}</span>
          <button type="button" title="Excluir" onclick="excluirOpcao('categorias', ${cat.id})">&times;</button>
        </li>`;
    });

    selectLocal.innerHTML = '<option value="">Selecione...</option>';
    listaLocEl.innerHTML = '';

    locais.forEach((loc) => {
      selectLocal.innerHTML += `<option value="${loc.id}">${loc.nome}</option>`;
      listaLocEl.innerHTML += `
        <li class="tag-item">
          <span>${loc.nome}</span>
          <button type="button" title="Excluir" onclick="excluirOpcao('locais', ${loc.id})">&times;</button>
        </li>`;
    });
  } catch (err) {
    mostrarAlerta('Erro ao carregar categorias e locais.', 'erro');
  }
}

async function excluirOpcao(tipo, id) {
  if (!confirm('Deseja excluir este registro?')) return;
  const res = await fetch(`/api/${tipo}/${id}`, { method: 'DELETE' });
  if (!res.ok) {
    const dados = await res.json();
    return mostrarAlerta(dados.erro || 'Não foi possível excluir.', 'erro');
  }
  mostrarAlerta('Registro excluído!');
  carregarOpcoes();
}

// ---------------------------------------------------------------------
// CARREGAR E RENDERIZAR ITENS NO MURAL
// ---------------------------------------------------------------------
async function carregarItens() {
  const params = new URLSearchParams();
  if (filtroStatus.value) params.append('status', filtroStatus.value);
  if (filtroCategoria.value) params.append('categoria', filtroCategoria.value);

  const url = params.toString() ? `/api/itens?${params.toString()}` : '/api/itens';

  try {
    const res = await fetch(url);
    const itens = await res.json();

    if (!res.ok) {
      mostrarAlerta(itens.erro || 'Erro ao buscar itens.', 'erro');
      return;
    }

    if (itens.length === 0) {
      listaItensEl.innerHTML = '<p>Nenhum item encontrado para os filtros selecionados.</p>';
      return;
    }

    listaItensEl.innerHTML = '';
    itens.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'item-card';

      const nomeCategoria = item.categorias ? item.categorias.nome : 'Sem categoria';
      const nomeLocal = item.locais ? item.locais.nome : 'Sem local';
      const devolvido = item.status === 'devolvido';

      card.innerHTML = `
        <div>
          <span class="badge ${item.status}">${item.status}</span>
          <h3>${item.descricao}</h3>
          <p class="item-meta"><strong>Categoria:</strong> ${nomeCategoria}</p>
          <p class="item-meta"><strong>Local:</strong> ${nomeLocal}</p>
          <p class="item-meta"><strong>Data:</strong> ${item.data}</p>
          ${item.contato ? `<p class="item-meta"><strong>Contato:</strong> ${item.contato}</p>` : ''}
          ${devolvido ? `<p class="item-meta"><strong>Retirado por:</strong> ${item.retirado_por} (${item.data_devolucao})</p>` : ''}
        </div>
        <div class="item-acoes">
          ${!devolvido ? `<button class="btn btn-sucesso" onclick="abrirModalDevolucao(${item.id})">Devolver</button>` : ''}
          ${!devolvido ? `<button class="btn btn-alerta" onclick="prepararEdicao(${item.id})">Editar</button>` : ''}
          <button class="btn btn-perigo" onclick="excluirItem(${item.id})">Excluir</button>
        </div>
      `;

      listaItensEl.appendChild(card);
    });
  } catch (err) {
    mostrarAlerta('Falha de comunicação com o servidor.', 'erro');
  }
}

// ---------------------------------------------------------------------
// CADASTRAR OU EDITAR ITEM
// ---------------------------------------------------------------------
formItem.addEventListener('submit', async (e) => {
  e.preventDefault();

  const id = document.getElementById('item-id').value;
  const payload = {
    descricao: document.getElementById('descricao').value,
    categoria_id: Number(selectCategoria.value),
    local_id: Number(selectLocal.value),
    data: document.getElementById('data').value,
    status: document.getElementById('status').value,
    contato: document.getElementById('contato').value,
  };

  const url = id ? `/api/itens/${id}` : '/api/itens';
  const method = id ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const dados = await res.json();
    if (!res.ok) {
      mostrarAlerta(dados.erro || 'Erro ao salvar item.', 'erro');
      return;
    }

    mostrarAlerta(id ? 'Item atualizado com sucesso!' : 'Item cadastrado com sucesso!');
    resetarFormulario();
    carregarItens();
  } catch (err) {
    mostrarAlerta('Erro ao conectar com a API.', 'erro');
  }
});

async function prepararEdicao(id) {
  try {
    const res = await fetch(`/api/itens/${id}`);
    const item = await res.json();

    if (!res.ok) {
      mostrarAlerta(item.erro || 'Erro ao carregar item.', 'erro');
      return;
    }

    document.getElementById('item-id').value = item.id;
    document.getElementById('descricao').value = item.descricao;
    selectCategoria.value = item.categoria_id;
    selectLocal.value = item.local_id;
    document.getElementById('data').value = item.data;
    document.getElementById('status').value = item.status;
    document.getElementById('contato').value = item.contato || '';

    document.getElementById('titulo-form').textContent = `Editando Item #${item.id}`;
    document.getElementById('btn-salvar').textContent = 'Atualizar Item';
    document.getElementById('btn-cancelar-edicao').classList.remove('oculto');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    mostrarAlerta('Erro ao buscar dados do item.', 'erro');
  }
}

function resetarFormulario() {
  formItem.reset();
  document.getElementById('item-id').value = '';
  document.getElementById('data').value = hoje;
  document.getElementById('titulo-form').textContent = 'Cadastrar Item';
  document.getElementById('btn-salvar').textContent = 'Salvar Item';
  document.getElementById('btn-cancelar-edicao').classList.add('oculto');
}

document.getElementById('btn-cancelar-edicao').addEventListener('click', resetarFormulario);

// ---------------------------------------------------------------------
// DEVOLVER ITEM (PATCH)
// ---------------------------------------------------------------------
function abrirModalDevolucao(id) {
  document.getElementById('devolucao-item-id').value = id;
  document.getElementById('retirado_por').value = '';
  document.getElementById('data_devolucao').value = hoje;
  modalDevolucao.showModal();
}

document.getElementById('btn-fechar-modal').addEventListener('click', () => {
  modalDevolucao.close();
});

formDevolucao.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('devolucao-item-id').value;

  const payload = {
    retirado_por: document.getElementById('retirado_por').value,
    data_devolucao: document.getElementById('data_devolucao').value,
  };

  try {
    const res = await fetch(`/api/itens/${id}/devolver`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const dados = await res.json();
    if (!res.ok) {
      mostrarAlerta(dados.erro || 'Erro ao registrar devolução.', 'erro');
      return;
    }

    modalDevolucao.close();
    mostrarAlerta('Devolução registrada com sucesso!');
    carregarItens();
  } catch (err) {
    mostrarAlerta('Erro ao conectar com a API.', 'erro');
  }
});

// ---------------------------------------------------------------------
// EXCLUIR ITEM (DELETE)
// ---------------------------------------------------------------------
async function excluirItem(id) {
  if (!confirm('Tem certeza que deseja excluir este item?')) return;

  try {
    const res = await fetch(`/api/itens/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const dados = await res.json();
      mostrarAlerta(dados.erro || 'Erro ao excluir item.', 'erro');
      return;
    }

    mostrarAlerta('Item excluído com sucesso!');
    carregarItens();
  } catch (err) {
    mostrarAlerta('Erro ao conectar com a API.', 'erro');
  }
}

// ---------------------------------------------------------------------
// CADASTRAR NOVA CATEGORIA E LOCAL
// ---------------------------------------------------------------------
document.getElementById('form-categoria').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('nova-categoria');
  const res = await fetch('/api/categorias', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome: input.value }),
  });
  const dados = await res.json();
  if (!res.ok) return mostrarAlerta(dados.erro, 'erro');

  input.value = '';
  mostrarAlerta('Categoria adicionada!');
  carregarOpcoes();
});

document.getElementById('form-local').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('novo-local');
  const res = await fetch('/api/locais', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome: input.value }),
  });
  const dados = await res.json();
  if (!res.ok) return mostrarAlerta(dados.erro, 'erro');

  input.value = '';
  mostrarAlerta('Local adicionado!');
  carregarOpcoes();
});

// Filtros automaticos ao mudar o select
filtroStatus.addEventListener('change', carregarItens);
filtroCategoria.addEventListener('change', carregarItens);

// Inicializacao
carregarOpcoes();
carregarItens();