package repositories

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"math/big"
	"strings"
	"time"

	"gazu-backend/internal/models"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	ExpressShippingFee = 149
	StandardShipping   = 99
	ReturnWindowDays   = 15
)

var (
	ErrEmptyCart           = errors.New("your cart is empty")
	ErrOrderNotFound       = errors.New("order not found")
	ErrOrderItemNotFound   = errors.New("order item not found in this order")
	ErrOrderNotDelivered   = errors.New("returns are only available for delivered orders")
	ErrReturnWindowExpired = errors.New("15-day return window has expired")
)

// ValidationError carries a user-facing 400 error message from business rule validation.
type ValidationError struct {
	Message string
}

func (e *ValidationError) Error() string {
	return e.Message
}

type queryRower interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

// OrderRepository handles PostgreSQL persistence for promo codes, orders, and order returns.
type OrderRepository struct {
	pool *pgxpool.Pool
}

// NewOrderRepository creates a new OrderRepository.
func NewOrderRepository(pool *pgxpool.Pool) *OrderRepository {
	return &OrderRepository{pool: pool}
}

// ValidatePromoCode validates a promo code against subtotal and returns discount details.
func (r *OrderRepository) ValidatePromoCode(ctx context.Context, code string, subtotal int) (*models.PromoValidationResult, error) {
	return validatePromoWithQuerier(ctx, r.pool, code, subtotal)
}

// Checkout converts the caller's cart into an order inside a single atomic PostgreSQL transaction.
func (r *OrderRepository) Checkout(ctx context.Context, owner models.CartOwner, req models.CheckoutRequest) (*models.Order, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	type lockedCartRow struct {
		VariantID int
		Quantity  int
	}

	ownerCond, ownerArg := cartOwnerWhere("", owner, 1)
	cartQuery := fmt.Sprintf(`
		SELECT product_variant_id, quantity
		FROM cart_items
		WHERE %s
		ORDER BY id ASC
		FOR UPDATE
	`, ownerCond)

	rows, err := tx.Query(ctx, cartQuery, ownerArg)
	if err != nil {
		return nil, err
	}

	cartRows := make([]lockedCartRow, 0)
	for rows.Next() {
		var cr lockedCartRow
		if err := rows.Scan(&cr.VariantID, &cr.Quantity); err != nil {
			rows.Close()
			return nil, err
		}
		cartRows = append(cartRows, cr)
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return nil, err
	}
	rows.Close()

	if len(cartRows) == 0 {
		return nil, ErrEmptyCart
	}

	type snapshotItem struct {
		ProductID        int
		ProductVariantID int
		ProductName      string
		ColorName        string
		Size             string
		Quantity         int
		UnitPrice        int
		ImageURL         *string
	}

	snapshots := make([]snapshotItem, 0, len(cartRows))
	subtotal := 0

	for _, cr := range cartRows {
		const lockVariantQuery = `
			SELECT pv.stock, pv.color_name, pv.size, pv.image_urls,
			       p.id, p.name, p.price, p.is_active
			FROM product_variants pv
			JOIN products p ON p.id = pv.product_id
			WHERE pv.id = $1
			FOR UPDATE OF pv
		`
		var (
			stock        int
			colorName    string
			size         string
			rawImageURLs []byte
			productID    int
			productName  string
			price        int
			isActive     bool
		)
		err := tx.QueryRow(ctx, lockVariantQuery, cr.VariantID).Scan(
			&stock,
			&colorName,
			&size,
			&rawImageURLs,
			&productID,
			&productName,
			&price,
			&isActive,
		)
		if err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				return nil, &ValidationError{Message: "one or more cart items are no longer available"}
			}
			return nil, err
		}
		if !isActive {
			return nil, &ValidationError{Message: fmt.Sprintf("%s is no longer available", productName)}
		}
		if stock < cr.Quantity {
			return nil, &ValidationError{Message: fmt.Sprintf("insufficient stock for %s (size %s)", productName, size)}
		}

		if _, err := tx.Exec(ctx, `UPDATE product_variants SET stock = stock - $1 WHERE id = $2`, cr.Quantity, cr.VariantID); err != nil {
			return nil, err
		}

		var imageURL *string
		urls := parseImageURLs(rawImageURLs)
		if len(urls) > 0 {
			first := urls[0]
			imageURL = &first
		}

		subtotal += price * cr.Quantity
		snapshots = append(snapshots, snapshotItem{
			ProductID:        productID,
			ProductVariantID: cr.VariantID,
			ProductName:      productName,
			ColorName:        colorName,
			Size:             size,
			Quantity:         cr.Quantity,
			UnitPrice:        price,
			ImageURL:         imageURL,
		})
	}

	var appliedPromoCode *string
	discountAmount := 0
	if req.PromoCode != nil {
		trimmedCode := strings.TrimSpace(*req.PromoCode)
		if trimmedCode != "" {
			promoResult, err := validatePromoWithQuerier(ctx, tx, trimmedCode, subtotal)
			if err != nil {
				return nil, err
			}
			appliedPromoCode = &promoResult.Code
			discountAmount = promoResult.DiscountAmount
		}
	}

	shippingFee := StandardShipping
	if req.DeliveryMethod == "express" {
		shippingFee = ExpressShippingFee
	} else if subtotal >= FreeDeliveryThreshold {
		shippingFee = 0
	}

	totalAmount := subtotal - discountAmount + shippingFee
	if totalAmount < 0 {
		totalAmount = 0
	}

	orderNumber, err := generateUniqueOrderNumber(ctx, tx)
	if err != nil {
		return nil, err
	}
	trackingNumber, err := generateTrackingNumber()
	if err != nil {
		return nil, err
	}

	now := time.Now()
	estimatedDays := 5
	if req.DeliveryMethod == "express" {
		estimatedDays = 2
	}
	estimatedDelivery := now.AddDate(0, 0, estimatedDays)

	paymentStatus := "paid"
	if req.PaymentMethod == "cod" {
		paymentStatus = "pending"
	}
	orderStatus := "placed"

	const insertOrderQuery = `
		INSERT INTO orders (
			order_number, user_id, customer_email,
			shipping_name, shipping_phone, shipping_address, shipping_city, shipping_postal_code,
			delivery_method, payment_method, payment_status, order_status,
			promo_code, subtotal, discount_amount, shipping_fee, total_amount,
			tracking_number, estimated_delivery
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
		RETURNING id, order_number, user_id, customer_email,
		          shipping_name, shipping_phone, shipping_address, shipping_city, shipping_postal_code,
		          delivery_method, payment_method, payment_status, order_status,
		          promo_code, subtotal, discount_amount, shipping_fee, total_amount,
		          tracking_number, estimated_delivery, created_at, updated_at
	`
	var order models.Order
	err = tx.QueryRow(
		ctx,
		insertOrderQuery,
		orderNumber,
		owner.UserID,
		req.CustomerEmail,
		req.ShippingName,
		req.ShippingPhone,
		req.ShippingAddress,
		req.ShippingCity,
		req.ShippingPostalCode,
		req.DeliveryMethod,
		req.PaymentMethod,
		paymentStatus,
		orderStatus,
		appliedPromoCode,
		subtotal,
		discountAmount,
		shippingFee,
		totalAmount,
		trackingNumber,
		estimatedDelivery,
	).Scan(
		&order.ID,
		&order.OrderNumber,
		&order.UserID,
		&order.CustomerEmail,
		&order.ShippingName,
		&order.ShippingPhone,
		&order.ShippingAddress,
		&order.ShippingCity,
		&order.ShippingPostalCode,
		&order.DeliveryMethod,
		&order.PaymentMethod,
		&order.PaymentStatus,
		&order.OrderStatus,
		&order.PromoCode,
		&order.Subtotal,
		&order.DiscountAmount,
		&order.ShippingFee,
		&order.TotalAmount,
		&order.TrackingNumber,
		&order.EstimatedDelivery,
		&order.CreatedAt,
		&order.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}

	const insertItemQuery = `
		INSERT INTO order_items (
			order_id, product_id, product_variant_id, product_name,
			color_name, size, quantity, unit_price, image_url
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		RETURNING id
	`
	order.Items = make([]models.OrderItem, 0, len(snapshots))
	for _, snap := range snapshots {
		pid := snap.ProductID
		vid := snap.ProductVariantID
		var itemID int
		if err := tx.QueryRow(
			ctx,
			insertItemQuery,
			order.ID,
			pid,
			vid,
			snap.ProductName,
			snap.ColorName,
			snap.Size,
			snap.Quantity,
			snap.UnitPrice,
			snap.ImageURL,
		).Scan(&itemID); err != nil {
			return nil, err
		}

		order.Items = append(order.Items, models.OrderItem{
			ID:               itemID,
			OrderID:          order.ID,
			ProductID:        &pid,
			ProductVariantID: &vid,
			ProductName:      snap.ProductName,
			ColorName:        snap.ColorName,
			Size:             snap.Size,
			Quantity:         snap.Quantity,
			UnitPrice:        snap.UnitPrice,
			LineTotal:        snap.UnitPrice * snap.Quantity,
			ImageURL:         snap.ImageURL,
		})
	}

	deleteCartQuery := fmt.Sprintf(`DELETE FROM cart_items WHERE %s`, ownerCond)
	if _, err := tx.Exec(ctx, deleteCartQuery, ownerArg); err != nil {
		return nil, err
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}

	return &order, nil
}

// ListByUserID returns paginated orders placed by userID ordered newest first, with items populated and total count.
func (r *OrderRepository) ListByUserID(ctx context.Context, userID int, page models.Pagination) ([]models.Order, int, error) {
	var total int
	if err := r.pool.QueryRow(ctx, `SELECT COUNT(*) FROM orders WHERE user_id = $1`, userID).Scan(&total); err != nil {
		return nil, 0, err
	}
	if total == 0 {
		return make([]models.Order, 0), 0, nil
	}

	const query = `
		SELECT id, order_number, user_id, customer_email,
		       shipping_name, shipping_phone, shipping_address, shipping_city, shipping_postal_code,
		       delivery_method, payment_method, payment_status, order_status,
		       promo_code, subtotal, discount_amount, shipping_fee, total_amount,
		       tracking_number, estimated_delivery, created_at, updated_at
		FROM orders
		WHERE user_id = $1
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3
	`
	rows, err := r.pool.Query(ctx, query, userID, page.Limit, page.Offset())
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	orders := make([]models.Order, 0)
	orderIDs := make([]int, 0)
	for rows.Next() {
		o, err := scanOrder(rows)
		if err != nil {
			return nil, 0, err
		}
		orders = append(orders, o)
		orderIDs = append(orderIDs, o.ID)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, err
	}

	if len(orders) == 0 {
		return orders, total, nil
	}

	itemsMap, err := r.fetchOrderItemsByOrderIDs(ctx, orderIDs)
	if err != nil {
		return nil, 0, err
	}

	for i := range orders {
		items := itemsMap[orders[i].ID]
		if items == nil {
			items = make([]models.OrderItem, 0)
		}
		orders[i].Items = items
	}

	return orders, total, nil
}

// GetByOrderNumber fetches a single order and its items by order_number.
func (r *OrderRepository) GetByOrderNumber(ctx context.Context, orderNumber string) (*models.Order, error) {
	const query = `
		SELECT id, order_number, user_id, customer_email,
		       shipping_name, shipping_phone, shipping_address, shipping_city, shipping_postal_code,
		       delivery_method, payment_method, payment_status, order_status,
		       promo_code, subtotal, discount_amount, shipping_fee, total_amount,
		       tracking_number, estimated_delivery, created_at, updated_at
		FROM orders
		WHERE UPPER(order_number) = UPPER($1)
	`
	order, err := scanOrder(r.pool.QueryRow(ctx, query, orderNumber))
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrOrderNotFound
		}
		return nil, err
	}

	itemsMap, err := r.fetchOrderItemsByOrderIDs(ctx, []int{order.ID})
	if err != nil {
		return nil, err
	}
	items := itemsMap[order.ID]
	if items == nil {
		items = make([]models.OrderItem, 0)
	}
	order.Items = items

	return &order, nil
}

// TrackOrder retrieves order tracking info when order_number and customer_email match case-insensitively.
func (r *OrderRepository) TrackOrder(ctx context.Context, orderNumber, email string) (*models.TrackOrderResponse, error) {
	const query = `
		SELECT id, order_number, user_id, customer_email,
		       shipping_name, shipping_phone, shipping_address, shipping_city, shipping_postal_code,
		       delivery_method, payment_method, payment_status, order_status,
		       promo_code, subtotal, discount_amount, shipping_fee, total_amount,
		       tracking_number, estimated_delivery, created_at, updated_at
		FROM orders
		WHERE UPPER(order_number) = UPPER($1) AND LOWER(customer_email) = LOWER($2)
	`
	order, err := scanOrder(r.pool.QueryRow(ctx, query, orderNumber, email))
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrOrderNotFound
		}
		return nil, err
	}

	itemsMap, err := r.fetchOrderItemsByOrderIDs(ctx, []int{order.ID})
	if err != nil {
		return nil, err
	}
	items := itemsMap[order.ID]
	if items == nil {
		items = make([]models.OrderItem, 0)
	}
	order.Items = items

	canReturn := order.OrderStatus == "delivered" && isWithinReturnWindow(order.UpdatedAt, order.CreatedAt)

	return &models.TrackOrderResponse{
		Order:     order,
		CanReturn: canReturn,
	}, nil
}

// CreateReturn validates eligibility (ownership/email, delivered status, 15-day window, item match) and inserts a return request.
func (r *OrderRepository) CreateReturn(ctx context.Context, userID *int, req models.CreateReturnRequest) (*models.OrderReturn, error) {
	const orderQuery = `
		SELECT id, user_id, customer_email, order_status, created_at, updated_at
		FROM orders
		WHERE UPPER(order_number) = UPPER($1)
	`
	var (
		orderID       int
		orderUserID   *int
		customerEmail string
		orderStatus   string
		createdAt     time.Time
		updatedAt     time.Time
	)
	err := r.pool.QueryRow(ctx, orderQuery, req.OrderNumber).Scan(
		&orderID,
		&orderUserID,
		&customerEmail,
		&orderStatus,
		&createdAt,
		&updatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrOrderNotFound
		}
		return nil, err
	}

	trimmedEmail := strings.TrimSpace(req.Email)
	isOwner := userID != nil && orderUserID != nil && *userID == *orderUserID
	if trimmedEmail != "" {
		if !strings.EqualFold(trimmedEmail, customerEmail) {
			return nil, ErrOrderNotFound
		}
	} else if !isOwner {
		return nil, ErrOrderNotFound
	}

	if orderStatus != "delivered" {
		return nil, ErrOrderNotDelivered
	}
	if !isWithinReturnWindow(updatedAt, createdAt) {
		return nil, ErrReturnWindowExpired
	}

	var matchedItemID int
	err = r.pool.QueryRow(ctx, `SELECT id FROM order_items WHERE id = $1 AND order_id = $2`, req.OrderItemID, orderID).Scan(&matchedItemID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrOrderItemNotFound
		}
		return nil, err
	}

	const insertReturnQuery = `
		INSERT INTO order_returns (
			order_id, order_item_id, user_id, reason, resolution_type,
			exchange_size, notes, proof_image_url, status
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'requested')
		RETURNING id, order_id, order_item_id, user_id, reason, resolution_type,
		          exchange_size, notes, proof_image_url, status, created_at
	`
	var ret models.OrderReturn
	err = r.pool.QueryRow(
		ctx,
		insertReturnQuery,
		orderID,
		req.OrderItemID,
		userID,
		req.Reason,
		req.ResolutionType,
		req.ExchangeSize,
		req.Notes,
		req.ProofImageURL,
	).Scan(
		&ret.ID,
		&ret.OrderID,
		&ret.OrderItemID,
		&ret.UserID,
		&ret.Reason,
		&ret.ResolutionType,
		&ret.ExchangeSize,
		&ret.Notes,
		&ret.ProofImageURL,
		&ret.Status,
		&ret.CreatedAt,
	)
	if err != nil {
		return nil, err
	}

	return &ret, nil
}

// ListReturnsByUserID returns paginated return requests created by userID enriched with order and item info.
func (r *OrderRepository) ListReturnsByUserID(ctx context.Context, userID int, page models.Pagination) ([]models.OrderReturnDetail, int, error) {
	var total int
	if err := r.pool.QueryRow(ctx, `SELECT COUNT(*) FROM order_returns WHERE user_id = $1`, userID).Scan(&total); err != nil {
		return nil, 0, err
	}
	if total == 0 {
		return make([]models.OrderReturnDetail, 0), 0, nil
	}

	const query = `
		SELECT r.id, r.order_id, r.order_item_id, r.user_id,
		       o.order_number, oi.product_name, oi.size, oi.color_name, oi.image_url,
		       r.reason, r.resolution_type, r.exchange_size, r.notes, r.proof_image_url, r.status, r.created_at
		FROM order_returns r
		JOIN orders o ON o.id = r.order_id
		JOIN order_items oi ON oi.id = r.order_item_id
		WHERE r.user_id = $1
		ORDER BY r.created_at DESC
		LIMIT $2 OFFSET $3
	`
	rows, err := r.pool.Query(ctx, query, userID, page.Limit, page.Offset())
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	returns := make([]models.OrderReturnDetail, 0)
	for rows.Next() {
		var item models.OrderReturnDetail
		if err := rows.Scan(
			&item.ID,
			&item.OrderID,
			&item.OrderItemID,
			&item.UserID,
			&item.OrderNumber,
			&item.ProductName,
			&item.Size,
			&item.ColorName,
			&item.ImageURL,
			&item.Reason,
			&item.ResolutionType,
			&item.ExchangeSize,
			&item.Notes,
			&item.ProofImageURL,
			&item.Status,
			&item.CreatedAt,
		); err != nil {
			return nil, 0, err
		}
		returns = append(returns, item)
	}

	if err := rows.Err(); err != nil {
		return nil, 0, err
	}

	return returns, total, nil
}

func (r *OrderRepository) fetchOrderItemsByOrderIDs(ctx context.Context, orderIDs []int) (map[int][]models.OrderItem, error) {
	result := make(map[int][]models.OrderItem)
	if len(orderIDs) == 0 {
		return result, nil
	}

	const query = `
		SELECT id, order_id, product_id, product_variant_id, product_name,
		       color_name, size, quantity, unit_price, image_url
		FROM order_items
		WHERE order_id = ANY($1)
		ORDER BY id ASC
	`
	rows, err := r.pool.Query(ctx, query, orderIDs)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		var item models.OrderItem
		if err := rows.Scan(
			&item.ID,
			&item.OrderID,
			&item.ProductID,
			&item.ProductVariantID,
			&item.ProductName,
			&item.ColorName,
			&item.Size,
			&item.Quantity,
			&item.UnitPrice,
			&item.ImageURL,
		); err != nil {
			return nil, err
		}
		item.LineTotal = item.UnitPrice * item.Quantity
		result[item.OrderID] = append(result[item.OrderID], item)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return result, nil
}

func scanOrder(row pgx.Row) (models.Order, error) {
	var o models.Order
	err := row.Scan(
		&o.ID,
		&o.OrderNumber,
		&o.UserID,
		&o.CustomerEmail,
		&o.ShippingName,
		&o.ShippingPhone,
		&o.ShippingAddress,
		&o.ShippingCity,
		&o.ShippingPostalCode,
		&o.DeliveryMethod,
		&o.PaymentMethod,
		&o.PaymentStatus,
		&o.OrderStatus,
		&o.PromoCode,
		&o.Subtotal,
		&o.DiscountAmount,
		&o.ShippingFee,
		&o.TotalAmount,
		&o.TrackingNumber,
		&o.EstimatedDelivery,
		&o.CreatedAt,
		&o.UpdatedAt,
	)
	return o, err
}

func validatePromoWithQuerier(ctx context.Context, q queryRower, code string, subtotal int) (*models.PromoValidationResult, error) {
	const query = `
		SELECT id, code, description, discount_type, discount_value,
		       min_order_amount, max_discount, is_active, expires_at
		FROM promo_codes
		WHERE UPPER(code) = UPPER($1)
	`
	var promo models.PromoCode
	err := q.QueryRow(ctx, query, code).Scan(
		&promo.ID,
		&promo.Code,
		&promo.Description,
		&promo.DiscountType,
		&promo.DiscountValue,
		&promo.MinOrderAmount,
		&promo.MaxDiscount,
		&promo.IsActive,
		&promo.ExpiresAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, &ValidationError{Message: "invalid promo code"}
		}
		return nil, err
	}

	if !promo.IsActive {
		return nil, &ValidationError{Message: "promo code is no longer active"}
	}
	if promo.ExpiresAt != nil && promo.ExpiresAt.Before(time.Now()) {
		return nil, &ValidationError{Message: "promo code has expired"}
	}
	if subtotal < promo.MinOrderAmount {
		return nil, &ValidationError{
			Message: fmt.Sprintf("minimum order amount of ₹%d is required for this promo code", promo.MinOrderAmount),
		}
	}

	discount := calculatePromoDiscount(&promo, subtotal)
	return &models.PromoValidationResult{
		Code:           promo.Code,
		Description:    promo.Description,
		DiscountType:   promo.DiscountType,
		DiscountValue:  promo.DiscountValue,
		DiscountAmount: discount,
		FinalSubtotal:  subtotal - discount,
	}, nil
}

func calculatePromoDiscount(promo *models.PromoCode, subtotal int) int {
	var discount int
	if promo.DiscountType == "percentage" {
		discount = (subtotal * promo.DiscountValue) / 100
		if promo.MaxDiscount != nil && discount > *promo.MaxDiscount {
			discount = *promo.MaxDiscount
		}
	} else {
		discount = promo.DiscountValue
	}

	if discount > subtotal {
		discount = subtotal
	}
	if discount < 0 {
		discount = 0
	}
	return discount
}

func isWithinReturnWindow(updatedAt, createdAt time.Time) bool {
	ref := updatedAt
	if ref.IsZero() {
		ref = createdAt
	}
	return time.Since(ref) <= ReturnWindowDays*24*time.Hour
}

func generateUniqueOrderNumber(ctx context.Context, tx pgx.Tx) (string, error) {
	for i := 0; i < 10; i++ {
		n, err := rand.Int(rand.Reader, big.NewInt(10000))
		if err != nil {
			return "", err
		}
		candidate := fmt.Sprintf("GZU-2026-%04d", n.Int64())

		var exists int
		err = tx.QueryRow(ctx, `SELECT 1 FROM orders WHERE order_number = $1`, candidate).Scan(&exists)
		if errors.Is(err, pgx.ErrNoRows) {
			return candidate, nil
		}
		if err != nil {
			return "", err
		}
	}
	return "", errors.New("failed to generate unique order number")
}

func generateTrackingNumber() (string, error) {
	const charset = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
	buf := make([]byte, 6)
	max := big.NewInt(int64(len(charset)))
	for i := range buf {
		n, err := rand.Int(rand.Reader, max)
		if err != nil {
			return "", err
		}
		buf[i] = charset[n.Int64()]
	}
	return "TRK-GZU-" + string(buf), nil
}
