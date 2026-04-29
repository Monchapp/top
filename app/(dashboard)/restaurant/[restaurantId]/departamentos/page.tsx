"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";

interface Departamento {
  id: string;
  nombre: string;
  tipo: "BODEGA" | "COCINA" | "BAR" | "CUSTOM";
}

interface StockResumen {
  departamentoId: string;
  totalProductos: number;
  bajosMinimo:    number;
}

const TIPO_LABELS: Record<string, string> = {
  BODEGA: "Bodega",
  COCINA: "Cocina",
  BAR:    "Bar",
  CUSTOM: "Personalizado",
};

const TIPO_ICONS: Record<string, string> = {
  BODEGA: "🏭",
  COCINA: "🍳",
  BAR:    "🍸",
  CUSTOM: "📦",
};

const TIPO_COLORS: Record<string, string> = {
  BODEGA: "bg-blue-500/10 border-blue-500/30 text-blue-400",
  COCINA: "bg-orange-500/10 border-orange-500/30 text-orange-400",
  BAR:    "bg-purple-500/10 border-purple-500/30 text-purple-400",
  CUSTOM: "bg-gray-500/10 border-gray-500/30 text-gray-400",
};

const DEFAULTS: { nombre: string; tipo: Departamento["tipo"] }[] = [
  { nombre: "Bodega",  tipo: "BODEGA" },
  { nombre: "Cocina",  tipo: "COCINA" },
  { nombre: "Bar",     tipo: "BAR"    },
  { nombre: "Salón",   tipo: "CUSTOM" },
  { nombre: "Oficina", tipo: "CUSTOM" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildStockResumen(
  productos: { stock: { departamentoId: string; cantidad: number }[]; stockMinimo: number }[]
): Map<string, StockResumen> {
  const mapa = new Map<string, StockResumen>();
  for (const p of productos) {
    for (const s of p.stock) {
      const prev = mapa.get(s.departamentoId) ?? { departamentoId: s.departamentoId, totalProductos: 0, bajosMinimo: 0 };
      prev.totalProductos += 1;
      if (s.cantidad < p.stockMinimo && p.stockMinimo > 0) prev.bajosMinimo += 1;
      mapa.set(s.departamentoId, prev);
    }
  }
  return mapa;
}

// ─── Componente ───────────────────────────────────────────────────────────────

export default function DepartamentosPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();

  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [stockResumen,  setStockResumen]  = useState<Map<string, StockResumen>>(new Map());
  const [loading,       setLoading]       = useState(true);
  const [showForm,      setShowForm]      = useState(false);
  const [nombre,        setNombre]        = useState("");
  const [tipo,          setTipo]          = useState<Departamento["tipo"]>("CUSTOM");

  const seedDefaults = useCallback(async () => {
    await Promise.all(
      DEFAULTS.map((d) =>
        fetch(`/api/restaurants/${restaurantId}/departamentos`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(d),
        })
      )
    );
  }, [restaurantId]);

  const fetchDepartamentos = useCallback(async () => {
    try {
      const [deptRes, prodRes] = await Promise.all([
        fetch(`/api/restaurants/${restaurantId}/departamentos`),
        fetch(`/api/restaurants/${restaurantId}/inventario`),
      ]);
      const deptData = await deptRes.json();
      const prodData = await prodRes.json();

      let lista: Departamento[] = Array.isArray(deptData) ? deptData : [];
      if (lista.length === 0) {
        await seedDefaults();
        const res2 = await fetch(`/api/restaurants/${restaurantId}/departamentos`);
        const data2 = await res2.json();
        lista = Array.isArray(data2) ? data2 : [];
      }
      setDepartamentos(lista);

      if (Array.isArray(prodData)) {
        setStockResumen(buildStockResumen(prodData));
      }
    } catch {
      setDepartamentos([]);
    } finally {
      setLoading(false);
    }
  }, [restaurantId, seedDefaults]);

  useEffect(() => { fetchDepartamentos(); }, [fetchDepartamentos]);

  const crear = async () => {
    if (!nombre.trim()) return;
    await fetch(`/api/restaurants/${restaurantId}/departamentos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre, tipo }),
    });
    setNombre(""); setTipo("CUSTOM"); setShowForm(false);
    fetchDepartamentos();
  };

  const eliminar = async (id: string) => {
    if (!confirm("¿Eliminar este departamento?")) return;
    await fetch(`/api/restaurants/${restaurantId}/departamentos/${id}`, { method: "DELETE" });
    fetchDepartamentos();
  };

  if (loading) {
    return (
      <div className="p-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-xl bg-gray-800 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Departamentos</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {departamentos.length} área{departamentos.length !== 1 ? "s" : ""} · Stock independiente por departamento
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => router.push(`/restaurant/${restaurantId}/traslados/nuevo`)}
            className="px-3 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-orange-400 text-sm font-medium transition-colors border border-orange-500/20"
          >
            ↔ Traslado
          </button>
          <button
            onClick={() => setShowForm(!showForm)}
            className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium transition-colors"
          >
            + Nuevo departamento
          </button>
        </div>
      </div>

      <p className="text-sm text-gray-500">
        Los departamentos representan áreas físicas del restaurante: bodega, cocina, bar, etc.
        El stock se gestiona independientemente por departamento y se mueve mediante{" "}
        <button
          onClick={() => router.push(`/restaurant/${restaurantId}/traslados`)}
          className="text-orange-400 hover:underline"
        >
          traslados internos
        </button>.
      </p>

      {/* Formulario nuevo departamento */}
      {showForm && (
        <div className="p-4 rounded-xl bg-gray-900 border border-gray-800 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Nombre *</label>
              <input
                type="text" value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Bodega Principal"
                className="w-full px-2.5 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-600 outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Tipo</label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value as Departamento["tipo"])}
                className="w-full px-2.5 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500"
              >
                {Object.entries(TIPO_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={crear} className="px-4 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium">
              Crear
            </button>
            <button onClick={() => setShowForm(false)} className="px-4 py-1.5 rounded-lg bg-gray-800 text-gray-400 text-sm">
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Grid de departamentos */}
      {!Array.isArray(departamentos) || departamentos.length === 0 ? (
        <div className="text-center py-12 text-gray-500 text-sm">
          Crea tus departamentos para gestionar el inventario por áreas
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {departamentos.map((dep) => {
            const resumen = stockResumen.get(dep.id);
            return (
              <div
                key={dep.id}
                className={`p-4 rounded-xl border ${TIPO_COLORS[dep.tipo]} group relative`}
              >
                {/* Botón eliminar */}
                <button
                  onClick={() => eliminar(dep.id)}
                  className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-40 hover:!opacity-100 transition-opacity text-xs"
                >
                  ✕
                </button>

                {/* Ícono + nombre */}
                <div className="text-2xl mb-1">{TIPO_ICONS[dep.tipo] ?? "📦"}</div>
                <p className="font-semibold">{dep.nombre}</p>
                <p className="text-xs opacity-60 mt-0.5">{TIPO_LABELS[dep.tipo]}</p>

                {/* Resumen de stock */}
                <div className="mt-3 pt-3 border-t border-current/10 space-y-0.5">
                  {resumen ? (
                    <>
                      <p className="text-xs opacity-70">
                        {resumen.totalProductos} producto{resumen.totalProductos !== 1 ? "s" : ""} con stock
                      </p>
                      {resumen.bajosMinimo > 0 && (
                        <p className="text-xs text-red-400 font-medium">
                          ⚠ {resumen.bajosMinimo} bajo mínimo
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-xs opacity-40">Sin stock registrado</p>
                  )}
                </div>

                {/* Botones de acción */}
                <div className="mt-3 flex gap-1.5">
                  <button
                    onClick={() => router.push(`/restaurant/${restaurantId}/inventario`)}
                    className="flex-1 py-1 text-xs rounded-lg bg-black/20 hover:bg-black/40 transition-colors text-center"
                  >
                    📋 Ver stock
                  </button>
                  <button
                    onClick={() => router.push(`/restaurant/${restaurantId}/traslados/nuevo`)}
                    className="flex-1 py-1 text-xs rounded-lg bg-black/20 hover:bg-black/40 transition-colors text-center"
                  >
                    ↔ Trasladar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
