import { useEffect } from 'react';
import L from 'leaflet';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import { LocateFixed } from 'lucide-react';
import { BENGALURU_PRESETS } from '../../constants/domain.js';

const pickerIcon = L.divIcon({
  className: 'foodloop-pin-wrapper',
  html: `<div style="width:28px;height:28px;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg);background:#15803d;border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.35);"></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 28]
});

function ClickHandler({ onChange }) {
  useMapEvents({
    click(e) {
      onChange({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6))
      });
    }
  });
  return null;
}

function SyncCenter({ center }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom(), { animate: true });
  }, [center, map]);
  return null;
}

export default function LocationPickerMap({
  lat = 12.9716,
  lng = 77.5946,
  onChange,
  heightClass = 'h-64'
}) {
  const safeLat = Number.isFinite(Number(lat)) ? Number(lat) : 12.9716;
  const safeLng = Number.isFinite(Number(lng)) ? Number(lng) : 77.5946;

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6))
        });
      },
      () => {
        // Fallback silently if permission denied
      }
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {BENGALURU_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => onChange({ lat: preset.lat, lng: preset.lng })}
              className="px-2.5 py-1 rounded-lg text-xs font-medium bg-forest-50 text-forest-800 border border-forest-200 hover:bg-forest-100"
            >
              {preset.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleUseMyLocation}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
        >
          <LocateFixed className="w-3.5 h-3.5 text-forest-700" />
          Use GPS
        </button>
      </div>

      <div
        className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-300`}
      >
        <MapContainer
          center={[safeLat, safeLng]}
          zoom={13}
          scrollWheelZoom={true}
          className="w-full h-full"
        >
          <SyncCenter center={[safeLat, safeLng]} />
          <ClickHandler onChange={onChange} />
          <TileLayer
            attribution='&copy; OpenStreetMap'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={[safeLat, safeLng]} icon={pickerIcon} />
        </MapContainer>
      </div>

      <p className="text-xs text-slate-500">
        Click anywhere on the map to adjust coordinates: Latitude{' '}
        <span className="font-mono font-semibold text-slate-700">{safeLat}</span>, Longitude{' '}
        <span className="font-mono font-semibold text-slate-700">{safeLng}</span>
      </p>
    </div>
  );
}
