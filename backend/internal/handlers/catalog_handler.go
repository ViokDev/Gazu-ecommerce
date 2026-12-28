package handlers

import (
	"errors"
	"net/http"
	"strconv"
	"strings"

	"gazu-backend/internal/models"
	"gazu-backend/internal/repositories"

	"github.com/gin-gonic/gin"
)

// CatalogHandler handles public catalog, product detail, and stock notification endpoints.
type CatalogHandler struct {
	catalogRepo *repositories.CatalogRepository
}

// NewCatalogHandler creates a new CatalogHandler.
func NewCatalogHandler(catalogRepo *repositories.CatalogRepository) *CatalogHandler {
	return &CatalogHandler{catalogRepo: catalogRepo}
}

// ListCategories handles GET /api/categories.
func (h *CatalogHandler) ListCategories(c *gin.Context) {
	categories, err := h.catalogRepo.ListCategories(c.Request.Context())
	if err != nil {
		internalError(c, "list categories", err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": categories})
}

// ListProducts handles GET /api/products.
func (h *CatalogHandler) ListProducts(c *gin.Context) {
	pagination, ok := parsePagination(c)
	if !ok {
		return
	}

	filter := models.ProductFilter{
		Category:     strings.TrimSpace(c.Query("category")),
		Search:       strings.TrimSpace(c.Query("search")),
		Size:         strings.TrimSpace(c.Query("size")),
		Color:        strings.TrimSpace(c.Query("color")),
		IsBestSeller: strings.EqualFold(strings.TrimSpace(c.Query("is_best_seller")), "true"),
		IsNewIn:      strings.EqualFold(strings.TrimSpace(c.Query("is_new_in")), "true"),
		Sort:         strings.TrimSpace(c.Query("sort")),
	}

	if rawMin := strings.TrimSpace(c.Query("min_price")); rawMin != "" {
		minPrice, err := strconv.Atoi(rawMin)
		if err != nil || minPrice < 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid min_price parameter"})
			return
		}
		filter.MinPrice = &minPrice
	}

	if rawMax := strings.TrimSpace(c.Query("max_price")); rawMax != "" {
		maxPrice, err := strconv.Atoi(rawMax)
		if err != nil || maxPrice < 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid max_price parameter"})
			return
		}
		filter.MaxPrice = &maxPrice
	}

	products, total, err := h.catalogRepo.ListProducts(c.Request.Context(), filter, pagination)
	if err != nil {
		internalError(c, "list products", err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": products,
		"meta": models.NewPaginationMeta(pagination.Page, pagination.Limit, total),
	})
}

// GetProductBySlug handles GET /api/products/:slug.
func (h *CatalogHandler) GetProductBySlug(c *gin.Context) {
	slug := strings.TrimSpace(c.Param("slug"))
	if slug == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "product slug is required"})
		return
	}

	product, err := h.catalogRepo.GetProductBySlug(c.Request.Context(), slug)
	if err != nil {
		if errors.Is(err, repositories.ErrProductNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "product not found"})
			return
		}
		internalError(c, "get product by slug", err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": product})
}

// CreateStockNotification handles POST /api/stock-notifications.
func (h *CatalogHandler) CreateStockNotification(c *gin.Context) {
	var req models.StockNotificationRequest
	if !bindJSON(c, &req) {
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	if err := h.catalogRepo.CreateStockNotification(c.Request.Context(), req.ProductVariantID, email); err != nil {
		if errors.Is(err, repositories.ErrProductVariantNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "product variant not found"})
			return
		}
		internalError(c, "create stock notification", err)
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"data": gin.H{
			"message": "You will be notified when this item is back in stock.",
		},
	})
}
