export type CarStatus = 'available' | 'reserved' | 'sold' | 'inactive';

export const CAR_STATUSES: CarStatus[] = ['available', 'reserved', 'sold', 'inactive'];

export const STATUS_LABELS: Record<CarStatus, string> = {
  available: 'Available',
  reserved: 'Reserved',
  sold: 'Sold',
  inactive: 'Inactive',
};

export const FUEL_TYPES = [
  'Petrol',
  'Diesel',
  'CNG',
  'Petrol + CNG',
  'Electric',
  'Hybrid',
  'LPG',
] as const;

export const TRANSMISSIONS = ['Manual', 'Automatic', 'AMT', 'CVT', 'DCT'] as const;

export const BODY_TYPES = [
  'Hatchback',
  'Sedan',
  'Compact SUV',
  'SUV',
  'MUV / MPV',
  'Coupe',
  'Convertible',
  'Pickup',
  'Van',
] as const;

export const CONDITIONS = ['Excellent', 'Very good', 'Good', 'Fair'] as const;

export const OWNERSHIP_OPTIONS = [
  'First owner',
  'Second owner',
  'Third owner',
  'Fourth owner or more',
] as const;

export interface CarImage {
  id: string;
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
}

export interface Car {
  id: string;
  slug: string;
  make: string;
  model: string;
  variant: string | null;
  manufacturingYear: number | null;
  registrationYear: number | null;
  price: number | null;
  priceNegotiable: boolean;
  fuelType: string | null;
  transmission: string | null;
  kilometers: number | null;
  ownership: string | null;
  color: string | null;
  bodyType: string | null;
  registrationState: string | null;
  engineDetails: string | null;
  description: string | null;
  features: string[];
  condition: string | null;
  location: string | null;
  status: CarStatus;
  featured: boolean;
  showInSoldGallery: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  images: CarImage[];
  createdAt: string;
  updatedAt: string;
}

export interface CarFacets {
  makes: string[];
  models: string[];
  bodyTypes: string[];
  fuelTypes: string[];
  transmissions: string[];
  minPrice: number | null;
  maxPrice: number | null;
  minYear: number | null;
  maxYear: number | null;
  maxKm: number | null;
}

export type CarSort = 'newest' | 'price-asc' | 'price-desc' | 'year-desc' | 'km-asc';

export interface CarQuery {
  q?: string;
  make?: string;
  model?: string;
  minPrice?: number;
  maxPrice?: number;
  minYear?: number;
  maxYear?: number;
  fuelType?: string;
  transmission?: string;
  bodyType?: string;
  maxKm?: number;
  status?: CarStatus | 'available,reserved';
  featured?: boolean;
  sort?: CarSort;
  page?: number;
  perPage?: number;
}

export interface CarListResponse {
  cars: Car[];
  total: number;
  page: number;
  perPage: number;
  facets: CarFacets;
}

export interface Service {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  imageUrl: string | null;
  sortOrder: number;
  visible: boolean;
}

export interface Review {
  id: string;
  author: string;
  rating: number;
  text: string;
  reviewedAt: string | null;
}

export interface GoogleReview {
  id: string;
  author: string;
  authorUrl: string | null;
  rating: number;
  text: string | null;
  relativeTime: string | null;
  publishedAt: string | null;
}

export interface GoogleReviewsResponse {
  rating: number | null;
  totalReviews: number;
  googleMapsUri: string | null;
  reviews: GoogleReview[];
}

export interface AddressSettings {
  plusCode: string;
  line1: string;
  area: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface Settings {
  businessName: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  email: string;
  hours: string;
  address: AddressSettings;
  mapsQuery: string;
  googleProfileUrl: string;
  justdialUrl: string;
  social: {
    instagram: string;
    facebook: string;
    youtube: string;
  };
  hero: {
    enabled: boolean;
    headline: string;
    highlight: string;
    subheadline: string;
    videoUrl: string;
    videoUrlMobile: string;
    posterUrl: string;
    posterMobileUrl: string;
  };
  announcement: {
    enabled: boolean;
    text: string;
    href: string;
  };
  sellBanner: {
    heading: string;
    body: string;
    imageUrl: string;
  };
  serviceBanner: {
    heading: string;
    body: string;
    imageUrl: string;
  };
  seo: {
    titleSuffix: string;
    defaultTitle: string;
    defaultDescription: string;
    ogImage: string;
  };
  reviews: {
    googleCount: number;
    googleUrl: string;
  };
  branding: {
    accent: string;
  };
}

export interface PublicBootstrap {
  settings: Settings;
  featured: Car[];
  services: Service[];
  inventory: {
    available: number;
    reserved: number;
    sold: number;
    total: number;
  };
}

export interface AdminIdentity {
  id: string;
  email: string;
}

export interface AdminOverview {
  totals: {
    cars: number;
    available: number;
    reserved: number;
    sold: number;
    inactive: number;
    featured: number;
    images: number;
  };
  engagement: {
    whatsapp: number;
    calls: number;
    whatsapp7d: number;
    calls7d: number;
    tracked: boolean;
  };
  recent: Car[];
  setupRequired: boolean;
}

export interface ApiError {
  ok: false;
  error: string;
  fields?: Record<string, string>;
}
