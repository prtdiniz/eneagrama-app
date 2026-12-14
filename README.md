# App Eneagrama

Teste de Eneagrama com relatório gratuito e relatório completo pago, escrito por IA, para pessoas (B2C) e para empresas e escolas (B2B).

- **B2C:** a pessoa faz o teste, recebe o relatório gratuito e desbloqueia o completo por **R$ 29,90** (Pix ou cartão, via Stripe).
- **B2B:** a instituição compra créditos antecipados por faixa de volume e convida as pessoas por link. Cada teste concluído consome 1 crédito e libera o completo. O gestor vê só dados agregados (mínimo de 5 pessoas).

## Tecnologia

| Parte | Ferramenta |
|---|---|
| App (telas e API) | Next.js 16 em modo `standalone`, rodando com Node 22 na VPS |
| Banco | MySQL 8+ ou MariaDB 10.6+ (`db/schema.sql`) |
| Login | Próprio, sem senha: sessão anônima ao começar o teste e link de acesso por e-mail (SMTP) |
| Relatórios | API da Anthropic, modelo `claude-opus-5-5`, só no servidor |
| Pagamentos | Stripe Checkout (Pix, cartão; boleto para créditos B2B) com webhook |
| Endereço | https://eneagrama.nasafa.com.br (Nginx ou Apache como proxy, SSL pelo Let's Encrypt) |

## Onde está cada coisa

| Arquivo | O que faz |
|---|---|
| `src/lib/data.json` | Questionário v2 (92 itens Likert, 36 pares, banco de desempate) e base de conteúdo aprovada |
| `src/lib/scoring.ts` | Cálculo do resultado, réplica exata da planilha `Questionario_Eneagrama_v2.xlsx` |
| `src/lib/relatorio.ts` | Prompts, esquemas de saída, validação e texto-base de reserva |
| `src/lib/diagrama.ts` | Diagrama pessoal em SVG |
| `src/lib/precos.ts` | Preço B2C e faixas B2B (**as faixas são valores de exemplo**) |
| `src/lib/db.ts`, `db/schema.sql` | Conexão e tabelas do MySQL/MariaDB |
| `src/lib/auth.ts`, `src/lib/email.ts` | Sessões, links de acesso e envio de e-mail |
| `src/app/teste` | Cadastro, questionário, desempate |
| `src/app/resultado/[id]` | Diagrama, relatório, desbloqueio, salvar acesso, PDF (imprimir) |
| `src/app/instituicao` | Painel do gestor B2B |
| `src/app/admin` | Sua área: criar clientes B2B e ajustar créditos |
| `src/app/privacidade`, `src/app/termos` | **Rascunhos** para revisão jurídica |
| `deploy/` | systemd, Nginx, Apache e script de publicação |
| `scripts/limpeza.mjs` | Limpeza diária (testes abandonados, sessões e links vencidos) |

## Publicar na VPS (eneagrama.nasafa.com.br)

Comandos para Ubuntu/Debian com Nginx; os equivalentes para Apache estão em `deploy/apache-eneagrama.conf`. Leva cerca de 1 hora.

### 1. DNS
No painel onde o domínio nasafa.com.br é gerenciado, crie um registro **A** com nome `eneagrama` apontando para o IP da VPS (e **AAAA** se a VPS tiver IPv6). Confira com `dig +short eneagrama.nasafa.com.br`.

### 2. Banco de dados
No servidor MySQL/MariaDB que já está no ar:

```sql
CREATE DATABASE eneagrama CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'eneagrama'@'localhost' IDENTIFIED BY 'UMA_SENHA_FORTE';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES ON eneagrama.* TO 'eneagrama'@'localhost';
FLUSH PRIVILEGES;
```

Se o banco estiver em outra máquina, troque `localhost` pelo IP da VPS do app e libere a porta 3306 só para esse IP.

### 3. Node.js e usuário do app
```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs git
sudo useradd --system --create-home --home-dir /opt/eneagrama --shell /bin/bash eneagrama
sudo -u eneagrama git clone https://github.com/prtdiniz/eneagrama-app.git /opt/eneagrama/fonte
sudo -u eneagrama mysql -u eneagrama -p eneagrama < /opt/eneagrama/fonte/db/schema.sql
echo 'eneagrama ALL=(root) NOPASSWD: /usr/bin/systemctl restart eneagrama' | sudo tee /etc/sudoers.d/eneagrama
```
O repositório é privado: para o `git clone`, crie uma *deploy key* (GitHub > repositório > Settings > Deploy keys) ou um token de leitura.

### 4. Configuração (senhas ficam só na VPS)
```bash
sudo mkdir -p /etc/eneagrama
sudo cp /opt/eneagrama/fonte/.env.example /etc/eneagrama/eneagrama.env
sudo nano /etc/eneagrama/eneagrama.env      # preencha banco, Anthropic, Stripe, SMTP, ADMIN_EMAILS
sudo chown root:eneagrama /etc/eneagrama/eneagrama.env && sudo chmod 640 /etc/eneagrama/eneagrama.env
```

### 5. Serviço e primeira publicação
```bash
sudo cp /opt/eneagrama/fonte/deploy/eneagrama.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable eneagrama
sudo -u eneagrama bash /opt/eneagrama/fonte/deploy/publicar.sh
```
Para publicar versões novas depois, rode só a última linha. Para voltar à versão anterior: `sudo ln -sfn "$(readlink /opt/eneagrama/anterior)" /opt/eneagrama/atual && sudo systemctl restart eneagrama`.

### 6. Nginx e SSL
```bash
sudo cp /opt/eneagrama/fonte/deploy/nginx-eneagrama.conf /etc/nginx/sites-available/eneagrama.nasafa.com.br
sudo ln -s ../sites-available/eneagrama.nasafa.com.br /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d eneagrama.nasafa.com.br
```
Isso não mexe no site nasafa.com.br: é um bloco separado, só para o subdomínio.

### 7. Limpeza diária
```bash
echo '30 3 * * * eneagrama cd /opt/eneagrama/fonte && /usr/bin/node --env-file=/etc/eneagrama/eneagrama.env scripts/limpeza.mjs >> /opt/eneagrama/limpeza.log 2>&1' | sudo tee /etc/cron.d/eneagrama
```

### 8. Contas externas
- **Anthropic:** em [console.anthropic.com](https://console.anthropic.com), adicione créditos e gere a API key. Custo estimado: US$ 0,07 por relatório gratuito e US$ 0,20 por completo.
- **Stripe:** ative a conta com o CNPJ, ative **Pix** (e **Boleto**) em *Settings > Payment methods*, e crie o webhook `https://eneagrama.nasafa.com.br/api/webhooks/stripe` com os eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` e `checkout.session.expired`. Comece com as chaves de teste.
- **E-mail (SMTP):** use o e-mail do domínio ou um serviço como Resend ou Brevo. Configure SPF e DKIM do remetente no DNS para os links não caírem no spam.

### 9. Primeiro cliente B2B (piloto)
1. Entre em `https://eneagrama.nasafa.com.br/entrar` com o e-mail de `ADMIN_EMAILS` e abra `/admin`.
2. Crie a instituição com o e-mail do gestor e os créditos do piloto.
3. O gestor entra em `/entrar` com o e-mail dele e abre **Instituições**: lá estão o link de convite, os créditos e o painel do grupo.

### Backup
O banco tem os resultados e pagamentos. Inclua `eneagrama` na rotina de backup do servidor, por exemplo:
`mysqldump --single-transaction eneagrama | gzip > /backup/eneagrama-$(date +%F).sql.gz`

## Desenvolvimento local

```bash
npm install
docker run -d --name mariadb -e MARIADB_ROOT_PASSWORD=raiz -e MARIADB_DATABASE=eneagrama -e MARIADB_USER=eneagrama -e MARIADB_PASSWORD=teste -p 3306:3306 mariadb:10.11
docker exec -i mariadb mariadb -ueneagrama -pteste eneagrama < db/schema.sql
cp .env.example .env.local    # DATABASE_URL=mysql://eneagrama:teste@127.0.0.1:3306/eneagrama ; SITE_URL=http://localhost:3000
npm run dev
```

Sem `SMTP_URL`, os links de acesso aparecem no log do app.

Testes:

```bash
npm test                                                         # cálculo contra a planilha
npm run build && cp -r .next/static .next/standalone/.next/
PORT=3000 node --env-file=.env.local .next/standalone/server.js > /tmp/app.log 2>&1 &
node --env-file=.env.local scripts/e2e.mjs /tmp/app.log          # fluxo completo B2C, login e B2B
```

Para testar o webhook localmente, use a [Stripe CLI](https://docs.stripe.com/stripe-cli): `stripe listen --forward-to localhost:3000/api/webhooks/stripe`.

## Regras do produto que o código garante

- O tipo é calculado no servidor; o navegador só envia respostas.
- Desempate (7 perguntas) quando a diferença entre o 1º e o 2º tipo é menor que 10 pontos.
- A IA só usa a base de conteúdo aprovada; o relatório passa por validação (palavras bloqueadas, número de itens, tamanho). Se falhar duas vezes, entra o texto-base.
- Sem recomendação de profissões, sem temas clínicos, de infância ou família.
- Menores de 18 anos só pelo canal escola (com código).
- Aviso fixo: o resultado não deve ser usado para selecionar, promover, avaliar ou desligar pessoas.
- A pessoa pode excluir a conta e todos os dados em **Minha conta**.
- Sessões e links de acesso: no banco ficam só os hashes; link vale 30 minutos, uso único, até 5 por hora por e-mail.

## Pendências antes de vender

- [ ] Revisão jurídica de `privacidade` e `termos` (razão social, encarregado de dados, política de reembolso).
- [ ] Confirmar as faixas de preço B2B em `src/lib/precos.ts`.
- [ ] Primeiro teste com IA real (a geração foi testada com o texto-base, sem chave da Anthropic).
