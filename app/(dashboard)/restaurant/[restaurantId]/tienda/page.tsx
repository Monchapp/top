"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams } from "next/navigation";

interface TiendaConfig {
  enabled: boolean;
  colorPrimario: string;
  mensajeBienvenida: string | null;
  aceptaDelivery: boolean;
  aceptaTogo: boolean;
  lat: number | null;
  lng: number | null;
  radioDeliveryKm: number;
  modoOscuro: boolean;
}

// ── Haversine distance (km) ────────────────────────────────────────────────────
function haversine(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ── Mapa Leaflet ───────────────────────────────────────────────────────────────
function DeliveryMap({
  lat,
  lng,
  radio,
  bbox,
  onLocationChange,
}: {
  lat: number | null;
  lng: number | null;
  radio: number;
  bbox: [number, number, number, number] | null;
  onLocationChange: (lat: number, lng: number) => void;
}) {
  const mapRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const leafletRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapInstanceRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markerRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const circleRef = useRef<any>(null);

  // Default: San José, Costa Rica
  const defaultLat = lat ?? 9.9281;
  const defaultLng = lng ?? -84.0907;

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;

    // Load Leaflet CSS
    if (!document.getElementById("leaflet-css")) {
      const link = document.createElement("link");
      link.id = "leaflet-css";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }

    // Load Leaflet JS
    const script = document.createElement("script");
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.onload = () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const L = (window as any).L;
      leafletRef.current = L;

      const map = L.map(mapRef.current!).setView([defaultLat, defaultLng], lat ? 13 : 11);
      mapInstanceRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      // Custom icon
      const icon = L.divIcon({
        className: "",
        html: `<div style="background:#f97316;width:20px;height:20px;border-radius:50%;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.4)"></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });

      if (lat && lng) {
        markerRef.current = L.marker([lat, lng], { icon, draggable: true }).addTo(map);
        circleRef.current = L.circle([lat, lng], {
          radius: radio * 1000,
          color: "#f97316",
          fillColor: "#f97316",
          fillOpacity: 0.13,
          weight: 2.5,
          dashArray: "6 6",
        }).addTo(map);

        markerRef.current.on("dragend", () => {
          const pos = markerRef.current.getLatLng();
          circleRef.current.setLatLng(pos);
          onLocationChange(pos.lat, pos.lng);
        });
      }

      // Click to set location
      map.on("click", (e: { latlng: { lat: number; lng: number } }) => {
        const { lat: newLat, lng: newLng } = e.latlng;

        if (markerRef.current) {
          markerRef.current.setLatLng([newLat, newLng]);
          circleRef.current?.setLatLng([newLat, newLng]);
        } else {
          markerRef.current = L.marker([newLat, newLng], { icon, draggable: true }).addTo(map);
          circleRef.current = L.circle([newLat, newLng], {
            radius: radio * 1000,
            color: "#f97316",
            fillColor: "#f97316",
            fillOpacity: 0.13,
            weight: 2.5,
            dashArray: "6 6",
          }).addTo(map);

          markerRef.current.on("dragend", () => {
            const pos = markerRef.current.getLatLng();
            circleRef.current.setLatLng(pos);
            onLocationChange(pos.lat, pos.lng);
          });
        }

        onLocationChange(newLat, newLng);
      });
    };
    document.head.appendChild(script);

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
        circleRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update circle radius when radio changes and fit map to show full coverage
  useEffect(() => {
    if (circleRef.current && mapInstanceRef.current) {
      circleRef.current.setRadius(radio * 1000);
      mapInstanceRef.current.fitBounds(circleRef.current.getBounds(), { animate: true, padding: [20, 20] });
    }
  }, [radio]);

  // Pan map when lat/lng changes externally (e.g. geolocation or search)
  useEffect(() => {
    if (!mapInstanceRef.current || !lat || !lng) return;
    const L = leafletRef.current;
    if (!L) return;
    if (bbox) {
      // bbox: [south, north, west, east] from Nominatim
      mapInstanceRef.current.fitBounds([[bbox[0], bbox[2]], [bbox[1], bbox[3]]], { maxZoom: 16, animate: true });
    } else {
      mapInstanceRef.current.setView([lat, lng], 15);
    }
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
      circleRef.current?.setLatLng([lat, lng]);
    } else {
      const icon = L.divIcon({
        className: "",
        html: `<div style="background:#f97316;width:20px;height:20px;border-radius:50%;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.4)"></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });
      markerRef.current = L.marker([lat, lng], { icon, draggable: true }).addTo(mapInstanceRef.current);
      circleRef.current = L.circle([lat, lng], {
        radius: radio * 1000,
        color: "#f97316",
        fillColor: "#f97316",
        fillOpacity: 0.13,
        weight: 2.5,
        dashArray: "6 6",
      }).addTo(mapInstanceRef.current);
      markerRef.current.on("dragend", () => {
        const pos = markerRef.current.getLatLng();
        circleRef.current.setLatLng(pos);
        onLocationChange(pos.lat, pos.lng);
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng, bbox]);

  return (
    <div
      ref={mapRef}
      className="w-full rounded-xl overflow-hidden border border-border"
      style={{ height: 280 }}
    />
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

export default function TiendaConfigPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [slug, setSlug] = useState("");
  const [geoLoading, setGeoLoading] = useState(false);

  const [config, setConfig] = useState<TiendaConfig>({
    enabled: false,
    colorPrimario: "#f97316",
    mensajeBienvenida: "",
    aceptaDelivery: true,
    aceptaTogo: true,
    lat: null,
    lng: null,
    radioDeliveryKm: 5,
    modoOscuro: false,
  });

  const fetchData = useCallback(async () => {
    const [resConfig, resRestaurant] = await Promise.all([
      fetch(`/api/restaurants/${restaurantId}/tienda`),
      fetch(`/api/restaurants/${restaurantId}`),
    ]);
    const cfg: TiendaConfig = await resConfig.json();
    const rest = await resRestaurant.json();
    setConfig({ ...cfg, mensajeBienvenida: cfg.mensajeBienvenida ?? "" });
    setSlug(rest.slug ?? "");
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleSave = async () => {
    setSaving(true);
    await fetch(`/api/restaurants/${restaurantId}/tienda`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...config, mensajeBienvenida: config.mensajeBienvenida || null }),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const [locationQuery, setLocationQuery] = useState("");
  const [locationBbox, setLocationBbox] = useState<[number, number, number, number] | null>(null);
  const [locationResults, setLocationResults] = useState<{ display_name: string; lat: string; lon: string; boundingbox: string[] }[]>([]);
  const [locationSearching, setLocationSearching] = useState(false);
  const locationSearchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reverseGeocode = useCallback(async (lat: number, lng: number) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`,
        { headers: { "Accept-Language": "es" } }
      );
      const data = await res.json();
      if (data?.display_name) {
        const a = data.address ?? {};
        const parts = [
          a.neighbourhood || a.suburb || a.quarter,
          a.city || a.town || a.village || a.municipality,
          a.state || a.province,
          a.country,
        ].filter(Boolean);
        setLocationQuery(parts.join(", "));
      }
    } catch { /* silent */ }
  }, []);

  // On load: reverse geocode saved coordinates
  useEffect(() => {
    if (!loading && config.lat && config.lng && !locationQuery) {
      reverseGeocode(config.lat, config.lng);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  const searchLocation = useCallback(async (q: string) => {
    if (!q.trim()) { setLocationResults([]); return; }
    setLocationSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=5&addressdetails=1`,
        { headers: { "Accept-Language": "es" } }
      );
      const data = await res.json();
      setLocationResults(data);
    } catch {
      setLocationResults([]);
    } finally {
      setLocationSearching(false);
    }
  }, []);

  const handleLocationInput = (val: string) => {
    setLocationQuery(val);
    if (locationSearchTimeout.current) clearTimeout(locationSearchTimeout.current);
    locationSearchTimeout.current = setTimeout(() => searchLocation(val), 450);
  };

  const selectLocationResult = (result: { display_name: string; lat: string; lon: string; boundingbox: string[] }) => {
    const lat = parseFloat(result.lat);
    const lng = parseFloat(result.lon);
    setConfig((c) => ({ ...c, lat, lng }));
    setLocationQuery(result.display_name);
    setLocationResults([]);
    if (result.boundingbox?.length === 4) {
      setLocationBbox([
        parseFloat(result.boundingbox[0]), // south
        parseFloat(result.boundingbox[1]), // north
        parseFloat(result.boundingbox[2]), // west
        parseFloat(result.boundingbox[3]), // east
      ]);
    }
  };

  const detectLocation = () => {
    if (!navigator.geolocation) return;
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setConfig((c) => ({ ...c, lat: latitude, lng: longitude }));
        reverseGeocode(latitude, longitude);
        setGeoLoading(false);
      },
      () => setGeoLoading(false),
      { enableHighAccuracy: true }
    );
  };

  // Approx area from radius
  const areaSqKm = Math.PI * config.radioDeliveryKm ** 2;

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        <div className="skeleton-shimmer h-8 w-48 rounded-lg" />
        <div className="skeleton-shimmer h-40 w-full rounded-xl" />
      </div>
    );
  }

  const previewUrl = `/tienda/${slug}`;

  return (
    <div className="p-6 space-y-6 max-w-xl">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-foreground">Tienda Online</h2>
        <div className="flex items-center gap-2">
          {slug && config.enabled && (
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-lg border border-border text-foreground-muted text-sm hover:text-foreground transition-colors"
            >
              Ver tienda ↗
            </a>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-primary hover:opacity-90 disabled:opacity-50 text-primary-fg text-sm font-medium transition-opacity"
          >
            {saving ? "Guardando..." : saved ? "¡Guardado!" : "Guardar"}
          </button>
        </div>
      </div>

      {/* Status */}
      <div className="p-4 rounded-xl bg-surface-raised border border-border space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-foreground">Activar tienda</p>
            <p className="text-xs text-foreground-subtle mt-0.5">
              Permite que los clientes hagan pedidos en línea
            </p>
          </div>
          <button
            onClick={() => setConfig((c) => ({ ...c, enabled: !c.enabled }))}
            className={`relative w-11 h-6 rounded-full transition-colors ${
              config.enabled ? "bg-primary" : "bg-surface-subtle"
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                config.enabled ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {slug && (
          <div>
            <p className="text-xs text-foreground-subtle mb-1">URL de tu tienda</p>
            <code className="text-xs text-foreground-muted bg-surface px-2 py-1 rounded">
              {typeof window !== "undefined" ? window.location.origin : ""}{previewUrl}
            </code>
          </div>
        )}
      </div>

      {/* Appearance */}
      <div className="p-4 rounded-xl bg-surface-raised border border-border space-y-4">
        <p className="text-sm font-semibold text-foreground">Apariencia</p>
        <div>
          <label className="block text-xs text-foreground-subtle mb-1.5">Color principal</label>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={config.colorPrimario}
              onChange={(e) => setConfig((c) => ({ ...c, colorPrimario: e.target.value }))}
              className="w-10 h-10 rounded-lg border border-border cursor-pointer bg-transparent"
            />
            <input
              type="text"
              value={config.colorPrimario}
              onChange={(e) => setConfig((c) => ({ ...c, colorPrimario: e.target.value }))}
              className="flex-1 px-3 py-2 rounded-lg bg-surface border border-border text-foreground text-sm outline-none focus:border-primary font-mono"
              placeholder="#f97316"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs text-foreground-subtle mb-1.5">Mensaje de bienvenida</label>
          <textarea
            value={config.mensajeBienvenida ?? ""}
            onChange={(e) => setConfig((c) => ({ ...c, mensajeBienvenida: e.target.value }))}
            rows={2}
            placeholder="Ej: Bienvenido a nuestro menú en línea 🍣"
            className="w-full px-3 py-2.5 rounded-lg bg-surface border border-border text-foreground text-sm outline-none focus:border-primary placeholder:text-foreground-subtle resize-none"
          />
        </div>

        {/* Modo oscuro */}
        <div className="flex items-center justify-between pt-1">
          <div>
            <p className="text-sm text-foreground">🌙 Modo oscuro</p>
            <p className="text-xs text-foreground-subtle mt-0.5">
              La tienda online se mostrará con fondo negro
            </p>
          </div>
          <button
            onClick={() => setConfig((c) => ({ ...c, modoOscuro: !c.modoOscuro }))}
            className={`relative w-11 h-6 rounded-full transition-colors ${
              config.modoOscuro ? "bg-primary" : "bg-surface-subtle"
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                config.modoOscuro ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Canales */}
      <div className="p-4 rounded-xl bg-surface-raised border border-border space-y-3">
        <p className="text-sm font-semibold text-foreground">Canales de pedido</p>
        <label className="flex items-center justify-between cursor-pointer">
          <div>
            <p className="text-sm text-foreground">🛵 Delivery</p>
            <p className="text-xs text-foreground-subtle">Pedidos con entrega a domicilio</p>
          </div>
          <button
            onClick={() => setConfig((c) => ({ ...c, aceptaDelivery: !c.aceptaDelivery }))}
            className={`relative w-11 h-6 rounded-full transition-colors ${
              config.aceptaDelivery ? "bg-primary" : "bg-surface-subtle"
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                config.aceptaDelivery ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </label>
        <label className="flex items-center justify-between cursor-pointer">
          <div>
            <p className="text-sm text-foreground">🥡 Para llevar</p>
            <p className="text-xs text-foreground-subtle">Pedidos para recoger en local</p>
          </div>
          <button
            onClick={() => setConfig((c) => ({ ...c, aceptaTogo: !c.aceptaTogo }))}
            className={`relative w-11 h-6 rounded-full transition-colors ${
              config.aceptaTogo ? "bg-primary" : "bg-surface-subtle"
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                config.aceptaTogo ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </label>
      </div>

      {/* Zona de delivery */}
      {config.aceptaDelivery && (
        <div className="p-4 rounded-xl bg-surface-raised border border-border space-y-4">
          <div>
            <p className="text-sm font-semibold text-foreground">📍 Zona de cobertura delivery</p>
            <p className="text-xs text-foreground-subtle mt-0.5">
              Marca la ubicación de tu local y el radio de entrega. Los clientes verán esta zona antes de ordenar.
            </p>
          </div>

          {/* Botón detectar + coords */}
          <div className="flex gap-2">
            <button
              onClick={detectLocation}
              disabled={geoLoading}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/10 border border-primary/20 text-primary text-sm hover:bg-primary/20 transition-colors disabled:opacity-50"
            >
              {geoLoading ? (
                <span className="animate-spin text-sm">↻</span>
              ) : (
                <span>📍</span>
              )}
              {geoLoading ? "Detectando..." : "Usar mi ubicación"}
            </button>
            {config.lat && config.lng && (
              <div className="flex-1 flex gap-2">
                <input
                  type="number"
                  value={config.lat.toFixed(6)}
                  onChange={(e) => setConfig((c) => ({ ...c, lat: parseFloat(e.target.value) || null }))}
                  className="w-1/2 px-2 py-1.5 rounded-lg bg-surface border border-border text-foreground text-xs font-mono outline-none focus:border-primary"
                  placeholder="Latitud"
                  step="0.000001"
                />
                <input
                  type="number"
                  value={config.lng.toFixed(6)}
                  onChange={(e) => setConfig((c) => ({ ...c, lng: parseFloat(e.target.value) || null }))}
                  className="w-1/2 px-2 py-1.5 rounded-lg bg-surface border border-border text-foreground text-xs font-mono outline-none focus:border-primary"
                  placeholder="Longitud"
                  step="0.000001"
                />
              </div>
            )}
          </div>

          {/* Buscador de ubicación */}
          <div className="relative">
            <label className="block text-xs text-foreground-subtle mb-1.5">
              Buscar ubicación por nombre
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3 text-foreground-subtle text-sm">🔍</span>
              <input
                type="text"
                value={locationQuery}
                onChange={(e) => handleLocationInput(e.target.value)}
                placeholder="Ej: San José, Escazú, Barrio Escalante..."
                className="w-full pl-9 pr-4 py-2 rounded-lg bg-surface border border-border text-foreground text-sm outline-none focus:border-primary placeholder:text-foreground-subtle"
              />
              {locationSearching && (
                <span className="absolute right-3 animate-spin text-foreground-subtle text-sm">↻</span>
              )}
            </div>
            {locationResults.length > 0 && (
              <ul className="absolute z-50 mt-1 w-full bg-surface-raised border border-border rounded-xl shadow-xl overflow-hidden">
                {locationResults.map((r, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => selectLocationResult(r)}
                      className="w-full text-left px-4 py-2.5 text-sm text-foreground hover:bg-surface transition-colors border-b border-border last:border-0"
                    >
                      {r.display_name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Mapa */}
          <div>
            <p className="text-xs text-foreground-subtle mb-2">
              {config.lat && config.lng
                ? "Arrastrá el pin o hacé clic en el mapa para cambiar la ubicación."
                : "Hacé clic en el mapa para marcar la ubicación de tu local."}
            </p>
            <DeliveryMap
              lat={config.lat}
              lng={config.lng}
              radio={config.radioDeliveryKm}
              bbox={locationBbox}
              onLocationChange={(lat, lng) => { setLocationBbox(null); setConfig((c) => ({ ...c, lat, lng })); reverseGeocode(lat, lng); }}
            />
          </div>

          {/* Radio slider */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs text-foreground-subtle">Radio de entrega</label>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-foreground">{config.radioDeliveryKm} km</span>
                <span className="text-xs text-foreground-subtle">
                  (~{areaSqKm.toFixed(0)} km²)
                </span>
              </div>
            </div>
            <input
              type="range"
              min={1}
              max={50}
              step={0.5}
              value={config.radioDeliveryKm}
              onChange={(e) => setConfig((c) => ({ ...c, radioDeliveryKm: parseFloat(e.target.value) }))}
              className="w-full accent-primary"
            />
            <div className="flex justify-between text-xs text-foreground-subtle mt-1">
              <span>1 km</span>
              <span>25 km</span>
              <span>50 km</span>
            </div>
          </div>

          {/* Chips de radio rápido */}
          <div className="flex gap-2 flex-wrap">
            {[2, 3, 5, 8, 10, 15, 20].map((km) => (
              <button
                key={km}
                onClick={() => setConfig((c) => ({ ...c, radioDeliveryKm: km }))}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                  config.radioDeliveryKm === km
                    ? "bg-primary/10 border-primary/30 text-primary"
                    : "bg-surface border-border text-foreground-muted hover:border-primary/30"
                }`}
              >
                {km} km
              </button>
            ))}
          </div>

          {!config.lat && (
            <p className="text-xs text-amber-400 bg-amber-900/20 border border-amber-700/30 rounded-lg px-3 py-2">
              ⚠️ Sin ubicación configurada. Los clientes no verán la zona de cobertura.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
