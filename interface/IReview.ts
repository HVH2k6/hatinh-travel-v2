export interface IReview {
  id: string;
  user: {
    id: string;
    name: string;
    avatar_url: string;
  };
  rating: number;
  review_content: string | null;
  list_image: string[];
  reply_message: string | null;
  pin: boolean;
  helpful_count?: number;
  is_helpful?: boolean;
  created_at: string;
}

export interface IStoreReviewBody {
  type: 'product' | 'shop' | 'location';
  id: string;
  rating: number;
  review_content?: string;
  list_image?: string;
}

export interface IRatingSummary {
  avg: number;
  count: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}
