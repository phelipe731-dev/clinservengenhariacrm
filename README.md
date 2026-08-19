# Clinserv Gestao

Sistema web para gestao operacional da Clinserv Engenharia. O estado atual do repositorio cobre a **Fase 1 - Operacao**, a **Fase 2 - Estoque e Compras** e o fluxo inicial de **documentos fiscais/NFS-e**.

## Arquitetura

- `backend`: FastAPI, SQLAlchemy 2, Alembic, Pydantic, JWT e Argon2.
- `frontend`: Next.js, TypeScript e Tailwind CSS.
- `postgres`: banco PostgreSQL em container.

## Primeira Execucao

1. Copie `.env.example` para `.env`.
2. Ajuste `SECRET_KEY` antes de usar fora do desenvolvimento.
3. Suba os containers:

```bash
./publish.sh all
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

Se a VPS reiniciar e o CRM nao voltar sozinho, execute:

```bash
./scripts/recover.sh
```

Se voce quiser religar os servicos e reconstruir as imagens com o codigo local mais recente:

```bash
./scripts/recover.sh --build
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
- `BACKEND_SERVER_URL`: URL interna usada pelo proxy `/api` do Next no Docker.
- `NFSE_*`: configuracoes de preview e envio da NFS-e via provedor Smarapd/Cubatao.

## Banco

Migrations atuais:

- `202608120001_create_users`
- `202608120002_phase1_operations`
- `202608120003_phase2_inventory`
- `202608120004_phase2_purchases`
- `202608120005_purchase_payables`
- `202608120006_work_order_reservations`
- `202608140001_purchase_installments`
- `202608170001_add_fiscal_invoices`
- `202608180001_work_order_part_and_stock_reversals`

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
- `suppliers`: fornecedores homologados e prazo medio.
- `inventory_items`: pecas e materiais com estoque, custo e preco padrao.
- `stock_movements`: entradas, saidas, ajustes e reversoes de estoque.
- `purchases`: compras e recebimentos.
- `purchase_installments` e `purchase_payments`: parcelas, baixas e reversoes.
- `fiscal_invoices`: rascunho, preview e envio de NFS-e por OS.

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
- `GET /api/work-orders/{work_order_id}/parts`
- `POST /api/work-orders/{work_order_id}/parts`
- `POST /api/work-orders/{work_order_id}/parts/{part_id}/reverse`
- `GET /api/work-orders/{work_order_id}/reservations`
- `POST /api/work-orders/{work_order_id}/reservations`
- `POST /api/work-orders/{work_order_id}/reservations/{reservation_id}/release`
- `GET /api/work-orders/{work_order_id}/pdf`
- `GET /api/work-orders/{work_order_id}/docx`
- `GET /api/quotes`
- `POST /api/quotes`
- `PATCH /api/quotes/{quote_id}`
- `GET /api/quotes/{quote_id}/pdf`
- `GET /api/suppliers`
- `POST /api/suppliers`
- `GET /api/inventory`
- `POST /api/inventory`
- `GET /api/inventory/{item_id}`
- `GET /api/inventory/{item_id}/movements`
- `POST /api/inventory/{item_id}/movements`
- `POST /api/inventory/{item_id}/movements/{movement_id}/reverse`
- `GET /api/purchases`
- `GET /api/purchases/{purchase_id}`
- `POST /api/purchases`
- `POST /api/purchases/{purchase_id}/receive`
- `POST /api/purchases/{purchase_id}/pay`
- `POST /api/purchases/{purchase_id}/installments/{installment_id}/payments`
- `POST /api/purchases/{purchase_id}/payments/{payment_id}/reverse`
- `GET /api/work-orders/{work_order_id}/nfse`
- `POST /api/work-orders/{work_order_id}/nfse`
- `GET /api/fiscal-invoices/{invoice_id}`
- `GET /api/fiscal-invoices/{invoice_id}/preview`
- `POST /api/fiscal-invoices/{invoice_id}/send`
- `GET /api/dashboard`

Permissoes sao validadas no backend. `ADMIN` gerencia usuarios; `GESTOR` pode listar usuarios; todos os perfis autenticados acessam o dashboard inicial.

## Frontend

- `/login`: autenticacao.
- `/dashboard`: indicadores operacionais, comerciais e financeiros da Fase 1.
- `/customers`: cadastro de clientes e unidades.
- `/equipments`: cadastro do parque tecnico.
- `/demands`: fila de chamados e demandas.
- `/agenda`: compromissos e visitas tecnicas.
- `/work-orders`: abertura e acompanhamento de OS com PDF, DOCX, pecas e reservas.
- `/quotes`: orcamentos com itens, total, custo, margem e PDF.
- `/inventory`: estoque, disponibilidade, movimentos e historico.
- `/purchases`: compras, recebimentos, parcelas e pagamentos.
- `/suppliers`: fornecedores e lead time.
- `/users`: consulta rapida dos usuarios e perfis.

## Fases

Proxima etapa planejada: consolidar o fluxo fiscal em producao, ampliar conciliacao financeira e seguir no refinamento visual.
