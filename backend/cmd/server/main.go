package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"time"

	"gazu-backend/internal/config"
	"gazu-backend/internal/database"
	"gazu-backend/internal/handlers"
	"gazu-backend/internal/middleware"
	"gazu-backend/internal/repositories"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("failed to load configuration: %v", err)
	}

	ctx := context.Background()
	pool, err := database.NewPostgresPool(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("failed to connect to PostgreSQL: %v", err)
	}
	defer pool.Close()

	userRepo := repositories.NewUserRepository(pool)
	addressRepo := repositories.NewAddressRepository(pool)
	catalogRepo := repositories.NewCatalogRepository(pool)
	wishlistRepo := repositories.NewWishlistRepository(pool)
	cartRepo := repositories.NewCartRepository(pool)
	orderRepo := repositories.NewOrderRepository(pool)
	supportRepo := repositories.NewSupportRepository(pool)

	authHandler := handlers.NewAuthHandler(userRepo, cfg.JWTSecret)
	addressHandler := handlers.NewAddressHandler(addressRepo)
	catalogHandler := handlers.NewCatalogHandler(catalogRepo)
	wishlistHandler := handlers.NewWishlistHandler(wishlistRepo)
	cartHandler := handlers.NewCartHandler(cartRepo)
	orderHandler := handlers.NewOrderHandler(orderRepo)
	supportHandler := handlers.NewSupportHandler(supportRepo)

	requireAuth := middleware.RequireAuth(cfg.JWTSecret)
	optionalAuth := middleware.OptionalAuth(cfg.JWTSecret)

	gin.SetMode(cfg.GinMode)
	router := gin.Default()
	router.Use(middleware.SecurityHeaders())
	router.Use(middleware.MaxBodySize(middleware.MaxJSONBodyBytes))
	router.Use(cors.New(cors.Config{
		AllowOrigins:     []string{cfg.FrontendURL},
		AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization", "X-Session-ID"},
		AllowCredentials: true,
	}))

	api := router.Group("/api")
	{
		api.GET("/health", func(c *gin.Context) {
			pingCtx, cancel := context.WithTimeout(c.Request.Context(), 3*time.Second)
			defer cancel()

			if err := pool.Ping(pingCtx); err != nil {
				log.Printf("health check failed: %v", err)
				c.JSON(http.StatusServiceUnavailable, gin.H{
					"error": "database connection failed",
				})
				return
			}

			c.JSON(http.StatusOK, gin.H{
				"data": gin.H{
					"status":   "ok",
					"database": "connected",
				},
			})
		})

		auth := api.Group("/auth")
		{
			auth.POST("/register", middleware.RateLimit(5, time.Minute), authHandler.Register)
			auth.POST("/login", middleware.RateLimit(5, time.Minute), authHandler.Login)
			auth.GET("/me", requireAuth, authHandler.Me)
			auth.PUT("/profile", requireAuth, authHandler.UpdateProfile)
		}

		addresses := api.Group("/addresses", requireAuth)
		{
			addresses.GET("", addressHandler.List)
			addresses.POST("", addressHandler.Create)
			addresses.PUT("/:id", addressHandler.Update)
			addresses.DELETE("/:id", addressHandler.Delete)
		}

		api.GET("/categories", catalogHandler.ListCategories)
		api.GET("/products", catalogHandler.ListProducts)
		api.GET("/products/:slug", catalogHandler.GetProductBySlug)
		api.POST("/stock-notifications", middleware.RateLimit(10, time.Minute), catalogHandler.CreateStockNotification)

		wishlist := api.Group("/wishlist", requireAuth)
		{
			wishlist.GET("", wishlistHandler.List)
			wishlist.POST("/toggle", wishlistHandler.Toggle)
		}

		cart := api.Group("/cart")
		{
			cart.GET("", optionalAuth, cartHandler.GetCart)
			cart.POST("/items", optionalAuth, cartHandler.AddItem)
			cart.PATCH("/items/:id", optionalAuth, cartHandler.UpdateItem)
			cart.DELETE("/items/:id", optionalAuth, cartHandler.DeleteItem)
			cart.POST("/merge", requireAuth, cartHandler.MergeCart)
		}

		api.POST("/promo/validate", middleware.RateLimit(10, time.Minute), orderHandler.ValidatePromo)

		orders := api.Group("/orders")
		{
			orders.POST("/checkout", optionalAuth, orderHandler.Checkout)
			orders.POST("/track", middleware.RateLimit(10, time.Minute), orderHandler.TrackOrder)
			orders.GET("", requireAuth, orderHandler.ListOrders)
			orders.GET("/:orderNumber", optionalAuth, orderHandler.GetOrderByNumber)
		}

		returns := api.Group("/returns")
		{
			returns.POST("", middleware.RateLimit(10, time.Minute), optionalAuth, orderHandler.CreateReturn)
			returns.GET("", requireAuth, orderHandler.ListReturns)
		}

		api.POST("/support", middleware.RateLimit(10, time.Minute), optionalAuth, supportHandler.CreateTicket)
	}

	addr := ":" + cfg.Port
	srv := &http.Server{
		Addr:         addr,
		Handler:      router,
		ReadTimeout:  10 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	log.Printf("GAZU backend server listening on %s (mode=%s)", addr, cfg.GinMode)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatalf("server failed to start: %v", err)
	}
}
