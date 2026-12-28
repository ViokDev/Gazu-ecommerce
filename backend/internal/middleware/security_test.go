package middleware

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

func TestRateLimiterEnforcesLimitAndResets(t *testing.T) {
	gin.SetMode(gin.TestMode)
	rl := NewRateLimiter(5, time.Minute)

	router := gin.New()
	router.POST("/login", rl.Middleware(), func(c *gin.Context) {
		c.Status(http.StatusOK)
	})

	for i := 0; i < 5; i++ {
		req := httptest.NewRequest(http.MethodPost, "/login", nil)
		req.RemoteAddr = "192.0.2.10:12345"
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("request %d expected 200, got %d", i+1, w.Code)
		}
	}

	req6 := httptest.NewRequest(http.MethodPost, "/login", nil)
	req6.RemoteAddr = "192.0.2.10:12345"
	w6 := httptest.NewRecorder()
	router.ServeHTTP(w6, req6)
	if w6.Code != http.StatusTooManyRequests {
		t.Fatalf("6th request expected 429, got %d", w6.Code)
	}
	if w6.Header().Get("Retry-After") == "" {
		t.Fatal("expected Retry-After header on 429 response")
	}

	// A different IP should still be allowed.
	reqOther := httptest.NewRequest(http.MethodPost, "/login", nil)
	reqOther.RemoteAddr = "192.0.2.99:54321"
	wOther := httptest.NewRecorder()
	router.ServeHTTP(wOther, reqOther)
	if wOther.Code != http.StatusOK {
		t.Fatalf("other IP expected 200, got %d", wOther.Code)
	}
}

func TestSecurityHeaders(t *testing.T) {
	cases := []struct {
		name     string
		mode     string
		wantHSTS bool
	}{
		{name: "debug mode omits HSTS", mode: gin.DebugMode, wantHSTS: false},
		{name: "release mode sets HSTS", mode: gin.ReleaseMode, wantHSTS: true},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			gin.SetMode(tc.mode)
			router := gin.New()
			router.Use(SecurityHeaders())
			router.GET("/ping", func(c *gin.Context) {
				c.Status(http.StatusOK)
			})

			req := httptest.NewRequest(http.MethodGet, "/ping", nil)
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			if got := w.Header().Get("X-Content-Type-Options"); got != "nosniff" {
				t.Fatalf("X-Content-Type-Options = %q", got)
			}
			if got := w.Header().Get("X-Frame-Options"); got != "DENY" {
				t.Fatalf("X-Frame-Options = %q", got)
			}
			if got := w.Header().Get("Referrer-Policy"); got != "strict-origin-when-cross-origin" {
				t.Fatalf("Referrer-Policy = %q", got)
			}
			if got := w.Header().Get("Permissions-Policy"); got != "camera=(), microphone=(), geolocation=()" {
				t.Fatalf("Permissions-Policy = %q", got)
			}
			hsts := w.Header().Get("Strict-Transport-Security")
			if tc.wantHSTS && hsts != "max-age=31536000; includeSubDomains" {
				t.Fatalf("expected HSTS header in release mode, got %q", hsts)
			}
			if !tc.wantHSTS && hsts != "" {
				t.Fatalf("expected no HSTS header in debug mode, got %q", hsts)
			}
		})
	}
	gin.SetMode(gin.TestMode)
}

func TestMaxBodySize(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.Use(MaxBodySize(16))
	router.POST("/test", func(c *gin.Context) {
		var body map[string]any
		if err := c.ShouldBindJSON(&body); err != nil {
			c.Status(http.StatusRequestEntityTooLarge)
			return
		}
		c.Status(http.StatusOK)
	})

	req := httptest.NewRequest(http.MethodPost, "/test", bytes.NewBufferString(`{"message":"this payload exceeds 16 bytes"}`))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	if w.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("expected 413 for oversized body, got %d", w.Code)
	}
}
