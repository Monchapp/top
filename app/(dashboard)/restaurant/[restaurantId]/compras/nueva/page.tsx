"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface Proveedor {
  id:          string;
  nombre:      string;
  diasCredito: number;
}
interface Producto { id: string; nombre: string; unidad: string }
interface LineItem  { productoId: string; cantidad: string; precioUnit: string }

type Condicion   = "CONTADO" | "CREDITO";
type MetodoPago  = "EFECTIVO" | "TARJETA" | "SINPE" | "TRANSFERENCIA";

const METODOS: { value: MetodoPago; emoji: string; label: string }[] = [
  { value: "EFECTIVO",      emoji: "💵", label: "Efectivo"      },
  { value: "TARJETA",       emoji: "💳", label: "Tarjeta"       },
  { value: "SINPE",         emoji: "📱", label: "SINPE"         },
  { value: "TRANSFERENCIA", emoji: "🏦", label: "Transferencia" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

// ─── Componente ───────────────────────────────────────────────────────────────

export default function NuevaCompraPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();

  // ── Catálogos ──
  const [proveedores, setProveedores]   = useState<Proveedor[]>([]);
  const [productos, setProductos]       = useState<Producto[]>([]);
  const [loadingDatos, setLoadingDatos] = useState(true);

  // ── Campos básicos ──
  const [proveedorId, setProveedorId] = useState("");
  const [folio, setFolio]             = useState("");
  const [fecha, setFecha]             = useState(new Date().toISOString().split("T")[0]);
  const [iva, setIva]                 = useState("0");
  const [notas, setNotas]             = useState("");

  // ── Condición de pago ──
  const [condicion, setCondicion]               = useState<Condicion>("CONTADO");
  const [fechaVencimiento, setFechaVencimiento] = useState("");

  // ── Método de pago (solo CONTADO) ──
  const [metodoPago, setMetodoPago]   = useState<MetodoPago | null>(null);
  const [comprobante, setComprobante] = useState("");

  // ── Líneas de ítems ──
  const [items, setItems]   = useState<LineItem[]>([{ productoId: "", cantidad: "1", precioUnit: "0" }]);
  const [saving, setSaving] = useState(false);

  // ── Carga inicial ──
  const cargarDatos = useCallback(async () => {
    setLoadingDatos(true);
    try {
      const [provRes, prodRes] = await Promise.all([
        fetch(`/api/restaurants/${restaurantId}/proveedores`),
        fetch(`/api/restaurants/${restaurantId}/inventario`),
      ]);
      const provData = await provRes.json();
      const prodData = await prodRes.json();
      setProveedores(Array.isArray(provData) ? provData : []);
      setProductos(Array.isArray(prodData) ? prodData : []);
    } catch {
      setProveedores([]);
      setProductos([]);
    } finally {
      setLoadingDatos(false);
    }
  }, [restaurantId]);

  useEffect(() => { cargarDatos(); }, [cargarDatos]);

  // ── Auto-calcular fechaVencimiento al cambiar proveedor/fecha/condición ──
  useEffect(() => {
    if (condicion !== "CREDITO") { setFechaVencimiento(""); return; }
    const prov = proveedores.find((p) => p.id === proveedorId);
    const dias = prov?.diasCredito ?? 30;
    if (fecha) setFechaVencimiento(addDays(fecha, dias));
  }, [condicion, proveedorId, fecha, proveedores]);

  // ── Helpers de líneas ──
  const addLine    = () => setItems((prev) => [...prev, { productoId: "", cantidad: "1", precioUnit: "0" }]);
  const removeLine = (i: number) => setItems((prev) => prev.filter((_, idx) => idx !== i));
  const updateLine = (i: number, field: keyof LineItem, value: string) =>
    setItems((prev) => prev.map((item, idx) => idx === i ? { ...item, [field]: value } : item));

  // ── Totales ──
  const subtotal  = items.reduce((s, item) => s + (parseFloat(item.cantidad) || 0) * (parseFloat(item.precioUnit) || 0), 0);
  const ivaAmount = parseFloat(iva) || 0;
  const total     = subtotal + ivaAmount;

  // ── Validación del botón Guardar ──
  const needsComp    = metodoPago === "TARJETA" || metodoPago === "SINPE";
  const comprobanteOk = !needsComp || comprobante.trim().length > 0;
  const canSave =
    !!proveedorId &&
    !!fecha &&
    items.some((i) => i.productoId && parseFloat(i.cantidad) > 0) &&
    (condicion === "CREDITO" || (metodoPago !== null && comprobanteOk));

  // ── Guardar ──
  const guardar = async () => {
    if (!canSave) return;
    const validItems = items.filter((i) => i.productoId && parseFloat(i.cantidad) > 0);

    setSaving(true);
    const res = await fetch(`/api/restaurants/${restaurantId}/compras`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        proveedorId, folio, fecha, iva: ivaAmount, notas,
        condicion,
        fechaVencimiento: condicion === "CREDITO" ? fechaVencimiento || null : null,
        metodoPago:  condicion === "CONTADO" ? metodoPago  : null,
        comprobante: condicion === "CONTADO" ? (comprobante.trim() || null) : null,
        items: validItems.map((i) => ({
          productoId: i.productoId,
          cantidad:   parseFloat(i.cantidad),
          precioUnit: parseFloat(i.precioUnit),
        })),
      }),
    });
    setSaving(false);
    if (res.ok) router.push(`/restaurant/${restaurantId}/compras`);
  };

  // ── Input base ──
  const inputCls = "w-full px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm placeholder-gray-600 outline-none focus:border-orange-500 transition-colors";

  return (
    <div className="p-6 space-y-5 max-w-3xl">

      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-400 hover:text-white text-sm transition-colors">
          ← Volver
        </button>
        <h2 className="text-lg font-bold text-white">Nueva Factura de Compra</h2>
      </div>

      {/* ── Datos básicos ── */}
      <div className="grid grid-cols-2 gap-3">
        {/* Proveedor */}
        <div>
          <label className="block text-xs text-gray-400 mb-1">Proveedor *</label>
          <select
            value={proveedorId}
            onChange={(e) => setProveedorId(e.target.value)}
            disabled={loadingDatos}
            className={inputCls}
          >
            {loadingDatos
              ? <option value="">Cargando proveedores...</option>
              : <option value="">Seleccionar proveedor...</option>
            }
            {proveedores.map((p) => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>
        </div>

        {/* Fecha */}
        <div>
          <label className="block text-xs text-gray-400 mb-1">Fecha *</label>
          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={inputCls}
          />
        </div>

        {/* Folio */}
        <div>
          <label className="block text-xs text-gray-400 mb-1">Folio / N° Factura</label>
          <input
            type="text"
            value={folio}
            onChange={(e) => setFolio(e.target.value)}
            placeholder="001-0000001"
            className={inputCls}
          />
        </div>

        {/* IVA */}
        <div>
          <label className="block text-xs text-gray-400 mb-1">IVA</label>
          <input
            type="number"
            value={iva}
            onChange={(e) => setIva(e.target.value)}
            className={inputCls}
          />
        </div>
      </div>

      {/* ── Condición de pago ── */}
      <div className="space-y-3 p-4 rounded-xl bg-gray-900 border border-gray-800">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest">
          Condición de pago
        </p>
        <div className="flex gap-2">
          {(["CONTADO", "CREDITO"] as Condicion[]).map((c) => (
            <button
              key={c}
              onClick={() => setCondicion(c)}
              className={`flex-1 py-2.5 rounded-xl border text-sm font-bold transition-all active:scale-95 ${
                condicion === c
                  ? c === "CONTADO"
                    ? "border-green-500 bg-green-950/50 text-green-300"
                    : "border-purple-500 bg-purple-950/50 text-purple-300"
                  : "border-gray-700 bg-gray-800 text-gray-400 hover:border-gray-600 hover:text-gray-200"
              }`}
            >
              {c === "CONTADO" ? "💵 Contado" : "📋 Crédito"}
            </button>
          ))}
        </div>

        {/* Crédito: fecha de vencimiento */}
        {condicion === "CREDITO" && (
          <div>
            <label className="block text-xs text-gray-400 mb-1">
              Fecha de vencimiento
              {proveedores.find((p) => p.id === proveedorId)?.diasCredito
                ? <span className="ml-2 text-purple-400">
                    (plazo: {proveedores.find((p) => p.id === proveedorId)!.diasCredito} días)
                  </span>
                : null
              }
            </label>
            <input
              type="date"
              value={fechaVencimiento}
              onChange={(e) => setFechaVencimiento(e.target.value)}
              className={inputCls}
            />
            <p className="text-xs text-gray-600 mt-1">
              La factura quedará en estado <span className="text-yellow-500">Pendiente</span> hasta que se marque como pagada.
            </p>
          </div>
        )}

        {/* Contado: método de pago */}
        {condicion === "CONTADO" && (
          <div className="space-y-3">
            <p className="text-xs text-gray-400">¿Cómo se realizó el pago?</p>
            <div className="grid grid-cols-4 gap-2">
              {METODOS.map((m) => (
                <button
                  key={m.value}
                  onClick={() => {
                    setMetodoPago(m.value);
                    setComprobante("");
                  }}
                  className={`flex flex-col items-center gap-1 py-2.5 rounded-xl border text-xs font-semibold transition-all active:scale-95 ${
                    metodoPago === m.value
                      ? "border-orange-500 bg-orange-950/50 text-orange-300"
                      : "border-gray-700 bg-gray-800 text-gray-500 hover:border-gray-600 hover:text-gray-300"
                  }`}
                >
                  <span className="text-base">{m.emoji}</span>
                  <span>{m.label}</span>
                </button>
              ))}
            </div>

            {/* Comprobante (solo Tarjeta o SINPE) */}
            {(metodoPago === "TARJETA" || metodoPago === "SINPE") && (
              <div>
                <label className="block text-xs text-gray-400 mb-1">
                  {metodoPago === "TARJETA" ? "💳 N° comprobante de tarjeta" : "📱 Código de confirmación SINPE"}
                  <span className="text-gray-600 font-normal ml-1">(requerido)</span>
                </label>
                <input
                  type="text"
                  value={comprobante}
                  onChange={(e) => setComprobante(e.target.value)}
                  placeholder={metodoPago === "TARJETA" ? "Ej. 4-dígitos o referencia" : "Código de confirmación"}
                  className={`${inputCls} ${comprobante.trim() ? "border-green-600" : "border-orange-700/60"}`}
                />
              </div>
            )}

            {/* Nota: CONTADO se marca como PAGADA automáticamente */}
            {metodoPago && (
              <p className="text-xs text-green-500/80">
                ✓ La factura se registrará como <span className="font-semibold">Pagada</span>.
              </p>
            )}
          </div>
        )}
      </div>

      {/* ── Líneas de ítems ── */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs text-gray-400 font-medium">Ítems</label>
          <button onClick={addLine} className="text-xs text-orange-400 hover:text-orange-300 transition-colors">
            + Agregar línea
          </button>
        </div>
        <div className="rounded-xl bg-gray-900 border border-gray-800 overflow-hidden">
          <div className="grid grid-cols-12 gap-2 px-3 py-2 border-b border-gray-800">
            <div className="col-span-5 text-xs text-gray-500">Producto</div>
            <div className="col-span-2 text-xs text-gray-500">Cantidad</div>
            <div className="col-span-3 text-xs text-gray-500">Precio unit.</div>
            <div className="col-span-2 text-xs text-gray-500 text-right">Total</div>
          </div>
          {items.map((item, i) => {
            const lineTotal = (parseFloat(item.cantidad) || 0) * (parseFloat(item.precioUnit) || 0);
            return (
              <div key={i} className="grid grid-cols-12 gap-2 px-3 py-2 items-center border-b border-gray-800/50 last:border-0">
                <div className="col-span-5">
                  <select
                    value={item.productoId}
                    onChange={(e) => updateLine(i, "productoId", e.target.value)}
                    className="w-full px-2 py-1 rounded bg-gray-800 border border-gray-700 text-white text-xs outline-none focus:border-orange-500"
                  >
                    <option value="">{loadingDatos ? "Cargando..." : "Seleccionar..."}</option>
                    {productos.map((p) => (
                      <option key={p.id} value={p.id}>{p.nombre} ({p.unidad})</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    value={item.cantidad}
                    onChange={(e) => updateLine(i, "cantidad", e.target.value)}
                    className="w-full px-2 py-1 rounded bg-gray-800 border border-gray-700 text-white text-xs outline-none focus:border-orange-500"
                  />
                </div>
                <div className="col-span-3">
                  <input
                    type="number"
                    value={item.precioUnit}
                    onChange={(e) => updateLine(i, "precioUnit", e.target.value)}
                    className="w-full px-2 py-1 rounded bg-gray-800 border border-gray-700 text-white text-xs outline-none focus:border-orange-500"
                  />
                </div>
                <div className="col-span-2 flex items-center justify-end gap-2">
                  <span className="text-xs text-gray-300">{lineTotal.toFixed(2)}</span>
                  {items.length > 1 && (
                    <button onClick={() => removeLine(i)} className="text-gray-600 hover:text-red-400 text-xs transition-colors">
                      ✕
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Totales ── */}
      <div className="p-4 rounded-xl bg-gray-900 border border-gray-800 space-y-1.5">
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">Subtotal</span>
          <span className="text-white">₡{subtotal.toLocaleString("es-CR", { minimumFractionDigits: 2 })}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">IVA</span>
          <span className="text-white">₡{ivaAmount.toLocaleString("es-CR", { minimumFractionDigits: 2 })}</span>
        </div>
        <div className="flex justify-between text-base font-bold border-t border-gray-800 pt-1.5">
          <span className="text-gray-300">Total</span>
          <span className="text-orange-400">₡{total.toLocaleString("es-CR", { minimumFractionDigits: 2 })}</span>
        </div>
      </div>

      {/* ── Notas ── */}
      <div>
        <label className="block text-xs text-gray-400 mb-1">Notas</label>
        <textarea
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          rows={2}
          className={`${inputCls} resize-none`}
        />
      </div>

      {/* ── Acciones ── */}
      <div className="flex gap-2 pb-4">
        <button
          onClick={guardar}
          disabled={saving || !canSave}
          className="px-6 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white text-sm font-medium transition-colors"
        >
          {saving ? "Guardando..." : "Guardar factura"}
        </button>
        <button
          onClick={() => router.back()}
          className="px-4 py-2 rounded-lg bg-gray-800 text-gray-400 text-sm hover:bg-gray-700 transition-colors"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}
