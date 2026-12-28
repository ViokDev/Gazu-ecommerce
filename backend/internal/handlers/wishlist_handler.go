package handlers

import (
	"errors"
	"net/http"

	"gazu-backend/internal/middleware"
	"gazu-backend/internal/models"
	"gazu-backend/internal/repositories"

	"github.com/gin-gonic/gin"
)

// WishlistHandler handles authenticated wishlist endpoints.
type WishlistHandler struct {
	wishlistRepo *repositories.WishlistRepository
}

// NewWishlistHandler creates a new WishlistHandler.
func NewWishlistHandler(wishlistRepo *repositories.WishlistRepository) *WishlistHandler {
	return &WishlistHandler{wishlistRepo: wishlistRepo}
}

// List handles GET /api/wishlist.
func (h *WishlistHandler) List(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	items, err := h.wishlistRepo.ListByUserID(c.Request.Context(), userID)
	if err != nil {
		internalError(c, "list wishlist", err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": items})
}

// Toggle handles POST /api/wishlist/toggle.
func (h *WishlistHandler) Toggle(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	var req models.WishlistToggleRequest
	if !bindJSON(c, &req) {
		return
	}

	wishlisted, err := h.wishlistRepo.Toggle(c.Request.Context(), userID, req.ProductID)
	if err != nil {
		if errors.Is(err, repositories.ErrProductNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "product not found"})
			return
		}
		internalError(c, "toggle wishlist", err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"product_id": req.ProductID,
			"wishlisted": wishlisted,
		},
	})
}
