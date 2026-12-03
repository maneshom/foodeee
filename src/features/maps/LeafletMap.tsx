import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { SavedPlace } from '../../types';

interface LeafletMapProps {
  places: SavedPlace[];
  centerLat: number;
  centerLng: number;
  zoom?: number;
  userLat?: number | null;
  userLng?: number | null;
  selectedPlaceId?: string | null;
  fitBoundsTrigger?: number;
  onSelectPlace: (place: SavedPlace) => void;
  onOpenDetails: (place: SavedPlace) => void;
}

export const LeafletMap: React.FC<LeafletMapProps> = ({
  places,
  centerLat,
  centerLng,
  zoom = 13,
  userLat,
  userLng,
  selectedPlaceId,
  fitBoundsTrigger = 0,
  onSelectPlace,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);

  // 1. Initialize map instance
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [centerLat, centerLng],
        zoom,
        zoomControl: false,
      });

      L.control.zoom({ position: 'topright' }).addTo(map);

      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 19,
      }).addTo(map);

      const markersLayer = L.layerGroup().addTo(map);
      markersLayerRef.current = markersLayer;
      mapInstanceRef.current = map;

      setTimeout(() => {
        map.invalidateSize();
      }, 200);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // 2. Smoothly fly to center when coordinates or zoom change
  useEffect(() => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([centerLat, centerLng], zoom, {
        animate: true,
        duration: 0.85,
      });
      setTimeout(() => {
        mapInstanceRef.current?.invalidateSize();
      }, 250);
    }
  }, [centerLat, centerLng, zoom]);

  // 3. Fit all visible pins when requested
  useEffect(() => {
    if (!mapInstanceRef.current || fitBoundsTrigger === 0 || places.length === 0) return;
    const coords = places.map((p) => [p.restaurant.latitude, p.restaurant.longitude] as [number, number]);
    const bounds = L.latLngBounds(coords);
    if (bounds.isValid()) {
      mapInstanceRef.current.fitBounds(bounds, {
        padding: [48, 48],
        maxZoom: 13,
        animate: true,
      });
    }
  }, [fitBoundsTrigger]);

  // 4. Update User Location Pulse Marker
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    if (userLat && userLng) {
      const userHtml = `
        <div class="relative flex items-center justify-center">
          <div class="w-6 h-6 rounded-full bg-food-orange/30 user-location-pulse absolute"></div>
          <div class="w-3.5 h-3.5 rounded-full bg-food-orange border-2 border-white shadow-md relative z-10"></div>
        </div>
      `;
      const userIcon = L.divIcon({
        html: userHtml,
        className: 'user-pin-container',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      if (userMarkerRef.current) {
        userMarkerRef.current.setLatLng([userLat, userLng]);
      } else {
        userMarkerRef.current = L.marker([userLat, userLng], {
          icon: userIcon,
          zIndexOffset: 1000,
        }).addTo(mapInstanceRef.current);
        userMarkerRef.current.bindTooltip('Your active location', {
          direction: 'top',
          offset: [0, -10],
        });
      }
    } else if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }
  }, [userLat, userLng]);

  // 5. Update Restaurant Markers
  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;

    markersLayerRef.current.clearLayers();

    places.forEach((place) => {
      const isVisited = place.visitStatus === 'visited';
      const isSelected = place.id === selectedPlaceId;

      const pinColor = isVisited ? '#16342b' : '#e85934';
      const badgeIcon = isVisited
        ? `<svg class="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"/></svg>`
        : `<span class="w-2.5 h-2.5 rounded-full bg-white"></span>`;

      const halo = isSelected
        ? `<div class="absolute -inset-1.5 rounded-full bg-food-orange/25 animate-ping"></div>`
        : '';

      const markerHtml = `
        <div class="relative cursor-pointer transition-transform duration-200 ${
          isSelected ? 'scale-125' : 'hover:scale-110'
        }">
          ${halo}
          <div class="relative w-9 h-11 flex flex-col items-center">
            <div class="w-8 h-8 rounded-full flex items-center justify-center shadow-lg border-2 border-white" style="background-color: ${pinColor}">
              ${badgeIcon}
            </div>
            <div class="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[8px]" style="border-t-color: ${pinColor}; margin-top: -2px;"></div>
          </div>
          ${
            place.isFavorite
              ? `<div class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-white shadow flex items-center justify-center text-[10px]">❤️</div>`
              : ''
          }
        </div>
      `;

      const customIcon = L.divIcon({
        html: markerHtml,
        className: 'custom-food-marker',
        iconSize: [36, 44],
        iconAnchor: [18, 40],
        popupAnchor: [0, -36],
      });

      const marker = L.marker([place.restaurant.latitude, place.restaurant.longitude], {
        icon: customIcon,
        zIndexOffset: isSelected ? 600 : 100,
      });

      marker.bindTooltip(
        `<div style="font-weight:700;color:#16342b;">${place.restaurant.name}</div><div style="color:#6b7280;font-size:11px;">${place.restaurant.cuisine} • ${place.restaurant.city}</div>`,
        { direction: 'top', offset: [0, -38] }
      );

      marker.on('click', () => {
        onSelectPlace(place);
      });

      marker.addTo(markersLayerRef.current!);
    });
  }, [places, selectedPlaceId, onSelectPlace]);

  return (
    <div className="relative w-full h-full min-h-[380px] rounded-3xl overflow-hidden shadow-card border border-stone-200/80">
      <div ref={mapContainerRef} className="w-full h-full z-10" />

      {/* Map Legend Pill */}
      <div className="absolute top-3 left-3 z-20 bg-white/92 backdrop-blur-md px-3 py-1.5 rounded-full shadow-soft-sm border border-stone-200/70 text-[11px] flex items-center gap-3">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-food-orange inline-block" />
          <span className="font-bold text-stone-700">Want to Visit</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-forest-900 inline-block" />
          <span className="font-bold text-stone-700">Visited</span>
        </div>
      </div>
    </div>
  );
};
