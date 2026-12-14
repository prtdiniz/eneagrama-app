export const metadata = { title: "Política de privacidade | Eneagrama" };

// RASCUNHO para revisão jurídica antes do lançamento.
export default function Privacidade() {
  return (
    <>
      <h1>Política de privacidade</h1>
      <p className="aviso small">Rascunho. Revisar com assessoria jurídica antes do lançamento.</p>
      <h2>Quem somos</h2>
      <p>Esta plataforma é operada por [RAZÃO SOCIAL], CNPJ 11.361.174/0001-04, no endereço eneagrama.nasafa.com.br. Contato do encarregado de dados: [e-mail].</p>
      <h2>Quais dados coletamos</h2>
      <ul>
        <li>Dados que você informa: primeiro nome, forma de tratamento, faixa etária, contexto (empresa, escola ou pessoal), papel e, se quiser, um objetivo de desenvolvimento.</li>
        <li>Suas respostas ao questionário e o resultado calculado.</li>
        <li>Seu e-mail, se você decidir salvar o acesso ou entrar com link.</li>
        <li>Dados de pagamento são tratados diretamente pelo Stripe. Não armazenamos números de cartão.</li>
      </ul>
      <h2>Para que usamos</h2>
      <p>Para calcular seu resultado, gerar seu relatório de autoconhecimento e dar acesso a ele. A base legal é o seu consentimento, dado ao iniciar o teste, e a execução do contrato quando você compra o relatório completo.</p>
      <h2>Inteligência artificial</h2>
      <p>O texto do relatório é escrito por um modelo de IA da Anthropic a partir do seu resultado e de uma base de conteúdo revisada. Enviamos ao modelo apenas o primeiro nome, os dados de contexto e o resultado. Não enviamos e-mail nem dados de pagamento.</p>
      <h2>Instituições (empresas e escolas)</h2>
      <p>Quando você faz o teste por convite de uma instituição, ela é a controladora dos dados e nós atuamos como operadora. A instituição vê apenas dados agregados do grupo (a partir de 5 pessoas), nunca o seu relatório individual. O resultado não deve ser usado para selecionar, promover, avaliar ou desligar pessoas.</p>
      <h2>Menores de idade</h2>
      <p>Pessoas de 14 a 17 anos só fazem o teste por meio da escola, que é responsável por obter a autorização dos pais ou responsáveis.</p>
      <h2>Com quem compartilhamos</h2>
      <p>Os dados ficam em servidor próprio. Provedores que participam da operação: Anthropic (geração do texto do relatório), Stripe (pagamentos) e o serviço de envio de e-mail [definir].</p>
      <h2>Seus direitos</h2>
      <p>Você pode acessar, corrigir e excluir seus dados a qualquer momento. A exclusão completa da conta está disponível em Minha conta.</p>
      <h2>Por quanto tempo guardamos</h2>
      <p>Enquanto sua conta existir. Testes iniciados e não concluídos são apagados após 90 dias.</p>
    </>
  );
}
