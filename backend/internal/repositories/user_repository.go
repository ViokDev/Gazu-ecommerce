package repositories

import (
	"context"
	"errors"

	"gazu-backend/internal/models"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	ErrUserNotFound       = errors.New("user not found")
	ErrEmailAlreadyExists = errors.New("email is already registered")
)

// UserRepository handles PostgreSQL persistence for users.
type UserRepository struct {
	pool *pgxpool.Pool
}

// NewUserRepository creates a new UserRepository.
func NewUserRepository(pool *pgxpool.Pool) *UserRepository {
	return &UserRepository{pool: pool}
}

// FindByEmail retrieves a user by email case-insensitively.
func (r *UserRepository) FindByEmail(ctx context.Context, email string) (*models.User, error) {
	const query = `
		SELECT id, full_name, email, password_hash, phone, role, created_at, updated_at
		FROM users
		WHERE LOWER(email) = LOWER($1)
	`
	var user models.User
	err := r.pool.QueryRow(ctx, query, email).Scan(
		&user.ID,
		&user.FullName,
		&user.Email,
		&user.PasswordHash,
		&user.Phone,
		&user.Role,
		&user.CreatedAt,
		&user.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrUserNotFound
		}
		return nil, err
	}
	return &user, nil
}

// FindByID retrieves a user by primary key ID.
func (r *UserRepository) FindByID(ctx context.Context, id int) (*models.User, error) {
	const query = `
		SELECT id, full_name, email, password_hash, phone, role, created_at, updated_at
		FROM users
		WHERE id = $1
	`
	var user models.User
	err := r.pool.QueryRow(ctx, query, id).Scan(
		&user.ID,
		&user.FullName,
		&user.Email,
		&user.PasswordHash,
		&user.Phone,
		&user.Role,
		&user.CreatedAt,
		&user.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrUserNotFound
		}
		return nil, err
	}
	return &user, nil
}

// Create inserts a new user record and returns the created user.
func (r *UserRepository) Create(ctx context.Context, fullName, email, passwordHash string, phone *string, role string) (*models.User, error) {
	const query = `
		INSERT INTO users (full_name, email, password_hash, phone, role)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id, full_name, email, password_hash, phone, role, created_at, updated_at
	`
	var user models.User
	err := r.pool.QueryRow(ctx, query, fullName, email, passwordHash, phone, role).Scan(
		&user.ID,
		&user.FullName,
		&user.Email,
		&user.PasswordHash,
		&user.Phone,
		&user.Role,
		&user.CreatedAt,
		&user.UpdatedAt,
	)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return nil, ErrEmailAlreadyExists
		}
		return nil, err
	}
	return &user, nil
}

// UpdateProfile updates the user's full_name and phone and returns the updated record.
func (r *UserRepository) UpdateProfile(ctx context.Context, id int, fullName string, phone *string) (*models.User, error) {
	const query = `
		UPDATE users
		SET full_name = $1, phone = $2, updated_at = NOW()
		WHERE id = $3
		RETURNING id, full_name, email, password_hash, phone, role, created_at, updated_at
	`
	var user models.User
	err := r.pool.QueryRow(ctx, query, fullName, phone, id).Scan(
		&user.ID,
		&user.FullName,
		&user.Email,
		&user.PasswordHash,
		&user.Phone,
		&user.Role,
		&user.CreatedAt,
		&user.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrUserNotFound
		}
		return nil, err
	}
	return &user, nil
}
