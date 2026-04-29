import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; pedidoId: string }> };

async function recalcPedido(pedidoId: string) {
  const items = await prisma.pedidoItem.findMany({
    where: { pedidoId },
    include: { extras: { select: { precio: true } } },
  });

  const subtotal = items.reduce((sum, item) => {
    const extrasSum = item.extras.reduce((s, e) => s + Number(e.precio), 0);
    return sum + (Number(item.precio) + extrasSum) * item.cantidad;
  }, 0);

  const pedido = await prisma.pedido.findUnique({ where: { id: pedidoId }, select: { descuento: true } });
  const total  = Math.max(0, subtotal - Number(pedido?.descuento ?? 0));

  await prisma.pedido.update({ where: { id: pedidoId }, data: { subtotal, total } });
}

// ─── POST — agregar ítem al pedido ────────────────────────────────────────────

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, pedidoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { menuItemId, cantidad = 1, notas, extras = [] } = body;
    // extras: [{ menuExtraId }]

    if (!menuItemId) {
      return NextResponse.json({ error: "menuItemId es obligatorio" }, { status: 400 });
    }

    // Verificar que el pedido pertenece al restaurante
    const pedido = await prisma.pedido.findFirst({
      where: { id: pedidoId, restaurantId },
    });
    if (!pedido) return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });

    // Snapshot de nombre y precio del MenuItem
    const menuItem = await prisma.menuItem.findUnique({
      where: { id: menuItemId },
      select: { name: true, price: true },
    });
    if (!menuItem) return NextResponse.json({ error: "Ítem de menú no encontrado" }, { status: 404 });

    // Snapshot de extras
    const extrasData = await Promise.all(
      (extras as { menuExtraId: string }[]).map(async (e) => {
        const extra = await prisma.menuExtra.findUnique({
          where: { id: e.menuExtraId },
          select: { name: true, price: true },
        });
        return extra
          ? { menuExtraId: e.menuExtraId, nombre: extra.name, precio: Number(extra.price) }
          : null;
      })
    );
    const validExtras = extrasData.filter(Boolean) as { menuExtraId: string; nombre: string; precio: number }[];

    const precioBase  = Number(menuItem.price);
    const extrasTotal = validExtras.reduce((s, e) => s + e.precio, 0);
    const subtotal    = (precioBase + extrasTotal) * cantidad;

    const item = await prisma.pedidoItem.create({
      data: {
        pedidoId,
        menuItemId,
        nombre:   menuItem.name,
        precio:   precioBase,
        cantidad,
        subtotal,
        notas:    notas ?? null,
        extras: {
          create: validExtras.map((e) => ({
            menuExtraId: e.menuExtraId,
            nombre:      e.nombre,
            precio:      e.precio,
          })),
        },
      },
      include: { extras: true },
    });

    await recalcPedido(pedidoId);

    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    console.error("POST /pedidos/[id]/items:", error);
    return NextResponse.json({ error: "Error al agregar ítem" }, { status: 500 });
  }
}
