package middleware

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/jmoiron/sqlx"
)

// AuditLogger automatically records mutating API requests (POST, PUT, PATCH, DELETE) into audit_logs
func AuditLogger(db *sqlx.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Next()

		method := c.Request.Method
		if method != http.MethodPost && method != http.MethodPut && method != http.MethodPatch && method != http.MethodDelete {
			return
		}

		path := c.Request.URL.Path
		if !strings.HasPrefix(path, "/api/") || strings.HasPrefix(path, "/api/auth/login") {
			return
		}

		var userID *int
		var userName string
		if uidVal, exists := c.Get("user_id"); exists && uidVal != nil {
			var uid int
			switch v := uidVal.(type) {
			case int:
				uid = v
			case int64:
				uid = int(v)
			case float64:
				uid = int(v)
			}
			if uid > 0 {
				userID = &uid
				_ = db.Get(&userName, `SELECT COALESCE(name, '') FROM users WHERE id = $1`, uid)
			}
		}

		// Derive module & action from path
		trimmed := strings.TrimPrefix(path, "/api/")
		parts := strings.Split(trimmed, "/")
		module := "system"
		if len(parts) > 0 && parts[0] != "" {
			module = parts[0]
		}
		action := method
		switch method {
		case http.MethodPost:
			action = "CREATE"
		case http.MethodPut, http.MethodPatch:
			action = "UPDATE"
		case http.MethodDelete:
			action = "DELETE"
		}

		statusCode := c.Writer.Status()
		ip := c.ClientIP()
		summary := action + " " + path

		go func() {
			_, _ = db.Exec(`
				INSERT INTO audit_logs (user_id, user_name, method, path, module, action, status_code, ip_address, summary)
				VALUES ($1, NULLIF($2,''), $3, $4, $5, $6, $7, $8, $9)
			`, userID, userName, method, path, module, action, statusCode, ip, summary)
		}()
	}
}
