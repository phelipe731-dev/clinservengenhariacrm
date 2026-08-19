# Deploy Operacional

Fluxo pensado para trabalhar direto na VPS em `/home/ubuntu/clinserv` e refletir as alteracoes em producao com `docker compose`.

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

## Comandos uteis

Ver status:

```bash
cd /home/ubuntu/clinserv
docker compose ps
```

Ver logs do frontend:

```bash
cd /home/ubuntu/clinserv
sudo docker compose logs -f frontend
```

Ver logs do backend:

```bash
cd /home/ubuntu/clinserv
sudo docker compose logs -f backend
```

Testar API:

```bash
cd /home/ubuntu/clinserv
python3 -c "import urllib.request; print(urllib.request.urlopen('http://localhost:8010/api/health').read().decode())"
```

## Observacoes

- O script usa `sudo docker compose`, porque hoje o usuario `ubuntu` nao esta no grupo `docker`.
- O script nao altera `.env`.
- O script nao remove volumes nem banco.
- O backend executa migrations automaticamente ao subir.
- Alteracao de `NEXT_PUBLIC_API_URL` exige rebuild do frontend.
