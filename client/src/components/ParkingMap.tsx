import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { ParkingLot } from '../types';

interface Props {
  lots: ParkingLot[];
  selectedLotId: number | null;
  onSelectLot: (lot: ParkingLot) => void;
  center?: [number, number];
}

const DEFAULT_CENTER: [number, number] = [28.6289, 77.221];

const ParkingMap: React.FC<Props> = ({ lots, selectedLotId, onSelectLot, center }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectLot);
  const initialCenterRef = useRef(center);

  useEffect(() => {
    onSelectRef.current = onSelectLot;
  }, [onSelectLot]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: initialCenterRef.current || DEFAULT_CENTER,
      zoom: 14,
      zoomControl: false,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: 'topright' }).addTo(map);

    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    lots.forEach((lot) => {
      const isSelected = lot.id === selectedLotId;
      const avail = lot.availableSlots ?? 0;
      const isLow = avail > 0 && avail <= 3;

      const bg = isSelected ? '#0A0B0D' : isLow ? '#FEF3C7' : '#FFFFFF';
      const fg = isSelected ? '#FAF9F6' : isLow ? '#92400E' : '#0A0B0D';
      const codeBg = isSelected ? '#E5A910' : isLow ? '#D97706' : '#0A0B0D';
      const codeFg = isSelected ? '#0A0B0D' : '#FAF9F6';
      const border = isSelected
        ? '1.5px solid #E5A910'
        : isLow
        ? '1px solid rgba(217,119,6,0.35)'
        : '1px solid rgba(10,11,13,0.12)';
      const shadow = isSelected
        ? '0 14px 30px -8px rgba(10,11,13,0.45)'
        : '0 8px 20px -8px rgba(10,11,13,0.22)';

      const icon = L.divIcon({
        className: 'parkit-pin',
        iconSize: [142, 34],
        iconAnchor: [71, 17],
        html: `<div style="display:inline-flex;align-items:center;gap:7px;padding:4px 10px 4px 5px;border-radius:999px;background:${bg};color:${fg};border:${border};font-family:'JetBrains Mono',monospace;font-size:10.5px;font-weight:600;white-space:nowrap;box-shadow:${shadow};cursor:pointer;transition:transform 200ms cubic-bezier(0.32,0.72,0,1);">
          <span style="display:inline-flex;align-items:center;justify-content:center;padding:2px 7px;border-radius:999px;background:${codeBg};color:${codeFg};font-size:10px;font-weight:700;line-height:1.2">${lot.code || 'P1'}</span>
          <span>₹${lot.pricePerHour} · ${avail} free</span>
        </div>`,
      });

      const marker = L.marker([lot.latitude, lot.longitude], { icon, zIndexOffset: isSelected ? 500 : 10 });
      marker.on('click', () => onSelectRef.current(lot));
      marker.addTo(layer);
    });

    const selected = lots.find((l) => l.id === selectedLotId);
    if (selected) {
      map.flyTo([selected.latitude, selected.longitude], Math.max(map.getZoom(), 14), { duration: 0.45 });
    } else if (lots.length > 0) {
      const bounds = L.latLngBounds(lots.map((l) => [l.latitude, l.longitude] as [number, number]));
      map.fitBounds(bounds, { padding: [60, 60], maxZoom: 14 });
    }
  }, [lots, selectedLotId]);

  return <div ref={containerRef} className="parkit-map w-full h-full min-h-[420px] z-0" />;
};

export default ParkingMap;
