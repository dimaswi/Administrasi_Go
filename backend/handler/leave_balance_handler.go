package handler

import (
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jmoiron/sqlx"
)

type LeaveBalanceHandler struct {
	db *sqlx.DB
}

func NewLeaveBalanceHandler(db *sqlx.DB) *LeaveBalanceHandler {
	return &LeaveBalanceHandler{db: db}
}

type LeaveBalanceRow struct {
	ID            int    `db:"id" json:"id"`
	EmployeeID    int    `db:"employee_id" json:"employee_id"`
	EmployeeName  string `db:"employee_name" json:"employee_name"`
	NIP           string `db:"nip" json:"nip"`
	LeaveTypeID   int    `db:"leave_type_id" json:"leave_type_id"`
	LeaveTypeName string `db:"leave_type_name" json:"leave_type_name"`
	LeaveTypeCode string `db:"leave_type_code" json:"leave_type_code"`
	Year          int    `db:"year" json:"year"`
	Quota         int    `db:"quota" json:"quota"`
	CarryOver     int    `db:"carry_over" json:"carry_over"`
	Used          int    `db:"used" json:"used"`
	Pending       int    `db:"pending" json:"pending"`
	Remaining     int    `db:"remaining" json:"remaining"`
}

// GET /api/leave-balances?year=2026&employee_id=
func (h *LeaveBalanceHandler) GetAll(c *gin.Context) {
	yearStr := c.DefaultQuery("year", strconv.Itoa(time.Now().Year()))
	year, err := strconv.Atoi(yearStr)
	if err != nil {
		year = time.Now().Year()
	}
	empIDStr := c.Query("employee_id")
	search := c.Query("search")

	// Ensure balances exist for active employees & active quota-based leave types for this year
	_, _ = h.db.Exec(`
		INSERT INTO leave_balances (employee_id, leave_type_id, year, quota, carry_over, used)
		SELECT e.id, lt.id, $1, COALESCE(lt.default_quota, 0), 0, 0
		FROM employees e
		CROSS JOIN leave_types lt
		WHERE lt.is_active = TRUE AND COALESCE(lt.default_quota, 0) > 0
		ON CONFLICT (employee_id, leave_type_id, year) DO NOTHING
	`, year)

	query := `
		SELECT
			lb.id,
			lb.employee_id,
			TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS employee_name,
			COALESCE(e.employee_id, e.nik, '') AS nip,
			lb.leave_type_id,
			lt.name AS leave_type_name,
			lt.code AS leave_type_code,
			lb.year,
			lb.quota,
			lb.carry_over,
			COALESCE((
				SELECT SUM(COALESCE(l.total_days, 1))
				FROM leaves l
				WHERE l.employee_id = lb.employee_id
				  AND l.leave_type_id = lb.leave_type_id
				  AND EXTRACT(YEAR FROM l.start_date) = lb.year
				  AND l.status = 'approved'
			), lb.used) AS used,
			COALESCE((
				SELECT SUM(COALESCE(l.total_days, 1))
				FROM leaves l
				WHERE l.employee_id = lb.employee_id
				  AND l.leave_type_id = lb.leave_type_id
				  AND EXTRACT(YEAR FROM l.start_date) = lb.year
				  AND l.status = 'pending'
			), 0) AS pending,
			(lb.quota + lb.carry_over
			 - COALESCE((
				SELECT SUM(COALESCE(l.total_days, 1))
				FROM leaves l
				WHERE l.employee_id = lb.employee_id
				  AND l.leave_type_id = lb.leave_type_id
				  AND EXTRACT(YEAR FROM l.start_date) = lb.year
				  AND l.status = 'approved'
			), lb.used)
			 - COALESCE((
				SELECT SUM(COALESCE(l.total_days, 1))
				FROM leaves l
				WHERE l.employee_id = lb.employee_id
				  AND l.leave_type_id = lb.leave_type_id
				  AND EXTRACT(YEAR FROM l.start_date) = lb.year
				  AND l.status = 'pending'
			), 0)) AS remaining
		FROM leave_balances lb
		JOIN employees e ON e.id = lb.employee_id
		JOIN leave_types lt ON lt.id = lb.leave_type_id
		WHERE lb.year = $1
	`
	args := []interface{}{year}
	argIdx := 2

	if empIDStr != "" {
		if empID, err := strconv.Atoi(empIDStr); err == nil {
			query += " AND lb.employee_id = $" + strconv.Itoa(argIdx)
			args = append(args, empID)
			argIdx++
		}
	}
	if search != "" {
		query += " AND (LOWER(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) LIKE LOWER($" + strconv.Itoa(argIdx) + ") OR LOWER(COALESCE(e.employee_id, e.nik, '')) LIKE LOWER($" + strconv.Itoa(argIdx) + ") OR LOWER(lt.name) LIKE LOWER($" + strconv.Itoa(argIdx) + "))"
		args = append(args, "%"+search+"%")
		argIdx++
	}

	query += " ORDER BY employee_name ASC, lt.sort_order ASC, lt.id ASC"

	var rows []LeaveBalanceRow
	if err := h.db.Select(&rows, query, args...); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat saldo cuti: " + err.Error()})
		return
	}
	if rows == nil {
		rows = []LeaveBalanceRow{}
	}

	c.JSON(http.StatusOK, gin.H{
		"year": year,
		"data": rows,
	})
}

// PUT /api/leave-balances/:id
func (h *LeaveBalanceHandler) Update(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}

	var req struct {
		Quota     int `json:"quota"`
		CarryOver int `json:"carry_over"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Payload tidak valid"})
		return
	}

	_, err = h.db.Exec(`
		UPDATE leave_balances
		SET quota = $1, carry_over = $2, updated_at = CURRENT_TIMESTAMP
		WHERE id = $3`, req.Quota, req.CarryOver, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui kuota cuti"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Saldo cuti berhasil diperbarui"})
}

// POST /api/leave-balances/reset-year
func (h *LeaveBalanceHandler) InitializeYear(c *gin.Context) {
	var req struct {
		Year int `json:"year"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.Year < 2020 {
		req.Year = time.Now().Year()
	}

	_, err := h.db.Exec(`
		INSERT INTO leave_balances (employee_id, leave_type_id, year, quota, carry_over, used)
		SELECT e.id, lt.id, $1, COALESCE(lt.default_quota, 0), 0, 0
		FROM employees e
		CROSS JOIN leave_types lt
		WHERE lt.is_active = TRUE AND COALESCE(lt.default_quota, 0) > 0
		ON CONFLICT (employee_id, leave_type_id, year) DO NOTHING
	`, req.Year)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal inisialisasi kuota tahunan"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Kuota cuti tahunan berhasil disinkronkan", "year": req.Year})
}
