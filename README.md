# App Eneagrama

Teste de Eneagrama com relatório gratuito e relatório completo pago, escrito por IA, para pessoas (B2C) e para empresas e escolas (B2B).

- **B2C:** a pessoa faz o teste, recebe o relatório gratuito e desbloqueia o completo por **R$ 29,90** (Pix ou cartão, via Stripe).
- **B2B:** a instituição compra créditos antecipados por faixa de volume e convida as pessoas por link. Cada teste concluído consome 1 crédito e libera o completo. O gestor vê só dados agregados (mínimo de 5 pessoas).

## Tecnologia

| Parte | Ferramenta |
|---|---|
| App (telas e API) | Next.js 16, hospedado na Vercel |
| Banco, login e regras de acesso | Supabase (Postgres + Auth), região São Paulo |
| Relatórios | API da Anthropic, modelo `claude-opus-5-5`, só no servidor |
| Pagamentos | Stripe Checkout (Pix, cartão; boleto para créditos B2B) com webhook |

## Onde está cada coisa

| Arquivo | O que faz |
|---|---|
| `src/lib/data.json` | Questionário v2 (92 itens Likert, 36 pares, banco de desempate) e base de conteúdo aprovada |
| `src/lib/scoring.ts` | Cálculo do resultado, réplica exata da planilha `Questionario_Eneagrama_v2.xlsx` |
| `src/lib/relatorio.ts` | Prompts, esquemas de saída, validação e texto-base de reserva |
| `src/lib/diagrama.ts` | Diagrama pessoal em SVG |
| `src/lib/precos.ts` | Preço B2C e faixas B2B (**as faixas são valores de exemplo**) |
| `supabase/migrations/` | Tabelas, funções e regras de acesso (RLS) |
| `src/app/teste` | Cadastro, questionário, desempate |
| `src/app/resultado/[id]` | Diagrama, relatório, desbloqueio, salvar acesso, PDF (imprimir) |
| `src/app/instituicao` | Painel do gestor B2B |
| `src/app/admin` | Sua área: criar clientes B2B e ajustar créditos |
| `src/app/privacidade`, `src/app/termos` | **Rascunhos** para revisão jurídica |

## Publicar pela primeira vez

Faça nesta ordem. Leva cerca de 1 hora.

### 1. Supabase
1. Crie um projeto em [supabase.com](https://supabase.com), região **South America (São Paulo)**.
2. Em **SQL Editor**, cole e rode o conteúdo de `supabase/migrations/0001_init.sql`.
3. Em **Authentication > Sign In / Providers**, ative **Allow anonymous sign-ins** (a pessoa começa o teste sem cadastro) e mantenha **Email** ativo.
4. Em **Authentication > URL Configuration**, coloque `https://nasafa.com.br` em *Site URL* e `https://nasafa.com.br/auth/callback` em *Redirect URLs*.
5. Em **Authentication > Emails**, configure um SMTP próprio (por exemplo Resend) para os e-mails de acesso saírem com o seu domínio. O SMTP padrão do Supabase tem limite baixo de envio.
6. Anote em **Project Settings > API**: URL, chave `anon` e chave `service_role`.

### 2. Anthropic
1. Crie a conta em [console.anthropic.com](https://console.anthropic.com), adicione créditos e gere uma **API key**.
2. Custo estimado: cerca de US$ 0,07 por relatório gratuito e US$ 0,20 por completo.

### 3. Stripe
1. Ative a conta no Brasil com o CNPJ da empresa.
2. Em **Settings > Payment methods**, ative **Pix** (e **Boleto**, para créditos B2B).
3. Em **Developers > API keys**, copie a chave secreta.
4. Em **Developers > Webhooks**, crie um endpoint `https://nasafa.com.br/api/webhooks/stripe` com os eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` e `checkout.session.expired`. Copie o *signing secret*.
5. Comece em **modo de teste** (chaves `sk_test_...`) e troque para as chaves de produção quando o fluxo estiver validado.

### 4. Vercel
1. Em [vercel.com](https://vercel.com), importe o repositório `prtdiniz/eneagrama-app`.
2. Em **Settings > Environment Variables**, cadastre todas as variáveis de `.env.example`. Em `ADMIN_EMAILS`, coloque o seu e-mail.
3. Faça o deploy.
4. Em **Settings > Domains**, adicione `nasafa.com.br` e siga as instruções de DNS no seu registrador.

### 5. Primeiro cliente B2B (piloto)
1. Entre em `https://nasafa.com.br/entrar` com o e-mail de `ADMIN_EMAILS` e abra `/admin`.
2. Crie a instituição com o e-mail do gestor e os créditos do piloto.
3. O gestor entra em `/entrar` com o e-mail dele e abre **Instituições**: lá estão o link de convite, os créditos e o painel do grupo.

## Desenvolvimento local

```bash
npm install
cp .env.example .env.local        # preencha
npx supabase start                # Supabase local (precisa de Docker); aplica as migrações
npm run dev
```

Testes:

```bash
npm test                          # cálculo contra a planilha
npm run build && npm start        # em outro terminal
node scripts/e2e.mjs              # fluxo completo B2C e B2B contra o Supabase local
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

## Pendências antes de vender

- [ ] Revisão jurídica de `privacidade` e `termos` (razão social, encarregado de dados, política de reembolso).
- [ ] Confirmar as faixas de preço B2B em `src/lib/precos.ts`.
- [ ] Primeiro teste com IA real (a geração foi testada com o texto-base, sem chave da Anthropic).
- [ ] Rotina para apagar testes não concluídos após 90 dias (prometido na política de privacidade).
