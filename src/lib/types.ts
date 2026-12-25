export type MediaKind = "series" | "movie";

export interface StreamSource {
  url: string;
  language: string;
  quality: string;
  type: string;
  serverName?: string;
  order?: number;
}

export interface MediaMeta {
  title: string;
  original_name?: string;
  genres: string[];
  tags: string[];
  year: string;
  running_time: string;
  story: string;
  director: string[];
  cast: string[];
  rating: number;
  languages: string;
  status: string;
  total_seasons?: number;
  total_episodes?: number;
}

export interface EpisodeItem {
  season: number;
  episode: number;
  title: string;
  image: string | null;
  sources: StreamSource[];
}

export interface SeasonItem {
  season: number;
  episodes: EpisodeItem[];
}

export interface MediaSummary {
  id: string;
  slug: string;
  kind: MediaKind;
  url: string;
  poster: string | null;
  backdrop: string | null;
  trailer: string | null;
  meta: MediaMeta;
}

export interface SeriesDetail extends MediaSummary {
  seasons: SeasonItem[];
}

export interface MovieDetail extends MediaSummary {
  sources: StreamSource[];
}

export interface PaginatedCatalog {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  items: MediaSummary[];
}

export interface WatchlistEntry {
  slug: string;
  kind: MediaKind;
  title: string;
  poster: string;
  year: string;
  created_at: string;
}

export interface ContinueEntry {
  slug: string;
  kind: MediaKind;
  title: string;
  poster: string;
  season: number;
  episode: number;
  updated_at: string;
}

export interface CommentEntry {
  id: string;
  slug: string;
  kind: MediaKind;
  author_name: string;
  body: string;
  created_at: string;
  user_id?: string;
}
