import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; facturaId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, facturaId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const factura = await prisma.facturaCompra.findFirst({
      where: { id: facturaId, restaurantId, deletedAt: null },
      include: {
        proveedor: {
          select: {
            id: true, nombre: true, telefono: true, email: true, diasCredito: true,
          },
        },
        items: {
          include: {
            producto: {
              select: {
                id: true, nombre: true, unidad: true,
                unidadCompra: true, unidadReceta: true, factorConversion: true,
                costoUltimo: true, categoria: true,
              },
            },
          },
          orderBy: { id: "asc" },
        },
      },
    });

    if (!factura) {
      return NextResponse.json({ error: "No encontrada" }, { status: 404 });
    }

    // ── Para cada ítem, buscar el precio de la compra anterior del mismo producto ──
    const preciosAnteriores = await Promise.all(
      factura.items.map(async (item) => {
        const prev = await prisma.facturaCompraItem.findFirst({
          where: {
            productoId: item.productoId,
            factura: {
              restaurantId,
              id:        { not: facturaId },
              deletedAt: null,
            },
          },
          orderBy: { factura: { fecha: "desc" } },
          select:  { precioUnit: true, factura: { select: { fecha: true } } },
        });
        return {
          productoId:    item.productoId,
          precioAnterior: prev ? Number(prev.precioUnit) : null,
          fechaAnterior:  prev?.factura?.fecha ?? null,
        };
      })
    );

    const itemsConHistorial = factura.items.map((item) => {
      const hist = preciosAnteriores.find((p) => p.productoId === item.productoId);
      return {
        ...item,
        precioAnterior: hist?.precioAnterior ?? null,
        fechaAnterior:  hist?.fechaAnterior  ?? null,
      };
    });

    return NextResponse.json({ ...factura, items: itemsConHistorial });
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, facturaId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { estado, notas, folio, metodoPago, comprobante } = body;

    const factura = await prisma.facturaCompra.update({
      where: { id: facturaId },
      data: {
        ...(estado      !== undefined && { estado      }),
        ...(notas       !== undefined && { notas       }),
        ...(folio       !== undefined && { folio       }),
        ...(metodoPago  !== undefined && { metodoPago  }),
        ...(comprobante !== undefined && { comprobante }),
      },
      include: {
        proveedor: {
          select: {
            id: true, nombre: true, telefono: true, email: true, diasCredito: true,
          },
        },
        items: {
          include: {
            producto: {
              select: {
                id: true, nombre: true, unidad: true,
                unidadCompra: true, unidadReceta: true, factorConversion: true,
                costoUltimo: true, categoria: true,
              },
            },
          },
          orderBy: { id: "asc" },
        },
      },
    });

    return NextResponse.json(factura);
  } catch {
    return NextResponse.json({ error: "Error al actualizar" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, facturaId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    await prisma.facturaCompra.update({
      where: { id: facturaId },
      data: { deletedAt: new Date() },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al eliminar" }, { status: 500 });
  }
}
