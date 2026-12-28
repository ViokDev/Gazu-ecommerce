export interface User {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  created_at: string;
  updated_at: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Address {
  id: number;
  user_id: number;
  label: string;
  recipient_name: string;
  phone: string;
  street_address: string;
  city: string;
  state: string | null;
  postal_code: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  tagline: string | null;
  image_url: string | null;
  sort_order: number;
  created_at: string;
}

export interface ColorOption {
  color_name: string;
  color_hex: string;
}

export interface SizeOption {
  size: string;
  in_stock: boolean;
}

export interface ProductVariant {
  id: number;
  product_id: number;
  color_name: string;
  color_hex: string;
  size: string;
  stock: number;
  sku: string;
  image_urls: string[];
}

export interface Product {
  id: number;
  category_id: number;
  category_name: string;
  category_slug: string;
  name: string;
  slug: string;
  subtitle: string | null;
  price: number;
  original_price: number | null;
  is_best_seller: boolean;
  is_new_in: boolean;
  rating: number;
  review_count: number;
  thumbnail_url: string;
  colors: ColorOption[];
  sizes: SizeOption[];
  variants: ProductVariant[];
}

export interface ProductDetail extends Product {
  description: string;
  fabric_care: string | null;
  model_info: string | null;
  created_at: string;
  related_products: Product[];
}

export interface WishlistItem extends Product {
  wishlisted_at: string;
}

export interface CartItem {
  cart_item_id: number;
  product_id: number;
  product_variant_id: number;
  product_name: string;
  product_slug: string;
  color_name: string;
  color_hex: string;
  size: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  available_stock: number;
  image_url: string;
}

export interface CartResponse {
  items: CartItem[];
  subtotal: number;
  total_items: number;
  free_delivery_threshold: number;
  free_delivery_remaining: number;
  is_free_delivery: boolean;
}

export interface PromoValidation {
  code: string;
  description: string | null;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  discount_amount: number;
  final_subtotal: number;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number | null;
  product_variant_id: number | null;
  product_name: string;
  color_name: string;
  size: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  image_url: string | null;
}

export interface Order {
  id: number;
  order_number: string;
  user_id: number | null;
  customer_email: string;
  shipping_name: string;
  shipping_phone: string;
  shipping_address: string;
  shipping_city: string;
  shipping_postal_code: string;
  delivery_method: "standard" | "express";
  payment_method: "card" | "upi" | "ewallet" | "cod";
  payment_status: string;
  order_status: string;
  promo_code: string | null;
  subtotal: number;
  discount_amount: number;
  shipping_fee: number;
  total_amount: number;
  tracking_number: string | null;
  estimated_delivery: string | null;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

export interface TrackOrderResponse extends Order {
  can_return: boolean;
}

export interface OrderReturn {
  id: number;
  order_id: number;
  order_item_id: number;
  user_id: number | null;
  reason: string;
  resolution_type: "exchange" | "refund";
  exchange_size: string | null;
  notes: string | null;
  proof_image_url: string | null;
  status: string;
  created_at: string;
  order_number?: string;
  product_name?: string;
  size?: string;
  color_name?: string;
  image_url?: string | null;
}
