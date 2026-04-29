import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { encrypt, decrypt } from "@/lib/utils/crypto";
import { N8nApiClient } from "@/lib/n8n/n8n-api";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const connection = await prisma.n8nConnection.findUnique({
      where: { restaurantId },
    });

    if (!connection) {
      return NextResponse.json(null);
    }

    // Don't send the API key back
    return NextResponse.json({
      baseUrl: connection.baseUrl,
      hasApiKey: true,
      n8nWorkflowId: connection.n8nWorkflowId,
    });
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { baseUrl, apiKey } = body;

    if (!baseUrl || !apiKey) {
      return NextResponse.json(
        { error: "URL y API Key son requeridos" },
        { status: 400 }
      );
    }

    const encryptedKey = encrypt(apiKey);

    const connection = await prisma.n8nConnection.upsert({
      where: { restaurantId },
      create: {
        restaurantId,
        baseUrl,
        apiKey: encryptedKey,
      },
      update: {
        baseUrl,
        apiKey: encryptedKey,
      },
    });

    return NextResponse.json({
      baseUrl: connection.baseUrl,
      hasApiKey: true,
      n8nWorkflowId: connection.n8nWorkflowId,
    });
  } catch (error) {
    console.error("Error saving n8n connection:", error);
    return NextResponse.json(
      { error: "Error al guardar conexión" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest, { params }: Params) {
  // Test connection
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { baseUrl, apiKey } = body;

    const client = new N8nApiClient(baseUrl, apiKey);
    const ok = await client.testConnection();

    return NextResponse.json({ connected: ok });
  } catch {
    return NextResponse.json({ connected: false });
  }
}
