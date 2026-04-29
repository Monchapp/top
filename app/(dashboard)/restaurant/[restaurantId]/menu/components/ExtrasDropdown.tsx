"use client";

import { useState, useRef, useEffect } from "react";
import { MenuItemTag, TAG_COLORS } from "./TagsDropdown";

interface MenuExtraTag {
  tagId: string;
  tag:   MenuItemTag;
}

interface MenuExtra {
  id:       string;
  name:     string;
  price:    string;
  isActive: boolean;
  tags?:    MenuExtraTag[];
}

interface ExtrasDropdownProps {
  extras:         MenuExtra[];
  selectedIds:    string[];
  onToggle:       (extraId: string) => void;
  togglingExtras: Set<string>;
  itemId:         string;
  // Tags support
  allTags?:         MenuItemTag[];
  restaurantId?:    string;
  categoryId?:      string;
  onExtraTagsChanged?: (extraId: string, newTags: MenuExtraTag[]) => void;
}

// ─── Mini tag-picker inline para un extra ────────────────────────────────────
function ExtraTagPicker({
  extra,
  allTags,
  restaurantId,
  categoryId,
  onChanged,
  onClose,
}: {
  extra:       MenuExtra;
  allTags:     MenuItemTag[];
  restaurantId: string;
  categoryId:   string;
  onChanged:   (newTags: MenuExtraTag[]) => void;
  onClose:     () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [localIds, setLocalIds] = useState<string[]>((extra.tags ?? []).map(t => t.tagId));
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  const toggle = async (tagId: string) => {
    const next = localIds.includes(tagId)
      ? localIds.filter(id => id !== tagId)
      : [...localIds, tagId];
    setLocalIds(next);
    setSaving(true);
    try {
      await fetch(
        `/api/restaurants/${restaurantId}/menu/categories/${categoryId}/extras/${extra.id}/tags`,
        {
          method:  "PUT",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ tagIds: next }),
        }
      );
      const newTags = allTags
        .filter(t => next.includes(t.id))
        .map(t => ({ tagId: t.id, tag: t }));
      onChanged(newTags);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      ref={ref}
      className="absolute right-0 top-full mt-1 w-52 bg-gray-900 border border-gray-700 rounded-xl shadow-2xl shadow-black/50 py-1.5 z-40"
      onClick={e => e.stopPropagation()}
    >
      <p className="px-3 py-1 text-[10px] text-gray-500 uppercase tracking-widest font-semibold">
        Etiquetas del extra
      </p>
      {allTags.map(tag => {
        const isSelected = localIds.includes(tag.id);
        const cls        = TAG_COLORS[tag.color] ?? TAG_COLORS.gray;
        return (
          <button
            key={tag.id}
            onClick={() => toggle(tag.id)}
            disabled={saving}
            className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-gray-800/70 transition-colors text-left disabled:opacity-60"
          >
            <span className={`w-3.5 h-3.5 rounded flex-shrink-0 flex items-center justify-center border ${
              isSelected ? "bg-indigo-500 border-indigo-500" : "border-gray-600 bg-transparent"
            }`}>
              {isSelected && (
                <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              )}
            </span>
            <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-semibold border flex-1 ${cls.bg} ${cls.text} ${cls.border}`}>
              {tag.emoji && <span>{tag.emoji}</span>}
              {tag.nombre}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ─── Main ExtrasDropdown ──────────────────────────────────────────────────────
export default function ExtrasDropdown({
  extras,
  selectedIds,
  onToggle,
  togglingExtras,
  itemId,
  allTags = [],
  restaurantId = "",
  categoryId   = "",
  onExtraTagsChanged,
}: ExtrasDropdownProps) {
  const [isOpen,       setIsOpen]       = useState(false);
  const [tagPickerFor, setTagPickerFor] = useState<string | null>(null);
  const [localExtras,  setLocalExtras]  = useState<MenuExtra[]>(extras);
  const ref = useRef<HTMLDivElement>(null);

  // Sync when extras prop changes
  useEffect(() => { setLocalExtras(extras); }, [extras]);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
        setTagPickerFor(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setIsOpen(false); setTagPickerFor(null); }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen]);

  const selectedCount = selectedIds.length;
  if (extras.length === 0) return null;

  const canTagExtras = allTags.length > 0 && restaurantId && categoryId;

  return (
    <div ref={ref} className="relative">
      {/* Trigger button */}
      <button
        onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); setTagPickerFor(null); }}
        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium border transition-all whitespace-nowrap ${
          selectedCount > 0
            ? "bg-orange-500/15 text-orange-400 border-orange-500/40 hover:bg-orange-500/25"
            : "bg-gray-800/50 text-gray-500 border-gray-700/50 hover:border-gray-600 hover:text-gray-400"
        }`}
      >
        Extras{selectedCount > 0 && ` (${selectedCount})`}
        <svg className={`w-3 h-3 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown panel */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-1 w-72 bg-gray-900 border border-gray-700 rounded-xl shadow-xl shadow-black/40 py-1 z-20 max-h-64 overflow-y-auto">
          {localExtras.map((extra) => {
            const isSelected = selectedIds.includes(extra.id);
            const isToggling = togglingExtras.has(`${itemId}-${extra.id}`);
            const extraTags  = extra.tags ?? [];

            return (
              <div key={extra.id} className="relative">
                <div className={`flex items-center gap-2 px-3 py-2 hover:bg-gray-800/70 transition-colors ${isToggling ? "opacity-50" : ""}`}>
                  {/* Checkbox — selecciona el extra para el plato */}
                  <button
                    onClick={(e) => { e.stopPropagation(); onToggle(extra.id); }}
                    disabled={isToggling}
                    className="flex items-center gap-2.5 flex-1 text-left min-w-0"
                  >
                    <span className={`w-3.5 h-3.5 rounded flex-shrink-0 flex items-center justify-center border ${
                      isSelected ? "bg-orange-500 border-orange-500" : "border-gray-600 bg-transparent"
                    }`}>
                      {isSelected && (
                        <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm text-white">{extra.name}</span>
                        {/* Tags del extra */}
                        {extraTags.map(({ tagId, tag }) => {
                          const cls = TAG_COLORS[tag.color] ?? TAG_COLORS.gray;
                          return (
                            <span key={tagId} className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${cls.bg} ${cls.text} ${cls.border}`}>
                              {tag.emoji && <span>{tag.emoji}</span>}
                              {tag.nombre}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                    {Number(extra.price) > 0 && (
                      <span className="text-xs text-gray-500 flex-shrink-0">
                        +{Number(extra.price).toLocaleString()}
                      </span>
                    )}
                  </button>

                  {/* Botón para etiquetar el extra */}
                  {canTagExtras && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setTagPickerFor(tagPickerFor === extra.id ? null : extra.id);
                      }}
                      title="Asignar etiquetas a este extra"
                      className={`flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-md text-xs transition-colors ${
                        extraTags.length > 0
                          ? "bg-indigo-900/50 text-indigo-300 hover:bg-indigo-800/60"
                          : "text-gray-600 hover:text-gray-300 hover:bg-gray-800"
                      }`}
                    >
                      🏷️
                    </button>
                  )}
                </div>

                {/* Picker de etiquetas inline */}
                {tagPickerFor === extra.id && canTagExtras && (
                  <ExtraTagPicker
                    extra={extra}
                    allTags={allTags}
                    restaurantId={restaurantId}
                    categoryId={categoryId}
                    onChanged={(newTags) => {
                      setLocalExtras(prev =>
                        prev.map(ex => ex.id === extra.id ? { ...ex, tags: newTags } : ex)
                      );
                      onExtraTagsChanged?.(extra.id, newTags);
                      setTagPickerFor(null);
                    }}
                    onClose={() => setTagPickerFor(null)}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
