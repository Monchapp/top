"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";

// ─── Types ────────────────────────────────────────────────────────────────────

type Canal = "MESA" | "DELIVERY" | "TOGO";

interface Extra { nombre: string; precio: string }
interface OrderItem {
  id: string;
  menuItemId: string;
  nombre: string;
  cantidad: number;
  precio: string;
  subtotal: string;
  notas?: string | null;
  extras: Extra[];
}
interface OrderPedido {
  id: string;
  folio: number;
  canal: Canal;
  estado: string;
  table?: { number: number; zone?: string | null } | null;
  cliente?: { nombre: string } | null;
  subtotal: string;
  descuento: string;
  total: string;
  items: OrderItem[];
}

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

// Estados en los que NO se puede editar
const LOCKED_STATES = ["PAGADO", "CANCELADO"];

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function EditarOrdenPage() {
  const { restaurantId, pedidoId } = useParams<{ restaurantId: string; pedidoId: string }>();
  const router = useRouter();

  const [pedido, setPedido]           = useState<OrderPedido | null>(null);
  const [categories, setCategories]   = useState<MenuCategory[]>([]);
  const [activeCategory, setActiveCategory] = useState("");
  const [loading, setLoading]         = useState(true);
  const [busyItem, setBusyItem]       = useState<string | null>(null);
  const [addingId, setAddingId]       = useState<string | null>(null);

  // ─── Fetch order ────────────────────────────────────────────────────────────

  const fetchPedido = useCallback(async () => {
    const res = await fetch(`/api/restaurants/${restaurantId}/pedidos/${pedidoId}`);
    if (!res.ok) { setLoading(false); return; }
    const data: OrderPedido = await res.json();
    if (LOCKED_STATES.includes(data.estado)) {
      router.replace(`/restaurant/${restaurantId}/pos`);
      return;
    }
    setPedido(data);
    setLoading(false);
  }, [restaurantId, pedidoId, router]);

  // ─── Fetch menu ─────────────────────────────────────────────────────────────

  const fetchMenu = useCallback(async () => {
    const res = await fetch(`/api/restaurants/${restaurantId}/menu/categories`);
    if (!res.ok) return;
    const cats: MenuCategory[] = await res.json();
    const active = cats.filter((c) => c.items.some((i) => i.isActive));
    setCategories(active);
    if (active.length > 0) setActiveCategory(active[0].id);
  }, [restaurantId]);

  useEffect(() => {
    fetchPedido();
    fetchMenu();
  }, [fetchPedido, fetchMenu]);

  // ─── Item actions ────────────────────────────────────────────────────────────

  const changeQty = async (item: OrderItem, delta: number) => {
    const newQty = item.cantidad + delta;
    if (newQty < 0) return;
    setBusyItem(item.id);

    if (newQty === 0) {
      await fetch(`/api/restaurants/${restaurantId}/pedidos/${pedidoId}/items/${item.id}`, {
        method: "DELETE",
      });
    } else {
      await fetch(`/api/restaurants/${restaurantId}/pedidos/${pedidoId}/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cantidad: newQty }),
      });
    }

    await fetchPedido();
    setBusyItem(null);
  };

  const deleteItem = async (itemId: string) => {
    setBusyItem(itemId);
    await fetch(`/api/restaurants/${restaurantId}/pedidos/${pedidoId}/items/${itemId}`, {
      method: "DELETE",
    });
    await fetchPedido();
    setBusyItem(null);
  };

  // ─── Add menu item ───────────────────────────────────────────────────────────
  // Si el mismo menuItemId ya está en la orden → incrementar cantidad
  // Si no → crear nuevo PedidoItem

  const addMenuItem = async (menuItem: MenuItem) => {
    setAddingId(menuItem.id);

    const existing = pedido?.items.find((pi) => pi.menuItemId === menuItem.id);

    if (existing) {
      await fetch(`/api/restaurants/${restaurantId}/pedidos/${pedidoId}/items/${existing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cantidad: existing.cantidad + 1 }),
      });
    } else {
      await fetch(`/api/restaurants/${restaurantId}/pedidos/${pedidoId}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menuItemId: menuItem.id, cantidad: 1 }),
      });
    }

    await fetchPedido();
    setAddingId(null);
  };

  // ─── Derived ─────────────────────────────────────────────────────────────────

  const currentMenuItems = categories
    .find((c) => c.id === activeCategory)
    ?.items.filter((i) => i.isActive) ?? [];

  // ─── Loading / not found ─────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="text-4xl animate-bounce">✏️</div>
          <p className="text-gray-500 text-sm">Cargando orden...</p>
        </div>
      </div>
    );
  }

  if (!pedido) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
        <div className="text-center space-y-4">
          <p className="text-gray-400">Orden no encontrada</p>
          <button
            onClick={() => router.push(`/restaurant/${restaurantId}/pos`)}
            className="text-orange-400 text-sm hover:underline"
          >
            ← Volver al panel
          </button>
        </div>
      </div>
    );
  }

  const headerSub =
    pedido.canal === "MESA" && pedido.table
      ? `Mesa ${pedido.table.number}${pedido.table.zone ? ` · ${pedido.table.zone}` : ""}`
      : pedido.canal === "DELIVERY"
        ? `Delivery${pedido.cliente ? ` · ${pedido.cliente.nombre}` : ""}`
        : `Para llevar${pedido.cliente ? ` · ${pedido.cliente.nombre}` : ""}`;

  const orderTotal = parseFloat(pedido.total);
  const orderDiscount = parseFloat(pedido.descuento);

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">

      {/* ── Header ── */}
      <div className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center gap-3 sticky top-0 z-20 shadow-lg">
        <button
          onClick={() => router.push(`/restaurant/${restaurantId}/pos`)}
          className="text-gray-500 hover:text-white text-sm transition-colors shrink-0"
        >
          ← Panel
        </button>
        <div className="flex-1 min-w-0">
          <h2 className="text-white font-bold text-base">
            Modificar{" "}
            <span className="text-orange-400">#{String(pedido.folio).padStart(4, "0")}</span>
          </h2>
          <p className="text-gray-500 text-xs truncate">{headerSub}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-xs text-gray-500">Total</p>
          <p className="text-white font-black text-lg tabular-nums">
            ₡{orderTotal.toLocaleString()}
          </p>
          {orderDiscount > 0 && (
            <p className="text-green-400 text-xs tabular-nums">
              Desc −₡{orderDiscount.toLocaleString()}
            </p>
          )}
        </div>
      </div>

      {/* ── Body: 2 panels ── */}
      <div className="flex flex-col lg:flex-row flex-1 overflow-hidden">

        {/* ── Panel izquierdo: artículos actuales ── */}
        <div className="lg:w-96 border-b lg:border-b-0 lg:border-r border-gray-800 flex flex-col">
          <div className="px-4 pt-4 pb-1">
            <p className="text-gray-400 text-xs font-semibold uppercase tracking-widest">
              Artículos en la orden ({pedido.items.length})
            </p>
          </div>
          <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2 mt-3">
            {pedido.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 text-gray-700 gap-3 border border-dashed border-gray-800 rounded-xl">
                <span className="text-4xl opacity-30">🛒</span>
                <p className="text-sm">Sin artículos. Agrega del menú.</p>
              </div>
            ) : (
              pedido.items.map((item) => {
                const isBusy = busyItem === item.id;
                return (
                  <div
                    key={item.id}
                    className="bg-gray-900 border border-gray-800 rounded-xl px-3 py-3 flex items-center gap-3 transition-opacity"
                    style={{ opacity: isBusy ? 0.5 : 1 }}
                  >
                    {/* Qty controls */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => changeQty(item, -1)}
                        disabled={isBusy}
                        className="w-8 h-8 rounded-full bg-gray-800 hover:bg-gray-700 disabled:opacity-40 text-white font-bold text-base flex items-center justify-center transition-colors"
                      >
                        −
                      </button>
                      <span className="text-white font-black w-6 text-center tabular-nums text-sm">
                        {isBusy ? "…" : item.cantidad}
                      </span>
                      <button
                        onClick={() => changeQty(item, 1)}
                        disabled={isBusy}
                        className="w-8 h-8 rounded-full bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white font-bold text-base flex items-center justify-center transition-colors"
                      >
                        +
                      </button>
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-sm font-semibold leading-snug line-clamp-1">
                        {item.nombre}
                      </p>
                      {item.extras.length > 0 && (
                        <p className="text-gray-500 text-xs truncate">
                          + {item.extras.map((e) => e.nombre).join(", ")}
                        </p>
                      )}
                      {item.notas && (
                        <p className="text-orange-400 text-xs italic truncate">→ {item.notas}</p>
                      )}
                      <p className="text-gray-400 text-xs tabular-nums mt-0.5">
                        ₡{parseFloat(item.subtotal).toLocaleString()}
                      </p>
                    </div>

                    {/* Delete */}
                    <button
                      onClick={() => deleteItem(item.id)}
                      disabled={isBusy}
                      className="text-gray-700 hover:text-red-400 disabled:opacity-30 transition-colors shrink-0 p-1 rounded"
                      title="Eliminar artículo"
                    >
                      🗑️
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ── Panel derecho: menú para agregar ── */}
        <div className="flex-1 flex flex-col min-h-0">
          {/* Category tabs */}
          <div className="bg-gray-900 border-b border-gray-800 sticky top-[57px] lg:top-0 z-10">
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
          </div>

          {/* Menu grid */}
          <div className="flex-1 overflow-y-auto p-4">
            {currentMenuItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-gray-600 gap-2">
                <span className="text-3xl opacity-30">🍽️</span>
                <p className="text-sm">Sin platillos en esta categoría</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                {currentMenuItems.map((menuItem) => {
                  const isAdding = addingId === menuItem.id;
                  const inOrder  = pedido.items.find((pi) => pi.menuItemId === menuItem.id);
                  const qtyInOrder = inOrder?.cantidad ?? 0;

                  return (
                    <button
                      key={menuItem.id}
                      onClick={() => addMenuItem(menuItem)}
                      disabled={isAdding}
                      className={`relative flex flex-col rounded-xl overflow-hidden border-2 transition-all active:scale-95 text-left ${
                        inOrder
                          ? "border-orange-500 bg-orange-950/20"
                          : "border-gray-800 bg-gray-900 hover:border-orange-600/50 hover:bg-gray-800/80"
                      } ${isAdding ? "opacity-60" : ""}`}
                    >
                      {/* Image */}
                      <div className="w-full aspect-square bg-gray-800 flex items-center justify-center overflow-hidden">
                        {menuItem.imageUrl ? (
                          <img
                            src={menuItem.imageUrl}
                            alt={menuItem.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-4xl opacity-20">🍽️</span>
                        )}
                      </div>

                      {/* Info */}
                      <div className="p-2.5">
                        <p className="text-white text-sm font-semibold leading-snug line-clamp-2">
                          {menuItem.name}
                        </p>
                        <p className="text-orange-400 font-bold text-sm mt-1 tabular-nums">
                          ₡{parseFloat(menuItem.price).toLocaleString()}
                        </p>
                      </div>

                      {/* Qty badge — shows current count in order */}
                      {qtyInOrder > 0 && (
                        <div className="absolute top-2 right-2 bg-orange-500 text-white text-xs font-black w-6 h-6 rounded-full flex items-center justify-center shadow-lg">
                          {qtyInOrder}
                        </div>
                      )}

                      {/* Adding overlay */}
                      {isAdding && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-xl">
                          <span className="text-white text-xs font-bold">Agregando…</span>
                        </div>
                      )}

                      {/* + button (only when not in order) */}
                      {!inOrder && !isAdding && (
                        <div className="absolute top-2 right-2 bg-gray-700/80 text-white text-base font-black w-6 h-6 rounded-full flex items-center justify-center">
                          +
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
