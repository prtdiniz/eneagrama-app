/**
 * Motor de relatório (Etapa 2): prompts, esquemas de saída, validação e texto-base de reserva.
 * Princípio: a IA personaliza, não inventa. Ela só usa o bloco <conteudo> montado aqui a partir da base aprovada.
 */
import Anthropic from "@anthropic-ai/sdk";
import { BASE, nomeTipo } from "./questionario.ts";
import type { Resultado } from "./scoring.ts";

export const MODELO = "claude-opus-5-5";

export const AVISO_USO =
  "Este relatório é uma ferramenta de autoconhecimento e desenvolvimento. Ele descreve tendências de comportamento e motivação, não define quem você é nem o que você pode se tornar. Não é um diagnóstico psicológico e não deve ser usado, por você ou por qualquer instituição, para selecionar, promover, avaliar ou desligar pessoas.";

export const SISTEMA = `Você escreve relatórios de autoconhecimento baseados no Eneagrama para uma plataforma usada por escolas e empresas no Brasil.

Seu papel é transformar um resultado já calculado e uma base de conteúdo já aprovada em um relatório pessoal, claro e útil. Você não decide o tipo da pessoa e não acrescenta teoria que não esteja na base de conteúdo.

Como escrever:
- Português do Brasil, segunda pessoa ("você"), tom acolhedor, direto e profissional.
- Ajuste a linguagem à faixa etária: para adolescentes, frases curtas, exemplos de escola, amizade e família; para adultos, exemplos de trabalho, liderança e equipe, conforme o contexto e o papel informados.
- Cada ponto forte, desafio ou prática deve ter um exemplo concreto do dia a dia da pessoa, coerente com o contexto e o papel informados. Prefira situações comuns a casos dramáticos.
- Se houver um objetivo declarado, conecte a ele a seção de primeiro passo (gratuito) ou o plano de 30 dias (completo).
- Use o primeiro nome da pessoa no máximo três vezes no relatório.
- Concorde adjetivos e particípios com o campo "tratamento". Se for "neutro" ou estiver ausente, escreva de forma neutra em gênero (por exemplo, "você tende a ser uma pessoa reservada" em vez de "você é reservado").

Limites que você sempre respeita:
- O Eneagrama descreve tendências, não destinos. Use "tende a", "costuma", "pode". Nunca diga que a pessoa "é" incapaz de algo, nem recomende ou desaconselhe profissões, cargos, cursos ou contratações.
- Não faça afirmações clínicas, diagnósticos, nem fale de transtornos, traumas, infância ou família.
- Não especule sobre religião, saúde, sexualidade, política ou qualquer dado sensível.
- Na faixa de integração "Em atenção", fale de sobrecarga e de cuidado consigo com delicadeza, sem alarmar, e mencione que conversar com um profissional de confiança pode ajudar.
- Quando houve desempate, explique em uma frase que perguntas extras compararam as motivações dos dois tipos candidatos e o que elas confirmaram.
- Ao falar das setas, use os termos "ponto fortalecedor (seta de crescimento)" e "ponto enfraquecedor (seta de estresse)" e cite a pontuação da pessoa em cada um.
- Quando a confiança do resultado for "Moderada" ou "Baixa", apresente o tipo principal e o segundo tipo como hipóteses a explorar e convide a pessoa a ler os dois e perceber qual descreve melhor suas motivações.
- Use somente as informações do bloco <conteudo>. Se algo não estiver lá, não invente.
- Responda somente no formato JSON pedido, sem texto fora dele.`;

export type Pessoa = { nome: string; tratamento: string; faixa: string; contexto: string; papel?: string; objetivo?: string };
export type Versao = "gratuito" | "completo";

const txt = { type: "string" } as const;
const obj = (props: Record<string, unknown>) => ({ type: "object", properties: props, required: Object.keys(props), additionalProperties: false });
const arr = (items: unknown) => ({ type: "array", items });
const itemEx = obj({ titulo: txt, exemplo: txt });

export const ESQUEMAS: Record<Versao, Record<string, unknown>> = {
  gratuito: obj({
    frase: txt, tipo: txt, confianca: txt, centro: txt,
    pontos_fortes: arr(itemEx), vida_profissional: txt, vida_pessoal: txt, primeiro_passo: txt,
  }),
  completo: obj({
    desafios: arr(itemEx), asa: txt, subtipo: txt, perfil_nove_tipos: txt, integracao: txt,
    crescimento: obj({ texto: txt, sinais: arr(txt) }),
    estresse: obj({ texto: txt, sinais: arr(txt) }),
    trabalho: obj({ contribui: txt, ambiente: txt, armadilhas: txt, lideranca: txt }),
    relacoes: txt, comunicacao: txt,
    plano: arr(obj({ semana: { type: "integer" }, foco: txt, praticas: arr(txt), reflexao: txt })),
  }),
};

const INSTRUCOES: Record<Versao, string> = {
  gratuito: `Seções e tamanhos:
- frase: 1 frase de abertura personalizada.
- tipo: 1 parágrafo (80 a 120 palavras) sobre o tipo principal, a motivação e o medo central.
- confianca: 1 parágrafo curto sobre o grau de confiança (e o desempate, se houve).
- centro: 1 parágrafo sobre o centro de inteligência.
- pontos_fortes: exatamente 5 itens, cada um com título curto e exemplo de 1 a 2 frases no contexto da pessoa.
- vida_profissional: 1 parágrafo sobre o tipo no trabalho ou na escola, conforme o contexto.
- vida_pessoal: 1 parágrafo sobre o tipo nas relações e na vida pessoal.
- primeiro_passo: 1 parágrafo com uma prática para começar já, ligada ao objetivo declarado se houver.`,
  completo: `Seções e tamanhos:
- desafios: exatamente 4 itens, cada um com título curto e "como isso aparece" no contexto da pessoa.
- asa: 1 a 2 parágrafos sobre como a asa modula o tipo (se equilibradas, explique as duas).
- subtipo: 1 a 2 parágrafos sobre o instinto dominante e a ordem dos instintos.
- perfil_nove_tipos: 1 parágrafo lendo os 3 tipos mais altos do diagrama.
- integracao: 1 parágrafo sobre a faixa de integração atual.
- crescimento: texto de 1 parágrafo sobre o ponto fortalecedor (seta de crescimento) e exatamente 4 sinais concretos.
- estresse: texto de 1 parágrafo sobre o ponto enfraquecedor (seta de estresse) e exatamente 3 sinais concretos.
- trabalho: contribui, ambiente (ideal), armadilhas, lideranca (liderar e ser liderado), cada um com 2 a 4 frases.
- relacoes: 1 parágrafo. comunicacao: 1 parágrafo sobre como os outros podem se comunicar com a pessoa.
- plano: exatamente 4 semanas (semana 1 a 4), cada uma com foco, 2 práticas e 1 pergunta de reflexão, ligadas ao objetivo declarado.`,
};

export function montarEntrada(pessoa: Pessoa, r: Resultado) {
  const t = String(r.tipo);
  const conteudo = {
    tipo: BASE.tipos[t],
    tipo_alternativo: { numero: r.alternativo, nome: nomeTipo(r.alternativo), essencia: BASE.tipos[String(r.alternativo)].essencia },
    asa: BASE.asas[`${r.tipo}w${r.asa}`],
    instinto_dominante: BASE.instintos[r.instintos[0].codigo],
    subtipo_nota: BASE.subtipo_nota,
    centro: BASE.centros[r.centro],
    faixa_integracao: BASE.faixas_integracao[r.faixa],
    ponto_fortalecedor: { numero: r.forte, nome: nomeTipo(r.forte), em_crescimento: BASE.tipos[t].em_crescimento },
    ponto_enfraquecedor: { numero: r.fraco, nome: nomeTipo(r.fraco), sob_estresse: BASE.tipos[t].sob_estresse },
  };
  const resultado = {
    tipo: r.tipo, nome_tipo: nomeTipo(r.tipo), confianca: r.confianca, tipo_alternativo: r.alternativo,
    desempate: r.precisaDesempate ? { aplicado: true, pontos_do_tipo: Math.max(r.desempate.p1, r.desempate.p2), de: 8 } : { aplicado: false },
    escores: Object.fromEntries(Object.entries(r.escores).map(([k, v]) => [k, Math.round(v)])),
    tres_mais_altos: [r.q1, r.q2, r.q3].map((n) => ({ tipo: n, nome: nomeTipo(n), escore: Math.round(r.escores[n]) })),
    asa: r.asaTexto, instintos_ordem: r.instintos.map((i) => i.nome), centro: r.centro,
    integracao: { escore: Math.round(r.integracao), faixa: r.faixa },
    ponto_fortalecedor: { tipo: r.forte, escore: Math.round(r.escores[r.forte]) },
    ponto_enfraquecedor: { tipo: r.fraco, escore: Math.round(r.escores[r.fraco]) },
  };
  return { pessoa: {
    primeiro_nome: pessoa.nome, tratamento: pessoa.tratamento, faixa_etaria: pessoa.faixa, contexto: pessoa.contexto,
    papel: pessoa.papel || "não informado", objetivo: pessoa.objetivo || "não informado",
  }, resultado, conteudo };
}

const BLOQUEADAS = ["transtorno", "diagnóstico", "diagnostico", "trauma", "infância", "infancia", "patolog", "você deve ser", "você deveria ser", "deveria trabalhar como", "profissão ideal", "profissões ideais"];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function validar(versao: Versao, o: any, r: Resultado): string[] {
  const erros: string[] = [];
  if (!o || typeof o !== "object") return ["sem JSON"];
  const texto = JSON.stringify(o).toLowerCase();
  for (const b of BLOQUEADAS) if (texto.includes(b)) erros.push(`palavra bloqueada: ${b}`);
  if (versao === "gratuito") {
    if (!Array.isArray(o.pontos_fortes) || o.pontos_fortes.length !== 5) erros.push("pontos_fortes != 5");
    if (!String(o.tipo || "").includes(nomeTipo(r.tipo)) && !String(o.tipo || "").includes(`${r.tipo}`)) erros.push("tipo não citado");
    if (texto.length < 2500) erros.push("curto demais");
  } else {
    if (!Array.isArray(o.desafios) || o.desafios.length !== 4) erros.push("desafios != 4");
    if (!Array.isArray(o.plano) || o.plano.length !== 4) erros.push("plano != 4 semanas");
    if (texto.length < 6000) erros.push("curto demais");
  }
  return erros;
}

/** Versão-padrão montada só com a base de conteúdo (usada se a IA falhar duas vezes). */
export function textoBase(versao: Versao, pessoa: Pessoa, r: Resultado) {
  const T = BASE.tipos[String(r.tipo)];
  const min = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);
  if (versao === "gratuito") return {
    frase: T.motivacao,
    tipo: `${T.essencia} O que move você: ${min(T.motivacao)} O que você tende a evitar: ${min(T.medo)}`,
    confianca: r.precisaDesempate
      ? `Seu resultado ficou próximo entre os tipos ${r.tipo} e ${r.alternativo}, e as perguntas extras compararam as motivações dos dois. Confiança: ${r.confianca.toLowerCase()}.`
      : "Suas respostas apontaram para este tipo com clareza.",
    centro: `${r.centro}: ${BASE.centros[r.centro]?.tema ?? ""}`,
    pontos_fortes: (T.pontos_fortes as string[]).map((x) => ({ titulo: x, exemplo: "" })),
    vida_profissional: pessoa.contexto === "escola" ? T.na_escola : T.no_trabalho,
    vida_pessoal: T.nas_relacoes,
    primeiro_passo: `${T.praticas[0]}.`,
  };
  const I = BASE.instintos[r.instintos[0].codigo];
  return {
    desafios: (T.desafios as string[]).map((x) => ({ titulo: x, exemplo: "" })),
    asa: BASE.asas[`${r.tipo}w${r.asa}`] ?? "",
    subtipo: `${I.nome}: ${I.foco} ${I.no_trabalho}`,
    perfil_nove_tipos: `Seus três escores mais altos: ${[r.q1, r.q2, r.q3].map((n) => `${n} (${Math.round(r.escores[n])})`).join(", ")}.`,
    integracao: BASE.faixas_integracao[r.faixa],
    crescimento: { texto: T.em_crescimento, sinais: [] },
    estresse: { texto: T.sob_estresse, sinais: [] },
    trabalho: { contribui: T.no_trabalho, ambiente: "", armadilhas: (T.desafios as string[]).join("; ") + ".", lideranca: "" },
    relacoes: T.nas_relacoes, comunicacao: T.comunicacao,
    plano: (T.praticas as string[]).map((p, i) => ({ semana: i + 1, foco: p, praticas: [p], reflexao: "O que mudou quando pratiquei isso?" })),
  };
}

export async function gerarRelatorio(versao: Versao, pessoa: Pessoa, r: Resultado): Promise<{ conteudo: unknown; origem: "ia" | "base"; erros: string[] }> {
  const entrada = montarEntrada(pessoa, r);
  const usuario = `<versao>${versao}</versao>
<pessoa>${JSON.stringify(entrada.pessoa)}</pessoa>
<resultado>${JSON.stringify(entrada.resultado)}</resultado>
<conteudo>${JSON.stringify(entrada.conteudo)}</conteudo>

Escreva o relatório ${versao} seguindo as seções e os limites de tamanho abaixo.
${INSTRUCOES[versao]}`;
  const erros: string[] = [];
  if (!process.env.ANTHROPIC_API_KEY) return { conteudo: textoBase(versao, pessoa, r), origem: "base", erros: ["sem ANTHROPIC_API_KEY"] };
  const client = new Anthropic();
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    try {
      const stream = client.beta.messages.stream({
        model: MODELO,
        max_tokens: versao === "gratuito" ? 6000 : 14000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: [{ type: "text", text: SISTEMA, cache_control: { type: "ephemeral" } }],
        output_config: { effort: "medium", format: { type: "json_schema", schema: ESQUEMAS[versao] } },
        messages: [{ role: "user", content: usuario }],
      });
      const msg = await stream.finalMessage();
      if (msg.stop_reason === "refusal" || msg.stop_reason === "max_tokens") { erros.push(`stop_reason ${msg.stop_reason}`); continue; }
      const bloco = msg.content.find((b) => b.type === "text");
      const o = bloco && bloco.type === "text" ? JSON.parse(bloco.text) : null;
      const e = validar(versao, o, r);
      if (!e.length) return { conteudo: o, origem: "ia", erros };
      erros.push(...e);
    } catch (e) {
      erros.push(String((e as Error).message ?? e).slice(0, 300));
    }
  }
  return { conteudo: textoBase(versao, pessoa, r), origem: "base", erros };
}
