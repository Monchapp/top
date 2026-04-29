"use client";

import { useState, useEffect, useRef } from "react";

interface ModificadorOpcion { id: string; nombre: string; precio: number }
interface ModificadorGrupo {
  id: string;
  nombre: string;
  descripcion: string | null;
  minSelects: number;
  maxSelects: number;
  opciones: ModificadorOpcion[];
}
interface Extra { id: string; name: string; price: number }
interface ItemTag {
  tagId: string;
  tag: { id: string; nombre: string; emoji: string | null; color: string; orden: number };
}
interface Item {
  id: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  extras: Extra[];
  tags: ItemTag[];
  modificadorGrupos: ModificadorGrupo[];
}

// ── Tag color palettes ────────────────────────────────────────────────────────
const TAG_COLORS_LIGHT: Record<string, { bg: string; text: string; border: string }> = {
  red:    { bg: "bg-red-100",    text: "text-red-700",    border: "border-red-200"    },
  orange: { bg: "bg-orange-100", text: "text-orange-700", border: "border-orange-200" },
  yellow: { bg: "bg-yellow-100", text: "text-yellow-700", border: "border-yellow-200" },
  green:  { bg: "bg-green-100",  text: "text-green-700",  border: "border-green-200"  },
  teal:   { bg: "bg-teal-100",   text: "text-teal-700",   border: "border-teal-200"   },
  blue:   { bg: "bg-blue-100",   text: "text-blue-700",   border: "border-blue-200"   },
  purple: { bg: "bg-purple-100", text: "text-purple-700", border: "border-purple-200" },
  gray:   { bg: "bg-gray-100",   text: "text-gray-600",   border: "border-gray-200"   },
};

const TAG_COLORS_DARK: Record<string, { bg: string; text: string; border: string }> = {
  red:    { bg: "bg-red-900/40",    text: "text-red-300",    border: "border-red-700/50"    },
  orange: { bg: "bg-orange-900/40", text: "text-orange-300", border: "border-orange-700/50" },
  yellow: { bg: "bg-yellow-900/40", text: "text-yellow-300", border: "border-yellow-700/50" },
  green:  { bg: "bg-green-900/40",  text: "text-green-300",  border: "border-green-700/50"  },
  teal:   { bg: "bg-teal-900/40",   text: "text-teal-300",   border: "border-teal-700/50"   },
  blue:   { bg: "bg-blue-900/40",   text: "text-blue-300",   border: "border-blue-700/50"   },
  purple: { bg: "bg-purple-900/40", text: "text-purple-300", border: "border-purple-700/50" },
  gray:   { bg: "bg-gray-700/40",   text: "text-gray-300",   border: "border-gray-600/50"   },
};
interface Category { id: string; name: string; description: string | null; items: Item[] }
interface TiendaConfig {
  colorPrimario: string;
  mensajeBienvenida: string | null;
  aceptaDelivery: boolean;
  aceptaTogo: boolean;
  lat?: number | null;
  lng?: number | null;
  radioDeliveryKm?: number;
  modoOscuro?: boolean;
}

// ── Mapa zona delivery (solo lectura) ─────────────────────────────────────────
function ZonaDeliveryMap({ lat, lng, radio, primary }: { lat: number; lng: number; radio: number; primary: string }) {
  const mapRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapInstanceRef = useRef<any>(null);

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;

    if (!document.getElementById("leaflet-css-tienda")) {
      const link = document.createElement("link");
      link.id = "leaflet-css-tienda";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }

    const initMap = () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const L = (window as any).L;
      if (!L || !mapRef.current) return;

      const map = L.map(mapRef.current, { zoomControl: true, dragging: true }).setView([lat, lng], 12);
      mapInstanceRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
        maxZoom: 18,
      }).addTo(map);

      const icon = L.divIcon({
        className: "",
        html: `<div style="background:${primary};width:16px;height:16px;border-radius:50%;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.4)"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });

      L.marker([lat, lng], { icon }).addTo(map).bindPopup("📍 Nuestra tienda");
      L.circle([lat, lng], {
        radius: radio * 1000,
        color: primary,
        fillColor: primary,
        fillOpacity: 0.1,
        weight: 2,
      }).addTo(map);
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((window as any).L) {
      initMap();
    } else {
      const existing = document.querySelector('script[src*="leaflet@1.9.4/dist/leaflet.js"]');
      if (existing) {
        existing.addEventListener("load", initMap);
      } else {
        const script = document.createElement("script");
        script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
        script.onload = initMap;
        document.head.appendChild(script);
      }
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={mapRef} className="w-full rounded-xl overflow-hidden border border-gray-200" style={{ height: 200 }} />;
}
/** Formatea número igual en servidor y cliente (sin depender del locale del entorno) */
function fmt(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u202F");
}

interface CartExtra {
  menuExtraId?:         string;
  modificadorOpcionId?: string;
  nombre: string;
  precio: number;
}

interface CartLine {
  menuItemId: string;
  nombre: string;
  precio: number;
  cantidad: number;
  extras: CartExtra[];
}

type Screen = "menu" | "checkout" | "confirmed";

export default function TiendaCliente({
  slug,
  data,
}: {
  slug: string;
  data: {
    restaurant: { id: string; name: string; logoUrl: string | null; currency: string };
    tiendaConfig: TiendaConfig;
    categories: Category[];
  };
}) {
  const { restaurant, tiendaConfig, categories } = data;
  const primary = tiendaConfig.colorPrimario;
  const dark = tiendaConfig.modoOscuro ?? false;

  // ── Theme tokens ────────────────────────────────────────────────────────────
  const theme = dark
    ? {
        bg:          "#0f0f0f",
        bgCard:      "#1a1a1a",
        bgCardHover: "#222222",
        border:      "#2e2e2e",
        text:        "#f3f4f6",
        textMuted:   "#9ca3af",
        textSubtle:  "#6b7280",
        inputBg:     "#141414",
        stickyBg:    "#0f0f0f",
        tagBg:       (color: string) => TAG_COLORS_DARK[color] ?? TAG_COLORS_DARK.gray,
      }
    : {
        bg:          "#f9fafb",
        bgCard:      "#ffffff",
        bgCardHover: "#f9fafb",
        border:      "#e5e7eb",
        text:        "#111827",
        textMuted:   "#6b7280",
        textSubtle:  "#9ca3af",
        inputBg:     "#ffffff",
        stickyBg:    "#f9fafb",
        tagBg:       (color: string) => TAG_COLORS_LIGHT[color] ?? TAG_COLORS_LIGHT.gray,
      };

  const [activeCat, setActiveCat] = useState(categories[0]?.id ?? "");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [screen, setScreen] = useState<Screen>("menu");
  const [canal, setCanal] = useState<"DELIVERY" | "TOGO">(
    tiendaConfig.aceptaDelivery ? "DELIVERY" : "TOGO"
  );
  const [form, setForm] = useState({ nombre: "", telefono: "", direccion: "", notas: "" });
  const [submitting, setSubmitting] = useState(false);
  const [confirmedFolio, setConfirmedFolio] = useState<number | null>(null);

  // Extras modal
  const [extrasItem, setExtrasItem] = useState<Item | null>(null);
  const [selectedExtras, setSelectedExtras] = useState<Set<string>>(new Set());
  const [selectedGrupos, setSelectedGrupos] = useState<Map<string, Set<string>>>(new Map());

  const currency = restaurant.currency === "CRC" ? "₡" : restaurant.currency;

  const cartTotal = cart.reduce(
    (sum, l) =>
      sum +
      l.precio * l.cantidad +
      l.extras.reduce((s, e) => s + e.precio * l.cantidad, 0),
    0
  );
  const cartCount = cart.reduce((s, l) => s + l.cantidad, 0);

  function addToCart(item: Item, extras: CartExtra[]) {
    setCart((prev) => {
      const extrasKey = extras
        .map((e) => e.menuExtraId ?? e.modificadorOpcionId ?? "")
        .sort()
        .join(",");
      const existing = prev.find(
        (l) =>
          l.menuItemId === item.id &&
          l.extras
            .map((e) => e.menuExtraId ?? e.modificadorOpcionId ?? "")
            .sort()
            .join(",") === extrasKey
      );
      if (existing) {
        return prev.map((l) => (l === existing ? { ...l, cantidad: l.cantidad + 1 } : l));
      }
      return [
        ...prev,
        {
          menuItemId: item.id,
          nombre:     item.name,
          precio:     item.price,
          cantidad:   1,
          extras,
        },
      ];
    });
  }

  function changeQty(idx: number, delta: number) {
    setCart((prev) =>
      prev
        .map((l, i) => (i === idx ? { ...l, cantidad: l.cantidad + delta } : l))
        .filter((l) => l.cantidad > 0)
    );
  }

  async function submitOrder() {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tienda/${slug}/pedido`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          canal,
          items: cart,
          cliente: {
            nombre: form.nombre,
            telefono: form.telefono,
            direccion: canal === "DELIVERY" ? form.direccion : undefined,
          },
          notas: form.notas || undefined,
        }),
      });
      if (!res.ok) throw new Error("Error al enviar pedido");
      const { folio } = await res.json();
      setConfirmedFolio(folio);
      setScreen("confirmed");
      setCart([]);
    } finally {
      setSubmitting(false);
    }
  }

  if (screen === "confirmed") {
    return (
      <div
        className="tienda-publica min-h-screen flex flex-col items-center justify-center gap-6 p-8 text-center"
        style={{ background: theme.bg }}
      >
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center text-3xl"
          style={{ background: primary + "22" }}
        >
          ✓
        </div>
        <h1 className="text-2xl font-bold" style={{ color: theme.text }}>¡Pedido recibido!</h1>
        <p style={{ color: theme.textMuted }}>
          Tu pedido <strong>#{confirmedFolio}</strong> fue enviado a {restaurant.name}.
          <br />
          En breve te contactaremos.
        </p>
        <button
          onClick={() => { setScreen("menu"); setForm({ nombre: "", telefono: "", direccion: "", notas: "" }); }}
          className="px-6 py-2.5 rounded-lg text-white font-medium"
          style={{ background: primary }}
        >
          Hacer otro pedido
        </button>
      </div>
    );
  }

  const q = search.trim().toLowerCase();
  const searchItems = q
    ? categories.flatMap((c) => c.items).filter((i) => i.name.toLowerCase().includes(q))
    : null;
  const activeCatData = categories.find((c) => c.id === activeCat);

  return (
    <div
      className="tienda-publica min-h-screen"
      style={{ "--p": primary, background: theme.bg, color: theme.text } as React.CSSProperties}
    >
      {/* Header */}
      <header
        className="sticky top-0 z-20 border-b shadow-sm"
        style={{ background: theme.bgCard, borderColor: theme.border }}
      >
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {restaurant.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={restaurant.logoUrl} alt="" className="w-8 h-8 rounded-full object-cover" />
            )}
            <span className="font-semibold" style={{ color: theme.text }}>{restaurant.name}</span>
          </div>
          {cartCount > 0 && screen === "menu" && (
            <button
              onClick={() => setScreen("checkout")}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium"
              style={{ background: primary }}
            >
              <span className="w-5 h-5 rounded-full bg-white/20 text-xs flex items-center justify-center">
                {cartCount}
              </span>
              Ver carrito · {currency}{fmt(cartTotal)}
            </button>
          )}
          {screen === "checkout" && (
            <button onClick={() => setScreen("menu")} className="text-sm" style={{ color: theme.textMuted }}>
              ← Menú
            </button>
          )}
        </div>
      </header>

      {/* Welcome message */}
      {tiendaConfig.mensajeBienvenida && screen === "menu" && (
        <div className="max-w-2xl mx-auto px-4 pt-4">
          <p className="text-sm text-center" style={{ color: theme.textMuted }}>{tiendaConfig.mensajeBienvenida}</p>
        </div>
      )}

      {/* ── MENU SCREEN ── */}
      {screen === "menu" && (
        <div className="max-w-2xl mx-auto pb-24">
          {/* Search bar */}
          <div
            className="sticky top-[57px] z-10 border-b"
            style={{ background: theme.stickyBg, borderColor: theme.border }}
          >
            <div className="px-4 py-2">
              <div className="relative">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: theme.textSubtle }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
                </svg>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar en el menú..."
                  className="w-full pl-9 pr-8 py-2 text-sm rounded-lg outline-none focus:ring-2 transition-colors"
                  style={{
                    background: theme.inputBg,
                    border: `1px solid ${theme.border}`,
                    color: theme.text,
                    "--tw-ring-color": primary,
                  } as React.CSSProperties}
                />
                {search && (
                  <button
                    onClick={() => setSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs"
                    style={{ color: theme.textSubtle }}
                  >✕</button>
                )}
              </div>
            </div>
            {/* Category tabs — hidden while searching */}
            {!search && (
              <div className="overflow-x-auto">
                <div className="flex gap-0 px-4 min-w-max">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setActiveCat(cat.id)}
                      className="px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors"
                      style={
                        activeCat === cat.id
                          ? { borderColor: primary, color: primary }
                          : { borderColor: "transparent", color: theme.textMuted }
                      }
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Items */}
          <div className="px-4 pt-4 space-y-3">
            {searchItems !== null && searchItems.length === 0 && (
              <p className="text-center text-sm py-10" style={{ color: theme.textSubtle }}>Sin resultados para &ldquo;{search}&rdquo;</p>
            )}
            {(searchItems ?? activeCatData?.items ?? []).map((item) => (
              <div
                key={item.id}
                className="rounded-xl p-4 flex items-start gap-3 border"
                style={{ background: theme.bgCard, borderColor: theme.border }}
              >
                {item.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-20 h-20 rounded-lg object-cover flex-shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-medium" style={{ color: theme.text }}>{item.name}</p>
                  {item.description && (
                    <p className="text-sm mt-0.5 line-clamp-2" style={{ color: theme.textMuted }}>{item.description}</p>
                  )}
                  {item.tags && item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {item.tags.map(({ tagId, tag }) => {
                        const cls = theme.tagBg(tag.color);
                        return (
                          <span
                            key={tagId}
                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${cls.bg} ${cls.text} ${cls.border}`}
                          >
                            {tag.emoji && <span>{tag.emoji}</span>}
                            {tag.nombre}
                          </span>
                        );
                      })}
                    </div>
                  )}
                  <p className="text-sm font-semibold mt-1" style={{ color: primary }}>
                    {currency}{fmt(item.price)}
                  </p>
                  {(item.extras.length > 0 || item.modificadorGrupos.length > 0) && (
                    <p className="text-xs mt-0.5 truncate" style={{ color: theme.textSubtle }}>
                      {item.modificadorGrupos.length > 0
                        ? item.modificadorGrupos.map((g) => g.nombre).join(" · ")
                        : `+ ${item.extras.length} extra${item.extras.length > 1 ? "s" : ""}`}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => {
                    if (item.extras.length > 0 || item.modificadorGrupos.length > 0) {
                      setExtrasItem(item);
                      setSelectedExtras(new Set());
                      setSelectedGrupos(new Map());
                    } else {
                      addToCart(item, []);
                    }
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white flex-shrink-0"
                  style={{ background: primary }}
                >
                  +
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── CHECKOUT SCREEN ── */}
      {screen === "checkout" && (
        <div className="max-w-2xl mx-auto px-4 py-4 pb-24 space-y-4">
          {/* Canal */}
          {tiendaConfig.aceptaDelivery && tiendaConfig.aceptaTogo && (
            <div className="rounded-xl border p-4" style={{ background: theme.bgCard, borderColor: theme.border }}>
              <p className="text-sm font-medium mb-3" style={{ color: theme.text }}>¿Cómo quieres recibirlo?</p>
              <div className="grid grid-cols-2 gap-2">
                {(["DELIVERY", "TOGO"] as const).map((c) => (
                  <button
                    key={c}
                    onClick={() => setCanal(c)}
                    className="py-2.5 rounded-lg text-sm font-medium border-2 transition-colors"
                    style={
                      canal === c
                        ? { borderColor: primary, background: primary + "22", color: primary }
                        : { borderColor: theme.border, color: theme.textMuted }
                    }
                  >
                    {c === "DELIVERY" ? "🛵 Delivery" : "🥡 Para llevar"}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Order summary */}
          <div className="rounded-xl border p-4 space-y-3" style={{ background: theme.bgCard, borderColor: theme.border }}>
            <p className="text-sm font-medium" style={{ color: theme.text }}>Tu pedido</p>
            {cart.map((line, i) => (
              <div key={i} className="flex items-start gap-2">
                <div className="flex items-center gap-1 mt-0.5">
                  <button
                    onClick={() => changeQty(i, -1)}
                    className="w-6 h-6 rounded-full text-sm flex items-center justify-center"
                    style={{ background: dark ? "#2e2e2e" : "#f3f4f6", color: theme.textMuted }}
                  >−</button>
                  <span className="w-5 text-center text-sm font-medium" style={{ color: theme.text }}>{line.cantidad}</span>
                  <button onClick={() => changeQty(i, 1)} className="w-6 h-6 rounded-full flex items-center justify-center text-white text-sm" style={{ background: primary }}>+</button>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium" style={{ color: theme.text }}>{line.nombre}</p>
                    <span className="text-sm font-semibold flex-shrink-0" style={{ color: theme.text }}>
                      {currency}{fmt(line.precio * line.cantidad)}
                    </span>
                  </div>
                  {line.extras.length > 0 && (
                    <ul className="mt-1 space-y-0.5">
                      {line.extras.map((e) => (
                        <li key={e.menuExtraId} className="flex items-center gap-1.5 text-xs" style={{ color: theme.textMuted }}>
                          <span className="w-1 h-1 rounded-full flex-shrink-0" style={{ background: primary }} />
                          <span>{e.nombre}</span>
                          {e.precio > 0 && (
                            <span className="ml-auto pl-2 flex-shrink-0" style={{ color: primary }}>
                              +{currency}{fmt(e.precio)}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
            <div className="flex justify-between pt-2 border-t text-sm font-semibold" style={{ borderColor: theme.border }}>
              <span style={{ color: theme.text }}>Total</span>
              <span style={{ color: primary }}>{currency}{fmt(cartTotal)}</span>
            </div>
          </div>

          {/* Zona de cobertura delivery */}
          {canal === "DELIVERY" && tiendaConfig.lat && tiendaConfig.lng && (
            <div className="rounded-xl border p-4 space-y-3" style={{ background: theme.bgCard, borderColor: theme.border }}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium" style={{ color: theme.text }}>📍 Zona de cobertura</p>
                <span
                  className="text-xs px-2 py-0.5 rounded-full"
                  style={{ color: theme.textMuted, background: dark ? "#2e2e2e" : "#f3f4f6" }}
                >
                  Radio: {tiendaConfig.radioDeliveryKm ?? 5} km
                </span>
              </div>
              <p className="text-xs" style={{ color: theme.textMuted }}>
                Verificá que tu dirección esté dentro del área marcada antes de ordenar.
              </p>
              <ZonaDeliveryMap
                lat={tiendaConfig.lat}
                lng={tiendaConfig.lng}
                radio={tiendaConfig.radioDeliveryKm ?? 5}
                primary={primary}
              />
            </div>
          )}

          {/* Customer info */}
          <div className="rounded-xl border p-4 space-y-3" style={{ background: theme.bgCard, borderColor: theme.border }}>
            <p className="text-sm font-medium" style={{ color: theme.text }}>Tus datos</p>
            {(["nombre", "telefono"] as const).map((field) => (
              <input
                key={field}
                type={field === "telefono" ? "tel" : "text"}
                placeholder={field === "nombre" ? "Nombre *" : "Teléfono *"}
                value={form[field]}
                onChange={(e) => setForm((f) => ({ ...f, [field]: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-2"
                style={{
                  background: theme.inputBg,
                  border: `1px solid ${theme.border}`,
                  color: theme.text,
                  "--tw-ring-color": primary,
                } as React.CSSProperties}
              />
            ))}
            {canal === "DELIVERY" && (
              <input
                type="text"
                placeholder="Dirección de entrega *"
                value={form.direccion}
                onChange={(e) => setForm((f) => ({ ...f, direccion: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-2"
                style={{
                  background: theme.inputBg,
                  border: `1px solid ${theme.border}`,
                  color: theme.text,
                  "--tw-ring-color": primary,
                } as React.CSSProperties}
              />
            )}
            <textarea
              placeholder="Notas o instrucciones especiales"
              value={form.notas}
              onChange={(e) => setForm((f) => ({ ...f, notas: e.target.value }))}
              rows={2}
              className="w-full px-3 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 resize-none"
              style={{
                background: theme.inputBg,
                border: `1px solid ${theme.border}`,
                color: theme.text,
                "--tw-ring-color": primary,
              } as React.CSSProperties}
            />
          </div>

          <button
            onClick={submitOrder}
            disabled={
              submitting ||
              !form.nombre ||
              !form.telefono ||
              (canal === "DELIVERY" && !form.direccion)
            }
            className="w-full py-3.5 rounded-xl text-white font-semibold text-sm disabled:opacity-50 transition-opacity"
            style={{ background: primary }}
          >
            {submitting ? "Enviando..." : `Confirmar pedido · ${currency}${fmt(cartTotal)}`}
          </button>
        </div>
      )}

      {/* ── EXTRAS MODAL ── */}
      {extrasItem && (() => {
        const requiredGroups = extrasItem.modificadorGrupos.filter((g) => g.minSelects > 0);
        const isValid = requiredGroups.every(
          (g) => (selectedGrupos.get(g.id)?.size ?? 0) >= g.minSelects
        );

        const handleAdd = () => {
          const grupoExtras: CartExtra[] = extrasItem.modificadorGrupos.flatMap((g) => {
            const sel = selectedGrupos.get(g.id) ?? new Set<string>();
            return g.opciones
              .filter((o) => sel.has(o.id))
              .map((o) => ({ modificadorOpcionId: o.id, nombre: o.nombre, precio: o.precio }));
          });
          const menuExtras: CartExtra[] = extrasItem.extras
            .filter((e) => selectedExtras.has(e.id))
            .map((e) => ({ menuExtraId: e.id, nombre: e.name, precio: e.price }));
          addToCart(extrasItem, [...menuExtras, ...grupoExtras]);
          setExtrasItem(null);
        };

        return (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center"
            style={{ background: "rgba(0,0,0,0.6)" }}
            onClick={() => setExtrasItem(null)}
          >
            <div
              className="w-full max-w-lg rounded-t-2xl p-5 flex flex-col gap-4"
              style={{ background: theme.bgCard, maxHeight: "85vh" }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div>
                <h3 className="font-semibold" style={{ color: theme.text }}>{extrasItem.name}</h3>
                <p className="text-sm mt-0.5" style={{ color: theme.textMuted }}>
                  {extrasItem.modificadorGrupos.length > 0
                    ? "Personaliza tu pedido"
                    : "Selecciona extras (opcionales)"}
                </p>
              </div>

              {/* Scrollable options */}
              <div className="overflow-y-auto flex-1 space-y-0">

                {/* ── Modifier groups ── */}
                {extrasItem.modificadorGrupos.map((grupo, gIdx) => {
                  const selected = selectedGrupos.get(grupo.id) ?? new Set<string>();
                  const selCount = selected.size;
                  const isRequired = grupo.minSelects > 0;
                  const isRadio = grupo.maxSelects === 1;

                  return (
                    <div key={grupo.id}>
                      {gIdx > 0 && (
                        <hr className="my-4" style={{ borderColor: theme.border }} />
                      )}
                      {/* Group header */}
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className="text-sm font-semibold" style={{ color: theme.text }}>
                            {grupo.nombre}
                          </p>
                          {grupo.descripcion && (
                            <p className="text-xs mt-0.5" style={{ color: theme.textSubtle }}>
                              {grupo.descripcion}
                            </p>
                          )}
                        </div>
                        <span
                          className="text-[10px] px-2 py-0.5 rounded-full font-medium flex-shrink-0 ml-2 mt-0.5"
                          style={{
                            background: isRequired
                              ? primary + "22"
                              : dark ? "#2e2e2e" : "#f3f4f6",
                            color: isRequired ? primary : theme.textMuted,
                          }}
                        >
                          {isRequired ? "Requerido" : "Opcional"} ·{" "}
                          {isRadio ? "Solo 1" : `Hasta ${grupo.maxSelects}`}
                        </span>
                      </div>

                      {/* Options */}
                      <div className="space-y-2">
                        {grupo.opciones.map((opcion) => {
                          const isSelected = selected.has(opcion.id);
                          const isDisabled = !isSelected && selCount >= grupo.maxSelects;

                          const toggle = () => {
                            if (isDisabled) return;
                            setSelectedGrupos((prev) => {
                              const next = new Map(prev);
                              const cur = new Set(next.get(grupo.id) ?? []);
                              if (isRadio) {
                                if (cur.has(opcion.id)) cur.clear();
                                else { cur.clear(); cur.add(opcion.id); }
                              } else {
                                if (cur.has(opcion.id)) cur.delete(opcion.id);
                                else if (cur.size < grupo.maxSelects) cur.add(opcion.id);
                              }
                              next.set(grupo.id, cur);
                              return next;
                            });
                          };

                          return (
                            <label
                              key={opcion.id}
                              className="flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors"
                              style={
                                isSelected
                                  ? { borderColor: primary, background: primary + "18" }
                                  : isDisabled
                                  ? { borderColor: theme.border, background: "transparent", opacity: 0.4 }
                                  : { borderColor: theme.border, background: "transparent" }
                              }
                              onClick={(e) => { e.preventDefault(); toggle(); }}
                            >
                              <div className="flex items-center gap-2 pointer-events-none">
                                <input
                                  type={isRadio ? "radio" : "checkbox"}
                                  name={isRadio ? `grupo-${grupo.id}` : undefined}
                                  checked={isSelected}
                                  disabled={isDisabled}
                                  onChange={() => {}}
                                  style={{ accentColor: primary }}
                                />
                                <span
                                  className="text-sm"
                                  style={{ color: isDisabled ? theme.textSubtle : theme.text }}
                                >
                                  {opcion.nombre}
                                </span>
                              </div>
                              <span className="text-sm ml-2 flex-shrink-0" style={{ color: theme.textMuted }}>
                                {opcion.precio > 0
                                  ? `+${currency}${fmt(opcion.precio)}`
                                  : <span style={{ color: theme.textSubtle, fontSize: "0.7rem" }}>Gratis</span>
                                }
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

              </div>

              {/* Add to cart button */}
              <button
                onClick={handleAdd}
                disabled={!isValid}
                className="w-full py-3 rounded-xl text-white font-medium disabled:opacity-50 transition-opacity flex-shrink-0"
                style={{ background: primary }}
              >
                Agregar al carrito
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
