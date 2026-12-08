/** `[longitude, latitude]`, WGS 84 (GeoJSON order). A third value (height) is allowed but unused. */
export type Position = number[];
/** Outer ring first, then any holes. Each ring ends where it starts. */
export type PolygonRings = Position[][];

/** How the API returns a boundary: always a MultiPolygon, six decimal places (ZN-1). */
export interface Boundary {
  type: 'MultiPolygon';
  coordinates: PolygonRings[];
}

/** Matches `ServiceArea` in openapi.yaml. The API calls these zones. */
export interface Zone {
  id: number;
  name: string;
  /** Goes up by one with each change of shape. */
  version: number;
  version_id: number;
  boundary: Boundary;
  caregiver_ids: number[];
  created_at: string;
  updated_at: string;
}

export interface ZoneInput {
  name: string;
  boundary: Boundary;
}

export type ZoneSort = 'name' | 'created_at';
export type ZoneFilter = 'caregiver_id';
