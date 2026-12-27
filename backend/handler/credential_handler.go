package handler

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jmoiron/sqlx"
)

type CredentialHandler struct {
	db *sqlx.DB
}

func NewCredentialHandler(db *sqlx.DB) *CredentialHandler {
	return &CredentialHandler{db: db}
}

type EmployeeCredentialRow struct {
	ID             int       `db:"id" json:"id"`
	EmployeeID     int       `db:"employee_id" json:"employee_id"`
	EmployeeName   string    `db:"employee_name" json:"employee_name"`
	NIP            string    `db:"nip" json:"nip"`
	Position       string    `db:"position" json:"position"`
	CredentialType string    `db:"credential_type" json:"credential_type"`
	DocumentNumber string    `db:"document_number" json:"document_number"`
	Issuer         *string   `db:"issuer" json:"issuer"`
	IssueDate      *string   `db:"issue_date" json:"issue_date"`
	ExpiryDate     *string   `db:"expiry_date" json:"expiry_date"`
	DaysRemaining  *int      `db:"days_remaining" json:"days_remaining"`
	FilePath       *string   `db:"file_path" json:"file_path"`
	Notes          *string   `db:"notes" json:"notes"`
	CreatedAt      time.Time `db:"created_at" json:"created_at"`
}

func (h *CredentialHandler) GetAll(c *gin.Context) {
	credType := c.Query("type")
	expiryFilter := c.Query("expiry") // expired, 30, 60, 90, valid
	search := c.Query("search")

	query := `
		SELECT ec.id, ec.employee_id,
		       TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS employee_name,
		       COALESCE(e.employee_id, e.nik, '') AS nip,
		       COALESCE(e.position, '') AS position,
		       ec.credential_type, ec.document_number, ec.issuer,
		       TO_CHAR(ec.issue_date, 'YYYY-MM-DD') AS issue_date,
		       TO_CHAR(ec.expiry_date, 'YYYY-MM-DD') AS expiry_date,
		       CASE WHEN ec.expiry_date IS NOT NULL THEN (ec.expiry_date - CURRENT_DATE) ELSE NULL END AS days_remaining,
		       ec.file_path, ec.notes, ec.created_at
		FROM employee_license_credentials ec
		JOIN employees e ON e.id = ec.employee_id
		WHERE 1=1
	`
	args := []interface{}{}
	idx := 1

	if credType != "" && credType != "all" {
		query += " AND ec.credential_type = $" + strconv.Itoa(idx)
		args = append(args, credType)
		idx++
	}
	if search != "" {
		query += " AND (LOWER(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) LIKE LOWER($" + strconv.Itoa(idx) + ") OR LOWER(ec.document_number) LIKE LOWER($" + strconv.Itoa(idx) + ") OR LOWER(COALESCE(ec.issuer,'')) LIKE LOWER($" + strconv.Itoa(idx) + "))"
		args = append(args, "%"+search+"%")
		idx++
	}
	switch expiryFilter {
	case "expired":
		query += " AND ec.expiry_date IS NOT NULL AND ec.expiry_date < CURRENT_DATE"
	case "30":
		query += " AND ec.expiry_date IS NOT NULL AND ec.expiry_date >= CURRENT_DATE AND ec.expiry_date <= CURRENT_DATE + INTERVAL '30 days'"
	case "60":
		query += " AND ec.expiry_date IS NOT NULL AND ec.expiry_date >= CURRENT_DATE AND ec.expiry_date <= CURRENT_DATE + INTERVAL '60 days'"
	case "90":
		query += " AND ec.expiry_date IS NOT NULL AND ec.expiry_date >= CURRENT_DATE AND ec.expiry_date <= CURRENT_DATE + INTERVAL '90 days'"
	case "valid":
		query += " AND (ec.expiry_date IS NULL OR ec.expiry_date > CURRENT_DATE + INTERVAL '90 days')"
	}

	query += " ORDER BY ec.expiry_date ASC NULLS LAST, ec.created_at DESC"

	var rows []EmployeeCredentialRow
	if err := h.db.Select(&rows, query, args...); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat data STR/SIP/Kontrak: " + err.Error()})
		return
	}
	if rows == nil {
		rows = []EmployeeCredentialRow{}
	}

	// Summary stats
	var summary struct {
		Total      int `db:"total" json:"total"`
		Expired    int `db:"expired" json:"expired"`
		Expiring30 int `db:"expiring_30" json:"expiring_30"`
		Expiring90 int `db:"expiring_90" json:"expiring_90"`
	}
	_ = h.db.Get(&summary, `
		SELECT
			COUNT(*) AS total,
			COUNT(*) FILTER (WHERE expiry_date IS NOT NULL AND expiry_date < CURRENT_DATE) AS expired,
			COUNT(*) FILTER (WHERE expiry_date IS NOT NULL AND expiry_date >= CURRENT_DATE AND expiry_date <= CURRENT_DATE + INTERVAL '30 days') AS expiring_30,
			COUNT(*) FILTER (WHERE expiry_date IS NOT NULL AND expiry_date > CURRENT_DATE + INTERVAL '30 days' AND expiry_date <= CURRENT_DATE + INTERVAL '90 days') AS expiring_90
		FROM employee_license_credentials
	`)

	c.JSON(http.StatusOK, gin.H{
		"summary": summary,
		"data":    rows,
	})
}

func (h *CredentialHandler) Create(c *gin.Context) {
	empID, _ := strconv.Atoi(c.PostForm("employee_id"))
	credType := c.PostForm("credential_type")
	docNum := c.PostForm("document_number")
	issuer := c.PostForm("issuer")
	issueDate := c.PostForm("issue_date")
	expiryDate := c.PostForm("expiry_date")
	notes := c.PostForm("notes")

	if empID == 0 || credType == "" || docNum == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Pegawai, jenis dokumen, dan nomor dokumen wajib diisi"})
		return
	}

	var filePath *string
	if file, err := c.FormFile("file"); err == nil && file != nil {
		dir := "./uploads/credentials"
		_ = os.MkdirAll(dir, 0755)
		filename := fmt.Sprintf("%d_%s", time.Now().UnixNano(), filepath.Base(file.Filename))
		dst := filepath.Join(dir, filename)
		if saveErr := c.SaveUploadedFile(file, dst); saveErr == nil {
			p := "/uploads/credentials/" + filename
			filePath = &p
		}
	}

	var issueDatePtr, expiryDatePtr *string
	if issueDate != "" {
		issueDatePtr = &issueDate
	}
	if expiryDate != "" {
		expiryDatePtr = &expiryDate
	}

	var id int
	err := h.db.QueryRow(`
		INSERT INTO employee_license_credentials (employee_id, credential_type, document_number, issuer, issue_date, expiry_date, file_path, notes)
		VALUES ($1, $2, $3, NULLIF($4,''), $5, $6, $7, NULLIF($8,''))
		RETURNING id
	`, empID, credType, docNum, issuer, issueDatePtr, expiryDatePtr, filePath, notes).Scan(&id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan dokumen: " + err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"id": id, "message": "Dokumen kredensial berhasil disimpan"})
}

func (h *CredentialHandler) GetByID(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}
	var row EmployeeCredentialRow
	err = h.db.Get(&row, `
		SELECT ec.id, ec.employee_id,
		       TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS employee_name,
		       COALESCE(e.employee_id, e.nik, '') AS nip,
		       COALESCE(e.position, '') AS position,
		       ec.credential_type, ec.document_number, ec.issuer,
		       TO_CHAR(ec.issue_date, 'YYYY-MM-DD') AS issue_date,
		       TO_CHAR(ec.expiry_date, 'YYYY-MM-DD') AS expiry_date,
		       CASE WHEN ec.expiry_date IS NOT NULL THEN (ec.expiry_date - CURRENT_DATE) ELSE NULL END AS days_remaining,
		       ec.file_path, ec.notes, ec.created_at
		FROM employee_license_credentials ec
		JOIN employees e ON e.id = ec.employee_id
		WHERE ec.id = $1
	`, id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Dokumen tidak ditemukan"})
		return
	}
	c.JSON(http.StatusOK, row)
}

func (h *CredentialHandler) Update(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}
	empID, _ := strconv.Atoi(c.PostForm("employee_id"))
	credType := c.PostForm("credential_type")
	docNum := c.PostForm("document_number")
	issuer := c.PostForm("issuer")
	issueDate := c.PostForm("issue_date")
	expiryDate := c.PostForm("expiry_date")
	notes := c.PostForm("notes")

	if empID == 0 || credType == "" || docNum == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Pegawai, jenis dokumen, dan nomor dokumen wajib diisi"})
		return
	}

	var issueDatePtr, expiryDatePtr *string
	if issueDate != "" {
		issueDatePtr = &issueDate
	}
	if expiryDate != "" {
		expiryDatePtr = &expiryDate
	}

	if file, err := c.FormFile("file"); err == nil && file != nil {
		dir := "./uploads/credentials"
		_ = os.MkdirAll(dir, 0755)
		filename := fmt.Sprintf("%d_%s", time.Now().UnixNano(), filepath.Base(file.Filename))
		dst := filepath.Join(dir, filename)
		if saveErr := c.SaveUploadedFile(file, dst); saveErr == nil {
			p := "/uploads/credentials/" + filename
			_, err = h.db.Exec(`
				UPDATE employee_license_credentials
				SET employee_id=$1, credential_type=$2, document_number=$3, issuer=NULLIF($4,''),
				    issue_date=$5, expiry_date=$6, file_path=$7, notes=NULLIF($8,''), updated_at=CURRENT_TIMESTAMP
				WHERE id=$9
			`, empID, credType, docNum, issuer, issueDatePtr, expiryDatePtr, p, notes, id)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui dokumen"})
				return
			}
			c.JSON(http.StatusOK, gin.H{"message": "Dokumen berhasil diperbarui"})
			return
		}
	}

	_, err = h.db.Exec(`
		UPDATE employee_license_credentials
		SET employee_id=$1, credential_type=$2, document_number=$3, issuer=NULLIF($4,''),
		    issue_date=$5, expiry_date=$6, notes=NULLIF($7,''), updated_at=CURRENT_TIMESTAMP
		WHERE id=$8
	`, empID, credType, docNum, issuer, issueDatePtr, expiryDatePtr, notes, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui dokumen"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Dokumen berhasil diperbarui"})
}

func (h *CredentialHandler) Delete(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}
	_, err = h.db.Exec(`DELETE FROM employee_license_credentials WHERE id = $1`, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus dokumen"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Dokumen berhasil dihapus"})
}
