# Deploy VPSPH - Clinserv Gestao

## 1. Enviar o pacote

Copie `clinserv-vpsph-package.zip` para a VPS e extraia em uma pasta, por exemplo:

```bash
mkdir -p ~/clinserv
unzip clinserv-vpsph-package.zip -d ~/clinserv
cd ~/clinserv
```

## 2. Configurar ambiente

```bash
cp .env.example .env
nano .env
```

Ajuste obrigatoriamente:

```env
POSTGRES_PASSWORD=troque-esta-senha
DATABASE_URL=postgresql+psycopg://clinserv:troque-esta-senha@postgres:5432/clinserv
SECRET_KEY=gere-uma-chave-longa
BACKEND_CORS_ORIGINS=["https://seudominio.com.br","http://localhost:3010"]
NEXT_PUBLIC_API_URL=https://seudominio.com.br/api
```

Para NFS-e Cubatao via WSInterface:

```env
NFSE_SEND_ENABLED=false
NFSE_AUTH_MODE=WSINTERFACE
NFSE_WS_USER=usuario-do-painel
NFSE_WS_PASSWORD=senha-do-painel
```

Mantenha `NFSE_SEND_ENABLED=false` ate validar o preview XML em uma OS real.

## 3. Subir containers

### Caminho recomendado: imagem pronta

Compile o frontend fora da VPS pequena e publique a imagem em um registry. Depois configure no `.env`:

```env
FRONTEND_IMAGE=ghcr.io/SEU_USUARIO/clinserv-frontend:main
```

Na VPS, publique sem rebuild:

```bash
docker compose --env-file .env config
sudo docker compose --env-file .env pull frontend
sudo docker compose --env-file .env up -d --no-build frontend
```

Esse caminho troca a imagem do frontend sem rodar `next build` na VPS.

### Caminho local na VPS

Use apenas quando precisar compilar na propria VPS. Ele pode demorar bastante em instancias com cerca de 1 GiB de RAM.

```bash
docker compose --env-file .env config
DOCKER_BUILDKIT=1 sudo docker compose --env-file .env build frontend
sudo docker compose --env-file .env up -d --no-deps frontend
```

## 4. Validar

```bash
docker compose ps
python3 -c "import urllib.request; print(urllib.request.urlopen('http://localhost:8010/api/health').read().decode())"
```

Acesse o frontend pela porta `3010`, ou configure um proxy reverso para o dominio.

Usuario inicial:

```text
admin@clinserv.com.br
clinserv123
```

Troque a senha antes de uso real.

## 5. Recuperacao apos reboot

Os servicos usam `restart: unless-stopped`, mas se a VPS reiniciar durante manutencao ou houver rebuild incompleto, rode:

```bash
cd /home/ubuntu/clinserv
./scripts/recover.sh
```

Se o codigo local tiver mudado e voce quiser religar ja com rebuild das imagens:

```bash
cd /home/ubuntu/clinserv
./scripts/recover.sh --build
```

## 6. Primeiro teste fiscal seguro

1. Cadastre um cliente com dados fiscais completos.
2. Crie uma OS com valor pequeno.
3. Gere a NFS-e.
4. Clique em validar XML.
5. Confira erros e avisos.
6. Ative `NFSE_SEND_ENABLED=true` somente depois do preview estar correto.
