"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";

interface Venta {
  id: string;
  fecha: string;
  turno: string | null;
  total: number;
  totalEfectivo: number;
  totalTarjeta: number;
  totalSinpe: number;
  departamento: { nombre: string } | null;
  items: { id: string }[];
}

export default function VentasPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [loading, setLoading] = useState(true);
  const [desde, setDesde] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split("T")[0];
  });
  const [hasta, setHasta] = useState(new Date().toISOString().split("T")[0]);

  const fetchVentas = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ desde, hasta });
    const res = await fetch(`/api/restaurants/${restaurantId}/ventas?${params}`);
    const data = await res.json();
    setVentas(Array.isArray(data) ? data : []);
    setLoading(false);
  }, [restaurantId, desde, hasta]);

  useEffect(() => { fetchVentas(); }, [fetchVentas]);

  const totalPeriodo = ventas.reduce((s, v) => s + v.total, 0);
  const totalEfectivo = ventas.reduce((s, v) => s + v.totalEfectivo, 0);
  const totalTarjeta = ventas.reduce((s, v) => s + v.totalTarjeta, 0);
  const totalSinpe = ventas.reduce((s, v) => s + v.totalSinpe, 0);

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">Ventas</h2>
        <button
          onClick={() => router.push(`/restaurant/${restaurantId}/ventas/nueva`)}
          className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium transition-colors"
        >
          + Registrar venta
        </button>
      </div>

      {/* Filtros */}
      <div className="flex gap-3 items-end flex-wrap">
        <div>
          <label className="block text-xs text-gray-400 mb-1">Desde</label>
          <input
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Hasta</label>
          <input
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500"
          />
        </div>
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Total", value: totalPeriodo, color: "text-white" },
          { label: "Efectivo", value: totalEfectivo, color: "text-green-400" },
          { label: "Tarjeta", value: totalTarjeta, color: "text-blue-400" },
          { label: "SINPE", value: totalSinpe, color: "text-orange-400" },
        ].map(({ label, value, color }) => (
          <div key={label} className="p-3 rounded-xl bg-gray-900 border border-gray-800">
            <p className="text-xs text-gray-500">{label}</p>
            <p className={`text-base font-bold mt-0.5 ${color}`}>
              {value.toLocaleString("es", { style: "currency", currency: "CRC" })}
            </p>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-xl bg-gray-800 animate-pulse" />)}
        </div>
      ) : ventas.length === 0 ? (
        <div className="text-center py-12 text-gray-500 text-sm">
          No hay ventas en el período seleccionado
        </div>
      ) : (
        <div className="space-y-2">
          {ventas.map((v) => (
            <div key={v.id} className="p-4 rounded-xl bg-gray-900 border border-gray-800 flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">
                    {new Date(v.fecha).toLocaleDateString("es", { weekday: "short", day: "numeric", month: "short" })}
                  </span>
                  {v.turno && (
                    <span className="px-1.5 py-0.5 rounded text-xs bg-gray-800 text-gray-400">{v.turno}</span>
                  )}
                  {v.departamento && (
                    <span className="px-1.5 py-0.5 rounded text-xs bg-gray-800 text-gray-400">{v.departamento.nombre}</span>
                  )}
                </div>
                <div className="flex gap-3 mt-0.5 text-xs text-gray-400">
                  {v.totalEfectivo > 0 && <span>Ef: {v.totalEfectivo.toFixed(0)}</span>}
                  {v.totalTarjeta > 0 && <span>Tj: {v.totalTarjeta.toFixed(0)}</span>}
                  {v.totalSinpe > 0 && <span>Sp: {v.totalSinpe.toFixed(0)}</span>}
                  <span>{v.items.length} ítems</span>
                </div>
              </div>
              <span className="font-bold text-white">
                {v.total.toLocaleString("es", { style: "currency", currency: "CRC" })}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
