"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface Departamento {
  id: string;
  nombre: string;
  tipo: string;
}

interface StockEntry {
  id: string;
  departamentoId: string;
  cantidad: number;
  departamento: { id: string; nombre: string; tipo: string };
}

interface Producto {
  id: string;
  nombre: string;
  unidad: string;
  tipo: "INSUMO" | "PRODUCTO" | "AMBOS";
  categoria: string | null;
  stockMinimo: number;
  costoUltimo: number | null;
  stock: StockEntry[];
}

// ─── Constantes UI ────────────────────────────────────────────────────────────

const TIPO_LABELS = { INSUMO: "Insumo", PRODUCTO: "Producto", AMBOS: "Ambos" };
const TIPO_COLORS = {
  INSUMO:   "bg-blue-500/10 text-blue-400",
  PRODUCTO: "bg-green-500/10 text-green-400",
  AMBOS:    "bg-orange-500/10 text-orange-400",
};

const DEPT_ICON: Record<string, string> = {
  BODEGA: "🏭", COCINA: "🍳", BAR: "🍸", CUSTOM: "📦",
};

const fmtMoney = (n: number) =>
  n.toLocaleString("es-CR", { style: "currency", currency: "CRC", maximumFractionDigits: 0 });

// ─── Modal: Reporte de Existencias (ver + actualizar) ─────────────────────────

type ReporteMode = "reporte" | "ajuste";

interface ConteoModalProps {
  restaurantId:  string;
  productos:     Producto[];
  departamentos: Departamento[];
  onClose:       () => void;
  onDone:        () => void;
}

function ConteoModal({ restaurantId, productos, departamentos, onClose, onDone }: ConteoModalProps) {
  const [modo,    setModo]    = useState<ReporteMode>("reporte");
  // null = General (todos los departamentos) — solo disponible en modo reporte
  const [deptId,  setDeptId]  = useState<string | null>(null);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [saving,  setSaving]  = useState(false);
  const [mensaje, setMensaje] = useState("");

  const dept = departamentos.find((d) => d.id === deptId);

  // Al cambiar dept o modo, reinicializar valores editables
  useEffect(() => {
    if (modo === "ajuste" && deptId) {
      const init: Record<string, string> = {};
      for (const p of productos) {
        const entry = p.stock.find((s) => s.departamentoId === deptId);
        init[p.id] = entry ? String(entry.cantidad) : "0";
      }
      setValores(init);
    }
  }, [deptId, productos, modo]);

  // Stock visible en el scope seleccionado
  const getStockScope = (p: Producto): number => {
    if (deptId === null) return p.stock.reduce((sum, s) => sum + s.cantidad, 0);
    return p.stock.find((s) => s.departamentoId === deptId)?.cantidad ?? 0;
  };

  // Ordenar: con stock > 0 primero (por nombre), luego sin stock (por nombre)
  const sorted = [...productos].sort((a, b) => {
    const hasA = getStockScope(a) > 0 ? 1 : 0;
    const hasB = getStockScope(b) > 0 ? 1 : 0;
    if (hasA !== hasB) return hasB - hasA;
    return a.nombre.localeCompare(b.nombre, "es");
  });

  const conStock = sorted.filter((p) => getStockScope(p) > 0);
  const sinStock = sorted.filter((p) => getStockScope(p) === 0);

  const valorVisible = productos.reduce(
    (s, p) => s + getStockScope(p) * (p.costoUltimo ?? 0), 0
  );

  const handleSave = async () => {
    if (!deptId) return;
    setSaving(true);
    setMensaje("");
    try {
      const ajustes = productos.map((p) => ({
        departamentoId: deptId,
        productoId:     p.id,
        cantidad:       parseFloat(valores[p.id] ?? "0") || 0,
      }));
      const res = await fetch(`/api/restaurants/${restaurantId}/inventario/ajuste`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ ajustes }),
      });
      if (res.ok) {
        setMensaje(`✓ Existencias actualizadas para ${dept?.nombre}`);
        setTimeout(() => { onDone(); }, 1200);
      } else {
        setMensaje("Error al guardar. Intenta de nuevo.");
      }
    } catch {
      setMensaje("Error de conexión.");
    } finally {
      setSaving(false);
    }
  };

  const switchModo = (m: ReporteMode) => {
    setModo(m);
    if (m === "ajuste" && !deptId) setDeptId(departamentos[0]?.id ?? null);
    if (m === "reporte") setDeptId(null);
  };

  // ── Sección con stock (usada en los 3 variantes del cuerpo) ────────────────

  const SeccionConStock = ({ items }: { items: Producto[] }) => (
    <>
      <div className="px-2 pt-1 pb-0.5 flex items-center gap-2">
        <span className="w-1.5 h-1.5 rounded-full bg-green-400 inline-block" />
        <span className="text-[10px] font-semibold text-green-400 uppercase tracking-wider">
          Con existencias ({items.length})
        </span>
      </div>
      {items.map((p) => {
        const qty      = getStockScope(p);
        const bajoMin  = qty > 0 && qty < p.stockMinimo && p.stockMinimo > 0;
        const nuevoVal = parseFloat(valores[p.id] ?? "") || 0;
        const cambio   = modo === "ajuste" ? nuevoVal - qty : 0;
        const isEditing = modo === "ajuste";

        return (
          <div
            key={p.id}
            className={`px-2 py-2 rounded-lg border transition-colors ${
              bajoMin
                ? "bg-red-500/5 border-red-500/20"
                : "bg-green-500/5 border-green-500/10 hover:bg-gray-800"
            } ${isEditing ? "grid grid-cols-[1fr_100px_72px] gap-2 items-center" : "grid grid-cols-[1fr_auto] gap-2 items-start"}`}
          >
            {/* Nombre + meta */}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm text-white font-medium truncate">{p.nombre}</span>
                {p.categoria && <span className="text-xs text-gray-500">{p.categoria}</span>}
                {bajoMin && <span className="text-[10px] text-red-400">⚠ bajo mín ({p.stockMinimo})</span>}
                {isEditing && cambio !== 0 && !isNaN(cambio) && (
                  <span className={`text-xs font-medium ${cambio > 0 ? "text-green-400" : "text-red-400"}`}>
                    {cambio > 0 ? `+${cambio.toFixed(2)}` : cambio.toFixed(2)}
                  </span>
                )}
              </div>
              {/* En General: pills por dept */}
              {!isEditing && deptId === null && p.stock.filter((s) => s.cantidad > 0).length > 0 && (
                <div className="flex gap-1 mt-1 flex-wrap">
                  {p.stock.filter((s) => s.cantidad > 0).map((s) => (
                    <span key={s.id} className="text-[10px] bg-gray-800 text-gray-300 px-1.5 py-0.5 rounded">
                      {DEPT_ICON[s.departamento.tipo] ?? "📦"} {s.departamento.nombre}:{" "}
                      <strong>{s.cantidad % 1 === 0 ? s.cantidad : s.cantidad.toFixed(2)}</strong>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Cantidad (editable o solo lectura) */}
            {isEditing ? (
              <>
                <input
                  type="number" min={0} step={0.01}
                  value={valores[p.id] ?? "0"}
                  onChange={(e) => setValores((prev) => ({ ...prev, [p.id]: e.target.value }))}
                  className="w-full px-2 py-1 rounded-lg bg-gray-900 border border-gray-700 text-white text-sm text-right outline-none focus:border-orange-500"
                />
                <div className="text-xs text-gray-400 text-center">{p.unidad}</div>
              </>
            ) : (
              <div className="text-right shrink-0">
                <span className={`text-sm font-bold tabular-nums ${bajoMin ? "text-red-400" : "text-green-400"}`}>
                  {qty % 1 === 0 ? qty : qty.toFixed(2)}
                </span>
                <span className="text-xs text-gray-500 ml-1">{p.unidad}</span>
              </div>
            )}
          </div>
        );
      })}
    </>
  );

  const SeccionSinStock = ({ items }: { items: Producto[] }) => (
    <>
      <div className="px-2 pt-3 pb-0.5 flex items-center gap-2">
        <span className="w-1.5 h-1.5 rounded-full bg-gray-600 inline-block" />
        <span className="text-[10px] font-semibold text-gray-600 uppercase tracking-wider">
          Sin existencias ({items.length})
        </span>
      </div>
      {items.map((p) => {
        const totalGen = p.stock.reduce((sum, s) => sum + s.cantidad, 0);
        const nuevoVal = parseFloat(valores[p.id] ?? "") || 0;
        const isEditing = modo === "ajuste";
        return (
          <div
            key={p.id}
            className={`opacity-35 hover:opacity-70 transition-opacity px-2 py-1.5 rounded-lg ${
              isEditing
                ? "grid grid-cols-[1fr_100px_72px] gap-2 items-center bg-gray-800/20"
                : "flex items-center justify-between"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm text-gray-400 truncate">{p.nombre}</span>
              {p.categoria && <span className="text-xs text-gray-600">{p.categoria}</span>}
              {!isEditing && deptId !== null && totalGen > 0 && (
                <span className="text-[10px] text-gray-600">· total: {totalGen}</span>
              )}
              {isEditing && nuevoVal > 0 && (
                <span className="text-xs font-medium text-green-400">+{nuevoVal.toFixed(2)}</span>
              )}
            </div>
            {isEditing ? (
              <>
                <input
                  type="number" min={0} step={0.01}
                  value={valores[p.id] ?? "0"}
                  onChange={(e) => setValores((prev) => ({ ...prev, [p.id]: e.target.value }))}
                  className="w-full px-2 py-1 rounded-lg bg-gray-900 border border-gray-700 text-gray-400 text-sm text-right outline-none focus:border-orange-500 focus:opacity-100"
                />
                <div className="text-xs text-gray-600 text-center">{p.unidad}</div>
              </>
            ) : (
              <span className="text-sm text-gray-600 tabular-nums shrink-0">0 {p.unidad}</span>
            )}
          </div>
        );
      })}
    </>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">

        {/* ── Header ── */}
        <div className="p-5 border-b border-gray-800">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white">📦 Reporte de Existencias</h2>
              <p className="text-xs text-gray-400 mt-0.5">
                {modo === "reporte"
                  ? "Consulta visual del inventario — ítems con stock destacados, sin stock opacados."
                  : "Ingresa las cantidades físicas actuales. Se sobreescribirá el stock registrado."}
              </p>
            </div>
            {/* Toggle modo */}
            <div className="flex rounded-lg overflow-hidden border border-gray-700 shrink-0">
              <button
                onClick={() => switchModo("reporte")}
                className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                  modo === "reporte"
                    ? "bg-indigo-600 text-white"
                    : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                }`}
              >
                👁 Ver reporte
              </button>
              <button
                onClick={() => switchModo("ajuste")}
                className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                  modo === "ajuste"
                    ? "bg-orange-500 text-white"
                    : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                }`}
              >
                ✏ Actualizar
              </button>
            </div>
          </div>
        </div>

        {/* ── Selector dept + métricas ── */}
        <div className="px-5 pt-4 pb-2 space-y-3">
          <div>
            <label className="text-xs text-gray-400 uppercase tracking-wide mb-1.5 block">
              {modo === "reporte" ? "Scope del reporte" : "Departamento a actualizar"}
            </label>
            <div className="flex flex-wrap gap-2">
              {/* General: solo en modo reporte */}
              {modo === "reporte" && (
                <button
                  onClick={() => setDeptId(null)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors border ${
                    deptId === null
                      ? "bg-indigo-500/20 border-indigo-500/60 text-indigo-300"
                      : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-500"
                  }`}
                >
                  🏠 General
                </button>
              )}
              {departamentos.map((d) => (
                <button
                  key={d.id}
                  onClick={() => setDeptId(d.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors border ${
                    deptId === d.id
                      ? "bg-indigo-500/20 border-indigo-500/60 text-indigo-300"
                      : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-500"
                  }`}
                >
                  {DEPT_ICON[d.tipo] ?? "📦"} {d.nombre}
                </button>
              ))}
            </div>
          </div>

          {/* Métricas resumen */}
          <div className="grid grid-cols-3 gap-2">
            <div className="px-3 py-2 rounded-lg bg-green-500/5 border border-green-500/15 text-center">
              <p className="text-[10px] text-gray-500 uppercase">Con stock</p>
              <p className="text-base font-bold text-green-400">{conStock.length}</p>
            </div>
            <div className="px-3 py-2 rounded-lg bg-gray-800/50 border border-gray-700/50 text-center">
              <p className="text-[10px] text-gray-500 uppercase">Sin stock</p>
              <p className="text-base font-bold text-gray-500">{sinStock.length}</p>
            </div>
            <div className="px-3 py-2 rounded-lg bg-orange-500/5 border border-orange-500/15 text-center">
              <p className="text-[10px] text-gray-500 uppercase">Valor</p>
              <p className="text-xs font-bold text-orange-400">{fmtMoney(valorVisible)}</p>
            </div>
          </div>
        </div>

        {/* ── Lista productos ── */}
        <div className="flex-1 overflow-y-auto px-5 pb-2 space-y-0.5">
          {conStock.length > 0  && <SeccionConStock  items={conStock} />}
          {sinStock.length > 0  && <SeccionSinStock  items={sinStock} />}
          {productos.length === 0 && (
            <p className="text-center text-sm text-gray-500 py-8">No hay productos en el inventario.</p>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="p-5 border-t border-gray-800 space-y-3">
          {mensaje && (
            <p className={`text-sm text-center font-medium ${mensaje.startsWith("✓") ? "text-green-400" : "text-red-400"}`}>
              {mensaje}
            </p>
          )}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={saving}
              className="flex-1 py-2 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 text-sm hover:bg-gray-700 transition-colors"
            >
              {modo === "reporte" ? "Cerrar" : "Cancelar"}
            </button>
            {modo === "ajuste" && deptId && (
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-white text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {saving ? "Guardando…" : `✓ Guardar existencias (${dept?.nombre ?? ""})`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Modal: Cierre de Inventario ──────────────────────────────────────────────

interface RebajaCierre {
  productoId:       string;
  nombre:           string;
  unidad:           string;
  cantidadRebajada: number;
  stockResultante:  number;
}

interface CierreModalProps {
  restaurantId:  string;
  departamentos: Departamento[];
  onClose:       () => void;
  onDone:        () => void;
}

function CierreModal({ restaurantId, departamentos, onClose, onDone }: CierreModalProps) {
  const hoy = new Date().toISOString().split("T")[0];
  const [fecha,     setFecha]     = useState(hoy);
  const [deptId,    setDeptId]    = useState(departamentos[0]?.id ?? "");
  const [procesando, setProcesando] = useState(false);
  const [resultado, setResultado] = useState<{
    pedidosProcesados: number;
    rebajas:           RebajaCierre[];
    mensaje?:          string;
  } | null>(null);
  const [error, setError] = useState("");

  const dept = departamentos.find((d) => d.id === deptId);

  const handleProcesar = async () => {
    setProcesando(true);
    setError("");
    setResultado(null);
    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/inventario/cierre`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ fecha, departamentoId: deptId }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setResultado(data);
      } else {
        setError(data.error ?? "Error al procesar el cierre");
      }
    } catch {
      setError("Error de conexión");
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col">

        {/* Header */}
        <div className="p-5 border-b border-gray-800">
          <h2 className="text-lg font-bold text-white">📊 Cierre de Inventario</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Rebaja automática de materias primas según ventas del POS y fichas técnicas.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">

          {/* Configuración */}
          {!resultado && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5 uppercase tracking-wide">Fecha</label>
                  <input
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5 uppercase tracking-wide">Departamento a rebajar</label>
                  <select
                    value={deptId}
                    onChange={(e) => setDeptId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500"
                  >
                    {departamentos.map((d) => (
                      <option key={d.id} value={d.id}>
                        {DEPT_ICON[d.tipo] ?? "📦"} {d.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Info */}
              <div className="p-3 rounded-xl bg-blue-500/5 border border-blue-500/20 text-xs text-blue-300 space-y-1">
                <p className="font-semibold">¿Cómo funciona?</p>
                <p>• Busca todos los pedidos <strong>PAGADOS</strong> en la fecha seleccionada</p>
                <p>• Por cada ítem vendido, consulta su <strong>ficha técnica</strong></p>
                <p>• Rebaja los ingredientes del stock en <strong>{dept?.nombre ?? "—"}</strong></p>
                <p className="text-yellow-400 mt-1">⚠ Ejecutar una sola vez por día. No se puede deshacer.</p>
              </div>

              {error && (
                <p className="text-sm text-red-400 text-center">{error}</p>
              )}
            </div>
          )}

          {/* Resultado */}
          {resultado && (
            <div className="space-y-4">
              <div className={`p-3 rounded-xl border text-sm text-center font-medium ${
                resultado.rebajas.length > 0
                  ? "bg-green-500/10 border-green-500/20 text-green-400"
                  : "bg-yellow-500/10 border-yellow-500/20 text-yellow-400"
              }`}>
                {resultado.mensaje ?? `✓ Cierre procesado · ${resultado.pedidosProcesados} pedido${resultado.pedidosProcesados !== 1 ? "s" : ""} · ${resultado.rebajas.length} producto${resultado.rebajas.length !== 1 ? "s" : ""} rebajado${resultado.rebajas.length !== 1 ? "s" : ""}`}
              </div>

              {resultado.rebajas.length > 0 && (
                <div className="space-y-1">
                  {/* Encabezados */}
                  <div className="grid grid-cols-[1fr_90px_90px] gap-2 px-2 pb-1">
                    <span className="text-[10px] text-gray-500 uppercase tracking-wide">Producto</span>
                    <span className="text-[10px] text-gray-500 uppercase tracking-wide text-right">Rebajado</span>
                    <span className="text-[10px] text-gray-500 uppercase tracking-wide text-right">Stock final</span>
                  </div>
                  {resultado.rebajas.map((r) => (
                    <div
                      key={r.productoId}
                      className="grid grid-cols-[1fr_90px_90px] gap-2 items-center px-2 py-1.5 rounded-lg bg-gray-800/50"
                    >
                      <span className="text-sm text-white truncate">{r.nombre}</span>
                      <span className="text-xs text-red-400 text-right tabular-nums">
                        −{r.cantidadRebajada.toFixed(3)} {r.unidad}
                      </span>
                      <span className={`text-xs text-right tabular-nums font-medium ${
                        r.stockResultante < 0 ? "text-red-400" : "text-gray-300"
                      }`}>
                        {r.stockResultante.toFixed(3)} {r.unidad}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-gray-800 flex gap-3">
          <button
            onClick={resultado ? onDone : onClose}
            className="flex-1 py-2 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 text-sm hover:bg-gray-700 transition-colors"
          >
            {resultado ? "Cerrar" : "Cancelar"}
          </button>
          {!resultado && (
            <button
              onClick={handleProcesar}
              disabled={procesando || !deptId || !fecha}
              className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {procesando ? "Procesando…" : "▶ Procesar Cierre"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────────

export default function InventarioPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();

  const [productos,     setProductos]     = useState<Producto[]>([]);
  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [showForm,      setShowForm]      = useState(false);
  const [showConteo,    setShowConteo]    = useState(false);
  const [showCierre,    setShowCierre]    = useState(false);
  const [filtroTipo,    setFiltroTipo]    = useState<string>("TODOS");
  const [filtroDept,    setFiltroDept]    = useState<string | null>(null);

  const [form, setForm] = useState({
    nombre: "", unidad: "kg", tipo: "INSUMO", categoria: "", stockMinimo: "0",
  });

  // ── Cargar datos ─────────────────────────────────────────────────────────

  const fetchTodo = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, deptRes] = await Promise.all([
        fetch(`/api/restaurants/${restaurantId}/inventario`),
        fetch(`/api/restaurants/${restaurantId}/departamentos`),
      ]);
      const prodData = await prodRes.json();
      const deptData = await deptRes.json();
      if (Array.isArray(prodData)) setProductos(prodData);
      if (Array.isArray(deptData)) setDepartamentos(deptData);
    } catch { /* silencioso */ }
    finally { setLoading(false); }
  }, [restaurantId]);

  useEffect(() => { fetchTodo(); }, [fetchTodo]);

  // ── Crear producto ────────────────────────────────────────────────────────

  const crear = async () => {
    if (!form.nombre.trim() || !form.unidad.trim()) return;
    await fetch(`/api/restaurants/${restaurantId}/inventario`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, stockMinimo: parseFloat(form.stockMinimo) || 0 }),
    });
    setForm({ nombre: "", unidad: "kg", tipo: "INSUMO", categoria: "", stockMinimo: "0" });
    setShowForm(false);
    fetchTodo();
  };

  const eliminar = async (id: string) => {
    if (!confirm("¿Eliminar este producto?")) return;
    await fetch(`/api/restaurants/${restaurantId}/inventario/${id}`, { method: "DELETE" });
    fetchTodo();
  };



  // ── Stock helpers ─────────────────────────────────────────────────────────

  const getStockTotal = (p: Producto) => p.stock.reduce((s, e) => s + e.cantidad, 0);
  const getStockDept  = (p: Producto, id: string) => p.stock.find((s) => s.departamentoId === id)?.cantidad ?? 0;
  const stockMostrado = (p: Producto) => filtroDept ? getStockDept(p, filtroDept) : getStockTotal(p);

  // ── Filtros ───────────────────────────────────────────────────────────────

  const filtrados = productos.filter((p) => filtroTipo === "TODOS" || p.tipo === filtroTipo);

  const valorTotal   = filtrados.reduce((s, p) => s + stockMostrado(p) * (p.costoUltimo ?? 0), 0);
  const bajoMinimo   = filtrados.filter((p) => stockMostrado(p) < p.stockMinimo && p.stockMinimo > 0);
  const sinStockDept = filtrados.filter((p) => filtroDept && getStockDept(p, filtroDept) === 0);
  const deptActivo   = departamentos.find((d) => d.id === filtroDept);

  if (loading) {
    return (
      <div className="p-6 space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 rounded-xl bg-gray-800 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="p-6 space-y-5">

      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Inventario</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {filtroDept
              ? `Vista por departamento · ${deptActivo?.nombre ?? ""}`
              : "Vista general · todos los departamentos"}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setShowCierre(true)}
            className="px-3 py-2 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 text-sm font-medium transition-colors border border-indigo-500/30"
            title="Rebaja automática de inventario según ventas del día"
          >
            📊 Cierre de Inventario
          </button>
          <button
            onClick={() => setShowConteo(true)}
            className="px-3 py-2 rounded-lg bg-orange-500/10 hover:bg-orange-500/20 text-orange-300 text-sm font-medium transition-colors border border-orange-500/20"
            title="Reportar existencias físicas actuales"
          >
            📦 Reporte de Existencias
          </button>
          <button
            onClick={() => setShowForm(!showForm)}
            className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium transition-colors"
          >
            + Nuevo producto
          </button>
        </div>
      </div>

      {/* ── Métricas rápidas ── */}
      <div className="grid grid-cols-3 gap-3">
        <div className="p-3 rounded-xl bg-gray-900 border border-gray-800">
          <p className="text-[11px] text-gray-500 uppercase tracking-wide">Productos</p>
          <p className="text-xl font-bold text-white mt-0.5">{filtrados.length}</p>
        </div>
        <div className={`p-3 rounded-xl border ${bajoMinimo.length > 0 ? "bg-red-500/5 border-red-500/20" : "bg-gray-900 border-gray-800"}`}>
          <p className="text-[11px] text-gray-500 uppercase tracking-wide">Stock bajo</p>
          <p className={`text-xl font-bold mt-0.5 ${bajoMinimo.length > 0 ? "text-red-400" : "text-white"}`}>
            {bajoMinimo.length}
          </p>
        </div>
        <div className="p-3 rounded-xl bg-gray-900 border border-gray-800">
          <p className="text-[11px] text-gray-500 uppercase tracking-wide">Valor estimado</p>
          <p className="text-sm font-bold text-orange-400 mt-0.5">{fmtMoney(valorTotal)}</p>
        </div>
      </div>

      {/* ── Filtro por TIPO ── */}
      <div className="flex flex-wrap gap-2">
        {["TODOS", "INSUMO", "PRODUCTO", "AMBOS"].map((t) => (
          <button
            key={t}
            onClick={() => setFiltroTipo(t)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              filtroTipo === t ? "bg-orange-500 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"
            }`}
          >
            {t === "TODOS" ? "Todos" : TIPO_LABELS[t as keyof typeof TIPO_LABELS]}
          </button>
        ))}
      </div>

      {/* ── Filtro por DEPARTAMENTO ── */}
      {departamentos.length > 0 && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-[11px] text-gray-500 uppercase tracking-wide mr-1">Departamento:</span>
          <button
            onClick={() => setFiltroDept(null)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              filtroDept === null ? "bg-indigo-500 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"
            }`}
          >
            🏠 General
          </button>
          {departamentos.map((d) => (
            <button
              key={d.id}
              onClick={() => setFiltroDept(d.id === filtroDept ? null : d.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                filtroDept === d.id ? "bg-indigo-500 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"
              }`}
            >
              {DEPT_ICON[d.tipo] ?? "📦"} {d.nombre}
            </button>
          ))}
          <button
            onClick={() => router.push(`/restaurant/${restaurantId}/traslados/nuevo`)}
            className="ml-auto px-3 py-1 rounded-full text-xs font-medium bg-gray-800 text-orange-400 hover:bg-gray-700 transition-colors border border-orange-500/20"
          >
            ↔ Nuevo traslado
          </button>
        </div>
      )}

      {/* Aviso sin stock en dept */}
      {filtroDept && sinStockDept.length > 0 && (
        <div className="px-3 py-2 rounded-lg bg-yellow-500/5 border border-yellow-500/20 text-xs text-yellow-400">
          ⚠ {sinStockDept.length} producto{sinStockDept.length !== 1 ? "s" : ""} sin stock en{" "}
          <strong>{deptActivo?.nombre}</strong>
        </div>
      )}

      {/* ── Formulario nuevo producto ── */}
      {showForm && (
        <div className="p-4 rounded-xl bg-gray-900 border border-gray-800 space-y-3">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Nombre *</label>
              <input
                type="text" value={form.nombre}
                onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                placeholder="Harina de trigo"
                className="w-full px-2.5 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-600 outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Unidad *</label>
              <select
                value={form.unidad}
                onChange={(e) => setForm((f) => ({ ...f, unidad: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500"
              >
                {["kg", "g", "L", "mL", "unidad", "botella", "caja", "bolsa", "lata"].map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Tipo</label>
              <select
                value={form.tipo}
                onChange={(e) => setForm((f) => ({ ...f, tipo: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500"
              >
                <option value="INSUMO">Insumo (cocina)</option>
                <option value="PRODUCTO">Producto (venta directa)</option>
                <option value="AMBOS">Ambos</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Categoría</label>
              <input
                type="text" value={form.categoria}
                onChange={(e) => setForm((f) => ({ ...f, categoria: e.target.value }))}
                placeholder="Lácteos, Carnes…"
                className="w-full px-2.5 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-600 outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Stock mínimo</label>
              <input
                type="number" value={form.stockMinimo}
                onChange={(e) => setForm((f) => ({ ...f, stockMinimo: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={crear} className="px-4 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium">Crear</button>
            <button onClick={() => setShowForm(false)} className="px-4 py-1.5 rounded-lg bg-gray-800 text-gray-400 text-sm">Cancelar</button>
          </div>
        </div>
      )}

      {/* ── Lista de productos ── */}
      {filtrados.length === 0 ? (
        <div className="text-center py-12 space-y-3">
          <p className="text-gray-500 text-sm">
            {productos.length === 0
              ? "No hay productos en el inventario todavía."
              : "No hay productos que coincidan con el filtro."}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtrados.map((prod) => {
            const stockAct     = stockMostrado(prod);
            const totalGen     = getStockTotal(prod);
            const bajoMin      = stockAct < prod.stockMinimo && prod.stockMinimo > 0;
            const sinStockHere = filtroDept && stockAct === 0;

            return (
              <div
                key={prod.id}
                className={`p-4 rounded-xl border transition-colors ${
                  sinStockHere
                    ? "border-gray-700/40 bg-gray-900/40 opacity-60"
                    : bajoMin
                    ? "border-red-500/30 bg-red-500/5"
                    : "border-gray-800 bg-gray-900"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-white">{prod.nombre}</span>
                      <span className={`px-1.5 py-0.5 rounded text-xs ${TIPO_COLORS[prod.tipo]}`}>
                        {TIPO_LABELS[prod.tipo]}
                      </span>
                      {prod.categoria && <span className="text-xs text-gray-500">{prod.categoria}</span>}
                      {bajoMin   && <span className="px-1.5 py-0.5 rounded text-xs bg-red-500/10 text-red-400">⚠ Stock bajo</span>}
                      {sinStockHere && <span className="px-1.5 py-0.5 rounded text-xs bg-gray-700 text-gray-500">Sin stock aquí</span>}
                    </div>

                    <div className="flex flex-wrap gap-4 mt-1.5">
                      <span className="text-xs text-gray-400">Unidad: <span className="text-gray-300">{prod.unidad}</span></span>
                      {filtroDept ? (
                        <>
                          <span className={`text-xs font-medium ${bajoMin ? "text-red-400" : sinStockHere ? "text-gray-600" : "text-gray-300"}`}>
                            En <strong>{deptActivo?.nombre}</strong>: {stockAct} {prod.unidad}
                          </span>
                          {totalGen !== stockAct && (
                            <span className="text-xs text-gray-600">Total general: {totalGen} {prod.unidad}</span>
                          )}
                        </>
                      ) : (
                        <span className={`text-xs font-medium ${bajoMin ? "text-red-400" : "text-gray-300"}`}>
                          Stock total: {stockAct} {prod.unidad}
                        </span>
                      )}
                      {prod.stockMinimo > 0 && (
                        <span className="text-xs text-gray-600">Mín: {prod.stockMinimo} {prod.unidad}</span>
                      )}
                      {prod.costoUltimo != null && (
                        <span className="text-xs text-gray-600">Último costo: {fmtMoney(prod.costoUltimo)}/{prod.unidad}</span>
                      )}
                    </div>

                    {/* Pills de departamento clickeables (solo vista General) */}
                    {!filtroDept && prod.stock.length > 0 && (
                      <div className="flex gap-1.5 mt-2 flex-wrap">
                        {prod.stock.map((s) => (
                          <button
                            key={s.id}
                            onClick={() => setFiltroDept(s.departamentoId)}
                            title={`Ver inventario de ${s.departamento.nombre}`}
                            className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white px-2 py-0.5 rounded transition-colors"
                          >
                            {DEPT_ICON[s.departamento.tipo] ?? "📦"} {s.departamento.nombre}: {s.cantidad}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => eliminar(prod.id)}
                    className="text-gray-600 hover:text-red-400 transition-colors text-sm ml-2 shrink-0"
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Modales ── */}
      {showConteo && productos.length > 0 && departamentos.length > 0 && (
        <ConteoModal
          restaurantId={restaurantId}
          productos={productos}
          departamentos={departamentos}
          onClose={() => setShowConteo(false)}
          onDone={() => { setShowConteo(false); fetchTodo(); }}
        />
      )}

      {showCierre && departamentos.length > 0 && (
        <CierreModal
          restaurantId={restaurantId}
          departamentos={departamentos}
          onClose={() => setShowCierre(false)}
          onDone={() => { setShowCierre(false); fetchTodo(); }}
        />
      )}
    </div>
  );
}
