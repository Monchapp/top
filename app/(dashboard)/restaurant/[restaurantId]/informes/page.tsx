"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";

type Tab = "ventas" | "compras" | "stock" | "historial";

// ─── Tipos Ventas / Compras / Stock ───────────────────────────────────────────

interface ResumenVentas {
  total: number;
  totalEfectivo: number;
  totalTarjeta: number;
  totalSinpe: number;
  cantidadVentas: number;
  byDay: Record<string, number>;
}

interface ResumenCompras {
  total: number;
  subtotal: number;
  iva: number;
  cantidadFacturas: number;
  byProveedor: Record<string, number>;
  byDay: Record<string, number>;
}

interface StockItem {
  id: string;
  cantidad: number;
  departamento: { nombre: string; tipo: string };
  producto: { nombre: string; unidad: string; stockMinimo: number; costoUltimo: number | null };
}

interface StockData {
  stock: StockItem[];
  bajoMinimo: StockItem[];
}

// ─── Tipos Historial ──────────────────────────────────────────────────────────

type TipoMovimiento =
  | "COMPRA" | "VENTA" | "TRASLADO" | "PEDIDO"
  | "FICHA_TECNICA" | "PROVEEDOR" | "PRODUCTO";

interface MovimientoEvent {
  id:          string;
  tipo:        TipoMovimiento;
  titulo:      string;
  descripcion: string;
  monto?:      number;
  fecha:       string;
  extra?:      Record<string, unknown>;
}

// ─── Config visual por tipo ───────────────────────────────────────────────────

const TIPO_CONFIG: Record<TipoMovimiento, { icon: string; label: string; color: string; bg: string }> = {
  COMPRA:       { icon: "🛒", label: "Compra",          color: "text-blue-400",    bg: "bg-blue-900/30 border-blue-700/40"    },
  VENTA:        { icon: "💰", label: "Venta",            color: "text-green-400",   bg: "bg-green-900/30 border-green-700/40"  },
  TRASLADO:     { icon: "🔄", label: "Traslado",         color: "text-purple-400",  bg: "bg-purple-900/30 border-purple-700/40"},
  PEDIDO:       { icon: "🧾", label: "Pedido",           color: "text-orange-400",  bg: "bg-orange-900/30 border-orange-700/40"},
  FICHA_TECNICA:{ icon: "📋", label: "Ficha Técnica",    color: "text-cyan-400",    bg: "bg-cyan-900/30 border-cyan-700/40"    },
  PROVEEDOR:    { icon: "🏢", label: "Proveedor",        color: "text-yellow-400",  bg: "bg-yellow-900/30 border-yellow-700/40"},
  PRODUCTO:     { icon: "📦", label: "Producto",         color: "text-gray-300",    bg: "bg-gray-800 border-gray-600"          },
};

const TIPOS_FILTRO: { value: TipoMovimiento | "TODOS"; label: string }[] = [
  { value: "TODOS",        label: "Todos"          },
  { value: "PEDIDO",       label: "🧾 Pedidos"      },
  { value: "COMPRA",       label: "🛒 Compras"      },
  { value: "VENTA",        label: "💰 Ventas"       },
  { value: "TRASLADO",     label: "🔄 Traslados"    },
  { value: "FICHA_TECNICA",label: "📋 Fichas"       },
  { value: "PROVEEDOR",    label: "🏢 Proveedores"  },
  { value: "PRODUCTO",     label: "📦 Inventario"   },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("es-CR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function fmtDateShort(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("es-CR", { day: "2-digit", month: "short", year: "numeric" });
}

function fmtTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit" });
}

// Agrupa eventos por fecha (YYYY-MM-DD)
function agruparPorDia(eventos: MovimientoEvent[]): Record<string, MovimientoEvent[]> {
  const grupos: Record<string, MovimientoEvent[]> = {};
  for (const e of eventos) {
    const dia = e.fecha.split("T")[0];
    if (!grupos[dia]) grupos[dia] = [];
    grupos[dia].push(e);
  }
  return grupos;
}

// ─── Componente Principal ─────────────────────────────────────────────────────

export default function InformesPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const [tab, setTab] = useState<Tab>("ventas");

  const [desde, setDesde] = useState(() => {
    const d = new Date(); d.setDate(1);
    return d.toISOString().split("T")[0];
  });
  const [hasta, setHasta] = useState(new Date().toISOString().split("T")[0]);

  const [loading, setLoading] = useState(false);
  const [resumenVentas,  setResumenVentas]  = useState<ResumenVentas | null>(null);
  const [resumenCompras, setResumenCompras] = useState<ResumenCompras | null>(null);
  const [stockData,      setStockData]      = useState<StockData | null>(null);

  // Historial
  const [historial,     setHistorial]     = useState<MovimientoEvent[]>([]);
  const [tipoFiltro,    setTipoFiltro]    = useState<TipoMovimiento | "TODOS">("TODOS");
  const [historialPage, setHistorialPage] = useState(1);
  const PER_PAGE = 30;

  // ── Fetch de datos ──────────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ desde, hasta });

    try {
      if (tab === "ventas") {
        const res = await fetch(`/api/restaurants/${restaurantId}/informes/ventas?${params}`);
        const data = await res.json();
        setResumenVentas(data.resumen);
      } else if (tab === "compras") {
        const res = await fetch(`/api/restaurants/${restaurantId}/informes/compras?${params}`);
        const data = await res.json();
        setResumenCompras(data.resumen);
      } else if (tab === "stock") {
        const res = await fetch(`/api/restaurants/${restaurantId}/informes/stock`);
        const data = await res.json();
        setStockData(data);
      } else if (tab === "historial") {
        const hParams = new URLSearchParams({ desde, hasta });
        if (tipoFiltro !== "TODOS") hParams.set("tipo", tipoFiltro);
        const res = await fetch(`/api/restaurants/${restaurantId}/informes/historial?${hParams}`);
        const data = await res.json();
        setHistorial(data.eventos ?? []);
        setHistorialPage(1);
      }
    } catch (err) {
      console.error("Error fetching informes:", err);
    } finally {
      setLoading(false);
    }
  }, [restaurantId, tab, desde, hasta, tipoFiltro]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const currency = (n: number) =>
    "₡" + n.toLocaleString("es-CR", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  // ── Historial paginado ──────────────────────────────────────────────────────
  const eventosPagina = historial.slice(0, historialPage * PER_PAGE);
  const hayMas = eventosPagina.length < historial.length;
  const gruposPorDia = agruparPorDia(eventosPagina);
  const diasOrdenados = Object.keys(gruposPorDia).sort((a, b) => b.localeCompare(a));

  return (
    <div className="p-6 space-y-4">
      <h2 className="text-lg font-bold text-white">Informes</h2>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-gray-900 rounded-xl border border-gray-800 w-fit">
        {(["ventas", "compras", "stock", "historial"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize ${
              tab === t ? "bg-orange-500 text-white" : "text-gray-400 hover:text-white"
            }`}
          >
            {t === "ventas"    ? "Ventas"
           : t === "compras"  ? "Compras"
           : t === "stock"    ? "Stock"
           :                    "📜 Historial"}
          </button>
        ))}
      </div>

      {/* Filtros de fecha */}
      {tab !== "stock" && (
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Desde</label>
            <input
              type="date" value={desde} onChange={(e) => setDesde(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Hasta</label>
            <input
              type="date" value={hasta} onChange={(e) => setHasta(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
            />
          </div>

          {/* Filtro tipo — solo en historial */}
          {tab === "historial" && (
            <div>
              <label className="block text-xs text-gray-400 mb-1">Tipo de movimiento</label>
              <select
                value={tipoFiltro}
                onChange={(e) => setTipoFiltro(e.target.value as TipoMovimiento | "TODOS")}
                className="px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
              >
                {TIPOS_FILTRO.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Contenido */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-gray-800 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* ── Ventas ── */}
          {tab === "ventas" && resumenVentas && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: "Total vendido", value: currency(resumenVentas.total), color: "text-white" },
                  { label: "Ventas",        value: resumenVentas.cantidadVentas.toString(), color: "text-white" },
                  { label: "Efectivo",      value: currency(resumenVentas.totalEfectivo),   color: "text-green-400" },
                  { label: "SINPE",         value: currency(resumenVentas.totalSinpe),       color: "text-orange-400" },
                ].map(({ label, value, color }) => (
                  <div key={label} className="p-4 rounded-xl bg-gray-900 border border-gray-800">
                    <p className="text-xs text-gray-500">{label}</p>
                    <p className={`text-lg font-bold mt-1 ${color}`}>{value}</p>
                  </div>
                ))}
              </div>

              {Object.keys(resumenVentas.byDay).length > 0 && (
                <div className="p-4 rounded-xl bg-gray-900 border border-gray-800">
                  <p className="text-xs text-gray-400 mb-3">Ventas por día</p>
                  <div className="space-y-1.5">
                    {Object.entries(resumenVentas.byDay)
                      .sort(([a], [b]) => a.localeCompare(b))
                      .map(([day, total]) => (
                        <div key={day} className="flex items-center gap-3">
                          <span className="text-xs text-gray-400 w-24 shrink-0">{day}</span>
                          <div className="flex-1 bg-gray-800 rounded-full h-2">
                            <div className="bg-orange-500 h-2 rounded-full"
                              style={{ width: `${Math.min(100, (total / resumenVentas.total) * 100)}%` }} />
                          </div>
                          <span className="text-xs text-gray-300 w-24 text-right shrink-0">{currency(total)}</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Compras ── */}
          {tab === "compras" && resumenCompras && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: "Total compras", value: currency(resumenCompras.total), color: "text-white" },
                  { label: "Facturas",      value: resumenCompras.cantidadFacturas.toString(), color: "text-white" },
                  { label: "Subtotal",      value: currency(resumenCompras.subtotal), color: "text-blue-400" },
                  { label: "IVA",           value: currency(resumenCompras.iva),      color: "text-gray-400" },
                ].map(({ label, value, color }) => (
                  <div key={label} className="p-4 rounded-xl bg-gray-900 border border-gray-800">
                    <p className="text-xs text-gray-500">{label}</p>
                    <p className={`text-lg font-bold mt-1 ${color}`}>{value}</p>
                  </div>
                ))}
              </div>

              {Object.keys(resumenCompras.byProveedor).length > 0 && (
                <div className="p-4 rounded-xl bg-gray-900 border border-gray-800">
                  <p className="text-xs text-gray-400 mb-3">Por proveedor</p>
                  <div className="space-y-1.5">
                    {Object.entries(resumenCompras.byProveedor)
                      .sort(([, a], [, b]) => b - a)
                      .map(([prov, total]) => (
                        <div key={prov} className="flex items-center gap-3">
                          <span className="text-xs text-gray-400 w-32 shrink-0 truncate">{prov}</span>
                          <div className="flex-1 bg-gray-800 rounded-full h-2">
                            <div className="bg-blue-500 h-2 rounded-full"
                              style={{ width: `${Math.min(100, (total / resumenCompras.total) * 100)}%` }} />
                          </div>
                          <span className="text-xs text-gray-300 w-24 text-right shrink-0">{currency(total)}</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Stock ── */}
          {tab === "stock" && stockData && (
            <div className="space-y-4">
              {stockData.bajoMinimo.length > 0 && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                  <p className="text-xs font-medium text-red-400 mb-2">
                    ⚠ {stockData.bajoMinimo.length} productos bajo stock mínimo
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {stockData.bajoMinimo.map((s) => (
                      <span key={s.id} className="text-xs bg-red-500/10 text-red-400 px-2 py-0.5 rounded border border-red-500/20">
                        {s.producto.nombre} ({s.cantidad} {s.producto.unidad})
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="rounded-xl bg-gray-900 border border-gray-800 overflow-hidden">
                <div className="grid grid-cols-12 gap-2 px-4 py-2.5 border-b border-gray-800 text-xs text-gray-500">
                  <div className="col-span-4">Producto</div>
                  <div className="col-span-3">Departamento</div>
                  <div className="col-span-2 text-right">Cantidad</div>
                  <div className="col-span-1 text-right">Unidad</div>
                  <div className="col-span-2 text-right">Costo unit.</div>
                </div>
                {stockData.stock.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-gray-500">Sin datos de stock aún</div>
                ) : (
                  stockData.stock.map((s) => {
                    const bajo = s.cantidad < s.producto.stockMinimo;
                    return (
                      <div key={s.id} className={`grid grid-cols-12 gap-2 px-4 py-2.5 border-b border-gray-800/50 last:border-0 text-sm ${bajo ? "bg-red-500/5" : ""}`}>
                        <div className="col-span-4 text-white">{s.producto.nombre}</div>
                        <div className="col-span-3 text-gray-400">{s.departamento.nombre}</div>
                        <div className={`col-span-2 text-right font-medium ${bajo ? "text-red-400" : "text-white"}`}>{s.cantidad}</div>
                        <div className="col-span-1 text-right text-gray-500">{s.producto.unidad}</div>
                        <div className="col-span-2 text-right text-gray-400">
                          {s.producto.costoUltimo != null ? currency(s.producto.costoUltimo) : "—"}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ── Historial ── */}
          {tab === "historial" && (
            <div className="space-y-6">

              {/* Contador */}
              <div className="flex items-center justify-between">
                <p className="text-xs text-gray-500">
                  {historial.length === 0
                    ? "Sin movimientos en el período seleccionado"
                    : `${historial.length} movimiento${historial.length !== 1 ? "s" : ""} encontrado${historial.length !== 1 ? "s" : ""}`}
                </p>
                {tipoFiltro !== "TODOS" && (
                  <button
                    onClick={() => setTipoFiltro("TODOS")}
                    className="text-xs text-orange-400 hover:underline"
                  >
                    Ver todos
                  </button>
                )}
              </div>

              {historial.length === 0 ? (
                <div className="text-center py-16 text-gray-600">
                  <p className="text-4xl mb-3">📜</p>
                  <p className="text-sm">No hay movimientos registrados en este período.</p>
                </div>
              ) : (
                <>
                  {/* Timeline agrupada por día */}
                  {diasOrdenados.map((dia) => (
                    <div key={dia} className="space-y-2">
                      {/* Encabezado del día */}
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-gray-400 bg-gray-900 border border-gray-800 px-2.5 py-1 rounded-full">
                          {fmtDateShort(dia + "T12:00:00")}
                        </span>
                        <div className="flex-1 h-px bg-gray-800" />
                        <span className="text-xs text-gray-600">{gruposPorDia[dia].length} evento{gruposPorDia[dia].length !== 1 ? "s" : ""}</span>
                      </div>

                      {/* Eventos del día */}
                      <div className="space-y-1.5 pl-1">
                        {gruposPorDia[dia].map((evento) => {
                          const cfg = TIPO_CONFIG[evento.tipo];
                          return (
                            <div
                              key={evento.id}
                              className="flex items-start gap-3 p-3 rounded-xl bg-gray-900 border border-gray-800 hover:border-gray-700 transition-colors"
                            >
                              {/* Hora */}
                              <span className="text-xs text-gray-600 w-12 shrink-0 pt-0.5 font-mono">
                                {fmtTime(evento.fecha)}
                              </span>

                              {/* Icono */}
                              <span className="text-base shrink-0 leading-5">{cfg.icon}</span>

                              {/* Contenido */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2 flex-wrap">
                                  <div>
                                    <span className={`inline-block text-xs px-1.5 py-0.5 rounded border font-medium mr-2 ${cfg.bg} ${cfg.color}`}>
                                      {cfg.label}
                                    </span>
                                    <span className="text-sm text-white font-medium">{evento.titulo}</span>
                                  </div>
                                  {evento.monto != null && evento.monto > 0 && (
                                    <span className={`text-sm font-bold shrink-0 ${
                                      evento.tipo === "COMPRA"  ? "text-blue-400"
                                    : evento.tipo === "VENTA"   ? "text-green-400"
                                    : evento.tipo === "PEDIDO"  ? "text-orange-400"
                                    : "text-gray-300"
                                    }`}>
                                      {currency(evento.monto)}
                                    </span>
                                  )}
                                </div>
                                {evento.descripcion && (
                                  <p className="text-xs text-gray-500 mt-0.5 truncate">{evento.descripcion}</p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  {/* Cargar más */}
                  {hayMas && (
                    <button
                      onClick={() => setHistorialPage((p) => p + 1)}
                      className="w-full py-2.5 text-sm text-gray-400 hover:text-white border border-gray-800 rounded-xl hover:border-gray-700 transition-colors"
                    >
                      Cargar más ({historial.length - eventosPagina.length} restantes)
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
