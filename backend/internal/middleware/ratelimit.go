package middleware

import (
	"net/http"
	"strconv"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

// RateLimiter implements a concurrent-safe, sliding-window in-memory rate limiter per client IP.
type RateLimiter struct {
	mu       sync.Mutex
	visitors map[string][]time.Time
	limit    int
	window   time.Duration
}

// NewRateLimiter creates a RateLimiter allowing up to limit requests per window per IP
// and starts a background cleanup loop to evict stale IP entries.
func NewRateLimiter(limit int, window time.Duration) *RateLimiter {
	rl := &RateLimiter{
		visitors: make(map[string][]time.Time),
		limit:    limit,
		window:   window,
	}

	cleanupInterval := window
	if cleanupInterval < time.Minute {
		cleanupInterval = time.Minute
	}
	go rl.cleanupLoop(cleanupInterval)

	return rl
}

// RateLimit returns a Gin middleware enforcing max limit requests per window per IP.
func RateLimit(limit int, window time.Duration) gin.HandlerFunc {
	return NewRateLimiter(limit, window).Middleware()
}

// Middleware enforces the rate limit on incoming Gin requests.
func (rl *RateLimiter) Middleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		allowed, retryAfter := rl.Allow(c.ClientIP())
		if !allowed {
			seconds := int(retryAfter.Seconds())
			if seconds < 1 {
				seconds = 1
			}
			c.Header("Retry-After", strconv.Itoa(seconds))
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"error": "too many requests, please try again later",
			})
			return
		}
		c.Next()
	}
}

// Allow checks whether the given IP is permitted to make a request right now.
func (rl *RateLimiter) Allow(ip string) (bool, time.Duration) {
	now := time.Now()
	cutoff := now.Add(-rl.window)

	rl.mu.Lock()
	defer rl.mu.Unlock()

	timestamps := pruneTimestamps(rl.visitors[ip], cutoff)
	if len(timestamps) >= rl.limit {
		rl.visitors[ip] = timestamps
		retryAfter := timestamps[0].Add(rl.window).Sub(now)
		if retryAfter < time.Second {
			retryAfter = time.Second
		}
		return false, retryAfter
	}

	timestamps = append(timestamps, now)
	rl.visitors[ip] = timestamps
	return true, 0
}

func (rl *RateLimiter) cleanupLoop(interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()

	for range ticker.C {
		rl.cleanupStale()
	}
}

func (rl *RateLimiter) cleanupStale() {
	cutoff := time.Now().Add(-rl.window)

	rl.mu.Lock()
	defer rl.mu.Unlock()

	for ip, timestamps := range rl.visitors {
		active := pruneTimestamps(timestamps, cutoff)
		if len(active) == 0 {
			delete(rl.visitors, ip)
		} else {
			rl.visitors[ip] = active
		}
	}
}

func pruneTimestamps(timestamps []time.Time, cutoff time.Time) []time.Time {
	if len(timestamps) == 0 {
		return nil
	}
	idx := 0
	for idx < len(timestamps) && !timestamps[idx].After(cutoff) {
		idx++
	}
	if idx == len(timestamps) {
		return nil
	}
	if idx == 0 {
		return timestamps
	}
	remaining := make([]time.Time, len(timestamps)-idx)
	copy(remaining, timestamps[idx:])
	return remaining
}
