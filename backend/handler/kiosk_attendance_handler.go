package handler

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jmoiron/sqlx"
)

type KioskAttendanceHandler struct {
	db        *sqlx.DB
	jwtSecret string
}

func NewKioskAttendanceHandler(db *sqlx.DB, jwtSecret string) *KioskAttendanceHandler {
	return &KioskAttendanceHandler{db: db, jwtSecret: jwtSecret}
}

func (h *KioskAttendanceHandler) signKioskToken(locationID int, bucket int64) string {
	payload := fmt.Sprintf("KIOSK:%d:%d", locationID, bucket)
	mac := hmac.New(sha256.New, []byte(h.jwtSecret+"-kiosk-qr"))
	mac.Write([]byte(payload))
	sig := hex.EncodeToString(mac.Sum(nil))[:16]
	return fmt.Sprintf("%s:%s", payload, sig)
}

func (h *KioskAttendanceHandler) verifyKioskToken(token string) (locationID int, valid bool) {
	parts := strings.Split(strings.TrimSpace(token), ":")
	if len(parts) != 4 || parts[0] != "KIOSK" {
		return 0, false
	}
	locID, err1 := strconv.Atoi(parts[1])
	bucket, err2 := strconv.ParseInt(parts[2], 10, 64)
	if err1 != nil || err2 != nil {
		return 0, false
	}
	nowBucket := time.Now().Unix() / 30
	// Allow current 30s window or immediate previous window (grace period during scan)
	if bucket != nowBucket && bucket != nowBucket-1 {
		return 0, false
	}
	expected := h.signKioskToken(locID, bucket)
	if !hmac.Equal([]byte(token), []byte(expected)) {
		return 0, false
	}
	return locID, true
}

// GET /api/attendances/kiosk-token?location_id=1
func (h *KioskAttendanceHandler) GetKioskToken(c *gin.Context) {
	locID, _ := strconv.Atoi(c.Query("location_id"))
	locName := "Lokasi Utama"

	if locID > 0 {
		_ = h.db.Get(&locName, `SELECT name FROM work_locations WHERE id = $1 AND deleted_at IS NULL`, locID)
	} else {
		type locRow struct {
			ID   int    `db:"id"`
			Name string `db:"name"`
		}
		var first locRow
		if err := h.db.Get(&first, `SELECT id, name FROM work_locations WHERE is_active = TRUE AND deleted_at IS NULL ORDER BY id ASC LIMIT 1`); err == nil {
			locID = first.ID
			locName = first.Name
		}
	}

	now := time.Now()
	bucket := now.Unix() / 30
	expiresIn := 30 - int(now.Unix()%30)
	token := h.signKioskToken(locID, bucket)

	c.JSON(http.StatusOK, gin.H{
		"token":              token,
		"location_id":        locID,
		"location_name":      locName,
		"expires_in_seconds": expiresIn,
		"server_time":        now.Format("15:04:05"),
	})
}

// POST /api/attendances/kiosk-checkin
// Presensi tanpa GPS: memverifikasi QR Dinamis 30-detik yang tampil di layar Kiosk lokasi + foto selfie.
func (h *KioskAttendanceHandler) KioskCheckInOut(c *gin.Context) {
	var req struct {
		Token  string `json:"token" binding:"required"`
		Action string `json:"action"` // check_in or check_out
		Photo  string `json:"photo"`
		Notes  string `json:"notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Token QR Kiosk wajib diisi"})
		return
	}

	locID, valid := h.verifyKioskToken(req.Token)
	if !valid {
		c.JSON(http.StatusBadRequest, gin.H{"error": "QR Kiosk tidak valid atau sudah kedaluwarsa (> 30 detik). Silakan scan ulang QR langsung di layar Kiosk lokasi."})
		return
	}

	userID := getContextUserID(c)
	var empID int
	if err := h.db.Get(&empID, `SELECT id FROM employees WHERE user_id = $1 AND deleted_at IS NULL LIMIT 1`, userID); err != nil || empID == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data pegawai tidak ditemukan untuk akun Anda"})
		return
	}

	locName := "Lokasi Kiosk"
	if locID > 0 {
		_ = h.db.Get(&locName, `SELECT name FROM work_locations WHERE id = $1`, locID)
	}

	// Save optional selfie photo
	var photoPath *string
	if strings.HasPrefix(req.Photo, "data:image") {
		if commaIdx := strings.Index(req.Photo, ","); commaIdx != -1 {
			if raw, err := base64.StdEncoding.DecodeString(req.Photo[commaIdx+1:]); err == nil {
				dir := "./uploads/attendance"
				_ = os.MkdirAll(dir, 0755)
				fname := fmt.Sprintf("kiosk_%d_%d.jpg", empID, time.Now().UnixNano())
				if err := os.WriteFile(filepath.Join(dir, fname), raw, 0644); err == nil {
					p := "/uploads/attendance/" + fname
					photoPath = &p
				}
			}
		}
	}

	now := time.Now()
	todayStr := now.Format("2006-01-02")
	timeStr := now.Format("15:04:05")

	// Auto-detect action if not specified: if open session exists -> check_out, else check_in
	var openID int
	errOpen := h.db.Get(&openID, `SELECT id FROM attendances WHERE employee_id = $1 AND date = $2 AND clock_in IS NOT NULL AND clock_out IS NULL ORDER BY id DESC LIMIT 1`, empID, todayStr)

	action := req.Action
	if action == "" {
		if errOpen == nil && openID > 0 {
			action = "check_out"
		} else {
			action = "check_in"
		}
	}

	noteTag := fmt.Sprintf("[QR Kiosk - %s]", locName)
	if req.Notes != "" {
		noteTag = noteTag + " " + req.Notes
	}

	if action == "check_out" {
		if errOpen != nil || openID == 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Anda belum melakukan presensi masuk hari ini"})
			return
		}
		_, err := h.db.Exec(`
			UPDATE attendances
			SET clock_out = $1,
			    clock_out_photo = COALESCE($2, clock_out_photo),
			    notes = TRIM(COALESCE(notes, '') || ' ' || $3),
			    updated_at = CURRENT_TIMESTAMP
			WHERE id = $4
		`, timeStr, photoPath, noteTag, openID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mencatat presensi pulang QR Kiosk"})
			return
		}
		c.JSON(http.StatusOK, gin.H{
			"message":       fmt.Sprintf("Presensi Pulang via QR Kiosk berhasil di %s", locName),
			"action":        "check_out",
			"location_name": locName,
			"time":          timeStr,
		})
		return
	}

	// Check-In
	if errOpen == nil && openID > 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Anda sudah memiliki sesi presensi masuk yang sedang berjalan hari ini"})
		return
	}

	_, err := h.db.Exec(`
		INSERT INTO attendances (employee_id, date, clock_in, clock_in_photo, status, notes, created_at, updated_at)
		VALUES ($1, $2, $3, $4, 'present', $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
	`, empID, todayStr, timeStr, photoPath, noteTag)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mencatat presensi masuk QR Kiosk: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":       fmt.Sprintf("Presensi Masuk via QR Kiosk berhasil di %s", locName),
		"action":        "check_in",
		"location_name": locName,
		"time":          timeStr,
	})
}

// GET /api/hr/dashboard-summary
func (h *KioskAttendanceHandler) GetHRDashboardSummary(c *gin.Context) {
	todayStr := time.Now().Format("2006-01-02")

	var stats struct {
		TotalEmployees      int `db:"total_employees" json:"total_employees"`
		PresentToday        int `db:"present_today" json:"present_today"`
		LateToday           int `db:"late_today" json:"late_today"`
		PendingLeaves       int `db:"pending_leaves" json:"pending_leaves"`
		PendingOvertimes    int `db:"pending_overtimes" json:"pending_overtimes"`
		PendingCorrections  int `db:"pending_corrections" json:"pending_corrections"`
		ExpiringCredentials int `db:"expiring_credentials" json:"expiring_credentials"`
	}

	_ = h.db.Get(&stats.TotalEmployees, `SELECT COUNT(*) FROM employees WHERE deleted_at IS NULL`)
	_ = h.db.Get(&stats.PresentToday, `SELECT COUNT(DISTINCT employee_id) FROM attendances WHERE date = $1`, todayStr)
	_ = h.db.Get(&stats.LateToday, `SELECT COUNT(DISTINCT employee_id) FROM attendances WHERE date = $1 AND (status = 'late' OR COALESCE(late_minutes,0) > 0)`, todayStr)
	_ = h.db.Get(&stats.PendingLeaves, `SELECT COUNT(*) FROM leaves WHERE status = 'pending'`)
	_ = h.db.Get(&stats.PendingOvertimes, `SELECT COUNT(*) FROM overtime_requests WHERE status = 'pending'`)
	_ = h.db.Get(&stats.PendingCorrections, `SELECT COUNT(*) FROM attendance_corrections WHERE status = 'pending'`)
	_ = h.db.Get(&stats.ExpiringCredentials, `SELECT COUNT(*) FROM employee_license_credentials WHERE expiry_date IS NOT NULL AND expiry_date <= CURRENT_DATE + INTERVAL '60 days'`)

	type recentAtt struct {
		ID           int     `db:"id" json:"id"`
		EmployeeName string  `db:"employee_name" json:"employee_name"`
		Position     string  `db:"position" json:"position"`
		ClockIn      *string `db:"clock_in" json:"clock_in"`
		ClockOut     *string `db:"clock_out" json:"clock_out"`
		Status       string  `db:"status" json:"status"`
		Notes        *string `db:"notes" json:"notes"`
	}
	var recent []recentAtt
	_ = h.db.Select(&recent, `
		SELECT a.id,
		       TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS employee_name,
		       COALESCE(e.position, '') AS position,
		       a.clock_in, a.clock_out, COALESCE(a.status, 'present') AS status, a.notes
		FROM attendances a
		JOIN employees e ON e.id = a.employee_id
		WHERE a.date = $1
		ORDER BY a.created_at DESC
		LIMIT 8
	`, todayStr)
	if recent == nil {
		recent = []recentAtt{}
	}

	c.JSON(http.StatusOK, gin.H{
		"stats":             stats,
		"today_attendances": recent,
	})
}
