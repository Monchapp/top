"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

// ─── Types ───────────────────────────────────────────────────────────────────

type Canal = "MESA" | "DELIVERY" | "TOGO";

type Estado =
  | "RECIBIDO"
  | "EN_COCINA"
  | "LISTO_BARRA"
  | "EN_CAMINO"
  | "SERVIDO"
  | "CUENTA_PEDIDA"
  | "ENTREGADO"
  | "PAGADO"
  | "CANCELADO";

interface PedidoExtra { nombre: string; precio: string }
interface PedidoItem {
  id: string;
  nombre: string;
  cantidad: number;
  precio: string;
  subtotal: string;
  notas?: string | null;
  extras: PedidoExtra[];
}
interface Pedido {
  id: string;
  folio: number;
  canal: Canal;
  estado: Estado;
  table?: { number: number; zone?: string | null } | null;
  cliente?: { nombre: string; telefono: string; direccion?: string | null } | null;
  repartidor?: { nombre: string } | null;
  zona?: { nombre: string } | null;
  total: string;
  notas?: string | null;
  items: PedidoItem[];
  createdAt: string;
  cocinaEn?: string | null;
  empacandoEn?: string | null;
  enCaminoEn?: string | null;
  entregadoEn?: string | null;
}

// ─── State Machine ────────────────────────────────────────────────────────────

type EstadoCfg = {
  label: string;
  emoji: string;
  colBorder: string;
  colHeader: string;
  colBg: string;
  cardBg: string;
  cardBorder: string;
  badge: string;
  btn: string;
  next: Partial<Record<Canal, Estado>>;
  nextLabel: Partial<Record<Canal, string>>;
};

const CFG: Record<string, EstadoCfg> = {
  RECIBIDO: {
    label: "Orden Recibida", emoji: "🧾",
    colBorder: "border-amber-800", colHeader: "text-amber-400", colBg: "bg-amber-950/30",
    cardBg: "bg-amber-950/50", cardBorder: "border-amber-700/60", badge: "bg-amber-900 text-amber-300",
    btn: "bg-amber-500 hover:bg-amber-400 active:scale-95",
    next: { MESA: "LISTO_BARRA", DELIVERY: "LISTO_BARRA", TOGO: "LISTO_BARRA" },
    nextLabel: { MESA: "📦 Empacar", DELIVERY: "📦 Empacar", TOGO: "📦 Empacar" },
  },
  EN_COCINA: {
    label: "En Preparación", emoji: "🔥",
    colBorder: "border-orange-800", colHeader: "text-orange-400", colBg: "bg-orange-950/30",
    cardBg: "bg-orange-950/50", cardBorder: "border-orange-700/60", badge: "bg-orange-900 text-orange-300",
    btn: "bg-orange-500 hover:bg-orange-400 active:scale-95",
    next: { MESA: "SERVIDO", DELIVERY: "EN_CAMINO", TOGO: "SERVIDO" },
    nextLabel: { MESA: "🍽️ Servir en Mesa", DELIVERY: "🛵 Salió a Delivery", TOGO: "✅ Lista p/ Retirar" },
  },
  LISTO_BARRA: {
    label: "Empacando", emoji: "📦",
    colBorder: "border-blue-800", colHeader: "text-blue-400", colBg: "bg-blue-950/30",
    cardBg: "bg-blue-950/50", cardBorder: "border-blue-700/60", badge: "bg-blue-900 text-blue-300",
    btn: "bg-blue-500 hover:bg-blue-400 active:scale-95",
    next: { MESA: "SERVIDO", DELIVERY: "EN_CAMINO", TOGO: "SERVIDO" },
    nextLabel: { MESA: "🍽️ Servir en Mesa", DELIVERY: "🛵 Salió a Delivery", TOGO: "✅ Lista p/ Retirar" },
  },
  EN_CAMINO: {
    label: "En Camino", emoji: "🛵",
    colBorder: "border-purple-800", colHeader: "text-purple-400", colBg: "bg-purple-950/30",
    cardBg: "bg-purple-950/50", cardBorder: "border-purple-700/60", badge: "bg-purple-900 text-purple-300",
    btn: "bg-purple-500 hover:bg-purple-400 active:scale-95",
    next: { DELIVERY: "ENTREGADO" },
    nextLabel: { DELIVERY: "✅ Confirmar Entrega" },
  },
  SERVIDO: {
    label: "Servida / Lista", emoji: "🍽️",
    colBorder: "border-teal-800", colHeader: "text-teal-400", colBg: "bg-teal-950/30",
    cardBg: "bg-teal-950/50", cardBorder: "border-teal-700/60", badge: "bg-teal-900 text-teal-300",
    btn: "bg-teal-500 hover:bg-teal-400 active:scale-95",
    next: { MESA: "PAGADO", TOGO: "PAGADO" },
    nextLabel: { MESA: "💳 Pedir Cuenta", TOGO: "💰 Cobrar" },
  },
  // CUENTA_PEDIDA kept in CFG so orders already in this state still render correctly
  CUENTA_PEDIDA: {
    label: "Cuenta Pedida", emoji: "💳",
    colBorder: "border-indigo-800", colHeader: "text-indigo-400", colBg: "bg-indigo-950/30",
    cardBg: "bg-indigo-950/50", cardBorder: "border-indigo-700/60", badge: "bg-indigo-900 text-indigo-300",
    btn: "bg-indigo-500 hover:bg-indigo-400 active:scale-95",
    next: { MESA: "PAGADO" },
    nextLabel: { MESA: "💰 Cobrar" },
  },
  ENTREGADO: {
    label: "Entregado", emoji: "✅",
    colBorder: "border-green-800", colHeader: "text-green-400", colBg: "bg-green-950/30",
    cardBg: "bg-green-950/50", cardBorder: "border-green-700/60", badge: "bg-green-900 text-green-300",
    btn: "bg-green-500 hover:bg-green-400 active:scale-95",
    next: { DELIVERY: "PAGADO" },
    nextLabel: { DELIVERY: "💰 Cobrar" },
  },
};

const BOARD_ESTADOS: Estado[] = [
  "RECIBIDO", "LISTO_BARRA", "SERVIDO", "CUENTA_PEDIDA", "EN_CAMINO", "ENTREGADO",
];

// ─── Utilities ────────────────────────────────────────────────────────────────

function elapsed(since: string) {
  const ms = Date.now() - new Date(since).getTime();
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  if (m === 0) return `${s}s`;
  if (m < 60) return `${m}m ${s}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

function urgency(since: string): string {
  const m = (Date.now() - new Date(since).getTime()) / 60000;
  if (m >= 20) return "text-red-400 font-bold animate-pulse";
  if (m >= 10) return "text-orange-400 font-semibold";
  return "text-gray-500";
}

const CANAL_BADGE: Record<Canal, { label: string; cls: string }> = {
  MESA:     { label: "Mesa",       cls: "bg-gray-800 text-gray-300" },
  DELIVERY: { label: "Delivery",   cls: "bg-purple-900 text-purple-300" },
  TOGO:     { label: "Para Llevar", cls: "bg-teal-900 text-teal-300" },
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function LiveTimer({ since }: { since: string }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return <span className={`text-xs tabular-nums ${urgency(since)}`}>⏱ {elapsed(since)}</span>;
}

function OrderCard({
  restaurantId,
  pedido,
  onAdvance,
  onCancel,
  busy,
}: {
  restaurantId: string;
  pedido: Pedido;
  onAdvance: (id: string, next: Estado) => void;
  onCancel: (id: string) => void;
  busy: boolean;
}) {
  const router = useRouter();
  const cfg = CFG[pedido.estado];
  if (!cfg) return null;

  const nextEstado = cfg.next[pedido.canal];
  const nextLabel  = cfg.nextLabel[pedido.canal];
  const canal      = CANAL_BADGE[pedido.canal];

  // Editing not allowed once paid/cancelled
  const canEdit = pedido.estado !== "PAGADO" && pedido.estado !== "CANCELADO";

  // Swipe-to-advance (touch)
  const startX    = useRef(0);
  const didSwipe  = useRef(false);
  const onTouchStart = (e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    didSwipe.current = false;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const delta = e.changedTouches[0].clientX - startX.current;
    if (delta < -70 && nextEstado && !busy) {
      didSwipe.current = true;
      onAdvance(pedido.id, nextEstado);
    }
  };

  // Clicking the card body → navigate to edit page (unless swipe or buttons intercepted)
  const handleCardClick = () => {
    if (didSwipe.current || !canEdit || busy) return;
    router.push(`/restaurant/${restaurantId}/pos/editar/${pedido.id}`);
  };

  // Stop propagation helper — prevents card click when interacting with buttons/links
  const stop = (e: React.MouseEvent) => e.stopPropagation();

  return (
    <div
      className={`rounded-xl border ${cfg.cardBorder} ${cfg.cardBg} shadow-lg overflow-hidden transition-all duration-200 ${canEdit ? "cursor-pointer" : ""}`}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onClick={handleCardClick}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-lg font-black text-white">#{pedido.folio}</span>
          <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${canal.cls}`}>
            {canal.label}
          </span>
          {pedido.canal === "MESA" && pedido.table && (
            <span className="text-xs text-gray-400">Mesa {pedido.table.number}</span>
          )}
          {/* Edit hint */}
          {canEdit && (
            <span className="text-xs text-gray-700 select-none">✏️</span>
          )}
        </div>
        <LiveTimer since={pedido.createdAt} />
      </div>

      {/* Items */}
      <div className="px-3 py-2 space-y-1 max-h-44 overflow-y-auto">
        {pedido.items.map((item) => (
          <div key={item.id} className="flex gap-2 text-sm">
            <span className="font-bold text-white min-w-[1.5rem] text-right leading-snug">
              {item.cantidad}×
            </span>
            <div className="flex-1 min-w-0">
              <span className="text-gray-200 leading-snug">{item.nombre}</span>
              {item.extras.length > 0 && (
                <div className="space-y-0.5 mt-0.5">
                  {item.extras.map((e, i) => (
                    <div key={i} className="flex justify-between text-xs text-gray-500">
                      <span>+ {e.nombre}</span>
                      <span className="tabular-nums">+₡{fmt(parseFloat(e.precio))}</span>
                    </div>
                  ))}
                </div>
              )}
              {item.notas && (
                <p className="text-xs text-orange-400 italic">→ {item.notas}</p>
              )}
            </div>
          </div>
        ))}
        {pedido.notas && (
          <p className="text-xs text-red-400 border-t border-white/5 pt-1 mt-1 font-medium">
            📝 {pedido.notas}
          </p>
        )}
      </div>

      {/* Delivery info */}
      {pedido.canal === "DELIVERY" && (pedido.cliente || pedido.zona) && (
        <div className="px-3 py-1.5 bg-purple-950/60 border-t border-purple-900/40 text-xs text-purple-300 space-y-0.5">
          {pedido.cliente && <p>👤 {pedido.cliente.nombre}</p>}
          {pedido.zona    && <p>📍 {pedido.zona.nombre}</p>}
        </div>
      )}

      {/* Footer */}
      <div
        className="flex items-center gap-2 px-3 py-2.5 border-t border-white/5 bg-black/20"
        onClick={stop}
      >
        <Link
          href={`/restaurant/${restaurantId}/pos/ticket/${pedido.id}`}
          className="text-xs text-gray-500 hover:text-gray-300 transition-colors shrink-0"
          title="Ver ticket"
          onClick={stop}
        >
          🧾
        </Link>
        <span className="text-sm font-semibold text-white grow">
          ₡{parseFloat(pedido.total).toLocaleString()}
        </span>

        {/* Cancel button (small, secondary) */}
        <button
          onClick={(e) => { stop(e); onCancel(pedido.id); }}
          disabled={busy}
          className="text-xs text-gray-600 hover:text-red-400 transition-colors px-1.5 py-1 rounded shrink-0"
          title="Cancelar orden"
        >
          ✕
        </button>

        {/* Main action button */}
        {nextEstado && nextLabel ? (
          <button
            onClick={(e) => { stop(e); onAdvance(pedido.id, nextEstado); }}
            disabled={busy}
            className={`${cfg.btn} text-white text-sm font-bold px-4 py-2 rounded-lg transition-all shadow-md disabled:opacity-40 whitespace-nowrap shrink-0`}
          >
            {busy ? "..." : nextLabel}
          </button>
        ) : (
          <span className="text-xs text-gray-600 italic">Completada</span>
        )}
      </div>
    </div>
  );
}

// ─── Cancel Modal ─────────────────────────────────────────────────────────────

function CancelModal({ folio, onConfirm, onClose }: {
  folio: number;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-gray-900 border border-gray-700 rounded-2xl p-6 max-w-sm w-full shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-white text-lg font-bold mb-2">¿Cancelar Orden #{folio}?</p>
        <p className="text-gray-400 text-sm mb-6">Esta acción no puede deshacerse.</p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl bg-gray-800 text-gray-300 font-semibold text-sm"
          >
            No, volver
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm transition-colors"
          >
            Sí, cancelar
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Payment Modal (Delivery + Cobro) ────────────────────────────────────────

const METODOS_PAGO = [
  { value: "EFECTIVO", label: "Efectivo",    emoji: "💵", desc: "Pago en efectivo" },
  { value: "TARJETA",  label: "Tarjeta",     emoji: "💳", desc: "Débito / Crédito" },
  { value: "SINPE",    label: "SINPE Móvil", emoji: "📱", desc: "Transferencia SINPE" },
  { value: "MIXTO",    label: "Mixto",       emoji: "🔀", desc: "Combinación de métodos" },
] as const;

type MetodoPago = typeof METODOS_PAGO[number]["value"];

interface MixtoBreakdown { efectivo: number; tarjeta: number; sinpe: number }
interface Comprobantes {
  single: string;          // TARJETA o SINPE puros
  tarjeta: string;         // MIXTO con porción tarjeta
  sinpe: string;           // MIXTO con porción SINPE
}

// ─── Split Bill Types ─────────────────────────────────────────────────────────

interface Split {
  id: number;
  monto: number;
  metodo: "EFECTIVO" | "TARJETA" | "SINPE" | null;
  comp: string;
}

const METODOS_SPLIT = [
  { value: "EFECTIVO" as const, emoji: "💵", label: "Efectivo" },
  { value: "TARJETA"  as const, emoji: "💳", label: "Tarjeta"  },
  { value: "SINPE"    as const, emoji: "📱", label: "SINPE"    },
] as const;

function fmt(n: number) {
  return n.toLocaleString("es-CR", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function is4Digits(s: string) { return /^\d{4}$/.test(s.trim()); }

function ComprobantInput({
  emoji, label, hint, value, onChange,
}: {
  emoji: string; label: string; hint: string;
  value: string; onChange: (v: string) => void;
}) {
  const valid = is4Digits(value);
  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-300">
        <span>{emoji}</span> {label}
        <span className="text-gray-600 font-normal ml-1">{hint}</span>
      </label>
      <div className="relative">
        <input
          type="text"
          inputMode="numeric"
          maxLength={4}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
          placeholder="0000"
          className={`w-full px-4 py-3 rounded-xl bg-gray-800 border-2 text-white text-center text-xl font-black tracking-[0.5em] outline-none transition-colors placeholder:text-gray-700 placeholder:tracking-[0.3em] placeholder:text-base ${
            value.length === 0
              ? "border-gray-700"
              : valid
                ? "border-green-500 bg-green-950/20"
                : "border-orange-600"
          }`}
        />
        {valid && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-green-400 text-lg">✓</span>
        )}
      </div>
    </div>
  );
}

// ─── Split Bill Section ───────────────────────────────────────────────────────

function SplitBillSection({
  total,
  splits,
  onUpdateSplit,
  onSetSplits,
}: {
  total: number;
  splits: Split[];
  onUpdateSplit: (id: number, changes: Partial<Split>) => void;
  onSetSplits: (splits: Split[]) => void;
}) {
  const splitsTotal = splits.reduce((acc, s) => acc + s.monto, 0);
  const diff = total - splitsTotal;

  const redistribute = (n: number) => {
    const base  = Math.floor(total / n);
    const extra = total - base * n;
    onSetSplits(
      Array.from({ length: n }, (_, i) => ({
        id: i,
        monto: i === n - 1 ? base + extra : base,
        metodo: null,
        comp: "",
      }))
    );
  };

  return (
    <div className="px-5 pb-4 space-y-4 border-t border-gray-800 pt-4">

      {/* Cuántas partes */}
      <div className="space-y-2">
        <p className="text-gray-400 text-xs font-semibold uppercase tracking-widest">
          Dividir en cuántas partes
        </p>
        <div className="flex gap-2">
          {[2, 3, 4, 5].map((n) => (
            <button
              key={n}
              onClick={() => redistribute(n)}
              className={`flex-1 py-2.5 rounded-xl border text-sm font-bold transition-all active:scale-95 ${
                splits.length === n
                  ? "border-orange-500 bg-orange-950/50 text-orange-300"
                  : "border-gray-700 bg-gray-800 text-gray-400 hover:border-gray-600 hover:text-gray-200"
              }`}
            >
              {n}
            </button>
          ))}
          <input
            type="number"
            min={2}
            max={20}
            value={splits.length > 5 ? splits.length : ""}
            placeholder="N"
            onChange={(e) => {
              const n = Math.min(20, Math.max(2, parseInt(e.target.value) || 2));
              redistribute(n);
            }}
            className="w-16 py-2 px-2 rounded-xl border border-gray-700 bg-gray-800 text-gray-400 text-sm text-center outline-none focus:border-orange-500 transition-colors"
          />
        </div>
      </div>

      {/* Lista de partes */}
      <div className="space-y-3">
        {splits.map((split, idx) => {
          const splitOk =
            split.metodo !== null &&
            (split.metodo === "EFECTIVO" || is4Digits(split.comp));
          return (
            <div
              key={split.id}
              className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
                splitOk
                  ? "border-green-700/50 bg-green-950/20"
                  : "border-gray-700 bg-gray-800/40"
              }`}
            >
              {/* Encabezado */}
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-gray-200">
                  Persona {idx + 1}
                </span>
                {splitOk && (
                  <span className="text-xs font-bold text-green-400">✓ Listo</span>
                )}
              </div>

              {/* Monto */}
              <div className="relative flex items-center">
                <span className="absolute left-3 text-gray-500 text-sm pointer-events-none">₡</span>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={split.monto || ""}
                  onChange={(e) => {
                    const val      = Math.max(0, parseFloat(e.target.value) || 0);
                    const editedIdx = splits.findIndex((s) => s.id === split.id);
                    // Si edito el último → ajusta el penúltimo; si no → ajusta el último
                    const adjustIdx = editedIdx === splits.length - 1
                      ? splits.length - 2
                      : splits.length - 1;
                    const newSplits = splits.map((s) =>
                      s.id === split.id ? { ...s, monto: val } : s
                    );
                    const sumExceptAdjust = newSplits.reduce(
                      (acc, s, i) => (i === adjustIdx ? acc : acc + s.monto), 0
                    );
                    newSplits[adjustIdx] = {
                      ...newSplits[adjustIdx],
                      monto: Math.max(0, total - sumExceptAdjust),
                    };
                    onSetSplits(newSplits);
                  }}
                  className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500 transition-colors"
                />
              </div>

              {/* Método de pago */}
              <div className="flex gap-2">
                {METODOS_SPLIT.map((m) => (
                  <button
                    key={m.value}
                    onClick={() =>
                      onUpdateSplit(split.id, {
                        metodo: split.metodo === m.value ? null : m.value,
                        comp: "",
                      })
                    }
                    className={`flex-1 flex flex-col items-center gap-0.5 py-2 rounded-xl border text-xs font-semibold transition-all active:scale-95 ${
                      split.metodo === m.value
                        ? "border-orange-500 bg-orange-950/50 text-orange-300"
                        : "border-gray-700 bg-gray-800 text-gray-500 hover:border-gray-600 hover:text-gray-300"
                    }`}
                  >
                    <span className="text-base">{m.emoji}</span>
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>

              {/* Comprobante si aplica */}
              {(split.metodo === "TARJETA" || split.metodo === "SINPE") && (
                <ComprobantInput
                  emoji={split.metodo === "TARJETA" ? "💳" : "📱"}
                  label={
                    split.metodo === "TARJETA"
                      ? "Comprobante tarjeta"
                      : "Código SINPE"
                  }
                  hint="(últimos 4 dígitos)"
                  value={split.comp}
                  onChange={(v) => onUpdateSplit(split.id, { comp: v })}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Progreso y resumen */}
      {splits.length > 0 && (
        <div className="space-y-1.5">
          <div className="rounded-xl bg-gray-800 overflow-hidden h-2">
            <div
              className={`h-full transition-all duration-300 ${
                Math.abs(diff) < 1
                  ? "bg-green-500"
                  : splitsTotal > total
                  ? "bg-red-500"
                  : "bg-orange-500"
              }`}
              style={{ width: `${Math.min(100, (splitsTotal / total) * 100)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-400">
              Total partes:{" "}
              <span className="text-white font-semibold">₡{fmt(splitsTotal)}</span>
            </span>
            {Math.abs(diff) < 1 ? (
              <span className="text-green-400 font-bold">✓ Suma correcta</span>
            ) : diff > 0 ? (
              <span className="text-orange-400 font-semibold">
                Falta distribuir: ₡{fmt(diff)}
              </span>
            ) : (
              <span className="text-red-400 font-semibold">
                Excede en: ₡{fmt(-diff)}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Payment Modal (Delivery + Cobro) ────────────────────────────────────────

function PaymentModal({ pedido, nextEstado, onConfirm, onClose, busy, codigoDescuento }: {
  pedido: Pedido;
  nextEstado: Estado;
  onConfirm: (metodo: MetodoPago, mixto?: MixtoBreakdown, comp?: Comprobantes, descuento?: number) => void;
  onClose: () => void;
  busy: boolean;
  codigoDescuento: string;
}) {
  // ── Modo: pago único vs dividir cuenta ──
  const [splitMode, setSplitMode] = useState(false);
  const [splits, setSplits]       = useState<Split[]>([]);

  // ── Pago único ──
  const [selected, setSelected]   = useState<MetodoPago | null>(null);
  const [mixto, setMixto]         = useState<MixtoBreakdown>({ efectivo: 0, tarjeta: 0, sinpe: 0 });
  const [comp, setComp]           = useState<Comprobantes>({ single: "", tarjeta: "", sinpe: "" });

  // ── Descuento ──
  const [descOpen, setDescOpen]         = useState(false);
  const [codigoInput, setCodigoInput]   = useState("");
  const [codigoError, setCodigoError]   = useState(false);
  const [codigoOk, setCodigoOk]         = useState(false);
  const [descTipo, setDescTipo]         = useState<"%" | "₡">("%");
  const [descValor, setDescValor]       = useState("");

  const subtotalBase = parseFloat(pedido.total);
  const descuentoAmt = (() => {
    if (!codigoOk || !descValor) return 0;
    const v = parseFloat(descValor) || 0;
    if (descTipo === "%") return Math.round(subtotalBase * Math.min(v, 100) / 100);
    return Math.min(v, subtotalBase);
  })();
  const total      = Math.max(0, subtotalBase - descuentoAmt);
  const allocated  = mixto.efectivo + mixto.tarjeta + mixto.sinpe;
  const remaining  = +(total - allocated).toFixed(2);
  const mixtoReady = selected === "MIXTO" && Math.abs(remaining) < 1;

  const verificarCodigo = () => {
    if (codigoInput === codigoDescuento) {
      setCodigoOk(true);
      setCodigoError(false);
    } else {
      setCodigoError(true);
    }
  };

  const needsCompSingle   = selected === "TARJETA" || selected === "SINPE";
  const compSingleOk      = !needsCompSingle || is4Digits(comp.single);
  const mixtoNeedsTarjeta = selected === "MIXTO" && mixto.tarjeta > 0;
  const mixtoNeedsSinpe   = selected === "MIXTO" && mixto.sinpe   > 0;
  const compMixtoOk       = (!mixtoNeedsTarjeta || is4Digits(comp.tarjeta)) &&
                            (!mixtoNeedsSinpe   || is4Digits(comp.sinpe));

  // ── Validación dividir cuenta ──
  const splitsTotal = splits.reduce((acc, s) => acc + s.monto, 0);
  const splitsReady =
    splits.length >= 2 &&
    Math.abs(total - splitsTotal) < 1 &&
    splits.every(
      (s) => s.metodo !== null && (s.metodo === "EFECTIVO" || is4Digits(s.comp))
    );

  const canConfirm = splitMode
    ? splitsReady
    : selected !== null && (selected === "MIXTO" ? mixtoReady && compMixtoOk : compSingleOk);

  // ── Helpers ──
  const initSplits = (n: number) => {
    const base  = Math.floor(total / n);
    const extra = total - base * n;
    setSplits(
      Array.from({ length: n }, (_, i) => ({
        id: i,
        monto: i === n - 1 ? base + extra : base,
        metodo: null,
        comp: "",
      }))
    );
  };

  const updateSplit = (id: number, changes: Partial<Split>) =>
    setSplits((prev) => prev.map((s) => (s.id === id ? { ...s, ...changes } : s)));

  const setMixtoField = (field: keyof MixtoBreakdown, raw: string) => {
    const val = Math.max(0, parseFloat(raw) || 0);
    setMixto((prev) => ({ ...prev, [field]: val }));
  };
  const resetComp = () => setComp({ single: "", tarjeta: "", sinpe: "" });

  // ── Apariencia según contexto ──
  const isDelivery   = pedido.canal === "DELIVERY" && nextEstado === "EN_CAMINO";
  const headerBg     = isDelivery ? "bg-purple-950/60 border-purple-800/40" : "bg-indigo-950/60 border-indigo-800/40";
  const clientBg     = isDelivery ? "bg-purple-900/40"  : "bg-indigo-900/40";
  const clientText   = isDelivery ? "text-purple-300"   : "text-indigo-300";
  const confirmBtn   = isDelivery ? "bg-purple-600 hover:bg-purple-500" : "bg-green-600 hover:bg-green-500";
  const confirmLabel = isDelivery ? "🛵 Confirmar y generar ticket" : "💰 Cobrar y generar ticket";
  const headerIcon   = isDelivery ? "🛵" : "💰";
  const headerSub    = isDelivery
    ? "Delivery — lista para salir"
    : pedido.canal === "MESA" ? "Mesa — cobro en mesa" : "Para llevar — cobro";

  // ── Confirmar pago ──
  const handleConfirm = () => {
    if (!canConfirm) return;

    if (splitMode) {
      // Agregar montos por método
      const agg = { efectivo: 0, tarjeta: 0, sinpe: 0 };
      let lastTarjetaComp = "";
      let lastSinpeComp   = "";

      for (const s of splits) {
        if (!s.metodo) continue;
        if (s.metodo === "EFECTIVO") agg.efectivo += s.monto;
        else if (s.metodo === "TARJETA") { agg.tarjeta += s.monto; if (s.comp) lastTarjetaComp = s.comp; }
        else if (s.metodo === "SINPE")   { agg.sinpe   += s.monto; if (s.comp) lastSinpeComp   = s.comp; }
      }

      const usedMethods = [
        agg.efectivo > 0 ? "EFECTIVO" : null,
        agg.tarjeta  > 0 ? "TARJETA"  : null,
        agg.sinpe    > 0 ? "SINPE"    : null,
      ].filter(Boolean) as MetodoPago[];

      if (usedMethods.length === 1) {
        const m = usedMethods[0];
        onConfirm(m, undefined, {
          single: lastTarjetaComp || lastSinpeComp,
          tarjeta: "", sinpe: "",
        }, descuentoAmt || undefined);
      } else {
        onConfirm("MIXTO", agg, {
          single: "",
          tarjeta: lastTarjetaComp,
          sinpe:   lastSinpeComp,
        }, descuentoAmt || undefined);
      }
      return;
    }

    // Pago único (lógica original)
    if (!selected) return;
    if (selected === "MIXTO") {
      onConfirm("MIXTO", mixto, comp, descuentoAmt || undefined);
    } else {
      onConfirm(selected, undefined, comp, descuentoAmt || undefined);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 z-50 flex items-end sm:items-center justify-center p-4"
         onClick={onClose}>
      <div className="relative w-full max-w-md bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl overflow-hidden max-h-[95vh] flex flex-col"
           onClick={(e) => e.stopPropagation()}>

        {/* ── Contenido scrollable ── */}
        <div className="flex-1 overflow-y-auto">

        {/* Header */}
        <div className={`border-b px-5 py-4 ${headerBg}`}>
          <div className="flex items-center gap-3 mb-3">
            <span className="text-2xl">{headerIcon}</span>
            <div>
              <p className="text-white font-black text-lg">Orden #{String(pedido.folio).padStart(4, "0")}</p>
              <p className={`text-xs ${clientText}`}>{headerSub}</p>
            </div>
          </div>
          {pedido.cliente && (
            <div className={`${clientBg} rounded-xl px-3 py-2.5 space-y-1 text-sm`}>
              <p className="text-white font-semibold">👤 {pedido.cliente.nombre}</p>
              {pedido.cliente.telefono && (
                <p className={`text-xs ${clientText}`}>📞 {pedido.cliente.telefono}</p>
              )}
              {pedido.cliente.direccion && isDelivery && (
                <p className={`text-xs ${clientText}`}>📍 {pedido.cliente.direccion}</p>
              )}
            </div>
          )}
          {pedido.canal === "MESA" && pedido.table && (
            <p className={`text-xs mt-1.5 px-1 ${clientText}`}>🪑 Mesa {pedido.table.number}</p>
          )}
          {isDelivery && pedido.zona && (
            <p className={`text-xs mt-1.5 px-1 ${clientText}`}>🗺️ Zona: {pedido.zona.nombre}</p>
          )}
        </div>

        {/* Total */}
        <div className="px-5 py-3 border-b border-gray-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-gray-400 text-sm">Total a cobrar</span>
            <div className="flex items-center gap-3">
              {descuentoAmt > 0 && (
                <span className="text-gray-500 line-through text-sm">₡{fmt(subtotalBase)}</span>
              )}
              <span className="text-white font-black text-xl">₡{fmt(total)}</span>
            </div>
          </div>
          {descuentoAmt > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-green-400">Descuento aplicado</span>
              <span className="text-green-400 font-bold">−₡{fmt(descuentoAmt)}</span>
            </div>
          )}

          {/* ── Botón descuento ── */}
          <button
            onClick={() => { setDescOpen((o) => !o); setCodigoInput(""); setCodigoError(false); setCodigoOk(false); setDescValor(""); }}
            className={`w-full py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              codigoOk
                ? "bg-green-900/30 border-green-700/50 text-green-400"
                : "bg-gray-800 border-gray-700 text-gray-400 hover:text-white hover:border-gray-500"
            }`}
          >
            {codigoOk ? "✓ Descuento activo — toca para quitar" : "% Aplicar descuento"}
          </button>

          {/* ── Panel descuento ── */}
          {descOpen && (
            <div className="bg-gray-800/60 border border-gray-700 rounded-xl p-3 space-y-3">
              {!codigoOk ? (
                <>
                  <p className="text-xs text-gray-400">Ingresa el código de autorización:</p>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={codigoInput}
                      onChange={(e) => { setCodigoInput(e.target.value); setCodigoError(false); }}
                      onKeyDown={(e) => e.key === "Enter" && verificarCodigo()}
                      placeholder="Código"
                      className={`flex-1 px-3 py-2 rounded-lg bg-gray-900 border text-white text-sm font-mono outline-none ${
                        codigoError ? "border-red-500" : "border-gray-600 focus:border-orange-500"
                      }`}
                    />
                    <button
                      onClick={verificarCodigo}
                      className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-bold transition-colors"
                    >
                      OK
                    </button>
                  </div>
                  {codigoError && <p className="text-xs text-red-400">Código incorrecto. Intenta de nuevo.</p>}
                </>
              ) : (
                <>
                  <p className="text-xs text-green-400 font-semibold">✓ Código autorizado</p>
                  <div className="flex gap-2 items-center">
                    <div className="flex rounded-lg overflow-hidden border border-gray-600">
                      {(["%", "₡"] as const).map((t) => (
                        <button
                          key={t}
                          onClick={() => { setDescTipo(t); setDescValor(""); }}
                          className={`px-3 py-1.5 text-sm font-bold transition-colors ${
                            descTipo === t ? "bg-orange-500 text-white" : "bg-gray-800 text-gray-400 hover:text-white"
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                    <input
                      type="number"
                      min="0"
                      max={descTipo === "%" ? "100" : undefined}
                      value={descValor}
                      onChange={(e) => setDescValor(e.target.value)}
                      placeholder={descTipo === "%" ? "Ej: 10" : "Monto"}
                      className="flex-1 px-3 py-2 rounded-lg bg-gray-900 border border-gray-600 focus:border-orange-500 text-white text-sm outline-none"
                    />
                  </div>
                  {descuentoAmt > 0 && (
                    <p className="text-xs text-gray-400">
                      Descuento: <span className="text-green-400 font-bold">−₡{fmt(descuentoAmt)}</span>
                      {" → "}Total: <span className="text-white font-bold">₡{fmt(total)}</span>
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* ── Tabs: Pago único / Dividir cuenta ── */}
        <div className="px-5 py-3 flex gap-2 border-b border-gray-800">
          <button
            onClick={() => setSplitMode(false)}
            className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-95 ${
              !splitMode
                ? "bg-orange-500 text-white shadow-md"
                : "bg-gray-800 text-gray-400 hover:bg-gray-700"
            }`}
          >
            💳 Pago Único
          </button>
          <button
            onClick={() => {
              setSplitMode(true);
              if (splits.length === 0) initSplits(2);
            }}
            className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-95 ${
              splitMode
                ? "bg-orange-500 text-white shadow-md"
                : "bg-gray-800 text-gray-400 hover:bg-gray-700"
            }`}
          >
            ✂️ Dividir Cuenta
          </button>
        </div>

        {/* ── Pago único ── */}
        {!splitMode && (
          <>
            <div className="px-5 py-4 space-y-3">
              <p className="text-gray-400 text-xs font-semibold uppercase tracking-widest">
                ¿Cómo paga el cliente?
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {METODOS_PAGO.map((m) => (
                  <button
                    key={m.value}
                    onClick={() => {
                      setSelected(m.value);
                      setMixto({ efectivo: 0, tarjeta: 0, sinpe: 0 });
                      resetComp();
                    }}
                    className={`flex flex-col items-center gap-1.5 px-3 py-4 rounded-xl border-2 transition-all active:scale-95 ${
                      selected === m.value
                        ? "border-orange-500 bg-orange-950/50 text-orange-300"
                        : "border-gray-700 bg-gray-800/50 text-gray-400 hover:border-gray-600 hover:text-gray-200"
                    }`}
                  >
                    <span className="text-2xl">{m.emoji}</span>
                    <span className="font-bold text-sm">{m.label}</span>
                    <span className="text-xs opacity-60 text-center leading-tight">{m.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Comprobante: TARJETA o SINPE puro */}
            {(selected === "TARJETA" || selected === "SINPE") && (
              <div className="px-5 pb-4 border-t border-gray-800 pt-4">
                <ComprobantInput
                  emoji={selected === "TARJETA" ? "💳" : "📱"}
                  label={selected === "TARJETA" ? "N° comprobante de tarjeta" : "Código de confirmación SINPE"}
                  hint="(últimos 4 dígitos)"
                  value={comp.single}
                  onChange={(v) => setComp((c) => ({ ...c, single: v }))}
                />
              </div>
            )}

            {/* Desglose Mixto */}
            {selected === "MIXTO" && (
              <div className="px-5 pb-4 space-y-3 border-t border-gray-800 pt-4">
                <p className="text-gray-400 text-xs font-semibold uppercase tracking-widest">
                  Desglose del pago mixto
                </p>
                {([ ["efectivo", "💵", "Efectivo"], ["sinpe", "📱", "SINPE Móvil"], ["tarjeta", "💳", "Tarjeta"] ] as const).map(
                  ([field, emoji, label]) => (
                    <div key={field} className="flex items-center gap-3">
                      <span className="text-xl w-8 text-center">{emoji}</span>
                      <label className="text-sm text-gray-300 w-24 shrink-0">{label}</label>
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">₡</span>
                        <input
                          type="number"
                          min="0"
                          step="100"
                          value={mixto[field] || ""}
                          onChange={(e) => setMixtoField(field, e.target.value)}
                          placeholder="0"
                          className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500 transition-colors"
                        />
                      </div>
                    </div>
                  )
                )}
                <div className="rounded-xl bg-gray-800 overflow-hidden h-2 mt-2">
                  <div
                    className={`h-full transition-all duration-300 ${
                      Math.abs(remaining) < 1 ? "bg-green-500" : allocated > total ? "bg-red-500" : "bg-orange-500"
                    }`}
                    style={{ width: `${Math.min(100, (allocated / total) * 100)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-400">
                    Asignado: <span className="text-white font-semibold">₡{fmt(allocated)}</span>
                  </span>
                  {Math.abs(remaining) < 1 ? (
                    <span className="text-green-400 font-bold">✓ Completo</span>
                  ) : remaining > 0 ? (
                    <span className="text-orange-400 font-semibold">Falta: ₡{fmt(remaining)}</span>
                  ) : (
                    <span className="text-red-400 font-semibold">Excede: ₡{fmt(-remaining)}</span>
                  )}
                </div>
                {mixtoReady && (mixtoNeedsSinpe || mixtoNeedsTarjeta) && (
                  <div className="space-y-3 border-t border-gray-700 pt-3">
                    <p className="text-gray-400 text-xs font-semibold uppercase tracking-widest">
                      Comprobantes requeridos
                    </p>
                    {mixtoNeedsSinpe && (
                      <ComprobantInput
                        emoji="📱"
                        label="Código de confirmación SINPE"
                        hint="(últimos 4 dígitos)"
                        value={comp.sinpe}
                        onChange={(v) => setComp((c) => ({ ...c, sinpe: v }))}
                      />
                    )}
                    {mixtoNeedsTarjeta && (
                      <ComprobantInput
                        emoji="💳"
                        label="N° comprobante de tarjeta"
                        hint="(últimos 4 dígitos)"
                        value={comp.tarjeta}
                        onChange={(v) => setComp((c) => ({ ...c, tarjeta: v }))}
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* ── Dividir cuenta ── */}
        {splitMode && (
          <SplitBillSection
            total={total}
            splits={splits}
            onUpdateSplit={updateSplit}
            onSetSplits={setSplits}
          />
        )}

        </div>{/* fin contenido scrollable */}

        {/* ── Botones fijos siempre visibles ── */}
        <div className="border-t border-gray-800 px-5 pb-5 pt-3 flex gap-3 bg-gray-900 shrink-0">
          <button
            onClick={onClose}
            className="flex-none px-4 py-3 rounded-xl bg-gray-800 text-gray-400 text-sm font-semibold hover:bg-gray-700 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            disabled={!canConfirm || busy}
            className={`flex-1 py-3 rounded-xl ${confirmBtn} disabled:opacity-40 text-white font-black text-sm transition-colors active:scale-95 shadow-lg`}
          >
            {busy ? "Procesando..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function POSPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();
  const [pedidos, setPedidos]       = useState<Pedido[]>([]);
  const [loading, setLoading]       = useState(true);
  const [busy, setBusy]             = useState<string | null>(null);
  const [lastSync, setLastSync]     = useState(new Date());
  const [cancelTarget, setCancelTarget] = useState<Pedido | null>(null);
  const [pendingPayment, setPendingPayment] = useState<{ pedido: Pedido; nextEstado: Estado } | null>(null);
  const [codigoDescuento, setCodigoDescuento] = useState("1221");

  useEffect(() => {
    fetch(`/api/restaurants/${restaurantId}`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.codigoDescuento) setCodigoDescuento(d.codigoDescuento); })
      .catch(() => {});
  }, [restaurantId]);

  const fetchPedidos = useCallback(async () => {
    const res = await fetch(`/api/restaurants/${restaurantId}/pedidos?activos=true`);
    if (res.ok) {
      setPedidos(await res.json());
      setLastSync(new Date());
    }
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => {
    fetchPedidos();
    const t = setInterval(fetchPedidos, 15_000);
    return () => clearInterval(t);
  }, [fetchPedidos]);

  const advance = async (pedidoId: string, nextEstado: Estado) => {
    const pedido = pedidos.find((p) => p.id === pedidoId);
    if (!pedido) return;

    // ── Interceptar: cualquier transición que requiere elegir método de pago
    //    - Delivery saliendo → EN_CAMINO (pago anticipado antes de salir)
    //    - Cualquier canal → PAGADO (cobro final)
    const needsPayment =
      (pedido.canal === "DELIVERY" && nextEstado === "EN_CAMINO") ||
      nextEstado === "PAGADO";

    if (needsPayment) {
      setPendingPayment({ pedido, nextEstado });
      return;
    }

    // ── Avance normal con optimistic update ──────────────────────────────────
    const snapshot = pedidos;
    setPedidos((prev) =>
      prev.map((p) => p.id === pedidoId ? { ...p, estado: nextEstado } : p)
    );
    setBusy(pedidoId);

    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/pedidos/${pedidoId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: nextEstado }),
      });
      if (!res.ok) throw new Error(`Error ${res.status}`);
      await fetchPedidos();
    } catch {
      setPedidos(snapshot);
    } finally {
      setBusy(null);
    }
  };

  // ── Confirmar pago → aplicar nextEstado + navegar al ticket ──────────────
  const confirmPayment = async (metodoPago: MetodoPago, mixto?: MixtoBreakdown, comp?: Comprobantes, descuento?: number) => {
    if (!pendingPayment) return;
    const { pedido, nextEstado } = pendingPayment;

    const snapshot = pedidos;
    setPedidos((prev) =>
      prev.map((p) => p.id === pedido.id ? { ...p, estado: nextEstado } : p)
    );
    setPendingPayment(null);
    setBusy(pedido.id);

    try {
      const body: Record<string, unknown> = { estado: nextEstado, metodoPago };
      if (descuento !== undefined && descuento > 0) body.descuento = descuento;
      if (metodoPago === "MIXTO" && mixto) {
        body.montoEfectivo = mixto.efectivo;
        body.montoTarjeta  = mixto.tarjeta;
        body.montoSinpe    = mixto.sinpe;
        if (comp?.tarjeta) body.comprobanteTarjeta = comp.tarjeta;
        if (comp?.sinpe)   body.comprobanteSinpe   = comp.sinpe;
      } else if ((metodoPago === "TARJETA" || metodoPago === "SINPE") && comp?.single) {
        body.comprobante = comp.single;
      }
      const res = await fetch(`/api/restaurants/${restaurantId}/pedidos/${pedido.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`Error ${res.status}`);
      // Siempre navegar al ticket para mostrar el comprobante
      router.push(`/restaurant/${restaurantId}/pos/ticket/${pedido.id}`);
    } catch {
      setPedidos(snapshot);
    } finally {
      setBusy(null);
    }
  };

  const cancel = async (pedidoId: string) => {
    const snapshot = pedidos;
    // Optimistic: remover del board
    setPedidos((prev) => prev.filter((p) => p.id !== pedidoId));
    setCancelTarget(null);
    setBusy(pedidoId);

    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/pedidos/${pedidoId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: "CANCELADO" }),
      });
      if (!res.ok) throw new Error(`Error ${res.status}`);
      await fetchPedidos();
    } catch {
      setPedidos(snapshot);
    } finally {
      setBusy(null);
    }
  };

  // Only show columns that have relevant orders or are core flow
  const coreColumns: Estado[] = ["RECIBIDO", "LISTO_BARRA", "SERVIDO"];
  const hasDelivery = pedidos.some((p) => p.canal === "DELIVERY");
  const activeColumns = BOARD_ESTADOS.filter((e) => {
    if (e === "EN_CAMINO") return hasDelivery;
    return true;
  });

  const byEstado = Object.fromEntries(
    BOARD_ESTADOS.map((e) => [
      e,
      pedidos
        .filter((p) => p.estado === e)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    ])
  );

  const activeCount = pedidos.length;

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      {/* ── Top bar ── */}
      <div className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center gap-3 sticky top-0 z-20 shadow-lg">
        <div className="flex items-center gap-3 grow min-w-0">
          <h2 className="text-white font-bold text-base whitespace-nowrap">Panel de Órdenes</h2>
          {activeCount > 0 && (
            <>
              <span className="bg-orange-500 text-white text-xs font-black px-2 py-0.5 rounded-full">
                {activeCount}
              </span>
              <span className="text-xs text-gray-400 hidden sm:block">órdenes activas</span>
            </>
          )}
          <span className="text-xs text-gray-600 hidden sm:block">
            Actualizado {lastSync.toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </span>
        </div>
        <button
          onClick={fetchPedidos}
          className="p-2 rounded-lg text-gray-500 hover:text-gray-300 hover:bg-gray-800 transition-colors shrink-0"
          title="Refrescar"
        >
          🔄
        </button>
        <Link
          href={`/restaurant/${restaurantId}/pos/historial`}
          className="p-2 rounded-lg text-gray-500 hover:text-gray-300 hover:bg-gray-800 transition-colors shrink-0"
          title="Historial de ventas"
        >
          📊
        </Link>
        <Link
          href={`/restaurant/${restaurantId}/pos/nueva`}
          className="bg-orange-500 hover:bg-orange-400 text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-colors shadow-lg whitespace-nowrap shrink-0"
        >
          + Nueva Orden
        </Link>
      </div>

      {/* ── Board ── */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-3">
            <div className="text-4xl animate-bounce">🍽️</div>
            <p className="text-gray-500 text-sm">Cargando órdenes...</p>
          </div>
        </div>
      ) : activeCount === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4">
            <div className="text-6xl opacity-30">🧾</div>
            <p className="text-gray-500 text-lg font-medium">No hay órdenes activas</p>
            <Link
              href={`/restaurant/${restaurantId}/pos/nueva`}
              className="inline-block bg-orange-500 hover:bg-orange-400 text-white font-bold px-8 py-3 rounded-xl transition-colors"
            >
              Crear primera orden
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-x-auto p-4">
          <div className="flex gap-4 h-full" style={{ minWidth: `${activeColumns.length * 300}px` }}>
            {activeColumns.map((estado) => {
              const cfg   = CFG[estado];
              const cards = byEstado[estado] ?? [];
              return (
                <div key={estado} className="flex flex-col gap-3" style={{ width: 288, minWidth: 288 }}>
                  {/* Column header */}
                  <div className={`flex items-center justify-between px-3 py-2 rounded-xl border ${cfg.colBorder} ${cfg.colBg}`}>
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{cfg.emoji}</span>
                      <span className={`font-bold text-sm ${cfg.colHeader}`}>{cfg.label}</span>
                    </div>
                    {cards.length > 0 && (
                      <span className={`text-xs font-black px-2 py-0.5 rounded-full ${cfg.badge}`}>
                        {cards.length}
                      </span>
                    )}
                  </div>

                  {/* Cards */}
                  <div className="flex flex-col gap-3 overflow-y-auto pb-4" style={{ maxHeight: "calc(100vh - 160px)" }}>
                    {cards.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-10 text-gray-700 text-sm gap-2 border border-dashed border-gray-800 rounded-xl">
                        <span className="text-2xl opacity-30">{cfg.emoji}</span>
                        <span>Sin órdenes aquí</span>
                      </div>
                    ) : (
                      cards.map((p) => (
                        <OrderCard
                          key={p.id}
                          restaurantId={restaurantId}
                          pedido={p}
                          onAdvance={advance}
                          onCancel={() => setCancelTarget(p)}
                          busy={busy === p.id}
                        />
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Cancel modal ── */}
      {cancelTarget && (
        <CancelModal
          folio={cancelTarget.folio}
          onConfirm={() => cancel(cancelTarget.id)}
          onClose={() => setCancelTarget(null)}
        />
      )}

      {/* ── Payment modal (Delivery → En Camino  |  Cualquier canal → Pagado) ── */}
      {pendingPayment && (
        <PaymentModal
          pedido={pendingPayment.pedido}
          nextEstado={pendingPayment.nextEstado}
          onConfirm={confirmPayment}
          onClose={() => setPendingPayment(null)}
          busy={busy === pendingPayment.pedido.id}
          codigoDescuento={codigoDescuento}
        />
      )}
    </div>
  );
}
