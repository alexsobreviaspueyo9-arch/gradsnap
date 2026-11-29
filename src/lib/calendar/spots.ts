// Curated "Popular spots near Virginia Tech" shown when the location field is
// empty. `query` is the Places text-search string used to resolve the exact
// place once (then cached on the slot). Also the fallback list when no Maps key.
export type CuratedSpot = { name: string; query: string }

export const VT_SPOTS: CuratedSpot[] = [
  { name: 'Burruss Hall', query: 'Burruss Hall, Blacksburg, VA' },
  { name: 'War Memorial Court (the Pylons)', query: 'War Memorial Court, Blacksburg, VA' },
  { name: 'The Drillfield', query: 'Drillfield, Blacksburg, VA' },
  { name: 'Lane Stadium', query: 'Lane Stadium, Blacksburg, VA' },
  { name: 'Cassell Coliseum', query: 'Cassell Coliseum, Blacksburg, VA' },
  { name: 'Duck Pond', query: 'Duck Pond, Virginia Tech, Blacksburg, VA' },
  { name: 'Newman Library', query: 'Newman Library, Blacksburg, VA' },
  { name: 'Torgersen Hall', query: 'Torgersen Hall, Blacksburg, VA' },
  { name: 'Moss Arts Center', query: 'Moss Arts Center, Blacksburg, VA' },
]

// Bias Places results to Blacksburg (20 km).
export const BLACKSBURG_CENTER = { lat: 37.2284, lng: -80.4234 }
export const BLACKSBURG_RADIUS_M = 20_000
