package repositories

import (
	"context"
	"errors"
	"fmt"

	"gazu-backend/internal/models"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const FreeDeliveryThreshold = 999

var (
	ErrCartItemNotFound  = errors.New("cart item not found")
	ErrInsufficientStock = errors.New("requested quantity exceeds available stock")
)

// CartRepository handles PostgreSQL persistence for shopping carts.
type CartRepository struct {
	pool *pgxpool.Pool
}

// NewCartRepository creates a new CartRepository.
func NewCartRepository(pool *pgxpool.Pool) *CartRepository {
	return &CartRepository{pool: pool}
}

// GetCart returns the full cart state and free delivery calculations for the given owner.
func (r *CartRepository) GetCart(ctx context.Context, owner models.CartOwner) (*models.CartResponse, error) {
	ownerCond, ownerArg := cartOwnerWhere("ci", owner, 1)
	query := fmt.Sprintf(`
		SELECT ci.id, p.id, pv.id, p.name, p.slug,
		       pv.color_name, pv.color_hex, pv.size,
		       p.price, ci.quantity, pv.stock, pv.image_urls
		FROM cart_items ci
		JOIN product_variants pv ON pv.id = ci.product_variant_id
		JOIN products p ON p.id = pv.product_id
		WHERE %s AND p.is_active = TRUE
		ORDER BY ci.created_at ASC, ci.id ASC
	`, ownerCond)

	rows, err := r.pool.Query(ctx, query, ownerArg)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.CartItem, 0)
	subtotal := 0
	totalItems := 0

	for rows.Next() {
		var item models.CartItem
		var rawImageURLs []byte
		if err := rows.Scan(
			&item.CartItemID,
			&item.ProductID,
			&item.ProductVariantID,
			&item.ProductName,
			&item.ProductSlug,
			&item.ColorName,
			&item.ColorHex,
			&item.Size,
			&item.UnitPrice,
			&item.Quantity,
			&item.AvailableStock,
			&rawImageURLs,
		); err != nil {
			return nil, err
		}

		urls := parseImageURLs(rawImageURLs)
		if len(urls) > 0 {
			item.ImageURL = urls[0]
		}
		item.LineTotal = item.UnitPrice * item.Quantity
		subtotal += item.LineTotal
		totalItems += item.Quantity

		items = append(items, item)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	remaining := FreeDeliveryThreshold - subtotal
	if remaining < 0 {
		remaining = 0
	}

	return &models.CartResponse{
		Items:                 items,
		Subtotal:              subtotal,
		TotalItems:            totalItems,
		FreeDeliveryThreshold: FreeDeliveryThreshold,
		FreeDeliveryRemaining: remaining,
		IsFreeDelivery:        subtotal >= FreeDeliveryThreshold,
	}, nil
}

// AddItem adds a variant to the cart or increments its quantity within stock limits, returning the updated cart.
func (r *CartRepository) AddItem(ctx context.Context, owner models.CartOwner, variantID, quantity int) (*models.CartResponse, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var stock int
	const variantQuery = `
		SELECT pv.stock
		FROM product_variants pv
		JOIN products p ON p.id = pv.product_id
		WHERE pv.id = $1 AND p.is_active = TRUE
		FOR UPDATE OF pv
	`
	if err := tx.QueryRow(ctx, variantQuery, variantID).Scan(&stock); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrProductVariantNotFound
		}
		return nil, err
	}

	ownerCond, ownerArg := cartOwnerWhere("", owner, 1)
	existingQuery := fmt.Sprintf(`
		SELECT id, quantity
		FROM cart_items
		WHERE %s AND product_variant_id = $2
		FOR UPDATE
	`, ownerCond)

	var existingID, existingQty int
	err = tx.QueryRow(ctx, existingQuery, ownerArg, variantID).Scan(&existingID, &existingQty)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return nil, err
	}

	if errors.Is(err, pgx.ErrNoRows) {
		if quantity > stock {
			return nil, ErrInsufficientStock
		}
		const insertQuery = `
			INSERT INTO cart_items (user_id, session_id, product_variant_id, quantity)
			VALUES ($1, $2, $3, $4)
		`
		if _, err := tx.Exec(ctx, insertQuery, owner.UserID, owner.SessionID, variantID, quantity); err != nil {
			return nil, err
		}
	} else {
		newQty := existingQty + quantity
		if newQty > stock {
			return nil, ErrInsufficientStock
		}
		if _, err := tx.Exec(ctx, `UPDATE cart_items SET quantity = $1, updated_at = NOW() WHERE id = $2`, newQty, existingID); err != nil {
			return nil, err
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}

	return r.GetCart(ctx, owner)
}

// UpdateItemQuantity updates an existing cart item's quantity (or deletes it when quantity <= 0).
func (r *CartRepository) UpdateItemQuantity(ctx context.Context, owner models.CartOwner, cartItemID, quantity int) (*models.CartResponse, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	ownerCond, ownerArg := cartOwnerWhere("", owner, 2)
	findQuery := fmt.Sprintf(`
		SELECT id, product_variant_id
		FROM cart_items
		WHERE id = $1 AND %s
		FOR UPDATE
	`, ownerCond)

	var foundID, variantID int
	if err := tx.QueryRow(ctx, findQuery, cartItemID, ownerArg).Scan(&foundID, &variantID); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrCartItemNotFound
		}
		return nil, err
	}

	if quantity <= 0 {
		deleteQuery := fmt.Sprintf(`DELETE FROM cart_items WHERE id = $1 AND %s`, ownerCond)
		if _, err := tx.Exec(ctx, deleteQuery, foundID, ownerArg); err != nil {
			return nil, err
		}
	} else {
		var stock int
		if err := tx.QueryRow(ctx, `SELECT stock FROM product_variants WHERE id = $1 FOR UPDATE`, variantID).Scan(&stock); err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				return nil, ErrProductVariantNotFound
			}
			return nil, err
		}
		if quantity > stock {
			return nil, ErrInsufficientStock
		}
		ownerCond3, _ := cartOwnerWhere("", owner, 3)
		updateQuery := fmt.Sprintf(`UPDATE cart_items SET quantity = $1, updated_at = NOW() WHERE id = $2 AND %s`, ownerCond3)
		if _, err := tx.Exec(ctx, updateQuery, quantity, foundID, ownerArg); err != nil {
			return nil, err
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}

	return r.GetCart(ctx, owner)
}

// DeleteItem removes a cart item owned by the caller and returns the updated cart.
func (r *CartRepository) DeleteItem(ctx context.Context, owner models.CartOwner, cartItemID int) (*models.CartResponse, error) {
	ownerCond, ownerArg := cartOwnerWhere("", owner, 2)
	deleteQuery := fmt.Sprintf(`DELETE FROM cart_items WHERE id = $1 AND %s`, ownerCond)

	tag, err := r.pool.Exec(ctx, deleteQuery, cartItemID, ownerArg)
	if err != nil {
		return nil, err
	}
	if tag.RowsAffected() == 0 {
		return nil, ErrCartItemNotFound
	}

	return r.GetCart(ctx, owner)
}

// MergeGuestCart merges guest session cart items into the authenticated user's cart atomically.
func (r *CartRepository) MergeGuestCart(ctx context.Context, userID int, sessionID string) (*models.CartResponse, error) {
	userOwner := models.CartOwner{UserID: &userID}
	if sessionID == "" {
		return r.GetCart(ctx, userOwner)
	}

	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	type guestItem struct {
		ID        int
		VariantID int
		Quantity  int
		Stock     int
	}

	const guestQuery = `
		SELECT ci.id, ci.product_variant_id, ci.quantity, pv.stock
		FROM cart_items ci
		JOIN product_variants pv ON pv.id = ci.product_variant_id
		WHERE ci.session_id = $1
		ORDER BY ci.id ASC
		FOR UPDATE OF ci
	`
	rows, err := tx.Query(ctx, guestQuery, sessionID)
	if err != nil {
		return nil, err
	}

	guestItems := make([]guestItem, 0)
	for rows.Next() {
		var gi guestItem
		if err := rows.Scan(&gi.ID, &gi.VariantID, &gi.Quantity, &gi.Stock); err != nil {
			rows.Close()
			return nil, err
		}
		guestItems = append(guestItems, gi)
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return nil, err
	}
	rows.Close()

	for _, gi := range guestItems {
		var existingUserCartID, existingUserQty int
		err := tx.QueryRow(
			ctx,
			`SELECT id, quantity FROM cart_items WHERE user_id = $1 AND product_variant_id = $2 FOR UPDATE`,
			userID,
			gi.VariantID,
		).Scan(&existingUserCartID, &existingUserQty)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return nil, err
		}

		if errors.Is(err, pgx.ErrNoRows) {
			targetQty := gi.Quantity
			if targetQty > gi.Stock {
				targetQty = gi.Stock
			}
			if targetQty <= 0 {
				if _, err := tx.Exec(ctx, `DELETE FROM cart_items WHERE id = $1`, gi.ID); err != nil {
					return nil, err
				}
			} else {
				if _, err := tx.Exec(
					ctx,
					`UPDATE cart_items SET user_id = $1, session_id = NULL, quantity = $2, updated_at = NOW() WHERE id = $3`,
					userID,
					targetQty,
					gi.ID,
				); err != nil {
					return nil, err
				}
			}
		} else {
			mergedQty := existingUserQty + gi.Quantity
			if mergedQty > gi.Stock {
				mergedQty = gi.Stock
			}
			if mergedQty <= 0 {
				if _, err := tx.Exec(ctx, `DELETE FROM cart_items WHERE id = $1`, existingUserCartID); err != nil {
					return nil, err
				}
			} else {
				if _, err := tx.Exec(
					ctx,
					`UPDATE cart_items SET quantity = $1, updated_at = NOW() WHERE id = $2`,
					mergedQty,
					existingUserCartID,
				); err != nil {
					return nil, err
				}
			}
			if _, err := tx.Exec(ctx, `DELETE FROM cart_items WHERE id = $1`, gi.ID); err != nil {
				return nil, err
			}
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}

	return r.GetCart(ctx, userOwner)
}

func cartOwnerWhere(alias string, owner models.CartOwner, argPos int) (string, any) {
	prefix := ""
	if alias != "" {
		prefix = alias + "."
	}
	if owner.UserID != nil {
		return fmt.Sprintf("%suser_id = $%d", prefix, argPos), *owner.UserID
	}
	return fmt.Sprintf("%ssession_id = $%d", prefix, argPos), *owner.SessionID
}
