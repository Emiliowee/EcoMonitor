import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, X, Crosshair, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  NAVOJOA_BOUNDS,
  isInsideNavojoa,
  isValidNavojoaCP,
  NAVOJOA_COLONIAS,
  type Colonia,
} from "@/lib/navojoa";

export type MapPickerResult = {
  lat: number;
  lng: number;
  suggestedCP?: string;
  suggestedColonia?: Colonia;
  suggestedCalle?: string;
};

type NominatimResponse = {
  address?: {
    road?: string;
    pedestrian?: string;
    residential?: string;
    neighbourhood?: string;
    suburb?: string;
    quarter?: string;
    city_district?: string;
    city?: string;
    town?: string;
    village?: string;
    postcode?: string;
    state?: string;
  };
};

function matchColonia(nominatim: NominatimResponse, cp?: string): Colonia | undefined {
  const candidates = [
    nominatim.address?.neighbourhood,
    nominatim.address?.suburb,
    nominatim.address?.quarter,
    nominatim.address?.residential,
    nominatim.address?.city_district,
  ].filter(Boolean) as string[];

  const pool = cp ? NAVOJOA_COLONIAS.filter((c) => c.cp === cp) : NAVOJOA_COLONIAS;

  for (const candidate of candidates) {
    const normalized = candidate
      .toLowerCase()
      .replace(/colonia\s+|col\.\s+|fracc\.\s+/i, "")
      .trim();
    const hit = pool.find(
      (c) =>
        c.nombre.toLowerCase() === normalized ||
        c.nombre.toLowerCase().includes(normalized) ||
        normalized.includes(c.nombre.toLowerCase()),
    );
    if (hit) return hit;
  }
  return undefined;
}

type Props = {
  open: boolean;
  onClose: () => void;
  onConfirm: (result: MapPickerResult) => void;
  initial?: { lat: number; lng: number } | null;
};

export function MapPicker({ open, onClose, onConfirm, initial }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<unknown>(null);
  const markerRef = useRef<unknown>(null);
  // Capture `initial` in a ref so the map-bootstrap effect only cares about
  // whether the drawer is open — it should not rebuild when the parent
  // re-renders with a new `initial` object reference.
  const initialRef = useRef(initial);
  initialRef.current = initial;
  const [selected, setSelected] = useState<{ lat: number; lng: number } | null>(initial ?? null);
  const [loading, setLoading] = useState(false);
  const [geocoded, setGeocoded] = useState<MapPickerResult | null>(null);
  const [outsideBounds, setOutsideBounds] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (!open || !containerRef.current) return;
    let cancelled = false;

    (async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");
      if (cancelled || !containerRef.current) return;

      const initialAtOpen = initialRef.current;
      const start = initialAtOpen ?? {
        lat: NAVOJOA_BOUNDS.centerLat,
        lng: NAVOJOA_BOUNDS.centerLng,
      };

      const bounds = L.latLngBounds(
        [NAVOJOA_BOUNDS.minLat, NAVOJOA_BOUNDS.minLng],
        [NAVOJOA_BOUNDS.maxLat, NAVOJOA_BOUNDS.maxLng],
      );

      const map = L.map(containerRef.current, {
        center: [start.lat, start.lng],
        zoom: 14,
        minZoom: 12,
        maxBounds: bounds,
        maxBoundsViscosity: 1.0,
        zoomControl: true,
        attributionControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
        maxZoom: 19,
      }).addTo(map);

      const icon = L.divIcon({
        className: "",
        html: `<div style="background:#22c55e;width:22px;height:22px;border-radius:50%;border:3px solid white;box-shadow:0 2px 10px rgba(0,0,0,0.35);"></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      if (initialAtOpen) {
        const m = L.marker([initialAtOpen.lat, initialAtOpen.lng], { icon }).addTo(map);
        markerRef.current = m;
      }

      map.on("click", (e: { latlng: { lat: number; lng: number } }) => {
        const { lat, lng } = e.latlng;
        if (!isInsideNavojoa(lat, lng)) {
          setOutsideBounds(true);
          return;
        }
        setOutsideBounds(false);
        setSelected({ lat, lng });

        if (markerRef.current) {
          (markerRef.current as { setLatLng: (ll: [number, number]) => void }).setLatLng([
            lat,
            lng,
          ]);
        } else {
          markerRef.current = L.marker([lat, lng], { icon }).addTo(map);
        }
      });

      mapRef.current = map;
    })();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        (mapRef.current as { remove: () => void }).remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
    // `initial` is intentionally read from a ref; re-running this effect on
    // parent re-renders would tear down and rebuild the map unnecessarily.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!selected) {
      setGeocoded(null);
      return;
    }
    let cancelled = false;
    setLoading(true);

    const timer = setTimeout(async () => {
      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${selected.lat}&lon=${selected.lng}&accept-language=es&zoom=18`;
        const res = await fetch(url, {
          headers: { "Accept-Language": "es" },
        });
        if (!res.ok) throw new Error("geocode failed");
        const data: NominatimResponse = await res.json();
        if (cancelled) return;

        const cp =
          data.address?.postcode && isValidNavojoaCP(data.address.postcode)
            ? data.address.postcode
            : undefined;
        const colonia = matchColonia(data, cp);
        const calle = data.address?.road ?? data.address?.pedestrian ?? data.address?.residential;

        setGeocoded({
          lat: selected.lat,
          lng: selected.lng,
          suggestedCP: cp,
          suggestedColonia: colonia,
          suggestedCalle: calle,
        });
      } catch {
        if (!cancelled) {
          setGeocoded({ lat: selected.lat, lng: selected.lng });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 600);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selected]);

  const centerOnMe = () => {
    if (!navigator.geolocation || !mapRef.current) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLocating(false);
        if (!isInsideNavojoa(lat, lng)) {
          setOutsideBounds(true);
          return;
        }
        (mapRef.current as { setView: (ll: [number, number], z: number) => void }).setView(
          [lat, lng],
          17,
        );
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-background">
      <header className="flex items-center justify-between border-b border-border bg-background px-4 py-3">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-primary" />
          <div>
            <h2 className="text-base font-semibold leading-none">Toca el tiradero en el mapa</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Navojoa, Sonora · mapa restringido a la ciudad
            </p>
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-5 w-5" />
        </Button>
      </header>

      <div className="relative flex-1">
        <div ref={containerRef} className="absolute inset-0" />
        <div className="pointer-events-none absolute inset-0 flex items-start justify-center pt-4">
          {!selected && (
            <div className="pointer-events-auto rounded-full bg-background/95 px-4 py-2 text-xs font-medium shadow-md backdrop-blur">
              Toca el mapa para marcar el punto exacto del tiradero
            </div>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={centerOnMe}
          disabled={locating}
          className="absolute right-3 top-3 bg-background/95 shadow-md backdrop-blur"
        >
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Crosshair className="h-4 w-4" />
          )}
          <span className="ml-1 hidden sm:inline">Mi ubicación</span>
        </Button>
      </div>

      <footer className="border-t border-border bg-background p-4">
        {outsideBounds && (
          <p className="mb-3 rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
            Ese punto está fuera de Navojoa. Solo se aceptan reportes dentro de la ciudad.
          </p>
        )}
        {!selected && !outsideBounds && (
          <p className="text-xs text-muted-foreground">Aún no has seleccionado un punto.</p>
        )}
        {selected && (
          <div className="space-y-3">
            <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0 flex-1 text-sm">
                {loading ? (
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Identificando la calle...
                  </span>
                ) : geocoded ? (
                  <>
                    {geocoded.suggestedCalle && (
                      <p className="truncate font-medium text-foreground">
                        {geocoded.suggestedCalle}
                      </p>
                    )}
                    <p className="truncate text-xs text-muted-foreground">
                      {geocoded.suggestedColonia?.nombre ?? "Colonia sin identificar"}
                      {geocoded.suggestedCP && ` · CP ${geocoded.suggestedCP}`}
                    </p>
                  </>
                ) : null}
              </div>
            </div>

            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose} className="flex-1">
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={() => geocoded && onConfirm(geocoded)}
                disabled={!geocoded || loading}
                className="flex-1 bg-primary text-primary-foreground"
              >
                <Check className="mr-1 h-4 w-4" /> Usar este punto
              </Button>
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}
