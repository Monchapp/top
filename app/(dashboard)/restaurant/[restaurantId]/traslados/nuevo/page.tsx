"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { useValidacionTraslado } from "@/lib/inventario/useKardex";
import type { Ubicacion, ProductoInventario, DetalleTraslado } from "@/lib/inventario/types";

// ─── Mock data (fallback cuando la API no tiene datos aún) ────────────────────

const MOCK_UBICACIONES: Ubicacion[] = [
  { id: "u1", restaurantId: "", nombre: "Bodega Principal",  tipo: "BODEGA"       },
  { id: "u2", restaurantId: "", nombre: "Bodega Fría",       tipo: "BODEGA"       },
  { id: "u3", restaurantId: "", nombre: "Cocina",            tipo: "COCINA"       },
  { id: "u4", restaurantId: "", nombre: "Bar",               tipo: "BAR"          },
  { id: "u5", restaurantId: "", nombre: "Contabilidad",      tipo: "CONTABILIDAD" },
  { id: "u6", restaurantId: "", nombre: "Limpieza",          tipo: "LIMPIEZA"     },
];

const MOCK_PRODUCTOS: ProductoInventario[] = [
  {
    id: "p1", nombre: "Salmón fresco", unidad: "kg", tipo: "INSUMO",
    categoria: "Pescados", stockMinimo: 2, costoUltimo: 8500,
    stock: [{ ubicacionId: "u1", ubicacion: { nombre: "Bodega Principal", tipo: "BODEGA" }, productoId: "p1", producto: { nombre: "Salmón fresco", unidad: "kg" }, cantidad: 12, costoPromedio: 8500, valorTotal: 102000 }],
  },
  {
    id: "p2", nombre: "Alitas de pollo", unidad: "kg", tipo: "INSUMO",
    categoria: "Carnes", stockMinimo: 3, costoUltimo: 3200,
    stock: [{ ubicacionId: "u1", ubicacion: { nombre: "Bodega Principal", tipo: "BODEGA" }, productoId: "p2", producto: { nombre: "Alitas de pollo", unidad: "kg" }, cantidad: 20, costoPromedio: 3200, valorTotal: 64000 }],
  },
  {
    id: "p3", nombre: "Arroz de sushi", unidad: "kg", tipo: "INSUMO",
    categoria: "Granos", stockMinimo: 5, costoUltimo: 1800,
    stock: [{ ubicacionId: "u1", ubicacion: { nombre: "Bodega Principal", tipo: "BODEGA" }, productoId: "p3", producto: { nombre: "Arroz de sushi", unidad: "kg" }, cantidad: 30, costoPromedio: 1800, valorTotal: 54000 }],
  },
  {
    id: "p4", nombre: "Cajas empaque To-Go", unidad: "unidades", tipo: "PRODUCTO",
    categoria: "Empaque", stockMinimo: 50, costoUltimo: 120,
    stock: [{ ubicacionId: "u1", ubicacion: { nombre: "Bodega Principal", tipo: "BODEGA" }, productoId: "p4", producto: { nombre: "Cajas empaque To-Go", unidad: "unidades" }, cantidad: 200, costoPromedio: 120, valorTotal: 24000 }],
  },
  {
    id: "p5", nombre: "Aguacate", unidad: "kg", tipo: "INSUMO",
    categoria: "Vegetales", stockMinimo: 2, costoUltimo: 2400,
    stock: [{ ubicacionId: "u2", ubicacion: { nombre: "Bodega Fría", tipo: "BODEGA" }, productoId: "p5", producto: { nombre: "Aguacate", unidad: "kg" }, cantidad: 8, costoPromedio: 2400, valorTotal: 19200 }],
  },
  {
    id: "p6", nombre: "Camarones 21-25", unidad: "kg", tipo: "INSUMO",
    categoria: "Mariscos", stockMinimo: 2, costoUltimo: 9800,
    stock: [{ ubicacionId: "u2", ubicacion: { nombre: "Bodega Fría", tipo: "BODEGA" }, productoId: "p6", producto: { nombre: "Camarones 21-25", unidad: "kg" }, cantidad: 6, costoPromedio: 9800, valorTotal: 58800 }],
  },
  {
    id: "p7", nombre: "Salsa teriyaki", unidad: "L", tipo: "INSUMO",
    categoria: "Salsas", stockMinimo: 1, costoUltimo: 3500,
    stock: [{ ubicacionId: "u1", ubicacion: { nombre: "Bodega Principal", tipo: "BODEGA" }, productoId: "p7", producto: { nombre: "Salsa teriyaki", unidad: "L" }, cantidad: 10, costoPromedio: 3500, valorTotal: 35000 }],
  },
  {
    id: "p8", nombre: "Jabón desengrasante", unidad: "L", tipo: "INSUMO",
    categoria: "Limpieza", stockMinimo: 1, costoUltimo: 850,
    stock: [{ ubicacionId: "u1", ubicacion: { nombre: "Bodega Principal", tipo: "BODEGA" }, productoId: "p8", producto: { nombre: "Jabón desengrasante", unidad: "L" }, cantidad: 5, costoPromedio: 850, valorTotal: 4250 }],
  },
];

// ─── UI helpers ───────────────────────────────────────────────────────────────

const TIPO_ICON: Record<string, string> = {
  BODEGA: "🏭", COCINA: "🍳", BAR: "🍸",
  CONTABILIDAD: "📊", LIMPIEZA: "🧹", CUSTOM: "📦",
};

const TIPO_COLOR: Record<string, string> = {
  BODEGA:       "border-orange-500/40 bg-orange-500/5",
  COCINA:       "border-blue-500/40 bg-blue-500/5",
  BAR:          "border-purple-500/40 bg-purple-500/5",
  CONTABILIDAD: "border-green-500/40 bg-green-500/5",
  LIMPIEZA:     "border-gray-500/40 bg-gray-500/5",
  CUSTOM:       "border-gray-600/40 bg-gray-900",
};

const fmt = (n: number) =>
  n.toLocaleString("es-CR", { style: "currency", currency: "CRC", maximumFractionDigits: 0 });

const itemVacio = (): Omit<DetalleTraslado, "id"> => ({
  productoId: "", cantidad: 0, unidad: "", costoUnitario: 0, costoTotal: 0,
});

// ─── Componente ──────────────────────────────────────────────────────────────

export default function NuevoTrasladoPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();

  const [ubicaciones,  setUbicaciones]  = useState<Ubicacion[]>(MOCK_UBICACIONES);
  const [productos,    setProductos]    = useState<ProductoInventario[]>(MOCK_PRODUCTOS);
  const [loadingDatos, setLoadingDatos] = useState(true);
  const [guardando,    setGuardando]    = useState(false);

  const [origenId,  setOrigenId]  = useState("");
  const [destinoId, setDestinoId] = useState("");
  const [notas,     setNotas]     = useState("");
  const [items,     setItems]     = useState<Omit<DetalleTraslado, "id">[]>([itemVacio()]);

  // ── Cargar datos reales (con fallback a mock) ─────────────────────────────
  useEffect(() => {
    async function cargar() {
      setLoadingDatos(true);
      try {
        const [deptRes, prodRes] = await Promise.all([
          fetch(`/api/restaurants/${restaurantId}/departamentos`),
          fetch(`/api/restaurants/${restaurantId}/inventario`),
        ]);
        const deptData = await deptRes.json();
        const prodData = await prodRes.json();
        if (Array.isArray(deptData) && deptData.length > 0) setUbicaciones(deptData);
        if (Array.isArray(prodData) && prodData.length > 0) setProductos(prodData);
      } catch {
        /* mantiene mock data */
      } finally {
        setLoadingDatos(false);
      }
    }
    cargar();
  }, [restaurantId]);

  // ── Stock del origen para validación en tiempo real ───────────────────────
  // La API real devuelve `departamentoId`; el mock usa `ubicacionId`.
  // Normalizamos para soportar ambos.
  const stockOrigen = useMemo(() => {
    if (!origenId) return [];
    return (Array.isArray(productos) ? productos : []).flatMap((p) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const stockEntries = (Array.isArray(p.stock) ? p.stock : []) as any[];
      return stockEntries
        .filter((s) => (s.departamentoId ?? s.ubicacionId) === origenId)
        .map((s) => ({
          ...s,
          // garantiza que ambos campos existan para compatibilidad con useValidacionTraslado
          ubicacionId: s.ubicacionId ?? s.departamentoId,
          productoId:  s.productoId  ?? p.id,
        }));
    });
  }, [productos, origenId]);

  const nombreProductos = useMemo(
    () => Object.fromEntries((Array.isArray(productos) ? productos : []).map((p) => [p.id, p.nombre])),
    [productos]
  );

  const { valido, errores } = useValidacionTraslado(
    items.filter((i) => i.productoId && i.cantidad > 0),
    stockOrigen,
    nombreProductos
  );

  // ── Costo total ───────────────────────────────────────────────────────────
  const costoTotal = useMemo(
    () => (Array.isArray(items) ? items : []).reduce((s, i) => s + (i.costoTotal ?? 0), 0),
    [items]
  );

  // ── Helpers de ítems ──────────────────────────────────────────────────────
  const actualizarItem = useCallback(
    (idx: number, campo: keyof Omit<DetalleTraslado, "id">, valor: string | number) => {
      setItems((prev) => {
        const next = [...prev];
        const item = { ...next[idx], [campo]: valor };
        if (campo === "productoId") {
          const prod = (Array.isArray(productos) ? productos : []).find((p) => p.id === valor);
          item.unidad        = prod?.unidad ?? "";
          item.costoUnitario = prod?.costoUltimo ?? 0;
          item.costoTotal    = item.cantidad * item.costoUnitario;
        }
        if (campo === "cantidad") {
          item.costoTotal = (Number(valor) || 0) * item.costoUnitario;
        }
        next[idx] = item;
        return next;
      });
    },
    [productos]
  );

  const getDisponible = useCallback(
    (productoId: string) =>
      stockOrigen.find((s) => s.productoId === productoId)?.cantidad ?? 0,
    [stockOrigen]
  );

  // ── Guardar ───────────────────────────────────────────────────────────────
  // "COMPLETADO" → el POST actualiza stock inmediatamente (atómico en el servidor)
  // "BORRADOR"   → solo guarda, sin tocar stock
  const guardar = async (estado: "BORRADOR" | "COMPLETADO") => {
    if (!origenId || !destinoId) return;
    const validos = items.filter((i) => i.productoId && i.cantidad > 0);
    if (validos.length === 0) return;
    setGuardando(true);
    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/traslados`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origenId, destinoId, estado,
          fecha: new Date().toISOString(),
          notas: notas || undefined,
          items: validos.map((i) => ({ productoId: i.productoId, cantidad: i.cantidad })),
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      router.push(`/restaurant/${restaurantId}/traslados`);
    } catch (err) {
      console.error("Error al guardar traslado:", err);
      alert("No se pudo guardar el traslado. Verifique el stock disponible e intente de nuevo.");
    }
    finally { setGuardando(false); }
  };

  // ─────────────────────────────────────────────────────────────────────────
  const hayErrores   = errores.length > 0;
  const puedeEnviar  = origenId && destinoId && origenId !== destinoId && !hayErrores
    && items.some((i) => i.productoId && i.cantidad > 0);

  return (
    <div className="p-6 space-y-6 max-w-3xl mx-auto">

      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-400 hover:text-white transition-colors text-lg">←</button>
        <div>
          <h2 className="text-lg font-bold text-white">Nuevo Traslado Interno</h2>
          <p className="text-xs text-gray-500">El stock se actualiza automáticamente al enviar</p>
        </div>
      </div>

      {/* ── Selector visual Origen → Destino ── */}
      <div className="space-y-3">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Ruta</p>
        <div className="grid grid-cols-[1fr_36px_1fr] items-start gap-2">

          {/* Origen */}
          <div className="space-y-1.5">
            <span className="text-[11px] text-gray-500 uppercase">Origen</span>
            <div className="grid grid-cols-2 gap-1.5">
              {(Array.isArray(ubicaciones) ? ubicaciones : []).map((u) => (
                <button
                  key={u.id}
                  disabled={u.id === destinoId}
                  onClick={() => setOrigenId(u.id === origenId ? "" : u.id)}
                  className={`p-2.5 rounded-lg border text-left transition-all text-xs leading-tight ${
                    u.id === origenId
                      ? "border-orange-500 bg-orange-500/10 text-white ring-1 ring-orange-500/30"
                      : u.id === destinoId
                      ? "border-gray-700/50 bg-gray-800/30 text-gray-600 cursor-not-allowed"
                      : `${TIPO_COLOR[u.tipo] ?? TIPO_COLOR.CUSTOM} text-gray-300 hover:border-gray-600 cursor-pointer`
                  }`}
                >
                  <div className="text-lg mb-0.5">{TIPO_ICON[u.tipo] ?? "📦"}</div>
                  <div className="font-medium">{u.nombre}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Flecha central */}
          <div className="flex items-center justify-center pt-6">
            <span className="text-xl text-gray-600">→</span>
          </div>

          {/* Destino */}
          <div className="space-y-1.5">
            <span className="text-[11px] text-gray-500 uppercase">Destino</span>
            <div className="grid grid-cols-2 gap-1.5">
              {(Array.isArray(ubicaciones) ? ubicaciones : []).map((u) => (
                <button
                  key={u.id}
                  disabled={u.id === origenId}
                  onClick={() => setDestinoId(u.id === destinoId ? "" : u.id)}
                  className={`p-2.5 rounded-lg border text-left transition-all text-xs leading-tight ${
                    u.id === destinoId
                      ? "border-orange-500 bg-orange-500/10 text-white ring-1 ring-orange-500/30"
                      : u.id === origenId
                      ? "border-gray-700/50 bg-gray-800/30 text-gray-600 cursor-not-allowed"
                      : `${TIPO_COLOR[u.tipo] ?? TIPO_COLOR.CUSTOM} text-gray-300 hover:border-gray-600 cursor-pointer`
                  }`}
                >
                  <div className="text-lg mb-0.5">{TIPO_ICON[u.tipo] ?? "📦"}</div>
                  <div className="font-medium">{u.nombre}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {origenId && destinoId && origenId === destinoId && (
          <p className="text-xs text-red-400 text-center">El origen y destino no pueden ser la misma ubicación</p>
        )}
      </div>

      {/* ── Ítems del traslado ── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Insumos</p>
          <button onClick={() => setItems((p) => [...p, itemVacio()])}
            className="text-xs text-orange-400 hover:text-orange-300 transition-colors">
            + Agregar fila
          </button>
        </div>

        {/* Encabezados */}
        <div className="grid grid-cols-[1fr_88px_64px_80px_28px] gap-2 px-1">
          {["Producto", "Cantidad", "Unidad", "Costo", ""].map((h, i) => (
            <span key={i} className="text-[10px] font-medium text-gray-500 uppercase tracking-wider">{h}</span>
          ))}
        </div>

        {/* Filas dinámicas */}
        {(Array.isArray(items) ? items : []).map((item, idx) => {
          const prod       = (Array.isArray(productos) ? productos : []).find((p) => p.id === item.productoId);
          const disponible = item.productoId ? getDisponible(item.productoId) : null;
          const excede     = errores.some((e) => e.productoId === item.productoId);

          return (
            <div key={idx} className="grid grid-cols-[1fr_88px_64px_80px_28px] gap-2 items-start">

              {/* Producto */}
              <div>
                <select
                  value={item.productoId}
                  onChange={(e) => actualizarItem(idx, "productoId", e.target.value)}
                  disabled={loadingDatos}
                  className={`w-full px-2 py-1.5 rounded-lg text-sm outline-none transition-colors ${
                    excede
                      ? "bg-red-500/10 border border-red-500/30 text-red-300"
                      : "bg-gray-900 border border-gray-800 text-white focus:border-orange-500"
                  }`}
                >
                  <option value="">{loadingDatos ? "Cargando…" : "— Producto —"}</option>
                  {(Array.isArray(productos) ? productos : []).map((p) => (
                    <option key={p.id} value={p.id}>{p.nombre}</option>
                  ))}
                </select>
                {disponible !== null && origenId && (
                  <p className={`text-[10px] mt-0.5 px-0.5 ${excede ? "text-red-400" : "text-gray-500"}`}>
                    {excede
                      ? `⚠ Solo ${disponible} ${prod?.unidad ?? ""} disponibles`
                      : `Stock: ${disponible} ${prod?.unidad ?? ""}`}
                  </p>
                )}
              </div>

              {/* Cantidad */}
              <input
                type="number" min={0} step={0.1}
                value={item.cantidad || ""}
                onChange={(e) => actualizarItem(idx, "cantidad", parseFloat(e.target.value) || 0)}
                placeholder="0"
                className={`w-full px-2 py-1.5 rounded-lg text-sm outline-none text-right ${
                  excede
                    ? "bg-red-500/10 border border-red-500/30 text-red-300"
                    : "bg-gray-900 border border-gray-800 text-white focus:border-orange-500"
                }`}
              />

              {/* Unidad (read-only) */}
              <div className="px-2 py-1.5 rounded-lg bg-gray-800/50 border border-gray-700 text-xs text-gray-400 text-center">
                {item.unidad || "—"}
              </div>

              {/* Costo */}
              <div className="px-2 py-1.5 rounded-lg bg-gray-800/50 border border-gray-700 text-xs text-gray-300 text-right tabular-nums">
                {item.costoTotal > 0
                  ? item.costoTotal.toLocaleString("es-CR", { maximumFractionDigits: 0 })
                  : "—"}
              </div>

              {/* Eliminar fila */}
              <button
                onClick={() => setItems((p) => p.length > 1 ? p.filter((_, i) => i !== idx) : p)}
                className="mt-1.5 text-gray-600 hover:text-red-400 transition-colors text-base leading-none"
              >×</button>
            </div>
          );
        })}

        {/* Errores de stock */}
        {hayErrores && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 space-y-1">
            {errores.map((e) => (
              <p key={e.productoId} className="text-xs text-red-400">
                ⚠ <strong>{e.nombre}</strong>: pedido {e.solicitado}, disponible {e.disponible}
              </p>
            ))}
          </div>
        )}

        {/* Total */}
        {costoTotal > 0 && (
          <div className="flex items-center justify-between px-1 pt-2 border-t border-gray-800">
            <span className="text-xs text-gray-500">Valor total del traslado</span>
            <span className="text-sm font-bold text-white">{fmt(costoTotal)}</span>
          </div>
        )}
      </div>

      {/* ── Notas ── */}
      <div>
        <label className="block text-xs text-gray-400 mb-1">Notas (opcional)</label>
        <textarea
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          rows={2}
          placeholder="Motivo del traslado, turno, observaciones…"
          className="w-full px-3 py-2 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm placeholder-gray-600 outline-none focus:border-orange-500 resize-none"
        />
      </div>

      {/* ── Botones de acción ── */}
      <div className="flex gap-3 pb-4">
        <button
          onClick={() => guardar("BORRADOR")}
          disabled={guardando || !origenId || !destinoId || items.every((i) => !i.productoId)}
          className="flex-1 py-2.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-white text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Guardar borrador
        </button>
        <button
          onClick={() => guardar("COMPLETADO")}
          disabled={guardando || !puedeEnviar}
          className="flex-1 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {guardando ? "Enviando…" : "✓ Enviar y actualizar stock"}
        </button>
      </div>
    </div>
  );
}
