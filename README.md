# Clinserv Gestao

Sistema web para gestao operacional da Clinserv Engenharia. A base atual cobre a **Fase 0 - Fundacao** e a **Fase 1 - Operacao**.

## Arquitetura

- `backend`: FastAPI, SQLAlchemy 2, Alembic, Pydantic, JWT e Argon2.
- `frontend`: Next.js, TypeScript e Tailwind CSS.
- `postgres`: banco PostgreSQL em container.

## Primeira Execucao

1. Copie `.env.example` para `.env`.
2. Ajuste `SECRET_KEY` antes de usar fora do desenvolvimento.
3. Suba os containers:

```bash
docker compose up --build
```

O backend executa migrations, cria o usuario inicial e inicia a API.

Portas expostas na VPS por padrao:

- Frontend: `3010`
- Backend/API: `8010`

O frontend pode consumir a API pelo mesmo host via `/api`, com proxy interno para o backend no Docker.

## Atualizacao na VPS

Se voce estiver trabalhando direto em `/home/ubuntu/clinserv` e quiser refletir mudancas em producao:

```bash
./publish.sh frontend
```

Para publicar backend:

```bash
./publish.sh backend
```

Para rebuildar tudo:

```bash
./publish.sh all
```

Instrucoes operacionais curtas estao em `DEPLOY.md`.

## Usuario Inicial

- E-mail: `admin@clinserv.com.br`
- Senha: `clinserv123`
- Perfil: `ADMIN`

Troque essa senha antes de qualquer uso real.

## Comandos Backend

```bash
cd backend
pip install -r requirements.txt
alembic upgrade head
python -m app.db.seed
uvicorn app.main:app --reload
pytest
```

## Comandos Frontend

```bash
cd frontend
npm install
npm run dev
npm run build
```

## Variaveis

Veja `.env.example`.

- `DATABASE_URL`: conexao SQLAlchemy com PostgreSQL.
- `SECRET_KEY`: chave usada para assinar JWT.
- `BACKEND_CORS_ORIGINS`: origens autorizadas para o frontend.
- `NEXT_PUBLIC_API_URL`: URL publica da API para o frontend.

## Banco

Migrations atuais:

- `202608120001_create_users`: cria `users` e enum `user_role`.
- `202608120002_phase1_operations`: cria `customers`, `customer_units`, `equipments`, `demands`, `schedule_entries`, `work_orders`, `quotes` e `quote_items`.

Tabelas atuais:

- `users`: usuarios, senha com Argon2, perfil, status ativo e data de criacao.
- `customers`: cadastro principal do cliente e configuracao fiscal base.
- `customer_units`: unidades e pontos de atendimento do cliente.
- `equipments`: parque tecnico por cliente/unidade.
- `demands`: entrada de chamados e solicitacoes.
- `schedule_entries`: agenda operacional.
- `work_orders`: ordem de servico como nucleo do atendimento.
- `quotes`: orcamentos vinculados a clientes e OS.
- `quote_items`: itens do orcamento com custo, preco e desconto.

## Rotas

- `GET /api/health`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/users`
- `POST /api/users`
- `PATCH /api/users/{user_id}`
- `GET /api/customers`
- `POST /api/customers`
- `GET /api/customers/{customer_id}`
- `PATCH /api/customers/{customer_id}`
- `GET /api/customers/{customer_id}/units`
- `POST /api/customers/units`
- `GET /api/equipments`
- `POST /api/equipments`
- `GET /api/equipments/{equipment_id}`
- `PATCH /api/equipments/{equipment_id}`
- `GET /api/demands`
- `POST /api/demands`
- `PATCH /api/demands/{demand_id}`
- `GET /api/schedule`
- `POST /api/schedule`
- `PATCH /api/schedule/{entry_id}`
- `GET /api/work-orders`
- `POST /api/work-orders`
- `PATCH /api/work-orders/{work_order_id}`
- `GET /api/work-orders/{work_order_id}/pdf`
- `GET /api/quotes`
- `POST /api/quotes`
- `PATCH /api/quotes/{quote_id}`
- `GET /api/quotes/{quote_id}/pdf`
- `GET /api/dashboard`

Permissoes sao validadas no backend. `ADMIN` gerencia usuarios; `GESTOR` pode listar usuarios; todos os perfis autenticados acessam o dashboard inicial.

## Frontend

- `/login`: autenticacao.
- `/dashboard`: indicadores operacionais, comerciais e financeiros da Fase 1.
- `/customers`: cadastro de clientes e unidades.
- `/equipments`: cadastro do parque tecnico.
- `/demands`: fila de chamados e demandas.
- `/agenda`: compromissos e visitas tecnicas.
- `/work-orders`: abertura e acompanhamento de OS com PDF.
- `/quotes`: orcamentos com itens, total, custo, margem e PDF.
- `/users`: consulta rapida dos usuarios e perfis.

## Fases

Proxima etapa planejada: **Refinamento visual alinhado ao Figma e, depois, Fase 2 - Estoque e Compras.**
