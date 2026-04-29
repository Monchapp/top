"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";

// ─── Types ────────────────────────────────────────────────────────────────────

type Canal = "MESA" | "DELIVERY" | "TOGO";

interface MenuItem {
  id: string;
  name: string;
  description?: string | null;
  price: string;
  imageUrl?: string | null;
  isActive: boolean;
}

interface MenuCategory {
  id: string;
  name: string;
  items: MenuItem[];
}

interface Table {
  id: string;
  number: number;
  capacity: number;
  zone?: string | null;
  status: "AVAILABLE" | "OCCUPIED" | "RESERVED" | "OUT_OF_SERVICE";
}

interface CartItem {
  menuItemId: string;
  nombre: string;
  precio: number;
  cantidad: number;
  notas: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const CANAL_OPTIONS: { value: Canal; label: string; emoji: string; desc: string }[] = [
  { value: "MESA",     label: "Mesa",       emoji: "🪑", desc: "Orden en salón" },
  { value: "TOGO",     label: "Para Llevar", emoji: "🛍️", desc: "Retira en caja" },
  { value: "DELIVERY", label: "Delivery",   emoji: "🛵", desc: "Entrega a domicilio" },
];

const TABLE_STATUS_COLORS: Record<string, string> = {
  AVAILABLE:      "border-green-700 bg-green-950/40 text-green-300 hover:bg-green-900/60",
  OCCUPIED:       "border-red-800 bg-red-950/40 text-red-400 cursor-not-allowed opacity-60",
  RESERVED:       "border-yellow-700 bg-yellow-950/40 text-yellow-400 cursor-not-allowed opacity-60",
  OUT_OF_SERVICE: "border-gray-700 bg-gray-800/40 text-gray-600 cursor-not-allowed opacity-40",
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function CartSheet({
  cart,
  onQty,
  onNote,
  onRemove,
  total,
  onClose,
  onSubmit,
  submitting,
}: {
  cart: CartItem[];
  onQty: (id: string, delta: number) => void;
  onNote: (id: string, note: string) => void;
  onRemove: (id: string) => void;
  total: number;
  onClose: () => void;
  onSubmit: () => void;
  submitting: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-gray-900 border border-gray-700 rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
          <h3 className="text-white font-bold text-lg">Tu orden</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-white text-xl leading-none">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-gray-800">
          {cart.map((item) => (
            <div key={item.menuItemId} className="px-5 py-3 space-y-2">
              <div className="flex items-start gap-3">
                {/* Qty controls */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => onQty(item.menuItemId, -1)}
                    className="w-8 h-8 rounded-full bg-gray-800 hover:bg-gray-700 text-white font-bold text-lg flex items-center justify-center transition-colors"
                  >
                    −
                  </button>
                  <span className="text-white font-bold w-5 text-center">{item.cantidad}</span>
                  <button
                    onClick={() => onQty(item.menuItemId, 1)}
                    className="w-8 h-8 rounded-full bg-orange-600 hover:bg-orange-500 text-white font-bold text-lg flex items-center justify-center transition-colors"
                  >
                    +
                  </button>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm font-semibold">{item.nombre}</p>
                  <p className="text-orange-400 text-sm">₡{(item.precio * item.cantidad).toLocaleString()}</p>
                </div>
                <button
                  onClick={() => onRemove(item.menuItemId)}
                  className="text-gray-600 hover:text-red-400 text-sm transition-colors shrink-0"
                >
                  ✕
                </button>
              </div>
              <input
                type="text"
                value={item.notas}
                onChange={(e) => onNote(item.menuItemId, e.target.value)}
                placeholder="Notas especiales (sin cebolla, término, etc.)"
                className="w-full px-3 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-xs placeholder-gray-600 outline-none focus:border-orange-500"
              />
            </div>
          ))}
        </div>

        <div className="px-5 py-4 border-t border-gray-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-gray-400 font-medium">Total</span>
            <span className="text-white text-xl font-black">₡{total.toLocaleString()}</span>
          </div>
          <button
            onClick={onSubmit}
            disabled={submitting || cart.length === 0}
            className="w-full py-4 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white font-black text-base transition-colors shadow-lg active:scale-95"
          >
            {submitting ? "Enviando orden..." : "✅ Confirmar Orden"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function NuevaOrdenPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();

  // ─ Paso 1: Canal + contexto
  const [canal, setCanal]             = useState<Canal>("MESA");
  const [tableId, setTableId]         = useState<string | null>(null);
  const [clienteNombre, setClienteNombre] = useState("");
  const [clienteTel, setClienteTel]   = useState("");
  const [clienteDir, setClienteDir]   = useState("");
  const [step, setStep]               = useState<"canal" | "menu">("canal");

  // ─ Datos de API
  const [tables, setTables]           = useState<Table[]>([]);
  const [categories, setCategories]   = useState<MenuCategory[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // ─ Menú / carrito
  const [activeCategory, setActiveCategory] = useState<string>("");
  const [search, setSearch] = useState("");
  const [cart, setCart]               = useState<CartItem[]>([]);
  const [showCart, setShowCart]       = useState(false);
  const [submitting, setSubmitting]   = useState(false);

  const total = cart.reduce((s, i) => s + i.precio * i.cantidad, 0);
  const cartCount = cart.reduce((s, i) => s + i.cantidad, 0);

  // ─ Cargar datos al montar
  const loadData = useCallback(async () => {
    setLoadingData(true);
    const [tabRes, catRes] = await Promise.all([
      fetch(`/api/restaurants/${restaurantId}/tables`),
      fetch(`/api/restaurants/${restaurantId}/menu/categories`),
    ]);
    if (tabRes.ok) setTables(await tabRes.json());
    if (catRes.ok) {
      const cats: MenuCategory[] = await catRes.json();
      const active = cats.filter((c) => c.items.some((i) => i.isActive));
      setCategories(active);
      if (active.length > 0) setActiveCategory(active[0].id);
    }
    setLoadingData(false);
  }, [restaurantId]);

  useEffect(() => { loadData(); }, [loadData]);

  // ─ Carrito helpers
  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === item.id);
      if (existing) return prev.map((c) => c.menuItemId === item.id ? { ...c, cantidad: c.cantidad + 1 } : c);
      return [...prev, {
        menuItemId: item.id,
        nombre:     item.name,
        precio:     parseFloat(item.price),
        cantidad:   1,
        notas:      "",
      }];
    });
  };

  const updateQty = (menuItemId: string, delta: number) => {
    setCart((prev) => {
      const updated = prev.map((c) => c.menuItemId === menuItemId ? { ...c, cantidad: c.cantidad + delta } : c);
      return updated.filter((c) => c.cantidad > 0);
    });
  };

  const updateNote = (menuItemId: string, notas: string) => {
    setCart((prev) => prev.map((c) => c.menuItemId === menuItemId ? { ...c, notas } : c));
  };

  const removeFromCart = (menuItemId: string) => {
    setCart((prev) => prev.filter((c) => c.menuItemId !== menuItemId));
  };

  // ─ Validar paso 1 → paso 2
  const goToMenu = () => {
    if (canal === "MESA" && !tableId) return;
    if ((canal === "DELIVERY") && !clienteNombre.trim()) return;
    setStep("menu");
  };

  // ─ Confirmar orden
  const submitOrder = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);

    // 1. Crear el pedido (sin fecha — la API usa createdAt automático)
    const pedidoRes = await fetch(`/api/restaurants/${restaurantId}/pedidos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        canal,
        tableId:        canal === "MESA" ? tableId : null,
        clienteNombre:  (canal !== "MESA" && clienteNombre) ? clienteNombre : null,
        clienteTelefono:(canal !== "MESA" && clienteTel)    ? clienteTel    : null,
        clienteDireccion:(canal === "DELIVERY" && clienteDir) ? clienteDir  : null,
      }),
    });

    if (!pedidoRes.ok) { setSubmitting(false); return; }
    const pedido = await pedidoRes.json();

    // 2. Agregar todos los ítems del carrito
    for (const item of cart) {
      await fetch(`/api/restaurants/${restaurantId}/pedidos/${pedido.id}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          menuItemId: item.menuItemId,
          cantidad:   item.cantidad,
          notas:      item.notas || null,
        }),
      });
    }

    // 3. Redirigir al ticket
    router.push(`/restaurant/${restaurantId}/pos/ticket/${pedido.id}`);
  };

  // ─ Items filtrados (búsqueda global o categoría activa)
  const currentItems = (() => {
    const q = search.trim().toLowerCase();
    if (q) {
      return categories.flatMap((c) => c.items).filter((i) => i.isActive && i.name.toLowerCase().includes(q));
    }
    return categories.find((c) => c.id === activeCategory)?.items.filter((i) => i.isActive) ?? [];
  })();

  // ─────────────────────────────────────────────────────────────────────────────
  // PASO 1: SELECCIÓN DE CANAL + CONTEXTO
  // ─────────────────────────────────────────────────────────────────────────────
  if (step === "canal") {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col">
        {/* Header */}
        <div className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center gap-3">
          <button onClick={() => router.back()} className="text-gray-500 hover:text-white text-sm transition-colors">
            ← Volver
          </button>
          <h2 className="text-white font-bold text-base">Nueva Orden</h2>
        </div>

        <div className="flex-1 p-4 max-w-2xl mx-auto w-full space-y-6">
          {/* Canal selector */}
          <div>
            <p className="text-gray-400 text-sm font-semibold mb-3">Tipo de orden</p>
            <div className="grid grid-cols-3 gap-3">
              {CANAL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => { setCanal(opt.value); setTableId(null); }}
                  className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all active:scale-95 ${
                    canal === opt.value
                      ? "border-orange-500 bg-orange-950/40 text-orange-400"
                      : "border-gray-700 bg-gray-900 text-gray-500 hover:border-gray-600 hover:text-gray-300"
                  }`}
                >
                  <span className="text-3xl">{opt.emoji}</span>
                  <span className="font-bold text-sm">{opt.label}</span>
                  <span className="text-xs opacity-70">{opt.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* MESA: table grid */}
          {canal === "MESA" && (
            <div>
              <p className="text-gray-400 text-sm font-semibold mb-3">Seleccionar mesa</p>
              {loadingData ? (
                <p className="text-gray-600 text-sm">Cargando mesas...</p>
              ) : tables.length === 0 ? (
                <p className="text-gray-600 text-sm">No hay mesas configuradas.</p>
              ) : (
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5">
                  {tables.map((t) => {
                    const isAvailable = t.status === "AVAILABLE";
                    const selected    = tableId === t.id;
                    return (
                      <button
                        key={t.id}
                        onClick={() => isAvailable && setTableId(t.id)}
                        disabled={!isAvailable}
                        className={`flex flex-col items-center justify-center gap-1 h-20 rounded-xl border-2 font-bold transition-all active:scale-95 ${
                          selected
                            ? "border-orange-500 bg-orange-950/60 text-orange-400 ring-2 ring-orange-500/30"
                            : TABLE_STATUS_COLORS[t.status] ?? "border-gray-700 bg-gray-900 text-gray-400"
                        }`}
                      >
                        <span className="text-xl">🪑</span>
                        <span className="text-sm">{t.number}</span>
                        {t.zone && <span className="text-xs opacity-60 truncate w-full text-center px-1">{t.zone}</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* DELIVERY / TOGO: customer info */}
          {(canal === "DELIVERY" || canal === "TOGO") && (
            <div className="space-y-3">
              <p className="text-gray-400 text-sm font-semibold">
                {canal === "DELIVERY" ? "Datos del cliente" : "Datos (opcional)"}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs text-gray-500 mb-1">
                    Nombre {canal === "DELIVERY" && <span className="text-red-400">*</span>}
                  </label>
                  <input
                    type="text"
                    value={clienteNombre}
                    onChange={(e) => setClienteNombre(e.target.value)}
                    placeholder="Nombre del cliente"
                    className="w-full px-3 py-2.5 rounded-xl bg-gray-900 border border-gray-700 text-white text-sm placeholder-gray-600 outline-none focus:border-orange-500 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Teléfono</label>
                  <input
                    type="tel"
                    value={clienteTel}
                    onChange={(e) => setClienteTel(e.target.value)}
                    placeholder="8888-8888"
                    className="w-full px-3 py-2.5 rounded-xl bg-gray-900 border border-gray-700 text-white text-sm placeholder-gray-600 outline-none focus:border-orange-500 transition-colors"
                  />
                </div>
                {canal === "DELIVERY" && (
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Dirección</label>
                    <input
                      type="text"
                      value={clienteDir}
                      onChange={(e) => setClienteDir(e.target.value)}
                      placeholder="Dirección de entrega"
                      className="w-full px-3 py-2.5 rounded-xl bg-gray-900 border border-gray-700 text-white text-sm placeholder-gray-600 outline-none focus:border-orange-500 transition-colors"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CTA */}
          <button
            onClick={goToMenu}
            disabled={
              (canal === "MESA" && !tableId) ||
              (canal === "DELIVERY" && !clienteNombre.trim())
            }
            className="w-full py-4 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-40 text-white font-black text-base transition-all active:scale-95 shadow-lg"
          >
            Seleccionar Platillos →
          </button>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // PASO 2: MENÚ + CARRITO
  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      {/* Header */}
      <div className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center gap-3 sticky top-0 z-10">
        <button onClick={() => setStep("canal")} className="text-gray-500 hover:text-white text-sm transition-colors">
          ← Volver
        </button>
        <div className="flex-1 min-w-0">
          <h2 className="text-white font-bold text-base">Seleccionar platillos</h2>
          <p className="text-gray-500 text-xs">
            {canal === "MESA" && `Mesa ${tables.find((t) => t.id === tableId)?.number}`}
            {canal === "TOGO" && (clienteNombre ? `Para llevar · ${clienteNombre}` : "Para llevar")}
            {canal === "DELIVERY" && `Delivery · ${clienteNombre}`}
          </p>
        </div>
      </div>

      {/* Search + Category tabs */}
      <div className="bg-gray-900 border-b border-gray-800 sticky top-[57px] z-10">
        <div className="px-4 pt-2 pb-1">
          <div className="relative">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar platillo..."
              className="w-full pl-9 pr-8 py-2 bg-gray-800 border border-gray-700 text-sm text-white placeholder-gray-500 rounded-lg outline-none focus:border-orange-500 transition-colors"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white text-xs">✕</button>
            )}
          </div>
        </div>
        {!search && (
          <div className="flex overflow-x-auto px-4 gap-1 py-2">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm font-semibold transition-colors shrink-0 ${
                  activeCategory === cat.id
                    ? "bg-orange-500 text-white"
                    : "text-gray-400 hover:text-white hover:bg-gray-800"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Menu items grid */}
      <div className="flex-1 p-4 pb-28">
        {loadingData ? (
          <div className="flex items-center justify-center h-48 text-gray-600">Cargando menú...</div>
        ) : currentItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-gray-600 gap-2">
            <span className="text-3xl opacity-30">🍽️</span>
            <p className="text-sm">Sin platillos en esta categoría</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {currentItems.map((item) => {
              const inCart = cart.find((c) => c.menuItemId === item.id);
              return (
                <button
                  key={item.id}
                  onClick={() => addToCart(item)}
                  className={`relative flex flex-col rounded-xl overflow-hidden border-2 transition-all active:scale-95 text-left ${
                    inCart
                      ? "border-orange-500 bg-orange-950/30"
                      : "border-gray-800 bg-gray-900 hover:border-gray-600"
                  }`}
                >
                  {/* Image */}
                  <div className="w-full aspect-square bg-gray-800 flex items-center justify-center overflow-hidden">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-4xl opacity-20">🍽️</span>
                    )}
                  </div>

                  {/* Info */}
                  <div className="p-2.5">
                    <p className="text-white text-sm font-semibold leading-snug line-clamp-2">{item.name}</p>
                    {item.description && (
                      <p className="text-gray-500 text-xs mt-0.5 line-clamp-1">{item.description}</p>
                    )}
                    <p className="text-orange-400 font-bold text-sm mt-1.5">
                      ₡{parseFloat(item.price).toLocaleString()}
                    </p>
                  </div>

                  {/* Cart qty badge */}
                  {inCart && (
                    <div className="absolute top-2 right-2 bg-orange-500 text-white text-xs font-black w-6 h-6 rounded-full flex items-center justify-center shadow-lg">
                      {inCart.cantidad}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Fixed cart bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-gray-900 border-t border-gray-800 px-4 py-3 flex items-center gap-3 shadow-2xl z-20">
        <button
          onClick={() => cart.length > 0 && setShowCart(true)}
          disabled={cart.length === 0}
          className={`flex items-center gap-2 px-4 py-3 rounded-xl border transition-colors ${
            cart.length > 0
              ? "border-gray-700 bg-gray-800 text-white hover:bg-gray-700"
              : "border-gray-800 bg-gray-800/40 text-gray-600"
          }`}
        >
          <span className="text-lg">🛒</span>
          {cart.length > 0 && (
            <span className="bg-orange-500 text-white text-xs font-black px-2 py-0.5 rounded-full">
              {cartCount}
            </span>
          )}
        </button>
        <div className="flex-1 min-w-0">
          {cart.length > 0 ? (
            <p className="text-gray-400 text-xs">{cartCount} platillo{cartCount !== 1 ? "s" : ""}</p>
          ) : (
            <p className="text-gray-600 text-xs">Agrega platillos al carrito</p>
          )}
          {cart.length > 0 && (
            <p className="text-white font-bold text-sm">₡{total.toLocaleString()}</p>
          )}
        </div>
        <button
          onClick={() => cart.length > 0 && setShowCart(true)}
          disabled={cart.length === 0}
          className="bg-orange-500 hover:bg-orange-400 disabled:opacity-40 text-white font-black px-6 py-3 rounded-xl transition-colors active:scale-95 whitespace-nowrap"
        >
          Ver Orden
        </button>
      </div>

      {/* Cart sheet */}
      {showCart && (
        <CartSheet
          cart={cart}
          onQty={updateQty}
          onNote={updateNote}
          onRemove={removeFromCart}
          total={total}
          onClose={() => setShowCart(false)}
          onSubmit={submitOrder}
          submitting={submitting}
        />
      )}
    </div>
  );
}
