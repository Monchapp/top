"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface Ingrediente {
  id:             string;
  productoId:     string;
  cantidadReceta: number;
  unidadReceta:   string;
  costoCalculado: number;
  notas:          string | null;
  producto: {
    id:               string;
    nombre:           string;
    unidadCompra:     string;
    unidadReceta:     string;
    factorConversion: number;
    costoUltimo:      number | null;
  };
}

interface FichaTecnica {
  id:               string;
  nombre:           string;
  descripcion:      string | null;
  categoria:        string | null;
  rendimiento:      number;
  unidadRendimiento: string;
  costoTotal:       number;
  costoPorcion:     number;
  notas:            string | null;
  isActive:         boolean;
  esPreparacion:    boolean;
  departamento:     { id: string; nombre: string } | null;
  menuItem:         { id: string; name: string; price: string } | null;
  ingredientes:     Ingrediente[];
  subRecetas:       { id: string; cantidadPorciones: number; costoCalculado: number }[];
  createdAt:        string;
  updatedAt:        string;
}

// ─── Mock data ────────────────────────────────────────────────────────────────

const MOCK_FICHAS: FichaTecnica[] = [
  {
    id: "ft-1", nombre: "Arroz de Sushi", categoria: "Preparación/Base", isActive: true, esPreparacion: true,
    descripcion: "Base para todos los rolls. Combinar con vinagre de sushi a 60°C.",
    rendimiento: 20, unidadRendimiento: "porcion",
    costoTotal: 2144.5, costoPorcion: 107.23,
    notas: null, departamento: { id: "d3", nombre: "Cocina" }, menuItem: null, subRecetas: [],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    ingredientes: [
      { id: "i1", productoId: "p3", cantidadReceta: 1000, unidadReceta: "gramo", costoCalculado: 1800, notas: null,
        producto: { id: "p3", nombre: "Arroz de sushi", unidadCompra: "kg", unidadReceta: "gramo", factorConversion: 1000, costoUltimo: 1800 } },
      { id: "i2", productoId: "pv1", cantidadReceta: 120, unidadReceta: "ml", costoCalculado: 300, notas: null,
        producto: { id: "pv1", nombre: "Vinagre de sushi", unidadCompra: "litro", unidadReceta: "ml", factorConversion: 1000, costoUltimo: 2500 } },
    ],
  },
  {
    id: "ft-2", nombre: "Salsa Teriyaki", categoria: "Salsas", isActive: true, esPreparacion: false,
    descripcion: "Salsa casera estilo japonés. Reducción intensa.",
    rendimiento: 32, unidadRendimiento: "oz",
    costoTotal: 1208, costoPorcion: 37.75,
    notas: "Refrigerar máximo 2 semanas.", departamento: { id: "d1", nombre: "Bodega Principal" }, menuItem: null, subRecetas: [],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    ingredientes: [
      { id: "i5", productoId: "psy", cantidadReceta: 200, unidadReceta: "ml", costoCalculado: 700, notas: null,
        producto: { id: "psy", nombre: "Salsa de soya", unidadCompra: "litro", unidadReceta: "ml", factorConversion: 1000, costoUltimo: 3500 } },
    ],
  },
  {
    id: "ft-3", nombre: "Philadelphia Roll", categoria: "Sushi", isActive: true, esPreparacion: false,
    descripcion: "Roll clásico de salmón con queso crema y aguacate. 8 piezas.",
    rendimiento: 8, unidadRendimiento: "pieza",
    costoTotal: 1257.5, costoPorcion: 157.19,
    notas: null, departamento: { id: "d3", nombre: "Cocina" }, menuItem: null, subRecetas: [],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    ingredientes: [
      { id: "i8", productoId: "p1", cantidadReceta: 80, unidadReceta: "gramo", costoCalculado: 680, notas: null,
        producto: { id: "p1", nombre: "Salmón fresco", unidadCompra: "kg", unidadReceta: "gramo", factorConversion: 1000, costoUltimo: 8500 } },
      { id: "i9", productoId: "pqc", cantidadReceta: 60, unidadReceta: "gramo", costoCalculado: 192, notas: null,
        producto: { id: "pqc", nombre: "Queso crema", unidadCompra: "kg", unidadReceta: "gramo", factorConversion: 1000, costoUltimo: 3200 } },
    ],
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const CATEGORIA_ICON: Record<string, string> = {
  "Preparación/Base":    "🏭",
  "Extras/Modificadores": "🔧",
  "Base":     "🍚",
  "Sushi":    "🍣",
  "Salsas":   "🥫",
  "Entradas": "🥗",
  "Postres":  "🍮",
  "Bebidas":  "🍵",
};

const CATEGORIA_COLOR: Record<string, string> = {
  "Preparación/Base":    "bg-amber-900/40 text-amber-300 border-amber-600/50",
  "Extras/Modificadores": "bg-cyan-900/40 text-cyan-300 border-cyan-600/50",
  "Base":     "bg-amber-900/30 text-amber-300 border-amber-700/40",
  "Sushi":    "bg-orange-900/30 text-orange-300 border-orange-700/40",
  "Salsas":   "bg-red-900/30 text-red-300 border-red-700/40",
  "Entradas": "bg-green-900/30 text-green-300 border-green-700/40",
  "Postres":  "bg-pink-900/30 text-pink-300 border-pink-700/40",
  "Bebidas":  "bg-blue-900/30 text-blue-300 border-blue-700/40",
};

function fmtMoney(n: number) {
  return "₡" + n.toLocaleString("es-CR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

// ─── Componente ───────────────────────────────────────────────────────────────

export default function FichasTecnicasPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [fichas, setFichas]           = useState<FichaTecnica[]>(MOCK_FICHAS);
  const [loading, setLoading]         = useState(true);
  const [isMock, setIsMock]           = useState(false);
  const [busqueda, setBusqueda] = useState("");
  // Leer ?cat= de URL para restaurar el filtro al volver del editor
  const [filtroCategoria, setFiltroCategoria] = useState<string>(
    searchParams.get("cat") ?? "Todas"
  );
  const [filtroDepartamento, setFiltroDepartamento] = useState<string>("Todos");
  const [filtroEstado, setFiltroEstado] = useState<"todas" | "activas" | "pausadas">("todas");

  const fetchFichas = useCallback(async () => {
    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/fichas-tecnicas`);
      if (!res.ok) throw new Error("API no disponible");
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        setFichas(data);
        setIsMock(false);
      } else {
        setFichas([]);
        setIsMock(false);
      }
    } catch {
      setFichas(MOCK_FICHAS);
      setIsMock(true);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => { fetchFichas(); }, [fetchFichas]);

  // Categorías únicas para filtros (las internas van en tabs especiales fijos)
  const CATS_INTERNAS = ["Preparación/Base", "Extras/Modificadores"];
  const categorias = useMemo(() => {
    const cats = [...new Set(fichas.map((f) => f.categoria).filter(Boolean))] as string[];
    return cats.filter((c) => !CATS_INTERNAS.includes(c)).sort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fichas]);

  const departamentos = useMemo(() => {
    const deps = [...new Set(fichas.map((f) => f.departamento?.nombre).filter(Boolean))] as string[];
    return ["Todos", ...deps.sort()];
  }, [fichas]);

  const fichasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return fichas.filter((f) => {
      // Tabs especiales de categorías internas
      const matchCat = filtroCategoria === "Todas"
        ? true
        : filtroCategoria === "Preparación/Base"
          ? (f.esPreparacion === true && f.categoria !== "Extras/Modificadores") || f.categoria === "Preparación/Base"
          : filtroCategoria === "Extras/Modificadores"
            ? f.categoria === "Extras/Modificadores"
            : f.categoria === filtroCategoria;
      const matchDep    = filtroDepartamento === "Todos" || f.departamento?.nombre === filtroDepartamento;
      const isActive    = f.isActive !== false;
      const matchEstado = filtroEstado === "todas" || (filtroEstado === "activas" ? isActive : !isActive);
      const matchBusq   = !q || f.nombre.toLowerCase().includes(q);
      return matchCat && matchDep && matchEstado && matchBusq;
    });
  }, [fichas, filtroCategoria, filtroDepartamento, filtroEstado, busqueda]);

  return (
    <div className="p-6 space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Fichas Técnicas</h1>
          <p className="text-sm text-gray-400 mt-1">
            Recetas del restaurante con costos calculados en tiempo real desde compras
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
            </svg>
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar ficha..."
              className="pl-9 pr-4 py-2 bg-gray-800 border border-gray-700 text-sm text-white placeholder-gray-500 rounded-lg outline-none focus:border-orange-500 transition-colors w-52"
            />
            {busqueda && (
              <button onClick={() => setBusqueda("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white">✕</button>
            )}
          </div>
          <button
            onClick={() => {
              const url = filtroCategoria === "Preparación/Base"
                ? `/restaurant/${restaurantId}/fichas-tecnicas/nueva?prep=1`
                : filtroCategoria === "Extras/Modificadores"
                  ? `/restaurant/${restaurantId}/fichas-tecnicas/nueva?extra=1`
                  : `/restaurant/${restaurantId}/fichas-tecnicas/nueva`;
              router.push(url);
            }}
            className={`px-4 py-2 text-white text-sm rounded-lg font-medium transition-colors ${
              filtroCategoria === "Preparación/Base"
                ? "bg-amber-700 hover:bg-amber-600"
                : filtroCategoria === "Extras/Modificadores"
                  ? "bg-cyan-700 hover:bg-cyan-600"
                  : "bg-orange-600 hover:bg-orange-500"
            }`}
          >
            {filtroCategoria === "Preparación/Base"
              ? "🏭 Nueva preparación"
              : filtroCategoria === "Extras/Modificadores"
                ? "🔧 Nuevo extra"
                : "+ Nueva ficha"}
          </button>
        </div>
      </div>

      {isMock && (
        <div className="text-xs text-yellow-500 bg-yellow-900/20 border border-yellow-700/30 rounded px-3 py-2">
          ⚠️ Mostrando fichas de muestra — crea tu primera ficha técnica para empezar.
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex gap-2 flex-wrap items-center">
          {/* Tab "Todas" */}
          <button
            onClick={() => setFiltroCategoria("Todas")}
            className={`px-3 py-1.5 text-xs rounded-full border font-medium transition-colors ${
              filtroCategoria === "Todas"
                ? "bg-orange-600 border-orange-500 text-white"
                : "bg-gray-800 border-gray-700 text-gray-300 hover:border-gray-500"
            }`}
          >
            📋 Todas
          </button>

          {/* Tab fijo: Preparación/Base — siempre visible, estilo amber */}
          <button
            onClick={() => setFiltroCategoria("Preparación/Base")}
            className={`px-3 py-1.5 text-xs rounded-full border font-medium transition-colors ${
              filtroCategoria === "Preparación/Base"
                ? "bg-amber-700 border-amber-600 text-white"
                : "bg-amber-900/20 border-amber-700/40 text-amber-400 hover:bg-amber-900/30 hover:border-amber-600/60"
            }`}
            title="Preparaciones internas: no son visibles en la tienda online"
          >
            🏭 Preparaciones
          </button>

          {/* Tab fijo: Extras/Modificadores — siempre visible, estilo cyan */}
          <button
            onClick={() => setFiltroCategoria("Extras/Modificadores")}
            className={`px-3 py-1.5 text-xs rounded-full border font-medium transition-colors ${
              filtroCategoria === "Extras/Modificadores"
                ? "bg-cyan-700 border-cyan-600 text-white"
                : "bg-cyan-900/20 border-cyan-700/40 text-cyan-400 hover:bg-cyan-900/30 hover:border-cyan-600/60"
            }`}
            title="Extras y modificadores: no son visibles en la tienda online"
          >
            🔧 Extras
          </button>

          {/* Separador visual */}
          {categorias.length > 0 && (
            <span className="text-gray-700 select-none">│</span>
          )}

          {/* Categorías dinámicas de las fichas */}
          {categorias.map((cat) => (
            <button
              key={cat}
              onClick={() => setFiltroCategoria(cat)}
              className={`px-3 py-1.5 text-xs rounded-full border font-medium transition-colors ${
                filtroCategoria === cat
                  ? "bg-orange-600 border-orange-500 text-white"
                  : "bg-gray-800 border-gray-700 text-gray-300 hover:border-gray-500"
              }`}
            >
              {CATEGORIA_ICON[cat] ?? "📋"} {cat}
            </button>
          ))}
        </div>

        {/* Filtro activo/pausado */}
        <div className="flex gap-1 bg-gray-800 border border-gray-700 rounded-lg p-0.5">
          {(["todas", "activas", "pausadas"] as const).map((estado) => (
            <button
              key={estado}
              onClick={() => setFiltroEstado(estado)}
              className={`px-3 py-1 text-xs rounded-md font-medium capitalize transition-colors ${
                filtroEstado === estado
                  ? estado === "pausadas"
                    ? "bg-red-700 text-white"
                    : "bg-gray-600 text-white"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              {estado === "todas" ? "Todas" : estado === "activas" ? "✓ Activas" : "⏸ Pausadas"}
            </button>
          ))}
        </div>

        {departamentos.length > 2 && (
          <select
            value={filtroDepartamento}
            onChange={(e) => setFiltroDepartamento(e.target.value)}
            className="bg-gray-800 border border-gray-700 text-sm text-gray-300 rounded-lg px-3 py-1.5"
          >
            {departamentos.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        )}
      </div>

      {/* Banner informativo — Preparación/Base */}
      {filtroCategoria === "Preparación/Base" && (
        <div className="flex items-start gap-3 px-4 py-3 bg-amber-900/15 border border-amber-700/30 rounded-xl text-sm text-amber-300">
          <span className="text-xl mt-0.5">🏭</span>
          <div>
            <p className="font-semibold text-amber-200">Preparaciones base de uso interno</p>
            <p className="text-amber-400/80 text-xs mt-0.5">
              Fichas para preparaciones que se usan como base en otras recetas (ej: Arroz de Sushi, Salsa Teriyaki).
              <strong> No son visibles en la tienda online.</strong>{" "}
              Su costo por porción se calcula a partir de los ingredientes y alimenta el costo de otras fichas.
            </p>
          </div>
        </div>
      )}

      {/* Banner informativo — Extras/Modificadores */}
      {filtroCategoria === "Extras/Modificadores" && (
        <div className="flex items-start gap-3 px-4 py-3 bg-cyan-900/15 border border-cyan-700/30 rounded-xl text-sm text-cyan-300">
          <span className="text-xl mt-0.5">🔧</span>
          <div>
            <p className="font-semibold text-cyan-200">Extras y Modificadores — costo de cada opción</p>
            <p className="text-cyan-400/80 text-xs mt-0.5">
              Ficha técnica de cada extra o modificador disponible en la tienda (Spicy Mayo, Bowl GRANDE, Coberturas, Salsas, etc.).
              <strong> No son visibles directamente en la tienda</strong> — sirven para calcular el costo real de cada opción que el cliente puede agregar.
            </p>
          </div>
        </div>
      )}

      {/* Grid de fichas */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 bg-gray-800 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : fichasFiltradas.length === 0 ? (
        <div className="text-center py-20 text-gray-500">
          {filtroCategoria === "Preparación/Base" ? (
            <>
              <p className="text-5xl mb-3">🏭</p>
              <p className="text-lg text-amber-400/70">No hay preparaciones base todavía.</p>
              <p className="text-sm text-gray-500 mt-1 mb-4">
                Crea tu primera preparación: arroz de sushi, salsa teriyaki, salsa buffalo, etc.
              </p>
              <button
                onClick={() => router.push(`/restaurant/${restaurantId}/fichas-tecnicas/nueva?prep=1`)}
                className="px-4 py-2 bg-amber-700 hover:bg-amber-600 text-white text-sm rounded-lg font-medium transition-colors"
              >
                🏭 Crear primera preparación base
              </button>
            </>
          ) : filtroCategoria === "Extras/Modificadores" ? (
            <>
              <p className="text-5xl mb-3">🔧</p>
              <p className="text-lg text-cyan-400/70">No hay fichas de extras todavía.</p>
              <p className="text-sm text-gray-500 mt-1 mb-4">
                Crea una ficha para cada extra: Spicy Mayo, Bowl GRANDE, Coberturas, Salsas, etc.
              </p>
              <button
                onClick={() => router.push(`/restaurant/${restaurantId}/fichas-tecnicas/nueva?extra=1`)}
                className="px-4 py-2 bg-cyan-700 hover:bg-cyan-600 text-white text-sm rounded-lg font-medium transition-colors"
              >
                🔧 Crear primer extra
              </button>
            </>
          ) : (
            <>
              <p className="text-4xl mb-3">📋</p>
              <p className="text-lg">No hay fichas técnicas{filtroCategoria !== "Todas" ? ` en "${filtroCategoria}"` : ""}.</p>
              <button
                onClick={() => router.push(`/restaurant/${restaurantId}/fichas-tecnicas/nueva`)}
                className="mt-4 text-orange-400 hover:underline text-sm"
              >
                + Crear primera ficha técnica
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {fichasFiltradas.map((ficha) => {
            const catColor = CATEGORIA_COLOR[ficha.categoria ?? ""] ?? "bg-gray-800 text-gray-400 border-gray-600";
            const icon     = CATEGORIA_ICON[ficha.categoria ?? ""] ?? "📋";

            return (
              <div
                key={ficha.id}
                onClick={() => router.push(`/restaurant/${restaurantId}/fichas-tecnicas/${ficha.id}`)}
                className={`border rounded-xl p-5 transition-all cursor-pointer group relative overflow-hidden ${
                  ficha.categoria === "Extras/Modificadores"
                    ? "bg-cyan-950/20 border-cyan-800/40 hover:border-cyan-600/70"
                    : ficha.esPreparacion
                      ? "bg-amber-950/20 border-amber-800/40 hover:border-amber-600/70"
                      : ficha.isActive === false
                        ? "bg-gray-800 border-red-800/50 opacity-70 hover:border-red-700/60"
                        : "bg-gray-800 border-gray-700 hover:border-orange-500/60"
                }`}
              >
                {/* Card header */}
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-2xl">{icon}</span>
                      <h3 className="font-bold text-white group-hover:text-orange-400 transition-colors">
                        {ficha.nombre}
                      </h3>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ficha.categoria && (
                        <span className={`text-xs px-2 py-0.5 rounded-full border ${catColor}`}>
                          {ficha.categoria}
                        </span>
                      )}
                      {ficha.departamento && (
                        <span className="text-xs px-2 py-0.5 rounded-full border bg-gray-700 text-gray-300 border-gray-600">
                          {ficha.departamento.nombre}
                        </span>
                      )}
                      {ficha.esPreparacion && (
                        <span className="text-xs px-2 py-0.5 rounded-full border bg-amber-900/40 text-amber-300 border-amber-600/50">
                          🏭 Uso interno
                        </span>
                      )}
                      {ficha.isActive === false && (
                        <span className="text-xs px-2 py-0.5 rounded-full border bg-red-900/40 text-red-400 border-red-700/50">
                          ⏸ Pausado
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Descripción */}
                {ficha.descripcion && (
                  <p className="text-xs text-gray-400 mb-3 line-clamp-2">{ficha.descripcion}</p>
                )}

                {/* Ingredientes resumen */}
                <div className="mb-3">
                  <p className="text-xs text-gray-500 mb-1">
                    {ficha.ingredientes.length} ingrediente{ficha.ingredientes.length !== 1 ? "s" : ""}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {ficha.ingredientes.slice(0, 4).map((ing) => (
                      <span key={ing.id} className="text-xs bg-gray-700 text-gray-300 px-1.5 py-0.5 rounded">
                        {ing.producto.nombre}
                      </span>
                    ))}
                    {ficha.ingredientes.length > 4 && (
                      <span className="text-xs text-gray-500">+{ficha.ingredientes.length - 4} más</span>
                    )}
                  </div>
                </div>

                {/* Ítem del menú vinculado — solo para fichas normales */}
                {ficha.menuItem && !ficha.esPreparacion && (
                  <div className="mb-3 flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-orange-950/40 border border-orange-800/30">
                    <span className="text-orange-400 text-xs">🍽️</span>
                    <span className="text-xs text-orange-300 font-medium truncate">{ficha.menuItem.name}</span>
                    <span className="text-xs text-gray-500 ml-auto shrink-0">
                      ₡{parseFloat(ficha.menuItem.price).toLocaleString("es-CR", { maximumFractionDigits: 0 })}
                    </span>
                  </div>
                )}

                {/* Sub-recetas usadas — badge para fichas con preparaciones base */}
                {(ficha.subRecetas?.length ?? 0) > 0 && !ficha.esPreparacion && (
                  <div className="mb-3 flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-amber-950/30 border border-amber-800/30">
                    <span className="text-amber-400 text-xs">🏭</span>
                    <span className="text-xs text-amber-300">
                      Incluye {ficha.subRecetas.length} preparación{ficha.subRecetas.length !== 1 ? "es" : ""} base
                    </span>
                  </div>
                )}

                {/* Costos */}
                <div className={`border-t pt-3 grid grid-cols-2 gap-2 ${ficha.esPreparacion ? "border-amber-800/30" : "border-gray-700"}`}>
                  <div>
                    <p className="text-xs text-gray-500">Rinde</p>
                    <p className="text-sm font-semibold text-white">
                      {ficha.rendimiento} {ficha.unidadRendimiento}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Costo total</p>
                    <p className={`text-sm font-semibold ${ficha.esPreparacion ? "text-amber-400" : "text-orange-400"}`}>
                      {fmtMoney(ficha.costoTotal)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Por {ficha.unidadRendimiento}</p>
                    <p className={`text-base font-bold ${ficha.esPreparacion ? "text-amber-300" : "text-emerald-400"}`}>
                      {fmtMoney(ficha.costoPorcion)}
                    </p>
                  </div>
                  {ficha.esPreparacion ? (
                    <div>
                      <p className="text-xs text-gray-500">Uso</p>
                      <p className="text-xs text-amber-400/80 font-medium">Uso interno 🏭</p>
                    </div>
                  ) : ficha.menuItem && (() => {
                    const precio = parseFloat(ficha.menuItem.price);
                    const pct    = precio > 0 ? (ficha.costoPorcion / precio) * 100 : 0;
                    const color  = pct < 30 ? "text-green-400" : pct < 45 ? "text-yellow-400" : "text-red-400";
                    return (
                      <div>
                        <p className="text-xs text-gray-500">% Costo</p>
                        <p className={`text-base font-bold ${color}`}>{pct.toFixed(1)}%</p>
                      </div>
                    );
                  })()}
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
