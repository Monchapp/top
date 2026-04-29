import { notFound } from "next/navigation";
import TiendaCliente from "./TiendaCliente";

interface TiendaData {
  restaurant: { id: string; name: string; logoUrl: string | null; currency: string };
  tiendaConfig: {
    enabled: boolean;
    colorPrimario: string;
    mensajeBienvenida: string | null;
    aceptaDelivery: boolean;
    aceptaTogo: boolean;
  };
  categories: {
    id: string;
    name: string;
    description: string | null;
    items: {
      id: string;
      name: string;
      description: string | null;
      price: number;
      imageUrl: string | null;
      extras: { id: string; name: string; price: number }[];
    }[];
  }[];
}

async function getTiendaData(slug: string): Promise<TiendaData | null> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const res = await fetch(`${base}/api/tienda/${slug}`, { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

export default async function TiendaPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getTiendaData(slug);
  if (!data) notFound();

  // Store is disabled — show friendly closed screen
  if ((data as { closed?: boolean }).closed) {
    const { restaurant } = data as unknown as { restaurant: { name: string; logoUrl: string | null } };
    return (
      <div className="tienda-publica min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-5 p-8 text-center">
        {restaurant.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={restaurant.logoUrl} alt="" className="w-16 h-16 rounded-full object-cover" />
        )}
        <h1 className="text-2xl font-bold text-gray-900">{restaurant.name}</h1>
        <div className="bg-white border border-gray-200 rounded-2xl px-8 py-6 space-y-2 max-w-sm">
          <p className="text-3xl">🔒</p>
          <p className="font-semibold text-gray-800">Tienda temporalmente cerrada</p>
          <p className="text-sm text-gray-500">
            En este momento no estamos recibiendo pedidos en línea.<br />
            Por favor intenta más tarde.
          </p>
        </div>
      </div>
    );
  }

  return <TiendaCliente slug={slug} data={data} />;
}
