'use client'

import { useRef, useState } from 'react'
import { useMapsLibrary, Map, AdvancedMarker } from '@vis.gl/react-google-maps'
import { MapPin, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import type { SlotPlace } from '@/lib/calendar/slots'
import { VT_SPOTS, BLACKSBURG_CENTER, BLACKSBURG_RADIUS_M } from '@/lib/calendar/spots'

type Suggestion =
  | { kind: 'curated'; label: string; query: string }
  | { kind: 'place'; label: string; prediction: google.maps.places.PlacePrediction }

const EMPTY: SlotPlace = { place_id: null, place_name: null, place_address: null, lat: null, lng: null }

// Location field that behaves like Google Maps: Places (New) autocomplete when a
// Maps key is configured, otherwise the curated VT spots + free text. Shows a
// small map preview with a pin once a place is chosen.
export function LocationPicker({
  value,
  onChange,
  hasKey,
}: {
  value: SlotPlace
  onChange: (place: SlotPlace) => void
  hasKey: boolean
}) {
  const placesLib = useMapsLibrary('places')
  const [query, setQuery] = useState(value.place_name ?? '')
  const [focused, setFocused] = useState(false)
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const tokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null)

  function freshToken() {
    if (placesLib && !tokenRef.current) {
      tokenRef.current = new placesLib.AutocompleteSessionToken()
    }
    return tokenRef.current ?? undefined
  }

  async function runAutocomplete(input: string) {
    if (!placesLib || input.trim().length < 2) {
      setSuggestions(curatedSuggestions(input))
      return
    }
    try {
      const { suggestions: raw } =
        await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input,
          sessionToken: freshToken(),
          locationBias: {
            center: BLACKSBURG_CENTER,
            radius: BLACKSBURG_RADIUS_M,
          },
        })
      const places: Suggestion[] = raw
        .filter((s) => s.placePrediction)
        .map((s) => ({
          kind: 'place',
          label: s.placePrediction!.text.text,
          prediction: s.placePrediction!,
        }))
      setSuggestions([...places, ...curatedSuggestions(input)])
    } catch {
      setSuggestions(curatedSuggestions(input))
    }
  }

  function curatedSuggestions(input: string): Suggestion[] {
    const q = input.trim().toLowerCase()
    const spots = VT_SPOTS.filter((s) => !q || s.name.toLowerCase().includes(q))
    return spots.map((s) => ({ kind: 'curated', label: s.name, query: s.query }))
  }

  async function selectPlacePrediction(prediction: google.maps.places.PlacePrediction) {
    try {
      const place = prediction.toPlace()
      await place.fetchFields({ fields: ['id', 'displayName', 'formattedAddress', 'location'] })
      onChange({
        place_id: place.id ?? null,
        place_name: place.displayName ?? prediction.text.text,
        place_address: place.formattedAddress ?? null,
        lat: place.location?.lat() ?? null,
        lng: place.location?.lng() ?? null,
      })
    } catch {
      onChange({ ...EMPTY, place_name: prediction.text.text })
    }
    tokenRef.current = null
    setFocused(false)
  }

  async function selectCurated(label: string, searchQuery: string) {
    // Resolve the exact place once when Places is available; otherwise free text.
    if (placesLib) {
      try {
        const { places } = await placesLib.Place.searchByText({
          textQuery: searchQuery,
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
          locationBias: { center: BLACKSBURG_CENTER, radius: BLACKSBURG_RADIUS_M },
          maxResultCount: 1,
        })
        const place = places[0]
        if (place) {
          onChange({
            place_id: place.id ?? null,
            place_name: label,
            place_address: place.formattedAddress ?? null,
            lat: place.location?.lat() ?? null,
            lng: place.location?.lng() ?? null,
          })
          setFocused(false)
          return
        }
      } catch {
        /* fall through to free text */
      }
    }
    onChange({ ...EMPTY, place_name: label })
    setFocused(false)
  }

  function useFreeText() {
    const name = query.trim()
    onChange(name ? { ...EMPTY, place_name: name } : EMPTY)
    setFocused(false)
  }

  const showMenu = focused && (suggestions.length > 0 || query.trim().length > 0)

  return (
    <div className="relative">
      <div className="flex items-center gap-2 rounded-[10px] border border-input bg-card px-3">
        <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <Input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            void runAutocomplete(e.target.value)
          }}
          onFocus={() => {
            setFocused(true)
            setSuggestions(curatedSuggestions(query))
          }}
          onBlur={() => window.setTimeout(() => setFocused(false), 150)}
          placeholder={hasKey ? 'Search a place or address' : 'Pick a spot or type a place'}
          className="border-0 bg-transparent px-0 focus-visible:outline-none"
          aria-label="Location"
        />
        {value.place_name ? (
          <button
            type="button"
            aria-label="Clear location"
            onClick={() => {
              onChange(EMPTY)
              setQuery('')
            }}
            className="flex size-6 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>

      {showMenu ? (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-[10px] border border-border bg-popover py-1 shadow-none">
          {query.trim().length === 0 ? (
            <li className="px-3 py-1 text-xs font-medium uppercase tracking-[0.1em] text-muted-foreground">
              Popular spots near Virginia Tech
            </li>
          ) : null}
          {suggestions.map((s, i) => (
            <li key={`${s.kind}-${i}-${s.label}`}>
              <button
                type="button"
                className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm hover:bg-secondary"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  s.kind === 'place'
                    ? selectPlacePrediction(s.prediction)
                    : selectCurated(s.label, s.query)
                }
              >
                <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="truncate">{s.label}</span>
              </button>
            </li>
          ))}
          {query.trim().length > 0 ? (
            <li>
              <button
                type="button"
                className="min-h-11 w-full px-3 text-left text-sm text-muted-foreground hover:bg-secondary"
                onMouseDown={(e) => e.preventDefault()}
                onClick={useFreeText}
              >
                Use “{query.trim()}”
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}

      {value.lat != null && value.lng != null ? (
        <div className="mt-2 overflow-hidden rounded-[10px] border border-border">
          <div className="h-36 w-full">
            <Map
              defaultCenter={{ lat: value.lat, lng: value.lng }}
              defaultZoom={15}
              gestureHandling="none"
              disableDefaultUI
              mapId="gradsnap-location-preview"
            >
              <AdvancedMarker position={{ lat: value.lat, lng: value.lng }} />
            </Map>
          </div>
          {value.place_address ? (
            <p className="px-3 py-2 text-sm text-muted-foreground">{value.place_address}</p>
          ) : null}
        </div>
      ) : value.place_name && !hasKey ? (
        <p className="mt-1 text-sm text-muted-foreground">Location: {value.place_name}</p>
      ) : null}
    </div>
  )
}
