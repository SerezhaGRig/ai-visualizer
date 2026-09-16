export interface Product {
  id: string;
  name: string;
  description: string;
  longDescription: string;
  price: number;
  category: Category;
  style: Style;
  image: string;
  rating: number;
  reviews: number;
  designer: string;
  features: string[];
  dimensions: string;
  materials: string[];
  inStock: boolean;
}

export type Category =
  | 'Living Room'
  | 'Bedroom'
  | 'Kitchen'
  | 'Bathroom'
  | 'Dining Room'
  | 'Office'
  | 'Nursery'
  | 'Meditation';

export type Style =
  | 'Modern'
  | 'Scandinavian'
  | 'Industrial'
  | 'Minimalist'
  | 'Luxury'
  | 'Zen';

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating' | 'name';

export interface FilterState {
  categories: Category[];
  styles: Style[];
  priceRange: [number, number];
  searchQuery: string;
  sortBy: SortOption;
}
