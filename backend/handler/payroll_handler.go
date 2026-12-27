package handler

import (
	"encoding/json"
	"fmt"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jmoiron/sqlx"
)

type PayrollHandler struct {
	db *sqlx.DB
}

func NewPayrollHandler(db *sqlx.DB) *PayrollHandler {
	return &PayrollHandler{db: db}
}

type PayrollPeriodRow struct {
	ID            int       `db:"id" json:"id"`
	Name          string    `db:"name" json:"name"`
	Month         int       `db:"month" json:"month"`
	Year          int       `db:"year" json:"year"`
	Status        string    `db:"status" json:"status"`
	Notes         *string   `db:"notes" json:"notes"`
	EmployeeCount int       `db:"employee_count" json:"employee_count"`
	TotalNet      float64   `db:"total_net" json:"total_net"`
	CreatedAt     time.Time `db:"created_at" json:"created_at"`
}

type PayrollColumnRow struct {
	ID        int       `db:"id" json:"id"`
	Code      string    `db:"code" json:"code"`
	Name      string    `db:"name" json:"name"`
	Kind      string    `db:"kind" json:"kind"` // earning | deduction
	SortOrder int       `db:"sort_order" json:"sort_order"`
	IsActive  bool      `db:"is_active" json:"is_active"`
	CreatedAt time.Time `db:"created_at" json:"created_at"`
}

type PayrollItemRow struct {
	ID                  int                `db:"id" json:"id"`
	PeriodID            int                `db:"period_id" json:"period_id"`
	PeriodName          string             `db:"period_name" json:"period_name"`
	Month               int                `db:"month" json:"month"`
	Year                int                `db:"year" json:"year"`
	PeriodStatus        string             `db:"period_status" json:"period_status"`
	EmployeeID          int                `db:"employee_id" json:"employee_id"`
	EmployeeName        string             `db:"employee_name" json:"employee_name"`
	NIP                 string             `db:"nip" json:"nip"`
	Position            string             `db:"position" json:"position"`
	BaseSalary          float64            `db:"base_salary" json:"base_salary"`
	Allowance           float64            `db:"allowance" json:"allowance"`
	OvertimePay         float64            `db:"overtime_pay" json:"overtime_pay"`
	Bonus               float64            `db:"bonus" json:"bonus"`
	LateDeduction       float64            `db:"late_deduction" json:"late_deduction"`
	BpjsDeduction       float64            `db:"bpjs_deduction" json:"bpjs_deduction"`
	OtherDeduction      float64            `db:"other_deduction" json:"other_deduction"`
	CustomComponentsRaw string             `db:"custom_components" json:"-"`
	CustomComponents    map[string]float64 `db:"-" json:"custom_components"`
	NetSalary           float64            `db:"net_salary" json:"net_salary"`
	PresentDays         int                `db:"present_days" json:"present_days"`
	LateCount           int                `db:"late_count" json:"late_count"`
	OvertimeHours       float64            `db:"overtime_hours" json:"overtime_hours"`
	LeaveDays           int                `db:"leave_days" json:"leave_days"`
	Notes               *string            `db:"notes" json:"notes"`
}

func parseCustomComponents(raw string) map[string]float64 {
	res := make(map[string]float64)
	if strings.TrimSpace(raw) == "" {
		return res
	}
	_ = json.Unmarshal([]byte(raw), &res)
	if res == nil {
		return make(map[string]float64)
	}
	return res
}

func (h *PayrollHandler) GetColumns(c *gin.Context) {
	var cols []PayrollColumnRow
	err := h.db.Select(&cols, `
		SELECT id, code, name, kind, sort_order, is_active, created_at
		FROM payroll_columns
		WHERE is_active = TRUE
		ORDER BY CASE WHEN kind = 'earning' THEN 0 ELSE 1 END, sort_order ASC, id ASC
	`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat kolom gaji"})
		return
	}
	if cols == nil {
		cols = []PayrollColumnRow{}
	}
	c.JSON(http.StatusOK, gin.H{"data": cols})
}

func (h *PayrollHandler) CreateColumn(c *gin.Context) {
	var req struct {
		Name string `json:"name" binding:"required"`
		Kind string `json:"kind" binding:"required"` // earning | deduction
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nama dan jenis kolom wajib diisi"})
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nama kolom tidak boleh kosong"})
		return
	}
	if req.Kind != "earning" && req.Kind != "deduction" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Jenis kolom harus 'earning' (Pendapatan) atau 'deduction' (Potongan)"})
		return
	}

	re := regexp.MustCompile(`[^a-z0-9]+`)
	baseCode := strings.Trim(re.ReplaceAllString(strings.ToLower(req.Name), "_"), "_")
	if baseCode == "" {
		baseCode = "komponen"
	}
	if len(baseCode) > 40 {
		baseCode = baseCode[:40]
	}
	code := fmt.Sprintf("%s_%d", baseCode, time.Now().Unix()%100000)

	var nextOrder int
	_ = h.db.Get(&nextOrder, `SELECT COALESCE(MAX(sort_order), 0) + 1 FROM payroll_columns WHERE kind = $1`, req.Kind)

	var col PayrollColumnRow
	err := h.db.Get(&col, `
		INSERT INTO payroll_columns (code, name, kind, sort_order, is_active)
		VALUES ($1, $2, $3, $4, TRUE)
		RETURNING id, code, name, kind, sort_order, is_active, created_at
	`, code, req.Name, req.Kind, nextOrder)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menambah kolom gaji: " + err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"data": col, "message": "Kolom gaji berhasil ditambahkan"})
}

func (h *PayrollHandler) DeleteColumn(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID kolom tidak valid"})
		return
	}
	_, err = h.db.Exec(`UPDATE payroll_columns SET is_active = FALSE WHERE id = $1`, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus kolom gaji"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Kolom gaji berhasil dihapus"})
}

func (h *PayrollHandler) GetPeriods(c *gin.Context) {
	var rows []PayrollPeriodRow
	err := h.db.Select(&rows, `
		SELECT p.id, p.name, p.month, p.year, p.status, p.notes, p.created_at,
		       COUNT(pi.id) AS employee_count,
		       COALESCE(SUM(pi.net_salary), 0) AS total_net
		FROM payroll_periods p
		LEFT JOIN payroll_items pi ON pi.period_id = p.id
		GROUP BY p.id
		ORDER BY p.year DESC, p.month DESC
	`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat periode penggajian"})
		return
	}
	if rows == nil {
		rows = []PayrollPeriodRow{}
	}
	c.JSON(http.StatusOK, gin.H{"data": rows})
}

func (h *PayrollHandler) CreatePeriod(c *gin.Context) {
	var req struct {
		Name  string `json:"name"`
		Month int    `json:"month" binding:"required"`
		Year  int    `json:"year" binding:"required"`
		Notes string `json:"notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Bulan dan tahun wajib diisi"})
		return
	}
	if req.Name == "" {
		req.Name = fmt.Sprintf("Penggajian %02d/%d", req.Month, req.Year)
	}
	userID := getContextUserID(c)

	var periodID int
	err := h.db.QueryRow(`
		INSERT INTO payroll_periods (name, month, year, status, notes, created_by)
		VALUES ($1, $2, $3, 'draft', NULLIF($4,''), $5)
		ON CONFLICT (month, year) DO UPDATE SET name = EXCLUDED.name, updated_at = CURRENT_TIMESTAMP
		RETURNING id
	`, req.Name, req.Month, req.Year, req.Notes, userID).Scan(&periodID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat periode gaji: " + err.Error()})
		return
	}

	// Auto-generate payroll items for all employees synced with attendances, overtime_requests, and leaves
	_, _ = h.db.Exec(`
		INSERT INTO payroll_items (
			period_id, employee_id, base_salary, allowance, overtime_pay, bonus,
			late_deduction, bpjs_deduction, other_deduction, net_salary,
			present_days, late_count, overtime_hours, leave_days
		)
		SELECT
			$1,
			e.id,
			3500000,
			500000,
			COALESCE((
				SELECT SUM(o.duration_hours) * 25000
				FROM overtime_requests o
				WHERE o.employee_id = e.id AND o.status = 'approved'
				  AND EXTRACT(MONTH FROM o.date) = $2 AND EXTRACT(YEAR FROM o.date) = $3
			), 0),
			0,
			COALESCE((
				SELECT COUNT(*) * 25000
				FROM attendances a
				WHERE a.employee_id = e.id
				  AND (a.status = 'late' OR COALESCE(a.late_minutes, 0) > 0)
				  AND EXTRACT(MONTH FROM a.date) = $2 AND EXTRACT(YEAR FROM a.date) = $3
			), 0),
			100000,
			0,
			(3500000 + 500000
			 + COALESCE((
				SELECT SUM(o.duration_hours) * 25000
				FROM overtime_requests o
				WHERE o.employee_id = e.id AND o.status = 'approved'
				  AND EXTRACT(MONTH FROM o.date) = $2 AND EXTRACT(YEAR FROM o.date) = $3
			), 0)
			 - COALESCE((
				SELECT COUNT(*) * 25000
				FROM attendances a
				WHERE a.employee_id = e.id
				  AND (a.status = 'late' OR COALESCE(a.late_minutes, 0) > 0)
				  AND EXTRACT(MONTH FROM a.date) = $2 AND EXTRACT(YEAR FROM a.date) = $3
			), 0)
			 - 100000),
			COALESCE((
				SELECT COUNT(*) FROM attendances a
				WHERE a.employee_id = e.id
				  AND EXTRACT(MONTH FROM a.date) = $2 AND EXTRACT(YEAR FROM a.date) = $3
			), 0),
			COALESCE((
				SELECT COUNT(*) FROM attendances a
				WHERE a.employee_id = e.id
				  AND (a.status = 'late' OR COALESCE(a.late_minutes, 0) > 0)
				  AND EXTRACT(MONTH FROM a.date) = $2 AND EXTRACT(YEAR FROM a.date) = $3
			), 0),
			COALESCE((
				SELECT SUM(o.duration_hours) FROM overtime_requests o
				WHERE o.employee_id = e.id AND o.status = 'approved'
				  AND EXTRACT(MONTH FROM o.date) = $2 AND EXTRACT(YEAR FROM o.date) = $3
			), 0),
			COALESCE((
				SELECT SUM(COALESCE(l.total_days, 1)) FROM leaves l
				WHERE l.employee_id = e.id AND l.status = 'approved'
				  AND EXTRACT(MONTH FROM l.start_date) = $2 AND EXTRACT(YEAR FROM l.start_date) = $3
			), 0)
		FROM employees e
		ON CONFLICT (period_id, employee_id) DO NOTHING
	`, periodID, req.Month, req.Year)

	c.JSON(http.StatusCreated, gin.H{"id": periodID, "message": "Periode & draf slip gaji berhasil digenerate"})
}

func (h *PayrollHandler) GetPeriodItems(c *gin.Context) {
	periodID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID periode tidak valid"})
		return
	}
	var rows []PayrollItemRow
	err = h.db.Select(&rows, `
		SELECT pi.id, pi.period_id, p.name AS period_name, p.month, p.year, p.status AS period_status,
		       pi.employee_id,
		       TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS employee_name,
		       COALESCE(e.employee_id, e.nik, '') AS nip,
		       COALESCE(e.position, '') AS position,
		       pi.base_salary, pi.allowance, pi.overtime_pay, pi.bonus,
		       pi.late_deduction, pi.bpjs_deduction, pi.other_deduction,
		       COALESCE(pi.custom_components::text, '{}') AS custom_components,
		       pi.net_salary,
		       pi.present_days, pi.late_count, pi.overtime_hours, pi.leave_days, pi.notes
		FROM payroll_items pi
		JOIN payroll_periods p ON p.id = pi.period_id
		JOIN employees e ON e.id = pi.employee_id
		WHERE pi.period_id = $1
		ORDER BY employee_name ASC
	`, periodID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat rincian gaji"})
		return
	}
	if rows == nil {
		rows = []PayrollItemRow{}
	}
	for i := range rows {
		rows[i].CustomComponents = parseCustomComponents(rows[i].CustomComponentsRaw)
	}
	c.JSON(http.StatusOK, gin.H{"data": rows})
}

func (h *PayrollHandler) GetItemByID(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID item tidak valid"})
		return
	}
	var row PayrollItemRow
	err = h.db.Get(&row, `
		SELECT pi.id, pi.period_id, p.name AS period_name, p.month, p.year, p.status AS period_status,
		       pi.employee_id,
		       TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS employee_name,
		       COALESCE(e.employee_id, e.nik, '') AS nip,
		       COALESCE(e.position, '') AS position,
		       pi.base_salary, pi.allowance, pi.overtime_pay, pi.bonus,
		       pi.late_deduction, pi.bpjs_deduction, pi.other_deduction,
		       COALESCE(pi.custom_components::text, '{}') AS custom_components,
		       pi.net_salary,
		       pi.present_days, pi.late_count, pi.overtime_hours, pi.leave_days, pi.notes
		FROM payroll_items pi
		JOIN payroll_periods p ON p.id = pi.period_id
		JOIN employees e ON e.id = pi.employee_id
		WHERE pi.id = $1
	`, id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Slip gaji tidak ditemukan"})
		return
	}
	row.CustomComponents = parseCustomComponents(row.CustomComponentsRaw)
	c.JSON(http.StatusOK, row)
}

func (h *PayrollHandler) UpdateItem(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID item tidak valid"})
		return
	}
	var req struct {
		BaseSalary       float64            `json:"base_salary"`
		Allowance        float64            `json:"allowance"`
		OvertimePay      float64            `json:"overtime_pay"`
		Bonus            float64            `json:"bonus"`
		LateDeduction    float64            `json:"late_deduction"`
		BpjsDeduction    float64            `json:"bpjs_deduction"`
		OtherDeduction   float64            `json:"other_deduction"`
		CustomComponents map[string]float64 `json:"custom_components"`
		Notes            string             `json:"notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Payload tidak valid"})
		return
	}

	if req.CustomComponents == nil {
		req.CustomComponents = make(map[string]float64)
	}

	// Calculate custom earnings & deductions from active payroll_columns
	var cols []PayrollColumnRow
	_ = h.db.Select(&cols, `SELECT id, code, name, kind, sort_order, is_active, created_at FROM payroll_columns WHERE is_active = TRUE`)
	customEarn := 0.0
	customDed := 0.0
	for _, col := range cols {
		val := req.CustomComponents[col.Code]
		if col.Kind == "deduction" {
			customDed += val
		} else {
			customEarn += val
		}
	}

	totalGross := req.BaseSalary + req.Allowance + req.OvertimePay + req.Bonus + customEarn
	totalDed := req.LateDeduction + req.BpjsDeduction + req.OtherDeduction + customDed
	net := totalGross - totalDed

	customJSON, err := json.Marshal(req.CustomComponents)
	if err != nil {
		customJSON = []byte("{}")
	}

	_, err = h.db.Exec(`
		UPDATE payroll_items
		SET base_salary=$1, allowance=$2, overtime_pay=$3, bonus=$4,
		    late_deduction=$5, bpjs_deduction=$6, other_deduction=$7,
		    custom_components=$8::jsonb, net_salary=$9,
		    notes=NULLIF($10,''), updated_at=CURRENT_TIMESTAMP
		WHERE id=$11
	`, req.BaseSalary, req.Allowance, req.OvertimePay, req.Bonus, req.LateDeduction, req.BpjsDeduction, req.OtherDeduction, string(customJSON), net, req.Notes, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui komponen gaji"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"message":          "Slip gaji berhasil diperbarui",
		"total_gross":      totalGross,
		"total_deduction":  totalDed,
		"net_salary":       net,
		"custom_components": req.CustomComponents,
	})
}

func (h *PayrollHandler) DeleteItem(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID item tidak valid"})
		return
	}
	_, err = h.db.Exec(`DELETE FROM payroll_items WHERE id = $1`, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus baris gaji"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Baris gaji berhasil dihapus"})
}

func (h *PayrollHandler) UpdatePeriodStatus(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID periode tidak valid"})
		return
	}
	var req struct {
		Status string `json:"status" binding:"required"` // draft, finalized, paid
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Status tidak valid"})
		return
	}
	_, err = h.db.Exec(`UPDATE payroll_periods SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, req.Status, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengubah status periode"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Status periode gaji diperbarui"})
}
