/*
 * The places on the homepage landscape, in the order they were lived.
 * `at` is where each place sits in the invented country (x: west-east, z: north-south).
 * The terrain around it is real elevation data, `km` wide, centred on `centre`.
 * After changing anything here except names, notes or works, run `pnpm landscape:build`.
 */
export interface Place {
  id: string;
  name: string;
  /** Shorter chapters: drawn smaller on the map and in the list. */
  minor?: boolean;
  /** Where the path actually passes, [lat, lon]. Several points make it walk between them. */
  through: [number, number][];
  /** Smaller named spots on the same ground. */
  spots?: { name: string; at: [number, number] }[];
  /** Pages that belong here. */
  works?: string[];
  /** Words on the About page that mark the paragraph where the map should arrive here. */
  about?: string;
  /** Reuses another place's ground, for places returned to. */
  sameGroundAs?: string;
  ground?: { centre: [number, number]; km: number; at: [number, number]; peak: number; metres: number; /** How much room it takes up; 1 if left out. */ size?: number };
}

export const places: Place[] = [
  {
    id: 'austin', name: 'Austin', through: [[30.267, -97.743]],
    ground: { centre: [30.32, -97.86], km: 75, at: [0.2, -2.2], peak: 0.34, metres: 330 },
  },
  {
    id: 'dublin', name: 'Dublin', through: [[53.345, -6.26]],
    ground: { centre: [53.2, -6.27], km: 95, at: [-3.7, -5.4], peak: 1.05, metres: 925, size: 1.4 },
  },
  {
    id: 'tokyo', name: 'Tokyo', through: [[35.69, 139.7]],
    ground: { centre: [35.5, 139.25], km: 165, at: [0.3, -8.0], peak: 1.7, metres: 3776 },
  },
  {
    id: 'saint-chinian', name: 'Saint-Chinian', through: [[43.423, 2.947]],
    ground: { centre: [43.47, 2.95], km: 60, at: [4.2, -6.6], peak: 0.9, metres: 1120 },
  },
  {
    id: 'bologna', name: 'Bologna', about: 'Bologna', through: [[44.494, 11.343]],
    ground: { centre: [44.3, 11.3], km: 95, at: [4.7, -3.3], peak: 0.95, metres: 1300 },
  },
  {
    id: 'rome', name: 'Rome', through: [[41.893, 12.483]],
    ground: { centre: [41.9, 12.55], km: 100, at: [4.5, -0.1], peak: 0.7, metres: 1300 },
  },
  {
    id: 'catania', name: 'Catania', minor: true, through: [[37.503, 15.087]],
    ground: { centre: [37.66, 15.0], km: 85, at: [3.9, 3.0], peak: 1.5, metres: 3350 },
  },
  {
    id: 'austin-again', name: 'Austin, again', about: 'Texas', sameGroundAs: 'austin', through: [[30.267, -97.743]],
    works: ['/essays/proposalstream/'],
  },
  {
    id: 'rotterdam', name: 'Rotterdam', minor: true, through: [[51.922, 4.479]],
    ground: { centre: [51.93, 4.45], km: 80, at: [-3.8, 0.6], peak: 0.06, metres: 40 },
  },
  {
    id: 'bay', name: 'San Francisco Bay', about: 'Bay Area', through: [[37.871, -122.268], [37.804, -122.271], [37.76, -122.389]],
    spots: [
      { name: 'Berkeley', at: [37.871, -122.268] },
      { name: 'Dogpatch', at: [37.76, -122.389] },
      { name: 'Redwood City', at: [37.485, -122.228] },
    ],
    works: ['/essays/nous-hackathon-helpful-doctors/'],
    ground: { centre: [37.72, -122.27], km: 95, at: [-3.0, 3.9], peak: 0.85, metres: 1100 },
  },
  {
    id: 'panama-city', name: 'Panama City', through: [[8.983, -79.52]],
    works: ['/talks/self-improving-agents-in-production/'],
    ground: { centre: [9.06, -79.6], km: 75, at: [0.9, 6.4], peak: 0.6, metres: 1000, size: 0.85 },
  },
  {
    id: 'azuero', name: 'Azuero', about: 'Azuero', through: [[7.767, -80.27], [7.433, -80.192]],
    spots: [{ name: 'Playa Venao', at: [7.433, -80.192] }],
    works: ['/essays/azuero-ayuda/'],
    ground: { centre: [7.6, -80.38], km: 135, at: [-1.0, 9.3], peak: 0.95, metres: 1300 },
  },
];

/** Width of one patch of real ground, in landscape units. */
export const PATCH = 5.8;
export const WORLD = { x0: -8, z0: -11.6, w: 16, d: 24.4 };

export function groundOf(p: Place) {
  const g = p.ground ?? places.find((q) => q.id === p.sameGroundAs)?.ground;
  if (!g) throw new Error(`No ground for ${p.id}`);
  return g;
}

/** Latitude/longitude to landscape x, z on a place's own patch of ground. */
export function project(g: NonNullable<Place['ground']>, [lat, lon]: [number, number]): [number, number] {
  const perKm = (PATCH * (g.size ?? 1)) / g.km;
  return [
    g.at[0] + (lon - g.centre[1]) * 111.32 * Math.cos((g.centre[0] * Math.PI) / 180) * perKm,
    g.at[1] - (lat - g.centre[0]) * 110.57 * perKm,
  ];
}
