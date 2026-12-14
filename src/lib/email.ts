import nodemailer from "nodemailer";

/** Envia o link de acesso. Sem SMTP_URL configurado (desenvolvimento), só registra no log. */
export async function enviarLinkAcesso(para: string, link: string) {
  const assunto = "Seu link de acesso ao Eneagrama";
  const texto = `Olá!\n\nUse o link abaixo para acessar seus resultados do Eneagrama. Ele vale por 30 minutos e só pode ser usado uma vez.\n\n${link}\n\nSe você não pediu este e-mail, pode ignorá-lo.`;
  if (!process.env.SMTP_URL) {
    console.log(`[email] (sem SMTP) para ${para}: ${link}`);
    return;
  }
  const t = nodemailer.createTransport(process.env.SMTP_URL);
  await t.sendMail({
    from: process.env.SMTP_FROM ?? "Eneagrama <nao-responda@nasafa.com.br>",
    to: para, subject: assunto, text: texto,
    html: `<p>Olá!</p><p>Use o botão abaixo para acessar seus resultados do Eneagrama. O link vale por 30 minutos e só pode ser usado uma vez.</p>
<p><a href="${link}" style="background:#1F3A5F;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;display:inline-block">Acessar meus resultados</a></p>
<p style="color:#666;font-size:13px">Se você não pediu este e-mail, pode ignorá-lo.</p>`,
  });
}
