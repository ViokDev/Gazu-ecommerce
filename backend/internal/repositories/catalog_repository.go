package repositories

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"gazu-backend/internal/models"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	ErrProductNotFound        = errors.New("product not found")
	ErrProductVariantNotFound = errors.New("product variant not found")
)

// CatalogRepository handles PostgreSQL queries for categories, products, variants, and stock notifications.
type CatalogRepository struct {
	pool *pgxpool.Pool
}

// NewCatalogRepository creates a new CatalogRepository.
func NewCatalogRepository(pool *pgxpool.Pool) *CatalogRepository {
	return &CatalogRepository{pool: pool}
}

// ListCategories returns all categories ordered by sort_order ascending.
func (r *CatalogRepository) ListCategories(ctx context.Context) ([]models.Category, error) {
	const query = `
		SELECT id, name, slug, tagline, image_url, sort_order, created_at
		FROM categories
		ORDER BY sort_order ASC
	`
	rows, err := r.pool.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	categories := make([]models.Category, 0)
	for rows.Next() {
		var cat models.Category
		if err := rows.Scan(
			&cat.ID,
			&cat.Name,
			&cat.Slug,
			&cat.Tagline,
			&cat.ImageURL,
			&cat.SortOrder,
			&cat.CreatedAt,
		); err != nil {
			return nil, err
		}
		categories = append(categories, cat)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return categories, nil
}

// ListProducts returns paginated active products matching the provided filters along with variant summaries and total count.
func (r *CatalogRepository) ListProducts(ctx context.Context, filter models.ProductFilter, page models.Pagination) ([]models.Product, int, error) {
	conditions := []string{"p.is_active = TRUE"}
	args := make([]any, 0)

	addArg := func(val any) string {
		args = append(args, val)
		return fmt.Sprintf("$%d", len(args))
	}

	if filter.Category != "" {
		placeholder := addArg(filter.Category)
		conditions = append(conditions, "LOWER(c.slug) = LOWER("+placeholder+")")
	}

	if filter.Search != "" {
		placeholder := addArg("%" + filter.Search + "%")
		conditions = append(conditions, fmt.Sprintf(
			"(p.name ILIKE %s OR COALESCE(p.subtitle, '') ILIKE %s OR COALESCE(p.description, '') ILIKE %s)",
			placeholder, placeholder, placeholder,
		))
	}

	if filter.Size != "" {
		placeholder := addArg(filter.Size)
		conditions = append(conditions, fmt.Sprintf(
			"EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND LOWER(pv.size) = LOWER(%s) AND pv.stock > 0)",
			placeholder,
		))
	}

	if filter.Color != "" {
		placeholder := addArg(filter.Color)
		conditions = append(conditions, fmt.Sprintf(
			"EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND LOWER(pv.color_name) = LOWER(%s))",
			placeholder,
		))
	}

	if filter.MinPrice != nil {
		placeholder := addArg(*filter.MinPrice)
		conditions = append(conditions, "p.price >= "+placeholder)
	}

	if filter.MaxPrice != nil {
		placeholder := addArg(*filter.MaxPrice)
		conditions = append(conditions, "p.price <= "+placeholder)
	}

	if filter.IsBestSeller {
		conditions = append(conditions, "p.is_best_seller = TRUE")
	}

	if filter.IsNewIn {
		conditions = append(conditions, "p.is_new_in = TRUE")
	}

	whereClause := strings.Join(conditions, " AND ")

	countQuery := fmt.Sprintf(`
		SELECT COUNT(*)
		FROM products p
		JOIN categories c ON c.id = p.category_id
		WHERE %s
	`, whereClause)

	var total int
	if err := r.pool.QueryRow(ctx, countQuery, args...).Scan(&total); err != nil {
		return nil, 0, err
	}
	if total == 0 {
		return make([]models.Product, 0), 0, nil
	}

	orderBy := "p.is_best_seller DESC, p.created_at DESC"
	switch filter.Sort {
	case "newest":
		orderBy = "p.is_new_in DESC, p.created_at DESC"
	case "price_asc":
		orderBy = "p.price ASC, p.created_at DESC"
	case "price_desc":
		orderBy = "p.price DESC, p.created_at DESC"
	}

	limitPlaceholder := addArg(page.Limit)
	offsetPlaceholder := addArg(page.Offset())

	query := fmt.Sprintf(`
		SELECT p.id, p.category_id, c.name, c.slug, p.name, p.slug, p.subtitle,
		       p.price, p.original_price, p.is_best_seller, p.is_new_in,
		       p.rating::float8, p.review_count
		FROM products p
		JOIN categories c ON c.id = p.category_id
		WHERE %s
		ORDER BY %s
		LIMIT %s OFFSET %s
	`, whereClause, orderBy, limitPlaceholder, offsetPlaceholder)

	rows, err := r.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	products, err := scanProductRows(rows)
	if err != nil {
		return nil, 0, err
	}

	if err := PopulateProductsVariants(ctx, r.pool, products); err != nil {
		return nil, 0, err
	}

	return products, total, nil
}

// GetProductBySlug returns full details for an active product by slug, including variants and related products.
func (r *CatalogRepository) GetProductBySlug(ctx context.Context, slug string) (*models.ProductDetail, error) {
	const query = `
		SELECT p.id, p.category_id, c.name, c.slug, p.name, p.slug, p.subtitle,
		       COALESCE(p.description, ''), p.fabric_care, p.model_info,
		       p.price, p.original_price, p.is_best_seller, p.is_new_in,
		       p.rating::float8, p.review_count, p.created_at
		FROM products p
		JOIN categories c ON c.id = p.category_id
		WHERE p.slug = $1 AND p.is_active = TRUE
	`

	var detail models.ProductDetail
	err := r.pool.QueryRow(ctx, query, slug).Scan(
		&detail.ID,
		&detail.CategoryID,
		&detail.CategoryName,
		&detail.CategorySlug,
		&detail.Name,
		&detail.Slug,
		&detail.Subtitle,
		&detail.Description,
		&detail.FabricCare,
		&detail.ModelInfo,
		&detail.Price,
		&detail.OriginalPrice,
		&detail.IsBestSeller,
		&detail.IsNewIn,
		&detail.Rating,
		&detail.ReviewCount,
		&detail.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrProductNotFound
		}
		return nil, err
	}

	variantMap, err := FetchVariantsByProductIDs(ctx, r.pool, []int{detail.ID})
	if err != nil {
		return nil, err
	}
	variants := variantMap[detail.ID]
	if variants == nil {
		variants = make([]models.ProductVariant, 0)
	}
	detail.Variants = variants
	detail.ThumbnailURL, detail.Colors, detail.Sizes = BuildVariantSummaries(variants)

	related, err := r.listRelatedProducts(ctx, detail.ID, detail.CategoryID)
	if err != nil {
		return nil, err
	}
	detail.RelatedProducts = related

	return &detail, nil
}

// CreateStockNotification records an out-of-stock notification request for an existing product variant.
func (r *CatalogRepository) CreateStockNotification(ctx context.Context, variantID int, email string) error {
	var existingID int
	err := r.pool.QueryRow(ctx, `SELECT id FROM product_variants WHERE id = $1`, variantID).Scan(&existingID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrProductVariantNotFound
		}
		return err
	}

	const insertQuery = `
		INSERT INTO stock_notifications (product_variant_id, email)
		VALUES ($1, $2)
		ON CONFLICT (product_variant_id, email) DO NOTHING
	`
	_, err = r.pool.Exec(ctx, insertQuery, variantID, email)
	return err
}

func (r *CatalogRepository) listRelatedProducts(ctx context.Context, excludeProductID, categoryID int) ([]models.Product, error) {
	const query = `
		SELECT p.id, p.category_id, c.name, c.slug, p.name, p.slug, p.subtitle,
		       p.price, p.original_price, p.is_best_seller, p.is_new_in,
		       p.rating::float8, p.review_count
		FROM products p
		JOIN categories c ON c.id = p.category_id
		WHERE p.is_active = TRUE AND p.id <> $1
		ORDER BY (CASE WHEN p.category_id = $2 THEN 0 ELSE 1 END) ASC, p.is_best_seller DESC, p.created_at DESC
		LIMIT 4
	`
	rows, err := r.pool.Query(ctx, query, excludeProductID, categoryID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	products, err := scanProductRows(rows)
	if err != nil {
		return nil, err
	}

	if err := PopulateProductsVariants(ctx, r.pool, products); err != nil {
		return nil, err
	}

	return products, nil
}

func scanProductRows(rows pgx.Rows) ([]models.Product, error) {
	products := make([]models.Product, 0)
	for rows.Next() {
		var p models.Product
		if err := rows.Scan(
			&p.ID,
			&p.CategoryID,
			&p.CategoryName,
			&p.CategorySlug,
			&p.Name,
			&p.Slug,
			&p.Subtitle,
			&p.Price,
			&p.OriginalPrice,
			&p.IsBestSeller,
			&p.IsNewIn,
			&p.Rating,
			&p.ReviewCount,
		); err != nil {
			return nil, err
		}
		products = append(products, p)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return products, nil
}

// PopulateProductsVariants loads all variants for the given products in one query and builds variant summaries.
func PopulateProductsVariants(ctx context.Context, pool *pgxpool.Pool, products []models.Product) error {
	if len(products) == 0 {
		return nil
	}

	productIDs := make([]int, len(products))
	for i := range products {
		productIDs[i] = products[i].ID
	}

	variantMap, err := FetchVariantsByProductIDs(ctx, pool, productIDs)
	if err != nil {
		return err
	}

	for i := range products {
		variants := variantMap[products[i].ID]
		if variants == nil {
			variants = make([]models.ProductVariant, 0)
		}
		products[i].Variants = variants
		products[i].ThumbnailURL, products[i].Colors, products[i].Sizes = BuildVariantSummaries(variants)
	}

	return nil
}

// FetchVariantsByProductIDs fetches all variants for a slice of product IDs grouped by product_id.
func FetchVariantsByProductIDs(ctx context.Context, pool *pgxpool.Pool, productIDs []int) (map[int][]models.ProductVariant, error) {
	result := make(map[int][]models.ProductVariant)
	if len(productIDs) == 0 {
		return result, nil
	}

	const query = `
		SELECT id, product_id, color_name, color_hex, size, stock, sku, image_urls
		FROM product_variants
		WHERE product_id = ANY($1)
		ORDER BY id ASC
	`
	rows, err := pool.Query(ctx, query, productIDs)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		var v models.ProductVariant
		var rawImageURLs []byte
		if err := rows.Scan(
			&v.ID,
			&v.ProductID,
			&v.ColorName,
			&v.ColorHex,
			&v.Size,
			&v.Stock,
			&v.SKU,
			&rawImageURLs,
		); err != nil {
			return nil, err
		}

		v.ImageURLs = parseImageURLs(rawImageURLs)
		result[v.ProductID] = append(result[v.ProductID], v)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return result, nil
}

// BuildVariantSummaries derives thumbnail_url, unique colors, and unique sizes from ordered variants.
func BuildVariantSummaries(variants []models.ProductVariant) (string, []models.ColorOption, []models.SizeOption) {
	colors := make([]models.ColorOption, 0)
	sizes := make([]models.SizeOption, 0)

	if len(variants) == 0 {
		return "", colors, sizes
	}

	thumbnailURL := ""
	if len(variants[0].ImageURLs) > 0 {
		thumbnailURL = variants[0].ImageURLs[0]
	} else {
		for _, v := range variants {
			if len(v.ImageURLs) > 0 {
				thumbnailURL = v.ImageURLs[0]
				break
			}
		}
	}

	seenColors := make(map[string]bool)
	sizeIndex := make(map[string]int)

	for _, v := range variants {
		colorKey := strings.ToLower(v.ColorName) + "|" + strings.ToLower(v.ColorHex)
		if !seenColors[colorKey] {
			seenColors[colorKey] = true
			colors = append(colors, models.ColorOption{
				ColorName: v.ColorName,
				ColorHex:  v.ColorHex,
			})
		}

		if idx, exists := sizeIndex[v.Size]; exists {
			if v.Stock > 0 {
				sizes[idx].InStock = true
			}
		} else {
			sizeIndex[v.Size] = len(sizes)
			sizes = append(sizes, models.SizeOption{
				Size:    v.Size,
				InStock: v.Stock > 0,
			})
		}
	}

	return thumbnailURL, colors, sizes
}

func parseImageURLs(raw []byte) []string {
	if len(raw) == 0 {
		return make([]string, 0)
	}
	var urls []string
	if err := json.Unmarshal(raw, &urls); err != nil || urls == nil {
		return make([]string, 0)
	}
	return urls
}
