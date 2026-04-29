import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { generateSlug } from "@/lib/utils/slug";

export async function GET() {
  try {
    const user = await requireUser();
    const restaurants = await prisma.restaurant.findMany({
      where: { ownerId: user.id, isActive: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(restaurants);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();

    const { name, phone, address, currency, welcomeMessage } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: "El nombre es requerido" }, { status: 400 });
    }

    // Generate unique slug
    let slug = generateSlug(name);
    const existing = await prisma.restaurant.findUnique({ where: { slug } });
    if (existing) {
      slug = `${slug}-${Date.now().toString(36)}`;
    }

    const restaurant = await prisma.restaurant.create({
      data: {
        ownerId: user.id,
        name: name.trim(),
        slug,
        phone: phone || null,
        address: address || null,
        currency: currency || "CRC",
        welcomeMessage: welcomeMessage || null,
      },
    });

    return NextResponse.json(restaurant, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al crear restaurante" }, { status: 500 });
  }
}
