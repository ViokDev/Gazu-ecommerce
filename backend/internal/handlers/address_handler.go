package handlers

import (
	"errors"
	"net/http"
	"strconv"
	"strings"

	"gazu-backend/internal/middleware"
	"gazu-backend/internal/models"
	"gazu-backend/internal/repositories"

	"github.com/gin-gonic/gin"
)

// AddressHandler handles saved address endpoints for authenticated users.
type AddressHandler struct {
	addressRepo *repositories.AddressRepository
}

// NewAddressHandler creates a new AddressHandler.
func NewAddressHandler(addressRepo *repositories.AddressRepository) *AddressHandler {
	return &AddressHandler{addressRepo: addressRepo}
}

// List handles GET /api/addresses.
func (h *AddressHandler) List(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	addresses, err := h.addressRepo.ListByUserID(c.Request.Context(), userID)
	if err != nil {
		internalError(c, "list addresses", err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": addresses})
}

// Create handles POST /api/addresses.
func (h *AddressHandler) Create(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	var req models.AddressRequest
	if !bindJSON(c, &req) {
		return
	}
	if !sanitizeAddressRequest(&req) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "required address fields cannot be empty"})
		return
	}

	address, err := h.addressRepo.Create(c.Request.Context(), userID, req)
	if err != nil {
		internalError(c, "create address", err)
		return
	}

	c.JSON(http.StatusCreated, gin.H{"data": address})
}

// Update handles PUT /api/addresses/:id.
func (h *AddressHandler) Update(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	addressID, err := parsePositiveID(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid address id"})
		return
	}

	var req models.AddressRequest
	if !bindJSON(c, &req) {
		return
	}
	if !sanitizeAddressRequest(&req) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "required address fields cannot be empty"})
		return
	}

	address, err := h.addressRepo.Update(c.Request.Context(), addressID, userID, req)
	if err != nil {
		if errors.Is(err, repositories.ErrAddressNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "address not found"})
			return
		}
		internalError(c, "update address", err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": address})
}

// Delete handles DELETE /api/addresses/:id.
func (h *AddressHandler) Delete(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	addressID, err := parsePositiveID(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid address id"})
		return
	}

	if err := h.addressRepo.Delete(c.Request.Context(), addressID, userID); err != nil {
		if errors.Is(err, repositories.ErrAddressNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "address not found"})
			return
		}
		internalError(c, "delete address", err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": gin.H{"message": "address deleted successfully"}})
}

func parsePositiveID(raw string) (int, error) {
	id, err := strconv.Atoi(raw)
	if err != nil || id <= 0 {
		return 0, errors.New("invalid id")
	}
	return id, nil
}

func sanitizeAddressRequest(req *models.AddressRequest) bool {
	req.Label = strings.TrimSpace(req.Label)
	req.RecipientName = strings.TrimSpace(req.RecipientName)
	req.Phone = strings.TrimSpace(req.Phone)
	req.StreetAddress = strings.TrimSpace(req.StreetAddress)
	req.City = strings.TrimSpace(req.City)
	req.PostalCode = strings.TrimSpace(req.PostalCode)
	req.State = normalizeOptionalString(req.State)

	return req.Label != "" &&
		req.RecipientName != "" &&
		req.Phone != "" &&
		req.StreetAddress != "" &&
		req.City != "" &&
		req.PostalCode != ""
}
