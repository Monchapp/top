"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, useEffect, useCallback } from "react";

interface ResumenRRHH {
  empleadosActivos: number;
  turnosHoy: number;
  horasHoy: number;
  ultimoCierre?: { desde: string; hasta: string; totalBruto: number; estado: string };
}

export default function RRHHPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();
  const [resumen, setResumen] = useState<ResumenRRHH | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchResumen = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, cierreRes] = await Promise.all([
        fetch(`/api/restaurants/${restaurantId}/rrhh/empleados`),
        fetch(`/api/restaurants/${restaurantId}/rrhh/nomina/cierres`),
      ]);

      const empleados = empRes.ok ? await empRes.json() : [];
      const cierres = cierreRes.ok ? await cierreRes.json() : [];

      setResumen({
        empleadosActivos: Array.isArray(empleados)
          ? empleados.filter((e: { activo: boolean }) => e.activo).length
          : 0,
        turnosHoy: 0,
        horasHoy: 0,
        ultimoCierre: cierres[0] ?? undefined,
      });
    } catch {
      // silenciar en preview
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    fetchResumen();
  }, [fetchResumen]);

  const accesos = [
    {
      label: "Empleados",
      desc: "Alta, baja y gestión de personal",
      icon: "👥",
      path: "empleados",
      color: "border-blue-500/20 hover:border-blue-500/40",
    },
    {
      label: "Fichaje",
      desc: "Clock-In / Clock-Out offline-first",
      icon: "⏱️",
      path: "fichaje",
      color: "border-green-500/20 hover:border-green-500/40",
    },
    {
      label: "Cierre de Nómina",
      desc: "Calcular y generar asiento contable",
      icon: "💰",
      path: "nomina",
      color: "border-orange-500/20 hover:border-orange-500/40",
    },
  ];

  const estadoColor: Record<string, string> = {
    BORRADOR: "text-yellow-400",
    APROBADO: "text-blue-400",
    PAGADO: "text-green-400",
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      <div>
        <h2 className="text-lg font-bold text-white">Recursos Humanos</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Gestión de personal, fichaje y nómina
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {loading ? (
          [1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-gray-800 animate-pulse" />
          ))
        ) : (
          <>
            <div className="p-4 rounded-2xl bg-gray-900 border border-blue-500/20 space-y-1">
              <p className="text-xs text-gray-400">Empleados activos</p>
              <p className="text-2xl font-bold text-blue-400">
                {resumen?.empleadosActivos ?? 0}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-gray-900 border border-green-500/20 space-y-1">
              <p className="text-xs text-gray-400">Turnos hoy</p>
              <p className="text-2xl font-bold text-green-400">
                {resumen?.turnosHoy ?? 0}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-gray-900 border border-purple-500/20 space-y-1">
              <p className="text-xs text-gray-400">Horas hoy</p>
              <p className="text-2xl font-bold text-purple-400">
                {resumen?.horasHoy?.toFixed(1) ?? "0.0"}h
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-gray-900 border border-orange-500/20 space-y-1">
              <p className="text-xs text-gray-400">Último cierre</p>
              {resumen?.ultimoCierre ? (
                <p className={`text-sm font-bold ${estadoColor[resumen.ultimoCierre.estado] ?? "text-gray-400"}`}>
                  {resumen.ultimoCierre.estado}
                </p>
              ) : (
                <p className="text-sm text-gray-500">Sin cierres</p>
              )}
            </div>
          </>
        )}
      </div>

      {/* Accesos rápidos */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {accesos.map((a) => (
          <button
            key={a.path}
            onClick={() =>
              router.push(`/restaurant/${restaurantId}/rrhh/${a.path}`)
            }
            className={`p-5 rounded-2xl bg-gray-900 border ${a.color} transition-all text-left group`}
          >
            <div className="text-3xl mb-3">{a.icon}</div>
            <p className="font-semibold text-white group-hover:text-orange-400 transition-colors">
              {a.label}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">{a.desc}</p>
          </button>
        ))}
      </div>

      {/* Nota local-first */}
      <div className="px-4 py-3 rounded-xl bg-gray-900 border border-gray-800 text-xs text-gray-500">
        <span className="text-gray-400 font-medium">Modo offline:</span> El fichaje funciona
        sin internet. Los registros se guardan localmente y se sincronizan automáticamente
        al recuperar la conexión. Los timestamps reflejan siempre el momento real del evento.
      </div>
    </div>
  );
}
