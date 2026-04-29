"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";

interface Departamento { id: string; nombre: string }
interface Producto { id: string; nombre: string; unidad: string }
interface LineItem { nombre: string; productoId: string; cantidad: string; precio: string }

export default function NuevaVentaPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();
  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [fecha, setFecha] = useState(new Date().toISOString().split("T")[0]);
  const [turno, setTurno] = useState("");
  const [departamentoId, setDepartamentoId] = useState("");
  const [totalEfectivo, setTotalEfectivo] = useState("0");
  const [totalTarjeta, setTotalTarjeta] = useState("0");
  const [totalSinpe, setTotalSinpe] = useState("0");
  const [totalOtros, setTotalOtros] = useState("0");
  const [notas, setNotas] = useState("");
  const [items, setItems] = useState<LineItem[]>([{ nombre: "", productoId: "", cantidad: "1", precio: "0" }]);
  const [saving, setSaving] = useState(false);
  const [loadingDatos, setLoadingDatos] = useState(true);

  const cargarDatos = useCallback(async () => {
    setLoadingDatos(true);
    try {
      const [depRes, prodRes] = await Promise.all([
        fetch(`/api/restaurants/${restaurantId}/departamentos`),
        fetch(`/api/restaurants/${restaurantId}/inventario`),
      ]);
      const depData = await depRes.json();
      const prodData = await prodRes.json();
      setDepartamentos(Array.isArray(depData) ? depData : []);
      setProductos(Array.isArray(prodData) ? prodData : []);
    } catch {
      setDepartamentos([]);
      setProductos([]);
    } finally {
      setLoadingDatos(false);
    }
  }, [restaurantId]);

  useEffect(() => { cargarDatos(); }, [cargarDatos]);

  const addLine = () => setItems((prev) => [...prev, { nombre: "", productoId: "", cantidad: "1", precio: "0" }]);
  const removeLine = (i: number) => setItems((prev) => prev.filter((_, idx) => idx !== i));
  const updateLine = (i: number, field: keyof LineItem, value: string) => {
    setItems((prev) => prev.map((item, idx) => {
      if (idx !== i) return item;
      if (field === "productoId" && value) {
        const prod = productos.find((p) => p.id === value);
        return { ...item, [field]: value, nombre: prod?.nombre ?? item.nombre };
      }
      return { ...item, [field]: value };
    }));
  };

  const totalItems = items.reduce((s, i) => s + (parseFloat(i.cantidad) || 0) * (parseFloat(i.precio) || 0), 0);
  const totalPagos = (parseFloat(totalEfectivo) || 0) + (parseFloat(totalTarjeta) || 0) + (parseFloat(totalSinpe) || 0) + (parseFloat(totalOtros) || 0);

  const guardar = async () => {
    if (!fecha) return;
    const validItems = items.filter((i) => i.nombre && parseFloat(i.cantidad) > 0);
    if (validItems.length === 0) return;

    setSaving(true);
    const res = await fetch(`/api/restaurants/${restaurantId}/ventas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fecha, turno: turno || null,
        departamentoId: departamentoId || null,
        totalEfectivo: parseFloat(totalEfectivo) || 0,
        totalTarjeta: parseFloat(totalTarjeta) || 0,
        totalSinpe: parseFloat(totalSinpe) || 0,
        totalOtros: parseFloat(totalOtros) || 0,
        notas,
        items: validItems.map((i) => ({
          productoId: i.productoId || null,
          nombre: i.nombre,
          cantidad: parseFloat(i.cantidad),
          precio: parseFloat(i.precio),
        })),
      }),
    });
    setSaving(false);
    if (res.ok) router.push(`/restaurant/${restaurantId}/ventas`);
  };

  return (
    <div className="p-6 space-y-4 max-w-3xl">
      <div className="flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-400 hover:text-white text-sm">← Volver</button>
        <h2 className="text-lg font-bold text-white">Registrar Venta / Cierre de Caja</h2>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block text-xs text-gray-400 mb-1">Fecha *</label>
          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Turno</label>
          <select
            value={turno}
            onChange={(e) => setTurno(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
          >
            <option value="">Sin turno</option>
            <option value="mañana">Mañana</option>
            <option value="tarde">Tarde</option>
            <option value="noche">Noche</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Departamento</label>
          <select
            value={departamentoId}
            onChange={(e) => setDepartamentoId(e.target.value)}
            disabled={loadingDatos}
            className="w-full px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500 disabled:opacity-60"
          >
            <option value="">{loadingDatos ? "Cargando..." : "General"}</option>
            {Array.isArray(departamentos) && departamentos.map((d) => (
              <option key={d.id} value={d.id}>{d.nombre}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Ítems vendidos */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs text-gray-400 font-medium">Ítems vendidos</label>
          <button onClick={addLine} className="text-xs text-orange-400 hover:text-orange-300">+ Agregar línea</button>
        </div>
        <div className="rounded-xl bg-gray-900 border border-gray-800 overflow-hidden">
          <div className="grid grid-cols-12 gap-2 px-3 py-2 border-b border-gray-800">
            <div className="col-span-5 text-xs text-gray-500">Producto / Nombre</div>
            <div className="col-span-2 text-xs text-gray-500">Cant.</div>
            <div className="col-span-3 text-xs text-gray-500">Precio</div>
            <div className="col-span-2 text-xs text-gray-500 text-right">Total</div>
          </div>
          {items.map((item, i) => {
            const lineTotal = (parseFloat(item.cantidad) || 0) * (parseFloat(item.precio) || 0);
            return (
              <div key={i} className="grid grid-cols-12 gap-2 px-3 py-2 items-center border-b border-gray-800/50 last:border-0">
                <div className="col-span-5 space-y-1">
                  <select
                    value={item.productoId}
                    onChange={(e) => updateLine(i, "productoId", e.target.value)}
                    className="w-full px-2 py-1 rounded bg-gray-800 border border-gray-700 text-white text-xs outline-none"
                  >
                    <option value="">{loadingDatos ? "Cargando..." : "Libre..."}</option>
                    {Array.isArray(productos) && productos.map((p) => (
                      <option key={p.id} value={p.id}>{p.nombre}</option>
                    ))}
                  </select>
                  {!item.productoId && (
                    <input
                      type="text"
                      value={item.nombre}
                      onChange={(e) => updateLine(i, "nombre", e.target.value)}
                      placeholder="Descripción..."
                      className="w-full px-2 py-1 rounded bg-gray-800 border border-gray-700 text-white text-xs placeholder-gray-600 outline-none"
                    />
                  )}
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    value={item.cantidad}
                    onChange={(e) => updateLine(i, "cantidad", e.target.value)}
                    className="w-full px-2 py-1 rounded bg-gray-800 border border-gray-700 text-white text-xs outline-none"
                  />
                </div>
                <div className="col-span-3">
                  <input
                    type="number"
                    value={item.precio}
                    onChange={(e) => updateLine(i, "precio", e.target.value)}
                    className="w-full px-2 py-1 rounded bg-gray-800 border border-gray-700 text-white text-xs outline-none"
                  />
                </div>
                <div className="col-span-2 flex items-center justify-end gap-2">
                  <span className="text-xs text-gray-300">{lineTotal.toFixed(2)}</span>
                  {items.length > 1 && (
                    <button onClick={() => removeLine(i)} className="text-gray-600 hover:text-red-400 text-xs">✕</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex justify-end">
          <span className="text-sm text-gray-400">Total ítems: <strong className="text-white">{totalItems.toFixed(2)}</strong></span>
        </div>
      </div>

      {/* Totales por método de pago */}
      <div className="p-4 rounded-xl bg-gray-900 border border-gray-800 space-y-3">
        <p className="text-xs text-gray-400 font-medium">Totales por método de pago</p>
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "Efectivo", value: totalEfectivo, setter: setTotalEfectivo },
            { label: "Tarjeta", value: totalTarjeta, setter: setTotalTarjeta },
            { label: "SINPE", value: totalSinpe, setter: setTotalSinpe },
            { label: "Otros", value: totalOtros, setter: setTotalOtros },
          ].map(({ label, value, setter }) => (
            <div key={label}>
              <label className="block text-xs text-gray-500 mb-1">{label}</label>
              <input
                type="number"
                value={value}
                onChange={(e) => setter(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500"
              />
            </div>
          ))}
        </div>
        <div className="flex justify-between text-sm font-bold border-t border-gray-800 pt-2">
          <span className="text-gray-300">Total pagos</span>
          <span className={totalPagos !== totalItems && totalItems > 0 ? "text-yellow-400" : "text-white"}>
            {totalPagos.toFixed(2)}
          </span>
        </div>
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Notas</label>
        <textarea
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          rows={2}
          className="w-full px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500 resize-none"
        />
      </div>

      <div className="flex gap-2">
        <button
          onClick={guardar}
          disabled={saving || !fecha}
          className="px-6 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white text-sm font-medium transition-colors"
        >
          {saving ? "Guardando..." : "Registrar venta"}
        </button>
        <button onClick={() => router.back()} className="px-4 py-2 rounded-lg bg-gray-800 text-gray-400 text-sm">
          Cancelar
        </button>
      </div>
    </div>
  );
}
