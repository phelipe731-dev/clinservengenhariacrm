# Deploy Operacional

Fluxo pensado para trabalhar direto na VPS em `/home/ubuntu/clinserv` e refletir as alteracoes em producao com Docker Compose.

## Portas atuais

- Frontend: `http://localhost:3010`
- Backend API: `http://localhost:8010`
- Healthcheck: `http://localhost:8010/api/health`

No navegador, o frontend usa `/api` no mesmo host e o Next encaminha internamente para o backend.

Se existir proxy reverso na VPS, ele deve apontar para essas portas.

## Fluxo local na VPS

Se voce alterou arquivos direto na pasta do projeto e quer ver a mudanca em producao:

```bash
cd /home/ubuntu/clinserv
./publish.sh frontend
```

Para publicar apenas o backend:

```bash
cd /home/ubuntu/clinserv
./publish.sh backend
```

Para rebuildar tudo:

```bash
cd /home/ubuntu/clinserv
./publish.sh all
```

Se a VPS reiniciar e o CRM nao voltar sozinho:

```bash
cd /home/ubuntu/clinserv
./scripts/recover.sh
```

Se precisar religar os servicos e ao mesmo tempo publicar o codigo local mais recente:

```bash
cd /home/ubuntu/clinserv
./scripts/recover.sh --build
```

## Comandos uteis

Ver status:

```bash
cd /home/ubuntu/clinserv
./scripts/docker-compose.sh ps
```

Ver logs do frontend:

```bash
cd /home/ubuntu/clinserv
./scripts/docker-compose.sh logs -f frontend
```

Ver logs do backend:

```bash
cd /home/ubuntu/clinserv
./scripts/docker-compose.sh logs -f backend
```

Testar API:

```bash
cd /home/ubuntu/clinserv
python3 -c "import urllib.request; print(urllib.request.urlopen('http://localhost:8010/api/health').read().decode())"
```

## Observacoes

- O wrapper `scripts/docker-compose.sh` usa `docker compose` direto quando possivel e cai para `sudo` automaticamente quando necessario.
- O script nao altera `.env`.
- O script nao remove volumes nem banco.
- O backend executa migrations automaticamente ao subir.
- Alteracao de `NEXT_PUBLIC_API_URL` exige rebuild do frontend.
- Os servicos do Compose usam `restart: unless-stopped` para reduzir falhas apos reboot.
