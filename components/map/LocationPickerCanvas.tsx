/**
 * @file LocationPicker Map Canvas - Client-only MapLibre GL surface for clicking or dragging a seller's public marker pin.
 */

"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { MapPin } from "lucide-react";
import Map, {
  Marker,
  NavigationControl,
  type MapLayerMouseEvent,
  type MarkerDragEvent,
} from "react-map-gl/maplibre";
import {
  DEFAULT_MAP_CENTER,
  INDONESIA_COORDINATE_BOUNDS,
  MAP_ZOOM_LIMITS,
  MAP_STYLE,
} from "@/constants/map";
import { ensureMapLibreWorker } from "@/lib/maplibreWorker";
import type { GeoCoordinates } from "@/types/map";

ensureMapLibreWorker();

export interface LocationPickerCanvasProps {
  readonly value: GeoCoordinates;
  readonly onChange: (coords: GeoCoordinates) => void;
}

export default function LocationPickerCanvas({
  value,
  onChange,
}: LocationPickerCanvasProps) {
  function handleMapClick(event: MapLayerMouseEvent): void {
    onChange({
      lng: Number(event.lngLat.lng.toFixed(6)),
      lat: Number(event.lngLat.lat.toFixed(6)),
    });
  }

  function handleMarkerDragEnd(event: MarkerDragEvent): void {
    onChange({
      lng: Number(event.lngLat.lng.toFixed(6)),
      lat: Number(event.lngLat.lat.toFixed(6)),
    });
  }

  return (
    <Map
      initialViewState={{
        longitude: value.lng,
        latitude: value.lat,
        zoom: DEFAULT_MAP_CENTER.zoom,
      }}
      minZoom={MAP_ZOOM_LIMITS.min}
      maxZoom={MAP_ZOOM_LIMITS.max}
      maxBounds={[
        INDONESIA_COORDINATE_BOUNDS.minLng,
        INDONESIA_COORDINATE_BOUNDS.minLat,
        INDONESIA_COORDINATE_BOUNDS.maxLng,
        INDONESIA_COORDINATE_BOUNDS.maxLat,
      ]}
      renderWorldCopies={false}
      dragRotate={false}
      pitchWithRotate={false}
      touchPitch={false}
      fadeDuration={0}
      mapStyle={MAP_STYLE}
      onClick={handleMapClick}
      style={{ width: "100%", height: "100%" }}
    >
      <NavigationControl position="top-right" showCompass={false} />
      <Marker
        longitude={value.lng}
        latitude={value.lat}
        anchor="bottom"
        draggable
        onDragEnd={handleMarkerDragEnd}
      >
        <div
          aria-label="Pin lokasi penjual"
          className="flex flex-col items-center cursor-grab active:cursor-grabbing"
        >
          <span className="size-9 rounded-full bg-[#014F2F] text-[#FEFEFE] border-2 border-white shadow-lg inline-flex items-center justify-center">
            <MapPin size={18} aria-hidden="true" />
          </span>
        </div>
      </Marker>
    </Map>
  );
}
