"use client";

import { useState } from "react";
import { MenuItemTag, TAG_COLORS } from "./TagsDropdown";

const COLOR_OPTIONS = [
  { value: "red",    label: "Rojo"     },
  { value: "orange", label: "Naranja"  },
  { value: "yellow", label: "Amarillo" },
  { value: "green",  label: "Verde"    },
  { value: "teal",   label: "Teal"     },
  { value: "blue",   label: "Azul"     },
  { value: "purple", label: "Violeta"  },
  { value: "gray",   label: "Gris"     },
] as const;

interface ManageTagsModalProps {
  restaurantId: string;
  tags:         MenuItemTag[];
  onClose:      () => void;
  onChanged:    (tags: MenuItemTag[]) => void;
}

export default function ManageTagsModal({ restaurantId, tags, onClose, onChanged }: ManageTagsModalProps) {
  const [list,    setList]    = useState<MenuItemTag[]>(tags);
  const [nombre,  setNombre]  = useState("");
  const [emoji,   setEmoji]   = useState("");
  const [color,   setColor]   = useState<string>("gray");
  const [adding,  setAdding]  = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const handleAdd = async () => {
    if (!nombre.trim()) return;
    setAdding(true);
    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/menu/tags`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ nombre: nombre.trim(), emoji: emoji.trim(), color }),
      });
      if (res.ok) {
        const newTag: MenuItemTag = await res.json();
        const updated = [...list, newTag];
        setList(updated);
        onChanged(updated);
        setNombre("");
        setEmoji("");
        setColor("gray");
      }
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar esta etiqueta? Se quitará de todos los platos.")) return;
    setDeleting(id);
    try {
      await fetch(`/api/restaurants/${restaurantId}/menu/tags?id=${id}`, { method: "DELETE" });
      const updated = list.filter((t) => t.id !== id);
      setList(updated);
      onChanged(updated);
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl w-full max-w-md max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
          <div>
            <h2 className="text-base font-bold text-white">🏷️ Gestionar Etiquetas</h2>
            <p className="text-xs text-gray-500 mt-0.5">Etiquetas de características para los platos del menú</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors text-xl leading-none">×</button>
        </div>

        {/* Lista de etiquetas existentes */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2">
          {list.length === 0 && (
            <p className="text-sm text-gray-500 italic py-4 text-center">Sin etiquetas. Crea la primera abajo.</p>
          )}
          {list.map((tag) => {
            const cls = TAG_COLORS[tag.color] ?? TAG_COLORS.gray;
            return (
              <div key={tag.id} className="flex items-center gap-3 py-1.5">
                {/* Preview badge */}
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border flex-1 ${cls.bg} ${cls.text} ${cls.border}`}>
                  {tag.emoji && <span className="text-sm">{tag.emoji}</span>}
                  {tag.nombre}
                </span>
                {/* Delete */}
                <button
                  onClick={() => handleDelete(tag.id)}
                  disabled={deleting === tag.id}
                  className="text-gray-600 hover:text-red-400 transition-colors text-sm px-1.5 py-1 rounded disabled:opacity-50"
                  title="Eliminar etiqueta"
                >
                  {deleting === tag.id ? "…" : "✕"}
                </button>
              </div>
            );
          })}
        </div>

        {/* Formulario para nueva etiqueta */}
        <div className="border-t border-gray-800 px-5 py-4 space-y-3">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Nueva etiqueta</p>

          <div className="flex gap-2">
            {/* Emoji */}
            <input
              type="text"
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              placeholder="🍕"
              maxLength={4}
              className="w-14 px-2 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-center text-lg outline-none focus:border-orange-500"
            />
            {/* Nombre */}
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
              placeholder="Nombre de la etiqueta"
              className="flex-1 px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500 placeholder:text-gray-600"
            />
          </div>

          {/* Color selector */}
          <div className="flex flex-wrap gap-2">
            {COLOR_OPTIONS.map((c) => {
              const cls = TAG_COLORS[c.value];
              return (
                <button
                  key={c.value}
                  onClick={() => setColor(c.value)}
                  title={c.label}
                  className={`w-7 h-7 rounded-full border-2 transition-all ${cls.bg} ${
                    color === c.value ? "border-white scale-110" : "border-transparent opacity-60 hover:opacity-100"
                  }`}
                />
              );
            })}
          </div>

          {/* Preview + Add */}
          <div className="flex items-center gap-3">
            {nombre && (
              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${(TAG_COLORS[color] ?? TAG_COLORS.gray).bg} ${(TAG_COLORS[color] ?? TAG_COLORS.gray).text} ${(TAG_COLORS[color] ?? TAG_COLORS.gray).border}`}>
                {emoji && <span>{emoji}</span>}
                {nombre}
              </span>
            )}
            <button
              onClick={handleAdd}
              disabled={adding || !nombre.trim()}
              className="ml-auto px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              {adding ? "…" : "+ Agregar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
