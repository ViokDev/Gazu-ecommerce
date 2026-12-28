package handlers

import (
	"errors"
	"net/http"
	"strings"

	"gazu-backend/internal/middleware"
	"gazu-backend/internal/models"
	"gazu-backend/internal/repositories"

	"github.com/gin-gonic/gin"
)

// CartHandler handles shopping cart endpoints for guests and authenticated users.
type CartHandler struct {
	cartRepo *repositories.CartRepository
}

// NewCartHandler creates a new CartHandler.
func NewCartHandler(cartRepo *repositories.CartRepository) *CartHandler {
	return &CartHandler{cartRepo: cartRepo}
}

// ResolveCartOwner extracts the authenticated user_id or X-Session-ID header for cart ownership.
func ResolveCartOwner(c *gin.Context) (models.CartOwner, bool) {
	if userID, ok := middleware.GetUserID(c); ok {
		return models.CartOwner{UserID: &userID}, true
	}

	sessionID := strings.TrimSpace(c.GetHeader("X-Session-ID"))
	if sessionID != "" {
		if len(sessionID) > 128 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid X-Session-ID header"})
			return models.CartOwner{}, false
		}
		return models.CartOwner{SessionID: &sessionID}, true
	}

	c.JSON(http.StatusBadRequest, gin.H{"error": "X-Session-ID header or login required"})
	return models.CartOwner{}, false
}

// GetCart handles GET /api/cart.
func (h *CartHandler) GetCart(c *gin.Context) {
	owner, ok := ResolveCartOwner(c)
	if !ok {
		return
	}

	cart, err := h.cartRepo.GetCart(c.Request.Context(), owner)
	if err != nil {
		internalError(c, "fetch cart", err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": cart})
}

// AddItem handles POST /api/cart/items.
func (h *CartHandler) AddItem(c *gin.Context) {
	owner, ok := ResolveCartOwner(c)
	if !ok {
		return
	}

	var req models.AddToCartRequest
	if !bindJSON(c, &req) {
		return
	}

	cart, err := h.cartRepo.AddItem(c.Request.Context(), owner, req.ProductVariantID, req.Quantity)
	if err != nil {
		switch {
		case errors.Is(err, repositories.ErrProductVariantNotFound):
			c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		case errors.Is(err, repositories.ErrInsufficientStock):
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		default:
			internalError(c, "add item to cart", err)
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": cart})
}

// UpdateItem handles PATCH /api/cart/items/:id.
func (h *CartHandler) UpdateItem(c *gin.Context) {
	owner, ok := ResolveCartOwner(c)
	if !ok {
		return
	}

	cartItemID, err := parsePositiveID(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid cart item id"})
		return
	}

	var req models.UpdateCartItemRequest
	if !bindJSON(c, &req) {
		return
	}
	if req.Quantity == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request payload"})
		return
	}

	cart, err := h.cartRepo.UpdateItemQuantity(c.Request.Context(), owner, cartItemID, *req.Quantity)
	if err != nil {
		switch {
		case errors.Is(err, repositories.ErrCartItemNotFound):
			c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		case errors.Is(err, repositories.ErrInsufficientStock):
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		default:
			internalError(c, "update cart item", err)
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": cart})
}

// DeleteItem handles DELETE /api/cart/items/:id.
func (h *CartHandler) DeleteItem(c *gin.Context) {
	owner, ok := ResolveCartOwner(c)
	if !ok {
		return
	}

	cartItemID, err := parsePositiveID(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid cart item id"})
		return
	}

	cart, err := h.cartRepo.DeleteItem(c.Request.Context(), owner, cartItemID)
	if err != nil {
		if errors.Is(err, repositories.ErrCartItemNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
			return
		}
		internalError(c, "delete cart item", err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": cart})
}

// MergeCart handles POST /api/cart/merge.
func (h *CartHandler) MergeCart(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	sessionID := strings.TrimSpace(c.GetHeader("X-Session-ID"))
	if len(sessionID) > 128 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid X-Session-ID header"})
		return
	}
	cart, err := h.cartRepo.MergeGuestCart(c.Request.Context(), userID, sessionID)
	if err != nil {
		internalError(c, "merge guest cart", err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": cart})
}
