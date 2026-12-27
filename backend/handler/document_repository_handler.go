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

type DocumentRepositoryHandler struct {
	db *sqlx.DB
}

func NewDocumentRepositoryHandler(db *sqlx.DB) *DocumentRepositoryHandler {
	return &DocumentRepositoryHandler{db: db}
}

type DocumentRepositoryRow struct {
	ID                 int       `db:"id" json:"id"`
	DocumentNumber     *string   `db:"document_number" json:"document_number"`
	Title              string    `db:"title" json:"title"`
	Category           string    `db:"category" json:"category"`
	OrganizationUnitID *int      `db:"organization_unit_id" json:"organization_unit_id"`
	OrgUnitName        *string   `db:"org_unit_name" json:"org_unit_name"`
	Version            *string   `db:"version" json:"version"`
	EffectiveDate      *string   `db:"effective_date" json:"effective_date"`
	Description        *string   `db:"description" json:"description"`
	FilePath           *string   `db:"file_path" json:"file_path"`
	FileName           *string   `db:"file_name" json:"file_name"`
	FileSize           int64     `db:"file_size" json:"file_size"`
	UploadedBy         *int      `db:"uploaded_by" json:"uploaded_by"`
	UploaderName       *string   `db:"uploader_name" json:"uploader_name"`
	IsPublic           bool      `db:"is_public" json:"is_public"`
	CreatedAt          time.Time `db:"created_at" json:"created_at"`
}

func (h *DocumentRepositoryHandler) GetAll(c *gin.Context) {
	category := c.Query("category")
	unitID := c.Query("organization_unit_id")
	search := c.Query("search")

	query := `
		SELECT d.id, d.document_number, d.title, d.category, d.organization_unit_id,
		       ou.name AS org_unit_name, d.version,
		       TO_CHAR(d.effective_date, 'YYYY-MM-DD') AS effective_date,
		       d.description, d.file_path, d.file_name, COALESCE(d.file_size, 0) AS file_size,
		       d.uploaded_by, u.name AS uploader_name, d.is_public, d.created_at
		FROM document_repositories d
		LEFT JOIN organization_units ou ON ou.id = d.organization_unit_id
		LEFT JOIN users u ON u.id = d.uploaded_by
		WHERE 1=1
	`
	args := []interface{}{}
	idx := 1

	if category != "" && category != "all" {
		query += " AND d.category = $" + strconv.Itoa(idx)
		args = append(args, category)
		idx++
	}
	if unitID != "" && unitID != "all" {
		if uid, err := strconv.Atoi(unitID); err == nil {
			query += " AND d.organization_unit_id = $" + strconv.Itoa(idx)
			args = append(args, uid)
			idx++
		}
	}
	if search != "" {
		query += " AND (LOWER(d.title) LIKE LOWER($" + strconv.Itoa(idx) + ") OR LOWER(COALESCE(d.document_number,'')) LIKE LOWER($" + strconv.Itoa(idx) + ") OR LOWER(COALESCE(d.description,'')) LIKE LOWER($" + strconv.Itoa(idx) + "))"
		args = append(args, "%"+search+"%")
		idx++
	}
	query += " ORDER BY d.created_at DESC LIMIT 300"

	var rows []DocumentRepositoryRow
	if err := h.db.Select(&rows, query, args...); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat arsip dokumen: " + err.Error()})
		return
	}
	if rows == nil {
		rows = []DocumentRepositoryRow{}
	}

	c.JSON(http.StatusOK, gin.H{"data": rows})
}

func (h *DocumentRepositoryHandler) Create(c *gin.Context) {
	title := c.PostForm("title")
	docNum := c.PostForm("document_number")
	category := c.PostForm("category")
	version := c.PostForm("version")
	effectiveDate := c.PostForm("effective_date")
	description := c.PostForm("description")
	unitIDStr := c.PostForm("organization_unit_id")
	isPublic := c.PostForm("is_public") != "false"

	if title == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Judul dokumen wajib diisi"})
		return
	}
	if category == "" {
		category = "SOP"
	}
	if version == "" {
		version = "1.0"
	}

	var unitIDPtr *int
	if uid, err := strconv.Atoi(unitIDStr); err == nil && uid > 0 {
		unitIDPtr = &uid
	}
	var effDatePtr *string
	if effectiveDate != "" {
		effDatePtr = &effectiveDate
	}

	var filePath, fileName *string
	var fileSize int64
	if file, err := c.FormFile("file"); err == nil && file != nil {
		dir := "./uploads/repository"
		_ = os.MkdirAll(dir, 0755)
		savedName := fmt.Sprintf("%d_%s", time.Now().UnixNano(), filepath.Base(file.Filename))
		dst := filepath.Join(dir, savedName)
		if saveErr := c.SaveUploadedFile(file, dst); saveErr == nil {
			p := "/uploads/repository/" + savedName
			n := file.Filename
			filePath = &p
			fileName = &n
			fileSize = file.Size
		}
	}

	userID := getContextUserID(c)

	var id int
	err := h.db.QueryRow(`
		INSERT INTO document_repositories (document_number, title, category, organization_unit_id, version, effective_date, description, file_path, file_name, file_size, uploaded_by, is_public)
		VALUES (NULLIF($1,''), $2, $3, $4, $5, $6, NULLIF($7,''), $8, $9, $10, $11, $12)
		RETURNING id
	`, docNum, title, category, unitIDPtr, version, effDatePtr, description, filePath, fileName, fileSize, userID, isPublic).Scan(&id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengunggah dokumen: " + err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"id": id, "message": "Dokumen berhasil diarsipkan"})
}

func (h *DocumentRepositoryHandler) GetByID(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}
	var row DocumentRepositoryRow
	err = h.db.Get(&row, `
		SELECT d.id, d.document_number, d.title, d.category, d.organization_unit_id,
		       ou.name AS org_unit_name, d.version,
		       TO_CHAR(d.effective_date, 'YYYY-MM-DD') AS effective_date,
		       d.description, d.file_path, d.file_name, COALESCE(d.file_size, 0) AS file_size,
		       d.uploaded_by, u.name AS uploader_name, d.is_public, d.created_at
		FROM document_repositories d
		LEFT JOIN organization_units ou ON ou.id = d.organization_unit_id
		LEFT JOIN users u ON u.id = d.uploaded_by
		WHERE d.id = $1
	`, id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Dokumen tidak ditemukan"})
		return
	}
	c.JSON(http.StatusOK, row)
}

func (h *DocumentRepositoryHandler) Update(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}
	title := c.PostForm("title")
	docNum := c.PostForm("document_number")
	category := c.PostForm("category")
	version := c.PostForm("version")
	effectiveDate := c.PostForm("effective_date")
	description := c.PostForm("description")
	unitIDStr := c.PostForm("organization_unit_id")

	if title == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Judul dokumen wajib diisi"})
		return
	}
	var unitIDPtr *int
	if uid, err := strconv.Atoi(unitIDStr); err == nil && uid > 0 {
		unitIDPtr = &uid
	}
	var effDatePtr *string
	if effectiveDate != "" {
		effDatePtr = &effectiveDate
	}

	if file, err := c.FormFile("file"); err == nil && file != nil {
		dir := "./uploads/repository"
		_ = os.MkdirAll(dir, 0755)
		savedName := fmt.Sprintf("%d_%s", time.Now().UnixNano(), filepath.Base(file.Filename))
		dst := filepath.Join(dir, savedName)
		if saveErr := c.SaveUploadedFile(file, dst); saveErr == nil {
			p := "/uploads/repository/" + savedName
			_, err = h.db.Exec(`
				UPDATE document_repositories
				SET document_number=NULLIF($1,''), title=$2, category=$3, organization_unit_id=$4,
				    version=NULLIF($5,''), effective_date=$6, description=NULLIF($7,''),
				    file_path=$8, file_name=$9, file_size=$10, updated_at=CURRENT_TIMESTAMP
				WHERE id=$11
			`, docNum, title, category, unitIDPtr, version, effDatePtr, description, p, file.Filename, file.Size, id)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui dokumen"})
				return
			}
			c.JSON(http.StatusOK, gin.H{"message": "Dokumen berhasil diperbarui"})
			return
		}
	}

	_, err = h.db.Exec(`
		UPDATE document_repositories
		SET document_number=NULLIF($1,''), title=$2, category=$3, organization_unit_id=$4,
		    version=NULLIF($5,''), effective_date=$6, description=NULLIF($7,''), updated_at=CURRENT_TIMESTAMP
		WHERE id=$8
	`, docNum, title, category, unitIDPtr, version, effDatePtr, description, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui dokumen"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Dokumen berhasil diperbarui"})
}

func (h *DocumentRepositoryHandler) Delete(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}
	_, err = h.db.Exec(`DELETE FROM document_repositories WHERE id = $1`, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus dokumen"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Dokumen berhasil dihapus"})
}
