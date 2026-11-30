/** Modelos de dominio — Recuperatorio TP1 Programación IV (2026) */

export type Permission =
  | 'catalog' | 'functions' | 'products' | 'reports'
  | 'validation' | 'proposals' | 'waitlist' | 'roles' | 'settings';

export const ALL_PERMISSIONS: Permission[] = [
  'catalog', 'functions', 'products', 'reports', 'validation', 'proposals', 'waitlist', 'roles', 'settings',
];

export type SeatType = 'standard' | 'vip' | 'accessible';
export type SeatStatus = 'available' | 'hold' | 'occupied';
export type PurchaseStatus = 'completed' | 'cancelled' | 'cancelled_by_cinema';

export interface Movie {
  id: string;
  title: string;
  synopsis: string;
  image_url: string;
  duration_min: number;
  age_rating: number | null;      // 13, 18 o null
  genres: string[];               // una película puede tener varios géneros
  price: number;                  // precio normal
  preventa_price: number;         // precio especial de preventa
  preventa_enabled: boolean;      // configurable película por película
  release_date: string | null;    // ISO date
  is_upcoming: boolean;
  total_sales: number;
  created_at: string;
}

export interface MovieFunction {
  id: string;
  movie_id: string;
  room: string;
  start_time: string;             // ISO
  end_time: string;               // ISO
  format: '2D' | '3D' | '4D' | '5D';
  language: 'castellano' | 'subtitulada';
  price_base: number;
  status: 'scheduled' | 'cancelled';
  created_by?: string;
  created_at: string;
}

export interface Seat {
  id: string;
  function_id: string;
  row: string;                    // A..T
  col: number;
  block: 1 | 2 | 3;
  type: SeatType;
  status: SeatStatus;
  price_modifier: number;
  hold_by?: string;
  hold_until?: string;
}

export interface PurchaseItem {
  id: string;
  type: 'entry' | 'candy' | 'combo';
  seat_id?: string;
  seat_label?: string;
  product_id?: string;
  product_name?: string;
  quantity: number;
  price: number;
}

export interface Purchase {
  id: string;
  user_id: string | null;         // null = compra anónima
  function_id: string;
  total: number;
  discount: number;
  credit_used: number;
  status: PurchaseStatus;
  qr_code: string;
  entry_validated: boolean;
  candy_delivered: boolean;
  items: PurchaseItem[];
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  name: string;
  surname: string;
  birth_date?: string;
  blood_type?: string;
  eye_color?: string;
  vacation_days?: number;
  role: string;                   // 'admin' | 'employee' | 'client' | id de rol personalizado
  points: number;
  credits: number;
  created_at: string;
}

export interface CustomRole {
  id: string;
  name: string;
  permissions: Permission[];
  created_at: string;
}

export interface Review {
  id: string;
  movie_id: string;
  user_id: string;
  user_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface MovieProposal {
  id: string;
  user_id: string;
  user_email: string;
  title: string;
  description: string;
  reason: string;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
}

export interface CandyProduct {
  id: string;
  name: string;
  category: string;
  price: number;
  image_url: string;
  active: boolean;
}

export interface Combo {
  id: string;
  name: string;
  description: string;
  price: number;
  active: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  percentage: number;
  target: 'all' | 'over50' | 'first';
  active: boolean;
}

export interface LoyaltyReward {
  id: string;
  name: string;
  description: string;
  points_cost: number;
  type: 'entry' | 'candy';
  active: boolean;
}

export interface Redemption {
  id: string;
  user_id: string;
  reward_id: string;
  reward_name: string;
  points_cost: number;
  created_at: string;
}

export interface WaitlistEntry {
  id: string;
  function_id: string;
  user_id: string;
  user_name: string;
  position: number;
  status: 'waiting' | 'notified' | 'expired' | 'purchased';
  expires_at?: string;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  body: string;
  read: boolean;
  link?: string;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  user_id?: string;
  user_name: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  details?: string;
  created_at: string;
}

export interface UpcomingAlert {
  id: string;
  movie_id: string;
  user_id: string;
  created_at: string;
}

export interface CartLine {
  kind: 'seat' | 'product' | 'combo';
  id: string;
  label: string;
  price: number;
  quantity: number;
  functionId?: string;
  row?: string;
  col?: number;
  type?: SeatType;
}

export interface AppState {
  movies: Movie[];
  functions: MovieFunction[];
  seats: Seat[];
  purchases: Purchase[];
  profiles: Profile[];
  roles: CustomRole[];
  reviews: Review[];
  proposals: MovieProposal[];
  products: CandyProduct[];
  combos: Combo[];
  coupons: Coupon[];
  rewards: LoyaltyReward[];
  redemptions: Redemption[];
  waitlists: WaitlistEntry[];
  notifications: AppNotification[];
  alerts: UpcomingAlert[];
  logs: ActivityLog[];
}

export type TableName = keyof AppState;
