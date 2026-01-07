"use client"

import { Map, AdvancedMarker, Pin, useMap, useMapsLibrary } from "@vis.gl/react-google-maps"
import { useEffect } from "react"

interface Friend {
  id: string
  name: string
  address: string
  color: string
  transportMode: "driving" | "transit"
  coordinates?: { lat: number; lng: number }
}

interface SearchResult {
  place_id: string
  name: string
  vicinity: string
  geometry: {
    location: { lat: number; lng: number }
  }
  rating?: number
  user_ratings_total?: number
}

interface MapViewProps {
  friends: Friend[]
  centerPoint?: { lat: number; lng: number }
  searchResults?: SearchResult[]
  selectedPlace?: SearchResult
}

export function MapView({ friends, centerPoint, searchResults, selectedPlace }: MapViewProps) {
  const map = useMap()
  const coreLib = useMapsLibrary("core")

  useEffect(() => {
    if (!map || !coreLib) return

    const bounds = new coreLib.LatLngBounds()
    let hasPoints = false

    friends.forEach((friend) => {
      if (friend.coordinates) {
        bounds.extend(friend.coordinates)
        hasPoints = true
      }
    })

    if (centerPoint) {
      bounds.extend(centerPoint)
      hasPoints = true
    }

    searchResults?.forEach((result) => {
      if (result.geometry?.location) {
        bounds.extend(result.geometry.location)
        hasPoints = true
      }
    })

    if (hasPoints) {
      map.fitBounds(bounds)
      const zoom = map.getZoom()
      if (zoom && zoom > 15) {
        map.setZoom(15)
      }
    }
  }, [map, coreLib, friends, centerPoint, searchResults])

  const defaultCenter = centerPoint || { lat: 19.4326, lng: -99.1332 }

  return (
    <Map
      defaultCenter={defaultCenter}
      defaultZoom={11}
      gestureHandling="greedy"
      disableDefaultUI={false}
      mapId="meeting-point-map"
      mapTypeControl={true}
      fullscreenControl={true}
      zoomControl={true}
      streetViewControl={false}
      className="w-full h-full"
    >
      {friends.map((friend) =>
        friend.coordinates ? (
          <AdvancedMarker key={friend.id} position={friend.coordinates} title={friend.name}>
            <Pin background={friend.color} borderColor="white" glyphColor="white" scale={1.2} />
          </AdvancedMarker>
        ) : null,
      )}

      {centerPoint && (
        <AdvancedMarker position={centerPoint} title="Punto Central">
          <Pin background="#8b5cf6" borderColor="white" glyphColor="white" scale={1.4} />
        </AdvancedMarker>
      )}

      {searchResults?.map((result) => {
        if (!result.geometry?.location) return null

        const isSelected = selectedPlace?.place_id === result.place_id

        return (
          <AdvancedMarker key={result.place_id} position={result.geometry.location} title={result.name}>
            <Pin
              background={isSelected ? "#10b981" : "#3b82f6"}
              borderColor="white"
              glyphColor="white"
              scale={isSelected ? 1.3 : 1.0}
            />
          </AdvancedMarker>
        )
      })}
    </Map>
  )
}
