package models

import "time"

// PromoCode maps to the PostgreSQL promo_codes table.
type PromoCode struct {
	ID             int        `json:"id"`
	Code           string     `json:"code"`
	Description    *string    `json:"description"`
	DiscountType   string     `json:"discount_type"`
	DiscountValue  int        `json:"discount_value"`
	MinOrderAmount int        `json:"min_order_amount"`
	MaxDiscount    *int       `json:"max_discount"`
	IsActive       bool       `json:"is_active"`
	ExpiresAt      *time.Time `json:"expires_at"`
}

// ValidatePromoRequest is the payload for POST /api/promo/validate.
type ValidatePromoRequest struct {
	Code     string `json:"code" binding:"required"`
	Subtotal *int   `json:"subtotal" binding:"required,gte=0"`
}

// PromoValidationResult represents a validated promo discount summary.
type PromoValidationResult struct {
	Code           string  `json:"code"`
	Description    *string `json:"description"`
	DiscountType   string  `json:"discount_type"`
	DiscountValue  int     `json:"discount_value"`
	DiscountAmount int     `json:"discount_amount"`
	FinalSubtotal  int     `json:"final_subtotal"`
}

// OrderItem maps to the PostgreSQL order_items table.
type OrderItem struct {
	ID               int     `json:"id"`
	OrderID          int     `json:"order_id"`
	ProductID        *int    `json:"product_id"`
	ProductVariantID *int    `json:"product_variant_id"`
	ProductName      string  `json:"product_name"`
	ColorName        string  `json:"color_name"`
	Size             string  `json:"size"`
	Quantity         int     `json:"quantity"`
	UnitPrice        int     `json:"unit_price"`
	LineTotal        int     `json:"line_total"`
	ImageURL         *string `json:"image_url"`
}

// Order maps to the PostgreSQL orders table.
type Order struct {
	ID                 int         `json:"id"`
	OrderNumber        string      `json:"order_number"`
	UserID             *int        `json:"user_id"`
	CustomerEmail      string      `json:"customer_email"`
	ShippingName       string      `json:"shipping_name"`
	ShippingPhone      string      `json:"shipping_phone"`
	ShippingAddress    string      `json:"shipping_address"`
	ShippingCity       string      `json:"shipping_city"`
	ShippingPostalCode string      `json:"shipping_postal_code"`
	DeliveryMethod     string      `json:"delivery_method"`
	PaymentMethod      string      `json:"payment_method"`
	PaymentStatus      string      `json:"payment_status"`
	OrderStatus        string      `json:"order_status"`
	PromoCode          *string     `json:"promo_code"`
	Subtotal           int         `json:"subtotal"`
	DiscountAmount     int         `json:"discount_amount"`
	ShippingFee        int         `json:"shipping_fee"`
	TotalAmount        int         `json:"total_amount"`
	TrackingNumber     *string     `json:"tracking_number"`
	EstimatedDelivery  *time.Time  `json:"estimated_delivery"`
	CreatedAt          time.Time   `json:"created_at"`
	UpdatedAt          time.Time   `json:"updated_at"`
	Items              []OrderItem `json:"items"`
}

// CheckoutRequest is the payload for POST /api/orders/checkout.
type CheckoutRequest struct {
	CustomerEmail      string  `json:"customer_email" binding:"required,email"`
	ShippingName       string  `json:"shipping_name" binding:"required"`
	ShippingPhone      string  `json:"shipping_phone" binding:"required"`
	ShippingAddress    string  `json:"shipping_address" binding:"required"`
	ShippingCity       string  `json:"shipping_city" binding:"required"`
	ShippingPostalCode string  `json:"shipping_postal_code" binding:"required"`
	DeliveryMethod     string  `json:"delivery_method" binding:"required,oneof=standard express"`
	PaymentMethod      string  `json:"payment_method" binding:"required,oneof=card upi ewallet cod"`
	PromoCode          *string `json:"promo_code"`
}

// TrackOrderRequest is the payload for POST /api/orders/track.
type TrackOrderRequest struct {
	OrderNumber string `json:"order_number" binding:"required"`
	Email       string `json:"email" binding:"required,email"`
}

// TrackOrderResponse represents the public order tracking payload including return eligibility.
type TrackOrderResponse struct {
	Order
	CanReturn bool `json:"can_return"`
}

// OrderReturn maps to the PostgreSQL order_returns table.
type OrderReturn struct {
	ID             int       `json:"id"`
	OrderID        int       `json:"order_id"`
	OrderItemID    int       `json:"order_item_id"`
	UserID         *int      `json:"user_id"`
	Reason         string    `json:"reason"`
	ResolutionType string    `json:"resolution_type"`
	ExchangeSize   *string   `json:"exchange_size"`
	Notes          *string   `json:"notes"`
	ProofImageURL  *string   `json:"proof_image_url"`
	Status         string    `json:"status"`
	CreatedAt      time.Time `json:"created_at"`
}

// OrderReturnDetail represents an order return enriched with order and item metadata for GET /api/returns.
type OrderReturnDetail struct {
	OrderReturn
	OrderNumber string  `json:"order_number"`
	ProductName string  `json:"product_name"`
	Size        string  `json:"size"`
	ColorName   string  `json:"color_name"`
	ImageURL    *string `json:"image_url"`
}

// CreateReturnRequest is the payload for POST /api/returns.
type CreateReturnRequest struct {
	OrderNumber    string  `json:"order_number" binding:"required"`
	Email          string  `json:"email" binding:"omitempty,email"`
	OrderItemID    int     `json:"order_item_id" binding:"required,gt=0"`
	Reason         string  `json:"reason" binding:"required"`
	ResolutionType string  `json:"resolution_type" binding:"required,oneof=exchange refund"`
	ExchangeSize   *string `json:"exchange_size"`
	Notes          *string `json:"notes"`
	ProofImageURL  *string `json:"proof_image_url"`
}

// SupportTicket maps to the PostgreSQL support_tickets table.
type SupportTicket struct {
	ID          int       `json:"id"`
	UserID      *int      `json:"user_id"`
	Name        string    `json:"name"`
	Email       string    `json:"email"`
	OrderNumber *string   `json:"order_number"`
	Subject     string    `json:"subject"`
	Message     string    `json:"message"`
	CreatedAt   time.Time `json:"created_at"`
}

// CreateSupportTicketRequest is the payload for POST /api/support.
type CreateSupportTicketRequest struct {
	Name        string  `json:"name" binding:"required"`
	Email       string  `json:"email" binding:"required,email"`
	OrderNumber *string `json:"order_number"`
	Subject     string  `json:"subject" binding:"required"`
	Message     string  `json:"message" binding:"required"`
}
