package handler

import (
	"fmt"
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jmoiron/sqlx"
)

type OvertimeCorrectionHandler struct {
	db *sqlx.DB
}

func NewOvertimeCorrectionHandler(db *sqlx.DB) *OvertimeCorrectionHandler {
	return &OvertimeCorrectionHandler{db: db}
}

type OvertimeRequestRow struct {
	ID            int        `db:"id" json:"id"`
	EmployeeID    int        `db:"employee_id" json:"employee_id"`
	EmployeeName  string     `db:"employee_name" json:"employee_name"`
	Date          string     `db:"date" json:"date"`
	StartTime     string     `db:"start_time" json:"start_time"`
	EndTime       string     `db:"end_time" json:"end_time"`
	DurationHours float64    `db:"duration_hours" json:"duration_hours"`
	Reason        string     `db:"reason" json:"reason"`
	Status        string     `db:"status" json:"status"`
	ApprovedBy    *int       `db:"approved_by" json:"approved_by"`
	ApproverName  *string    `db:"approver_name" json:"approver_name"`
	ApprovedAt    *time.Time `db:"approved_at" json:"approved_at"`
	ApprovalNotes *string    `db:"approval_notes" json:"approval_notes"`
	CreatedAt     time.Time  `db:"created_at" json:"created_at"`
}

type AttendanceCorrectionRow struct {
	ID                int        `db:"id" json:"id"`
	EmployeeID        int        `db:"employee_id" json:"employee_id"`
	EmployeeName      string     `db:"employee_name" json:"employee_name"`
	AttendanceID      *int       `db:"attendance_id" json:"attendance_id"`
	Date              string     `db:"date" json:"date"`
	CorrectionType    string     `db:"correction_type" json:"correction_type"`
	RequestedClockIn  *string    `db:"requested_clock_in" json:"requested_clock_in"`
	RequestedClockOut *string    `db:"requested_clock_out" json:"requested_clock_out"`
	Reason            string     `db:"reason" json:"reason"`
	Status            string     `db:"status" json:"status"`
	ApprovedBy        *int       `db:"approved_by" json:"approved_by"`
	ApproverName      *string    `db:"approver_name" json:"approver_name"`
	ApprovedAt        *time.Time `db:"approved_at" json:"approved_at"`
	ApprovalNotes     *string    `db:"approval_notes" json:"approval_notes"`
	CreatedAt         time.Time  `db:"created_at" json:"created_at"`
}

func calcDurationHours(startTime, endTime string) float64 {
	parseHM := func(s string) (int, bool) {
		parts := strings.Split(strings.TrimSpace(s), ":")
		if len(parts) < 2 {
			return 0, false
		}
		h, err1 := strconv.Atoi(parts[0])
		m, err2 := strconv.Atoi(parts[1])
		if err1 != nil || err2 != nil {
			return 0, false
		}
		return h*60 + m, true
	}
	sMin, ok1 := parseHM(startTime)
	eMin, ok2 := parseHM(endTime)
	if !ok1 || !ok2 {
		return 0
	}
	diff := eMin - sMin
	if diff < 0 {
		diff += 24 * 60
	}
	return math.Round(float64(diff)/60.0*100) / 100
}

// ================= OVERTIME =================

func (h *OvertimeCorrectionHandler) GetAllOvertimes(c *gin.Context) {
	status := c.Query("status")
	empIDStr := c.Query("employee_id")

	query := `
		SELECT o.id, o.employee_id,
		       TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS employee_name,
		       TO_CHAR(o.date, 'YYYY-MM-DD') AS date,
		       o.start_time, o.end_time, o.duration_hours, o.reason, o.status,
		       o.approved_by, u.name AS approver_name, o.approved_at, o.approval_notes, o.created_at
		FROM overtime_requests o
		JOIN employees e ON e.id = o.employee_id
		LEFT JOIN users u ON u.id = o.approved_by
		WHERE 1=1
	`
	args := []interface{}{}
	idx := 1
	if status != "" && status != "all" {
		query += " AND o.status = $" + strconv.Itoa(idx)
		args = append(args, status)
		idx++
	}
	if empIDStr != "" {
		if empID, err := strconv.Atoi(empIDStr); err == nil {
			query += " AND o.employee_id = $" + strconv.Itoa(idx)
			args = append(args, empID)
			idx++
		}
	}
	query += " ORDER BY o.created_at DESC LIMIT 200"

	var rows []OvertimeRequestRow
	if err := h.db.Select(&rows, query, args...); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat data lembur"})
		return
	}
	if rows == nil {
		rows = []OvertimeRequestRow{}
	}
	c.JSON(http.StatusOK, gin.H{"data": rows})
}

func (h *OvertimeCorrectionHandler) CreateOvertime(c *gin.Context) {
	var req struct {
		EmployeeID int    `json:"employee_id"`
		Date       string `json:"date" binding:"required"`
		StartTime  string `json:"start_time" binding:"required"`
		EndTime    string `json:"end_time" binding:"required"`
		Reason     string `json:"reason" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data pengajuan lembur tidak lengkap"})
		return
	}

	if req.EmployeeID == 0 {
		uid := getContextUserID(c)
		if uid > 0 {
			_ = h.db.Get(&req.EmployeeID, `SELECT id FROM employees WHERE user_id = $1 AND deleted_at IS NULL LIMIT 1`, uid)
		}
	}
	if req.EmployeeID == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Pegawai tidak ditemukan"})
		return
	}

	dur := calcDurationHours(req.StartTime, req.EndTime)
	var id int
	err := h.db.QueryRow(`
		INSERT INTO overtime_requests (employee_id, date, start_time, end_time, duration_hours, reason, status)
		VALUES ($1, $2, $3, $4, $5, $6, 'pending')
		RETURNING id
	`, req.EmployeeID, req.Date, req.StartTime, req.EndTime, dur, req.Reason).Scan(&id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan pengajuan lembur: " + err.Error()})
		return
	}

	actorUID := getContextUserID(c)
	targets := getUserIDsWithPermission(h.db, "overtime.approve")
	if empUID := getEmployeeUserID(h.db, req.EmployeeID); empUID > 0 {
		targets = append(targets, empUID)
	}
	createNotification(
		h.db,
		actorUID,
		targets,
		"Pengajuan Lembur Baru",
		fmt.Sprintf("Tanggal %s (%s–%s, %.1f jam): %s", req.Date, req.StartTime, req.EndTime, dur, req.Reason),
		"info",
		fmt.Sprintf("/hr/overtime-corrections/overtime/%d", id),
	)

	c.JSON(http.StatusCreated, gin.H{"id": id, "message": "Pengajuan lembur berhasil dikirim"})
}

func (h *OvertimeCorrectionHandler) GetOvertimeByID(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}
	var row OvertimeRequestRow
	err = h.db.Get(&row, `
		SELECT o.id, o.employee_id,
		       TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS employee_name,
		       TO_CHAR(o.date, 'YYYY-MM-DD') AS date,
		       o.start_time, o.end_time, o.duration_hours, o.reason, o.status,
		       o.approved_by, u.name AS approver_name, o.approved_at, o.approval_notes, o.created_at
		FROM overtime_requests o
		JOIN employees e ON e.id = o.employee_id
		LEFT JOIN users u ON u.id = o.approved_by
		WHERE o.id = $1
	`, id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data lembur tidak ditemukan"})
		return
	}
	c.JSON(http.StatusOK, row)
}

func (h *OvertimeCorrectionHandler) UpdateOvertime(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}
	var req struct {
		Date      string `json:"date" binding:"required"`
		StartTime string `json:"start_time" binding:"required"`
		EndTime   string `json:"end_time" binding:"required"`
		Reason    string `json:"reason" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data lembur tidak lengkap"})
		return
	}
	dur := calcDurationHours(req.StartTime, req.EndTime)
	_, err = h.db.Exec(`
		UPDATE overtime_requests
		SET date=$1, start_time=$2, end_time=$3, duration_hours=$4, reason=$5, updated_at=CURRENT_TIMESTAMP
		WHERE id=$6 AND status='pending'
	`, req.Date, req.StartTime, req.EndTime, dur, req.Reason, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui lembur"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Data lembur diperbarui"})
}

func (h *OvertimeCorrectionHandler) ReviewOvertime(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}
	var req struct {
		Status        string `json:"status" binding:"required"` // approved, rejected
		ApprovalNotes string `json:"approval_notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || (req.Status != "approved" && req.Status != "rejected") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Status persetujuan tidak valid"})
		return
	}

	userID := getContextUserID(c)

	_, err = h.db.Exec(`
		UPDATE overtime_requests
		SET status = $1, approved_by = $2, approved_at = CURRENT_TIMESTAMP, approval_notes = $3, updated_at = CURRENT_TIMESTAMP
		WHERE id = $4
	`, req.Status, userID, req.ApprovalNotes, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memproses persetujuan lembur"})
		return
	}

	var otEmpID int
	var otDate string
	if errGet := h.db.QueryRow(`SELECT employee_id, TO_CHAR(date, 'YYYY-MM-DD') FROM overtime_requests WHERE id = $1`, id).Scan(&otEmpID, &otDate); errGet == nil {
		statusText := "Disetujui (ACC)"
		notifType := "success"
		if req.Status == "rejected" {
			statusText = "Ditolak"
			notifType = "warning"
		}
		createNotification(
			h.db,
			userID,
			[]int{getEmployeeUserID(h.db, otEmpID)},
			fmt.Sprintf("Pengajuan Lembur %s", statusText),
			fmt.Sprintf("Lembur tanggal %s telah %s. %s", otDate, statusText, req.ApprovalNotes),
			notifType,
			fmt.Sprintf("/hr/overtime-corrections/overtime/%d", id),
		)
	}

	c.JSON(http.StatusOK, gin.H{"message": "Pengajuan lembur berhasil diproses"})
}

// ================= ATTENDANCE CORRECTIONS =================

func (h *OvertimeCorrectionHandler) GetAllCorrections(c *gin.Context) {
	status := c.Query("status")
	empIDStr := c.Query("employee_id")

	query := `
		SELECT ac.id, ac.employee_id,
		       TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS employee_name,
		       ac.attendance_id,
		       TO_CHAR(ac.date, 'YYYY-MM-DD') AS date,
		       ac.correction_type, ac.requested_clock_in, ac.requested_clock_out,
		       ac.reason, ac.status, ac.approved_by, u.name AS approver_name,
		       ac.approved_at, ac.approval_notes, ac.created_at
		FROM attendance_corrections ac
		JOIN employees e ON e.id = ac.employee_id
		LEFT JOIN users u ON u.id = ac.approved_by
		WHERE 1=1
	`
	args := []interface{}{}
	idx := 1
	if status != "" && status != "all" {
		query += " AND ac.status = $" + strconv.Itoa(idx)
		args = append(args, status)
		idx++
	}
	if empIDStr != "" {
		if empID, err := strconv.Atoi(empIDStr); err == nil {
			query += " AND ac.employee_id = $" + strconv.Itoa(idx)
			args = append(args, empID)
			idx++
		}
	}
	query += " ORDER BY ac.created_at DESC LIMIT 200"

	var rows []AttendanceCorrectionRow
	if err := h.db.Select(&rows, query, args...); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat koreksi absensi"})
		return
	}
	if rows == nil {
		rows = []AttendanceCorrectionRow{}
	}
	c.JSON(http.StatusOK, gin.H{"data": rows})
}

func (h *OvertimeCorrectionHandler) CreateCorrection(c *gin.Context) {
	var req struct {
		EmployeeID        int     `json:"employee_id"`
		Date              string  `json:"date" binding:"required"`
		CorrectionType    string  `json:"correction_type"`
		RequestedClockIn  *string `json:"requested_clock_in"`
		RequestedClockOut *string `json:"requested_clock_out"`
		Reason            string  `json:"reason" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data koreksi absensi tidak lengkap"})
		return
	}

	if req.EmployeeID == 0 {
		uid := getContextUserID(c)
		if uid > 0 {
			_ = h.db.Get(&req.EmployeeID, `SELECT id FROM employees WHERE user_id = $1 AND deleted_at IS NULL LIMIT 1`, uid)
		}
	}
	if req.EmployeeID == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Pegawai tidak ditemukan"})
		return
	}
	if req.CorrectionType == "" {
		req.CorrectionType = "both"
	}

	var id int
	err := h.db.QueryRow(`
		INSERT INTO attendance_corrections (employee_id, date, correction_type, requested_clock_in, requested_clock_out, reason, status)
		VALUES ($1, $2, $3, $4, $5, $6, 'pending')
		RETURNING id
	`, req.EmployeeID, req.Date, req.CorrectionType, req.RequestedClockIn, req.RequestedClockOut, req.Reason).Scan(&id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan koreksi absensi: " + err.Error()})
		return
	}

	actorUID := getContextUserID(c)
	targets := getUserIDsWithPermission(h.db, "attendance_correction.approve")
	if empUID := getEmployeeUserID(h.db, req.EmployeeID); empUID > 0 {
		targets = append(targets, empUID)
	}
	createNotification(
		h.db,
		actorUID,
		targets,
		"Pengajuan Koreksi Absensi Baru",
		fmt.Sprintf("Tanggal %s: %s", req.Date, req.Reason),
		"info",
		fmt.Sprintf("/hr/overtime-corrections/correction/%d", id),
	)

	c.JSON(http.StatusCreated, gin.H{"id": id, "message": "Pengajuan koreksi absensi berhasil dikirim"})
}

func (h *OvertimeCorrectionHandler) GetCorrectionByID(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}
	var row AttendanceCorrectionRow
	err = h.db.Get(&row, `
		SELECT ac.id, ac.employee_id,
		       TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS employee_name,
		       ac.attendance_id,
		       TO_CHAR(ac.date, 'YYYY-MM-DD') AS date,
		       ac.correction_type, ac.requested_clock_in, ac.requested_clock_out,
		       ac.reason, ac.status, ac.approved_by, u.name AS approver_name,
		       ac.approved_at, ac.approval_notes, ac.created_at
		FROM attendance_corrections ac
		JOIN employees e ON e.id = ac.employee_id
		LEFT JOIN users u ON u.id = ac.approved_by
		WHERE ac.id = $1
	`, id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data koreksi tidak ditemukan"})
		return
	}
	c.JSON(http.StatusOK, row)
}

func (h *OvertimeCorrectionHandler) UpdateCorrection(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}
	var req struct {
		Date              string  `json:"date" binding:"required"`
		RequestedClockIn  *string `json:"requested_clock_in"`
		RequestedClockOut *string `json:"requested_clock_out"`
		Reason            string  `json:"reason" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data koreksi tidak lengkap"})
		return
	}
	_, err = h.db.Exec(`
		UPDATE attendance_corrections
		SET date=$1, requested_clock_in=$2, requested_clock_out=$3, reason=$4, updated_at=CURRENT_TIMESTAMP
		WHERE id=$5 AND status='pending'
	`, req.Date, req.RequestedClockIn, req.RequestedClockOut, req.Reason, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui koreksi absensi"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Koreksi absensi diperbarui"})
}

func (h *OvertimeCorrectionHandler) ReviewCorrection(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}
	var req struct {
		Status        string `json:"status" binding:"required"`
		ApprovalNotes string `json:"approval_notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || (req.Status != "approved" && req.Status != "rejected") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Status persetujuan tidak valid"})
		return
	}

	userID := getContextUserID(c)

	var corr AttendanceCorrectionRow
	if err := h.db.Get(&corr, `
		SELECT id, employee_id, TO_CHAR(date, 'YYYY-MM-DD') AS date, correction_type, requested_clock_in, requested_clock_out, reason, status
		FROM attendance_corrections WHERE id = $1`, id); err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data koreksi tidak ditemukan"})
		return
	}

	_, err = h.db.Exec(`
		UPDATE attendance_corrections
		SET status = $1, approved_by = $2, approved_at = CURRENT_TIMESTAMP, approval_notes = $3, updated_at = CURRENT_TIMESTAMP
		WHERE id = $4
	`, req.Status, userID, req.ApprovalNotes, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memproses koreksi absensi"})
		return
	}

	// If approved, automatically apply the corrected clock_in / clock_out to attendances table
	if req.Status == "approved" {
		var existingID int
		errFind := h.db.Get(&existingID, `SELECT id FROM attendances WHERE employee_id = $1 AND date = $2 ORDER BY id DESC LIMIT 1`, corr.EmployeeID, corr.Date)
		if errFind == nil && existingID > 0 {
			if corr.RequestedClockIn != nil && *corr.RequestedClockIn != "" {
				_, _ = h.db.Exec(`UPDATE attendances SET clock_in = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, *corr.RequestedClockIn, existingID)
			}
			if corr.RequestedClockOut != nil && *corr.RequestedClockOut != "" {
				_, _ = h.db.Exec(`UPDATE attendances SET clock_out = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, *corr.RequestedClockOut, existingID)
			}
		} else {
			_, _ = h.db.Exec(`
				INSERT INTO attendances (employee_id, date, clock_in, clock_out, status, notes, created_at, updated_at)
				VALUES ($1, $2, $3, $4, 'present', $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
			`, corr.EmployeeID, corr.Date, corr.RequestedClockIn, corr.RequestedClockOut, "[Koreksi Absensi ACC] "+corr.Reason)
		}
	}

	statusText := "Disetujui (ACC)"
	notifType := "success"
	if req.Status == "rejected" {
		statusText = "Ditolak"
		notifType = "warning"
	}
	createNotification(
		h.db,
		userID,
		[]int{getEmployeeUserID(h.db, corr.EmployeeID)},
		fmt.Sprintf("Koreksi Absensi %s", statusText),
		fmt.Sprintf("Koreksi absensi tanggal %s telah %s. %s", corr.Date, statusText, req.ApprovalNotes),
		notifType,
		fmt.Sprintf("/hr/overtime-corrections/correction/%d", id),
	)

	c.JSON(http.StatusOK, gin.H{"message": "Koreksi absensi berhasil diproses"})
}
