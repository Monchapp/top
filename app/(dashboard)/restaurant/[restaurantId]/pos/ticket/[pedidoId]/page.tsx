"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

// ─── Types ────────────────────────────────────────────────────────────────────

type Canal = "MESA" | "DELIVERY" | "TOGO";

interface Extra { nombre: string; precio: string }
interface TicketItem {
  id: string;
  nombre: string;
  cantidad: number;
  precio: string;
  subtotal: string;
  notas?: string | null;
  extras: Extra[];
}
interface EstadoLog {
  id: string;
  estado: string;
  timestamp: string;
}

interface TicketPedido {
  id: string;
  folio: number;
  canal: Canal;
  estado: string;
  table?: { number: number; zone?: string | null } | null;
  cliente?: { nombre: string; telefono: string; direccion?: string | null } | null;
  repartidor?: { nombre: string } | null;
  zona?: { nombre: string } | null;
  subtotal: string;
  descuento: string;
  impuesto: string;
  total: string;
  metodoPago?: string | null;
  montoPagado?: string | null;
  cambio?: string | null;
  montoEfectivo?: string | null;
  montoTarjeta?: string | null;
  montoSinpe?: string | null;
  comprobante?: string | null;
  comprobanteTarjeta?: string | null;
  comprobanteSinpe?: string | null;
  notas?: string | null;
  items: TicketItem[];
  createdAt: string;
  estadoLog: EstadoLog[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const CANAL_LABEL: Record<Canal, string> = {
  MESA:     "Consumo en salón",
  DELIVERY: "Delivery a domicilio",
  TOGO:     "Para llevar",
};

const METODO_LABEL: Record<string, string> = {
  EFECTIVO:  "Efectivo",
  TARJETA:   "Tarjeta",
  SINPE:     "SINPE Móvil",
  MIXTO:     "Pago mixto",
};

const ESTADO_LABEL: Record<string, string> = {
  RECIBIDO:     "Orden recibida",
  EN_COCINA:    "En preparación",
  LISTO_BARRA:  "Empacando",
  EN_CAMINO:    "En camino",
  SERVIDO:      "Servida",
  CUENTA_PEDIDA:"Cuenta pedida",
  ENTREGADO:    "Entregado",
  PAGADO:       "Pagado",
  CANCELADO:    "Cancelado",
};

const ESTADO_COLOR: Record<string, string> = {
  PAGADO:    "bg-green-900/40 text-green-400 border-green-800",
  CANCELADO: "bg-red-900/40 text-red-400 border-red-800",
  RECIBIDO:  "bg-amber-900/40 text-amber-400 border-amber-800",
};

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("es-CR", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
}
function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("es-CR", {
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true,
  });
}
function fmtMoney(val: string | number) {
  return `₡${parseFloat(String(val)).toLocaleString("es-CR", { minimumFractionDigits: 0 })}`;
}

// Time spent between two timestamps
function timeBetween(from: string, to?: string | null): string {
  const ms = (to ? new Date(to) : new Date()).getTime() - new Date(from).getTime();
  const m  = Math.floor(ms / 60000);
  const s  = Math.floor((ms % 60000) / 1000);
  return m === 0 ? `${s}s` : `${m}m ${s}s`;
}

// ─── Timeline component ───────────────────────────────────────────────────────

const ESTADO_EMOJI: Record<string, string> = {
  RECIBIDO:      "🧾",
  EN_COCINA:     "🔥",
  LISTO_BARRA:   "📦",
  EN_CAMINO:     "🛵",
  SERVIDO:       "🍽️",
  CUENTA_PEDIDA: "💳",
  ENTREGADO:     "✅",
  PAGADO:        "💰",
  CANCELADO:     "❌",
};

function Timeline({ pedido }: { pedido: TicketPedido }) {
  const logs = pedido.estadoLog ?? [];

  if (logs.length === 0) {
    return <p className="text-gray-600 text-sm">Sin historial de estados registrado.</p>;
  }

  return (
    <div className="space-y-0">
      {logs.map((entry, i) => {
        const prev = logs[i - 1];
        const emoji = ESTADO_EMOJI[entry.estado] ?? "•";
        return (
          <div key={entry.id} className="flex gap-3 items-start">
            {/* Dot + line */}
            <div className="flex flex-col items-center shrink-0" style={{ width: 20 }}>
              <div className="w-3 h-3 rounded-full border-2 mt-0.5 shrink-0 bg-orange-500 border-orange-400" />
              {i < logs.length - 1 && (
                <div className="w-0.5 flex-1 min-h-[20px] mt-0.5 bg-orange-800" />
              )}
            </div>
            {/* Content */}
            <div className="pb-3">
              <p className="text-sm font-medium text-white">
                {emoji} {ESTADO_LABEL[entry.estado] ?? entry.estado}
              </p>
              <p className="text-xs text-gray-500 tabular-nums">{fmtTime(entry.timestamp)}</p>
              {prev && (
                <p className="text-xs text-gray-600">
                  +{timeBetween(prev.timestamp, entry.timestamp)} desde el paso anterior
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function TicketPage() {
  const { restaurantId, pedidoId } = useParams<{ restaurantId: string; pedidoId: string }>();
  const router = useRouter();

  const [pedido, setPedido]     = useState<TicketPedido | null>(null);
  const [loading, setLoading]   = useState(true);
  const [notFound, setNotFound] = useState(false);

  const fetchPedido = useCallback(async () => {
    const res = await fetch(`/api/restaurants/${restaurantId}/pedidos/${pedidoId}`);
    if (res.status === 404) { setNotFound(true); setLoading(false); return; }
    if (res.ok) setPedido(await res.json());
    setLoading(false);
  }, [restaurantId, pedidoId]);

  useEffect(() => { fetchPedido(); }, [fetchPedido]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="text-4xl animate-bounce">🧾</div>
          <p className="text-gray-500 text-sm">Cargando ticket...</p>
        </div>
      </div>
    );
  }

  if (notFound || !pedido) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
        <div className="text-center space-y-4">
          <p className="text-gray-400 text-lg">Pedido no encontrado</p>
          <Link href={`/restaurant/${restaurantId}/pos`} className="text-orange-400 text-sm hover:underline">
            ← Volver al panel
          </Link>
        </div>
      </div>
    );
  }

  const estadoStyle = ESTADO_COLOR[pedido.estado] ?? "bg-gray-800 text-gray-300 border-gray-700";

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Nav bar */}
      <div className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center gap-3 no-print">
        <button onClick={() => router.back()} className="text-gray-500 hover:text-white text-sm transition-colors">
          ← Volver
        </button>
        <span className="text-gray-600">|</span>
        <Link
          href={`/restaurant/${restaurantId}/pos`}
          className="text-gray-500 hover:text-white text-sm transition-colors"
        >
          Panel de órdenes
        </Link>
        <div className="flex-1" />
        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm font-medium transition-colors"
        >
          🖨️ Imprimir
        </button>
        <Link
          href={`/restaurant/${restaurantId}/pos/nueva`}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-bold transition-colors"
        >
          + Nueva Orden
        </Link>
      </div>

      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {/* ── Ticket principal (imprimible) ── */}
        <div
          id="ticket-print"
          className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-xl print:bg-white print:border-0 print:shadow-none print:rounded-none"
        >
          {/* Header del ticket */}
          <div className="px-6 py-5 text-center border-b border-gray-800 print:border-gray-200">
            <p className="text-gray-500 text-xs font-semibold uppercase tracking-widest mb-1 print:text-gray-400">
              Ticket de Orden
            </p>
            {/* Folio — número prominente */}
            <p className="text-white text-5xl font-black tabular-nums print:text-gray-900">
              #{String(pedido.folio).padStart(4, "0")}
            </p>
            {/* Estado */}
            <div className="flex justify-center mt-3">
              <span className={`px-3 py-1 rounded-full text-sm font-bold border ${estadoStyle}`}>
                {ESTADO_LABEL[pedido.estado] ?? pedido.estado}
              </span>
            </div>
          </div>

          {/* Fecha y hora — generados automáticamente, sin campo manual */}
          <div className="px-6 py-4 border-b border-gray-800 print:border-gray-200">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-500 text-xs mb-0.5">Fecha</p>
                <p className="text-white font-semibold print:text-gray-900">{fmtDate(pedido.createdAt)}</p>
              </div>
              <div>
                <p className="text-gray-500 text-xs mb-0.5">Hora de registro</p>
                <p className="text-white font-semibold tabular-nums print:text-gray-900">{fmtTime(pedido.createdAt)}</p>
              </div>
              <div>
                <p className="text-gray-500 text-xs mb-0.5">Tipo</p>
                <p className="text-white font-semibold print:text-gray-900">{CANAL_LABEL[pedido.canal]}</p>
              </div>
              {pedido.canal === "MESA" && pedido.table && (
                <div>
                  <p className="text-gray-500 text-xs mb-0.5">Mesa</p>
                  <p className="text-white font-semibold print:text-gray-900">
                    {pedido.table.number}{pedido.table.zone ? ` · ${pedido.table.zone}` : ""}
                  </p>
                </div>
              )}
              {pedido.cliente && (
                <div className="col-span-2">
                  <p className="text-gray-500 text-xs mb-0.5">Cliente</p>
                  <p className="text-white font-semibold print:text-gray-900">{pedido.cliente.nombre}</p>
                  {pedido.cliente.telefono && (
                    <p className="text-gray-500 text-xs">{pedido.cliente.telefono}</p>
                  )}
                  {pedido.cliente.direccion && pedido.canal === "DELIVERY" && (
                    <p className="text-gray-500 text-xs">📍 {pedido.cliente.direccion}</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Items */}
          <div className="px-6 py-4 border-b border-gray-800 print:border-gray-200">
            <p className="text-gray-500 text-xs font-semibold uppercase tracking-widest mb-3">
              Detalle de la orden
            </p>
            <div className="space-y-3">
              {pedido.items.map((item) => (
                <div key={item.id}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span className="text-gray-400 text-sm font-bold shrink-0">{item.cantidad}×</span>
                        <span className="text-white text-sm font-semibold print:text-gray-900">{item.nombre}</span>
                      </div>
                      {item.extras.length > 0 && (
                        <div className="ml-5 space-y-0.5 mt-0.5">
                          {item.extras.map((e, i) => (
                            <div key={i} className="flex justify-between text-xs text-gray-500 print:text-gray-500">
                              <span>+ {e.nombre}</span>
                              <span className="tabular-nums">{fmtMoney(e.precio)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {item.notas && (
                        <p className="text-orange-400 text-xs ml-5 italic">→ {item.notas}</p>
                      )}
                    </div>
                    <span className="text-gray-300 text-sm tabular-nums shrink-0 print:text-gray-700">
                      {fmtMoney(item.subtotal)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Totales */}
          <div className="px-6 py-4 space-y-1.5 border-b border-gray-800 print:border-gray-200">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Subtotal</span>
              <span className="text-gray-300 tabular-nums print:text-gray-700">{fmtMoney(pedido.subtotal)}</span>
            </div>
            {parseFloat(pedido.descuento) > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-green-400">Descuento</span>
                <span className="text-green-400 tabular-nums">−{fmtMoney(pedido.descuento)}</span>
              </div>
            )}
            {parseFloat(pedido.impuesto) > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Impuesto</span>
                <span className="text-gray-300 tabular-nums">{fmtMoney(pedido.impuesto)}</span>
              </div>
            )}
            <div className="flex justify-between items-center border-t border-gray-700 pt-2 mt-1 print:border-gray-300">
              <span className="text-white font-bold text-base print:text-gray-900">Total</span>
              <span className="text-white font-black text-xl tabular-nums print:text-gray-900">
                {fmtMoney(pedido.total)}
              </span>
            </div>
          </div>

          {/* Pago (si aplica) */}
          {pedido.metodoPago && (
            <div className="px-6 py-4 border-b border-gray-800 print:border-gray-200">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-gray-500 text-xs mb-0.5">Método de pago</p>
                  <p className="text-white font-semibold print:text-gray-900">
                    {METODO_LABEL[pedido.metodoPago] ?? pedido.metodoPago}
                  </p>
                </div>
                {pedido.montoPagado && (
                  <div>
                    <p className="text-gray-500 text-xs mb-0.5">Monto recibido</p>
                    <p className="text-white font-semibold print:text-gray-900">{fmtMoney(pedido.montoPagado)}</p>
                  </div>
                )}
                {pedido.cambio !== null && pedido.cambio !== undefined && parseFloat(pedido.cambio) > 0 && (
                  <div className="col-span-2">
                    <p className="text-gray-500 text-xs mb-0.5">Cambio</p>
                    <p className="text-green-400 font-bold text-lg">{fmtMoney(pedido.cambio)}</p>
                  </div>
                )}

                {/* Desglose pago mixto */}
                {pedido.metodoPago === "MIXTO" && (
                  <div className="col-span-2 mt-1 space-y-1.5 bg-gray-800/60 rounded-lg p-3 print:bg-gray-100">
                    <p className="text-gray-400 text-xs font-semibold uppercase tracking-wide mb-2">Desglose mixto</p>
                    {pedido.montoEfectivo && parseFloat(pedido.montoEfectivo) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-gray-400 text-xs">💵 Efectivo</span>
                        <span className="text-gray-200 text-xs tabular-nums">{fmtMoney(pedido.montoEfectivo)}</span>
                      </div>
                    )}
                    {pedido.montoTarjeta && parseFloat(pedido.montoTarjeta) > 0 && (
                      <div className="flex justify-between items-center">
                        <span className="text-gray-400 text-xs">💳 Tarjeta</span>
                        <div className="text-right">
                          <span className="text-gray-200 text-xs tabular-nums">{fmtMoney(pedido.montoTarjeta)}</span>
                          {pedido.comprobanteTarjeta && (
                            <p className="text-orange-400 text-xs font-mono">#{pedido.comprobanteTarjeta}</p>
                          )}
                        </div>
                      </div>
                    )}
                    {pedido.montoSinpe && parseFloat(pedido.montoSinpe) > 0 && (
                      <div className="flex justify-between items-center">
                        <span className="text-gray-400 text-xs">📱 SINPE</span>
                        <div className="text-right">
                          <span className="text-gray-200 text-xs tabular-nums">{fmtMoney(pedido.montoSinpe)}</span>
                          {pedido.comprobanteSinpe && (
                            <p className="text-orange-400 text-xs font-mono">#{pedido.comprobanteSinpe}</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Comprobante método único (TARJETA o SINPE) */}
                {pedido.comprobante && (pedido.metodoPago === "TARJETA" || pedido.metodoPago === "SINPE") && (
                  <div className="col-span-2">
                    <p className="text-gray-500 text-xs mb-0.5">
                      {pedido.metodoPago === "TARJETA" ? "Comprobante tarjeta" : "Código SINPE"}
                    </p>
                    <p className="text-orange-400 font-mono font-bold text-base tracking-widest">
                      #{pedido.comprobante}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Notas */}
          {pedido.notas && (
            <div className="px-6 py-3 border-b border-gray-800 print:border-gray-200">
              <p className="text-gray-500 text-xs mb-0.5">Notas</p>
              <p className="text-orange-400 text-sm font-medium">{pedido.notas}</p>
            </div>
          )}

          {/* Footer */}
          <div className="px-6 py-5 text-center">
            <p className="text-gray-600 text-xs">
              Orden registrada automáticamente · {fmtDate(pedido.createdAt)} {fmtTime(pedido.createdAt)}
            </p>
          </div>
        </div>

        {/* ── Timeline de estados (no imprimible) ── */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 no-print">
          <p className="text-gray-400 text-sm font-semibold mb-4">Historial de la orden</p>
          <Timeline pedido={pedido} />
        </div>

        {/* ── Acciones rápidas (no imprimible) ── */}
        <div className="flex gap-3 no-print">
          <Link
            href={`/restaurant/${restaurantId}/pos`}
            className="flex-1 py-3 rounded-xl bg-gray-800 hover:bg-gray-700 text-white font-semibold text-sm text-center transition-colors"
          >
            ← Panel
          </Link>
          <Link
            href={`/restaurant/${restaurantId}/pos/nueva`}
            className="flex-1 py-3 rounded-xl bg-orange-500 hover:bg-orange-400 text-white font-bold text-sm text-center transition-colors"
          >
            + Nueva Orden
          </Link>
        </div>
      </div>

      {/* Print styles */}
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white; }
          #ticket-print {
            border: 1px solid #ccc !important;
            max-width: 320px;
            margin: 0 auto;
          }
        }
      `}</style>
    </div>
  );
}
