package handler

import "github.com/gin-gonic/gin"

// getContextUserID safely extracts user_id from Gin context regardless of whether JWT stored it as float64, int, or int64.
func getContextUserID(c *gin.Context) int {
	val, exists := c.Get("user_id")
	if !exists || val == nil {
		return 0
	}
	switch v := val.(type) {
	case int:
		return v
	case int64:
		return int(v)
	case float64:
		return int(v)
	default:
		return 0
	}
}
