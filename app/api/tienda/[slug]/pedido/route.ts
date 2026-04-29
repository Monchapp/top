import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

interface CartItemExtra {
  menuExtraId?:         string;
  modificadorOpcionId?: string;
  nombre: string;
  precio: number;
}

interface CartItem {
  menuItemId: string;
  nombre: string;
  precio: number;
  cantidad: number;
  extras: CartItemExtra[];
}

interface OrderBody {
  canal: "DELIVERY" | "TOGO";
  items: CartItem[];
  cliente: { nombre: string; telefono: string; direccion?: string };
  notas?: string;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const restaurant = await prisma.restaurant.findUnique({
    where: { slug },
    select: { id: true, tiendaConfig: { select: { enabled: true, aceptaDelivery: true, aceptaTogo: true } } },
  });

  if (!restaurant || !restaurant.tiendaConfig?.enabled) {
    return NextResponse.json({ error: "Tienda no disponible" }, { status: 404 });
  }

  const body: OrderBody = await req.json();

  if (!body.canal || !body.items?.length || !body.cliente?.nombre || !body.cliente?.telefono) {
    return NextResponse.json({ error: "Datos incompletos" }, { status: 400 });
  }

  const { tiendaConfig } = restaurant;
  if (body.canal === "DELIVERY" && !tiendaConfig.aceptaDelivery) {
    return NextResponse.json({ error: "Delivery no disponible" }, { status: 400 });
  }
  if (body.canal === "TOGO" && !tiendaConfig.aceptaTogo) {
    return NextResponse.json({ error: "Para llevar no disponible" }, { status: 400 });
  }

  // Upsert cliente by phone
  const cliente = await prisma.cliente.upsert({
    where: { restaurantId_telefono: { restaurantId: restaurant.id, telefono: body.cliente.telefono } },
    create: {
      restaurantId: restaurant.id,
      nombre: body.cliente.nombre,
      telefono: body.cliente.telefono,
      direccion: body.cliente.direccion,
    },
    update: {
      nombre: body.cliente.nombre,
      direccion: body.cliente.direccion ?? undefined,
    },
  });

  // Get next folio
  const last = await prisma.pedido.findFirst({
    where: { restaurantId: restaurant.id },
    orderBy: { folio: "desc" },
    select: { folio: true },
  });
  const folio = (last?.folio ?? 0) + 1;

  // Calculate totals
  const subtotal = body.items.reduce((sum, item) => {
    const extrasTotal = item.extras.reduce((s, e) => s + e.precio * item.cantidad, 0);
    return sum + item.precio * item.cantidad + extrasTotal;
  }, 0);

  try {
    const pedido = await prisma.pedido.create({
      data: {
        restaurantId: restaurant.id,
        folio,
        canal: body.canal,
        estado: "RECIBIDO",
        clienteId: cliente.id,
        notas: body.notas,
        subtotal,
        total: subtotal,
        items: {
          create: body.items.map((item) => ({
            menuItemId: item.menuItemId,
            nombre: item.nombre,
            precio: item.precio,
            cantidad: item.cantidad,
            subtotal: item.precio * item.cantidad + item.extras.reduce((s, e) => s + e.precio * item.cantidad, 0),
            extras: {
              create: item.extras.map((e) => ({
                ...(e.menuExtraId         ? { menuExtraId:         e.menuExtraId         } : {}),
                ...(e.modificadorOpcionId ? { modificadorOpcionId: e.modificadorOpcionId } : {}),
                nombre: e.nombre,
                precio: e.precio,
              })),
            },
          })),
        },
      },
      select: { id: true, folio: true },
    });

    return NextResponse.json({ pedidoId: pedido.id, folio: pedido.folio }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[tienda/pedido] Error:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
