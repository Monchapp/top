"use client";

import { useState, useRef, useEffect } from "react";

export interface MenuItemTag {
  id:     string;
  nombre: string;
  emoji:  string;
  color:  string;
}

// Color map → Tailwind classes (bg + text)
export const TAG_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  red:    { bg: "bg-red-900/50",    text: "text-red-300",    border: "border-red-700/60"    },
  orange: { bg: "bg-orange-900/50", text: "text-orange-300", border: "border-orange-700/60" },
  yellow: { bg: "bg-yellow-900/50", text: "text-yellow-300", border: "border-yellow-700/60" },
  green:  { bg: "bg-green-900/50",  text: "text-green-300",  border: "border-green-700/60"  },
  teal:   { bg: "bg-teal-900/50",   text: "text-teal-300",   border: "border-teal-700/60"   },
  blue:   { bg: "bg-blue-900/50",   text: "text-blue-300",   border: "border-blue-700/60"   },
  purple: { bg: "bg-purple-900/50", text: "text-purple-300", border: "border-purple-700/60" },
  gray:   { bg: "bg-gray-800/50",   text: "text-gray-300",   border: "border-gray-600/60"   },
};

interface TagsDropdownProps {
  allTags:     MenuItemTag[];
  selectedIds: string[];
  onToggle:    (tagId: string) => void;
  toggling:    Set<string>;
  itemId:      string;
}

export default function TagsDropdown({
  allTags,
  selectedIds,
  onToggle,
  toggling,
  itemId,
}: TagsDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") setIsOpen(false); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen]);

  const count = selectedIds.length;

  return (
    <div ref={ref} className="relative">
      {/* Trigger */}
      <button
        onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
        title="Etiquetas del plato"
        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium border transition-all whitespace-nowrap ${
          count > 0
            ? "bg-indigo-500/15 text-indigo-300 border-indigo-500/40 hover:bg-indigo-500/25"
            : "bg-gray-800/50 text-gray-500 border-gray-700/50 hover:border-gray-600 hover:text-gray-400"
        }`}
      >
        🏷️{count > 0 && ` (${count})`}
        <svg className={`w-3 h-3 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute top-full right-0 mt-1 w-56 bg-gray-900 border border-gray-700 rounded-xl shadow-xl shadow-black/50 py-1.5 z-30 max-h-64 overflow-y-auto">
          {allTags.length === 0 ? (
            <p className="px-3 py-2 text-xs text-gray-500 italic">Sin etiquetas disponibles</p>
          ) : (
            allTags.map((tag) => {
              const isSelected = selectedIds.includes(tag.id);
              const isBusy     = toggling.has(`${itemId}-${tag.id}`);
              const cls        = TAG_COLORS[tag.color] ?? TAG_COLORS.gray;
              return (
                <button
                  key={tag.id}
                  onClick={(e) => { e.stopPropagation(); onToggle(tag.id); }}
                  disabled={isBusy}
                  className={`w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-gray-800/70 transition-colors text-left ${isBusy ? "opacity-50" : ""}`}
                >
                  {/* Checkbox */}
                  <span className={`w-3.5 h-3.5 rounded flex-shrink-0 flex items-center justify-center border ${
                    isSelected ? "bg-indigo-500 border-indigo-500" : "border-gray-600 bg-transparent"
                  }`}>
                    {isSelected && (
                      <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </span>
                  {/* Badge preview */}
                  <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-medium border ${cls.bg} ${cls.text} ${cls.border}`}>
                    {tag.emoji && <span>{tag.emoji}</span>}
                    {tag.nombre}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
