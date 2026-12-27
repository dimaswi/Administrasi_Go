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
	"github.com/lib/pq"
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

type dashboardScopeInfo struct {
	Scope       string // global | unit | self
	ScopeLabel  string
	UserID      int
	EmployeeID  int
	UnitIDs     []int64
	EmployeeIDs []int64
	UserIDs     []int64
}

func resolveDashboardScope(db *sqlx.DB, c *gin.Context) dashboardScopeInfo {
	userID := getContextUserID(c)
	var roleID int
	if rv, ok := c.Get("role_id"); ok {
		if f, ok := rv.(float64); ok {
			roleID = int(f)
		} else if i, ok := rv.(int); ok {
			roleID = i
		}
	}

	info := dashboardScopeInfo{
		Scope:      "self",
		ScopeLabel: "Data Saya",
		UserID:     userID,
	}

	if userID > 0 {
		_ = db.Get(&info.EmployeeID, `SELECT id FROM employees WHERE user_id = $1 AND deleted_at IS NULL LIMIT 1`, userID)
	}

	// Admin / Superadmin -> Global scope
	if roleID == 1 || roleID == 7 {
		info.Scope = "global"
		info.ScopeLabel = "Seluruh Instansi"
		return info
	}

	// Check if user is head of one or more organization units
	type unitRow struct {
		ID   int64  `db:"id"`
		Name string `db:"name"`
	}
	var headedUnits []unitRow
	if userID > 0 {
		_ = db.Select(&headedUnits, `SELECT id, name FROM organization_units WHERE head_id = $1 ORDER BY id ASC`, userID)
	}

	if len(headedUnits) > 0 {
		info.Scope = "unit"
		if len(headedUnits) == 1 {
			info.ScopeLabel = "Unit " + headedUnits[0].Name
		} else {
			info.ScopeLabel = fmt.Sprintf("Unit %s (+%d)", headedUnits[0].Name, len(headedUnits)-1)
		}

		// Collect headed units + all descendant sub-units
		_ = db.Select(&info.UnitIDs, `
			WITH RECURSIVE sub_units AS (
				SELECT id FROM organization_units WHERE head_id = $1
				UNION ALL
				SELECT ou.id FROM organization_units ou
				JOIN sub_units su ON ou.parent_id = su.id
			)
			SELECT DISTINCT id FROM sub_units
		`, userID)

		if len(info.UnitIDs) > 0 {
			_ = db.Select(&info.EmployeeIDs, `
				SELECT DISTINCT id FROM employees
				WHERE deleted_at IS NULL AND (organization_unit_id = ANY($1) OR user_id = $2)
			`, pq.Array(info.UnitIDs), userID)
			_ = db.Select(&info.UserIDs, `
				SELECT DISTINCT user_id FROM employees
				WHERE deleted_at IS NULL AND user_id IS NOT NULL AND (organization_unit_id = ANY($1) OR user_id = $2)
			`, pq.Array(info.UnitIDs), userID)
		}
		if info.EmployeeID > 0 {
			found := false
			for _, id := range info.EmployeeIDs {
				if int(id) == info.EmployeeID {
					found = true
					break
				}
			}
			if !found {
				info.EmployeeIDs = append(info.EmployeeIDs, int64(info.EmployeeID))
			}
		}
		if userID > 0 {
			found := false
			for _, id := range info.UserIDs {
				if int(id) == userID {
					found = true
					break
				}
			}
			if !found {
				info.UserIDs = append(info.UserIDs, int64(userID))
			}
		}
		return info
	}

	// Regular employee -> self scope
	if info.EmployeeID > 0 {
		info.EmployeeIDs = []int64{int64(info.EmployeeID)}
	}
	if userID > 0 {
		info.UserIDs = []int64{int64(userID)}
	}
	return info
}

// GET /api/hr/dashboard-summary
func (h *KioskAttendanceHandler) GetHRDashboardSummary(c *gin.Context) {
	todayStr := time.Now().Format("2006-01-02")
	sc := resolveDashboardScope(h.db, c)

	var stats struct {
		TotalEmployees      int `db:"total_employees" json:"total_employees"`
		PresentToday        int `db:"present_today" json:"present_today"`
		LateToday           int `db:"late_today" json:"late_today"`
		PendingLeaves       int `db:"pending_leaves" json:"pending_leaves"`
		PendingOvertimes    int `db:"pending_overtimes" json:"pending_overtimes"`
		PendingCorrections  int `db:"pending_corrections" json:"pending_corrections"`
		ExpiringCredentials int `db:"expiring_credentials" json:"expiring_credentials"`
	}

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

	if sc.Scope == "global" {
		_ = h.db.Get(&stats.TotalEmployees, `SELECT COUNT(*) FROM employees WHERE deleted_at IS NULL`)
		_ = h.db.Get(&stats.PresentToday, `SELECT COUNT(DISTINCT employee_id) FROM attendances WHERE date = $1`, todayStr)
		_ = h.db.Get(&stats.LateToday, `SELECT COUNT(DISTINCT employee_id) FROM attendances WHERE date = $1 AND (status = 'late' OR COALESCE(late_minutes,0) > 0)`, todayStr)
		_ = h.db.Get(&stats.PendingLeaves, `SELECT COUNT(*) FROM leaves WHERE status = 'pending'`)
		_ = h.db.Get(&stats.PendingOvertimes, `SELECT COUNT(*) FROM overtime_requests WHERE status = 'pending'`)
		_ = h.db.Get(&stats.PendingCorrections, `SELECT COUNT(*) FROM attendance_corrections WHERE status = 'pending'`)
		_ = h.db.Get(&stats.ExpiringCredentials, `SELECT COUNT(*) FROM employee_license_credentials WHERE expiry_date IS NOT NULL AND expiry_date <= CURRENT_DATE + INTERVAL '60 days'`)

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
	} else if len(sc.EmployeeIDs) > 0 {
		empArr := pq.Array(sc.EmployeeIDs)
		stats.TotalEmployees = len(sc.EmployeeIDs)
		_ = h.db.Get(&stats.PresentToday, `SELECT COUNT(DISTINCT employee_id) FROM attendances WHERE date = $1 AND employee_id = ANY($2)`, todayStr, empArr)
		_ = h.db.Get(&stats.LateToday, `SELECT COUNT(DISTINCT employee_id) FROM attendances WHERE date = $1 AND employee_id = ANY($2) AND (status = 'late' OR COALESCE(late_minutes,0) > 0)`, todayStr, empArr)
		_ = h.db.Get(&stats.PendingLeaves, `SELECT COUNT(*) FROM leaves WHERE status = 'pending' AND employee_id = ANY($1)`, empArr)
		_ = h.db.Get(&stats.PendingOvertimes, `SELECT COUNT(*) FROM overtime_requests WHERE status = 'pending' AND employee_id = ANY($1)`, empArr)
		_ = h.db.Get(&stats.PendingCorrections, `SELECT COUNT(*) FROM attendance_corrections WHERE status = 'pending' AND employee_id = ANY($1)`, empArr)
		_ = h.db.Get(&stats.ExpiringCredentials, `SELECT COUNT(*) FROM employee_license_credentials WHERE employee_id = ANY($1) AND expiry_date IS NOT NULL AND expiry_date <= CURRENT_DATE + INTERVAL '60 days'`, empArr)

		_ = h.db.Select(&recent, `
			SELECT a.id,
			       TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS employee_name,
			       COALESCE(e.position, '') AS position,
			       a.clock_in, a.clock_out, COALESCE(a.status, 'present') AS status, a.notes
			FROM attendances a
			JOIN employees e ON e.id = a.employee_id
			WHERE a.date = $1 AND a.employee_id = ANY($2)
			ORDER BY a.created_at DESC
			LIMIT 8
		`, todayStr, empArr)
	}

	if recent == nil {
		recent = []recentAtt{}
	}

	c.JSON(http.StatusOK, gin.H{
		"scope":             sc.Scope,
		"scope_label":       sc.ScopeLabel,
		"stats":             stats,
		"today_attendances": recent,
	})
}

// GET /api/admin/dashboard-summary
func (h *KioskAttendanceHandler) GetAdminDashboardSummary(c *gin.Context) {
	sc := resolveDashboardScope(h.db, c)

	var stats struct {
		IncomingLetters int `json:"incoming_letters"`
		OutgoingLetters int `json:"outgoing_letters"`
		Meetings        int `json:"meetings"`
		Rooms           int `json:"rooms"`
	}

	type incomingRow struct {
		ID             int     `db:"id" json:"id"`
		IncomingNumber *string `db:"incoming_number" json:"incoming_number"`
		Sender         *string `db:"sender" json:"sender"`
		Subject        *string `db:"subject" json:"subject"`
		ReceivedDate   *string `db:"received_date" json:"received_date"`
		Status         *string `db:"status" json:"status"`
	}
	type outgoingRow struct {
		ID           int     `db:"id" json:"id"`
		LetterNumber *string `db:"letter_number" json:"letter_number"`
		Subject      *string `db:"subject" json:"subject"`
		LetterDate   *string `db:"letter_date" json:"letter_date"`
		Status       *string `db:"status" json:"status"`
	}
	type meetingRow struct {
		ID            int     `db:"id" json:"id"`
		MeetingNumber *string `db:"meeting_number" json:"meeting_number"`
		Title         *string `db:"title" json:"title"`
		MeetingDate   *string `db:"meeting_date" json:"meeting_date"`
		StartTime     *string `db:"start_time" json:"start_time"`
		EndTime       *string `db:"end_time" json:"end_time"`
		Status        *string `db:"status" json:"status"`
	}

	var recentIncoming []incomingRow
	var recentOutgoing []outgoingRow
	var recentMeetings []meetingRow

	_ = h.db.Get(&stats.Rooms, `SELECT COUNT(*) FROM rooms`)

	if sc.Scope == "global" {
		_ = h.db.Get(&stats.IncomingLetters, `SELECT COUNT(*) FROM incoming_letters WHERE deleted_at IS NULL`)
		_ = h.db.Get(&stats.OutgoingLetters, `SELECT COUNT(*) FROM outgoing_letters WHERE deleted_at IS NULL`)
		_ = h.db.Get(&stats.Meetings, `SELECT COUNT(*) FROM meetings WHERE deleted_at IS NULL`)

		_ = h.db.Select(&recentIncoming, `
			SELECT id, incoming_number, sender, subject, TO_CHAR(received_date, 'YYYY-MM-DD') AS received_date, status
			FROM incoming_letters WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 6
		`)
		_ = h.db.Select(&recentOutgoing, `
			SELECT id, letter_number, subject, letter_date::text AS letter_date, status
			FROM outgoing_letters WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 6
		`)
		_ = h.db.Select(&recentMeetings, `
			SELECT id, meeting_number, title, meeting_date::text AS meeting_date, start_time::text AS start_time, end_time::text AS end_time, status
			FROM meetings WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 6
		`)
	} else if sc.Scope == "unit" {
		unitArr := pq.Array(sc.UnitIDs)
		userArr := pq.Array(sc.UserIDs)

		_ = h.db.Get(&stats.IncomingLetters, `
			SELECT COUNT(DISTINCT il.id) FROM incoming_letters il
			LEFT JOIN dispositions d ON d.incoming_letter_id = il.id
			WHERE il.deleted_at IS NULL
			  AND (il.organization_unit_id = ANY($1) OR il.registered_by = ANY($2) OR d.to_user_id = ANY($2))
		`, unitArr, userArr)

		_ = h.db.Get(&stats.OutgoingLetters, `
			SELECT COUNT(DISTINCT ol.id) FROM outgoing_letters ol
			LEFT JOIN letter_signatories ls ON ls.letter_id = ol.id
			WHERE ol.deleted_at IS NULL
			  AND (ol.created_by = ANY($1) OR ls.user_id = ANY($1))
		`, userArr)

		_ = h.db.Get(&stats.Meetings, `
			SELECT COUNT(DISTINCT m.id) FROM meetings m
			LEFT JOIN meeting_participants mp ON mp.meeting_id = m.id
			WHERE m.deleted_at IS NULL
			  AND (m.organizer_id = ANY($1) OR mp.user_id = ANY($1))
		`, userArr)

		_ = h.db.Select(&recentIncoming, `
			SELECT DISTINCT il.id, il.incoming_number, il.sender, il.subject, TO_CHAR(il.received_date, 'YYYY-MM-DD') AS received_date, il.status
			FROM incoming_letters il
			LEFT JOIN dispositions d ON d.incoming_letter_id = il.id
			WHERE il.deleted_at IS NULL
			  AND (il.organization_unit_id = ANY($1) OR il.registered_by = ANY($2) OR d.to_user_id = ANY($2))
			ORDER BY il.id DESC LIMIT 6
		`, unitArr, userArr)

		_ = h.db.Select(&recentOutgoing, `
			SELECT DISTINCT ol.id, ol.letter_number, ol.subject, ol.letter_date::text AS letter_date, ol.status
			FROM outgoing_letters ol
			LEFT JOIN letter_signatories ls ON ls.letter_id = ol.id
			WHERE ol.deleted_at IS NULL
			  AND (ol.created_by = ANY($1) OR ls.user_id = ANY($1))
			ORDER BY ol.id DESC LIMIT 6
		`, userArr)

		_ = h.db.Select(&recentMeetings, `
			SELECT DISTINCT m.id, m.meeting_number, m.title, m.meeting_date::text AS meeting_date, m.start_time::text AS start_time, m.end_time::text AS end_time, m.status
			FROM meetings m
			LEFT JOIN meeting_participants mp ON mp.meeting_id = m.id
			WHERE m.deleted_at IS NULL
			  AND (m.organizer_id = ANY($1) OR mp.user_id = ANY($1))
			ORDER BY m.id DESC LIMIT 6
		`, userArr)
	} else {
		// self scope
		_ = h.db.Get(&stats.IncomingLetters, `
			SELECT COUNT(DISTINCT il.id) FROM incoming_letters il
			LEFT JOIN dispositions d ON d.incoming_letter_id = il.id
			WHERE il.deleted_at IS NULL
			  AND (il.registered_by = $1 OR d.to_user_id = $1)
		`, sc.UserID)

		_ = h.db.Get(&stats.OutgoingLetters, `
			SELECT COUNT(DISTINCT ol.id) FROM outgoing_letters ol
			LEFT JOIN letter_signatories ls ON ls.letter_id = ol.id
			WHERE ol.deleted_at IS NULL
			  AND (ol.created_by = $1 OR ls.user_id = $1)
		`, sc.UserID)

		_ = h.db.Get(&stats.Meetings, `
			SELECT COUNT(DISTINCT m.id) FROM meetings m
			LEFT JOIN meeting_participants mp ON mp.meeting_id = m.id
			WHERE m.deleted_at IS NULL
			  AND (m.organizer_id = $1 OR mp.user_id = $1)
		`, sc.UserID)

		_ = h.db.Select(&recentIncoming, `
			SELECT DISTINCT il.id, il.incoming_number, il.sender, il.subject, TO_CHAR(il.received_date, 'YYYY-MM-DD') AS received_date, il.status
			FROM incoming_letters il
			LEFT JOIN dispositions d ON d.incoming_letter_id = il.id
			WHERE il.deleted_at IS NULL
			  AND (il.registered_by = $1 OR d.to_user_id = $1)
			ORDER BY il.id DESC LIMIT 6
		`, sc.UserID)

		_ = h.db.Select(&recentOutgoing, `
			SELECT DISTINCT ol.id, ol.letter_number, ol.subject, ol.letter_date::text AS letter_date, ol.status
			FROM outgoing_letters ol
			LEFT JOIN letter_signatories ls ON ls.letter_id = ol.id
			WHERE ol.deleted_at IS NULL
			  AND (ol.created_by = $1 OR ls.user_id = $1)
			ORDER BY ol.id DESC LIMIT 6
		`, sc.UserID)

		_ = h.db.Select(&recentMeetings, `
			SELECT DISTINCT m.id, m.meeting_number, m.title, m.meeting_date::text AS meeting_date, m.start_time::text AS start_time, m.end_time::text AS end_time, m.status
			FROM meetings m
			LEFT JOIN meeting_participants mp ON mp.meeting_id = m.id
			WHERE m.deleted_at IS NULL
			  AND (m.organizer_id = $1 OR mp.user_id = $1)
			ORDER BY m.id DESC LIMIT 6
		`, sc.UserID)
	}

	if recentIncoming == nil {
		recentIncoming = []incomingRow{}
	}
	if recentOutgoing == nil {
		recentOutgoing = []outgoingRow{}
	}
	if recentMeetings == nil {
		recentMeetings = []meetingRow{}
	}

	c.JSON(http.StatusOK, gin.H{
		"scope":           sc.Scope,
		"scope_label":     sc.ScopeLabel,
		"stats":           stats,
		"recent_incoming": recentIncoming,
		"recent_outgoing": recentOutgoing,
		"recent_meetings": recentMeetings,
	})
}
