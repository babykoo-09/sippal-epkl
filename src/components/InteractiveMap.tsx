import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface InteractiveMapProps {
  idukaLat: number;
  idukaLng: number;
  idukaName: string;
  radiusMeter: number;
  userLat?: number | null;
  userLng?: number | null;
  onSelectPoint?: (lat: number, lng: number) => void;
}

export function InteractiveMap({
  idukaLat,
  idukaLng,
  idukaName,
  radiusMeter,
  userLat,
  userLng,
  onSelectPoint,
}: InteractiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [idukaLat, idukaLng],
      zoom: 16,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    if (onSelectPoint) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onSelectPoint(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // IDUKA Pin (Azul Rio)
    const idukaPin = L.circleMarker([idukaLat, idukaLng], {
      radius: 9,
      color: '#1D3E5B',
      weight: 3,
      fillColor: '#4682B4',
      fillOpacity: 1,
    });
    idukaPin.bindPopup(`<strong>${idukaName}</strong><br/>Radius Geofence: ${radiusMeter} m`);
    idukaPin.addTo(group);

    // Geofence Radius Circle
    L.circle([idukaLat, idukaLng], {
      radius: Math.max(10, radiusMeter),
      color: '#4682B4',
      weight: 2,
      fillColor: '#4682B4',
      fillOpacity: 0.16,
    }).addTo(group);

    // User GPS Marker (Verde Floresta)
    if (typeof userLat === 'number' && typeof userLng === 'number') {
      const userPin = L.circleMarker([userLat, userLng], {
        radius: 8,
        color: '#196B19',
        weight: 3,
        fillColor: '#228B22',
        fillOpacity: 1,
      });
      userPin.bindPopup('Posisi GPS Anda Saat Ini');
      userPin.addTo(group);

      const bounds = L.latLngBounds([
        [idukaLat, idukaLng],
        [userLat, userLng],
      ]);
      map.fitBounds(bounds.pad(0.35), { maxZoom: 17 });
    } else {
      map.setView([idukaLat, idukaLng], 16);
    }
  }, [idukaLat, idukaLng, idukaName, radiusMeter, userLat, userLng]);

  return (
    <div className="w-full h-72 sm:h-80 rounded-lg overflow-hidden border border-[#DCE2D8] relative z-0">
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
