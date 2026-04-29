"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { formatPrecioReceta } from "@/lib/inventario/conversiones";

// ─── Evaluación de estado de factura ─────────────────────────────────────────
type EstadoFactura = "PENDIENTE" | "PAGADA" | "CANCELADA" | "VENCIDA";
function evaluarEstadoFactura({
  estado,
  fechaVencimiento,
}: {
  estado: EstadoFactura;
  fechaVencimiento: string | null;
}): EstadoFactura {
  if (estado !== "PENDIENTE") return estado;
  if (fechaVencimiento && new Date(fechaVencimiento) < new Date()) return "VENCIDA";
  return "PENDIENTE";
}

// ─── Modal de Registro de Pago ────────────────────────────────────────────────

type MetodoPago = "EFECTIVO" | "TARJETA" | "SINPE" | "TRANSFERENCIA";

const METODOS_PAGO: { value: MetodoPago; emoji: string; label: string }[] = [
  { value: "EFECTIVO",      emoji: "💵", label: "Efectivo"      },
  { value: "TARJETA",       emoji: "💳", label: "Tarjeta"       },
  { value: "SINPE",         emoji: "📱", label: "SINPE"         },
  { value: "TRANSFERENCIA", emoji: "🏦", label: "Transferencia" },
];

interface PagarModalProps {
  total:     number;
  proveedor: string;
  folio:     string | null;
  onClose:   () => void;
  onConfirm: (metodo: MetodoPago, comp: string) => Promise<void>;
}

function PagarModal({ total, proveedor, folio, onClose, onConfirm }: PagarModalProps) {
  const [metodo,      setMetodo]      = useState<MetodoPago | null>(null);
  const [comprobante, setComprobante] = useState("");
  const [saving,      setSaving]      = useState(false);

  const needsComp  = metodo === "TARJETA" || metodo === "SINPE" || metodo === "TRANSFERENCIA";
  const canConfirm = metodo !== null && (!needsComp || comprobante.trim() !== "");

  const handleConfirm = async () => {
    if (!metodo) return;
    setSaving(true);
    try { await onConfirm(metodo, comprobante.trim()); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-6 space-y-5">

        {/* Encabezado */}
        <div>
          <h2 className="text-lg font-bold text-white">Registrar Pago</h2>
          <p className="text-sm text-gray-400 mt-0.5">
            {proveedor}{folio ? ` · #${folio}` : ""}
          </p>
          <p className="text-2xl font-bold text-orange-400 mt-1">
            {"₡" + total.toLocaleString("es-CR", { maximumFractionDigits: 0 })}
          </p>
        </div>

        {/* Método de pago */}
        <div className="space-y-2">
          <p className="text-xs text-gray-400 uppercase tracking-wide">Método de pago</p>
          <div className="grid grid-cols-2 gap-2">
            {METODOS_PAGO.map((m) => (
              <button
                key={m.value}
                onClick={() => { setMetodo(m.value); setComprobante(""); }}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-colors ${
                  metodo === m.value
                    ? "bg-orange-500/20 border-orange-500/60 text-orange-300"
                    : "bg-gray-800 border-gray-700 text-gray-300 hover:border-gray-500"
                }`}
              >
                <span>{m.emoji}</span>{m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Comprobante */}
        {needsComp && (
          <div className="space-y-1">
            <label className="text-xs text-gray-400 uppercase tracking-wide">
              {metodo === "SINPE"         ? "Número de comprobante SINPE"         :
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

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface ProductoItem {
  id:               string;
  nombre:           string;
  unidad:           string;
  unidadCompra:     string;
  unidadReceta:     string;
  factorConversion: number;
  costoUltimo:      number | null;
  categoria:        string | null;
}

interface FacturaItem {
  id:             string;
  productoId:     string;
  producto:       ProductoItem;
  cantidad:       number;
  precioUnit:     number;
  total:          number;
  precioAnterior: number | null;
  fechaAnterior:  string  | null;
}

interface Proveedor {
  id:          string;
  nombre:      string;
  telefono:    string | null;
  email:       string | null;
  diasCredito: number;
}

interface Factura {
  id:               string;
  folio:            string | null;
  fecha:            string;
  condicion:        "CONTADO" | "CREDITO";
  fechaVencimiento: string | null;
  subtotal:         number;
  iva:              number;
  total:            number;
  estado:           string;
  notas:            string | null;
  proveedor:        Proveedor;
  items:            FacturaItem[];
}

// ─── Mock data (fallback) ─────────────────────────────────────────────────────

const MOCK_FACTURA: Factura = {
  id:               "mock-1",
  folio:            "F-2025-001",
  fecha:            "2025-01-15T00:00:00.000Z",
  condicion:        "CREDITO",
  fechaVencimiento: "2025-02-14T00:00:00.000Z",
  subtotal:         96500,
  iva:              12545,
  total:            109045,
  estado:           "PENDIENTE",
  notas:            "Entrega en bodega principal antes de las 10am.",
  proveedor: {
    id:          "prov-1",
    nombre:      "Distribuidora Atlántico S.A.",
    telefono:    "2200-1234",
    email:       "pedidos@atlantico.cr",
    diasCredito: 30,
  },
  items: [
    {
      id: "item-1", productoId: "p1",
      producto: { id: "p1", nombre: "Salmón fresco", unidad: "kg", unidadCompra: "kg", unidadReceta: "gramo", factorConversion: 1000, costoUltimo: 8500, categoria: "Pescados" },
      cantidad: 5, precioUnit: 8500, total: 42500, precioAnterior: 8000, fechaAnterior: "2025-12-01T00:00:00.000Z",
    },
    {
      id: "item-2", productoId: "p2",
      producto: { id: "p2", nombre: "Salsa teriyaki", unidad: "galon", unidadCompra: "galon", unidadReceta: "oz", factorConversion: 128, costoUltimo: 12000, categoria: "Salsas" },
      cantidad: 3, precioUnit: 12000, total: 36000, precioAnterior: 12000, fechaAnterior: "2025-11-15T00:00:00.000Z",
    },
    {
      id: "item-3", productoId: "p3",
      producto: { id: "p3", nombre: "Arroz de sushi", unidad: "kg", unidadCompra: "kg", unidadReceta: "gramo", factorConversion: 1000, costoUltimo: 1800, categoria: "Granos" },
      cantidad: 10, precioUnit: 1800, total: 18000, precioAnterior: 2100, fechaAnterior: "2025-10-20T00:00:00.000Z",
    },
    {
      id: "item-4", productoId: "p4",
      producto: { id: "p4", nombre: "Aguacate", unidad: "unidad", unidadCompra: "unidad", unidadReceta: "unidad", factorConversion: 1, costoUltimo: 750, categoria: "Vegetales" },
      cantidad: 24, precioUnit: 750, total: 18000, precioAnterior: null, fechaAnterior: null,
    },
  ],
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ESTADO_BADGE: Record<string, string> = {
  PENDIENTE: "bg-yellow-100 text-yellow-800 border border-yellow-200",
  PAGADA:    "bg-green-100  text-green-800  border border-green-200",
  VENCIDA:   "bg-red-100    text-red-800    border border-red-200",
  CANCELADA: "bg-gray-100   text-gray-600   border border-gray-200",
};

const CONDICION_BADGE: Record<string, string> = {
  CONTADO: "bg-blue-100   text-blue-800   border border-blue-200",
  CREDITO: "bg-purple-100 text-purple-800 border border-purple-200",
};

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("es-CR", { day: "2-digit", month: "long", year: "numeric" });
}

function fmtMoney(n: number) {
  return "₡" + n.toLocaleString("es-CR", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function diasRestantes(fechaVenc: string | null): number | null {
  if (!fechaVenc) return null;
  return Math.ceil((new Date(fechaVenc).getTime() - Date.now()) / 86_400_000);
}

// ─── Price Trend Indicator ────────────────────────────────────────────────────

function PriceTrend({
  precioActual,
  precioAnterior,
  fechaAnterior,
}: {
  precioActual:   number;
  precioAnterior: number | null;
  fechaAnterior:  string  | null;
}) {
  // Sin historial
  if (precioAnterior === null) {
    return (
      <span
        title="Sin compras anteriores para comparar"
        className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-gray-700/60 border border-gray-600 text-gray-400 text-xs font-bold select-none"
      >
        ?
      </span>
    );
  }

  const diff    = precioActual - precioAnterior;
  const pct     = Math.round(Math.abs(diff / precioAnterior) * 100);
  const fecha   = fechaAnterior ? new Date(fechaAnterior).toLocaleDateString("es-CR", { day: "2-digit", month: "short", year: "numeric" }) : "";
  const tooltip = `Anterior: ${fmtMoney(precioAnterior)}${fecha ? ` (${fecha})` : ""}  •  Variación: ${diff >= 0 ? "+" : ""}${fmtMoney(diff)} (${diff >= 0 ? "+" : ""}${pct}%)`;

  if (Math.abs(diff) < 1) {
    return (
      <span
        title={tooltip}
        className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-gray-700/60 border border-gray-500 text-gray-300 text-sm font-black select-none"
      >
        =
      </span>
    );
  }

  if (diff > 0) {
    // Más caro
    return (
      <span
        title={tooltip}
        className="inline-flex flex-col items-center justify-center w-8 h-8 rounded-full bg-red-900/50 border border-red-600/70 text-red-300 select-none cursor-default"
      >
        <span className="text-xs leading-none font-black">↑</span>
        <span className="text-[9px] leading-none font-semibold">{pct}%</span>
      </span>
    );
  }

  // Más barato
  return (
    <span
      title={tooltip}
      className="inline-flex flex-col items-center justify-center w-8 h-8 rounded-full bg-green-900/50 border border-green-600/70 text-green-300 select-none cursor-default"
    >
      <span className="text-xs leading-none font-black">↓</span>
      <span className="text-[9px] leading-none font-semibold">{pct}%</span>
    </span>
  );
}

// ─── Componente ───────────────────────────────────────────────────────────────

export default function FacturaDetailPage() {
  const { restaurantId, facturaId } = useParams<{ restaurantId: string; facturaId: string }>();
  const router = useRouter();

  const [factura,     setFactura]     = useState<Factura | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [isMock,      setIsMock]      = useState(false);
  const [showModal,   setShowModal]   = useState(false);

  const fetchFactura = useCallback(async () => {
    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/compras/${facturaId}`);
      if (!res.ok) throw new Error("No encontrada");
      const data = await res.json();
      setFactura(data);
      setIsMock(false);
    } catch {
      setFactura(MOCK_FACTURA);
      setIsMock(true);
    } finally {
      setLoading(false);
    }
  }, [restaurantId, facturaId]);

  useEffect(() => { fetchFactura(); }, [fetchFactura]);

  const confirmarPago = async (metodoPago: MetodoPago, comprobante: string) => {
    if (!factura || isMock) return;
    const res = await fetch(`/api/restaurants/${restaurantId}/compras/${facturaId}`, {
      method:  "PATCH",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({
        estado: "PAGADA",
        metodoPago,
        ...(comprobante ? { comprobante } : {}),
      }),
    });
    if (res.ok) {
      const updated = await res.json();
      setFactura(updated);
    }
    setShowModal(false);
  };

  if (loading) {
    return (
      <div className="p-6 space-y-4 animate-pulse">
        <div className="h-8 bg-gray-700 rounded w-64" />
        <div className="h-40 bg-gray-700 rounded" />
        <div className="h-64 bg-gray-700 rounded" />
      </div>
    );
  }

  if (!factura) {
    return (
      <div className="p-6 text-center">
        <p className="text-gray-400">Factura no encontrada.</p>
        <button onClick={() => router.back()} className="mt-4 text-orange-400 hover:underline">
          ← Volver a Compras
        </button>
      </div>
    );
  }

  const estadoReal = evaluarEstadoFactura({ estado: factura.estado as "PENDIENTE" | "PAGADA" | "CANCELADA" | "VENCIDA", fechaVencimiento: factura.fechaVencimiento });
  const dias       = diasRestantes(factura.fechaVencimiento);
  const canPay     = estadoReal === "PENDIENTE" || estadoReal === "VENCIDA";

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => router.push(`/restaurant/${restaurantId}/compras`)}
          className="text-gray-400 hover:text-white flex items-center gap-2 transition-colors"
        >
          ← Volver a Compras
        </button>
        {canPay && !isMock && (
          <button
            onClick={() => setShowModal(true)}
            className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white text-sm rounded-lg transition-colors"
          >
            ✓ Marcar como pagada
          </button>
        )}
      </div>

      {isMock && (
        <div className="text-xs text-yellow-500 bg-yellow-900/20 border border-yellow-700/30 rounded px-3 py-2">
          ⚠️ Datos de muestra — la factura real no se encontró o no hay conexión con la API.
        </div>
      )}

      {/* Tarjeta de encabezado */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-xl font-bold text-white">
                {factura.folio ? `Factura #${factura.folio}` : "Factura sin folio"}
              </h1>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${CONDICION_BADGE[factura.condicion]}`}>
                {factura.condicion}
              </span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ESTADO_BADGE[estadoReal]}`}>
                {estadoReal}
              </span>
            </div>
            <p className="text-lg font-semibold text-orange-400">
              {factura.proveedor?.nombre ?? <span className="text-gray-500 italic">Sin proveedor</span>}
            </p>
            {factura.proveedor?.telefono && (
              <p className="text-sm text-gray-400">{factura.proveedor.telefono}</p>
            )}
          </div>
          <div className="text-right text-sm text-gray-400 space-y-1">
            <p>Fecha: <span className="text-white">{fmtDate(factura.fecha)}</span></p>
            {factura.condicion === "CREDITO" && factura.fechaVencimiento && (
              <p>
                Vence: <span className={dias !== null && dias < 0 ? "text-red-400" : "text-white"}>
                  {fmtDate(factura.fechaVencimiento)}
                </span>
                {dias !== null && (
                  <span className={`ml-2 font-medium ${dias < 0 ? "text-red-400" : dias <= 7 ? "text-yellow-400" : "text-green-400"}`}>
                    ({dias < 0 ? `${Math.abs(dias)}d vencida` : `${dias}d restantes`})
                  </span>
                )}
              </p>
            )}
            {factura.condicion === "CREDITO" && (
              <p>Plazo: <span className="text-white">{factura.proveedor?.diasCredito ?? "—"} días</span></p>
            )}
          </div>
        </div>
      </div>

      {/* Tabla de ítems */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-700">
          <h2 className="font-semibold text-white">Ítems de Compra</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            La columna "Precio en Recetas" muestra el costo por unidad de receta,
            útil para calcular el costo de fichas técnicas.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-750 text-gray-400 text-xs uppercase tracking-wide border-b border-gray-700">
                <th className="px-4 py-3 text-left">Producto</th>
                <th className="px-4 py-3 text-left">Categoría</th>
                <th className="px-4 py-3 text-right">Cantidad</th>
                <th className="px-4 py-3 text-left">Unid. Compra</th>
                <th className="px-4 py-3 text-right">Precio / u</th>
                <th className="px-4 py-3 text-right">Subtotal</th>
                <th className="px-4 py-3 text-left">Precio en Recetas</th>
                <th className="px-4 py-3 text-center" title="Comparado con la última compra de ese producto">Vs. Anterior</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700">
              {factura.items.map((item) => {
                const p = item.producto;
                const precioReceta = formatPrecioReceta(
                  item.precioUnit,        // usamos precioUnit de la factura (precio de compra)
                  p.factorConversion,
                  p.unidadReceta
                );
                return (
                  <tr key={item.id} className="hover:bg-gray-750 transition-colors">
                    <td className="px-4 py-3 font-medium text-white">{p.nombre}</td>
                    <td className="px-4 py-3 text-gray-400">{p.categoria ?? "—"}</td>
                    <td className="px-4 py-3 text-right text-white">{item.cantidad.toLocaleString("es-CR")}</td>
                    <td className="px-4 py-3">
                      <span className="bg-blue-900/40 text-blue-300 text-xs px-2 py-0.5 rounded border border-blue-700/40">
                        {p.unidadCompra}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-white">{fmtMoney(item.precioUnit)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-white">{fmtMoney(item.total)}</td>
                    <td className="px-4 py-3">
                      <span className="text-emerald-400 font-mono text-xs">
                        {precioReceta}
                      </span>
                      <span className="text-gray-500 text-xs ml-1">
                        {p.factorConversion !== 1 && (
                          <>({p.factorConversion.toLocaleString()} {p.unidadReceta}/{p.unidadCompra})</>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <PriceTrend
                        precioActual={item.precioUnit}
                        precioAnterior={item.precioAnterior}
                        fechaAnterior={item.fechaAnterior}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Totales */}
        <div className="border-t border-gray-700 px-6 py-4">
          <div className="flex justify-end">
            <div className="space-y-2 min-w-[260px]">
              <div className="flex justify-between text-sm text-gray-400">
                <span>Subtotal</span>
                <span className="text-white">{fmtMoney(factura.subtotal)}</span>
              </div>
              {factura.iva > 0 && (
                <div className="flex justify-between text-sm text-gray-400">
                  <span>IVA (13%)</span>
                  <span className="text-white">{fmtMoney(factura.iva)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold border-t border-gray-600 pt-2">
                <span className="text-white">Total</span>
                <span className="text-orange-400 text-lg">{fmtMoney(factura.total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Notas */}
      {factura.notas && (
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-4">
          <h3 className="text-sm font-medium text-gray-400 mb-1">Notas</h3>
          <p className="text-white text-sm">{factura.notas}</p>
        </div>
      )}

      {/* Modal de pago */}
      {showModal && (
        <PagarModal
          total={factura.total}
          proveedor={factura.proveedor?.nombre ?? "—"}
          folio={factura.folio}
          onClose={() => setShowModal(false)}
          onConfirm={confirmarPago}
        />
      )}

    </div>
  );
}
