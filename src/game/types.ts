export type GameScreen = 'menu' | 'hra' | 'editor';

export type EnvTheme =
  | 'lot'
  | 'garage'
  | 'night_rain'
  | 'snow'
  | 'construction'
  | 'sunset';

export type GameMode = 'normal' | 'time_attack' | 'one_hit' | 'reverse_only';

export type ParkDirection = 'any' | 'forward' | 'reverse';

export type TransmissionMode = 'auto' | 'manual';

export type Gear = 'P' | 'R' | 'N' | 'D';

export type CarBodyType =
  | 'compact'
  | 'coupe'
  | 'suv'
  | 'van'
  | 'police'
  | 'ambulance'
  | 'firetruck';

export type DecalStyle = 'none' | 'stripes' | 'racing' | 'checker';

export type SpoilerStyle = 'none' | 'lip' | 'gt';

export type RimStyle = 'stock' | 'sport' | 'gold' | 'dark' | 'bronze' | 'chrome';

export type HornStyle = 'classic' | 'airhorn' | 'retro' | 'truck';

export type PaintFinish = 'gloss' | 'matte' | 'metallic' | 'pearl';

export type RoofStyle = 'none' | 'sunroof' | 'rack' | 'scoop';

export type WindowTint = 'light' | 'medium' | 'limo';

export type BodyKitStyle = 'stock' | 'sport' | 'wide';

export type Language = 'cs' | 'en';

export interface WorldSize {
  w: number;
  h: number;
}

export interface CarStart {
  x: number;
  y: number;
  uhel: number;
}

export interface ParkingBox {
  x: number;
  y: number;
  sirka: number;
  vyska: number;
  requiredDir?: ParkDirection;
  orientation?: 'horizontal' | 'vertical';
}

export interface Obstacle {
  id?: string;
  x: number;
  y: number;
  sirka: number;
  vyska: number;
  kind?: 'wall' | 'barrier' | 'pillar' | 'curb';
  /** Optional smooth circular rendering (e.g. roundabout islands) */
  circle?: boolean;
}

export interface StreetLamp {
  x: number;
  y: number;
  /** Direction arm extends from pole in radians */
  angle?: number;
  color?: string;
  radius?: number;
}

export interface ParkedCar {
  id?: string;
  x: number;
  y: number;
  uhel: number;
  body: CarBodyType;
  color: string;
}

export interface TrafficCone {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  fallen?: boolean;
  angle?: number;
}

export interface MovingObstacle {
  id?: string;
  x: number;
  y: number;
  sirka: number;
  vyska: number;
  dx: number;
  dy: number;
  speed: number;
  phase?: number;
  kind?: 'gate' | 'block';
}

export interface TrafficCar {
  x: number;
  y: number;
  w: number;
  h: number;
  uhel: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  speed: number;
  color: string;
  body: CarBodyType;
  /** Optional circular roundabout orbit */
  orbitCenterX?: number;
  orbitCenterY?: number;
  orbitRadius?: number;
  orbitAngle?: number;
  orbitSpeed?: number;
}

export interface CoinItem {
  id: string;
  x: number;
  y: number;
  collected?: boolean;
}

export interface LevelArrow {
  x: number;
  y: number;
  uhel: number;
}

export interface SpeedBump {
  x: number;
  y: number;
  sirka: number;
  vyska: number;
}

export interface OilSlick {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle?: number;
}

export interface CheckpointItem {
  id: string;
  label: string;
  x: number;
  y: number;
  radius: number;
  reached?: boolean;
}

export interface TrafficLight {
  id: string;
  x: number;
  y: number;
  /** Cycle durations in seconds */
  greenSec: number;
  yellowSec: number;
  redSec: number;
  phase?: number;
  /** Optional crosswalk line that players should stop behind on red */
  stopX?: number;
  stopY?: number;
  stopW?: number;
  stopH?: number;
}

export interface Pedestrian {
  id: string;
  x: number;
  y: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  speed: number;
  shirtColor: string;
  hairColor?: string;
  pantsColor?: string;
  skinColor?: string;
  phase?: number;
  dir?: 1 | -1;
  angle?: number;
  walkCycle?: number;
  pauseTimer?: number;
  // Knockdown animation state when hit by a vehicle
  fallen?: boolean;
  vx?: number;
  vy?: number;
  spin?: number;
  fallProgress?: number; // 0 (upright) -> 1 (flat on asphalt)
  fallAngle?: number;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  x: number;
  y: number;
  uhel: number;
  steerAngle: number;
  speed: number;
  body: CarBodyType;
  color: string;
  custom?: Partial<CarCustomization>;
  braking: boolean;
  reversing: boolean;
  sirenOn: boolean;
  damage: number;
  finished: boolean;
  finishTime: number | null;
  bumps: number;
  levelIndex: number;
}

export interface MpRoomSummary {
  code: string;
  name: string;
  levelIndex: number;
  playerCount: number;
  maxPlayers: number;
}

export interface MpRoomState {
  code: string;
  name: string;
  hostId: string;
  levelIndex: number;
  players: RemotePlayerState[];
}

export interface LevelData {
  id: string;
  nazev: string;
  nameEn: string;
  theme: EnvTheme;
  world?: WorldSize;
  start: CarStart;
  box: ParkingBox;
  prekazky: Obstacle[];
  parkedCars?: ParkedCar[];
  cones?: TrafficCone[];
  movingObstacles?: MovingObstacle[];
  traffic?: TrafficCar[];
  coins?: CoinItem[];
  arrows?: LevelArrow[];
  speedBumps?: SpeedBump[];
  oilSlicks?: OilSlick[];
  checkpoints?: CheckpointItem[];
  trafficLights?: TrafficLight[];
  pedestrians?: Pedestrian[];
  streetLamps?: StreetLamp[];
  parTime3: number;
  parTime2: number;
  timeLimit: number;
  coinReward: number;
  isCustom?: boolean;
}

export interface CarSpec {
  id: string;
  body: CarBodyType;
  name: string;
  nameEn: string;
  w: number;
  h: number;
  rozvor: number;
  accel: number;
  maxSpeed: number;
  maxReverse: number;
  brakePower: number;
  maxSteer: number;
  grip: number;
  price: number;
  defaultColor: string;
}

export interface UpgradeLevels {
  engine: number; // 0..3
  brakes: number; // 0..3
  steering: number; // 0..3
  grip: number; // 0..3
}

export interface CarCustomization {
  color: string;
  decal: DecalStyle;
  spoiler: SpoilerStyle;
  rim: RimStyle;
  neon: string; // '' for off
  horn: HornStyle;
  smokeColor?: string; // '' or hex for colored tire smoke
  finish?: PaintFinish;
  roof?: RoofStyle;
  tint?: WindowTint;
  bodykit?: BodyKitStyle;
  headlightColor?: string; // '' for warm halogen default
  caliperColor?: string; // accent color on brake pads/details
}

export interface CarState {
  x: number;
  y: number;
  w: number;
  h: number;
  rozvor: number;
  uhel: number;
  uhelKol: number;
  vx: number;
  vy: number;
  v: number;
  brzdi: boolean;
  couva: boolean;
  driftuje: boolean;
  gear: Gear;
  damage: number; // 0..5
}

export interface GhostFrame {
  x: number;
  y: number;
  uhel: number;
}

export interface TrackConfig {
  tempo: number;
  typ: OscillatorType;
  harmonieTyp: OscillatorType;
  hlasitost: number;
  noty: number[];
}

export interface LevelRecord {
  completed: boolean;
  stars: number; // 0..3
  bestTime: number | null;
  fewestBumps: number | null;
  bestCoins: number;
}

export interface Keybinds {
  up: string;
  down: string;
  left: string;
  right: string;
  handbrake: string;
  horn: string;
  siren: string;
  boost: string;
}

export interface GameSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  musicEnabled: boolean;
  transmission: TransmissionMode;
  steeringSensitivity: number; // 0.6..1.5
  showSensors: boolean;
  showGhost: boolean;
  showReverseCamera?: boolean;
  language: Language;
  keybinds?: Keybinds;
}

export interface DailyQuest {
  id: string;
  kind: 'clean_parks' | 'coins' | 'drift_sec' | 'complete_levels';
  titleCs: string;
  titleEn: string;
  target: number;
  progress: number;
  reward: number;
  claimed: boolean;
}

export interface ProfileStats {
  totalBumps: number;
  totalDistanceM: number;
  totalPlayTimeSec: number;
  totalHonks: number;
  totalDriftSec: number;
  totalCoinsEarned: number;
  levelsCompletedTotal: number;
}

export interface AchievementDef {
  id: string;
  titleCs: string;
  titleEn: string;
  descCs: string;
  descEn: string;
  reward: number;
}

export interface SaveData {
  version: number;
  coins: number;
  selectedCarId: string;
  unlockedCars: string[];
  customization: CarCustomization;
  upgrades: UpgradeLevels;
  records: Record<string, LevelRecord>;
  ghosts: Record<string, GhostFrame[]>;
  achievements: string[];
  customLevels: LevelData[];
  stats: ProfileStats;
  settings: GameSettings;
  devUnlockedAll?: boolean;
  dailyDate?: string;
  dailyQuests?: DailyQuest[];
  dailyChallengeClaimedDate?: string;
  playerName?: string;
}

export interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
  color?: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape?: 'rect' | 'circle';
}

export interface HornWave {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

export interface TouchInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  handbrake: boolean;
}

export type EditorTool =
  | 'wall'
  | 'parked'
  | 'cone'
  | 'coin'
  | 'gate'
  | 'bump'
  | 'oil'
  | 'checkpoint'
  | 'traffic'
  | 'start'
  | 'box'
  | 'erase';

export interface SensorReading {
  fl: number; // 0..1 proximity (1 = touching)
  fr: number;
  rl: number;
  rr: number;
}

export interface GameSnapshot {
  screen: GameScreen;
  mode: GameMode;
  levelId: string;
  levelIndex: number;
  levelName: string;
  levelTheme: EnvTheme;
  isCustomLevel: boolean;
  totalLevels: number;
  speedKmh: number;
  gear: Gear;
  time: number;
  timeLimit: number;
  bumps: number;
  damage: number;
  coinsCollected: number;
  coinsTotal: number;
  completed: boolean;
  failed: boolean;
  failReason: '' | 'time' | 'hit';
  earnedStars: number;
  earnedCoins: number;
  newBestTime: boolean;
  newlyUnlockedAchievements: string[];
  insideBox: boolean;
  wrongDirection: boolean;
  requiredDir: ParkDirection;
  sensors: SensorReading;
  gamepadConnected: boolean;
  musicEnabled: boolean;
  save: SaveData;
  allLevels: LevelData[];
  editorTool: EditorTool;
  editorTheme: EnvTheme;
  editorBoxDir: ParkDirection;
  editorDirty: boolean;
  devModeActive: boolean;
  toastText: string;
  nitroFuel: number; // 0..100
  sirenActive: boolean;
  canUseSiren: boolean;
  checkpointsDone: number;
  checkpointsTotal: number;
  isDailyChallenge: boolean;
  dailyChallengeLevelIdx: number;
  dailyChallengeDone: boolean;
  onOilSlick: boolean;
  // Freecam state
  freecamPurchased: boolean;
  freecamActive: boolean;
  freecamPrice: number;
  // Multiplayer summary
  mpConnected: boolean;
  mpRoomCode: string;
  mpPlayerCount: number;
}
