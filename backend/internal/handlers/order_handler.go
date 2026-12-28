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

// OrderHandler handles promo validation, checkout, order history, tracking, and returns.
type OrderHandler struct {
	orderRepo *repositories.OrderRepository
}

// NewOrderHandler creates a new OrderHandler.
func NewOrderHandler(orderRepo *repositories.OrderRepository) *OrderHandler {
	return &OrderHandler{orderRepo: orderRepo}
}

// ValidatePromo handles POST /api/promo/validate.
func (h *OrderHandler) ValidatePromo(c *gin.Context) {
	var req models.ValidatePromoRequest
	if !bindJSON(c, &req) {
		return
	}
	if req.Subtotal == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request payload"})
		return
	}

	code := strings.TrimSpace(req.Code)
	if code == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "promo code cannot be empty"})
		return
	}

	result, err := h.orderRepo.ValidatePromoCode(c.Request.Context(), code, *req.Subtotal)
	if err != nil {
		var valErr *repositories.ValidationError
		if errors.As(err, &valErr) {
			c.JSON(http.StatusBadRequest, gin.H{"error": valErr.Message})
			return
		}
		internalError(c, "validate promo code", err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": result})
}

// Checkout handles POST /api/orders/checkout.
func (h *OrderHandler) Checkout(c *gin.Context) {
	owner, ok := ResolveCartOwner(c)
	if !ok {
		return
	}

	var req models.CheckoutRequest
	if !bindJSON(c, &req) {
		return
	}

	if !sanitizeCheckoutRequest(&req) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "shipping fields cannot be empty"})
		return
	}

	order, err := h.orderRepo.Checkout(c.Request.Context(), owner, req)
	if err != nil {
		var valErr *repositories.ValidationError
		switch {
		case errors.Is(err, repositories.ErrEmptyCart):
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		case errors.As(err, &valErr):
			c.JSON(http.StatusBadRequest, gin.H{"error": valErr.Message})
		default:
			internalError(c, "checkout", err)
		}
		return
	}

	c.JSON(http.StatusCreated, gin.H{"data": order})
}

// ListOrders handles GET /api/orders.
func (h *OrderHandler) ListOrders(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	pagination, ok := parsePagination(c)
	if !ok {
		return
	}

	orders, total, err := h.orderRepo.ListByUserID(c.Request.Context(), userID, pagination)
	if err != nil {
		internalError(c, "list orders", err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": orders,
		"meta": models.NewPaginationMeta(pagination.Page, pagination.Limit, total),
	})
}

// GetOrderByNumber handles GET /api/orders/:orderNumber.
func (h *OrderHandler) GetOrderByNumber(c *gin.Context) {
	orderNumber := strings.TrimSpace(c.Param("orderNumber"))
	if orderNumber == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "order number is required"})
		return
	}

	order, err := h.orderRepo.GetByOrderNumber(c.Request.Context(), orderNumber)
	if err != nil {
		if errors.Is(err, repositories.ErrOrderNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "order not found"})
			return
		}
		internalError(c, "get order by number", err)
		return
	}

	emailParam := strings.TrimSpace(c.Query("email"))
	userID, loggedIn := middleware.GetUserID(c)
	matchesAuth := loggedIn && order.UserID != nil && userID == *order.UserID
	matchesEmail := emailParam != "" && strings.EqualFold(emailParam, order.CustomerEmail)
	if !matchesAuth && !matchesEmail {
		c.JSON(http.StatusForbidden, gin.H{"error": "unauthorized to view this order"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": order})
}

// TrackOrder handles POST /api/orders/track.
func (h *OrderHandler) TrackOrder(c *gin.Context) {
	var req models.TrackOrderRequest
	if !bindJSON(c, &req) {
		return
	}

	orderNumber := strings.TrimSpace(req.OrderNumber)
	email := strings.ToLower(strings.TrimSpace(req.Email))
	if orderNumber == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "order_number cannot be empty"})
		return
	}

	result, err := h.orderRepo.TrackOrder(c.Request.Context(), orderNumber, email)
	if err != nil {
		if errors.Is(err, repositories.ErrOrderNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "order not found for the provided order number and email"})
			return
		}
		internalError(c, "track order", err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": result})
}

// CreateReturn handles POST /api/returns.
func (h *OrderHandler) CreateReturn(c *gin.Context) {
	var req models.CreateReturnRequest
	if !bindJSON(c, &req) {
		return
	}

	req.OrderNumber = strings.TrimSpace(req.OrderNumber)
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	req.Reason = strings.TrimSpace(req.Reason)
	req.ExchangeSize = normalizeOptionalString(req.ExchangeSize)
	req.Notes = normalizeOptionalString(req.Notes)
	req.ProofImageURL = normalizeOptionalString(req.ProofImageURL)

	if req.OrderNumber == "" || req.Reason == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "order_number and reason cannot be empty"})
		return
	}

	if req.ProofImageURL != nil && !validateHTTPSURL(*req.ProofImageURL) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "proof_image_url must be a valid https:// URL"})
		return
	}

	if req.ResolutionType == "exchange" {
		if req.ExchangeSize == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "exchange_size is required for exchange requests"})
			return
		}
	} else {
		req.ExchangeSize = nil
	}

	var userIDPtr *int
	if uid, ok := middleware.GetUserID(c); ok {
		userIDPtr = &uid
	}
	if req.Email == "" && userIDPtr == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "email is required"})
		return
	}

	ret, err := h.orderRepo.CreateReturn(c.Request.Context(), userIDPtr, req)
	if err != nil {
		switch {
		case errors.Is(err, repositories.ErrOrderNotFound), errors.Is(err, repositories.ErrOrderItemNotFound):
			c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		case errors.Is(err, repositories.ErrOrderNotDelivered), errors.Is(err, repositories.ErrReturnWindowExpired):
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		default:
			internalError(c, "create return", err)
		}
		return
	}

	c.JSON(http.StatusCreated, gin.H{"data": ret})
}

// ListReturns handles GET /api/returns.
func (h *OrderHandler) ListReturns(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	pagination, ok := parsePagination(c)
	if !ok {
		return
	}

	returns, total, err := h.orderRepo.ListReturnsByUserID(c.Request.Context(), userID, pagination)
	if err != nil {
		internalError(c, "list returns", err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": returns,
		"meta": models.NewPaginationMeta(pagination.Page, pagination.Limit, total),
	})
}

func sanitizeCheckoutRequest(req *models.CheckoutRequest) bool {
	req.CustomerEmail = strings.ToLower(strings.TrimSpace(req.CustomerEmail))
	req.ShippingName = strings.TrimSpace(req.ShippingName)
	req.ShippingPhone = strings.TrimSpace(req.ShippingPhone)
	req.ShippingAddress = strings.TrimSpace(req.ShippingAddress)
	req.ShippingCity = strings.TrimSpace(req.ShippingCity)
	req.ShippingPostalCode = strings.TrimSpace(req.ShippingPostalCode)
	req.PromoCode = normalizeOptionalString(req.PromoCode)

	return req.CustomerEmail != "" &&
		req.ShippingName != "" &&
		req.ShippingPhone != "" &&
		req.ShippingAddress != "" &&
		req.ShippingCity != "" &&
		req.ShippingPostalCode != ""
}
