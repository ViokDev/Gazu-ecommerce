package config

import (
	"fmt"
	"os"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

// Config holds the application configuration loaded from environment variables.
type Config struct {
	Port        string
	GinMode     string
	DatabaseURL string
	JWTSecret   string
	FrontendURL string
}

// Load reads environment variables (from .env if present) and validates required settings.
func Load() (*Config, error) {
	// Ignore error if .env does not exist so OS environment variables still work.
	_ = godotenv.Load()

	ginMode := strings.ToLower(strings.TrimSpace(getEnv("GIN_MODE", gin.DebugMode)))
	switch ginMode {
	case gin.DebugMode, gin.ReleaseMode, gin.TestMode:
	default:
		return nil, fmt.Errorf("GIN_MODE must be one of debug, release, or test")
	}

	cfg := &Config{
		Port:        getEnv("PORT", "8080"),
		GinMode:     ginMode,
		DatabaseURL: os.Getenv("DATABASE_URL"),
		JWTSecret:   os.Getenv("JWT_SECRET"),
		FrontendURL: getEnv("FRONTEND_URL", "http://localhost:3000"),
	}

	if cfg.DatabaseURL == "" {
		return nil, fmt.Errorf("DATABASE_URL is required")
	}
	if cfg.JWTSecret == "" {
		return nil, fmt.Errorf("JWT_SECRET is required")
	}

	return cfg, nil
}

func getEnv(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
