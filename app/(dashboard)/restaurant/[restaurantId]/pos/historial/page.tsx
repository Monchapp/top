"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

// ─── Types ────────────────────────────────────────────────────────────────────

type Canal      = "MESA" | "DELIVERY" | "TOGO";
type MetodoPago = "EFECTIVO" | "TARJETA" | "SINPE" | "MIXTO";

interface PedidoHistorial {
  id: string;
  folio: number;
  canal: Canal;
  estado: string;
  total: string;
  metodoPago: MetodoPago | null;
  montoPagado: string | null;
  montoEfectivo: string | null;
  montoTarjeta:  string | null;
  montoSinpe:    string | null;
  pagadoEn: string | null;
  createdAt: string;
  table:   { number: number } | null;
  cliente: { nombre: string } | null;
  items:   { cantidad: number; nombre: string }[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const METODOS: { value: MetodoPago | "TODOS"; label: string; emoji: string; color: string }[] = [
  { value: "TODOS",    label: "Todos",       emoji: "📋", color: "border-gray-600 text-gray-300" },
  { value: "EFECTIVO", label: "Efectivo",    emoji: "💵", color: "border-green-700 text-green-300" },
  { value: "TARJETA",  label: "Tarjeta",     emoji: "💳", color: "border-blue-700 text-blue-300" },
  { value: "SINPE",    label: "SINPE",       emoji: "📱", color: "border-orange-700 text-orange-300" },
  { value: "MIXTO",    label: "Mixto",       emoji: "🔀", color: "border-purple-700 text-purple-300" },
];

const CANAL_BADGE: Record<Canal, { label: string; cls: string }> = {
  MESA:     { label: "Mesa",       cls: "bg-gray-800 text-gray-300" },
  DELIVERY: { label: "Delivery",   cls: "bg-purple-900 text-purple-300" },
  TOGO:     { label: "Para Llevar", cls: "bg-teal-900 text-teal-300" },
};

const METODO_BADGE: Record<MetodoPago, { label: string; cls: string; emoji: string }> = {
  EFECTIVO: { label: "Efectivo",  cls: "bg-green-900/60 text-green-300",  emoji: "💵" },
  TARJETA:  { label: "Tarjeta",   cls: "bg-blue-900/60 text-blue-300",    emoji: "💳" },
  SINPE:    { label: "SINPE",     cls: "bg-orange-900/60 text-orange-300", emoji: "📱" },
  MIXTO:    { label: "Mixto",     cls: "bg-purple-900/60 text-purple-300", emoji: "🔀" },
};

function fmt(n: number | string | null | undefined) {
  if (n == null) return "—";
  return Number(n).toLocaleString("es-CR", { style: "currency", currency: "CRC", maximumFractionDigits: 0 });
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("es-CR", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function POSHistorialPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();

  const todayStr = new Date().toISOString().split("T")[0];
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString().split("T")[0];

  const [pedidos, setPedidos]     = useState<PedidoHistorial[]>([]);
  const [loading, setLoading]     = useState(true);
  const [desde, setDesde]         = useState(sevenDaysAgo);
  const [hasta, setHasta]         = useState(todayStr);
  const [metodoFilter, setMetodo] = useState<MetodoPago | "TODOS">("TODOS");

  const fetchHistorial = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ historial: "true", desde, hasta });
    if (metodoFilter !== "TODOS") params.set("metodoPago", metodoFilter);
    const res = await fetch(`/api/restaurants/${restaurantId}/pedidos?${params}`);
    if (res.ok) setPedidos(await res.json());
    setLoading(false);
  }, [restaurantId, desde, hasta, metodoFilter]);

  useEffect(() => { fetchHistorial(); }, [fetchHistorial]);

  // ── Totales por método ──────────────────────────────────────────────────────
  const totals = pedidos.reduce(
    (acc, p) => {
      const t = parseFloat(p.total) || 0;
      acc.total += t;
      if (p.metodoPago === "EFECTIVO") acc.efectivo += t;
      else if (p.metodoPago === "TARJETA") acc.tarjeta += t;
      else if (p.metodoPago === "SINPE") acc.sinpe += t;
      else if (p.metodoPago === "MIXTO") {
        acc.efectivo += parseFloat(p.montoEfectivo ?? "0") || 0;
        acc.tarjeta  += parseFloat(p.montoTarjeta  ?? "0") || 0;
        acc.sinpe    += parseFloat(p.montoSinpe    ?? "0") || 0;
        acc.mixto    += t;
      }
      return acc;
    },
    { total: 0, efectivo: 0, tarjeta: 0, sinpe: 0, mixto: 0 }
  );

  return (
    <div className="min-h-screen bg-gray-950 p-4 space-y-4">

      {/* ── Top bar ── */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => router.push(`/restaurant/${restaurantId}/pos`)}
          className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
          title="Volver al panel"
        >
          ←
        </button>
        <h2 className="text-white font-bold text-lg grow">Historial de Ventas POS</h2>
        <span className="text-gray-500 text-sm">{pedidos.length} órdenes</span>
      </div>

      {/* ── Filtros de fecha ── */}
      <div className="flex gap-3 flex-wrap items-end">
        <div>
          <label className="block text-xs text-gray-500 mb-1">Desde</label>
          <input
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className="px-3 py-2 rounded-xl bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Hasta</label>
          <input
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className="px-3 py-2 rounded-xl bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
          />
        </div>
        <button
          onClick={fetchHistorial}
          className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-white text-sm font-semibold transition-colors"
        >
          🔍 Buscar
        </button>
      </div>

      {/* ── Filtro método de pago ── */}
      <div className="flex gap-2 flex-wrap">
        {METODOS.map((m) => (
          <button
            key={m.value}
            onClick={() => setMetodo(m.value)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-semibold transition-all ${
              metodoFilter === m.value
                ? "bg-orange-500 border-orange-500 text-white shadow-lg"
                : `bg-gray-900 ${m.color} hover:bg-gray-800`
            }`}
          >
            <span>{m.emoji}</span>
            <span>{m.label}</span>
          </button>
        ))}
      </div>

      {/* ── Cards de resumen ── */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Total",    value: totals.total,    cls: "text-white",        emoji: "💰" },
          { label: "Efectivo", value: totals.efectivo, cls: "text-green-400",    emoji: "💵" },
          { label: "Tarjeta",  value: totals.tarjeta,  cls: "text-blue-400",     emoji: "💳" },
          { label: "SINPE",    value: totals.sinpe,    cls: "text-orange-400",   emoji: "📱" },
          { label: "Mixto",    value: totals.mixto,    cls: "text-purple-400",   emoji: "🔀" },
        ].map(({ label, value, cls, emoji }) => (
          <div key={label} className="p-3 rounded-xl bg-gray-900 border border-gray-800">
            <p className="text-xs text-gray-500 flex items-center gap-1">{emoji} {label}</p>
            <p className={`text-base font-black mt-0.5 ${cls}`}>{fmt(value)}</p>
          </div>
        ))}
      </div>

      {/* ── Lista ── */}
      {loading ? (
        <div className="space-y-2">
          {[1,2,3,4].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-gray-800 animate-pulse" />
          ))}
        </div>
      ) : pedidos.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <div className="text-5xl mb-3 opacity-30">🧾</div>
          <p>No hay órdenes en el período seleccionado</p>
        </div>
      ) : (
        <div className="space-y-2">
          {pedidos.map((p) => {
            const canal  = CANAL_BADGE[p.canal];
            const metodo = p.metodoPago ? METODO_BADGE[p.metodoPago] : null;
            return (
              <Link
                key={p.id}
                href={`/restaurant/${restaurantId}/pos/ticket/${p.id}`}
                className="block p-4 rounded-xl bg-gray-900 border border-gray-800 hover:border-gray-700 hover:bg-gray-800/60 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  {/* Left */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="font-black text-white">#{String(p.folio).padStart(4,"0")}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${canal.cls}`}>
                        {canal.label}
                      </span>
                      {p.canal === "MESA" && p.table && (
                        <span className="text-xs text-gray-500">Mesa {p.table.number}</span>
                      )}
                      {p.cliente && (
                        <span className="text-xs text-gray-500">👤 {p.cliente.nombre}</span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 mb-1.5">
                      {fmtDate(p.createdAt)}
                    </div>
                    <div className="text-xs text-gray-400 truncate">
                      {p.items.map((it) => `${it.cantidad}× ${it.nombre}`).join(" · ")}
                    </div>
                    {/* Desglose mixto */}
                    {p.metodoPago === "MIXTO" && (
                      <div className="flex gap-3 mt-1.5 text-xs text-gray-500">
                        {parseFloat(p.montoEfectivo ?? "0") > 0 && (
                          <span>💵 {fmt(p.montoEfectivo)}</span>
                        )}
                        {parseFloat(p.montoTarjeta ?? "0") > 0 && (
                          <span>💳 {fmt(p.montoTarjeta)}</span>
                        )}
                        {parseFloat(p.montoSinpe ?? "0") > 0 && (
                          <span>📱 {fmt(p.montoSinpe)}</span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Right */}
                  <div className="text-right shrink-0">
                    <p className="font-black text-white text-lg">{fmt(p.total)}</p>
                    {metodo && (
                      <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full mt-1 ${metodo.cls}`}>
                        {metodo.emoji} {metodo.label}
                      </span>
                    )}
                    <p className="text-xs text-gray-600 mt-1 uppercase">{p.estado}</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
