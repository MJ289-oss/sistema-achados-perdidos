// =====================================================================
// Achados & Perdidos do Campus - API REST
// Stack: Node.js + Express + Supabase (PostgreSQL na nuvem)
// =====================================================================

// Carrega as variaveis do arquivo .env para process.env
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');

// ---------------------------------------------------------------------
// 1. CONFIGURACAO
// ---------------------------------------------------------------------

const PORT = process.env.PORT || 3000;
const { SUPABASE_URL, SUPABASE_KEY } = process.env;

// Se as credenciais nao existirem, para tudo e avisa o que falta.
if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Faltam SUPABASE_URL e/ou SUPABASE_KEY no arquivo .env');
  process.exit(1);
}

// Cliente do Supabase: e por ele que a API conversa com o banco na nuvem.
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const app = express();

// cors: permite que o front-end faca requisicoes para esta API.
app.use(cors());
// express.json: transforma o corpo (body) JSON das requisicoes em objeto JS.
app.use(express.json());
// Serve os arquivos do front-end (pasta "public") - sera usada na etapa da interface.
app.use(express.static('public'));

// ---------------------------------------------------------------------
// 2. FUNCOES AUXILIARES
// ---------------------------------------------------------------------

// Converte o :id da rota em numero. Retorna null se for invalido.
function lerId(valor) {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Verifica se o valor e um texto nao vazio.
function textoValido(valor) {
  return typeof valor === 'string' && valor.trim().length > 0;
}

// Traduz erros do banco para status HTTP corretos.
//   23505 = valor duplicado (unique)        -> 409 Conflict
//   23503 = violacao de chave estrangeira   -> 409 Conflict
//   qualquer outro                          -> 500 Erro interno
function responderErro(res, error) {
  if (error.code === '23505') {
    return res.status(409).json({ erro: 'Já existe um registro com esse valor.' });
  }
  if (error.code === '23503') {
    return res.status(409).json({ erro: 'Operação bloqueada: existem registros vinculados.' });
  }
  console.error('Erro no banco:', error);
  return res.status(500).json({ erro: 'Erro interno do servidor.' });
}

// ---------------------------------------------------------------------
// 3. ROTA DE TESTE DA CONEXAO
// ---------------------------------------------------------------------

// GET /api/saude -> confirma que a API esta no ar e conectada ao banco.
app.get('/api/saude', async (req, res) => {
  const { error } = await supabase.from('categorias').select('id').limit(1);
  if (error) return responderErro(res, error);
  res.json({ status: 'ok', banco: 'conectado' });
});

// ---------------------------------------------------------------------
// 4. CRUD DE CATEGORIAS E LOCAIS
// As duas tabelas funcionam do mesmo jeito (id + nome), entao usamos
// uma funcao que cria as 5 rotas (GET, GET/:id, POST, PUT, DELETE).
//   rota      -> caminho da API (ex.: '/api/categorias')
//   tabela    -> nome da tabela no banco
//   colunaFk  -> coluna da tabela "itens" que aponta para esta tabela
//   singular  -> usado nas mensagens de erro
// ---------------------------------------------------------------------
function criarCrudSimples({ rota, tabela, colunaFk, singular }) {
  // LISTAR todos (ordenados por nome)
  app.get(rota, async (req, res) => {
    const { data, error } = await supabase.from(tabela).select('*').order('nome');
    if (error) return responderErro(res, error);
    res.json(data);
  });

  // BUSCAR um por id
  app.get(`${rota}/:id`, async (req, res) => {
    const id = lerId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });

    const { data, error } = await supabase.from(tabela).select('*').eq('id', id).maybeSingle();
    if (error) return responderErro(res, error);
    if (!data) return res.status(404).json({ erro: `${singular} não encontrado(a).` });
    res.json(data);
  });

  // CRIAR
  app.post(rota, async (req, res) => {
    const { nome } = req.body;
    if (!textoValido(nome)) {
      return res.status(400).json({ erro: 'O campo "nome" é obrigatório.' });
    }

    const { data, error } = await supabase
      .from(tabela)
      .insert({ nome: nome.trim() })
      .select()
      .single();
    if (error) return responderErro(res, error); // nome repetido -> 409
    res.status(201).json(data);
  });

  // ATUALIZAR
  app.put(`${rota}/:id`, async (req, res) => {
    const id = lerId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });

    const { nome } = req.body;
    if (!textoValido(nome)) {
      return res.status(400).json({ erro: 'O campo "nome" é obrigatório.' });
    }

    const { data, error } = await supabase
      .from(tabela)
      .update({ nome: nome.trim() })
      .eq('id', id)
      .select()
      .maybeSingle();
    if (error) return responderErro(res, error);
    if (!data) return res.status(404).json({ erro: `${singular} não encontrado(a).` });
    res.json(data);
  });

  // EXCLUIR
  // Regra de negocio: nao pode excluir se houver itens vinculados (409).
  app.delete(`${rota}/:id`, async (req, res) => {
    const id = lerId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });

    // Conta quantos itens usam este registro.
    const { count, error: erroContagem } = await supabase
      .from('itens')
      .select('id', { count: 'exact', head: true })
      .eq(colunaFk, id);
    if (erroContagem) return responderErro(res, erroContagem);
    if (count > 0) {
      return res.status(409).json({
        erro: `Não é possível excluir: existem ${count} item(ns) vinculado(s).`,
      });
    }

    const { data, error } = await supabase
      .from(tabela)
      .delete()
      .eq('id', id)
      .select()
      .maybeSingle();
    if (error) return responderErro(res, error);
    if (!data) return res.status(404).json({ erro: `${singular} não encontrado(a).` });
    res.status(204).send(); // 204 = sucesso, sem conteudo
  });
}

criarCrudSimples({
  rota: '/api/categorias',
  tabela: 'categorias',
  colunaFk: 'categoria_id',
  singular: 'Categoria',
});

criarCrudSimples({
  rota: '/api/locais',
  tabela: 'locais',
  colunaFk: 'local_id',
  singular: 'Local',
});

// ---------------------------------------------------------------------
// 5. ITENS  ->  sera feito na proxima etapa
// ---------------------------------------------------------------------
const STATUS_PERMITIDOS = ['perdido', 'encontrado', 'devolvido'];

// Valida se uma data esta no formato AAAA-MM-DD e e valida.
function dataValida(valor) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return false;
  }
  const data = new Date(`${valor}T00:00:00`);
  return !Number.isNaN(data.getTime());
}

// LISTAR itens (com filtros opcionais ?status=...&categoria=...)
app.get('/api/itens', async (req, res) => {
  const { status, categoria } = req.query;

  let query = supabase
    .from('itens')
    .select('*, categorias(id, nome), locais(id, nome)')
    .order('id', { ascending: false });

  // Filtro por status (ex.: ?status=encontrado)
  if (status !== undefined) {
    if (!STATUS_PERMITIDOS.includes(status)) {
      return res.status(400).json({
        erro: 'Status inválido. Use: perdido, encontrado ou devolvido.',
      });
    }
    query = query.eq('status', status);
  }

  // Filtro por categoria (ex.: ?categoria=1)
  if (categoria !== undefined) {
    const categoriaId = lerId(categoria);
    if (!categoriaId) {
      return res.status(400).json({ erro: 'ID de categoria inválido no filtro.' });
    }
    query = query.eq('categoria_id', categoriaId);
  }

  const { data, error } = await query;
  if (error) return responderErro(res, error);
  res.json(data);
});

// BUSCAR um item por ID
app.get('/api/itens/:id', async (req, res) => {
  const id = lerId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido.' });

  const { data, error } = await supabase
    .from('itens')
    .select('*, categorias(id, nome), locais(id, nome)')
    .eq('id', id)
    .maybeSingle();

  if (error) return responderErro(res, error);
  if (!data) return res.status(404).json({ erro: 'Item não encontrado.' });
  res.json(data);
});

// CRIAR um novo item
app.post('/api/itens', async (req, res) => {
  const { descricao, categoria_id, local_id, data, status, contato } = req.body;

  if (!textoValido(descricao)) {
    return res.status(400).json({ erro: 'O campo "descricao" é obrigatório.' });
  }

  const catId = lerId(categoria_id);
  const locId = lerId(local_id);
  if (!catId || !locId) {
    return res.status(400).json({ erro: 'Os campos "categoria_id" e "local_id" devem ser IDs válidos.' });
  }

  if (!dataValida(data)) {
    return res.status(400).json({ erro: 'O campo "data" é obrigatório no formato AAAA-MM-DD.' });
  }

  // Se o status nao for enviado, assume "encontrado" como padrao.
  const statusFinal = status ? status.trim().toLowerCase() : 'encontrado';
  if (!['perdido', 'encontrado'].includes(statusFinal)) {
    return res.status(400).json({
      erro: 'Ao cadastrar, o status deve ser "perdido" ou "encontrado".',
    });
  }

  const novoItem = {
    descricao: descricao.trim(),
    categoria_id: catId,
    local_id: locId,
    data,
    status: statusFinal,
    contato: textoValido(contato) ? contato.trim() : null,
  };

  const { data: criado, error } = await supabase
    .from('itens')
    .insert(novoItem)
    .select('*, categorias(id, nome), locais(id, nome)')
    .single();

  if (error) {
    // Codigo 23503 aqui significa que categoria_id ou local_id nao existe no banco.
    if (error.code === '23503') {
      return res.status(400).json({ erro: 'Categoria ou local informado não existe.' });
    }
    return responderErro(res, error);
  }

  res.status(201).json(criado);
});

// ATUALIZAR um item existente
// Regra de negocio: um item ja devolvido nao pode ser editado (409).
app.put('/api/itens/:id', async (req, res) => {
  const id = lerId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido.' });

  // Primeiro verifica se o item existe e qual o seu status atual.
  const { data: itemAtual, error: erroBusca } = await supabase
    .from('itens')
    .select('id, status')
    .eq('id', id)
    .maybeSingle();

  if (erroBusca) return responderErro(res, erroBusca);
  if (!itemAtual) return res.status(404).json({ erro: 'Item não encontrado.' });

  if (itemAtual.status === 'devolvido') {
    return res.status(409).json({
      erro: 'Operação bloqueada: um item já devolvido não pode ser editado.',
    });
  }

  const { descricao, categoria_id, local_id, data, status, contato } = req.body;

  if (!textoValido(descricao)) {
    return res.status(400).json({ erro: 'O campo "descricao" é obrigatório.' });
  }

  const catId = lerId(categoria_id);
  const locId = lerId(local_id);
  if (!catId || !locId) {
    return res.status(400).json({ erro: 'Os campos "categoria_id" e "local_id" devem ser IDs válidos.' });
  }

  if (!dataValida(data)) {
    return res.status(400).json({ erro: 'O campo "data" é obrigatório no formato AAAA-MM-DD.' });
  }

  if (!status || !['perdido', 'encontrado'].includes(status)) {
    return res.status(400).json({
      erro: 'O campo "status" deve ser "perdido" ou "encontrado". Use PATCH /api/itens/:id/devolver para devolver.',
    });
  }

  const dadosAtualizados = {
    descricao: descricao.trim(),
    categoria_id: catId,
    local_id: locId,
    data,
    status,
    contato: textoValido(contato) ? contato.trim() : null,
  };

  const { data: atualizado, error } = await supabase
    .from('itens')
    .update(dadosAtualizados)
    .eq('id', id)
    .select('*, categorias(id, nome), locais(id, nome)')
    .single();

  if (error) {
    if (error.code === '23503') {
      return res.status(400).json({ erro: 'Categoria ou local informado não existe.' });
    }
    return responderErro(res, error);
  }

  res.json(atualizado);
});

// DEVOLVER um item (PATCH /api/itens/:id/devolver)
// Regra de negocio: registra quem retirou e a data; bloqueia se ja devolvido (409).
app.patch('/api/itens/:id/devolver', async (req, res) => {
  const id = lerId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido.' });

  const { retirado_por, data_devolucao } = req.body;

  if (!textoValido(retirado_por)) {
    return res.status(400).json({ erro: 'O campo "retirado_por" é obrigatório.' });
  }

  // Se data_devolucao nao vier no body, usa a data de hoje (AAAA-MM-DD).
  const dataFinal = data_devolucao || new Date().toISOString().split('T')[0];
  if (!dataValida(dataFinal)) {
    return res.status(400).json({ erro: 'O campo "data_devolucao" deve estar no formato AAAA-MM-DD.' });
  }

  const { data: itemAtual, error: erroBusca } = await supabase
    .from('itens')
    .select('id, status')
    .eq('id', id)
    .maybeSingle();

  if (erroBusca) return responderErro(res, erroBusca);
  if (!itemAtual) return res.status(404).json({ erro: 'Item não encontrado.' });

  if (itemAtual.status === 'devolvido') {
    return res.status(409).json({
      erro: 'Operação bloqueada: este item já foi devolvido anteriormente.',
    });
  }

  const { data: devolvido, error } = await supabase
    .from('itens')
    .update({
      status: 'devolvido',
      retirado_por: retirado_por.trim(),
      data_devolucao: dataFinal,
    })
    .eq('id', id)
    .select('*, categorias(id, nome), locais(id, nome)')
    .single();

  if (error) return responderErro(res, error);
  res.json(devolvido);
});

// EXCLUIR um item
app.delete('/api/itens/:id', async (req, res) => {
  const id = lerId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido.' });

  const { data, error } = await supabase
    .from('itens')
    .delete()
    .eq('id', id)
    .select()
    .maybeSingle();

  if (error) return responderErro(res, error);
  if (!data) return res.status(404).json({ erro: 'Item não encontrado.' });
  res.status(204).send();
});
// ---------------------------------------------------------------------
// 6. TRATAMENTO DE ERROS GERAIS
// ---------------------------------------------------------------------

// Rota /api/... que nao existe -> 404
app.use('/api', (req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada.' });
});

// JSON mal formatado no corpo da requisicao -> 400
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400) {
    return res.status(400).json({ erro: 'JSON inválido no corpo da requisição.' });
  }
  console.error(err);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

// ---------------------------------------------------------------------
// 7. INICIA O SERVIDOR
// ---------------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`API rodando em http://localhost:${PORT}`);
});
