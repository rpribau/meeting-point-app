"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { Plus, X, Car, Train, MapPin, Search, Loader2, Star, Clock, Navigation } from "lucide-react"
import { APIProvider, useMapsLibrary } from "@vis.gl/react-google-maps"
import { MapView } from "@/components/map-view"
import { ApiKeySetup } from "@/components/api-key-setup"

type TransportMode = "driving" | "transit"

type Friend = {
  id: string
  name: string
  address: string
  transportMode: TransportMode
  color: string
  coordinates?: { lat: number; lng: number }
}

type TravelTime = {
  friendId: string
  placeId: string
  duration: string
  durationValue: number
}

type SearchResult = {
  place_id: string
  name: string
  vicinity: string
  geometry: {
    location: { lat: number; lng: number }
  }
  rating?: number
  user_ratings_total?: number
}

const PIN_COLORS = ["#EF4444", "#3B82F6", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899"]

function MeetingPointContent() {
  const [friends, setFriends] = useState<Friend[]>([
    {
      id: "1",
      name: "Tú",
      address: "",
      transportMode: "driving",
      color: PIN_COLORS[0],
    },
  ])
  const [searchQuery, setSearchQuery] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [centerPoint, setCenterPoint] = useState<{ lat: number; lng: number } | undefined>()
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [error, setError] = useState<string | null>(null)
  const [travelDay, setTravelDay] = useState<string>("monday")
  const [travelTime, setTravelTime] = useState<string>("18:00")
  const [travelTimes, setTravelTimes] = useState<TravelTime[]>([])
  const [selectedPlace, setSelectedPlace] = useState<SearchResult | null>(null)

  const geocodingLib = useMapsLibrary("geocoding")
  const placesLib = useMapsLibrary("places")

  const addFriend = () => {
    const newId = (friends.length + 1).toString()
    const colorIndex = friends.length % PIN_COLORS.length
    setFriends([
      ...friends,
      {
        id: newId,
        name: `Amigo ${friends.length}`,
        address: "",
        transportMode: "driving",
        color: PIN_COLORS[colorIndex],
      },
    ])
  }

  const removeFriend = (id: string) => {
    if (friends.length > 1) {
      setFriends(friends.filter((f) => f.id !== id))
    }
  }

  const updateFriend = (id: string, updates: Partial<Friend>) => {
    setFriends(friends.map((f) => (f.id === id ? { ...f, ...updates } : f)))
  }

  const geocodeFriends = async () => {
    if (!geocodingLib) return []

    const geocoder = new geocodingLib.Geocoder()
    const geocodedFriends = []

    for (const friend of friends) {
      if (!friend.address.trim()) continue

      try {
        const result = await geocoder.geocode({ address: friend.address })
        if (result.results[0]) {
          const location = result.results[0].geometry.location
          geocodedFriends.push({
            ...friend,
            coordinates: {
              lat: location.lat(),
              lng: location.lng(),
            },
          })
        }
      } catch (error) {
        console.error(`Error geocoding ${friend.name}:`, error)
      }
    }

    setFriends(geocodedFriends)
    return geocodedFriends
  }

  const calculateCenterPoint = (friendsWithCoords: Friend[]) => {
    if (friendsWithCoords.length === 0) return null

    const sum = friendsWithCoords.reduce(
      (acc, friend) => {
        if (friend.coordinates) {
          acc.lat += friend.coordinates.lat
          acc.lng += friend.coordinates.lng
        }
        return acc
      },
      { lat: 0, lng: 0 },
    )

    return {
      lat: sum.lat / friendsWithCoords.length,
      lng: sum.lng / friendsWithCoords.length,
    }
  }

  const searchNearbyPlaces = async (center: { lat: number; lng: number }, query: string) => {
    if (!placesLib) return []

    try {
      const { PlacesService, PlacesServiceStatus } = placesLib

      const service = new PlacesService(document.createElement("div"))

      return new Promise<SearchResult[]>((resolve) => {
        const request = {
          location: center,
          radius: 5000, // Increased from 3000 to 5000 meters
          keyword: query,
        }

        service.nearbySearch(request, (results, status) => {
          if (status === PlacesServiceStatus.OK && results) {
            const filteredPlaces = results.filter((place: any) => {
              const placeLocation = place.geometry?.location
              if (!placeLocation) return false

              const tooCloseToHome = friends.some((friend) => {
                if (!friend.coordinates) return false

                const distance = calculateDistance(
                  friend.coordinates.lat,
                  friend.coordinates.lng,
                  placeLocation.lat(),
                  placeLocation.lng(),
                )

                return distance < 0.3
              })

              if (tooCloseToHome) return false

              const distanceFromCenter = calculateDistance(
                center.lat,
                center.lng,
                placeLocation.lat(),
                placeLocation.lng(),
              )

              return distanceFromCenter <= 5
            })

            const formattedResults = filteredPlaces.map((place: any) => ({
              place_id: place.place_id,
              name: place.name,
              vicinity: place.vicinity,
              geometry: {
                location: {
                  lat: place.geometry.location.lat(),
                  lng: place.geometry.location.lng(),
                },
              },
              rating: place.rating,
              user_ratings_total: place.user_ratings_total,
            }))

            formattedResults.sort((a, b) => {
              if (a.rating && b.rating) {
                if (b.rating !== a.rating) return b.rating - a.rating
                return (b.user_ratings_total || 0) - (a.user_ratings_total || 0)
              }
              if (a.rating) return -1
              if (b.rating) return 1
              return 0
            })

            resolve(formattedResults)
          } else {
            console.error("Places search failed:", status)
            resolve([])
          }
        })
      })
    } catch (error) {
      console.error("Error searching places:", error)
      return []
    }
  }

  const calculateTravelTimes = async (friendsList: Friend[], places: SearchResult[]) => {
    if (!window.google?.maps) return []

    try {
      const service = new window.google.maps.DistanceMatrixService()
      const allTravelTimes: TravelTime[] = []

      // Parse day and time for arrival time calculation
      const dayMap: { [key: string]: number } = {
        monday: 1,
        tuesday: 2,
        wednesday: 3,
        thursday: 4,
        friday: 5,
        saturday: 6,
        sunday: 0,
      }

      const [hours, minutes] = travelTime.split(":").map(Number)
      const arrivalTime = new Date()
      arrivalTime.setDate(arrivalTime.getDate() + ((dayMap[travelDay] + 7 - arrivalTime.getDay()) % 7))
      arrivalTime.setHours(hours, minutes, 0, 0)

      // Calculate for each friend to each place
      for (const friend of friendsList) {
        if (!friend.coordinates) continue

        for (const place of places) {
          try {
            const result = await new Promise<window.google.maps.DistanceMatrixResponse>((resolve, reject) => {
              service.getDistanceMatrix(
                {
                  origins: [friend.coordinates!],
                  destinations: [place.geometry.location],
                  travelMode:
                    friend.transportMode === "driving"
                      ? window.google.maps.TravelMode.DRIVING
                      : window.google.maps.TravelMode.TRANSIT,
                  transitOptions:
                    friend.transportMode === "transit"
                      ? {
                          arrivalTime: arrivalTime,
                        }
                      : undefined,
                  drivingOptions:
                    friend.transportMode === "driving"
                      ? {
                          departureTime: arrivalTime,
                          trafficModel: window.google.maps.TrafficModel.BEST_GUESS,
                        }
                      : undefined,
                },
                (response, status) => {
                  if (status === "OK" && response) {
                    resolve(response)
                  } else {
                    reject(new Error(`Distance Matrix failed: ${status}`))
                  }
                },
              )
            })

            const element = result.rows[0]?.elements[0]
            if (element && element.status === "OK") {
              allTravelTimes.push({
                friendId: friend.id,
                placeId: place.place_id,
                duration: element.duration.text,
                durationValue: element.duration.value,
              })
            }
          } catch (error) {
            console.error(`Error calculating travel time for ${friend.name} to ${place.name}:`, error)
          }
        }
      }

      return allTravelTimes
    } catch (error) {
      console.error("Error in calculateTravelTimes:", error)
      return []
    }
  }

  const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number) => {
    const R = 6371
    const dLat = ((lat2 - lat1) * Math.PI) / 180
    const dLng = ((lng2 - lng1) * Math.PI) / 180
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) * Math.sin(dLng / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    return R * c
  }

  const handleSearch = async () => {
    setError(null)
    setIsLoading(true)
    setSelectedPlace(null)

    try {
      const friendsWithAddress = friends.filter((f) => f.address.trim())
      if (friendsWithAddress.length === 0) {
        setError("Por favor, agrega al menos una dirección")
        setIsLoading(false)
        return
      }

      if (!searchQuery.trim()) {
        setError("Por favor, ingresa qué estás buscando")
        setIsLoading(false)
        return
      }

      if (!geocodingLib || !placesLib) {
        setError("Las bibliotecas de Google Maps aún se están cargando...")
        setIsLoading(false)
        return
      }

      const geocodedFriends = await geocodeFriends()

      if (geocodedFriends.length === 0) {
        setError("No se pudo geocodificar ninguna dirección. Verifica que sean válidas.")
        setIsLoading(false)
        return
      }

      const center = calculateCenterPoint(geocodedFriends)
      if (!center) {
        setError("No se pudo calcular el punto central")
        setIsLoading(false)
        return
      }

      setCenterPoint(center)

      const results = await searchNearbyPlaces(center, searchQuery)
      setSearchResults(results)

      if (results.length > 0) {
        const times = await calculateTravelTimes(geocodedFriends, results)
        setTravelTimes(times)
      }
    } catch (err) {
      console.error("Search error:", err)
      setError("Ocurrió un error al buscar. Por favor, intenta de nuevo.")
    } finally {
      setIsLoading(false)
    }
  }

  const getTravelTimesForPlace = (placeId: string) => {
    return travelTimes.filter((tt) => tt.placeId === placeId)
  }

  return (
    <div className="flex flex-col lg:flex-row h-screen bg-background overflow-hidden">
      {/* Left sidebar - friends panel */}
      <div className="w-full lg:w-[420px] border-b lg:border-b-0 lg:border-r border-border bg-card flex flex-col max-h-[50vh] lg:max-h-none">
        <div className="p-4 lg:p-6 border-b border-border">
          <h1 className="text-xl lg:text-2xl font-semibold text-foreground mb-1 lg:mb-2">Punto de Encuentro</h1>
          <p className="text-xs lg:text-sm text-muted-foreground">Encuentra el lugar perfecto para todos</p>
        </div>

        {error && (
          <div className="mx-3 lg:mx-4 mt-3 lg:mt-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
            <p className="text-xs lg:text-sm text-destructive">{error}</p>
          </div>
        )}

        <div className="flex-1 overflow-auto p-3 lg:p-4 space-y-2 lg:space-y-3">
          {friends.map((friend, index) => (
            <Card key={friend.id} className="p-3 lg:p-4 bg-card border-border">
              <div className="flex items-start gap-2 lg:gap-3">
                <div className="w-3 h-3 rounded-full mt-2 flex-shrink-0" style={{ backgroundColor: friend.color }} />

                <div className="flex-1 space-y-2 lg:space-y-3 min-w-0">
                  <Input
                    value={friend.name}
                    onChange={(e) => updateFriend(friend.id, { name: e.target.value })}
                    className="font-medium text-sm lg:text-base"
                    placeholder="Nombre"
                  />

                  <div className="relative">
                    <MapPin className="absolute left-2.5 lg:left-3 top-1/2 -translate-y-1/2 w-4 h-4 lg:w-5 lg:h-5 text-muted-foreground" />
                    <Input
                      value={friend.address}
                      onChange={(e) => updateFriend(friend.id, { address: e.target.value })}
                      className="pl-8 lg:pl-10 h-10 lg:h-12 text-sm lg:text-base"
                      placeholder="Dirección"
                    />
                  </div>

                  <div className="flex gap-1.5 lg:gap-2">
                    <button
                      onClick={() => updateFriend(friend.id, { transportMode: "driving" })}
                      className={`flex-1 flex items-center justify-center gap-1.5 lg:gap-2 px-2 lg:px-3 py-2 rounded-lg border transition-all ${
                        friend.transportMode === "driving"
                          ? "bg-primary text-primary-foreground border-primary shadow-sm"
                          : "bg-background text-muted-foreground border-border hover:bg-secondary"
                      }`}
                    >
                      <Car className="w-3.5 h-3.5 lg:w-4 lg:h-4 flex-shrink-0" />
                      <span className="text-xs lg:text-sm font-medium">Coche</span>
                    </button>
                    <button
                      onClick={() => updateFriend(friend.id, { transportMode: "transit" })}
                      className={`flex-1 flex items-center justify-center gap-1.5 lg:gap-2 px-2 lg:px-3 py-2 rounded-lg border transition-all ${
                        friend.transportMode === "transit"
                          ? "bg-primary text-primary-foreground border-primary shadow-sm"
                          : "bg-background text-muted-foreground border-border hover:bg-secondary"
                      }`}
                    >
                      <Train className="w-3.5 h-3.5 lg:w-4 lg:h-4 flex-shrink-0" />
                      <span className="text-xs lg:text-sm font-medium">Transporte</span>
                    </button>
                  </div>
                </div>

                {friends.length > 1 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeFriend(friend.id)}
                    className="flex-shrink-0 text-muted-foreground hover:text-destructive h-8 w-8 lg:h-9 lg:w-9"
                  >
                    <X className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>

        <div className="p-3 lg:p-4 border-t border-border">
          <Button
            onClick={addFriend}
            variant="outline"
            className="w-full bg-transparent text-sm lg:text-base h-9 lg:h-10"
          >
            <Plus className="w-3.5 h-3.5 lg:w-4 lg:h-4 mr-2" />
            Agregar Amigo
          </Button>
        </div>
      </div>

      {/* Right side - search and map */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="p-3 lg:p-6 border-b border-border bg-card space-y-3 lg:space-y-4">
          <div className="w-full">
            <label className="text-xs lg:text-sm font-medium text-foreground mb-1.5 lg:mb-2 block">
              ¿A dónde quieren ir?
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 lg:left-3 top-1/2 -translate-y-1/2 w-4 h-4 lg:w-5 lg:h-5 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ej: Billar, McDonald's..."
                  className="pl-8 lg:pl-10 h-10 lg:h-12 text-sm lg:text-base"
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  disabled={isLoading}
                />
              </div>
              <Button
                onClick={handleSearch}
                className="px-4 lg:px-8 h-10 lg:h-12 text-sm lg:text-base"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 lg:w-4 lg:h-4 mr-2 animate-spin" />
                    <span className="hidden sm:inline">Buscando...</span>
                  </>
                ) : (
                  "Buscar"
                )}
              </Button>
            </div>
          </div>

          <div className="w-full">
            <label className="text-xs lg:text-sm font-medium text-foreground mb-1.5 lg:mb-2 block">
              <Clock className="w-3.5 h-3.5 lg:w-4 lg:h-4 inline mr-1" />
              ¿Cuándo quieren ir?
            </label>
            <div className="flex gap-2">
              <select
                value={travelDay}
                onChange={(e) => setTravelDay(e.target.value)}
                className="flex h-9 lg:h-10 flex-1 rounded-md border border-input bg-background px-2 lg:px-3 py-2 text-xs lg:text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="monday">Lunes</option>
                <option value="tuesday">Martes</option>
                <option value="wednesday">Miércoles</option>
                <option value="thursday">Jueves</option>
                <option value="friday">Viernes</option>
                <option value="saturday">Sábado</option>
                <option value="sunday">Domingo</option>
              </select>
              <Input
                type="time"
                value={travelTime}
                onChange={(e) => setTravelTime(e.target.value)}
                className="w-28 lg:w-32 h-9 lg:h-10 text-xs lg:text-sm"
              />
            </div>
            <p className="text-[10px] lg:text-xs text-muted-foreground mt-1">Calcula tiempos considerando tráfico</p>
          </div>
        </div>

        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          {searchResults.length > 0 && (
            <div className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-border bg-card overflow-auto max-h-48 lg:max-h-none">
              <div className="p-3 lg:p-4 border-b border-border sticky top-0 bg-card z-10">
                <h2 className="text-sm lg:text-base font-semibold text-foreground">
                  Resultados ({searchResults.length})
                </h2>
                <p className="text-[10px] lg:text-xs text-muted-foreground mt-0.5 lg:mt-1">
                  Ordenados por mejor calificación
                </p>
              </div>
              <div className="p-2 lg:p-3 space-y-1.5 lg:space-y-2">
                {searchResults.map((place) => {
                  const placeTravelTimes = getTravelTimesForPlace(place.place_id)
                  const isSelected = selectedPlace?.place_id === place.place_id

                  return (
                    <Card
                      key={place.place_id}
                      className={`p-2.5 lg:p-3 cursor-pointer transition-all hover:shadow-md ${
                        isSelected ? "ring-2 ring-primary" : ""
                      }`}
                      onClick={() => setSelectedPlace(place)}
                    >
                      <div className="flex items-start gap-2 mb-1.5 lg:mb-2">
                        <Navigation className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-primary mt-0.5 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <h3 className="font-medium text-xs lg:text-sm text-foreground truncate">{place.name}</h3>
                          <p className="text-[10px] lg:text-xs text-muted-foreground truncate">{place.vicinity}</p>
                        </div>
                      </div>

                      {place.rating && (
                        <div className="flex items-center gap-1 mb-1.5 lg:mb-2">
                          <Star className="w-3 h-3 lg:w-3.5 lg:h-3.5 fill-yellow-400 text-yellow-400" />
                          <span className="text-xs lg:text-sm font-semibold text-foreground">{place.rating}</span>
                          <span className="text-[10px] lg:text-xs text-muted-foreground">
                            ({place.user_ratings_total || 0})
                          </span>
                        </div>
                      )}

                      {placeTravelTimes.length > 0 && (
                        <div className="space-y-1">
                          {placeTravelTimes.map((tt) => {
                            const friend = friends.find((f) => f.id === tt.friendId)
                            if (!friend) return null

                            return (
                              <div key={tt.friendId} className="flex items-center gap-1.5 text-[10px] lg:text-xs">
                                <div
                                  className="w-2 h-2 rounded-full flex-shrink-0"
                                  style={{ backgroundColor: friend.color }}
                                />
                                <span className="text-muted-foreground truncate flex-1">{friend.name}:</span>
                                <span className="font-medium text-foreground flex-shrink-0">{tt.duration}</span>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </Card>
                  )
                })}
              </div>
            </div>
          )}

          <div className="flex-1 relative min-h-[300px] lg:min-h-0">
            <MapView
              friends={friends}
              centerPoint={centerPoint}
              searchResults={searchResults}
              selectedPlace={selectedPlace || undefined}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Home() {
  const [validatedApiKey, setValidatedApiKey] = useState<string | null>(null)
  const [isApiProviderReady, setIsApiProviderReady] = useState(false)

  const handleApiKeyValidated = (apiKey: string) => {
    setValidatedApiKey(apiKey)
  }

  if (!validatedApiKey) {
    return <ApiKeySetup onApiKeyValidated={handleApiKeyValidated} />
  }

  return (
    <APIProvider
      apiKey={validatedApiKey}
      onLoad={() => setIsApiProviderReady(true)}
      libraries={["places", "geocoding", "marker"]}
    >
      <MeetingPointContent />
    </APIProvider>
  )
}
