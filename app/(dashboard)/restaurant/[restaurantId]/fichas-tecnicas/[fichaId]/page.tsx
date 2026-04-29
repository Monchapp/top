"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { costoIngrediente, formatPrecioReceta, factorSugerido, factorSugeridoConBase, UNIDADES_COMPRA, UNIDADES_RECETA } from "@/lib/inventario/conversiones";

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface ProductoAPI {
  id:               string;
  nombre:           string;
  unidad:           string;
  unidadCompra:     string;
  unidadReceta:     string;
  factorConversion: number;
  costoUltimo:      number | null;
  costoPromedio:    number | null;  // promedio de las últimas 5 compras
  categoria:        string | null;
}

interface IngredienteForm {
  id?:            string;    // existe si ya está guardado
  productoId:     string;
  cantidadReceta: number;
  unidadReceta:   string;
  factorReceta?:  number;    // override del factorConversion del producto
  costoCalculado: number;
  notas:          string;
}

interface SubRecetaForm {
  id?:               string;
  subRecetaId:       string;
  cantidadPorciones: number;
  costoCalculado:    number;
  notas:             string;
}

interface FichaForm {
  nombre:            string;
  descripcion:       string;
  categoria:         string;
  departamentoId:    string;
  rendimiento:       number;
  unidadRendimiento: string;
  notas:             string;
  isActive:          boolean;
  esPreparacion:     boolean;
}

const FICHA_BASE: FichaForm = {
  nombre: "", descripcion: "", categoria: "", departamentoId: "", rendimiento: 1, unidadRendimiento: "porcion", notas: "", isActive: true, esPreparacion: false,
};

const FICHA_BASE_PREP: FichaForm = {
  ...FICHA_BASE,
  categoria: "Preparación/Base",
  esPreparacion: true,
  unidadRendimiento: "porcion",
};

const FICHA_BASE_EXTRA: FichaForm = {
  ...FICHA_BASE,
  categoria: "Extras/Modificadores",
  esPreparacion: true,
  unidadRendimiento: "porcion",
};

interface NuevoProductoForm {
  nombre: string;
  unidadCompra: string;
  unidadReceta: string;
  factorConversion: number;
  costoUltimo: string;
  categoria: string;
}

const NUEVO_PRODUCTO_DEFAULTS: NuevoProductoForm = {
  nombre: "", unidadCompra: "kg", unidadReceta: "gramo", factorConversion: 1000, costoUltimo: "", categoria: "",
};

const UNIDADES_RENDIMIENTO = ["porcion", "pieza", "kg", "litro", "oz", "unidad", "botella"];

const CATEGORIAS_SUGERIDAS = ["Preparación/Base", "Base", "Sushi", "Salsas", "Entradas", "Postres", "Bebidas", "Coctelería", "Panes"];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtMoney(n: number) {
  return "₡" + n.toLocaleString("es-CR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function ingVacio(): IngredienteForm {
  return { productoId: "", cantidadReceta: 0, unidadReceta: "", costoCalculado: 0, notas: "" };
}

// ─── Componente ───────────────────────────────────────────────────────────────

export default function FichaEditorPage() {
  const { restaurantId, fichaId } = useParams<{ restaurantId: string; fichaId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isNueva = fichaId === "nueva";
  // ?prep=1 → nueva ficha pre-configurada como Preparación/Base
  // ?extra=1 → nueva ficha pre-configurada como Extras/Modificadores
  const esPreparacionInicial = isNueva && searchParams.get("prep") === "1";
  const esExtraInicial       = isNueva && searchParams.get("extra") === "1";

  const [productos, setProductos]       = useState<ProductoAPI[]>([]);
  const [fichas, setFichas]             = useState<{ id: string; nombre: string; costoPorcion: number; unidadRendimiento: string; rendimiento: number; esPreparacion: boolean; categoria: string | null }[]>([]);
  const [form, setForm]                 = useState<FichaForm>(
    esExtraInicial ? FICHA_BASE_EXTRA : esPreparacionInicial ? FICHA_BASE_PREP : FICHA_BASE
  );
  const [ingredientes, setIngredientes] = useState<IngredienteForm[]>([ingVacio()]);
  const [subRecetas, setSubRecetas]     = useState<SubRecetaForm[]>([]);
  const [loading, setLoading]           = useState(!isNueva);
  const [saving, setSaving]             = useState(false);
  const [saved, setSaved]               = useState(false);
  const [categoriasDB, setCategoriasDB] = useState<string[]>([]);

  // Modal — nuevo producto en inventario
  const [showNuevoProducto, setShowNuevoProducto]           = useState(false);
  const [nuevoProductoForm, setNuevoProductoForm]           = useState<NuevoProductoForm>(NUEVO_PRODUCTO_DEFAULTS);
  const [nuevoProductoTargetIdx, setNuevoProductoTargetIdx] = useState(-1);
  const [savingProducto, setSavingProducto]                 = useState(false);
  const [errorProducto, setErrorProducto]                   = useState("");

  // ── Carga de productos del inventario ──────────────────────────────────────
  useEffect(() => {
    fetch(`/api/restaurants/${restaurantId}/inventario`)
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setProductos(data); })
      .catch(() => {});
  }, [restaurantId]);

  // ── Carga de fichas técnicas disponibles (para sub-recetas) ─────────────────
  useEffect(() => {
    fetch(`/api/restaurants/${restaurantId}/fichas-tecnicas`)
      .then((r) => r.json())
      .then((data: { id: string; nombre: string; costoPorcion: number; unidadRendimiento: string; rendimiento: number; esPreparacion: boolean; categoria: string | null }[]) => {
        if (Array.isArray(data)) {
          // Excluir la ficha actual para evitar auto-referencias
          setFichas(data.filter((f) => f.id !== fichaId));
        }
      })
      .catch(() => {});
  }, [restaurantId, fichaId]);

  // ── Carga de categorías existentes en BD ────────────────────────────────────
  useEffect(() => {
    fetch(`/api/restaurants/${restaurantId}/fichas-tecnicas?categorias=true`)
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setCategoriasDB(data); })
      .catch(() => {});
  }, [restaurantId]);

  // ── Carga de ficha existente ────────────────────────────────────────────────
  const loadFicha = useCallback(async () => {
    if (isNueva) return;
    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/fichas-tecnicas/${fichaId}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setForm({
        nombre:            data.nombre ?? "",
        descripcion:       data.descripcion ?? "",
        categoria:         data.categoria ?? "",
        departamentoId:    data.departamentoId ?? "",
        rendimiento:       data.rendimiento ?? 1,
        unidadRendimiento: data.unidadRendimiento ?? "porcion",
        notas:             data.notas ?? "",
        isActive:          data.isActive !== false,
        esPreparacion:     data.esPreparacion === true,
      });
      setSubRecetas(
        (data.subRecetas ?? []).map((sr: {
          id: string; subRecetaId: string; cantidadPorciones: number;
          costoCalculado: number; notas: string | null;
        }) => ({
          id:                sr.id,
          subRecetaId:       sr.subRecetaId,
          cantidadPorciones: sr.cantidadPorciones,
          costoCalculado:    sr.costoCalculado,
          notas:             sr.notas ?? "",
        }))
      );
      setIngredientes(
        (data.ingredientes ?? []).map((i: {
          id: string; productoId: string; cantidadReceta: number;
          unidadReceta: string; factorReceta: number | null;
          costoCalculado: number; notas: string | null;
        }) => ({
          id:             i.id,
          productoId:     i.productoId,
          cantidadReceta: i.cantidadReceta,
          unidadReceta:   i.unidadReceta,
          factorReceta:   i.factorReceta ?? undefined,
          costoCalculado: i.costoCalculado,
          notas:          i.notas ?? "",
        }))
      );
    } catch {
      // mantener defaults
    } finally {
      setLoading(false);
    }
  }, [restaurantId, fichaId, isNueva]);

  useEffect(() => { loadFicha(); }, [loadFicha]);

  // ── Cálculos en tiempo real ─────────────────────────────────────────────────

  const ingredientesConCosto = useMemo(() => {
    return ingredientes.map((ing) => {
      const prod = productos.find((p) => p.id === ing.productoId);
      // Usar costoPromedio (últimas 5 compras) si está disponible; si no, costoUltimo
      const costoBase = prod?.costoPromedio ?? prod?.costoUltimo ?? null;
      if (!prod || !costoBase || ing.cantidadReceta <= 0) {
        return { ...ing, costoCalculado: 0 };
      }
      const factorEfectivo = ing.factorReceta ?? prod.factorConversion;
      const costo = costoIngrediente(ing.cantidadReceta, costoBase, factorEfectivo);
      return { ...ing, costoCalculado: costo };
    });
  }, [ingredientes, productos]);

  const subRecetasConCosto = useMemo(() => {
    return subRecetas.map((sr) => {
      const ficha = fichas.find((f) => f.id === sr.subRecetaId);
      const costo = ficha && sr.cantidadPorciones > 0
        ? sr.cantidadPorciones * ficha.costoPorcion
        : 0;
      return { ...sr, costoCalculado: costo };
    });
  }, [subRecetas, fichas]);

  const costoTotal   = useMemo(() => {
    const ingCosto = ingredientesConCosto.reduce((s, i) => s + i.costoCalculado, 0);
    const srCosto  = subRecetasConCosto.reduce((s, sr) => s + sr.costoCalculado, 0);
    return ingCosto + srCosto;
  }, [ingredientesConCosto, subRecetasConCosto]);
  const costoPorcion = useMemo(() => form.rendimiento > 0 ? costoTotal / form.rendimiento : 0, [costoTotal, form.rendimiento]);

  // ── Handlers de ingredientes ────────────────────────────────────────────────

  const updateIngrediente = (idx: number, field: keyof IngredienteForm, value: string | number) => {
    setIngredientes((prev) => {
      const next = [...prev];
      if (field === "productoId") {
        // Al cambiar el producto, resetear unidad y factor al default del producto
        const prod = productos.find((p) => p.id === value);
        next[idx] = {
          ...next[idx],
          productoId:    value as string,
          unidadReceta:  prod?.unidadReceta ?? "",
          factorReceta:  prod?.factorConversion,
        };
      } else if (field === "unidadReceta") {
        // Al cambiar la unidad, recalcular el factor.
        // factorSugeridoConBase usa el factorConversion del producto como base
        // cuando no hay entrada directa en la tabla (ej. paquete→unidad, paquete→mitad).
        const prod = productos.find((p) => p.id === next[idx].productoId);
        const nuevoFactor = prod
          ? factorSugeridoConBase(
              prod.unidadCompra,
              value as string,
              prod.unidadReceta,
              prod.factorConversion
            )
          : (next[idx].factorReceta ?? 1);
        next[idx] = { ...next[idx], unidadReceta: value as string, factorReceta: nuevoFactor };
      } else {
        next[idx] = { ...next[idx], [field]: value };
      }
      return next;
    });
  };

  const addIngrediente    = () => setIngredientes((prev) => [...prev, ingVacio()]);
  const removeIngrediente = (idx: number) => setIngredientes((prev) => prev.filter((_, i) => i !== idx));

  // ── Handlers sub-recetas ────────────────────────────────────────────────────
  const addSubReceta = () => setSubRecetas((prev) => [...prev, { subRecetaId: "", cantidadPorciones: 1, costoCalculado: 0, notas: "" }]);
  const removeSubReceta = (idx: number) => setSubRecetas((prev) => prev.filter((_, i) => i !== idx));
  const updateSubReceta = (idx: number, field: keyof SubRecetaForm, value: string | number) => {
    setSubRecetas((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      return next;
    });
  };

  // ── Crear producto en inventario desde la ficha ──────────────────────────────
  const crearProductoEnInventario = async () => {
    if (!nuevoProductoForm.nombre.trim()) return;
    setSavingProducto(true);
    setErrorProducto("");
    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/inventario`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre:          nuevoProductoForm.nombre.trim(),
          unidad:          nuevoProductoForm.unidadCompra,
          unidadCompra:    nuevoProductoForm.unidadCompra,
          unidadReceta:    nuevoProductoForm.unidadReceta,
          factorConversion: Number(nuevoProductoForm.factorConversion),
          costoUltimo:     nuevoProductoForm.costoUltimo ? Number(nuevoProductoForm.costoUltimo) : null,
          categoria:       nuevoProductoForm.categoria || null,
          tipo:            "INSUMO",
          stockMinimo:     0,
        }),
      });
      if (!res.ok) throw new Error("Error al crear producto");
      const producto: ProductoAPI = await res.json();
      setProductos((prev) => [...prev, producto].sort((a, b) => a.nombre.localeCompare(b.nombre)));
      if (nuevoProductoTargetIdx >= 0) {
        updateIngrediente(nuevoProductoTargetIdx, "productoId", producto.id);
      }
      setShowNuevoProducto(false);
      setNuevoProductoForm(NUEVO_PRODUCTO_DEFAULTS);
      setNuevoProductoTargetIdx(-1);
    } catch {
      setErrorProducto("No se pudo crear el producto. Intenta de nuevo.");
    } finally {
      setSavingProducto(false);
    }
  };

  // ── Guardar ─────────────────────────────────────────────────────────────────

  const handleSave = async () => {
    if (!form.nombre.trim()) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        rendimiento:   Number(form.rendimiento),
        isActive:      form.isActive,
        esPreparacion: form.esPreparacion,
        ingredientes: ingredientesConCosto
          .filter((i) => i.productoId)
          .map((i) => ({
            productoId:     i.productoId,
            cantidadReceta: Number(i.cantidadReceta),
            unidadReceta:   i.unidadReceta,
            factorReceta:   i.factorReceta ?? null,
            notas:          i.notas || null,
          })),
        subRecetas: subRecetasConCosto
          .filter((sr) => sr.subRecetaId)
          .map((sr) => ({
            subRecetaId:       sr.subRecetaId,
            cantidadPorciones: Number(sr.cantidadPorciones),
            notas:             sr.notas || null,
          })),
      };

      const url    = isNueva
        ? `/api/restaurants/${restaurantId}/fichas-tecnicas`
        : `/api/restaurants/${restaurantId}/fichas-tecnicas/${fichaId}`;
      const method = isNueva ? "POST" : "PUT";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify(payload),
      });

      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
        if (isNueva) {
          const data = await res.json();
          router.replace(`/restaurant/${restaurantId}/fichas-tecnicas/${data.id}`);
        } else {
          // Recargar desde el servidor para reflejar costos recalculados
          await loadFicha();
        }
      }
    } finally {
      setSaving(false);
    }
  };

  // ── Eliminar ─────────────────────────────────────────────────────────────────

  const handleDelete = async () => {
    if (!confirm(`¿Eliminar la ficha "${form.nombre}"? Esta acción no se puede deshacer.`)) return;
    try {
      await fetch(`/api/restaurants/${restaurantId}/fichas-tecnicas/${fichaId}`, { method: "DELETE" });
      router.push(`/restaurant/${restaurantId}/fichas-tecnicas`);
    } catch {/* ignore */}
  };

  // ── Render ───────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="p-6 space-y-4 animate-pulse">
        <div className="h-8 bg-gray-700 rounded w-48" />
        <div className="h-40 bg-gray-700 rounded" />
        <div className="h-64 bg-gray-700 rounded" />
      </div>
    );
  }

  return (
    <>
    <div className="p-6 max-w-5xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <button
          onClick={() => {
            const back = form.categoria === "Extras/Modificadores"
              ? `/restaurant/${restaurantId}/fichas-tecnicas?cat=Extras%2FModificadores`
              : form.esPreparacion
                ? `/restaurant/${restaurantId}/fichas-tecnicas?cat=Preparaci%C3%B3n%2FBase`
                : `/restaurant/${restaurantId}/fichas-tecnicas`;
            router.push(back);
          }}
          className="text-gray-400 hover:text-white flex items-center gap-2 transition-colors"
        >
          ← {form.categoria === "Extras/Modificadores"
              ? "🔧 Extras"
              : form.esPreparacion
                ? "🏭 Preparaciones"
                : "Fichas Técnicas"}
        </button>
        <div className="flex items-center gap-3">

          {/* Toggle Preparación/Base (uso interno) */}
          <button
            onClick={() => {
              const next = !form.esPreparacion;
              setForm((f) => ({
                ...f,
                esPreparacion: next,
                // Al activar → asignar categoría automáticamente + default porcion
                ...(next && {
                  categoria: "Preparación/Base",
                  unidadRendimiento: f.unidadRendimiento || "porcion",
                }),
                // Al desactivar → limpiar categoría si sigue siendo Preparación/Base
                ...(!next && f.categoria === "Preparación/Base" && { categoria: "" }),
              }));
            }}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border transition-all ${
              form.esPreparacion
                ? "bg-amber-900/30 border-amber-700/50 text-amber-400 hover:bg-amber-900/50"
                : "bg-gray-700/40 border-gray-600/50 text-gray-400 hover:bg-gray-700/60"
            }`}
            title="Si está activo, esta ficha es una preparación/base de uso interno y no se vincula a la tienda"
          >
            <span className="text-base">🏭</span>
            {form.esPreparacion ? "Preparación/Base" : "Receta final"}
          </button>

          {/* Toggle activo / inactivo */}
          <button
            onClick={() => setForm((f) => ({ ...f, isActive: !f.isActive }))}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border transition-all ${
              form.isActive
                ? "bg-emerald-900/30 border-emerald-700/50 text-emerald-400 hover:bg-emerald-900/50"
                : "bg-red-900/30 border-red-700/50 text-red-400 hover:bg-red-900/50"
            }`}
            title={form.isActive ? "Activo para venta — click para pausar" : "Pausado — click para activar"}
          >
            <span className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${form.isActive ? "bg-emerald-500" : "bg-gray-600"}`}>
              <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${form.isActive ? "translate-x-4.5" : "translate-x-0.5"}`} />
            </span>
            {form.isActive ? "Activo" : "Pausado"}
          </button>

          {!isNueva && (
            <button
              onClick={handleDelete}
              className="px-3 py-2 text-red-400 hover:bg-red-900/30 rounded-lg text-sm transition-colors"
            >
              Eliminar ficha
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={saving || !form.nombre.trim()}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-60 ${
              saved
                ? "bg-green-600 text-white"
                : "bg-orange-600 hover:bg-orange-500 text-white"
            }`}
          >
            {saving ? "Guardando…" : saved ? "✓ Guardado" : isNueva ? "Crear ficha" : "Guardar cambios"}
          </button>
        </div>
      </div>

      {/* Banner: uso interno (Preparación/Base o Extras/Modificadores) */}
      {form.esPreparacion && form.categoria === "Extras/Modificadores" && (
        <div className="flex items-center gap-3 px-4 py-3 bg-cyan-900/20 border border-cyan-700/40 rounded-xl text-sm text-cyan-200">
          <span className="text-xl">🔧</span>
          <div>
            <span className="font-semibold text-cyan-300">Extra / Modificador — uso interno</span>
            <span className="text-cyan-400/80 ml-2">
              — esta ficha registra el costo real de este extra o modificador. <strong>No es visible en la tienda online.</strong>
              {" "}Rendimiento 1 porción = 1 unidad del extra que se agrega al plato.
            </span>
          </div>
        </div>
      )}
      {form.esPreparacion && form.categoria !== "Extras/Modificadores" && (
        <div className="flex items-center gap-3 px-4 py-3 bg-amber-900/20 border border-amber-700/40 rounded-xl text-sm text-amber-200">
          <span className="text-xl">🏭</span>
          <div>
            <span className="font-semibold text-amber-300">Preparación / Base de uso interno</span>
            <span className="text-amber-400/80 ml-2">
              — esta ficha alimenta el costo de otras recetas. <strong>No es visible en la tienda online.</strong>
              {" "}El rendimiento define cuántas porciones produce; cada porción tiene un costo calculado automáticamente.
            </span>
          </div>
        </div>
      )}

      {/* Banner de pausado */}
      {!form.isActive && (
        <div className="flex items-center gap-3 px-4 py-3 bg-red-900/20 border border-red-700/40 rounded-xl text-sm text-red-300">
          <span className="text-lg">⏸️</span>
          <div>
            <span className="font-semibold">Ficha pausada</span>
            <span className="text-red-400/80 ml-2">— este ítem no está disponible para venta temporalmente.</span>
          </div>
        </div>
      )}

      {/* Formulario de cabecera */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-6">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Información de la Ficha</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* Nombre */}
          <div className="md:col-span-2">
            <label className="block text-xs text-gray-400 mb-1">Nombre *</label>
            <input
              value={form.nombre}
              onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
              placeholder="Ej: Philadelphia Roll, Salsa Teriyaki…"
              className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
            />
          </div>

          {/* Categoría */}
          <div>
            <label className="block text-xs text-gray-400 mb-1">Categoría</label>
            <input
              value={form.categoria}
              onChange={(e) => {
                const cat = e.target.value;
                setForm((f) => ({
                  ...f,
                  categoria: cat,
                  // Si se escribe "Preparación/Base" → activar esPreparacion automáticamente
                  ...(cat === "Preparación/Base" && { esPreparacion: true }),
                  // Si se cambia desde "Preparación/Base" a otra cosa → desactivar esPreparacion
                  ...(f.esPreparacion && cat !== "Preparación/Base" && cat.length > 0 && { esPreparacion: false }),
                }));
              }}
              list="categorias-sugeridas"
              placeholder="Sushi, Salsas, Base…"
              className={`w-full bg-gray-700 border rounded-lg px-3 py-2 text-white text-sm focus:outline-none transition-colors ${
                form.esPreparacion
                  ? "border-amber-700/60 focus:border-amber-500"
                  : "border-gray-600 focus:border-orange-500"
              }`}
            />
            <datalist id="categorias-sugeridas">
              {/* Categorías ya usadas en la BD */}
              {[...new Set([...categoriasDB, ...CATEGORIAS_SUGERIDAS])].sort().map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            {form.esPreparacion && (
              <p className="text-xs text-amber-500 mt-1">🏭 Categoría de uso interno — no visible en tienda</p>
            )}
          </div>

          {/* Departamento */}
          <div>
            <label className="block text-xs text-gray-400 mb-1">Departamento (donde se usa)</label>
            <input
              value={form.departamentoId}
              onChange={(e) => setForm((f) => ({ ...f, departamentoId: e.target.value }))}
              placeholder="Cocina, Bar, Bodega…"
              className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
            />
          </div>

          {/* Rendimiento */}
          <div>
            <label className="block text-xs text-gray-400 mb-1">Rendimiento (cuánto produce)</label>
            <div className="flex gap-2">
              <input
                type="number" min="0.01" step="0.01"
                value={form.rendimiento}
                onChange={(e) => setForm((f) => ({ ...f, rendimiento: Number(e.target.value) || 1 }))}
                className="w-24 bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm text-right focus:outline-none focus:border-orange-500"
              />
              <select
                value={form.unidadRendimiento}
                onChange={(e) => setForm((f) => ({ ...f, unidadRendimiento: e.target.value }))}
                className="flex-1 bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
              >
                {UNIDADES_RENDIMIENTO.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Descripción */}
          <div className="md:col-span-2">
            <label className="block text-xs text-gray-400 mb-1">Descripción / Instrucciones</label>
            <textarea
              value={form.descripcion}
              onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
              rows={2}
              placeholder="Instrucciones de preparación, temperaturas, tiempos…"
              className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500 resize-none"
            />
          </div>
        </div>
      </div>

      {/* Tabla de ingredientes */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-700 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-white">Ingredientes</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Los ingredientes se toman del inventario — también quedan registrados allí para control de stock.
            </p>
          </div>
          <button
            onClick={addIngrediente}
            className="px-3 py-1.5 text-sm bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
          >
            + Agregar
          </button>
        </div>

        {productos.length === 0 && (
          <div className="px-6 py-4 text-sm text-amber-400 bg-amber-900/10 border-b border-amber-700/20 flex items-center gap-2">
            <span>⚠️</span>
            <span>El inventario está vacío. Usa <strong>&quot;＋ Nuevo producto en inventario…&quot;</strong> en el selector de cada ingrediente para agregarlo.</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-gray-400 text-xs uppercase tracking-wide border-b border-gray-700 bg-gray-750">
                <th className="px-4 py-3 text-left">Ingrediente</th>
                <th className="px-4 py-3 text-right w-28">Cantidad</th>
                <th className="px-4 py-3 text-left w-24">Unidad</th>
                <th className="px-4 py-3 text-right w-36">Precio × unidad</th>
                <th className="px-4 py-3 text-right w-28">Costo</th>
                <th className="px-4 py-3 w-10" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700">
              {ingredientesConCosto.map((ing, idx) => {
                const prod = productos.find((p) => p.id === ing.productoId);
                const factorEfectivo = ing.factorReceta ?? prod?.factorConversion ?? 1;
                // Mostrar precio basado en costoPromedio si existe
                const costoBaseDisplay = prod?.costoPromedio ?? prod?.costoUltimo ?? null;
                const precioReceta = prod
                  ? formatPrecioReceta(costoBaseDisplay, factorEfectivo, ing.unidadReceta || prod.unidadReceta)
                  : "—";

                return (
                  <tr key={idx} className="hover:bg-gray-750 transition-colors">
                    {/* Selector de producto */}
                    <td className="px-4 py-2">
                      <select
                        value={ing.productoId}
                        onChange={(e) => {
                          if (e.target.value === "__nuevo__") {
                            setNuevoProductoTargetIdx(idx);
                            setNuevoProductoForm(NUEVO_PRODUCTO_DEFAULTS);
                            setErrorProducto("");
                            setShowNuevoProducto(true);
                          } else {
                            updateIngrediente(idx, "productoId", e.target.value);
                          }
                        }}
                        className="w-full bg-gray-700 border border-gray-600 rounded px-2 py-1.5 text-white text-sm focus:outline-none focus:border-orange-500"
                      >
                        <option value="">Seleccionar producto…</option>
                        {productos.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre} ({p.unidadCompra})
                          </option>
                        ))}
                        <option value="__nuevo__">＋ Nuevo producto en inventario…</option>
                      </select>
                    </td>

                    {/* Cantidad */}
                    <td className="px-4 py-2">
                      <input
                        type="number" min="0" step="0.01"
                        value={ing.cantidadReceta || ""}
                        onChange={(e) => updateIngrediente(idx, "cantidadReceta", Number(e.target.value))}
                        className="w-full bg-gray-700 border border-gray-600 rounded px-2 py-1.5 text-white text-right text-sm focus:outline-none focus:border-orange-500"
                      />
                    </td>

                    {/* Unidad receta — seleccionable por el usuario */}
                    <td className="px-4 py-2">
                      <select
                        value={ing.unidadReceta || ""}
                        onChange={(e) => updateIngrediente(idx, "unidadReceta", e.target.value)}
                        disabled={!ing.productoId}
                        className="w-full bg-blue-900/30 border border-blue-700/50 text-blue-300 text-xs px-2 py-1.5 rounded focus:outline-none focus:border-orange-500 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {!ing.unidadReceta && <option value="">—</option>}
                        {UNIDADES_RECETA.map((u) => (
                          <option key={u.value} value={u.value}>{u.label}</option>
                        ))}
                      </select>
                    </td>

                    {/* Precio por unidad receta */}
                    <td className="px-4 py-2 text-right">
                      <span className="text-emerald-400 font-mono text-xs">{precioReceta}</span>
                    </td>

                    {/* Costo calculado */}
                    <td className="px-4 py-2 text-right font-semibold">
                      {ing.costoCalculado > 0
                        ? <span className="text-white">{fmtMoney(ing.costoCalculado)}</span>
                        : <span className="text-gray-600">—</span>
                      }
                    </td>

                    {/* Eliminar */}
                    <td className="px-4 py-2 text-center">
                      <button
                        onClick={() => removeIngrediente(idx)}
                        className="text-gray-600 hover:text-red-400 transition-colors text-lg leading-none"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Resumen de costos */}
        <div className="border-t border-gray-700 px-6 py-4">
          <div className="flex items-end justify-between flex-wrap gap-4">
            <p className="text-xs text-gray-500">
              * Los costos usan el <span className="text-gray-400 font-medium">promedio de las últimas 5 compras</span> por ingrediente.
              Se actualizan automáticamente al registrar nuevas facturas.
            </p>
            <div className="space-y-1.5 min-w-[260px]">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Subtotal ingredientes</span>
                <span className="text-gray-300">{fmtMoney(ingredientesConCosto.reduce((s, i) => s + i.costoCalculado, 0))}</span>
              </div>
              {subRecetasConCosto.length > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-amber-400/80">Subtotal preparaciones base</span>
                  <span className="text-amber-300">{fmtMoney(subRecetasConCosto.reduce((s, sr) => s + sr.costoCalculado, 0))}</span>
                </div>
              )}
              <div className="flex justify-between text-sm border-t border-gray-700 pt-1.5">
                <span className="text-gray-300 font-medium">Costo total receta</span>
                <span className="text-white font-semibold">{fmtMoney(costoTotal)}</span>
              </div>
              <div className="flex justify-between text-sm border-t border-gray-700 pt-1.5">
                <span className="text-gray-400">
                  Por {form.unidadRendimiento} ({form.rendimiento} {form.unidadRendimiento})
                </span>
                <span className="text-emerald-400 font-bold text-base">{fmtMoney(costoPorcion)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Sección Sub-recetas / Preparaciones base ──────────────────────────── */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-700 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-white flex items-center gap-2">
              <span>🏭</span> Preparaciones base / Sub-recetas
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Agrega porciones o rendimiento de otra ficha técnica como ingrediente de esta receta.
            </p>
          </div>
          <button
            onClick={addSubReceta}
            className="px-3 py-1.5 text-sm bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
          >
            + Agregar
          </button>
        </div>

        {subRecetasConCosto.length === 0 ? (
          <div className="px-6 py-5 text-center text-sm text-gray-500">
            No hay sub-recetas — usa <strong>+ Agregar</strong> para incluir una preparación base.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-400 text-xs uppercase tracking-wide border-b border-gray-700">
                  <th className="px-4 py-3 text-left">Preparación / Sub-receta</th>
                  <th className="px-4 py-3 text-right w-32">Porciones a usar</th>
                  <th className="px-4 py-3 text-right w-36">Costo por porción</th>
                  <th className="px-4 py-3 text-right w-28">Costo total</th>
                  <th className="px-4 py-3 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700">
                {subRecetasConCosto.map((sr, idx) => {
                  const fichaRef = fichas.find((f) => f.id === sr.subRecetaId);
                  return (
                    <tr key={idx} className="hover:bg-gray-750 transition-colors">
                      {/* Selector de ficha */}
                      <td className="px-4 py-2">
                        <select
                          value={sr.subRecetaId}
                          onChange={(e) => updateSubReceta(idx, "subRecetaId", e.target.value)}
                          className="w-full bg-gray-700 border border-gray-600 rounded px-2 py-1.5 text-white text-sm focus:outline-none focus:border-orange-500"
                        >
                          <option value="">— Seleccionar ficha técnica —</option>
                          {/* Preparaciones/Base primero */}
                          {fichas.filter((f) => f.esPreparacion).length > 0 && (
                            <optgroup label="🏭 Preparación / Base">
                              {fichas
                                .filter((f) => f.esPreparacion)
                                .map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.nombre} — rinde {f.rendimiento} {f.unidadRendimiento} · ₡{f.costoPorcion.toLocaleString("es-CR", { maximumFractionDigits: 0 })}/{f.unidadRendimiento}
                                  </option>
                                ))}
                            </optgroup>
                          )}
                          {/* Resto de fichas */}
                          {fichas.filter((f) => !f.esPreparacion).length > 0 && (
                            <optgroup label="📋 Otras fichas técnicas">
                              {fichas
                                .filter((f) => !f.esPreparacion)
                                .map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.nombre} — rinde {f.rendimiento} {f.unidadRendimiento} · ₡{f.costoPorcion.toLocaleString("es-CR", { maximumFractionDigits: 0 })}/{f.unidadRendimiento}
                                  </option>
                                ))}
                            </optgroup>
                          )}
                          {fichas.length === 0 && (
                            <option disabled>No hay otras fichas técnicas disponibles</option>
                          )}
                        </select>
                      </td>
                      {/* Cantidad de porciones */}
                      <td className="px-4 py-2">
                        <input
                          type="number" min="0.01" step="0.01"
                          value={sr.cantidadPorciones || ""}
                          onChange={(e) => updateSubReceta(idx, "cantidadPorciones", Number(e.target.value))}
                          className="w-full bg-gray-700 border border-gray-600 rounded px-2 py-1.5 text-white text-right text-sm focus:outline-none focus:border-orange-500"
                        />
                      </td>
                      {/* Costo por porción de la ficha seleccionada */}
                      <td className="px-4 py-2 text-right">
                        {fichaRef ? (
                          <span className="text-emerald-400 font-mono text-xs">
                            ₡{fichaRef.costoPorcion.toLocaleString("es-CR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/{fichaRef.unidadRendimiento}
                          </span>
                        ) : (
                          <span className="text-gray-600">—</span>
                        )}
                      </td>
                      {/* Costo calculado */}
                      <td className="px-4 py-2 text-right font-semibold">
                        {sr.costoCalculado > 0
                          ? <span className="text-white">₡{sr.costoCalculado.toLocaleString("es-CR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          : <span className="text-gray-600">—</span>
                        }
                      </td>
                      {/* Eliminar */}
                      <td className="px-4 py-2 text-center">
                        <button
                          onClick={() => removeSubReceta(idx)}
                          className="text-gray-600 hover:text-red-400 transition-colors text-lg leading-none"
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Notas */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-6">
        <label className="block text-xs text-gray-400 mb-2">Notas adicionales</label>
        <textarea
          value={form.notas}
          onChange={(e) => setForm((f) => ({ ...f, notas: e.target.value }))}
          rows={3}
          placeholder="Observaciones, alérgenos, tiempo de preparación, temperatura de servicio…"
          className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500 resize-none"
        />
      </div>

    </div>

    {/* ── Modal: Nuevo producto en inventario ─────────────────────────────── */}
    {showNuevoProducto && (
      <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 w-full max-w-md space-y-4 shadow-2xl">
          <div>
            <h3 className="font-semibold text-white text-lg">Agregar producto al inventario</h3>
            <p className="text-xs text-gray-400 mt-1">El producto quedará disponible aquí y en la sección de Inventario.</p>
          </div>

          {errorProducto && (
            <p className="text-sm text-red-400 bg-red-900/20 border border-red-700/30 rounded-lg px-3 py-2">{errorProducto}</p>
          )}

          {/* Nombre */}
          <div>
            <label className="block text-xs text-gray-400 mb-1">Nombre *</label>
            <input
              autoFocus
              value={nuevoProductoForm.nombre}
              onChange={(e) => setNuevoProductoForm((f) => ({ ...f, nombre: e.target.value }))}
              placeholder="Ej: Salmón fresco, Salsa teriyaki…"
              className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
            />
          </div>

          {/* Categoría */}
          <div>
            <label className="block text-xs text-gray-400 mb-1">Categoría</label>
            <input
              value={nuevoProductoForm.categoria}
              onChange={(e) => setNuevoProductoForm((f) => ({ ...f, categoria: e.target.value }))}
              placeholder="Carnes, Salsas, Vegetales…"
              className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
            />
          </div>

          {/* Unidad compra + receta */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Unidad de compra</label>
              <select
                value={nuevoProductoForm.unidadCompra}
                onChange={(e) => {
                  const uc = e.target.value;
                  const factor = factorSugerido(uc, nuevoProductoForm.unidadReceta);
                  setNuevoProductoForm((f) => ({ ...f, unidadCompra: uc, factorConversion: factor }));
                }}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
              >
                {UNIDADES_COMPRA.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Unidad de receta</label>
              <select
                value={nuevoProductoForm.unidadReceta}
                onChange={(e) => {
                  const ur = e.target.value;
                  const factor = factorSugerido(nuevoProductoForm.unidadCompra, ur);
                  setNuevoProductoForm((f) => ({ ...f, unidadReceta: ur, factorConversion: factor }));
                }}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
              >
                {UNIDADES_RECETA.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
              </select>
            </div>
          </div>

          {/* Factor de conversión + costo */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">
                Factor conversión
                <span className="text-gray-500 ml-1">(1 {nuevoProductoForm.unidadCompra} = ? {nuevoProductoForm.unidadReceta})</span>
              </label>
              <input
                type="number" min="0.001" step="0.001"
                value={nuevoProductoForm.factorConversion}
                onChange={(e) => setNuevoProductoForm((f) => ({ ...f, factorConversion: Number(e.target.value) || 1 }))}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Costo por {nuevoProductoForm.unidadCompra}</label>
              <input
                type="number" min="0" step="0.01"
                value={nuevoProductoForm.costoUltimo}
                onChange={(e) => setNuevoProductoForm((f) => ({ ...f, costoUltimo: e.target.value }))}
                placeholder="Opcional"
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          {/* Botones */}
          <div className="flex gap-3 justify-end pt-2">
            <button
              onClick={() => { setShowNuevoProducto(false); setErrorProducto(""); }}
              className="px-4 py-2 text-sm text-gray-400 hover:text-white rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={crearProductoEnInventario}
              disabled={savingProducto || !nuevoProductoForm.nombre.trim()}
              className="px-4 py-2 text-sm bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white font-medium rounded-lg transition-colors"
            >
              {savingProducto ? "Guardando…" : "Crear e insertar"}
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
