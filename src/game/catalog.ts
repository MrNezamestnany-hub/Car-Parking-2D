import type {
  AchievementDef,
  BodyKitStyle,
  CarSpec,
  DecalStyle,
  EnvTheme,
  HornStyle,
  PaintFinish,
  RimStyle,
  RoofStyle,
  SpoilerStyle,
  WindowTint,
} from './types';

export const CARS: CarSpec[] = [
  {
    id: 'compact',
    body: 'compact',
    name: 'Městské auto',
    nameEn: 'City Compact',
    w: 56,
    h: 28,
    rozvor: 36,
    accel: 0.17,
    maxSpeed: 7.0,
    maxReverse: -4.0,
    brakePower: 0.36,
    maxSteer: 0.56,
    grip: 0.78,
    price: 0,
    defaultColor: '#e83329',
  },
  {
    id: 'coupe',
    body: 'coupe',
    name: 'Sportovní kupé',
    nameEn: 'Sport Coupe',
    w: 64,
    h: 31,
    rozvor: 42,
    accel: 0.22,
    maxSpeed: 8.6,
    maxReverse: -4.4,
    brakePower: 0.4,
    maxSteer: 0.52,
    grip: 0.82,
    price: 180,
    defaultColor: '#2563eb',
  },
  {
    id: 'suv',
    body: 'suv',
    name: 'SUV',
    nameEn: 'SUV',
    w: 68,
    h: 34,
    rozvor: 44,
    accel: 0.16,
    maxSpeed: 7.2,
    maxReverse: -3.8,
    brakePower: 0.34,
    maxSteer: 0.48,
    grip: 0.74,
    price: 320,
    defaultColor: '#16a34a',
  },
  {
    id: 'van',
    body: 'van',
    name: 'Dodávka',
    nameEn: 'Cargo Van',
    w: 76,
    h: 35,
    rozvor: 49,
    accel: 0.14,
    maxSpeed: 6.4,
    maxReverse: -3.3,
    brakePower: 0.31,
    maxSteer: 0.46,
    grip: 0.76,
    price: 480,
    defaultColor: '#e5e7eb',
  },
  {
    id: 'drift',
    body: 'coupe',
    name: 'Drift speciál',
    nameEn: 'Drift Spec',
    w: 64,
    h: 30,
    rozvor: 41,
    accel: 0.25,
    maxSpeed: 9.2,
    maxReverse: -4.6,
    brakePower: 0.42,
    maxSteer: 0.58,
    grip: 0.72,
    price: 620,
    defaultColor: '#ec4899',
  },
  {
    id: 'police',
    body: 'police',
    name: 'Policejní auto',
    nameEn: 'Police Cruiser',
    w: 64,
    h: 31,
    rozvor: 42,
    accel: 0.24,
    maxSpeed: 9.0,
    maxReverse: -4.5,
    brakePower: 0.44,
    maxSteer: 0.54,
    grip: 0.7,
    price: 750,
    defaultColor: '#1e293b',
  },
  {
    id: 'ambulance',
    body: 'ambulance',
    name: 'Sanitka',
    nameEn: 'Ambulance',
    w: 76,
    h: 36,
    rozvor: 48,
    accel: 0.19,
    maxSpeed: 7.8,
    maxReverse: -3.6,
    brakePower: 0.36,
    maxSteer: 0.48,
    grip: 0.74,
    price: 890,
    defaultColor: '#f8fafc',
  },
];

export const PAINT_COLORS = [
  { id: '#dc2626', name: 'Karmínová', nameEn: 'Crimson' },
  { id: '#e83329', name: 'Červená', nameEn: 'Red' },
  { id: '#2563eb', name: 'Modrá', nameEn: 'Racing Blue' },
  { id: '#0ea5e9', name: 'Ledová modrá', nameEn: 'Ice Blue' },
  { id: '#0f766e', name: 'Petrolejová', nameEn: 'Teal' },
  { id: '#166534', name: 'Britská zelená', nameEn: 'British Green' },
  { id: '#16a34a', name: 'Zelená', nameEn: 'Emerald' },
  { id: '#d97706', name: 'Měděná', nameEn: 'Copper' },
  { id: '#eab308', name: 'Žlutá', nameEn: 'Solar Yellow' },
  { id: '#7c3aed', name: 'Fialová', nameEn: 'Royal Plum' },
  { id: '#ec4899', name: 'Růžová', nameEn: 'Magenta' },
  { id: '#e5e7eb', name: 'Perleťově bílá', nameEn: 'Pearl White' },
  { id: '#64748b', name: 'Nardo šedá', nameEn: 'Nardo Grey' },
  { id: '#1e293b', name: 'Půlnoční černá', nameEn: 'Midnight' },
];

export const PAINT_FINISH_OPTIONS: { id: PaintFinish; cs: string; en: string }[] = [
  { id: 'gloss', cs: 'Lesklý', en: 'Gloss' },
  { id: 'metallic', cs: 'Metalíza', en: 'Metallic' },
  { id: 'matte', cs: 'Matný', en: 'Matte' },
  { id: 'pearl', cs: 'Perleť', en: 'Pearl' },
];

export const DECAL_OPTIONS: { id: DecalStyle; cs: string; en: string }[] = [
  { id: 'none', cs: 'Bez polepu', en: 'None' },
  { id: 'stripes', cs: 'Rychlé pruhy', en: 'Dual Stripes' },
  { id: 'racing', cs: 'Závodní číslo', en: 'Racing #7' },
  { id: 'checker', cs: 'Šachovnice', en: 'Checker' },
];

export const SPOILER_OPTIONS: { id: SpoilerStyle; cs: string; en: string }[] = [
  { id: 'none', cs: 'Žádný', en: 'None' },
  { id: 'lip', cs: 'Malý lip', en: 'Lip Spoiler' },
  { id: 'gt', cs: 'GT křídlo', en: 'GT Wing' },
];

export const BODYKIT_OPTIONS: { id: BodyKitStyle; cs: string; en: string }[] = [
  { id: 'stock', cs: 'Sériový', en: 'Stock' },
  { id: 'sport', cs: 'Sport', en: 'Sport Lip' },
  { id: 'wide', cs: 'Widebody', en: 'Widebody' },
];

export const ROOF_OPTIONS: { id: RoofStyle; cs: string; en: string }[] = [
  { id: 'none', cs: 'Standard', en: 'Standard' },
  { id: 'sunroof', cs: 'Střešní okno', en: 'Sunroof' },
  { id: 'rack', cs: 'Nosič', en: 'Roof Rack' },
  { id: 'scoop', cs: 'Nádech', en: 'Air Scoop' },
];

export const TINT_OPTIONS: { id: WindowTint; cs: string; en: string }[] = [
  { id: 'light', cs: 'Světlá', en: 'Light' },
  { id: 'medium', cs: 'Tónovaná', en: 'Smoked' },
  { id: 'limo', cs: 'Limo fólie', en: 'Limo Dark' },
];

export const HEADLIGHT_OPTIONS = [
  { id: '', cs: 'Halogen', en: 'Halogen', swatch: '#fde68a' },
  { id: '#f8fafc', cs: 'Xenon bílá', en: 'Xenon', swatch: '#f8fafc' },
  { id: '#7dd3fc', cs: 'LED Matrix', en: 'LED Blue', swatch: '#7dd3fc' },
  { id: '#fbbf24', cs: 'Rally žlutá', en: 'Amber Rally', swatch: '#fbbf24' },
  { id: '#c4b5fd', cs: 'Show fialová', en: 'Violet', swatch: '#c4b5fd' },
];

export const RIM_OPTIONS: { id: RimStyle; cs: string; en: string }[] = [
  { id: 'stock', cs: 'Základní', en: 'Stock' },
  { id: 'sport', cs: 'Sport', en: 'Sport' },
  { id: 'chrome', cs: 'Chrom', en: 'Chrome' },
  { id: 'gold', cs: 'Zlatá', en: 'Gold' },
  { id: 'bronze', cs: 'Bronz', en: 'Bronze' },
  { id: 'dark', cs: 'Tmavá', en: 'Matte Dark' },
];

export const NEON_OPTIONS = [
  { id: '', cs: 'Vypnuto', en: 'Off' },
  { id: '#22d3ee', cs: 'Tyrkys', en: 'Cyan' },
  { id: '#30d158', cs: 'Zelená', en: 'Green' },
  { id: '#ff9f0a', cs: 'Oranžová', en: 'Orange' },
  { id: '#f43f5e', cs: 'Červená', en: 'Red' },
  { id: '#a855f7', cs: 'Fialová', en: 'Purple' },
];

export const HORN_OPTIONS: { id: HornStyle; cs: string; en: string }[] = [
  { id: 'classic', cs: 'Klasický', en: 'Classic' },
  { id: 'airhorn', cs: 'Vzduchový', en: 'Airhorn' },
  { id: 'retro', cs: 'Retro', en: 'Retro' },
  { id: 'truck', cs: 'Kamion', en: 'Truck' },
];

export const SMOKE_COLORS = [
  { id: '', cs: 'Klasický', en: 'Classic' },
  { id: '#22d3ee', cs: 'Tyrkys', en: 'Cyan' },
  { id: '#ec4899', cs: 'Růžová', en: 'Pink' },
  { id: '#ffd60a', cs: 'Zlatá', en: 'Gold' },
  { id: '#a855f7', cs: 'Fialová', en: 'Purple' },
  { id: '#ef4444', cs: 'Červená', en: 'Red' },
];

export const UPGRADE_DEFS = [
  { key: 'engine' as const, cs: 'Motor', en: 'Engine', baseCost: 60 },
  { key: 'brakes' as const, cs: 'Brzdy', en: 'Brakes', baseCost: 50 },
  { key: 'steering' as const, cs: 'Řízení / rejd', en: 'Steering', baseCost: 55 },
  { key: 'grip' as const, cs: 'Přilnavost', en: 'Tire Grip', baseCost: 65 },
];

export function getUpgradeCost(baseCost: number, currentLevel: number): number {
  return Math.round(baseCost * (currentLevel + 1) * 1.2);
}

export const THEME_LABELS: Record<EnvTheme, { cs: string; en: string }> = {
  lot: { cs: 'Denní parkoviště', en: 'Day Lot' },
  garage: { cs: 'Podzemní garáž', en: 'Underground' },
  night_rain: { cs: 'Noční déšť', en: 'Night Rain' },
  snow: { cs: 'Zimní dvůr', en: 'Snow Yard' },
  construction: { cs: 'Stavba', en: 'Construction' },
  sunset: { cs: 'Západ slunce', en: 'Sunset' },
};

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_park',
    titleCs: 'První parkování',
    titleEn: 'First Park',
    descCs: 'Dokonči libovolný level',
    descEn: 'Complete any level',
    reward: 30,
  },
  {
    id: 'no_scratch',
    titleCs: 'Bez škrábance',
    titleEn: 'No Scratch',
    descCs: 'Zaparkuj level s 0 nárazy',
    descEn: 'Park a level with 0 bumps',
    reward: 45,
  },
  {
    id: 'three_stars',
    titleCs: 'Perfektní park',
    titleEn: 'Three Stars',
    descCs: 'Získej 3 hvězdy na trati',
    descEn: 'Earn 3 stars on any track',
    reward: 60,
  },
  {
    id: 'drift_master',
    titleCs: 'Mistr ruční brzdy',
    titleEn: 'Drift Master',
    descCs: 'Driftuj celkem 6 sekund',
    descEn: 'Drift for 6 seconds total',
    reward: 40,
  },
  {
    id: 'honk_king',
    titleCs: 'Král klaksonu',
    titleEn: 'Horn King',
    descCs: 'Zatrub celkem 20×',
    descEn: 'Honk 20 times total',
    reward: 25,
  },
  {
    id: 'coin_hunter',
    titleCs: 'Sběrač mincí',
    titleEn: 'Coin Hunter',
    descCs: 'Nasbírej celkem 200 mincí',
    descEn: 'Earn 200 coins total',
    reward: 50,
  },
  {
    id: 'night_driver',
    titleCs: 'Noční řidič',
    titleEn: 'Night Driver',
    descCs: 'Dokonči noční nebo deštivý level',
    descEn: 'Complete a night rain level',
    reward: 55,
  },
  {
    id: 'manual_pro',
    titleCs: 'Manuální profík',
    titleEn: 'Manual Pro',
    descCs: 'Zaparkuj s manuální převodovkou',
    descEn: 'Park using manual transmission',
    reward: 70,
  },
  {
    id: 'collector',
    titleCs: 'Sběratel aut',
    titleEn: 'Car Collector',
    descCs: 'Odemkni alespoň 2 auta',
    descEn: 'Unlock at least 2 cars',
    reward: 60,
  },
  {
    id: 'all_levels',
    titleCs: 'Šampion parkování',
    titleEn: 'Parking Champion',
    descCs: 'Dokonči všech 20 základních levelů',
    descEn: 'Complete all 20 core levels',
    reward: 450,
  },
];

export function getCarSpec(carId: string): CarSpec {
  return CARS.find((c) => c.id === carId) ?? CARS[0];
}
