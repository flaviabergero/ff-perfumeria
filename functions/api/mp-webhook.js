// POST /api/mp-webhook — Mercado Pago avisa acá de cada pago (notification_url de la preferencia).
// Se consulta el pago directo a Mercado Pago con el token (así nadie puede falsear un aviso)
// y, si está APROBADO, se manda un mail a la dueña con el detalle.
import { enviarMail, plantilla, esc } from "../_lib/mail.js";

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  let body = {}; try { body = await request.json(); } catch {}
  const tipo = body.type || body.topic || url.searchParams.get("type") || url.searchParams.get("topic");
  const id = String((body.data && body.data.id) || url.searchParams.get("data.id") || url.searchParams.get("id") || "").replace(/\D/g, "");
  if (tipo !== "payment" || !id || !env.MP_ACCESS_TOKEN) return new Response("ok");

  const r = await fetch("https://api.mercadopago.com/v1/payments/" + id, { headers: { Authorization: "Bearer " + env.MP_ACCESS_TOKEN } });
  if (!r.ok) return new Response("ok");
  const p = await r.json();
  if (p.status !== "approved") return new Response("ok");

  const m = p.metadata || {};
  const items = ((p.additional_info || {}).items || []).map((it) => [it.title, Number(it.quantity) || 1, Number(it.unit_price) || 0]);
  const transf = /-TR$/.test(p.external_reference || "");
  const medio = { account_money: "Dinero en cuenta", credit_card: "Tarjeta de crédito", debit_card: "Tarjeta de débito", bank_transfer: "Transferencia", ticket: "Efectivo" }[p.payment_type_id] || p.payment_type_id;
  const vm = /villa/i.test(m.correo || "");
  const tel = String(m.telefono || "").replace(/\D/g, "");
  const html = plantilla({
    titulo: `Venta ${p.external_reference || ""} — pagada con Mercado Pago`,
    estado: "PAGO APROBADO — ya podés prepararlo",
    color: "#2f855a",
    productos: items, total: p.transaction_amount,
    filas: [
      ["Pago", `${esc(medio)}${p.installments > 1 ? ` en ${p.installments} cuotas` : ""}${transf ? " (precio transferencia)" : ""}`],
      ["N° de operación", `<a href="https://www.mercadopago.com.ar/activities/1?q=${id}">${id}</a>`],
      ["Te queda neto", p.transaction_details && p.transaction_details.net_received_amount ? "$" + Math.round(p.transaction_details.net_received_amount).toLocaleString("es-AR") : ""],
      ["Cliente", esc(m.cliente || [p.payer?.first_name, p.payer?.last_name].filter(Boolean).join(" "))],
      ["DNI", esc(m.dni || p.payer?.identification?.number)],
      ["Teléfono", tel ? `<a href="https://wa.me/${tel.startsWith("54") ? tel : "549" + tel}">${esc(m.telefono)}</a>` : ""],
      ["Email", esc(m.email || p.payer?.email)],
      ["Envío", vm ? "Entrega en <b>Villa María</b> (coordinar por WhatsApp)" : `Correo Argentino — retira en <b>${esc(m.sucursal)}</b><br>${esc(m.localidad)}, ${esc(m.provincia)}`],
      ["Fecha", new Date(p.date_approved || Date.now()).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", hour12: false, dateStyle: "short", timeStyle: "short" })],
    ],
  });
  await enviarMail(env, `🟢 Venta pagada ${p.external_reference || id} — $${Math.round(p.transaction_amount).toLocaleString("es-AR")}`, html);
  return new Response("ok");
}
