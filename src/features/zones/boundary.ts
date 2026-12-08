import type { Boundary, PolygonRings, Position } from './types';

/** The API's limit on positions in one boundary (ServiceAreaBoundary::MAX_POSITIONS). */
export const MAX_POSITIONS = 5000;

const round = (value: number) => Math.round(value * 1e6) / 1e6;

function closed(ring: Position[]): Position[] {
  const points = ring.map(([lng = 0, lat = 0]) => [round(lng), round(lat)]);
  const [first] = points;
  const last = points.at(-1);
  if (first && last && (first[0] !== last[0] || first[1] !== last[1])) points.push([...first]);
  return points;
}

/** A GeoJSON geometry as Leaflet's `toGeoJSON()` gives it for a drawn or edited shape. */
export type DrawnGeometry =
  | { type: 'Polygon'; coordinates: PolygonRings }
  | { type: 'MultiPolygon'; coordinates: PolygonRings[] };

/**
 * One boundary from the shapes on the map, in the form the API returns, so a saved and an
 * unsaved shape compare equal. Rings are closed and rounded to six decimal places (about
 * 10 cm). Null when there are no shapes.
 */
export function boundaryFrom(geometries: DrawnGeometry[]): Boundary | null {
  const polygons = geometries
    .flatMap((geometry) =>
      geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates,
    )
    .map((rings) => rings.map(closed).filter((ring) => ring.length >= 4))
    .filter((rings) => rings.length > 0);
  return polygons.length > 0 ? { type: 'MultiPolygon', coordinates: polygons } : null;
}

export function positionCount(boundary: Boundary): number {
  return boundary.coordinates.reduce(
    (total, polygon) => total + polygon.reduce((sum, ring) => sum + ring.length, 0),
    0,
  );
}

export function sameBoundary(a: Boundary | null, b: Boundary | null): boolean {
  return JSON.stringify(a?.coordinates ?? null) === JSON.stringify(b?.coordinates ?? null);
}

/** "2 separate areas" when a zone is in more than one piece; null for one piece. */
export function partsLabel(boundary: Boundary): string | null {
  const parts = boundary.coordinates.length;
  return parts > 1 ? `${parts} separate areas` : null;
}
