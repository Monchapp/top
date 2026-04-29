"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface FichaTecnicaIngrediente {
  id: string;
  productoId: string;
  cantidadReceta: number;
  unidadReceta: string;
  costoCalculado: number;
  notas: string | null;
  producto: {
    id: string;
    nombre: string;
    unidadReceta: string;
    unidadCompra: string;
    factorConversion: number;
    costoUltimo: number | null;
  };
}

interface FichaTecnica {
  id: string;
  nombre: string;
  costoTotal: number;
  costoPorcion: number;
  ingredientes: FichaTecnicaIngrediente[];
}

interface ModificadorOpcion {
  id: string;
  nombre: string;
  precio: string;
  isActive: boolean;
  fichaTecnica: FichaTecnica | null;
}

interface MenuItemMin {
  id: string;
  name: string;
}

interface ModificadorGrupo {
  id: string;
  nombre: string;
  descripcion: string | null;
  minSelects: number;
  maxSelects: number;
  isActive: boolean;
  sortOrder: number;
  opciones: ModificadorOpcion[];
  itemGrupos: { sortOrder: number; menuItem: MenuItemMin & { category: { id: string; name: string } } }[];
}

interface MenuItemConCat {
  id: string;
  name: string;
}

interface CategoriaConItems {
  id: string;
  name: string;
  items: MenuItemConCat[];
}

interface ProductoMin {
  id: string;
  nombre: string;
  unidadReceta: string;
  costoUltimo: number | null;
  factorConversion: number;
}

function condicionLabel(min: number, max: number): string {
  if (min >= 1 && max === 1) return "Obligatorio · Solo 1";
  if (min >= 1 && max > 1) return `Obligatorio · Entre ${min} y ${max}`;
  if (min === 0 && max === 1) return "Opcional · Solo 1";
  if (min === 0 && max === 0) return "Opcional · Sin límite";
  if (min === 0 && max > 1) return `Opcional · Hasta ${max}`;
  return `Min ${min} · Max ${max}`;
}

// ──────────────────────────────────────────────────────────────────────────────
// Modal: Ficha técnica de una opción
// ──────────────────────────────────────────────────────────────────────────────

interface IngredienteEdit {
  productoId: string;
  cantidadReceta: number;
  unidadReceta: string;
  notas: string;
}

function FichaTecnicaOpcionModal({
  opcion,
  grupoId,
  restaurantId,
  onClose,
  onSaved,
}: {
  opcion: ModificadorOpcion;
  grupoId: string;
  restaurantId: string;
  onClose: () => void;
  onSaved: (opcionId: string, ficha: FichaTecnica | null) => void;
}) {
  const [ficha, setFicha] = useState<FichaTecnica | null>(opcion.fichaTecnica ?? null);
  const [productos, setProductos] = useState<ProductoMin[]>([]);
  const [ingredientes, setIngredientes] = useState<IngredienteEdit[]>(
    opcion.fichaTecnica?.ingredientes.map((i) => ({
      productoId: i.productoId,
      cantidadReceta: i.cantidadReceta,
      unidadReceta: i.unidadReceta,
      notas: i.notas ?? "",
    })) ?? []
  );
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState("");
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [error, setError] = useState("");

  const baseUrl = `/api/restaurants/${restaurantId}/modificadores/${grupoId}/opciones/${opcion.id}/ficha`;

  // Cargar productos del inventario
  useEffect(() => {
    fetch(`/api/restaurants/${restaurantId}/inventario`)
      .then((r) => r.ok ? r.json() : [])
      .then(setProductos)
      .catch(() => {});
  }, [restaurantId]);

  const costoTotal = ingredientes.reduce((sum, ing) => {
    const prod = productos.find((p) => p.id === ing.productoId);
    if (!prod || !prod.costoUltimo) return sum;
    const costo = (ing.cantidadReceta * prod.costoUltimo) / (prod.factorConversion || 1);
    return sum + costo;
  }, 0);

  const addIngrediente = (prod: ProductoMin) => {
    if (ingredientes.find((i) => i.productoId === prod.id)) return;
    setIngredientes((prev) => [
      ...prev,
      { productoId: prod.id, cantidadReceta: 0, unidadReceta: prod.unidadReceta, notas: "" },
    ]);
    setShowProductPicker(false);
    setSearch("");
  };

  const removeIngrediente = (productoId: string) => {
    setIngredientes((prev) => prev.filter((i) => i.productoId !== productoId));
  };

  const updateIngrediente = (productoId: string, field: keyof IngredienteEdit, value: string | number) => {
    setIngredientes((prev) =>
      prev.map((i) => i.productoId === productoId ? { ...i, [field]: value } : i)
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const payload = {
        nombre: opcion.nombre,
        ingredientes: ingredientes
          .filter((i) => i.cantidadReceta > 0)
          .map((i) => ({
            productoId: i.productoId,
            cantidadReceta: i.cantidadReceta,
            unidadReceta: i.unidadReceta,
            notas: i.notas || null,
          })),
      };

      const method = ficha ? "PUT" : "POST";
      const res = await fetch(baseUrl, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Error al guardar");
      const saved: FichaTecnica = await res.json();
      setFicha(saved);
      onSaved(opcion.id, saved);
      onClose();
    } catch {
      setError("Error al guardar la ficha técnica");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!ficha || !confirm("¿Eliminar la ficha técnica de esta opción?")) return;
    setDeleting(true);
    try {
      const res = await fetch(baseUrl, { method: "DELETE" });
      if (!res.ok) throw new Error();
      onSaved(opcion.id, null);
      onClose();
    } catch {
      setError("Error al eliminar");
    } finally {
      setDeleting(false);
    }
  };

  const filteredProductos = productos.filter(
    (p) =>
      p.nombre.toLowerCase().includes(search.toLowerCase()) &&
      !ingredientes.find((i) => i.productoId === p.id)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-800 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-white">Ficha técnica</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Descargas de inventario para: <span className="text-orange-400 font-medium">{opcion.nombre}</span>
            </p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-300 transition-colors mt-0.5">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* Ingredientes actuales */}
          {ingredientes.length === 0 ? (
            <div className="text-center py-8 space-y-1">
              <svg className="w-8 h-8 mx-auto text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
              </svg>
              <p className="text-xs text-gray-600">Sin ingredientes — agrega insumos del inventario</p>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="grid grid-cols-[1fr_80px_80px_28px] gap-2 px-2 mb-1">
                <span className="text-xs text-gray-600">Insumo</span>
                <span className="text-xs text-gray-600 text-right">Cantidad</span>
                <span className="text-xs text-gray-600 text-right">Costo</span>
                <span />
              </div>
              {ingredientes.map((ing) => {
                const prod = productos.find((p) => p.id === ing.productoId);
                const costo = prod?.costoUltimo
                  ? (ing.cantidadReceta * prod.costoUltimo) / (prod.factorConversion || 1)
                  : 0;
                return (
                  <div
                    key={ing.productoId}
                    className="grid grid-cols-[1fr_80px_80px_28px] gap-2 items-center px-2 py-1.5 rounded-lg bg-gray-800/50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm text-white truncate">{prod?.nombre ?? ing.productoId}</p>
                      <p className="text-xs text-gray-500">{ing.unidadReceta}</p>
                    </div>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={ing.cantidadReceta || ""}
                      onChange={(e) =>
                        updateIngrediente(ing.productoId, "cantidadReceta", parseFloat(e.target.value) || 0)
                      }
                      className="w-full px-2 py-1 bg-gray-800 border border-gray-700 rounded text-xs text-white text-right outline-none focus:border-orange-500"
                      placeholder="0"
                    />
                    <span className="text-xs text-gray-400 text-right">
                      {costo > 0 ? `$${costo.toFixed(2)}` : "—"}
                    </span>
                    <button
                      onClick={() => removeIngrediente(ing.productoId)}
                      className="text-gray-600 hover:text-red-400 transition-colors flex items-center justify-center"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Costo total */}
          {ingredientes.length > 0 && (
            <div className="flex items-center justify-between px-3 py-2 bg-gray-800 rounded-lg border border-gray-700">
              <span className="text-xs text-gray-400">Costo total de descarga</span>
              <span className="text-sm font-semibold text-orange-400">
                ${costoTotal.toFixed(2)}
              </span>
            </div>
          )}

          {/* Agregar ingrediente */}
          <div className="relative">
            {showProductPicker ? (
              <div className="space-y-2">
                <input
                  autoFocus
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar insumo..."
                  className="w-full px-3 py-2 bg-gray-800 border border-orange-500/50 rounded-lg text-sm text-white placeholder-gray-500 outline-none"
                />
                <div className="max-h-40 overflow-y-auto space-y-0.5 bg-gray-800 rounded-lg border border-gray-700 p-1">
                  {filteredProductos.length === 0 ? (
                    <p className="text-xs text-gray-600 px-3 py-2">
                      {search ? "Sin coincidencias" : "Sin insumos disponibles"}
                    </p>
                  ) : (
                    filteredProductos.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => addIngrediente(p)}
                        className="w-full text-left px-3 py-1.5 rounded hover:bg-gray-700 transition-colors"
                      >
                        <span className="text-sm text-white">{p.nombre}</span>
                        <span className="text-xs text-gray-500 ml-2">{p.unidadReceta}</span>
                      </button>
                    ))
                  )}
                </div>
                <button
                  onClick={() => { setShowProductPicker(false); setSearch(""); }}
                  className="text-xs text-gray-500 hover:text-gray-400"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowProductPicker(true)}
                className="text-xs text-gray-500 hover:text-orange-400 transition-colors flex items-center gap-1"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Agregar insumo
              </button>
            )}
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-800 flex items-center gap-2">
          {ficha && (
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-red-400 text-sm hover:border-red-500/30 disabled:opacity-50 transition-colors"
            >
              {deleting ? "..." : "Eliminar ficha"}
            </button>
          )}
          <div className="flex-1" />
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 text-sm hover:border-gray-600 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={saving || ingredientes.filter((i) => i.cantidadReceta > 0).length === 0}
            className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white text-sm font-medium transition-colors"
          >
            {saving ? "Guardando..." : ficha ? "Guardar cambios" : "Crear ficha"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// Modal: Editar grupo (nombre, descripcion, condiciones, ítems asignados)
// ──────────────────────────────────────────────────────────────────────────────
function GrupoModal({
  grupo,
  categorias,
  restaurantId,
  onClose,
  onSaved,
}: {
  grupo: ModificadorGrupo | null; // null = crear nuevo
  categorias: CategoriaConItems[];
  restaurantId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = grupo === null;
  const [nombre, setNombre] = useState(grupo?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(grupo?.descripcion ?? "");
  const [minSelects, setMinSelects] = useState(grupo?.minSelects ?? 0);
  const [maxSelects, setMaxSelects] = useState(grupo?.maxSelects ?? 1);
  // Map: itemId → sortOrder (posición del grupo dentro del ítem)
  const [selectedItems, setSelectedItems] = useState<Map<string, number>>(
    new Map(grupo?.itemGrupos.map((ig) => [ig.menuItem.id, ig.sortOrder]) ?? [])
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const toggleItem = (itemId: string) => {
    setSelectedItems((prev) => {
      const next = new Map(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        // Default: al final (mayor sortOrder actual + 1, o 0)
        const maxOrder = next.size > 0 ? Math.max(...Array.from(next.values())) : -1;
        next.set(itemId, maxOrder + 1);
      }
      return next;
    });
  };

  const setItemOrder = (itemId: string, order: number) => {
    setSelectedItems((prev) => {
      const next = new Map(prev);
      next.set(itemId, isNaN(order) ? 0 : order);
      return next;
    });
  };

  const handleSave = async () => {
    if (!nombre.trim()) { setError("El nombre es requerido"); return; }
    setSaving(true);
    setError("");
    try {
      let grupoId = grupo?.id;

      if (isNew) {
        const res = await fetch(`/api/restaurants/${restaurantId}/modificadores`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nombre, descripcion: descripcion || null, minSelects, maxSelects }),
        });
        if (!res.ok) throw new Error("Error al crear grupo");
        const created = await res.json();
        grupoId = created.id;
      } else {
        const res = await fetch(`/api/restaurants/${restaurantId}/modificadores/${grupo!.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nombre, descripcion: descripcion || null, minSelects, maxSelects }),
        });
        if (!res.ok) throw new Error("Error al actualizar grupo");
      }

      // Sync items con sortOrder por ítem
      const items = Array.from(selectedItems.entries()).map(([itemId, sortOrder]) => ({ itemId, sortOrder }));
      await fetch(`/api/restaurants/${restaurantId}/modificadores/${grupoId}/items`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });

      onSaved();
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-800 flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">
            {isNew ? "Nuevo grupo de modificadores" : "Editar grupo"}
          </h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-300 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {/* Nombre */}
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5">Nombre del grupo *</label>
            <input
              autoFocus
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="ej: Tipo de cocción, Salsas adicionales..."
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 outline-none focus:border-orange-500 transition-colors"
            />
          </div>

          {/* Descripcion */}
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5">Descripción (opcional)</label>
            <input
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="ej: Elige cómo quieres tu platillo"
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 outline-none focus:border-orange-500 transition-colors"
            />
          </div>

          {/* Condiciones */}
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-3">Condiciones de selección</label>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-gray-800 rounded-lg p-3">
                <p className="text-xs text-gray-500 mb-1">Mínimo a elegir</p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setMinSelects(Math.max(0, minSelects - 1))}
                    className="w-7 h-7 rounded bg-gray-700 hover:bg-gray-600 text-white flex items-center justify-center text-sm font-medium transition-colors"
                  >−</button>
                  <span className="text-lg font-bold text-white w-6 text-center">{minSelects}</span>
                  <button
                    onClick={() => setMinSelects(minSelects + 1)}
                    className="w-7 h-7 rounded bg-gray-700 hover:bg-gray-600 text-white flex items-center justify-center text-sm font-medium transition-colors"
                  >+</button>
                </div>
                <p className="text-xs text-gray-600 mt-1">{minSelects === 0 ? "Opcional" : "Obligatorio"}</p>
              </div>
              <div className="bg-gray-800 rounded-lg p-3">
                <p className="text-xs text-gray-500 mb-1">Máximo a elegir</p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setMaxSelects(Math.max(0, maxSelects - 1))}
                    className="w-7 h-7 rounded bg-gray-700 hover:bg-gray-600 text-white flex items-center justify-center text-sm font-medium transition-colors"
                  >−</button>
                  <span className="text-lg font-bold text-white w-6 text-center">{maxSelects}</span>
                  <button
                    onClick={() => setMaxSelects(maxSelects + 1)}
                    className="w-7 h-7 rounded bg-gray-700 hover:bg-gray-600 text-white flex items-center justify-center text-sm font-medium transition-colors"
                  >+</button>
                </div>
                <p className="text-xs text-gray-600 mt-1">{maxSelects === 0 ? "Sin límite" : maxSelects === 1 ? "Solo 1 opción" : `Hasta ${maxSelects}`}</p>
              </div>
            </div>
            <div className="mt-2 px-3 py-2 bg-orange-500/10 border border-orange-500/20 rounded-lg">
              <p className="text-xs text-orange-300">
                <span className="font-medium">Resultado: </span>
                {condicionLabel(minSelects, maxSelects)}
              </p>
            </div>
          </div>

          {/* Items del menú */}
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1">
              Asignar a ítems del menú
              <span className="ml-2 text-gray-600">({selectedItems.size} seleccionados)</span>
            </label>
            <p className="text-xs text-gray-600 mb-2">
              La <span className="text-gray-400 font-medium">posición</span> define el orden en que aparece este grupo respecto a otros grupos del mismo ítem (0 = primero).
            </p>
            <div className="space-y-3 max-h-52 overflow-y-auto pr-1">
              {categorias.map((cat) => (
                <div key={cat.id}>
                  <p className="text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wider">{cat.name}</p>
                  <div className="space-y-1">
                    {cat.items.map((item) => {
                      const isSelected = selectedItems.has(item.id);
                      const order = selectedItems.get(item.id) ?? 0;
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors ${
                            isSelected
                              ? "bg-orange-500/15 border border-orange-500/30"
                              : "bg-gray-800 border border-transparent hover:border-gray-600"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleItem(item.id)}
                            className="w-4 h-4 accent-orange-500 rounded cursor-pointer"
                          />
                          <span
                            className="flex-1 text-sm text-white cursor-pointer"
                            onClick={() => toggleItem(item.id)}
                          >
                            {item.name}
                          </span>
                          {isSelected && (
                            <div className="flex items-center gap-1">
                              <span className="text-xs text-gray-500">pos.</span>
                              <input
                                type="number"
                                min={0}
                                value={order}
                                onChange={(e) => setItemOrder(item.id, parseInt(e.target.value))}
                                onClick={(e) => e.stopPropagation()}
                                className="w-12 px-1.5 py-0.5 bg-gray-700 border border-gray-600 rounded text-xs text-white text-center outline-none focus:border-orange-500"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {cat.items.length === 0 && (
                      <p className="text-xs text-gray-600 pl-3">Sin ítems activos</p>
                    )}
                  </div>
                </div>
              ))}
              {categorias.length === 0 && (
                <p className="text-xs text-gray-600">No hay categorías con ítems activos</p>
              )}
            </div>
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-800 flex gap-2 justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 text-sm hover:border-gray-600 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !nombre.trim()}
            className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white text-sm font-medium transition-colors"
          >
            {saving ? "Guardando..." : isNew ? "Crear grupo" : "Guardar cambios"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// Tarjeta de un grupo con sus opciones
// ──────────────────────────────────────────────────────────────────────────────
function GrupoCard({
  grupo,
  restaurantId,
  onEdit,
  onDelete,
  onDuplicate,
  onOpcionesChanged,
  isDragOver,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: {
  grupo: ModificadorGrupo;
  restaurantId: string;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onOpcionesChanged: (grupoId: string, opciones: ModificadorOpcion[]) => void;
  isDragOver: boolean;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
  onDragEnd: () => void;
}) {
  const [addingOpcion, setAddingOpcion] = useState(false);
  const [newNombre, setNewNombre] = useState("");
  const [newPrecio, setNewPrecio] = useState("");
  const [creatingOpcion, setCreatingOpcion] = useState(false);

  // Inline edit of options
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNombre, setEditNombre] = useState("");
  const [editPrecio, setEditPrecio] = useState("");

  // Ficha técnica modal
  const [fichaOpcion, setFichaOpcion] = useState<ModificadorOpcion | null>(null);

  const createOpcion = async () => {
    if (!newNombre.trim()) return;
    setCreatingOpcion(true);
    try {
      const res = await fetch(
        `/api/restaurants/${restaurantId}/modificadores/${grupo.id}/opciones`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nombre: newNombre, precio: parseFloat(newPrecio || "0") }),
        }
      );
      if (!res.ok) return;
      const nueva = await res.json();
      // Asegurar que tenga fichaTecnica: null
      onOpcionesChanged(grupo.id, [...grupo.opciones, { ...nueva, fichaTecnica: null }]);
      setNewNombre("");
      setNewPrecio("");
      setAddingOpcion(false);
    } finally {
      setCreatingOpcion(false);
    }
  };

  const deleteOpcion = async (opcionId: string) => {
    await fetch(
      `/api/restaurants/${restaurantId}/modificadores/${grupo.id}/opciones?id=${opcionId}`,
      { method: "DELETE" }
    );
    onOpcionesChanged(grupo.id, grupo.opciones.filter((o) => o.id !== opcionId));
  };

  const startEdit = (o: ModificadorOpcion) => {
    setEditingId(o.id);
    setEditNombre(o.nombre);
    setEditPrecio(String(o.precio));
  };

  const saveEdit = async (o: ModificadorOpcion) => {
    const res = await fetch(
      `/api/restaurants/${restaurantId}/modificadores/${grupo.id}/opciones`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: o.id, nombre: editNombre, precio: parseFloat(editPrecio || "0") }),
      }
    );
    if (res.ok) {
      const updated = await res.json();
      onOpcionesChanged(
        grupo.id,
        grupo.opciones.map((op) => op.id === o.id ? { ...updated, fichaTecnica: o.fichaTecnica } : op)
      );
    }
    setEditingId(null);
  };

  const handleFichaSaved = (opcionId: string, ficha: FichaTecnica | null) => {
    onOpcionesChanged(
      grupo.id,
      grupo.opciones.map((op) => op.id === opcionId ? { ...op, fichaTecnica: ficha } : op)
    );
  };

  const itemNames = grupo.itemGrupos.map((ig) => ig.menuItem.name);

  return (
    <>
      <div
        draggable
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onDragEnd={onDragEnd}
        className={`rounded-xl bg-gray-900 border overflow-hidden transition-all ${
          isDragOver ? "border-orange-500 shadow-lg shadow-orange-500/10 scale-[1.01]" : "border-gray-800"
        }`}
      >
        {/* Header del grupo */}
        <div className="px-4 py-3 border-b border-gray-800/50 flex items-start justify-between gap-3">
          {/* Drag handle */}
          <div
            className="mt-0.5 shrink-0 cursor-grab active:cursor-grabbing text-gray-600 hover:text-gray-400 transition-colors"
            title="Arrastrar para reordenar"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <circle cx="9" cy="5" r="1.5" /><circle cx="15" cy="5" r="1.5" />
              <circle cx="9" cy="12" r="1.5" /><circle cx="15" cy="12" r="1.5" />
              <circle cx="9" cy="19" r="1.5" /><circle cx="15" cy="19" r="1.5" />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-white">{grupo.nombre}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full ${
                grupo.minSelects > 0
                  ? "bg-orange-500/15 text-orange-300 border border-orange-500/20"
                  : "bg-gray-800 text-gray-400 border border-gray-700"
              }`}>
                {condicionLabel(grupo.minSelects, grupo.maxSelects)}
              </span>
            </div>
            {grupo.descripcion && (
              <p className="text-xs text-gray-500 mt-0.5">{grupo.descripcion}</p>
            )}
            {itemNames.length > 0 && (
              <p className="text-xs text-gray-600 mt-1">
                Asignado a: {itemNames.slice(0, 3).join(", ")}
                {itemNames.length > 3 && ` +${itemNames.length - 3} más`}
              </p>
            )}
            {itemNames.length === 0 && (
              <p className="text-xs text-gray-700 mt-1">Sin asignar a ítems</p>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={onEdit}
              className="p-1.5 rounded-lg hover:bg-gray-800 text-gray-500 hover:text-gray-300 transition-colors"
              title="Editar grupo"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </button>
            <button
              onClick={onDuplicate}
              className="p-1.5 rounded-lg hover:bg-gray-800 text-gray-500 hover:text-gray-300 transition-colors"
              title="Duplicar grupo"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </button>
            <button
              onClick={onDelete}
              className="p-1.5 rounded-lg hover:bg-gray-800 text-gray-500 hover:text-red-400 transition-colors"
              title="Eliminar grupo"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>

        {/* Lista de opciones */}
        <div className="px-4 py-2 space-y-0.5">
          {grupo.opciones.length === 0 && !addingOpcion && (
            <p className="text-xs text-gray-700 py-2">Sin opciones — agrega la primera</p>
          )}

          {grupo.opciones.map((opcion) => (
            <div key={opcion.id} className="flex items-center gap-2 py-1.5 px-2 rounded hover:bg-gray-800/50 group">
              {editingId === opcion.id ? (
                <>
                  <input
                    autoFocus
                    value={editNombre}
                    onChange={(e) => setEditNombre(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && saveEdit(opcion)}
                    onBlur={() => saveEdit(opcion)}
                    className="flex-1 bg-gray-800 border border-orange-500/50 rounded px-2 py-1 text-sm text-white outline-none"
                  />
                  <span className="text-xs text-gray-500">+</span>
                  <input
                    type="number"
                    value={editPrecio}
                    onChange={(e) => setEditPrecio(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && saveEdit(opcion)}
                    onBlur={() => saveEdit(opcion)}
                    className="w-20 bg-gray-800 border border-orange-500/50 rounded px-2 py-1 text-xs text-gray-300 text-right outline-none"
                  />
                </>
              ) : (
                <>
                  <span
                    className="flex-1 text-sm text-white cursor-pointer"
                    onClick={() => startEdit(opcion)}
                  >
                    {opcion.nombre}
                  </span>
                  <span className="text-xs text-gray-500">+</span>
                  <span
                    className="w-20 text-xs text-gray-400 text-right cursor-pointer"
                    onClick={() => startEdit(opcion)}
                  >
                    {parseFloat(opcion.precio) === 0 ? "—" : parseFloat(opcion.precio).toLocaleString()}
                  </span>

                  {/* Botón ficha técnica */}
                  <button
                    onClick={() => setFichaOpcion(opcion)}
                    title={opcion.fichaTecnica ? "Ver/editar ficha técnica" : "Crear ficha técnica"}
                    className={`p-1 rounded transition-all ${
                      opcion.fichaTecnica
                        ? "text-orange-400 opacity-100"
                        : "opacity-0 group-hover:opacity-100 text-gray-500 hover:text-orange-400"
                    }`}
                  >
                    {/* Icono beaker / flask */}
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                    </svg>
                  </button>

                  <button
                    onClick={() => deleteOpcion(opcion.id)}
                    className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-red-400 transition-all p-1"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </>
              )}
            </div>
          ))}

          {/* Add option form */}
          {addingOpcion ? (
            <div className="flex gap-2 mt-2 pb-2">
              <input
                autoFocus
                type="text"
                value={newNombre}
                onChange={(e) => setNewNombre(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && createOpcion()}
                placeholder="Nombre de la opción"
                className="flex-1 px-2 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-xs outline-none focus:border-orange-500"
              />
              <input
                type="number"
                value={newPrecio}
                onChange={(e) => setNewPrecio(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && createOpcion()}
                placeholder="Precio"
                className="w-24 px-2 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-xs outline-none focus:border-orange-500"
              />
              <button
                onClick={createOpcion}
                disabled={creatingOpcion || !newNombre.trim()}
                className="px-3 py-1.5 rounded bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white text-xs font-medium"
              >
                {creatingOpcion ? "..." : "+"}
              </button>
              <button
                onClick={() => { setAddingOpcion(false); setNewNombre(""); setNewPrecio(""); }}
                className="px-2 py-1.5 rounded bg-gray-800 text-gray-400 text-xs hover:text-gray-300"
              >
                ✕
              </button>
            </div>
          ) : (
            <button
              onClick={() => setAddingOpcion(true)}
              className="text-xs text-gray-500 hover:text-orange-400 transition-colors mt-1 pb-2"
            >
              + Agregar opción
            </button>
          )}
        </div>
      </div>

      {/* Modal ficha técnica */}
      {fichaOpcion && (
        <FichaTecnicaOpcionModal
          opcion={fichaOpcion}
          grupoId={grupo.id}
          restaurantId={restaurantId}
          onClose={() => setFichaOpcion(null)}
          onSaved={handleFichaSaved}
        />
      )}
    </>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// Vista: Orden de modificadores por ítem
// ──────────────────────────────────────────────────────────────────────────────
type ItemGrupoEntry = { grupoId: string; grupoNombre: string };
type ItemData = { itemName: string; catName: string; groups: ItemGrupoEntry[] };

function OrdenPorItemView({
  grupos,
  restaurantId,
}: {
  grupos: ModificadorGrupo[];
  restaurantId: string;
}) {
  const [orders, setOrders] = useState<Map<string, ItemData>>(() => new Map());
  const [saving, setSaving] = useState<Set<string>>(() => new Set());
  const [savedItems, setSavedItems] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    // Acumular por ítem: {sortOrder temporal para ordenar, luego descartar}
    type TempEntry = { grupoId: string; grupoNombre: string; sortOrder: number };
    const map = new Map<string, { itemName: string; catName: string; groups: TempEntry[] }>();
    for (const grupo of grupos) {
      for (const ig of grupo.itemGrupos) {
        if (!map.has(ig.menuItem.id)) {
          map.set(ig.menuItem.id, {
            itemName: ig.menuItem.name,
            catName: ig.menuItem.category.name,
            groups: [],
          });
        }
        map.get(ig.menuItem.id)!.groups.push({
          grupoId: grupo.id,
          grupoNombre: grupo.nombre,
          sortOrder: ig.sortOrder,
        });
      }
    }
    // Ordenar grupos de cada ítem por sortOrder
    const clean = new Map<string, ItemData>();
    for (const [itemId, val] of map) {
      val.groups.sort((a, b) => a.sortOrder - b.sortOrder);
      clean.set(itemId, {
        itemName: val.itemName,
        catName: val.catName,
        groups: val.groups.map(({ grupoId, grupoNombre }) => ({ grupoId, grupoNombre })),
      });
    }
    setOrders(clean);
  }, [grupos]);

  const moveUp = (itemId: string, idx: number) => {
    if (idx === 0) return;
    setOrders((prev) => {
      const next = new Map(prev);
      const item = { ...next.get(itemId)! };
      const groups = [...item.groups];
      [groups[idx - 1], groups[idx]] = [groups[idx], groups[idx - 1]];
      next.set(itemId, { ...item, groups });
      return next;
    });
  };

  const moveDown = (itemId: string, idx: number, len: number) => {
    if (idx === len - 1) return;
    setOrders((prev) => {
      const next = new Map(prev);
      const item = { ...next.get(itemId)! };
      const groups = [...item.groups];
      [groups[idx], groups[idx + 1]] = [groups[idx + 1], groups[idx]];
      next.set(itemId, { ...item, groups });
      return next;
    });
  };

  const saveItem = async (itemId: string) => {
    const item = orders.get(itemId);
    if (!item) return;
    setSaving((prev) => new Set(prev).add(itemId));
    const grupoOrders = item.groups.map((g, i) => ({ grupoId: g.grupoId, sortOrder: i }));
    await fetch(`/api/restaurants/${restaurantId}/menu/items/${itemId}/mod-order`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ grupoOrders }),
    });
    setSaving((prev) => { const n = new Set(prev); n.delete(itemId); return n; });
    setSavedItems((prev) => new Set(prev).add(itemId));
    setTimeout(
      () => setSavedItems((prev) => { const n = new Set(prev); n.delete(itemId); return n; }),
      2000
    );
  };

  if (orders.size === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-sm text-gray-500">Ningún ítem tiene grupos de modificadores asignados.</p>
      </div>
    );
  }

  // Agrupar por categoría
  const byCat = new Map<string, { catName: string; items: [string, ItemData][] }>();
  for (const [itemId, data] of orders) {
    if (!byCat.has(data.catName)) byCat.set(data.catName, { catName: data.catName, items: [] });
    byCat.get(data.catName)!.items.push([itemId, data]);
  }

  return (
    <div className="space-y-6">
      <p className="text-xs text-gray-500">
        Ordena los grupos de modificadores para cada ítem del menú. Los cambios se guardan por ítem de forma independiente.
      </p>
      {Array.from(byCat.values()).map(({ catName, items }) => (
        <div key={catName}>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">{catName}</p>
          <div className="space-y-3">
            {items.map(([itemId, data]) => {
              const isSaving = saving.has(itemId);
              const isSaved = savedItems.has(itemId);
              return (
                <div key={itemId} className="rounded-xl bg-gray-900 border border-gray-800 overflow-hidden">
                  {/* Header del ítem */}
                  <div className="px-4 py-2.5 border-b border-gray-800 flex items-center justify-between">
                    <span className="text-sm font-medium text-white">{data.itemName}</span>
                    <button
                      onClick={() => saveItem(itemId)}
                      disabled={isSaving}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                        isSaved
                          ? "bg-green-600/20 text-green-400 border border-green-600/30"
                          : "bg-orange-500 hover:bg-orange-400 text-white disabled:opacity-50"
                      }`}
                    >
                      {isSaving ? "Guardando..." : isSaved ? "Guardado" : "Guardar orden"}
                    </button>
                  </div>
                  {/* Grupos ordenables */}
                  <div className="divide-y divide-gray-800/60">
                    {data.groups.map((g, idx) => (
                      <div key={g.grupoId} className="flex items-center gap-3 px-4 py-2.5">
                        {/* Número de posición */}
                        <span className="w-5 text-center text-xs font-mono text-gray-600">{idx + 1}</span>
                        <span className="flex-1 text-sm text-gray-200">{g.grupoNombre}</span>
                        {/* Botones ↑/↓ */}
                        <div className="flex gap-1">
                          <button
                            onClick={() => moveUp(itemId, idx)}
                            disabled={idx === 0}
                            className="w-7 h-7 rounded flex items-center justify-center bg-gray-800 hover:bg-gray-700 disabled:opacity-25 transition-colors"
                            title="Mover arriba"
                          >
                            <svg className="w-3.5 h-3.5 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 15l7-7 7 7" />
                            </svg>
                          </button>
                          <button
                            onClick={() => moveDown(itemId, idx, data.groups.length)}
                            disabled={idx === data.groups.length - 1}
                            className="w-7 h-7 rounded flex items-center justify-center bg-gray-800 hover:bg-gray-700 disabled:opacity-25 transition-colors"
                            title="Mover abajo"
                          >
                            <svg className="w-3.5 h-3.5 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// Página principal
// ──────────────────────────────────────────────────────────────────────────────
export default function ExtrasPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const [grupos, setGrupos] = useState<ModificadorGrupo[]>([]);
  const [categorias, setCategorias] = useState<CategoriaConItems[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalGrupo, setModalGrupo] = useState<ModificadorGrupo | null | undefined>(undefined);
  const [activeTab, setActiveTab] = useState<"grupos" | "por-item">("grupos");
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  // undefined = cerrado, null = nuevo, ModificadorGrupo = editar

  const fetchData = useCallback(async () => {
    const [gruposRes, catsRes] = await Promise.all([
      fetch(`/api/restaurants/${restaurantId}/modificadores`),
      fetch(`/api/restaurants/${restaurantId}/menu/items`),
    ]);
    if (gruposRes.ok) setGrupos(await gruposRes.json());
    if (catsRes.ok) setCategorias(await catsRes.json());
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleDeleteGrupo = async (grupoId: string) => {
    if (!confirm("¿Eliminar este grupo y todas sus opciones?")) return;
    await fetch(`/api/restaurants/${restaurantId}/modificadores/${grupoId}`, { method: "DELETE" });
    setGrupos((prev) => prev.filter((g) => g.id !== grupoId));
  };

  const handleDuplicateGrupo = async (grupoId: string) => {
    const res = await fetch(
      `/api/restaurants/${restaurantId}/modificadores/${grupoId}/duplicate`,
      { method: "POST" }
    );
    if (!res.ok) return;
    const copia = await res.json();
    setGrupos((prev) => [...prev, copia]);
  };

  const handleOpcionesChanged = (grupoId: string, opciones: ModificadorOpcion[]) => {
    setGrupos((prev) => prev.map((g) => g.id === grupoId ? { ...g, opciones } : g));
  };

  const handleDrop = async (targetId: string) => {
    if (!dragId || dragId === targetId) { setDragId(null); setDragOverId(null); return; }
    const reordered = [...grupos];
    const fromIdx = reordered.findIndex((g) => g.id === dragId);
    const toIdx = reordered.findIndex((g) => g.id === targetId);
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    setGrupos(reordered);
    setDragId(null);
    setDragOverId(null);
    // Persist new sortOrder
    await Promise.all(
      reordered.map((g, i) =>
        fetch(`/api/restaurants/${restaurantId}/modificadores/${g.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sortOrder: i }),
        })
      )
    );
  };

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-32 rounded-xl bg-gray-900 border border-gray-800 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <>
      <div className="p-6 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">Extras / Modificadores</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Grupos de opciones con condiciones administrables, asignados a ítems específicos del menú.
            </p>
          </div>
          {activeTab === "grupos" && (
            <button
              onClick={() => setModalGrupo(null)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium transition-colors shrink-0"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Nuevo grupo
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-gray-900 border border-gray-800 rounded-lg w-fit">
          <button
            onClick={() => setActiveTab("grupos")}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              activeTab === "grupos"
                ? "bg-gray-700 text-white"
                : "text-gray-500 hover:text-gray-300"
            }`}
          >
            Grupos
          </button>
          <button
            onClick={() => setActiveTab("por-item")}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              activeTab === "por-item"
                ? "bg-gray-700 text-white"
                : "text-gray-500 hover:text-gray-300"
            }`}
          >
            Orden por ítem
          </button>
        </div>

        {/* Vista: Grupos */}
        {activeTab === "grupos" && (
          <>
            {/* Empty state */}
            {grupos.length === 0 && (
              <div className="text-center py-16 space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-gray-800 flex items-center justify-center">
                  <svg className="w-6 h-6 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 10h16M4 14h10M4 18h6" />
                  </svg>
                </div>
                <p className="text-sm text-gray-500">Sin grupos de modificadores</p>
                <p className="text-xs text-gray-600">Crea grupos como &quot;Tipo de cocción&quot;, &quot;Salsas&quot;, &quot;Extras opcionales&quot;</p>
                <button
                  onClick={() => setModalGrupo(null)}
                  className="mt-2 px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium transition-colors"
                >
                  Crear primer grupo
                </button>
              </div>
            )}

            {/* Lista de grupos */}
            {grupos.map((grupo) => (
              <GrupoCard
                key={grupo.id}
                grupo={grupo}
                restaurantId={restaurantId}
                onEdit={() => setModalGrupo(grupo)}
                onDelete={() => handleDeleteGrupo(grupo.id)}
                onDuplicate={() => handleDuplicateGrupo(grupo.id)}
                onOpcionesChanged={handleOpcionesChanged}
                isDragOver={dragOverId === grupo.id}
                onDragStart={() => setDragId(grupo.id)}
                onDragOver={(e) => { e.preventDefault(); setDragOverId(grupo.id); }}
                onDrop={() => handleDrop(grupo.id)}
                onDragEnd={() => { setDragId(null); setDragOverId(null); }}
              />
            ))}
          </>
        )}

        {/* Vista: Orden por ítem */}
        {activeTab === "por-item" && (
          <OrdenPorItemView grupos={grupos} restaurantId={restaurantId} />
        )}
      </div>

      {/* Modal editar/crear grupo */}
      {modalGrupo !== undefined && (
        <GrupoModal
          grupo={modalGrupo}
          categorias={categorias}
          restaurantId={restaurantId}
          onClose={() => setModalGrupo(undefined)}
          onSaved={fetchData}
        />
      )}
    </>
  );
}
