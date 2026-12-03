import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

interface MapPreviewProps {
  latitude: number;
  longitude: number;
  name: string;
  isVisited?: boolean;
  interactive?: boolean;
  onChangeCoords?: (lat: number, lng: number) => void;
  heightClass?: string;
}

export const MapPreview: React.FC<MapPreviewProps> = ({
  latitude,
  longitude,
  name,
  isVisited = false,
  interactive = false,
  onChangeCoords,
  heightClass = 'h-44',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      const map = L.map(containerRef.current, {
        center: [latitude, longitude],
        zoom: 15,
        zoomControl: interactive,
        dragging: interactive,
        scrollWheelZoom: interactive,
        doubleClickZoom: interactive,
        attributionControl: true,
      });

      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OSM &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 19,
      }).addTo(map);

      const pinColor = isVisited ? '#16342b' : '#e85934';
      const markerIcon = L.divIcon({
        html: `
          <div class="w-8 h-10 flex flex-col items-center">
            <div class="w-7 h-7 rounded-full flex items-center justify-center shadow-lg border-2 border-white" style="background-color: ${pinColor}">
              <span class="w-2 h-2 rounded-full bg-white"></span>
            </div>
            <div class="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[7px]" style="border-t-color: ${pinColor}; margin-top: -2px;"></div>
          </div>
        `,
        className: 'preview-pin',
        iconSize: [32, 40],
        iconAnchor: [16, 36],
      });

      const marker = L.marker([latitude, longitude], {
        icon: markerIcon,
        draggable: interactive,
      }).addTo(map);

      if (name) {
        marker.bindTooltip(name, { direction: 'top', offset: [0, -32] });
      }

      if (interactive && onChangeCoords) {
        map.on('click', (e: L.LeafletMouseEvent) => {
          const { lat, lng } = e.latlng;
          marker.setLatLng([lat, lng]);
          onChangeCoords(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
        });

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onChangeCoords(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
        });
      }

      mapRef.current = map;
      markerRef.current = marker;

      setTimeout(() => {
        map.invalidateSize();
      }, 200);
      setTimeout(() => {
        map.invalidateSize();
      }, 360);
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
      mapRef.current.setView([latitude, longitude], mapRef.current.getZoom(), { animate: true });
    }
  }, [latitude, longitude]);

  return (
    <div className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-stone-200/80 shadow-soft-sm`}>
      <div ref={containerRef} className="w-full h-full z-10" />
      {interactive && (
        <div className="absolute top-2 left-2 z-20 bg-white/90 backdrop-blur-sm px-2.5 py-1 rounded-xl text-[10px] font-semibold text-stone-700 shadow-sm border border-stone-200 pointer-events-none">
          Click map or drag pin to set location
        </div>
      )}
    </div>
  );
};
