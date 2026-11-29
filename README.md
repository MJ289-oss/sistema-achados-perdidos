# 🎒 Achados & Perdidos do Campus

![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-4.x-000000?logo=express&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?logo=supabase&logoColor=white)
![Status](https://img.shields.io/badge/status-em%20desenvolvimento-yellow)

API REST e interface web para **registrar, consultar e gerenciar objetos perdidos e encontrados** no campus universitário, facilitando a devolução aos seus donos.

---

## 👤 Autor

Desenvolvido por **[olmpio](https://github.com/olmpio)** & **[mj289-oss](https://github.com/mj289-oss)** — Sistemas de Informação, UNEX.

> Projeto desenvolvido para a avaliação **OAT2 – Parte B** da disciplina de **Desenvolvimento de APIs**
> Curso de Sistemas de Informação — **UNEX**, Semestre 2026.2.

---

## 📑 Sumário

- [Funcionalidades](#-funcionalidades)
- [Tecnologias](#-tecnologias)
- [Estrutura do projeto](#-estrutura-do-projeto)
- [Pré-requisitos](#-pré-requisitos)
- [Instalação e execução](#-instalação-e-execução)
- [Configuração do banco de dados](#-configuração-do-banco-de-dados)
- [Documentação da API](#-documentação-da-api)
- [Front-end](#-front-end)
- [Autor](#-autor)

---

## ✨ Funcionalidades

- Cadastro de itens perdidos e encontrados
- Listagem e consulta de itens, com filtros por categoria, local e status
- Atualização e remoção de registros
- Organização por **categorias** (ex.: eletrônicos, documentos, vestuário) e **locais** do campus (ex.: biblioteca, cantina, blocos)
- Interface web responsiva (Mobile First) que consome a API

---

## 🛠 Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Back-end | Node.js (v18+) e Express.js |
| Banco de dados | Supabase (PostgreSQL em nuvem) |
| Front-end | HTML5, CSS3 (Mobile First) e JavaScript (Fetch API + DOM) |
| Bibliotecas | `dotenv`, `cors`, `@supabase/supabase-js` |

---

## 📁 Estrutura do projeto

> Ajuste conforme a organização real do seu repositório.

```
sistema-achados-perdidos/
├── public/              # Front-end (HTML, CSS e JS)
│   ├── index.html
│   ├── css/
│   └── js/
├── src/
│   ├── routes/          # Definição das rotas
│   ├── controllers/     # Lógica das requisições
│   └── config/          # Conexão com o Supabase
├── .env.example         # Modelo das variáveis de ambiente
├── .gitignore
├── package.json
└── server.js
```

---

## ✅ Pré-requisitos

- [Node.js](https://nodejs.org/) versão **18 ou superior**
- Uma conta e um projeto no [Supabase](https://supabase.com/) com as tabelas `categorias`, `locais` e `itens` (veja [Configuração do banco de dados](#-configuração-do-banco-de-dados))

---

## 🚀 Instalação e execução

**1. Clone o repositório**

```bash
git clone https://github.com/mj289-oss/sistema-achados-perdidos.git
cd sistema-achados-perdidos
```

**2. Instale as dependências**

```bash
npm install
```

**3. Configure as variáveis de ambiente**

Crie um arquivo `.env` na raiz do projeto (use o `.env.example` como base):

```env
PORT=3000
SUPABASE_URL=****
SUPABASE_KEY=****
```
**4. Inicie o servidor**

```bash
npm start
```

A aplicação ficará disponível em `http://localhost:3000`.

---

## 🗄 Configuração do banco de dados

Execute o script abaixo no **SQL Editor** do Supabase para criar as tabelas (adapte aos nomes de colunas que você utiliza):

```sql
create table categorias (
  id   bigint generated always as identity primary key,
  nome text not null unique
);

create table locais (
  id   bigint generated always as identity primary key,
  nome text not null unique
);

create table itens (
  id            bigint generated always as identity primary key,
  nome          text not null,
  descricao     text,
  status        text not null check (status in ('perdido', 'encontrado', 'devolvido')),
  data_ocorrencia date default current_date,
  contato       text,
  categoria_id  bigint references categorias(id),
  local_id      bigint references locais(id),
  created_at    timestamptz default now()
);
```

---

## 📡 Documentação da API

**URL base:** `http://localhost:3000/api`

> Ajuste os caminhos abaixo para corresponder às rotas implementadas no seu projeto.

### Itens

| Método | Endpoint | Descrição |
| --- | --- | --- |
| `GET` | `/itens` | Lista todos os itens |
| `GET` | `/itens/:id` | Busca um item pelo ID |
| `POST` | `/itens` | Cadastra um novo item |
| `PUT` | `/itens/:id` | Atualiza um item existente |
| `DELETE` | `/itens/:id` | Remove um item |

### Categorias e locais

| Método | Endpoint | Descrição |
| --- | --- | --- |
| `GET` | `/categorias` | Lista as categorias |
| `GET` | `/locais` | Lista os locais do campus |

### Exemplo de requisição

**`POST /api/itens`**

```json
{
  "nome": "Garrafa térmica azul",
  "descricao": "Encontrada próxima à mesa 4",
  "status": "encontrado",
  "contato": "secretaria@unex.edu.br",
  "categoria_id": 2,
  "local_id": 1
}
```

**Resposta (`201 Created`)**

```json
{
  "id": 15,
  "nome": "Garrafa térmica azul",
  "descricao": "Encontrada próxima à mesa 4",
  "status": "encontrado",
  "contato": "secretaria@unex.edu.br",
  "categoria_id": 2,
  "local_id": 1,
  "created_at": "2026-11-29T14:32:10.000Z"
}
```

### Códigos de resposta

| Código | Significado |
| --- | --- |
| `200` | Requisição bem-sucedida |
| `201` | Recurso criado |
| `400` | Dados inválidos |
| `404` | Recurso não encontrado |
| `500` | Erro interno do servidor |

---

## 🖥 Front-end

A interface web é servida pelo próprio Express e permite:

- Visualizar a lista de itens perdidos e encontrados
- Cadastrar novos itens por formulário
- Consultar detalhes de cada item

Construída com abordagem **Mobile First**, consumindo a API via **Fetch API**.


---

## 📄 Licença

Projeto de caráter acadêmico, desenvolvido para fins educacionais.
