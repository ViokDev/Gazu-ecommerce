package repositories

import (
	"context"
	"errors"

	"gazu-backend/internal/models"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// WishlistRepository handles PostgreSQL persistence for user wishlists.
type WishlistRepository struct {
	pool *pgxpool.Pool
}

// NewWishlistRepository creates a new WishlistRepository.
func NewWishlistRepository(pool *pgxpool.Pool) *WishlistRepository {
	return &WishlistRepository{pool: pool}
}

// ListByUserID returns all wishlisted products for a user ordered by newest wishlisted first.
func (r *WishlistRepository) ListByUserID(ctx context.Context, userID int) ([]models.WishlistItem, error) {
	const query = `
		SELECT p.id, p.category_id, c.name, c.slug, p.name, p.slug, p.subtitle,
		       p.price, p.original_price, p.is_best_seller, p.is_new_in,
		       p.rating::float8, p.review_count, w.created_at
		FROM wishlists w
		JOIN products p ON p.id = w.product_id
		JOIN categories c ON c.id = p.category_id
		WHERE w.user_id = $1 AND p.is_active = TRUE
		ORDER BY w.created_at DESC
	`
	rows, err := r.pool.Query(ctx, query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.WishlistItem, 0)
	productIDs := make([]int, 0)

	for rows.Next() {
		var item models.WishlistItem
		if err := rows.Scan(
			&item.ID,
			&item.CategoryID,
			&item.CategoryName,
			&item.CategorySlug,
			&item.Name,
			&item.Slug,
			&item.Subtitle,
			&item.Price,
			&item.OriginalPrice,
			&item.IsBestSeller,
			&item.IsNewIn,
			&item.Rating,
			&item.ReviewCount,
			&item.WishlistedAt,
		); err != nil {
			return nil, err
		}
		items = append(items, item)
		productIDs = append(productIDs, item.ID)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	if len(items) == 0 {
		return items, nil
	}

	variantMap, err := FetchVariantsByProductIDs(ctx, r.pool, productIDs)
	if err != nil {
		return nil, err
	}

	for i := range items {
		variants := variantMap[items[i].ID]
		if variants == nil {
			variants = make([]models.ProductVariant, 0)
		}
		items[i].Variants = variants
		items[i].ThumbnailURL, items[i].Colors, items[i].Sizes = BuildVariantSummaries(variants)
	}

	return items, nil
}

// Toggle adds or removes a product from the user's wishlist and returns the resulting wishlisted state.
func (r *WishlistRepository) Toggle(ctx context.Context, userID, productID int) (bool, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return false, err
	}
	defer tx.Rollback(ctx)

	var existingProductID int
	err = tx.QueryRow(ctx, `SELECT id FROM products WHERE id = $1`, productID).Scan(&existingProductID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return false, ErrProductNotFound
		}
		return false, err
	}

	tag, err := tx.Exec(ctx, `DELETE FROM wishlists WHERE user_id = $1 AND product_id = $2`, userID, productID)
	if err != nil {
		return false, err
	}

	wishlisted := false
	if tag.RowsAffected() == 0 {
		if _, err := tx.Exec(
			ctx,
			`INSERT INTO wishlists (user_id, product_id) VALUES ($1, $2) ON CONFLICT (user_id, product_id) DO NOTHING`,
			userID,
			productID,
		); err != nil {
			return false, err
		}
		wishlisted = true
	}

	if err := tx.Commit(ctx); err != nil {
		return false, err
	}

	return wishlisted, nil
}
