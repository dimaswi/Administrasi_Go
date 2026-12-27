package handler

import (
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jmoiron/sqlx"
)

type AuditLogHandler struct {
	db *sqlx.DB
}

func NewAuditLogHandler(db *sqlx.DB) *AuditLogHandler {
	return &AuditLogHandler{db: db}
}

type AuditLogRow struct {
	ID         int       `db:"id" json:"id"`
	UserID     *int      `db:"user_id" json:"user_id"`
	UserName   *string   `db:"user_name" json:"user_name"`
	Method     string    `db:"method" json:"method"`
	Path       string    `db:"path" json:"path"`
	Module     *string   `db:"module" json:"module"`
	Action     *string   `db:"action" json:"action"`
	StatusCode int       `db:"status_code" json:"status_code"`
	IPAddress  *string   `db:"ip_address" json:"ip_address"`
	Summary    *string   `db:"summary" json:"summary"`
	CreatedAt  time.Time `db:"created_at" json:"created_at"`
}

func (h *AuditLogHandler) GetAll(c *gin.Context) {
	module := c.Query("module")
	action := c.Query("action")
	search := c.Query("search")

	query := `
		SELECT id, user_id, user_name, method, path, module, action, status_code, ip_address, summary, created_at
		FROM audit_logs
		WHERE 1=1
	`
	args := []interface{}{}
	idx := 1

	if module != "" && module != "all" {
		query += " AND module = $" + strconv.Itoa(idx)
		args = append(args, module)
		idx++
	}
	if action != "" && action != "all" {
		query += " AND action = $" + strconv.Itoa(idx)
		args = append(args, action)
		idx++
	}
	if search != "" {
		query += " AND (LOWER(COALESCE(user_name,'')) LIKE LOWER($" + strconv.Itoa(idx) + ") OR LOWER(path) LIKE LOWER($" + strconv.Itoa(idx) + ") OR LOWER(COALESCE(summary,'')) LIKE LOWER($" + strconv.Itoa(idx) + "))"
		args = append(args, "%"+search+"%")
		idx++
	}

	query += " ORDER BY created_at DESC LIMIT 300"

	var rows []AuditLogRow
	if err := h.db.Select(&rows, query, args...); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat audit log"})
		return
	}
	if rows == nil {
		rows = []AuditLogRow{}
	}

	c.JSON(http.StatusOK, gin.H{"data": rows})
}
