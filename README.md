# App Eneagrama

Teste de Eneagrama com relatório gratuito e relatório completo pago, escrito por IA, para pessoas (B2C) e para empresas e escolas (B2B).

- **B2C:** a pessoa faz o teste, recebe o relatório gratuito e desbloqueia o completo por **R$ 29,90** (Pix ou cartão, via Stripe).
- **B2B:** a instituição compra créditos antecipados por faixa de volume e convida as pessoas por link. Cada teste concluído consome 1 crédito e libera o completo. O gestor vê só dados agregados (mínimo de 5 pessoas).

## Tecnologia

| Parte | Ferramenta |
|---|---|
| App (telas e API) | Next.js 16, publicado como **Node.js Web App** na Hostinger (hPanel) |
| Banco | MariaDB da própria hospedagem (testado na 12.3.4, a mesma da conta) ou MySQL 8+ (`db/schema.sql`) |
| Login | Próprio, sem senha: sessão anônima ao começar o teste e link de acesso por e-mail (SMTP da caixa admin@nasafa.com.br) |
| Relatórios | API da Anthropic, modelo `claude-opus-5-5`, gerados em segundo plano no servidor |
| Pagamentos | Stripe Checkout (Pix, cartão; boleto para créditos B2B) com webhook |
| Endereço | https://eneagrama.nasafa.com.br |

## Onde está cada coisa

| Arquivo | O que faz |
|---|---|
| `src/lib/data.json` | Questionário v2 (92 itens Likert, 36 pares, banco de desempate) e base de conteúdo aprovada |
| `src/lib/scoring.ts` | Cálculo do resultado, réplica exata da planilha `Questionario_Eneagrama_v2.xlsx` |
| `src/lib/relatorio.ts` | Prompts, esquemas de saída, validação e texto-base de reserva |
| `src/lib/diagrama.ts` | Diagrama pessoal em SVG |
| `src/lib/precos.ts` | Preço B2C e faixas B2B (**as faixas são valores de exemplo**) |
| `src/lib/db.ts`, `db/schema.sql` | Conexão e tabelas do MariaDB/MySQL |
| `src/lib/auth.ts`, `src/lib/email.ts` | Sessões, links de acesso e envio de e-mail |
| `src/app/teste` | Cadastro, questionário, desempate |
| `src/app/resultado/[id]` | Diagrama, relatório, desbloqueio, salvar acesso, PDF (imprimir) |
| `src/app/instituicao` | Painel do gestor B2B |
| `src/app/admin` | Sua área: criar clientes B2B e ajustar créditos |
| `src/app/api/tarefas/limpeza` | Limpeza diária, chamada pelo Cron Job |
| `src/app/privacidade`, `src/app/termos` | **Rascunhos** para revisão jurídica |

## Publicar na Hostinger (eneagrama.nasafa.com.br)

Leva cerca de 1 hora. Nada disso mexe no site nasafa.com.br que já está no ar: o app vira um site separado, no subdomínio.

### 1. Banco de dados
1. No hPanel, abra o site **nasafa.com.br** > **Databases** > **Management** e crie um banco novo (ex.: `eneagrama`) com um usuário e senha próprios. A Hostinger acrescenta o prefixo da conta, ficando algo como `u123456789_eneagrama`.
2. Clique em **phpMyAdmin** ao lado do banco criado, vá em **Importar** e envie o arquivo `db/schema.sql` deste repositório. Devem aparecer 7 tabelas.

### 2. Criar o app Node.js no subdomínio
1. No hPanel: **Websites** > **Create site** (ou *Add website*) > **Web App / Node.js**.
2. Em domínio, escolha **subdomínio** e informe `eneagrama.nasafa.com.br`.
3. Em origem do código, escolha **Import Git repository**, autorize o GitHub e selecione `prtdiniz/eneagrama-app`, branch `main`. A cada novo push no `main`, a Hostinger publica sozinha.
4. Configurações de build:
   - **Framework:** Next.js
   - **Node.js:** 22.x
   - **Package manager:** npm
   - **Build command:** `build` (script `npm run build`)
   - **Output directory:** `.next`
5. Em **Environment variables**, cadastre as variáveis de `.env.example` com os valores reais:
   - `DATABASE_URL`: `mysql://USUARIO:SENHA@127.0.0.1:3306/BANCO` com os nomes completos (com prefixo). Use **127.0.0.1**, não `localhost`.
   - `SMTP_PASS`: a senha da caixa admin@nasafa.com.br (hPanel > Emails).
   - `CRON_SECRET`: um texto longo e aleatório.
   - `ADMIN_EMAILS`: admin@nasafa.com.br (ou o seu e-mail).
6. Faça o deploy. O SSL do subdomínio é emitido pela Hostinger; confira em **Security > SSL** se ficou ativo.

Se a senha do banco tiver caracteres especiais (`@`, `:`, `/`, `#`, `%`), troque-os na `DATABASE_URL` pelo código correspondente (`@` vira `%40`, por exemplo) ou crie uma senha só com letras e números.

### 3. Limpeza diária (Cron Job)
No site do app: **Advanced** > **Cron Jobs**, uma vez por dia, com o comando:

```
curl -s https://eneagrama.nasafa.com.br/api/tarefas/limpeza?chave=SUA_CRON_SECRET
```

### 4. Contas externas
- **Anthropic:** em [console.anthropic.com](https://console.anthropic.com), adicione créditos e gere a API key (`ANTHROPIC_API_KEY`). Custo estimado: US$ 0,07 por relatório gratuito e US$ 0,20 por completo.
- **Stripe:** ative a conta com o CNPJ; ative **Pix** (e **Boleto**) em *Settings > Payment methods*; crie o webhook `https://eneagrama.nasafa.com.br/api/webhooks/stripe` com os eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` e `checkout.session.expired`. Comece com as chaves de teste.
- **E-mail:** confira no DNS de nasafa.com.br se os registros SPF e DKIM da Hostinger estão ativos (hPanel > Emails > *Email configuration*), para os links não caírem no spam.

### 5. Primeiro cliente B2B (piloto)
1. Entre em `https://eneagrama.nasafa.com.br/entrar` com o e-mail de `ADMIN_EMAILS` e abra `/admin`.
2. Crie a instituição com o e-mail do gestor e os créditos do piloto.
3. O gestor entra em `/entrar` com o e-mail dele e abre **Instituições**: lá estão o link de convite, os créditos e o painel do grupo.

### Backup
O banco guarda resultados e pagamentos. Confira se o backup automático do plano está ativo (hPanel > **Files** > **Backups**) e, antes de mudanças grandes, exporte o banco pelo phpMyAdmin.

### Observações da hospedagem
- A Hostinger para o processo do app quando não há acesso por um tempo e o liga de novo no próximo acesso. O primeiro acesso depois de uma pausa pode demorar alguns segundos.
- O relatório por IA leva de 20 segundos a 2 minutos. Ele é gerado em segundo plano e a página consulta o andamento, então não depende do tempo limite do proxy da hospedagem.
- Se um dia o app migrar para uma VPS com acesso root, ele roda igual: `npm run build` e `node .next/standalone/server.js` atrás de Nginx ou Apache.

## Desenvolvimento local

```bash
npm install
docker run -d --name mariadb -e MARIADB_ROOT_PASSWORD=raiz -e MARIADB_DATABASE=eneagrama -e MARIADB_USER=eneagrama -e MARIADB_PASSWORD=teste -p 3306:3306 mariadb:12.3
docker exec -i mariadb mariadb -ueneagrama -pteste eneagrama < db/schema.sql
cp .env.example .env.local    # DATABASE_URL=mysql://eneagrama:teste@127.0.0.1:3306/eneagrama ; SITE_URL=http://localhost:3000
npm run dev
```

Sem `SMTP_HOST`, os links de acesso aparecem no log do app.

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
