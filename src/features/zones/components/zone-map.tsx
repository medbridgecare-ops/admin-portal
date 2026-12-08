import 'leaflet/dist/leaflet.css';
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';
import './zone-map.css';
import L from 'leaflet';
import '@geoman-io/leaflet-geoman-free';
import { Pencil, Spline, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, cn, Notice } from '@/design-system';
import { boundaryFrom, type DrawnGeometry } from '../boundary';
import type { Boundary } from '../types';

/** A zone as the map shows it. */
export interface MapZone {
  id: number;
  name: string;
  boundary: Boundary;
}

export interface ZoneMapEdit {
  /** The shape to start from. Read again only when `resetKey` changes (to discard changes). */
  boundary: Boundary | null;
  resetKey: number;
  onChange: (boundary: Boundary | null) => void;
}

export interface ZoneMapProps {
  /** Accessible name for the map. */
  label: string;
  /** Zones to show. While editing they are greyed context, not clickable. */
  zones?: MapZone[];
  highlightedId?: number | null;
  onZoneSelect?: (id: number) => void;
  onZoneHover?: (id: number | null) => void;
  /** Makes the map an editor for one zone's shape. */
  edit?: ZoneMapEdit;
  className?: string;
  /** Sets the map's height, e.g. `h-[32rem]`. */
  mapClassName?: string;
}

const TOKEN = import.meta.env.VITE_MAPBOX_PUBLIC_TOKEN ?? '';
/** Great Britain, when there is nothing to fit the map to. */
const DEFAULT_CENTRE: L.LatLngExpression = [54.4, -2.9];
const DEFAULT_ZOOM = 6;
const FIT = { padding: [24, 24] as L.PointTuple, maxZoom: 15 };

function token(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function styles() {
  const primary = token('--color-primary', '#2e3a87');
  const muted = token('--color-ink-muted', '#56606b');
  return {
    zone: { color: primary, weight: 2, fillColor: primary, fillOpacity: 0.14 },
    highlighted: { color: primary, weight: 3.5, fillColor: primary, fillOpacity: 0.3 },
    context: {
      color: muted,
      weight: 1.5,
      dashArray: '4 4',
      fillColor: muted,
      fillOpacity: 0.06,
    },
    editing: { color: primary, weight: 2.5, fillColor: primary, fillOpacity: 0.2 },
  } satisfies Record<string, L.PathOptions>;
}

type Mode = 'none' | 'draw' | 'edit' | 'remove';

const HINTS: Record<Mode, string> = {
  none: '',
  draw: 'Click the map to place each corner. Click the first corner again to finish the shape. Edges cannot cross.',
  edit: 'Drag a corner to move it. Drag a midpoint to add a corner. Right-click a corner to remove it.',
  remove: 'Click a shape to delete it.',
};

/** Leaflet `toGeoJSON()` geometry of each shape in the group. */
function geometries(group: L.FeatureGroup): DrawnGeometry[] {
  return group
    .getLayers()
    .filter((layer): layer is L.Polygon => layer instanceof L.Polygon)
    .map((layer) => layer.toGeoJSON(6).geometry as DrawnGeometry);
}

/**
 * The zone map: Leaflet with Mapbox street tiles (DEC-17), and Geoman for drawing. Shows zones,
 * or edits one zone's shape with a toolbar of labelled buttons in place of Geoman's own icons.
 * Drawing needs a mouse or touch; names, caregivers and removal work without the map.
 */
export function ZoneMap({
  label,
  zones = [],
  highlightedId = null,
  onZoneSelect,
  onZoneHover,
  edit,
  className,
  mapClassName,
}: ZoneMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const zoneLayers = useRef(new Map<number, L.GeoJSON>());
  const editable = useRef<L.FeatureGroup | null>(null);
  const [mode, setMode] = useState<Mode>('none');
  const [shapes, setShapes] = useState(0);
  const editing = edit !== undefined;

  // Latest props, read by Leaflet handlers registered once. Updated before the effects below run.
  const latest = useRef({
    onZoneSelect,
    onZoneHover,
    onChange: edit?.onChange,
    startBoundary: edit?.boundary ?? null,
  });
  useEffect(() => {
    latest.current = {
      onZoneSelect,
      onZoneHover,
      onChange: edit?.onChange,
      startBoundary: edit?.boundary ?? null,
    };
  });

  // The map itself.
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const layers = zoneLayers.current;
    const instance = L.map(element, { zoomControl: true, attributionControl: true });
    instance.setView(DEFAULT_CENTRE, DEFAULT_ZOOM);
    instance.attributionControl.setPrefix(false);
    if (TOKEN) {
      L.tileLayer(
        `https://api.mapbox.com/styles/v1/mapbox/light-v11/tiles/512/{z}/{x}/{y}{r}?access_token=${encodeURIComponent(TOKEN)}`,
        {
          tileSize: 512,
          zoomOffset: -1,
          maxZoom: 19,
          attribution:
            '© <a href="https://www.mapbox.com/about/maps/" target="_blank" rel="noreferrer">Mapbox</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> <a href="https://www.mapbox.com/map-feedback/" target="_blank" rel="noreferrer">Improve this map</a>',
        },
      ).addTo(instance);
    }
    instance.pm.setLang(
      'en',
      {
        tooltips: {
          firstVertex: 'Click to place the first corner',
          continueLine: 'Click to place the next corner',
          finishPoly: 'Click the first corner to finish',
        },
      },
      'en',
    );
    const primary = token('--color-primary', '#2e3a87');
    instance.pm.setGlobalOptions({
      allowSelfIntersection: false,
      snappable: true,
      templineStyle: { color: primary, weight: 2.5 },
      hintlineStyle: { color: primary, weight: 2, dashArray: [5, 5] },
    });
    const syncMode = () =>
      setMode(
        instance.pm.globalDrawModeEnabled()
          ? 'draw'
          : instance.pm.globalEditModeEnabled()
            ? 'edit'
            : instance.pm.globalRemovalModeEnabled()
              ? 'remove'
              : 'none',
      );
    instance.on('pm:globaldrawmodetoggled', syncMode);
    instance.on('pm:globaleditmodetoggled', syncMode);
    instance.on('pm:globalremovalmodetoggled', syncMode);
    map.current = instance;

    const resize = new ResizeObserver(() => instance.invalidateSize());
    resize.observe(element);
    return () => {
      resize.disconnect();
      instance.remove();
      map.current = null;
      layers.clear();
      editable.current = null;
    };
  }, []);

  // The shape being edited. Rebuilt when editing starts or changes are discarded.
  const resetKey = edit?.resetKey;
  useEffect(() => {
    const instance = map.current;
    if (!instance || !editing) return;
    const style = styles().editing;
    const group = L.featureGroup().addTo(instance);
    const emit = () => {
      setShapes(group.getLayers().length);
      latest.current.onChange?.(boundaryFrom(geometries(group)));
    };
    const watch = (layer: L.Layer) => {
      layer.on('pm:edit', emit);
      layer.on('pm:dragend', emit);
    };
    const start = latest.current.startBoundary;
    if (start) {
      // One layer per separate area, so each can be deleted on its own.
      for (const polygon of start.coordinates) {
        L.geoJSON({ type: 'Polygon', coordinates: polygon } as GeoJSON.Polygon, {
          style: () => style,
        }).eachLayer((layer) => {
          group.addLayer(layer);
          watch(layer);
        });
      }
    }
    const created = (event: { layer: L.Layer }) => {
      if (event.layer instanceof L.Path) event.layer.setStyle(style);
      group.addLayer(event.layer);
      watch(event.layer);
      emit();
    };
    const removed = (event: { layer: L.Layer }) => {
      group.removeLayer(event.layer);
      emit();
    };
    instance.on('pm:create', created);
    instance.on('pm:remove', removed);
    instance.pm.setPathOptions(style);
    editable.current = group;
    setShapes(group.getLayers().length);
    if (group.getLayers().length > 0) instance.fitBounds(group.getBounds(), FIT);
    else instance.pm.enableDraw('Polygon');
    return () => {
      instance.off('pm:create', created);
      instance.off('pm:remove', removed);
      instance.pm.disableDraw();
      instance.pm.disableGlobalEditMode();
      instance.pm.disableGlobalRemovalMode();
      group.remove();
      editable.current = null;
    };
  }, [editing, resetKey]);

  // The other zones.
  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    const style = styles();
    const layers = zoneLayers.current;
    for (const zone of zones) {
      const layer = L.geoJSON(zone.boundary, {
        style: () => (editing ? style.context : style.zone),
        interactive: !editing,
        pmIgnore: true,
      } as L.GeoJSONOptions);
      if (!editing) {
        layer.bindTooltip(zone.name, { sticky: true, className: 'zone-tooltip' });
        layer.on('click', () => latest.current.onZoneSelect?.(zone.id));
        layer.on('mouseover', () => latest.current.onZoneHover?.(zone.id));
        layer.on('mouseout', () => latest.current.onZoneHover?.(null));
      }
      layer.addTo(instance);
      if (editing) layer.bringToBack();
      layers.set(zone.id, layer);
    }
    const everything = L.featureGroup([...layers.values()]);
    const hasEditedShape = (editable.current?.getLayers().length ?? 0) > 0;
    if (layers.size > 0 && !hasEditedShape) instance.fitBounds(everything.getBounds(), FIT);
    return () => {
      for (const layer of layers.values()) layer.remove();
      layers.clear();
    };
  }, [zones, editing]);

  // Highlight follows the list.
  useEffect(() => {
    if (editing) return;
    const style = styles();
    for (const [id, layer] of zoneLayers.current) {
      layer.setStyle(id === highlightedId ? style.highlighted : style.zone);
      if (id === highlightedId) layer.bringToFront();
    }
  }, [highlightedId, editing, zones]);

  const toggle = (next: Mode) => {
    const instance = map.current;
    if (!instance) return;
    instance.pm.disableDraw();
    instance.pm.disableGlobalEditMode();
    instance.pm.disableGlobalRemovalMode();
    if (next === mode) return;
    if (next === 'draw') instance.pm.enableDraw('Polygon');
    if (next === 'edit') instance.pm.enableGlobalEditMode();
    if (next === 'remove') instance.pm.enableGlobalRemovalMode();
  };

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {TOKEN ? null : (
        <Notice tone="caution" title="The street map is not set up">
          Zones show on a plain background. Add a Mapbox public token as VITE_MAPBOX_PUBLIC_TOKEN to
          show streets.
        </Notice>
      )}
      {editing ? (
        <div className="flex flex-col gap-2">
          <div role="toolbar" aria-label="Shape tools" className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={mode === 'draw' ? 'primary' : 'secondary'}
              aria-pressed={mode === 'draw'}
              onClick={() => toggle('draw')}
            >
              <Pencil aria-hidden />
              {shapes > 0 ? 'Draw another area' : 'Draw the zone'}
            </Button>
            <Button
              size="sm"
              variant={mode === 'edit' ? 'primary' : 'secondary'}
              aria-pressed={mode === 'edit'}
              disabled={shapes === 0}
              onClick={() => toggle('edit')}
            >
              <Spline aria-hidden />
              Move corners
            </Button>
            <Button
              size="sm"
              variant={mode === 'remove' ? 'primary' : 'secondary'}
              aria-pressed={mode === 'remove'}
              disabled={shapes === 0}
              onClick={() => toggle('remove')}
            >
              <Trash2 aria-hidden />
              Delete an area
            </Button>
            {mode !== 'none' ? (
              <Button size="sm" variant="ghost" onClick={() => toggle(mode)}>
                {mode === 'draw' ? 'Stop drawing' : 'Done'}
              </Button>
            ) : null}
          </div>
          <p
            aria-live="polite"
            className={cn('text-sm text-ink-muted', mode === 'none' && 'sr-only')}
          >
            {HINTS[mode]}
          </p>
        </div>
      ) : null}
      <div
        role="region"
        aria-label={label}
        className="relative isolate overflow-hidden rounded-surface border border-line"
      >
        <div ref={container} className={cn('zone-map h-96 w-full', mapClassName)} />
      </div>
    </div>
  );
}
