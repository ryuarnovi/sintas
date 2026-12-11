/**
 * @file SellerMiniMapInner Component - Read-only MapLibre canvas displaying a single seller location pin.
 */

"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import Map, { Marker, NavigationControl } from "react-map-gl/maplibre";
import { SellerMarkerPin } from "@/components/map/SellerMarkerPin";
import { MAP_STYLE } from "@/constants/map";
import { ensureMapLibreWorker } from "@/lib/maplibreWorker";
import type { Grade } from "@/types/domain";
import type { GeoCoordinates } from "@/types/map";

ensureMapLibreWorker();

export interface SellerMiniMapInnerProps {
  readonly coordinates: GeoCoordinates;
  readonly sellerName: string;
  readonly grade: Grade;
}

export default function SellerMiniMapInner({
  coordinates,
  sellerName,
  grade,
}: SellerMiniMapInnerProps) {
  return (
    <Map
      initialViewState={{
        longitude: coordinates.lng,
        latitude: coordinates.lat,
        zoom: 13.5,
      }}
      mapStyle={MAP_STYLE}
      scrollZoom={false}
      dragRotate={false}
      pitchWithRotate={false}
      fadeDuration={0}
      style={{ width: "100%", height: "100%" }}
    >
      <NavigationControl position="top-right" showCompass={false} />
      <Marker longitude={coordinates.lng} latitude={coordinates.lat} anchor="center">
        <SellerMarkerPin
          grade={grade}
          activeLotCount={1}
          isSelected
          sellerName={sellerName}
        />
      </Marker>
    </Map>
  );
}
