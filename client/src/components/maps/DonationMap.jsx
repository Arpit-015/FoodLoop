import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import { Clock, MapPin, Package } from 'lucide-react';
import { formatDeadlineCountdown } from '../../constants/domain.js';
import StatusBadge from '../common/StatusBadge.jsx';

function createPinIcon(color = '#15803d', isUser = false) {
  const html = isUser
    ? `<div style="width:18px;height:18px;border-radius:9999px;background:#0284c7;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`
    : `<div style="width:28px;height:28px;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg);background:${color};border:2.5px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;">
         <div style="width:8px;height:8px;border-radius:9999px;background:#fff;transform:rotate(45deg);"></div>
       </div>`;

  return L.divIcon({
    className: 'foodloop-pin-wrapper',
    html,
    iconSize: isUser ? [18, 18] : [28, 28],
    iconAnchor: isUser ? [9, 9] : [14, 28],
    popupAnchor: [0, isUser ? -10 : -28]
  });
}

const availableIcon = createPinIcon('#15803d');
const reservedIcon = createPinIcon('#d97706');
const userLocationIcon = createPinIcon('#0284c7', true);

function RecenterMap({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center && Number.isFinite(center[0]) && Number.isFinite(center[1])) {
      map.setView(center, map.getZoom(), { animate: true });
    }
  }, [center, map]);
  return null;
}

export default function DonationMap({
  donations = [],
  center = [12.9716, 77.5946],
  zoom = 12,
  radiusKm = null,
  showUserMarker = false,
  heightClass = 'h-[460px]'
}) {
  return (
    <div
      className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-forest-200 shadow-card bg-forest-50`}
    >
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom={true}
        className="w-full h-full"
      >
        <RecenterMap center={center} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {showUserMarker ? (
          <>
            <Marker position={center} icon={userLocationIcon}>
              <Popup>
                <div className="text-xs font-semibold text-slate-800">
                  Search Center ({center[0].toFixed(4)}, {center[1].toFixed(4)})
                </div>
              </Popup>
            </Marker>
            {radiusKm ? (
              <Circle
                center={center}
                radius={radiusKm * 1000}
                pathOptions={{
                  color: '#15803d',
                  fillColor: '#22c55e',
                  fillOpacity: 0.08,
                  weight: 1.5,
                  dashArray: '5, 6'
                }}
              />
            ) : null}
          </>
        ) : null}

        {donations.map((d) => {
          const coords = d.location?.coordinates;
          if (!Array.isArray(coords) || coords.length !== 2) return null;
          const position = [coords[1], coords[0]];
          const icon = d.status === 'available' ? availableIcon : reservedIcon;

          return (
            <Marker key={d._id} position={position} icon={icon}>
              <Popup minWidth={230}>
                <div className="space-y-2 py-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-bold text-slate-900 text-sm leading-snug">
                      {d.foodName}
                    </h4>
                    <StatusBadge status={d.status} />
                  </div>

                  <div className="text-xs text-slate-600 space-y-1">
                    <p className="flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-forest-700" />
                      <span>
                        <strong>{d.remainingQuantity}</strong> / {d.quantity} {d.unit} remaining
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      <span>{formatDeadlineCountdown(d.consumeBefore)}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-500" />
                      <span>{d.pickupAddress?.city || 'Bengaluru'}</span>
                    </p>
                  </div>

                  {d.matchScore?.eligible ? (
                    <div className="bg-forest-50 border border-forest-200 rounded-lg px-2 py-1 text-xs font-semibold text-forest-900">
                      Smart Match Score: {d.matchScore.totalScore}/100
                    </div>
                  ) : null}

                  <Link
                    to={`/donations/${d._id}`}
                    className="block text-center w-full py-1.5 rounded-lg bg-forest-800 text-white text-xs font-semibold hover:bg-forest-900"
                  >
                    View Details &amp; Claim
                  </Link>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
