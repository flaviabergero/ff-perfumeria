// POST /api/orden — la página avisa que se creó un pedido por transferencia.
// Manda un mail a la dueña con todo el detalle (queda pendiente de comprobante).
import { enviarMail, plantilla, esc } from "../_lib/mail.js";

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
const txt = (x, n = 200) => String(x ?? "").slice(0, n);

export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch { return json({ error: "inválido" }, 400); }
  const o = b && b.o;
  if (!o || !/^FF-[A-Z0-9]{4,10}$/.test(o.n || "") || !Array.isArray(o.i) || !o.i.length || o.i.length > 30) return json({ error: "inválido" }, 400);
  const link = txt(b.link, 3000);
  const okLink = /^https:\/\/(www\.)?ffperfumeria\.(com\.ar|pages\.dev)\/[^\s]*#orden=/.test(link) ? link : "";
  const c = o.c || {};
  const productos = o.i.map(([n, mc, q, pr]) => [`${txt(n, 80)} (${txt(mc, 40)})`, Math.max(1, Math.min(10, parseInt(q) || 1)), Number(pr) || 0]);
  const envio = c.vm ? "Entrega en <b>Villa María</b> (coordinar por WhatsApp)"
    : `Correo Argentino — retira en <b>${esc(txt(c.suc))}</b><br>${esc(txt(c.loc, 80))}, ${esc(txt(c.prov, 60))}`;
  const tel = txt(c.tel, 30).replace(/\D/g, "");
  const html = plantilla({
    titulo: `Pedido ${o.n} por transferencia`,
    estado: "PENDIENTE — verificá que llegue la transferencia",
    color: "#b7791f",
    productos, total: o.t,
    filas: [
      ["Pago", "Transferencia (20% off) a alias ffperfumeria"],
      ["Cliente", esc(txt(c.nom, 80))],
      ["DNI", esc(txt(c.dni, 20))],
      ["Teléfono", tel ? `<a href="https://wa.me/${tel.startsWith("54") ? tel : "549" + tel}">${esc(txt(c.tel, 30))}</a>` : ""],
      ["Email", esc(txt(c.mail, 100))],
      ["Envío", envio],
      ["Fecha", new Date(Number(o.f) || Date.now()).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", hour12: false, dateStyle: "short", timeStyle: "short" })],
      ["Reserva", "4 horas desde el pedido"],
    ],
    link: okLink,
  });
  const r = await enviarMail(env, `🟡 Pedido ${o.n} por transferencia — ${c.nom ? txt(c.nom, 40) : "cliente"}`, html);
  return json({ ok: r.ok }, r.ok ? 200 : 502);
}
