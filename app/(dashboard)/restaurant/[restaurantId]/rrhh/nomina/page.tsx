"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";

interface LineaPreview {
  empleadoNombre: string;
  empleadoApellido: string;
  departamentoNombre: string;
  rolNombre: string;
  horasNetas: number;
  tarifaAplicada: number;
  tipoTarifa: string;
  totalBruto: number;
}

interface ResumenPreview {
  lineas: LineaPreview[];
  totalNomina: number;
  empleadosCount: number;
  horasNetasTotal: number;
}

interface CierreNomina {
  id: string;
  desde: string;
  hasta: string;
  estado: string;
  totalBruto: number;
  createdAt: string;
}

const tipoLabel: Record<string, string> = {
  POR_HORA: "h",
  FIJO_DIARIO: "/día",
  FIJO_SEMANAL: "/sem",
  FIJO_MENSUAL: "/mes",
};

const estadoBadge: Record<string, string> = {
  BORRADOR: "bg-yellow-500/20 text-yellow-400",
  APROBADO: "bg-blue-500/20 text-blue-400",
  PAGADO: "bg-green-500/20 text-green-400",
};

const fmt = (n: number) =>
  n.toLocaleString("es", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function NominaPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();

  const mesInicio = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .slice(0, 10);
  const hoy = new Date().toISOString().slice(0, 10);

  const [desde, setDesde] = useState(mesInicio);
  const [hasta, setHasta] = useState(hoy);
  const [notas, setNotas] = useState("");

  const [preview, setPreview] = useState<ResumenPreview | null>(null);
  const [cierres, setCierres] = useState<CierreNomina[]>([]);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchCierres = useCallback(async () => {
    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/rrhh/nomina/cierres`);
      if (res.ok) setCierres(await res.json());
    } catch { /* ok */ }
  }, [restaurantId]);

  useEffect(() => {
    fetchCierres();
  }, [fetchCierres]);

  const handlePreview = async () => {
    setLoadingPreview(true);
    setError("");
    setPreview(null);
    try {
      const res = await fetch(
        `/api/restaurants/${restaurantId}/rrhh/nomina/preview?desde=${desde}&hasta=${hasta}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPreview(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al calcular");
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleCierre = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await fetch(
        `/api/restaurants/${restaurantId}/rrhh/nomina/cierres`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ desde, hasta, notas: notas || undefined }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSuccess(`✅ Cierre ejecutado correctamente.`);
      setPreview(null);
      await fetchCierres();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al ejecutar cierre");
    } finally {
      setSaving(false);
    }
  };

  const handleAprobar = async (id: string, estadoActual: string) => {
    const siguiente = estadoActual === "BORRADOR" ? "APROBADO" : "PAGADO";
    await fetch(`/api/restaurants/${restaurantId}/rrhh/nomina/cierres/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ estado: siguiente }),
    });
    await fetchCierres();
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      <div>
        <h2 className="text-lg font-bold text-white">Cierre de Nómina</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Calcula horas trabajadas y genera el asiento contable automáticamente
        </p>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}
      {success && (
        <div className="px-4 py-3 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400 text-sm">
          {success}
        </div>
      )}

      {/* Formulario de parámetros */}
      <div className="p-5 rounded-2xl bg-gray-900 border border-gray-800 space-y-4">
        <p className="text-sm font-semibold text-white">Parámetros del período</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Desde</label>
            <input
              type="date"
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500"
              value={desde}
              onChange={(e) => setDesde(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Hasta</label>
            <input
              type="date"
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500"
              value={hasta}
              onChange={(e) => setHasta(e.target.value)}
            />
          </div>
        </div>

        <button
          onClick={handlePreview}
          disabled={loadingPreview}
          className="w-full py-2.5 rounded-lg bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-white text-sm font-medium transition-colors"
        >
          {loadingPreview ? "Calculando…" : "🔍 Vista previa del cálculo"}
        </button>
      </div>

      {/* Preview de la nómina */}
      {preview && (
        <div className="space-y-4">
          {/* KPIs */}
          <div className="grid grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-gray-900 border border-orange-500/20">
              <p className="text-xs text-gray-400">Total nómina</p>
              <p className="text-xl font-bold text-orange-400">
                {fmt(preview.totalNomina)}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-gray-900 border border-blue-500/20">
              <p className="text-xs text-gray-400">Empleados</p>
              <p className="text-xl font-bold text-blue-400">{preview.empleadosCount}</p>
            </div>
            <div className="p-4 rounded-2xl bg-gray-900 border border-purple-500/20">
              <p className="text-xs text-gray-400">Horas netas</p>
              <p className="text-xl font-bold text-purple-400">
                {fmt(preview.horasNetasTotal)}h
              </p>
            </div>
          </div>

          {/* Tabla detalle */}
          <div className="rounded-2xl bg-gray-900 border border-gray-800 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-800">
                <tr className="text-xs text-gray-500">
                  <th className="text-left px-4 py-3">Empleado</th>
                  <th className="text-left px-4 py-3">Dpto.</th>
                  <th className="text-right px-4 py-3">Horas netas</th>
                  <th className="text-right px-4 py-3">Tarifa</th>
                  <th className="text-right px-4 py-3">Total</th>
                </tr>
              </thead>
              <tbody>
                {preview.lineas.map((l, i) => (
                  <tr key={i} className="border-b border-gray-800/50 hover:bg-gray-800/30">
                    <td className="px-4 py-2 text-white">
                      {l.empleadoNombre} {l.empleadoApellido}
                      <span className="text-xs text-gray-500 ml-1">({l.rolNombre})</span>
                    </td>
                    <td className="px-4 py-2 text-gray-400">{l.departamentoNombre}</td>
                    <td className="px-4 py-2 text-right text-gray-300">
                      {fmt(l.horasNetas)}h
                    </td>
                    <td className="px-4 py-2 text-right text-gray-300">
                      {fmt(l.tarifaAplicada)}{tipoLabel[l.tipoTarifa] ?? ""}
                    </td>
                    <td className="px-4 py-2 text-right font-semibold text-white">
                      {fmt(l.totalBruto)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-gray-700">
                <tr>
                  <td colSpan={4} className="px-4 py-3 text-sm text-gray-400 font-medium">
                    Total nómina
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-orange-400">
                    {fmt(preview.totalNomina)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Asiento que se generará */}
          <div className="p-4 rounded-2xl bg-gray-900 border border-gray-700 space-y-2">
            <p className="text-xs font-semibold text-gray-400">
              Asiento contable que se generará (partida doble)
            </p>
            <div className="space-y-1 text-xs font-mono">
              <p className="text-gray-300">
                <span className="text-blue-400">DEBE</span>
                {"  "}6xxx Gasto de Salarios (por departamento){"  "}
                <span className="text-orange-400">{fmt(preview.totalNomina)}</span>
              </p>
              <p className="text-gray-300">
                <span className="text-red-400">HABER</span>
                {"  "}2xxx Nómina por Pagar{"  "}
                <span className="text-orange-400">{fmt(preview.totalNomina)}</span>
              </p>
            </div>
          </div>

          {/* Ejecutar cierre */}
          <div className="p-5 rounded-2xl bg-gray-900 border border-orange-500/20 space-y-4">
            <p className="text-sm font-semibold text-white">
              Ejecutar Cierre de Nómina
            </p>
            <textarea
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500 resize-none"
              rows={2}
              placeholder="Notas del cierre (opcional)"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
            />
            <button
              onClick={handleCierre}
              disabled={saving}
              className="w-full py-3 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors"
            >
              {saving ? "Procesando cierre…" : "💰 Ejecutar Cierre de Nómina"}
            </button>
          </div>
        </div>
      )}

      {/* Historial de cierres */}
      {cierres.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-semibold text-gray-300">Historial de cierres</p>
          {cierres.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between p-4 rounded-2xl bg-gray-900 border border-gray-800"
            >
              <div>
                <p className="text-sm text-white">
                  {new Date(c.desde).toLocaleDateString("es")} –{" "}
                  {new Date(c.hasta).toLocaleDateString("es")}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {new Date(c.createdAt).toLocaleDateString("es", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <p className="text-sm font-semibold text-white">
                  {fmt(c.totalBruto)}
                </p>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-medium ${estadoBadge[c.estado] ?? "bg-gray-700 text-gray-400"}`}
                >
                  {c.estado}
                </span>
                {c.estado !== "PAGADO" && (
                  <button
                    onClick={() => handleAprobar(c.id, c.estado)}
                    className="text-xs text-gray-400 hover:text-white underline transition-colors"
                  >
                    {c.estado === "BORRADOR" ? "Aprobar" : "Marcar pagado"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
