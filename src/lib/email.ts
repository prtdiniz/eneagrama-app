import nodemailer from "nodemailer";

/**
 * Envia o link de acesso. Na Hostinger: SMTP_HOST=smtp.hostinger.com, SMTP_PORT=465,
 * SMTP_USER=admin@nasafa.com.br e SMTP_PASS=senha da caixa de e-mail.
 * Sem SMTP_HOST (desenvolvimento), o link só aparece no log.
 */
export async function enviarLinkAcesso(para: string, link: string) {
  const texto = `Olá!\n\nUse o link abaixo para acessar seus resultados do Eneagrama. Ele vale por 30 minutos e só pode ser usado uma vez.\n\n${link}\n\nSe você não pediu este e-mail, pode ignorá-lo.`;
  if (!process.env.SMTP_HOST) {
    console.log(`[email] (sem SMTP) para ${para}: ${link}`);
    return;
  }
  const porta = Number(process.env.SMTP_PORT ?? 465);
  const t = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: porta, secure: porta === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await t.sendMail({
    from: process.env.SMTP_FROM ?? `Eneagrama <${process.env.SMTP_USER}>`,
    to: para, subject: "Seu link de acesso ao Eneagrama", text: texto,
    html: `<p>Olá!</p><p>Use o botão abaixo para acessar seus resultados do Eneagrama. O link vale por 30 minutos e só pode ser usado uma vez.</p>
<p><a href="${link}" style="background:#1F3A5F;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;display:inline-block">Acessar meus resultados</a></p>
<p style="color:#666;font-size:13px">Se você não pediu este e-mail, pode ignorá-lo.</p>`,
  });
}
