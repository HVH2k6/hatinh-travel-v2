export interface AttractionAddress {
  ward: string | null;
  district: string | null;
  address_detail: string;
  map_url: string | null;
}

export type AttractionStatus = 'open' | 'temporarily_closed' | 'seasonal';

export interface RatingInfo {
  avg: number;
  count: number;
}

export interface AttractionAmenity {
  code: string;
  icon: string | null;
  name: string;
}

export interface AttractionTicket {
  id: string;
  label: string;
  note: string | null;
  price: number;
}

export interface TouristAttraction {
  id: string;
  image: string | null;
  sub_image: string[] | null;
  name: string;
  slug: string;
  slugs?: Record<string, string>;
  description: string;
  category: string | null;
  type: string | null;
  type_id?: string | null;
  address: AttractionAddress;
  opening_time: string | null;
  closing_time: string | null;
  min_price: number;
  max_price: number;
  phone_number: string | null;
  website: string | null;
  is_featured: boolean;
  view_count: number;
  // Phase 3
  location?: { lat: number; lng: number } | null;
  status?: AttractionStatus;
  status_note?: string | null;
  best_months?: number[];
  rating?: RatingInfo;
  amenities?: AttractionAmenity[];
  tickets?: AttractionTicket[];
  exhibit_spaces?: {
    id: string;
    slug: string;
    name: string;
    item_count: number;
    cover_image?: string | null;
  }[];
}

export interface AttractionApiResponse {
  success: boolean;
  current_language: string;
  sort_by: string;
  data: TouristAttraction[];
  pagination: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  } | null;
}
