import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; pedidoId: string; itemId: string }> };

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

// ─── PATCH — cambiar cantidad / notas / estado del ítem ──────────────────────

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, pedidoId, itemId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { cantidad, notas, estado } = body;

    // Verificar que el ítem pertenece al pedido del restaurante
    const item = await prisma.pedidoItem.findFirst({
      where: { id: itemId, pedidoId, pedido: { restaurantId } },
      include: { extras: { select: { precio: true } } },
    });
    if (!item) return NextResponse.json({ error: "Ítem no encontrado" }, { status: 404 });

    const newCantidad = cantidad !== undefined ? Number(cantidad) : item.cantidad;
    const extrasSum   = item.extras.reduce((s, e) => s + Number(e.precio), 0);
    const newSubtotal = (Number(item.precio) + extrasSum) * newCantidad;

    const updated = await prisma.pedidoItem.update({
      where: { id: itemId },
      data: {
        ...(cantidad !== undefined && { cantidad: newCantidad, subtotal: newSubtotal }),
        ...(notas    !== undefined && { notas }),
        ...(estado   !== undefined && { estado }),
      },
      include: { extras: true },
    });

    if (cantidad !== undefined) await recalcPedido(pedidoId);

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /items/[itemId]:", error);
    return NextResponse.json({ error: "Error al actualizar ítem" }, { status: 500 });
  }
}

// ─── DELETE — eliminar ítem del pedido ────────────────────────────────────────

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, pedidoId, itemId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const item = await prisma.pedidoItem.findFirst({
      where: { id: itemId, pedidoId, pedido: { restaurantId } },
    });
    if (!item) return NextResponse.json({ error: "Ítem no encontrado" }, { status: 404 });

    // Cascade: PedidoItemExtra se borra automáticamente
    await prisma.pedidoItem.delete({ where: { id: itemId } });
    await recalcPedido(pedidoId);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /items/[itemId]:", error);
    return NextResponse.json({ error: "Error al eliminar ítem" }, { status: 500 });
  }
}
