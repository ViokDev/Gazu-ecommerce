package models

import "time"

// Category maps to the PostgreSQL categories table.
type Category struct {
	ID        int       `json:"id"`
	Name      string    `json:"name"`
	Slug      string    `json:"slug"`
	Tagline   *string   `json:"tagline"`
	ImageURL  *string   `json:"image_url"`
	SortOrder int       `json:"sort_order"`
	CreatedAt time.Time `json:"created_at"`
}

// ColorOption represents a unique color swatch available for a product.
type ColorOption struct {
	ColorName string `json:"color_name"`
	ColorHex  string `json:"color_hex"`
}

// SizeOption represents a unique size and its aggregate availability for a product.
type SizeOption struct {
	Size    string `json:"size"`
	InStock bool   `json:"in_stock"`
}

// ProductVariant maps to the PostgreSQL product_variants table.
type ProductVariant struct {
	ID        int      `json:"id"`
	ProductID int      `json:"product_id"`
	ColorName string   `json:"color_name"`
	ColorHex  string   `json:"color_hex"`
	Size      string   `json:"size"`
	Stock     int      `json:"stock"`
	SKU       string   `json:"sku"`
	ImageURLs []string `json:"image_urls"`
}

// Product represents a catalog product item with variant summaries for listing and quick-add.
type Product struct {
	ID            int              `json:"id"`
	CategoryID    int              `json:"category_id"`
	CategoryName  string           `json:"category_name"`
	CategorySlug  string           `json:"category_slug"`
	Name          string           `json:"name"`
	Slug          string           `json:"slug"`
	Subtitle      *string          `json:"subtitle"`
	Price         int              `json:"price"`
	OriginalPrice *int             `json:"original_price"`
	IsBestSeller  bool             `json:"is_best_seller"`
	IsNewIn       bool             `json:"is_new_in"`
	Rating        float64          `json:"rating"`
	ReviewCount   int              `json:"review_count"`
	ThumbnailURL  string           `json:"thumbnail_url"`
	Colors        []ColorOption    `json:"colors"`
	Sizes         []SizeOption     `json:"sizes"`
	Variants      []ProductVariant `json:"variants"`
}

// ProductDetail represents the full Product Detail Page (PDP) response.
type ProductDetail struct {
	ID              int              `json:"id"`
	CategoryID      int              `json:"category_id"`
	CategoryName    string           `json:"category_name"`
	CategorySlug    string           `json:"category_slug"`
	Name            string           `json:"name"`
	Slug            string           `json:"slug"`
	Subtitle        *string          `json:"subtitle"`
	Description     string           `json:"description"`
	FabricCare      *string          `json:"fabric_care"`
	ModelInfo       *string          `json:"model_info"`
	Price           int              `json:"price"`
	OriginalPrice   *int             `json:"original_price"`
	IsBestSeller    bool             `json:"is_best_seller"`
	IsNewIn         bool             `json:"is_new_in"`
	Rating          float64          `json:"rating"`
	ReviewCount     int              `json:"review_count"`
	CreatedAt       time.Time        `json:"created_at"`
	ThumbnailURL    string           `json:"thumbnail_url"`
	Colors          []ColorOption    `json:"colors"`
	Sizes           []SizeOption     `json:"sizes"`
	Variants        []ProductVariant `json:"variants"`
	RelatedProducts []Product        `json:"related_products"`
}

// ProductFilter holds optional filter and sort parameters for listing products.
type ProductFilter struct {
	Category     string
	Search       string
	Size         string
	Color        string
	MinPrice     *int
	MaxPrice     *int
	IsBestSeller bool
	IsNewIn      bool
	Sort         string
}

// WishlistItem represents a wishlisted product with pricing and variant options for Move to Cart.
type WishlistItem struct {
	Product
	WishlistedAt time.Time `json:"wishlisted_at"`
}

// WishlistToggleRequest is the payload for POST /api/wishlist/toggle.
type WishlistToggleRequest struct {
	ProductID int `json:"product_id" binding:"required,gt=0"`
}

// StockNotification maps to the PostgreSQL stock_notifications table.
type StockNotification struct {
	ID               int       `json:"id"`
	ProductVariantID int       `json:"product_variant_id"`
	Email            string    `json:"email"`
	IsNotified       bool      `json:"is_notified"`
	CreatedAt        time.Time `json:"created_at"`
}

// StockNotificationRequest is the payload for POST /api/stock-notifications.
type StockNotificationRequest struct {
	ProductVariantID int    `json:"product_variant_id" binding:"required,gt=0"`
	Email            string `json:"email" binding:"required,email"`
}
