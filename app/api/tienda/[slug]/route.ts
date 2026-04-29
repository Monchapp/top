import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const restaurant = await prisma.restaurant.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      logoUrl: true,
      currency: true,
      tiendaConfig: true,
      categories: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
          description: true,
          sortOrder: true,
          items: {
            where: { isActive: true },
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              name: true,
              description: true,
              price: true,
              imageUrl: true,
              tags: {
                orderBy: { tag: { orden: "asc" } },
                select: {
                  tagId: true,
                  tag: {
                    select: {
                      id: true,
                      nombre: true,
                      emoji: true,
                      color: true,
                      orden: true,
                    },
                  },
                },
              },
              itemExtras: {
                select: {
                  menuExtra: {
                    select: {
                      id: true,
                      name: true,
                      price: true,
                      isActive: true,
                    },
                  },
                },
              },
              modificadorGrupos: {
                orderBy: { sortOrder: "asc" },
                select: {
                  sortOrder: true,
                  grupo: {
                    select: {
                      id: true,
                      nombre: true,
                      descripcion: true,
                      minSelects: true,
                      maxSelects: true,
                      isActive: true,
                      opciones: {
                        where: { isActive: true },
                        orderBy: { sortOrder: "asc" },
                        select: { id: true, nombre: true, precio: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!restaurant) {
    return NextResponse.json({ error: "Restaurante no encontrado" }, { status: 404 });
  }

  if (!restaurant.tiendaConfig?.enabled) {
    return NextResponse.json({
      closed: true,
      restaurant: { name: restaurant.name, logoUrl: restaurant.logoUrl },
    });
  }

  // Flatten extras
  const categories = restaurant.categories.map((cat) => ({
    ...cat,
    items: cat.items.map((item) => ({
      ...item,
      price: Number(item.price),
      tags: item.tags ?? [],
      extras: item.itemExtras
        .map((ie) => ie.menuExtra)
        .filter((e) => e.isActive)
        .map((e) => ({ ...e, price: Number(e.price) })),
      itemExtras: undefined,
      modificadorGrupos: item.modificadorGrupos
        .filter((ig) => ig.grupo.isActive)
        .map((ig) => ({
          id: ig.grupo.id,
          nombre: ig.grupo.nombre,
          descripcion: ig.grupo.descripcion,
          minSelects: ig.grupo.minSelects,
          maxSelects: ig.grupo.maxSelects,
          opciones: ig.grupo.opciones.map((o) => ({ ...o, precio: Number(o.precio) })),
        })),
    })),
  }));

  return NextResponse.json({
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      logoUrl: restaurant.logoUrl,
      currency: restaurant.currency,
    },
    tiendaConfig: restaurant.tiendaConfig,
    categories,
  });
}
