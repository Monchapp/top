"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import ExtrasDropdown from "./components/ExtrasDropdown";
import TagsDropdown, { MenuItemTag, TAG_COLORS } from "./components/TagsDropdown";
import ManageTagsModal from "./components/ManageTagsModal";

interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  price: string;
  isActive: boolean;
  sortOrder: number;
  categoryId: string;
  itemExtras: { menuExtraId: string }[];
  tags: { tagId: string; tag: MenuItemTag }[];
}

interface MenuExtra {
  id:       string;
  name:     string;
  price:    string;
  isActive: boolean;
  tags?:    { tagId: string; tag: MenuItemTag }[];
}

interface MenuCategory {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
  items: MenuItem[];
  extras: MenuExtra[];
}

export default function MenuPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [savedCategories, setSavedCategories] = useState<MenuCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [expandedCat, setExpandedCat] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const [togglingExtras, setTogglingExtras] = useState<Set<string>>(new Set());

  // Tags state
  const [allTags,       setAllTags]       = useState<MenuItemTag[]>([]);
  const [togglingTags,  setTogglingTags]  = useState<Set<string>>(new Set());
  const [showTagsModal, setShowTagsModal] = useState(false);

  // Drag & drop items
  const [dragging, setDragging] = useState<{ catId: string; itemId: string } | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  // Drag & drop categories
  const [draggingCat, setDraggingCat]   = useState<string | null>(null);
  const [dragOverCatId, setDragOverCatId] = useState<string | null>(null);

  // Inline edit category name
  const [editingCatId,   setEditingCatId]   = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState("");

  // New category form
  const [newCatName, setNewCatName] = useState("");
  const [addingCat, setAddingCat] = useState(false);

  // New item form
  const [addingItemFor, setAddingItemFor] = useState<string | null>(null);
  const [newItemName, setNewItemName] = useState("");
  const [newItemPrice, setNewItemPrice] = useState("");
  const [newItemDesc, setNewItemDesc] = useState("");


  const fetchCategories = useCallback(async () => {
    const res = await fetch(`/api/restaurants/${restaurantId}/menu/categories`);
    if (!res.ok) {
      console.error("Error fetching categories:", res.status);
      setLoading(false);
      return;
    }
    const data = await res.json();
    if (!Array.isArray(data)) {
      console.error("Invalid response:", data);
      setLoading(false);
      return;
    }
    setCategories(data);
    setSavedCategories(JSON.parse(JSON.stringify(data)));
    setHasChanges(false);
    setLoading(false);
  }, [restaurantId]);

  const fetchTags = useCallback(async () => {
    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/menu/tags`);
      if (res.ok) setAllTags(await res.json());
    } catch { /* silent */ }
  }, [restaurantId]);

  useEffect(() => {
    fetchCategories();
    fetchTags();
  }, [fetchCategories, fetchTags]);

  // --- Inline editing helpers ---
  const updateItemField = (catId: string, itemId: string, field: string, value: string) => {
    setCategories((prev) =>
      prev.map((cat) =>
        cat.id === catId
          ? {
              ...cat,
              items: cat.items.map((item) =>
                item.id === itemId ? { ...item, [field]: value } : item
              ),
            }
          : cat
      )
    );
    setHasChanges(true);
  };

  // --- Toggle extra for an item (real-time sync) ---
  const toggleItemExtra = async (catId: string, itemId: string, extraId: string) => {
    const key = `${itemId}-${extraId}`;
    if (togglingExtras.has(key)) return;

    // Optimistic update
    setCategories((prev) =>
      prev.map((cat) =>
        cat.id === catId
          ? {
              ...cat,
              items: cat.items.map((item) => {
                if (item.id !== itemId) return item;
                const has = item.itemExtras.some((ie) => ie.menuExtraId === extraId);
                return {
                  ...item,
                  itemExtras: has
                    ? item.itemExtras.filter((ie) => ie.menuExtraId !== extraId)
                    : [...item.itemExtras, { menuExtraId: extraId }],
                };
              }),
            }
          : cat
      )
    );

    // Sync to server
    setTogglingExtras((prev) => new Set(prev).add(key));
    try {
      const cat = categories.find((c) => c.id === catId);
      const item = cat?.items.find((i) => i.id === itemId);
      if (!item) return;

      const has = item.itemExtras.some((ie) => ie.menuExtraId === extraId);
      const newExtraIds = has
        ? item.itemExtras.filter((ie) => ie.menuExtraId !== extraId).map((ie) => ie.menuExtraId)
        : [...item.itemExtras.map((ie) => ie.menuExtraId), extraId];

      await fetch(
        `/api/restaurants/${restaurantId}/menu/categories/${catId}/items/${itemId}/extras`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ extraIds: newExtraIds }),
        }
      );

      // Update savedCategories to reflect the persisted state
      setSavedCategories((prev) =>
        prev.map((c) =>
          c.id === catId
            ? {
                ...c,
                items: c.items.map((i) =>
                  i.id === itemId
                    ? { ...i, itemExtras: newExtraIds.map((eid) => ({ menuExtraId: eid })) }
                    : i
                ),
              }
            : c
        )
      );
    } catch (err) {
      console.error("Error toggling extra:", err);
      // Revert on error
      fetchCategories();
    } finally {
      setTogglingExtras((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  // --- Toggle tag for an item (real-time sync) ---
  const toggleItemTag = async (catId: string, itemId: string, tagId: string) => {
    const key = `${itemId}-${tagId}`;
    if (togglingTags.has(key)) return;

    // Optimistic update
    const applyToggle = (list: MenuCategory[]) =>
      list.map((cat) =>
        cat.id !== catId ? cat : {
          ...cat,
          items: cat.items.map((item) => {
            if (item.id !== itemId) return item;
            const has = item.tags.some((t) => t.tagId === tagId);
            const tag = allTags.find((t) => t.id === tagId)!;
            return {
              ...item,
              tags: has
                ? item.tags.filter((t) => t.tagId !== tagId)
                : [...item.tags, { tagId, tag }],
            };
          }),
        }
      );

    setCategories((prev) => applyToggle(prev));

    setTogglingTags((prev) => new Set(prev).add(key));
    try {
      const cat  = categories.find((c) => c.id === catId);
      const item = cat?.items.find((i) => i.id === itemId);
      if (!item) return;

      const has    = item.tags.some((t) => t.tagId === tagId);
      const newIds = has
        ? item.tags.filter((t) => t.tagId !== tagId).map((t) => t.tagId)
        : [...item.tags.map((t) => t.tagId), tagId];

      await fetch(
        `/api/restaurants/${restaurantId}/menu/categories/${catId}/items/${itemId}/tags`,
        {
          method:  "PUT",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ tagIds: newIds }),
        }
      );

      setSavedCategories((prev) => applyToggle(prev));
    } catch {
      fetchCategories();
    } finally {
      setTogglingTags((prev) => { const n = new Set(prev); n.delete(key); return n; });
    }
  };

  // --- Mover ítem a otra categoría (inmediato, sincroniza FichaTecnica) ---
  const moveItemToCategory = async (itemId: string, fromCategoryId: string, toCategoryId: string) => {
    if (fromCategoryId === toCategoryId) return;

    const fromCat = categories.find((c) => c.id === fromCategoryId);
    const item = fromCat?.items.find((i) => i.id === itemId);
    if (!item) return;

    const movedItem = { ...item, categoryId: toCategoryId };

    // Actualizar UI y savedCategories de inmediato (optimistic)
    const moveInList = (list: MenuCategory[]) =>
      list.map((cat) => {
        if (cat.id === fromCategoryId) return { ...cat, items: cat.items.filter((i) => i.id !== itemId) };
        if (cat.id === toCategoryId)   return { ...cat, items: [...cat.items, movedItem] };
        return cat;
      });

    setCategories((prev) => moveInList(prev));
    setSavedCategories((prev) => moveInList(prev));

    try {
      await fetch(
        `/api/restaurants/${restaurantId}/menu/categories/${fromCategoryId}/items`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: itemId, categoryId: toCategoryId }),
        }
      );
    } catch (err) {
      console.error("Error moviendo ítem:", err);
      fetchCategories(); // revertir si falla
    }
  };

  // --- Reorder items via drag & drop ---
  const reorderItems = async (catId: string, fromItemId: string, toItemId: string) => {
    if (fromItemId === toItemId) return;
    setCategories((prev) =>
      prev.map((cat) => {
        if (cat.id !== catId) return cat;
        const items = [...cat.items];
        const fromIdx = items.findIndex((i) => i.id === fromItemId);
        const toIdx   = items.findIndex((i) => i.id === toItemId);
        if (fromIdx === -1 || toIdx === -1) return cat;
        const [moved] = items.splice(fromIdx, 1);
        items.splice(toIdx, 0, moved);
        return { ...cat, items };
      })
    );
    setSavedCategories((prev) =>
      prev.map((cat) => {
        if (cat.id !== catId) return cat;
        const items = [...cat.items];
        const fromIdx = items.findIndex((i) => i.id === fromItemId);
        const toIdx   = items.findIndex((i) => i.id === toItemId);
        if (fromIdx === -1 || toIdx === -1) return cat;
        const [moved] = items.splice(fromIdx, 1);
        items.splice(toIdx, 0, moved);
        return { ...cat, items };
      })
    );
    // Persist new order
    const cat = categories.find((c) => c.id === catId);
    if (!cat) return;
    const items = [...cat.items];
    const fromIdx = items.findIndex((i) => i.id === fromItemId);
    const toIdx   = items.findIndex((i) => i.id === toItemId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = items.splice(fromIdx, 1);
    items.splice(toIdx, 0, moved);
    try {
      await fetch(
        `/api/restaurants/${restaurantId}/menu/categories/${catId}/items`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderedIds: items.map((i) => i.id) }),
        }
      );
    } catch (err) {
      console.error("Error reordenando ítems:", err);
      fetchCategories();
    }
  };

  // --- Reorder categories ---
  const reorderCategories = async (fromCatId: string, toCatId: string) => {
    if (fromCatId === toCatId) return;
    const reorder = (list: MenuCategory[]) => {
      const arr = [...list];
      const fromIdx = arr.findIndex((c) => c.id === fromCatId);
      const toIdx   = arr.findIndex((c) => c.id === toCatId);
      if (fromIdx === -1 || toIdx === -1) return list;
      const [moved] = arr.splice(fromIdx, 1);
      arr.splice(toIdx, 0, moved);
      return arr;
    };
    setCategories((prev) => reorder(prev));
    setSavedCategories((prev) => reorder(prev));
    const newOrder = reorder(categories);
    try {
      await fetch(`/api/restaurants/${restaurantId}/menu/categories`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: newOrder.map((c) => c.id) }),
      });
    } catch (err) {
      console.error("Error reordenando categorías:", err);
      fetchCategories();
    }
  };

  // --- Save category name ---
  const saveCategoryName = async (catId: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) { fetchCategories(); return; }
    setCategories((prev) => prev.map((c) => c.id === catId ? { ...c, name: trimmed } : c));
    setSavedCategories((prev) => prev.map((c) => c.id === catId ? { ...c, name: trimmed } : c));
    try {
      await fetch(`/api/restaurants/${restaurantId}/menu/categories/${catId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
    } catch {
      fetchCategories();
    }
  };

  // --- CRUD ---
  const createCategory = async () => {
    if (!newCatName.trim()) return;
    setAddingCat(true);
    await fetch(`/api/restaurants/${restaurantId}/menu/categories`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCatName }),
    });
    setNewCatName("");
    setAddingCat(false);
    fetchCategories();
  };

  const deleteCategory = async (catId: string) => {
    if (!confirm("Eliminar esta categoria y todos sus items?")) return;
    await fetch(`/api/restaurants/${restaurantId}/menu/categories/${catId}`, { method: "DELETE" });
    fetchCategories();
  };

  const createItem = async (categoryId: string) => {
    if (!newItemName.trim() || !newItemPrice) return;
    await fetch(`/api/restaurants/${restaurantId}/menu/categories/${categoryId}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newItemName, price: parseFloat(newItemPrice), description: newItemDesc || null }),
    });
    setNewItemName("");
    setNewItemPrice("");
    setNewItemDesc("");
    setAddingItemFor(null);
    fetchCategories();
  };

  const deleteItem = async (categoryId: string, itemId: string) => {
    await fetch(`/api/restaurants/${restaurantId}/menu/categories/${categoryId}/items?id=${itemId}`, { method: "DELETE" });
    fetchCategories();
  };


  // --- Save / Cancel (for inline name/price/desc edits) ---
  const handleSave = async () => {
    setSaving(true);
    try {
      const promises: Promise<Response>[] = [];

      for (const cat of categories) {
        const savedCat = savedCategories.find((s) => s.id === cat.id);
        if (!savedCat) continue;

        for (const item of cat.items) {
          const savedItem = savedCat.items.find((s) => s.id === item.id);
          if (!savedItem) continue;
          const changes: Record<string, unknown> = {};
          if (item.name !== savedItem.name) changes.name = item.name;
          if (item.description !== savedItem.description) changes.description = item.description || null;
          if (String(item.price) !== String(savedItem.price)) changes.price = parseFloat(String(item.price));
          if (Object.keys(changes).length > 0) {
            promises.push(
              fetch(`/api/restaurants/${restaurantId}/menu/categories/${cat.id}/items`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: item.id, ...changes }),
              })
            );
          }
        }

      }

      await Promise.all(promises);
      await fetchCategories();
    } catch (err) {
      console.error("Error saving:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setCategories(JSON.parse(JSON.stringify(savedCategories)));
    setHasChanges(false);
  };

  if (loading) {
    return <div className="p-6"><div className="skeleton-shimmer h-8 w-48 rounded-lg" /></div>;
  }

  return (
    <div className={`p-6 space-y-4 ${hasChanges ? "pb-24" : ""}`}>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">Menu</h2>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowTagsModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-800 border border-gray-700 hover:border-indigo-500/50 text-gray-400 hover:text-indigo-300 text-xs font-medium transition-colors"
          >
            🏷️ Etiquetas ({allTags.length})
          </button>
          <span className="text-xs text-gray-500">{categories.length} categorias</span>
        </div>
      </div>

      {/* Add category */}
      <div className="flex gap-2">
        <input
          type="text"
          value={newCatName}
          onChange={(e) => setNewCatName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && createCategory()}
          placeholder="Nueva categoria..."
          className="flex-1 px-3 py-2 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm placeholder-gray-500 outline-none focus:border-orange-500 transition-colors"
        />
        <button
          onClick={createCategory}
          disabled={addingCat || !newCatName.trim()}
          className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white text-sm font-medium transition-colors"
        >
          {addingCat ? "..." : "Agregar"}
        </button>
      </div>

      {/* Categories accordion */}
      {categories.map((cat) => (
        <div
          key={cat.id}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = "move";
            setDraggingCat(cat.id);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            if (dragOverCatId !== cat.id) setDragOverCatId(cat.id);
          }}
          onDragLeave={() => setDragOverCatId(null)}
          onDrop={(e) => {
            e.preventDefault();
            if (draggingCat) reorderCategories(draggingCat, cat.id);
            setDraggingCat(null);
            setDragOverCatId(null);
          }}
          onDragEnd={() => { setDraggingCat(null); setDragOverCatId(null); }}
          className={`rounded-xl bg-gray-900 border overflow-hidden transition-all ${
            dragOverCatId === cat.id && draggingCat !== cat.id
              ? "border-orange-500/50 shadow-lg shadow-orange-500/10"
              : draggingCat === cat.id
              ? "border-gray-700 opacity-40"
              : "border-gray-800"
          }`}
        >
          {/* Category header */}
          <div className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-800/50 transition-colors group">
            {/* Drag handle */}
            <span
              className="flex-shrink-0 mr-2 cursor-grab active:cursor-grabbing text-gray-600 hover:text-gray-400 transition-colors select-none opacity-0 group-hover:opacity-100"
              title="Arrastrar para reordenar"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="currentColor">
                <circle cx="5" cy="4" r="1.2"/><circle cx="11" cy="4" r="1.2"/>
                <circle cx="5" cy="8" r="1.2"/><circle cx="11" cy="8" r="1.2"/>
                <circle cx="5" cy="12" r="1.2"/><circle cx="11" cy="12" r="1.2"/>
              </svg>
            </span>

            {/* Chevron — expande/colapsa */}
            <button
              onClick={() => setExpandedCat(expandedCat === cat.id ? null : cat.id)}
              className="flex-shrink-0 p-1 text-gray-500 hover:text-gray-300 transition-colors"
            >
              <svg
                className={`w-4 h-4 transition-transform ${expandedCat === cat.id ? "rotate-90" : ""}`}
                fill="none" viewBox="0 0 24 24" stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>

            {/* Nombre de categoría — click para editar */}
            <div
              className="flex-1 flex items-center gap-3 cursor-pointer min-w-0"
              onClick={() => setExpandedCat(expandedCat === cat.id ? null : cat.id)}
            >
              {editingCatId === cat.id ? (
                <input
                  autoFocus
                  type="text"
                  value={editingCatName}
                  onChange={(e) => setEditingCatName(e.target.value)}
                  onBlur={() => {
                    saveCategoryName(cat.id, editingCatName);
                    setEditingCatId(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") { saveCategoryName(cat.id, editingCatName); setEditingCatId(null); }
                    if (e.key === "Escape") { setEditingCatId(null); }
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="bg-gray-800 border border-orange-500/60 rounded px-2 py-0.5 text-sm font-medium text-white outline-none focus:border-orange-500 w-48"
                />
              ) : (
                <span
                  className="text-sm font-medium text-white hover:text-orange-300 transition-colors truncate"
                  title="Click para editar nombre"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingCatId(cat.id);
                    setEditingCatName(cat.name);
                  }}
                >
                  {cat.name}
                </span>
              )}
              <span className="text-xs text-gray-500 flex-shrink-0">{cat.items.length} items · {cat.extras.length} extras</span>
            </div>

            <button
              onClick={(e) => { e.stopPropagation(); deleteCategory(cat.id); }}
              className="text-gray-600 hover:text-red-400 transition-colors p-1 flex-shrink-0"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>

          {/* Expanded content */}
          {expandedCat === cat.id && (
            <div className="border-t border-gray-800 px-4 py-3 space-y-3">
              {/* Items with extra toggles */}
              <div className="space-y-1">
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">Items</p>
                {cat.items.map((item) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={(e) => {
                      e.stopPropagation();
                      e.dataTransfer.effectAllowed = "move";
                      setDragging({ catId: cat.id, itemId: item.id });
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      e.dataTransfer.dropEffect = "move";
                      if (dragOverId !== item.id) setDragOverId(item.id);
                    }}
                    onDragLeave={() => setDragOverId(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (dragging && dragging.catId === cat.id) {
                        reorderItems(cat.id, dragging.itemId, item.id);
                      }
                      setDragging(null);
                      setDragOverId(null);
                    }}
                    onDragEnd={() => { setDragging(null); setDragOverId(null); }}
                    className={`py-1.5 px-2 rounded transition-colors ${
                      dragOverId === item.id && dragging?.catId === cat.id && dragging.itemId !== item.id
                        ? "bg-orange-500/10 border border-orange-500/30"
                        : dragging?.itemId === item.id
                        ? "opacity-40 bg-gray-800/30"
                        : "hover:bg-gray-800/30 border border-transparent"
                    }`}
                  >
                    {/* Tag badges row */}
                    {item.tags && item.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-1 pl-5">
                        {item.tags.map(({ tagId, tag }) => {
                          const cls = TAG_COLORS[tag.color] ?? TAG_COLORS.gray;
                          return (
                            <span key={tagId} className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${cls.bg} ${cls.text} ${cls.border}`}>
                              {tag.emoji && <span className="text-xs">{tag.emoji}</span>}
                              {tag.nombre}
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {/* Item row */}
                    <div className="flex items-center gap-2 group">
                      {/* Drag handle */}
                      <span
                        className="flex-shrink-0 cursor-grab active:cursor-grabbing text-gray-600 hover:text-gray-400 transition-colors select-none opacity-0 group-hover:opacity-100"
                        title="Arrastrar para reordenar"
                      >
                        <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="currentColor">
                          <circle cx="5" cy="4" r="1.2"/><circle cx="11" cy="4" r="1.2"/>
                          <circle cx="5" cy="8" r="1.2"/><circle cx="11" cy="8" r="1.2"/>
                          <circle cx="5" cy="12" r="1.2"/><circle cx="11" cy="12" r="1.2"/>
                        </svg>
                      </span>
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => updateItemField(cat.id, item.id, "name", e.target.value)}
                        className="flex-1 bg-transparent text-sm text-white outline-none border-b border-transparent focus:border-orange-500/50 transition-colors"
                      />
                      <input
                        type="text"
                        value={item.description || ""}
                        onChange={(e) => updateItemField(cat.id, item.id, "description", e.target.value)}
                        placeholder="Descripcion"
                        className="w-32 bg-transparent text-xs text-gray-400 outline-none border-b border-transparent focus:border-orange-500/50 transition-colors placeholder-gray-600"
                      />
                      <input
                        type="number"
                        value={item.price}
                        onChange={(e) => updateItemField(cat.id, item.id, "price", e.target.value)}
                        className="w-24 bg-transparent text-sm text-orange-400 font-medium text-right outline-none border-b border-transparent focus:border-orange-500/50 transition-colors"
                      />
                      <ExtrasDropdown
                        extras={cat.extras}
                        selectedIds={item.itemExtras.map((ie) => ie.menuExtraId)}
                        onToggle={(extraId) => toggleItemExtra(cat.id, item.id, extraId)}
                        togglingExtras={togglingExtras}
                        itemId={item.id}
                        allTags={allTags}
                        restaurantId={restaurantId}
                        categoryId={cat.id}
                      />
                      <TagsDropdown
                        allTags={allTags}
                        selectedIds={(item.tags ?? []).map((t) => t.tagId)}
                        onToggle={(tagId) => toggleItemTag(cat.id, item.id, tagId)}
                        toggling={togglingTags}
                        itemId={item.id}
                      />

                      {/* Selector de categoría */}
                      <select
                        value={cat.id}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => moveItemToCategory(item.id, cat.id, e.target.value)}
                        title="Mover a otra categoría"
                        className="text-xs bg-gray-800 border border-gray-700 text-gray-400 hover:border-orange-500/50 rounded-md px-2 py-1 outline-none focus:border-orange-500 cursor-pointer transition-colors max-w-[120px] truncate"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.id === cat.id ? `📂 ${c.name}` : c.name}
                          </option>
                        ))}
                      </select>

                      <button
                        onClick={() => deleteItem(cat.id, item.id)}
                        className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-red-400 transition-all p-1"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}

                {addingItemFor === cat.id ? (
                  <div className="flex gap-2 mt-2">
                    <input
                      autoFocus
                      type="text"
                      value={newItemName}
                      onChange={(e) => setNewItemName(e.target.value)}
                      placeholder="Nombre"
                      className="flex-1 px-2 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-xs outline-none focus:border-orange-500"
                    />
                    <input
                      type="number"
                      value={newItemPrice}
                      onChange={(e) => setNewItemPrice(e.target.value)}
                      placeholder="Precio"
                      className="w-24 px-2 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-xs outline-none focus:border-orange-500"
                    />
                    <button
                      onClick={() => createItem(cat.id)}
                      className="px-3 py-1.5 rounded bg-orange-500 hover:bg-orange-400 text-white text-xs font-medium"
                    >
                      +
                    </button>
                    <button
                      onClick={() => setAddingItemFor(null)}
                      className="px-2 py-1.5 rounded bg-gray-800 text-gray-400 text-xs"
                    >
                      x
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setAddingItemFor(cat.id)}
                    className="text-xs text-gray-500 hover:text-orange-400 transition-colors mt-1"
                  >
                    + Agregar item
                  </button>
                )}
              </div>

            </div>
          )}
        </div>
      ))}

      {categories.length === 0 && (
        <div className="text-center py-12 text-gray-500 text-sm">
          Agrega tu primera categoria para empezar a crear el menu
        </div>
      )}

      {/* Modal gestionar etiquetas */}
      {showTagsModal && (
        <ManageTagsModal
          restaurantId={restaurantId}
          tags={allTags}
          onClose={() => setShowTagsModal(false)}
          onChanged={(updated) => setAllTags(updated)}
        />
      )}

      {/* Bottom save bar */}
      {hasChanges && (
        <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-gray-800 bg-gray-950/95 backdrop-blur-sm px-6 py-3">
          <div className="max-w-4xl mx-auto flex items-center justify-between">
            <span className="text-sm text-orange-400">Tienes cambios sin guardar</span>
            <div className="flex gap-2">
              <button
                onClick={handleCancel}
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-gray-800 border border-gray-700 hover:border-gray-600 text-gray-300 text-sm font-medium transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium transition-colors disabled:opacity-50"
              >
                {saving ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
