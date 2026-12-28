package handlers

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"gazu-backend/internal/models"

	"github.com/gin-gonic/gin"
)

func TestValidateHTTPSURL(t *testing.T) {
	valid := []string{
		"https://cdn.example.com/proof.jpg",
		"HTTPS://images.gazu.in/returns/123.png?v=1",
	}
	for _, u := range valid {
		if !validateHTTPSURL(u) {
			t.Errorf("expected valid https URL: %q", u)
		}
	}

	invalid := []string{
		"",
		"http://example.com/proof.jpg",
		"javascript:alert(1)",
		"data:image/png;base64,AAA",
		"file:///etc/passwd",
		"https:///missing-host",
		"not a url",
		"https://example.com/has space.png",
	}
	for _, u := range invalid {
		if validateHTTPSURL(u) {
			t.Errorf("expected invalid URL to be rejected: %q", u)
		}
	}
}

func TestParsePagination(t *testing.T) {
	gin.SetMode(gin.TestMode)

	cases := []struct {
		name      string
		query     string
		wantOK    bool
		wantCode  int
		wantPage  int
		wantLimit int
	}{
		{name: "defaults", query: "", wantOK: true, wantCode: http.StatusOK, wantPage: 1, wantLimit: 20},
		{name: "explicit valid", query: "?page=2&limit=15", wantOK: true, wantCode: http.StatusOK, wantPage: 2, wantLimit: 15},
		{name: "clamps over 50", query: "?page=1&limit=200", wantOK: true, wantCode: http.StatusOK, wantPage: 1, wantLimit: models.MaxLimit},
		{name: "invalid page zero", query: "?page=0", wantOK: false, wantCode: http.StatusBadRequest},
		{name: "invalid limit negative", query: "?limit=-5", wantOK: false, wantCode: http.StatusBadRequest},
		{name: "non-numeric page", query: "?page=abc", wantOK: false, wantCode: http.StatusBadRequest},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Request = httptest.NewRequest(http.MethodGet, "/items"+tc.query, nil)

			got, ok := parsePagination(c)
			if ok != tc.wantOK {
				t.Fatalf("ok = %v, want %v", ok, tc.wantOK)
			}
			if !tc.wantOK {
				if w.Code != tc.wantCode {
					t.Fatalf("status = %d, want %d", w.Code, tc.wantCode)
				}
				return
			}
			if got.Page != tc.wantPage || got.Limit != tc.wantLimit {
				t.Fatalf("got page=%d limit=%d, want page=%d limit=%d", got.Page, got.Limit, tc.wantPage, tc.wantLimit)
			}
		})
	}
}
