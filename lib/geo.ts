/** City centres (approximate), used as the starting point of location maps. */
export const cityCenters: Record<string, { lat: number; lng: number }> = {
  tbilisi: { lat: 41.7151, lng: 44.8271 },
  batumi: { lat: 41.6168, lng: 41.6367 },
  kutaisi: { lat: 42.2679, lng: 42.7 },
  rustavi: { lat: 41.5495, lng: 45.0089 },
  zugdidi: { lat: 42.5088, lng: 41.8709 },
  gori: { lat: 41.9842, lng: 44.1158 },
  poti: { lat: 42.1462, lng: 41.6716 },
  telavi: { lat: 41.9198, lng: 45.4735 },
  akhaltsikhe: { lat: 41.6392, lng: 42.9822 },
  mtskheta: { lat: 41.8454, lng: 44.7208 },
  ozurgeti: { lat: 41.9242, lng: 42.0068 },
  ambrolauri: { lat: 42.5201, lng: 43.1602 },
};

/** Rough bounds of Georgia; coordinates outside are rejected (also by the database). */
export function validCoords(lat: number, lng: number) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= 40.9 && lat <= 43.7 && lng >= 39.9 && lng <= 46.8;
}

export const nearbyRadii = [1, 3, 5, 10, 25, 50];

export function formatDistance(km: number) {
  return km < 1 ? `${Math.max(1, Math.round(km * 10) * 100)} მ` : `${km.toFixed(km < 10 ? 1 : 0)} კმ`;
}
