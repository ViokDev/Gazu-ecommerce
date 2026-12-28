package repositories

import (
	"context"

	"gazu-backend/internal/models"

	"github.com/jackc/pgx/v5/pgxpool"
)

// SupportRepository handles PostgreSQL persistence for help center support tickets.
type SupportRepository struct {
	pool *pgxpool.Pool
}

// NewSupportRepository creates a new SupportRepository.
func NewSupportRepository(pool *pgxpool.Pool) *SupportRepository {
	return &SupportRepository{pool: pool}
}

// CreateTicket inserts a new support ticket and returns the created record.
func (r *SupportRepository) CreateTicket(
	ctx context.Context,
	userID *int,
	name, email string,
	orderNumber *string,
	subject, message string,
) (*models.SupportTicket, error) {
	const query = `
		INSERT INTO support_tickets (user_id, name, email, order_number, subject, message)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id, user_id, name, email, order_number, subject, message, created_at
	`
	var ticket models.SupportTicket
	err := r.pool.QueryRow(ctx, query, userID, name, email, orderNumber, subject, message).Scan(
		&ticket.ID,
		&ticket.UserID,
		&ticket.Name,
		&ticket.Email,
		&ticket.OrderNumber,
		&ticket.Subject,
		&ticket.Message,
		&ticket.CreatedAt,
	)
	if err != nil {
		return nil, err
	}
	return &ticket, nil
}
