package repositories

import (
	"context"
	"errors"

	"gazu-backend/internal/models"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrAddressNotFound = errors.New("address not found")

// AddressRepository handles PostgreSQL persistence for saved user addresses.
type AddressRepository struct {
	pool *pgxpool.Pool
}

// NewAddressRepository creates a new AddressRepository.
func NewAddressRepository(pool *pgxpool.Pool) *AddressRepository {
	return &AddressRepository{pool: pool}
}

// ListByUserID returns all saved addresses for a user ordered by default status and newest first.
func (r *AddressRepository) ListByUserID(ctx context.Context, userID int) ([]models.Address, error) {
	const query = `
		SELECT id, user_id, label, recipient_name, phone, street_address, city, state, postal_code, is_default, created_at, updated_at
		FROM addresses
		WHERE user_id = $1
		ORDER BY is_default DESC, created_at DESC
	`
	rows, err := r.pool.Query(ctx, query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	addresses := make([]models.Address, 0)
	for rows.Next() {
		var addr models.Address
		if err := rows.Scan(
			&addr.ID,
			&addr.UserID,
			&addr.Label,
			&addr.RecipientName,
			&addr.Phone,
			&addr.StreetAddress,
			&addr.City,
			&addr.State,
			&addr.PostalCode,
			&addr.IsDefault,
			&addr.CreatedAt,
			&addr.UpdatedAt,
		); err != nil {
			return nil, err
		}
		addresses = append(addresses, addr)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return addresses, nil
}

// Create inserts a new address inside a transaction, handling default address promotion atomically.
func (r *AddressRepository) Create(ctx context.Context, userID int, req models.AddressRequest) (*models.Address, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var existingCount int
	if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM addresses WHERE user_id = $1`, userID).Scan(&existingCount); err != nil {
		return nil, err
	}

	isDefault := req.IsDefault || existingCount == 0
	if isDefault {
		if _, err := tx.Exec(ctx, `UPDATE addresses SET is_default = false, updated_at = NOW() WHERE user_id = $1 AND is_default = true`, userID); err != nil {
			return nil, err
		}
	}

	const insertQuery = `
		INSERT INTO addresses (user_id, label, recipient_name, phone, street_address, city, state, postal_code, is_default)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		RETURNING id, user_id, label, recipient_name, phone, street_address, city, state, postal_code, is_default, created_at, updated_at
	`
	var addr models.Address
	err = tx.QueryRow(
		ctx,
		insertQuery,
		userID,
		req.Label,
		req.RecipientName,
		req.Phone,
		req.StreetAddress,
		req.City,
		req.State,
		req.PostalCode,
		isDefault,
	).Scan(
		&addr.ID,
		&addr.UserID,
		&addr.Label,
		&addr.RecipientName,
		&addr.Phone,
		&addr.StreetAddress,
		&addr.City,
		&addr.State,
		&addr.PostalCode,
		&addr.IsDefault,
		&addr.CreatedAt,
		&addr.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}

	return &addr, nil
}

// Update modifies an address owned by userID inside a transaction and prevents IDOR.
func (r *AddressRepository) Update(ctx context.Context, id, userID int, req models.AddressRequest) (*models.Address, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var existingID int
	err = tx.QueryRow(ctx, `SELECT id FROM addresses WHERE id = $1 AND user_id = $2 FOR UPDATE`, id, userID).Scan(&existingID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrAddressNotFound
		}
		return nil, err
	}

	if req.IsDefault {
		if _, err := tx.Exec(ctx, `UPDATE addresses SET is_default = false, updated_at = NOW() WHERE user_id = $1 AND id <> $2 AND is_default = true`, userID, id); err != nil {
			return nil, err
		}
	}

	const updateQuery = `
		UPDATE addresses
		SET label = $1, recipient_name = $2, phone = $3, street_address = $4, city = $5, state = $6, postal_code = $7, is_default = $8, updated_at = NOW()
		WHERE id = $9 AND user_id = $10
		RETURNING id, user_id, label, recipient_name, phone, street_address, city, state, postal_code, is_default, created_at, updated_at
	`
	var addr models.Address
	err = tx.QueryRow(
		ctx,
		updateQuery,
		req.Label,
		req.RecipientName,
		req.Phone,
		req.StreetAddress,
		req.City,
		req.State,
		req.PostalCode,
		req.IsDefault,
		id,
		userID,
	).Scan(
		&addr.ID,
		&addr.UserID,
		&addr.Label,
		&addr.RecipientName,
		&addr.Phone,
		&addr.StreetAddress,
		&addr.City,
		&addr.State,
		&addr.PostalCode,
		&addr.IsDefault,
		&addr.CreatedAt,
		&addr.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrAddressNotFound
		}
		return nil, err
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}

	return &addr, nil
}

// Delete removes an address owned by userID and prevents IDOR.
func (r *AddressRepository) Delete(ctx context.Context, id, userID int) error {
	tag, err := r.pool.Exec(ctx, `DELETE FROM addresses WHERE id = $1 AND user_id = $2`, id, userID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrAddressNotFound
	}
	return nil
}
