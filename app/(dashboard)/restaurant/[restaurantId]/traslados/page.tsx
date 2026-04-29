"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface TrasladoItem {
  id:       string;
  cantidad: number;
  producto: { nombre: string; unidad: string };
}

interface Traslado {
  id:        string;
  fecha:     string;
  createdAt: string;
  updatedAt: string;
  estado:    "PENDIENTE" | "COMPLETADO" | "CANCELADO";
  notas:     string | null;
  origen:    { id: string; nombre: string; tipo: string };
  destino:   { id: string; nombre: string; tipo: string };
  items:     TrasladoItem[];
}

interface Departamento {
  id:     string;
  nombre: string;
  tipo:   string;
}

// ─── Constantes ───────────────────────────────────────────────────────────────

const ESTADO_CFG = {
  PENDIENTE:  { label: "Pendiente",  cls: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20", dot: "bg-yellow-400" },
  COMPLETADO: { label: "Completado", cls: "bg-green-500/10  text-green-400  border-green-500/20",  dot: "bg-green-400"  },
  CANCELADO:  { label: "Cancelado",  cls: "bg-red-500/10    text-red-400    border-red-500/20",    dot: "bg-red-400"    },
};

const DEPT_ICON: Record<string, string> = {
  BODEGA: "🏭", COCINA: "🍳", BAR: "🍸", CUSTOM: "📦",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtFecha(iso: string) {
  return new Date(iso).toLocaleDateString("es-CR", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

function fmtHora(iso: string) {
  return new Date(iso).toLocaleTimeString("es-CR", {
    hour: "2-digit", minute: "2-digit",
  });
}

function fmtFechaHora(iso: string) {
  return `${fmtFecha(iso)} · ${fmtHora(iso)}`;
}

function tiempoRelativo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const min  = Math.floor(diff / 60_000);
  const hr   = Math.floor(min / 60);
  const dias = Math.floor(hr / 24);
  if (min < 1)   return "ahora mismo";
  if (min < 60)  return `hace ${min} min`;
  if (hr  < 24)  return `hace ${hr}h`;
  if (dias < 7)  return `hace ${dias}d`;
  return fmtFecha(iso);
}

// ─── Componente ───────────────────────────────────────────────────────────────

export default function TrasladosPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();

  const [traslados,     setTraslados]     = useState<Traslado[]>([]);
  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [expandido,     setExpandido]     = useState<string | null>(null);

  // Filtros
  const [desde,       setDesde]       = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - 30);
    return d.toISOString().split("T")[0];
  });
  const [hasta,       setHasta]       = useState(new Date().toISOString().split("T")[0]);
  const [filtroEstado, setFiltroEstado] = useState<string>("");
  const [filtroOrigen, setFiltroOrigen] = useState<string>("");
  const [filtroDest,   setFiltroDest]   = useState<string>("");

  // ── Cargar datos ─────────────────────────────────────────────────────────

  const fetchTodo = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ desde, hasta });
      if (filtroOrigen) params.set("origen",  filtroOrigen);
      if (filtroDest)   params.set("destino", filtroDest);

      const [trasRes, deptRes] = await Promise.all([
        fetch(`/api/restaurants/${restaurantId}/traslados?${params}`),
        fetch(`/api/restaurants/${restaurantId}/departamentos`),
      ]);
      const trasData = await trasRes.json();
      const deptData = await deptRes.json();
      setTraslados(Array.isArray(trasData) ? trasData : []);
      if (Array.isArray(deptData)) setDepartamentos(deptData);
    } catch { /* silencioso */ }
    finally { setLoading(false); }
  }, [restaurantId, desde, hasta, filtroOrigen, filtroDest]);

  useEffect(() => { fetchTodo(); }, [fetchTodo]);

  // ── Acciones ─────────────────────────────────────────────────────────────

  const actualizarEstado = async (id: string, estado: string) => {
    await fetch(`/api/restaurants/${restaurantId}/traslados/${id}`, {
      method:  "PATCH",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ estado }),
    });
    fetchTodo();
  };

  // ── Filtrado local por estado ─────────────────────────────────────────────

  const filtrados = filtroEstado
    ? traslados.filter((t) => t.estado === filtroEstado)
    : traslados;

  // Métricas
  const total      = traslados.length;
  const pendientes = traslados.filter((t) => t.estado === "PENDIENTE").length;
  const completados = traslados.filter((t) => t.estado === "COMPLETADO").length;

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="p-6 space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Traslados Internos</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Historial de movimientos de stock entre departamentos
          </p>
        </div>
        <button
          onClick={() => router.push(`/restaurant/${restaurantId}/traslados/nuevo`)}
          className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium transition-colors"
        >
          + Nuevo traslado
        </button>
      </div>

      {/* Métricas */}
      <div className="grid grid-cols-3 gap-3">
        <div className="p-3 rounded-xl bg-gray-900 border border-gray-800">
          <p className="text-[11px] text-gray-500 uppercase tracking-wide">Total</p>
          <p className="text-xl font-bold text-white mt-0.5">{total}</p>
        </div>
        <div className={`p-3 rounded-xl border ${pendientes > 0 ? "bg-yellow-500/5 border-yellow-500/20" : "bg-gray-900 border-gray-800"}`}>
          <p className="text-[11px] text-gray-500 uppercase tracking-wide">Pendientes</p>
          <p className={`text-xl font-bold mt-0.5 ${pendientes > 0 ? "text-yellow-400" : "text-white"}`}>{pendientes}</p>
        </div>
        <div className="p-3 rounded-xl bg-gray-900 border border-gray-800">
          <p className="text-[11px] text-gray-500 uppercase tracking-wide">Completados</p>
          <p className="text-xl font-bold text-green-400 mt-0.5">{completados}</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs text-gray-400 mb-1">Desde</label>
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Hasta</label>
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Estado</label>
          <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
          >
            <option value="">Todos</option>
            <option value="PENDIENTE">Pendiente</option>
            <option value="COMPLETADO">Completado</option>
            <option value="CANCELADO">Cancelado</option>
          </select>
        </div>
        {departamentos.length > 0 && (
          <>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Origen</label>
              <select value={filtroOrigen} onChange={(e) => setFiltroOrigen(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
              >
                <option value="">Todos</option>
                {departamentos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Destino</label>
              <select value={filtroDest} onChange={(e) => setFiltroDest(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
              >
                <option value="">Todos</option>
                {departamentos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
              </select>
            </div>
          </>
        )}
      </div>

      {/* Lista de traslados */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => <div key={i} className="h-24 rounded-xl bg-gray-800 animate-pulse" />)}
        </div>
      ) : filtrados.length === 0 ? (
        <div className="text-center py-12 text-gray-500 text-sm space-y-2">
          <p>No hay traslados en el período seleccionado</p>
          <button
            onClick={() => router.push(`/restaurant/${restaurantId}/traslados/nuevo`)}
            className="text-orange-400 hover:underline text-sm"
          >
            + Crear primer traslado
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {filtrados.map((t) => {
            const cfg      = ESTADO_CFG[t.estado];
            const abierto  = expandido === t.id;
            const esHoy    = new Date(t.createdAt).toDateString() === new Date().toDateString();

            return (
              <div
                key={t.id}
                className={`rounded-xl border transition-all ${
                  t.estado === "PENDIENTE"
                    ? "bg-yellow-500/3 border-yellow-500/15 hover:border-yellow-500/30"
                    : t.estado === "CANCELADO"
                    ? "bg-gray-900 border-gray-800 opacity-60"
                    : "bg-gray-900 border-gray-800 hover:border-gray-600"
                }`}
              >
                {/* Fila principal */}
                <button
                  className="w-full text-left p-4"
                  onClick={() => setExpandido(abierto ? null : t.id)}
                >
                  <div className="flex items-start justify-between gap-4">

                    {/* Izquierda */}
                    <div className="flex-1 min-w-0">

                      {/* Ruta origen → destino */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-white">
                          {DEPT_ICON[t.origen.tipo] ?? "📦"} {t.origen.nombre}
                        </span>
                        <span className="text-gray-500 text-sm">→</span>
                        <span className="text-sm font-semibold text-white">
                          {DEPT_ICON[t.destino.tipo] ?? "📦"} {t.destino.nombre}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded text-xs border ${cfg.cls}`}>
                          {cfg.label}
                        </span>
                        {esHoy && t.estado !== "CANCELADO" && (
                          <span className="px-1.5 py-0.5 rounded text-xs bg-blue-500/10 text-blue-400 border border-blue-500/20">
                            Hoy
                          </span>
                        )}
                      </div>

                      {/* Resumen de ítems */}
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {t.items.slice(0, 4).map((item) => (
                          <span key={item.id} className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded">
                            {item.producto.nombre}: <span className="text-gray-300 font-medium">{item.cantidad} {item.producto.unidad}</span>
                          </span>
                        ))}
                        {t.items.length > 4 && (
                          <span className="text-xs text-gray-500 px-1">+{t.items.length - 4} más</span>
                        )}
                      </div>
                    </div>

                    {/* Derecha: timestamp + chevron */}
                    <div className="text-right shrink-0 flex flex-col items-end gap-1">
                      <span className="text-xs text-gray-500">{tiempoRelativo(t.createdAt)}</span>
                      <span className="text-gray-600 text-xs">{abierto ? "▲" : "▼"}</span>
                    </div>
                  </div>
                </button>

                {/* Panel expandido: timeline + detalles */}
                {abierto && (
                  <div className="px-4 pb-4 space-y-4 border-t border-gray-800 pt-4">

                    {/* Timeline de estados */}
                    <div className="space-y-2">
                      <p className="text-[11px] text-gray-500 uppercase tracking-wide">Historial</p>
                      <div className="relative pl-5 space-y-3">

                        {/* Línea vertical */}
                        <div className="absolute left-1.5 top-1 bottom-1 w-px bg-gray-700" />

                        {/* Creado */}
                        <div className="flex items-start gap-3">
                          <div className="w-3 h-3 rounded-full bg-blue-400 mt-0.5 shrink-0 relative z-10" />
                          <div>
                            <p className="text-xs font-medium text-white">Traslado creado</p>
                            <p className="text-xs text-gray-500">{fmtFechaHora(t.createdAt)}</p>
                          </div>
                        </div>

                        {/* Confirmado / Cancelado */}
                        {t.estado === "COMPLETADO" && (
                          <div className="flex items-start gap-3">
                            <div className="w-3 h-3 rounded-full bg-green-400 mt-0.5 shrink-0 relative z-10" />
                            <div>
                              <p className="text-xs font-medium text-green-400">✓ Traslado confirmado · stock actualizado</p>
                              <p className="text-xs text-gray-500">{fmtFechaHora(t.updatedAt)}</p>
                            </div>
                          </div>
                        )}
                        {t.estado === "CANCELADO" && (
                          <div className="flex items-start gap-3">
                            <div className="w-3 h-3 rounded-full bg-red-400 mt-0.5 shrink-0 relative z-10" />
                            <div>
                              <p className="text-xs font-medium text-red-400">✗ Traslado cancelado</p>
                              <p className="text-xs text-gray-500">{fmtFechaHora(t.updatedAt)}</p>
                            </div>
                          </div>
                        )}
                        {t.estado === "PENDIENTE" && (
                          <div className="flex items-start gap-3">
                            <div className="w-3 h-3 rounded-full bg-yellow-400/50 border border-yellow-400 mt-0.5 shrink-0 relative z-10" />
                            <div>
                              <p className="text-xs text-yellow-400">En espera de confirmación…</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Ítems completos */}
                    <div className="space-y-1.5">
                      <p className="text-[11px] text-gray-500 uppercase tracking-wide">Productos trasladados</p>
                      <div className="rounded-xl bg-gray-800/60 overflow-hidden">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-[10px] text-gray-500 uppercase tracking-wide border-b border-gray-700">
                              <th className="px-3 py-2 text-left">Producto</th>
                              <th className="px-3 py-2 text-right">Cantidad</th>
                              <th className="px-3 py-2 text-left">Unidad</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-700/50">
                            {t.items.map((item) => (
                              <tr key={item.id}>
                                <td className="px-3 py-2 text-white">{item.producto.nombre}</td>
                                <td className="px-3 py-2 text-right font-medium text-orange-300">{item.cantidad}</td>
                                <td className="px-3 py-2 text-gray-400">{item.producto.unidad}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Notas */}
                    {t.notas && (
                      <div className="px-3 py-2 rounded-lg bg-gray-800/60 text-xs text-gray-400">
                        📝 {t.notas}
                      </div>
                    )}

                    {/* Metadatos */}
                    <div className="flex flex-wrap gap-4 text-xs text-gray-600">
                      <span>ID: <span className="font-mono">{t.id.slice(0, 8)}…</span></span>
                      <span>Fecha registrada: {fmtFecha(t.fecha)}</span>
                    </div>

                    {/* Acciones PENDIENTE */}
                    {t.estado === "PENDIENTE" && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => actualizarEstado(t.id, "COMPLETADO")}
                          className="flex-1 py-2 rounded-xl bg-green-600/20 border border-green-500/30 text-green-400 text-sm font-medium hover:bg-green-600/30 transition-colors"
                        >
                          ✓ Confirmar traslado
                        </button>
                        <button
                          onClick={() => actualizarEstado(t.id, "CANCELADO")}
                          className="px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm hover:bg-red-500/20 transition-colors"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
