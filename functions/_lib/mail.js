// Envío de mails de aviso con Resend (https://resend.com).
// Variables en Cloudflare Pages (Settings → Variables and Secrets):
//   RESEND_API_KEY  → la API key de Resend (secreta, la carga la dueña)
//   AVISO_EMAIL     → opcional; a dónde llegan los avisos (por defecto perfumeriaff@gmail.com)
//   AVISO_FROM      → opcional; remitente. Sin dominio verificado en Resend se usa onboarding@resend.dev
export const esc = (x) => String(x ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const pesos = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("es-AR");

export async function enviarMail(env, asunto, html) {
  if (!env.RESEND_API_KEY) return { ok: false, error: "Falta RESEND_API_KEY" };
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Authorization": "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.AVISO_FROM || "FF Perfumería <onboarding@resend.dev>",
      to: [env.AVISO_EMAIL || "perfumeriaff@gmail.com"],
      subject: asunto,
      html,
    }),
  });
  return { ok: r.ok, status: r.status, error: r.ok ? undefined : (await r.text()).slice(0, 300) };
}

// Plantilla simple: título + filas [etiqueta, valor] + tabla de productos
export function plantilla({ titulo, estado, color, filas, productos, total, link }) {
  const fila = ([k, v]) => v ? `<tr><td style="padding:6px 0;color:#6f675c;font-size:13px;width:150px;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;font-size:14px">${v}</td></tr>` : "";
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1a1816">
  <p style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#8a6a3c;margin:0 0 6px">FF Perfumería · Nueva venta</p>
  <h2 style="font-weight:400;margin:0 0 12px">${esc(titulo)}</h2>
  <p style="display:inline-block;background:${color};color:#fff;padding:6px 12px;font-size:13px;font-weight:bold;margin:0 0 18px">${esc(estado)}</p>
  <table style="width:100%;border-collapse:collapse;margin-bottom:16px">
    ${(productos || []).map(([n, q, pr]) => `<tr><td style="padding:8px 0;border-bottom:1px solid #e2d8c8;font-size:14px">${q} × ${esc(n)}</td><td style="padding:8px 0;border-bottom:1px solid #e2d8c8;text-align:right;font-size:14px">${pesos(pr * q)}</td></tr>`).join("")}
    <tr><td style="padding:10px 0;font-weight:bold">Total</td><td style="padding:10px 0;text-align:right;font-weight:bold;font-size:16px">${pesos(total)}</td></tr>
  </table>
  <table style="width:100%;border-collapse:collapse">${filas.map(fila).join("")}</table>
  ${link ? `<p style="margin-top:20px"><a href="${esc(link)}" style="color:#8a6a3c">Ver la orden en la página →</a></p>` : ""}
  </div>`;
}
