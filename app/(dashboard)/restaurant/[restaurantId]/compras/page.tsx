"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
// ─── Tipos locales (antes en lib/contabilidad/types) ─────────────────────────
type EstadoFactura = "PENDIENTE" | "PAGADA" | "CANCELADA" | "VENCIDA";

interface FacturaCompra {
  id: string;
  restaurantId: string;
  proveedorId: string;
  proveedor: { id: string; nombre: string; telefono: string | null; diasCredito: number };
  folio: string | null;
  fecha: string;
  condicion: "CONTADO" | "CREDITO";
  fechaVencimiento: string | null;
  subtotal: number;
  iva: number;
  total: number;
  estado: EstadoFactura;
  notas: string | null;
  items: unknown[];
  createdAt: string;
  updatedAt: string;
}

function evaluarEstado(f: FacturaCompra): EstadoFactura {
  if (f.estado !== "PENDIENTE") return f.estado;
  if (f.fechaVencimiento && new Date(f.fechaVencimiento) < new Date()) return "VENCIDA";
  return "PENDIENTE";
}

function calcularDashboard(facturas: FacturaCompra[]) {
  const ahora = new Date();
  const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
  let totalCuentasPorPagar = 0;
  let cantidadPendientes = 0;
  let cantidadVencidas = 0;
  let totalVencido = 0;
  let comprasDelMes = 0;
  for (const f of facturas) {
    const estado = evaluarEstado(f);
    if (estado === "PENDIENTE") { totalCuentasPorPagar += f.total; cantidadPendientes++; }
    if (estado === "VENCIDA")   { totalCuentasPorPagar += f.total; cantidadVencidas++;   totalVencido += f.total; }
    if (new Date(f.fecha) >= inicioMes) comprasDelMes += f.total;
  }
  return { totalCuentasPorPagar, cantidadPendientes, cantidadVencidas, totalVencido, comprasDelMes };
}

// ─── Modal de Registro de Pago ────────────────────────────────────────────────

type MetodoPago = "EFECTIVO" | "TARJETA" | "SINPE" | "TRANSFERENCIA";

const METODOS: { value: MetodoPago; emoji: string; label: string }[] = [
  { value: "EFECTIVO",      emoji: "💵", label: "Efectivo"      },
  { value: "TARJETA",       emoji: "💳", label: "Tarjeta"       },
  { value: "SINPE",         emoji: "📱", label: "SINPE"         },
  { value: "TRANSFERENCIA", emoji: "🏦", label: "Transferencia" },
];

interface PagarModalProps {
  factura: FacturaCompra;
  onClose: () => void;
  onConfirm: (metodoPago: MetodoPago, comprobante: string) => Promise<void>;
}

function PagarModal({ factura, onClose, onConfirm }: PagarModalProps) {
  const [metodo,      setMetodo]      = useState<MetodoPago | null>(null);
  const [comprobante, setComprobante] = useState("");
  const [saving,      setSaving]      = useState(false);

  const needsComp = metodo === "TARJETA" || metodo === "SINPE" || metodo === "TRANSFERENCIA";
  const canConfirm = metodo !== null && (!needsComp || comprobante.trim() !== "");

  const handleConfirm = async () => {
    if (!metodo) return;
    setSaving(true);
    try {
      await onConfirm(metodo, comprobante.trim());
    } finally {
      setSaving(false);
    }
  };

  const fmtTotal = factura.total.toLocaleString("es-CR", {
    style: "currency", currency: "CRC", maximumFractionDigits: 0,
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-6 space-y-5">

        {/* Encabezado */}
        <div>
          <h2 className="text-lg font-bold text-white">Registrar Pago</h2>
          <p className="text-sm text-gray-400 mt-0.5">
            {factura.proveedor?.nombre ?? "—"}
            {factura.folio ? ` · #${factura.folio}` : ""}
          </p>
          <p className="text-2xl font-bold text-orange-400 mt-1">{fmtTotal}</p>
        </div>

        {/* Método de pago */}
        <div className="space-y-2">
          <p className="text-xs text-gray-400 uppercase tracking-wide">Método de pago</p>
          <div className="grid grid-cols-2 gap-2">
            {METODOS.map((m) => (
              <button
                key={m.value}
                onClick={() => { setMetodo(m.value); setComprobante(""); }}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-colors ${
                  metodo === m.value
                    ? "bg-orange-500/20 border-orange-500/60 text-orange-300"
                    : "bg-gray-800 border-gray-700 text-gray-300 hover:border-gray-500"
                }`}
              >
                <span>{m.emoji}</span>
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Comprobante (solo TARJETA o SINPE) */}
        {needsComp && (
          <div className="space-y-1">
            <label className="text-xs text-gray-400 uppercase tracking-wide">
              {metodo === "SINPE"         ? "Número de comprobante SINPE"        :
               metodo === "TRANSFERENCIA" ? "Número de transferencia / referencia" :
                                            "Últimos 4 dígitos / referencia"}
            </label>
            <input
              type="text"
              value={comprobante}
              onChange={(e) => setComprobante(e.target.value)}
              placeholder={
                metodo === "SINPE"         ? "Ej: 2312345678"   :
                metodo === "TRANSFERENCIA" ? "Ej: TRF-00123456" :
                                             "Ej: 1234"
              }
              autoFocus
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500 placeholder:text-gray-600"
            />
          </div>
        )}

        {/* Botones */}
        <div className="flex gap-3 pt-1">
          <button
            onClick={onClose}
            disabled={saving}
            className="flex-1 py-2 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 text-sm hover:bg-gray-700 transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            disabled={!canConfirm || saving}
            className="flex-1 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? "Guardando…" : "✓ Confirmar pago"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Mock data para desarrollo / demostración ────────────────────────────────
// Se usa como fallback cuando la API no devuelve datos. Coherente con un
// restaurante de cocina asiática (Taiko).

function diasAtras(n: number) {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}
function diasAdelante(n: number) {
  return new Date(Date.now() + n * 86_400_000).toISOString();
}

const MOCK: FacturaCompra[] = [
  {
    id: "m1", restaurantId: "", proveedorId: "p1",
    proveedor: { id: "p1", nombre: "Distribuidora Atlántico S.A.", telefono: "8888-0001", diasCredito: 30 },
    folio: "FAC-0041", fecha: diasAtras(45),
    condicion: "CREDITO", fechaVencimiento: diasAtras(15),   // ← VENCIDA
    subtotal: 85_000, iva: 0, total: 85_000, estado: "PENDIENTE",
    notas: "Salmón fresco (5 kg), atún lomo (3 kg), camarones 21-25 (4 kg)",
    items: [], createdAt: diasAtras(45), updatedAt: diasAtras(45),
  },
  {
    id: "m2", restaurantId: "", proveedorId: "p2",
    proveedor: { id: "p2", nombre: "Arrocera y Granos del Sur", telefono: "8888-0002", diasCredito: 15 },
    folio: "FAC-0089", fecha: diasAtras(10),
    condicion: "CREDITO", fechaVencimiento: diasAdelante(5),  // ← PENDIENTE
    subtotal: 32_000, iva: 0, total: 32_000, estado: "PENDIENTE",
    notas: "Arroz de sushi (25 kg), panko (10 kg), ajonjolí (2 kg)",
    items: [], createdAt: diasAtras(10), updatedAt: diasAtras(10),
  },
  {
    id: "m3", restaurantId: "", proveedorId: "p3",
    proveedor: { id: "p3", nombre: "Vegetales Frescos Tico", telefono: "8888-0003", diasCredito: 0 },
    folio: "FAC-0102", fecha: diasAtras(3),
    condicion: "CONTADO", fechaVencimiento: null,
    subtotal: 18_500, iva: 0, total: 18_500, estado: "PAGADA",
    notas: "Aguacate (8 kg), pepino (5 kg), zanahoria (6 kg), mango (4 kg)",
    items: [], createdAt: diasAtras(3), updatedAt: diasAtras(2),
  },
  {
    id: "m4", restaurantId: "", proveedorId: "p1",
    proveedor: { id: "p1", nombre: "Distribuidora Atlántico S.A.", telefono: "8888-0001", diasCredito: 30 },
    folio: "FAC-0044", fecha: diasAtras(5),
    condicion: "CREDITO", fechaVencimiento: diasAdelante(25),  // ← PENDIENTE
    subtotal: 62_000, iva: 0, total: 62_000, estado: "PENDIENTE",
    notas: "Salmón ahumado (2 kg), piel de salmón (1 kg), algas nori (50 hojas)",
    items: [], createdAt: diasAtras(5), updatedAt: diasAtras(5),
  },
  {
    // Factura de salsas en galones y litros — referencia para fichas técnicas
    id: "m7", restaurantId: "", proveedorId: "p6",
    proveedor: { id: "p6", nombre: "Pacific Foods Distribuidora", telefono: "8888-0006", diasCredito: 0 },
    folio: "FAC-0071", fecha: diasAtras(1),
    condicion: "CONTADO", fechaVencimiento: null,
    subtotal: 90_500, iva: 11_765, total: 102_265, estado: "PAGADA",
    notas: "Salsa teriyaki (3 galones), aceite de ajonjolí (5 L), vinagre de sushi (8 L) — Unidad: galón/litro",
    items: [], createdAt: diasAtras(1), updatedAt: diasAtras(1),
  },
  {
    id: "m5", restaurantId: "", proveedorId: "p4",
    proveedor: { id: "p4", nombre: "Insumos de Cocina Oriental", telefono: "8888-0004", diasCredito: 0 },
    folio: "FAC-0055", fecha: diasAtras(2),
    condicion: "CONTADO", fechaVencimiento: null,
    subtotal: 27_800, iva: 0, total: 27_800, estado: "PAGADA",
    notas: "Spicy mayo (3 kg), mirin (2 L), sake para cocinar (1 L)",
    items: [], createdAt: diasAtras(2), updatedAt: diasAtras(2),
  },
  {
    id: "m6", restaurantId: "", proveedorId: "p5",
    proveedor: { id: "p5", nombre: "Agroexportadora Caribe", telefono: "8888-0005", diasCredito: 45 },
    folio: "FAC-0022", fecha: diasAtras(60),
    condicion: "CREDITO", fechaVencimiento: diasAtras(15),   // ← VENCIDA
    subtotal: 41_000, iva: 0, total: 41_000, estado: "PENDIENTE",
    notas: "Edamame (10 kg), wakame seco (2 kg), alga kombu (1 kg)",
    items: [], createdAt: diasAtras(60), updatedAt: diasAtras(60),
  },
];

// ─── Badge de estado ─────────────────────────────────────────────────────────

const ESTADO_BADGE: Record<EstadoFactura, { label: string; cls: string }> = {
  PENDIENTE: { label: "Pendiente", cls: "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20" },
  PAGADA:    { label: "Pagada",    cls: "bg-green-500/10 text-green-400 border border-green-500/20"   },
  CANCELADA: { label: "Cancelada", cls: "bg-gray-500/10 text-gray-400 border border-gray-500/20"     },
  VENCIDA:   { label: "Vencida",   cls: "bg-red-500/10 text-red-400 border border-red-500/20"        },
};

const CONDICION_BADGE = {
  CONTADO: "bg-blue-500/10 text-blue-400",
  CREDITO: "bg-purple-500/10 text-purple-400",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  n.toLocaleString("es-CR", { style: "currency", currency: "CRC", maximumFractionDigits: 0 });

function diasRestantes(fechaVencimiento: string): number {
  return Math.ceil(
    (new Date(fechaVencimiento).getTime() - Date.now()) / 86_400_000
  );
}

// ─── Componente ──────────────────────────────────────────────────────────────

export default function ComprasPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();

  const [rawFacturas, setRawFacturas]   = useState<FacturaCompra[]>(MOCK);
  const [loading, setLoading]           = useState(true);
  const [filtroEstado, setFiltroEstado] = useState<EstadoFactura | "">("");
  const [modalFactura, setModalFactura] = useState<FacturaCompra | null>(null);
  const [desde, setDesde] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - 30);
    return d.toISOString().split("T")[0];
  });
  const [hasta, setHasta] = useState(new Date().toISOString().split("T")[0]);

  // ── Estados calculados + métricas ─────────────────────────────────────────
  const facturasConEstado = rawFacturas.map((f) => ({ ...f, estado: evaluarEstado(f) }));
  const dashboard = calcularDashboard(facturasConEstado);
  const facturasFiltradas = filtroEstado
    ? facturasConEstado.filter((f) => f.estado === filtroEstado)
    : facturasConEstado;

  // ── Fetch ─────────────────────────────────────────────────────────────────
  const fetchFacturas = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ desde, hasta });
      if (filtroEstado) params.set("estado", filtroEstado);
      const res  = await fetch(`/api/restaurants/${restaurantId}/compras?${params}`);
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) setRawFacturas(data);
      // Si el API devuelve vacío mantenemos el mock para la demo
    } catch {
      // Mantiene mock data si falla la red
    } finally {
      setLoading(false);
    }
  }, [restaurantId, desde, hasta, filtroEstado]);

  useEffect(() => { fetchFacturas(); }, [fetchFacturas]);

  const registrarPago = async (
    id: string,
    metodoPago: MetodoPago,
    comprobante: string
  ) => {
    await fetch(`/api/restaurants/${restaurantId}/compras/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        estado: "PAGADA",
        metodoPago,
        ...(comprobante ? { comprobante } : {}),
      }),
    });
    setModalFactura(null);
    fetchFacturas();
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="p-6 space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Facturas de Compra</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Gestión de proveedores · Cuentas por pagar · Control contable
          </p>
        </div>
        <button
          onClick={() => router.push(`/restaurant/${restaurantId}/compras/nueva`)}
          className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium transition-colors"
        >
          + Nueva factura
        </button>
      </div>

      {/* ── Dashboard Financiero ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

        {/* Cuentas por Pagar */}
        <div className="p-4 rounded-xl bg-gray-900 border border-gray-800 space-y-1">
          <p className="text-xs text-gray-500 uppercase tracking-wide">Cuentas por Pagar</p>
          <p className="text-2xl font-bold text-white">{fmt(dashboard.totalCuentasPorPagar)}</p>
          <p className="text-xs text-gray-400">
            {dashboard.cantidadPendientes} pendiente{dashboard.cantidadPendientes !== 1 ? "s" : ""} ·{" "}
            {dashboard.cantidadVencidas > 0 ? (
              <span className="text-red-400 font-medium">{dashboard.cantidadVencidas} vencida{dashboard.cantidadVencidas !== 1 ? "s" : ""}</span>
            ) : (
              <span className="text-green-400">sin vencidas</span>
            )}
          </p>
        </div>

        {/* Total Vencido */}
        <div className={`p-4 rounded-xl border space-y-1 ${
          dashboard.totalVencido > 0
            ? "bg-red-500/5 border-red-500/20"
            : "bg-gray-900 border-gray-800"
        }`}>
          <p className="text-xs text-gray-500 uppercase tracking-wide">Total Vencido</p>
          <p className={`text-2xl font-bold ${dashboard.totalVencido > 0 ? "text-red-400" : "text-gray-500"}`}>
            {fmt(dashboard.totalVencido)}
          </p>
          <p className="text-xs text-gray-400">
            {dashboard.totalVencido > 0
              ? "⚠ Requiere pago inmediato"
              : "✓ Sin facturas vencidas"}
          </p>
        </div>

        {/* Compras del Mes */}
        <div className="p-4 rounded-xl bg-gray-900 border border-gray-800 space-y-1">
          <p className="text-xs text-gray-500 uppercase tracking-wide">Compras del Mes</p>
          <p className="text-2xl font-bold text-white">{fmt(dashboard.comprasDelMes)}</p>
          <p className="text-xs text-gray-400">
            {new Date().toLocaleDateString("es-CR", { month: "long", year: "numeric" })}
          </p>
        </div>
      </div>

      {/* ── Filtros ── */}
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs text-gray-400 mb-1">Desde</label>
          <input type="date" value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Hasta</label>
          <input type="date" value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Estado</label>
          <select value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value as EstadoFactura | "")}
            className="px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
          >
            <option value="">Todos</option>
            <option value="PENDIENTE">Pendiente</option>
            <option value="VENCIDA">Vencida</option>
            <option value="PAGADA">Pagada</option>
            <option value="CANCELADA">Cancelada</option>
          </select>
        </div>
      </div>

      {/* ── Tabla de facturas ── */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-gray-800 animate-pulse" />
          ))}
        </div>
      ) : !Array.isArray(facturasFiltradas) || facturasFiltradas.length === 0 ? (
        <div className="text-center py-12 text-gray-500 text-sm">
          No hay facturas en el período seleccionado
        </div>
      ) : (
        <div className="space-y-2">
          {facturasFiltradas.map((f) => {
            const badge   = ESTADO_BADGE[f.estado] ?? ESTADO_BADGE.PENDIENTE;
            const condBadge = CONDICION_BADGE[f.condicion];
            const diasRest = f.fechaVencimiento ? diasRestantes(f.fechaVencimiento) : null;

            return (
              <div
                key={f.id}
                onClick={() => router.push(`/restaurant/${restaurantId}/compras/${f.id}`)}
                className={`p-4 rounded-xl border transition-colors cursor-pointer group ${
                  f.estado === "VENCIDA"
                    ? "bg-red-500/5 border-red-500/20 hover:border-red-400/40"
                    : "bg-gray-900 border-gray-800 hover:border-gray-600"
                }`}
              >
                <div className="flex items-start justify-between gap-4">

                  {/* Columna izquierda */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-white truncate">
                        {f.proveedor.nombre}
                      </span>
                      {f.folio && (
                        <span className="text-xs text-gray-500">#{f.folio}</span>
                      )}
                      <span className={`px-1.5 py-0.5 rounded text-xs ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-xs ${condBadge}`}>
                        {f.condicion}
                      </span>
                    </div>

                    {/* Fechas */}
                    <div className="flex flex-wrap gap-3 mt-1 text-xs text-gray-400">
                      <span>Emisión: {new Date(f.fecha).toLocaleDateString("es-CR")}</span>

                      {f.fechaVencimiento && (
                        <span className={
                          f.estado === "VENCIDA"
                            ? "text-red-400 font-medium"
                            : diasRest !== null && diasRest <= 7
                            ? "text-yellow-400 font-medium"
                            : ""
                        }>
                          Vence: {new Date(f.fechaVencimiento).toLocaleDateString("es-CR")}
                          {f.estado !== "PAGADA" && f.estado !== "CANCELADA" && diasRest !== null && (
                            <span className="ml-1">
                              {diasRest < 0
                                ? `(hace ${Math.abs(diasRest)} días)`
                                : diasRest === 0
                                ? "(hoy)"
                                : `(en ${diasRest} días)`}
                            </span>
                          )}
                        </span>
                      )}
                    </div>

                    {/* Notas */}
                    {f.notas && (
                      <p className="text-xs text-gray-500 mt-1 truncate">{f.notas}</p>
                    )}
                  </div>

                  {/* Columna derecha */}
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-base font-bold text-white">
                      {fmt(f.total)}
                    </span>

                    {f.estado === "PENDIENTE" && !f.id.startsWith("m") && (
                      <button
                        onClick={(e) => { e.stopPropagation(); setModalFactura(f); }}
                        className="px-2.5 py-1 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 text-xs hover:bg-green-500/20 transition-colors whitespace-nowrap"
                      >
                        Marcar pagada
                      </button>
                    )}

                    {f.estado === "VENCIDA" && !f.id.startsWith("m") && (
                      <button
                        onClick={(e) => { e.stopPropagation(); setModalFactura(f); }}
                        className="px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs hover:bg-red-500/20 transition-colors whitespace-nowrap"
                      >
                        Registrar pago
                      </button>
                    )}

                    <span className="text-gray-600 group-hover:text-gray-400 text-sm transition-colors">→</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Nota sobre mock data */}
      {rawFacturas[0]?.id?.startsWith("mock") && (
        <p className="text-center text-xs text-gray-600 italic">
          Mostrando datos de ejemplo. Las facturas reales aparecerán aquí una vez registradas.
        </p>
      )}

      {/* Modal de pago */}
      {modalFactura && (
        <PagarModal
          factura={modalFactura}
          onClose={() => setModalFactura(null)}
          onConfirm={(metodo, comp) => registrarPago(modalFactura.id, metodo, comp)}
        />
      )}
    </div>
  );
}
