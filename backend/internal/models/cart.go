package models

// CartOwner identifies either a logged-in user or a guest session for cart operations.
type CartOwner struct {
	UserID    *int
	SessionID *string
}

// CartItem represents a single line item in the shopping cart.
type CartItem struct {
	CartItemID       int    `json:"cart_item_id"`
	ProductID        int    `json:"product_id"`
	ProductVariantID int    `json:"product_variant_id"`
	ProductName      string `json:"product_name"`
	ProductSlug      string `json:"product_slug"`
	ColorName        string `json:"color_name"`
	ColorHex         string `json:"color_hex"`
	Size             string `json:"size"`
	UnitPrice        int    `json:"unit_price"`
	Quantity         int    `json:"quantity"`
	LineTotal        int    `json:"line_total"`
	AvailableStock   int    `json:"available_stock"`
	ImageURL         string `json:"image_url"`
}

// CartResponse represents the full cart state including free delivery progress.
type CartResponse struct {
	Items                 []CartItem `json:"items"`
	Subtotal              int        `json:"subtotal"`
	TotalItems            int        `json:"total_items"`
	FreeDeliveryThreshold int        `json:"free_delivery_threshold"`
	FreeDeliveryRemaining int        `json:"free_delivery_remaining"`
	IsFreeDelivery        bool       `json:"is_free_delivery"`
}

// AddToCartRequest is the payload for POST /api/cart/items.
type AddToCartRequest struct {
	ProductVariantID int `json:"product_variant_id" binding:"required,gt=0"`
	Quantity         int `json:"quantity" binding:"required,gt=0"`
}

// UpdateCartItemRequest is the payload for PATCH /api/cart/items/:id.
type UpdateCartItemRequest struct {
	Quantity *int `json:"quantity" binding:"required"`
}
