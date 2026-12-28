package models

import "time"

// Address maps to the PostgreSQL addresses table.
type Address struct {
	ID            int       `json:"id"`
	UserID        int       `json:"user_id"`
	Label         string    `json:"label"`
	RecipientName string    `json:"recipient_name"`
	Phone         string    `json:"phone"`
	StreetAddress string    `json:"street_address"`
	City          string    `json:"city"`
	State         *string   `json:"state"`
	PostalCode    string    `json:"postal_code"`
	IsDefault     bool      `json:"is_default"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}

// AddressRequest is the payload for creating or updating a saved address.
type AddressRequest struct {
	Label         string  `json:"label" binding:"required"`
	RecipientName string  `json:"recipient_name" binding:"required"`
	Phone         string  `json:"phone" binding:"required"`
	StreetAddress string  `json:"street_address" binding:"required"`
	City          string  `json:"city" binding:"required"`
	State         *string `json:"state"`
	PostalCode    string  `json:"postal_code" binding:"required"`
	IsDefault     bool    `json:"is_default"`
}
