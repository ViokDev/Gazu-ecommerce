package handlers

import (
	"net/http"
	"strings"

	"gazu-backend/internal/middleware"
	"gazu-backend/internal/models"
	"gazu-backend/internal/repositories"

	"github.com/gin-gonic/gin"
)

// SupportHandler handles Help Center / Contact Support ticket submissions.
type SupportHandler struct {
	supportRepo *repositories.SupportRepository
}

// NewSupportHandler creates a new SupportHandler.
func NewSupportHandler(supportRepo *repositories.SupportRepository) *SupportHandler {
	return &SupportHandler{supportRepo: supportRepo}
}

// CreateTicket handles POST /api/support.
func (h *SupportHandler) CreateTicket(c *gin.Context) {
	var req models.CreateSupportTicketRequest
	if !bindJSON(c, &req) {
		return
	}

	name := strings.TrimSpace(req.Name)
	email := strings.ToLower(strings.TrimSpace(req.Email))
	subject := strings.TrimSpace(req.Subject)
	message := strings.TrimSpace(req.Message)
	orderNumber := normalizeOptionalString(req.OrderNumber)

	if name == "" || subject == "" || message == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "name, subject, and message cannot be empty"})
		return
	}

	var userIDPtr *int
	if uid, ok := middleware.GetUserID(c); ok {
		userIDPtr = &uid
	}

	ticket, err := h.supportRepo.CreateTicket(c.Request.Context(), userIDPtr, name, email, orderNumber, subject, message)
	if err != nil {
		internalError(c, "create support ticket", err)
		return
	}

	c.JSON(http.StatusCreated, gin.H{"data": ticket})
}
