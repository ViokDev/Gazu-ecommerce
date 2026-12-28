package models

const (
	DefaultPage  = 1
	DefaultLimit = 20
	MaxLimit     = 50
)

// Pagination holds validated page and limit parameters for list queries.
type Pagination struct {
	Page  int
	Limit int
}

// Offset computes the SQL OFFSET for the current page and limit.
func (p Pagination) Offset() int {
	return (p.Page - 1) * p.Limit
}

// PaginationMeta represents pagination metadata returned alongside "data".
type PaginationMeta struct {
	Page       int `json:"page"`
	Limit      int `json:"limit"`
	Total      int `json:"total"`
	TotalPages int `json:"total_pages"`
}

// NewPaginationMeta builds PaginationMeta from page, limit, and total record count.
func NewPaginationMeta(page, limit, total int) PaginationMeta {
	totalPages := 0
	if total > 0 && limit > 0 {
		totalPages = (total + limit - 1) / limit
	}
	return PaginationMeta{
		Page:       page,
		Limit:      limit,
		Total:      total,
		TotalPages: totalPages,
	}
}
