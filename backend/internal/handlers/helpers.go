package handlers

import (
	"errors"
	"log"
	"net/http"
	"net/url"
	"strconv"
	"strings"

	"gazu-backend/internal/models"

	"github.com/gin-gonic/gin"
)

// bindJSON decodes JSON request bodies and handles oversized payloads safely without leaking internal errors.
func bindJSON(c *gin.Context, dst any) bool {
	if err := c.ShouldBindJSON(dst); err != nil {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			c.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "request body too large"})
			return false
		}
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request payload"})
		return false
	}
	return true
}

// internalError logs the unexpected failure server-side (without sensitive payloads) and returns a generic 500 JSON error.
func internalError(c *gin.Context, action string, err error) {
	route := c.FullPath()
	if route == "" && c.Request != nil && c.Request.URL != nil {
		route = c.Request.URL.Path
	}
	method := ""
	if c.Request != nil {
		method = c.Request.Method
	}
	log.Printf("[ERROR] %s %s (%s): %v", method, route, action, err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
}

// parsePagination reads ?page and ?limit query params, enforcing defaults (1, 20) and max limit (50).
func parsePagination(c *gin.Context) (models.Pagination, bool) {
	page := models.DefaultPage
	limit := models.DefaultLimit

	if rawPage := strings.TrimSpace(c.Query("page")); rawPage != "" {
		parsed, err := strconv.Atoi(rawPage)
		if err != nil || parsed < 1 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid page parameter"})
			return models.Pagination{}, false
		}
		page = parsed
	}

	if rawLimit := strings.TrimSpace(c.Query("limit")); rawLimit != "" {
		parsed, err := strconv.Atoi(rawLimit)
		if err != nil || parsed < 1 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid limit parameter"})
			return models.Pagination{}, false
		}
		if parsed > models.MaxLimit {
			parsed = models.MaxLimit
		}
		limit = parsed
	}

	return models.Pagination{Page: page, Limit: limit}, true
}

// validateHTTPSURL ensures external URLs strictly use the https:// scheme with a non-empty host.
func validateHTTPSURL(raw string) bool {
	if raw == "" || strings.ContainsAny(raw, " \t\r\n") {
		return false
	}
	parsed, err := url.ParseRequestURI(raw)
	if err != nil {
		return false
	}
	return strings.EqualFold(parsed.Scheme, "https") && parsed.Host != ""
}
