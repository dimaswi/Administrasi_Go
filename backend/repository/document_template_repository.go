package repository

import (
	"backend/models"
	"fmt"
	"strings"
	"time"

	"github.com/jmoiron/sqlx"
)

type DocumentTemplateRepository struct {
	DB *sqlx.DB
}

func NewDocumentTemplateRepository(db *sqlx.DB) *DocumentTemplateRepository {
	return &DocumentTemplateRepository{DB: db}
}

func (r *DocumentTemplateRepository) GetAll(page, perPage int, search string, organizationUnitID int, category string, isActive string) ([]models.DocumentTemplate, map[string]interface{}, error) {
	var templates []models.DocumentTemplate
	var total int

	offset := (page - 1) * perPage

	queryCount := "SELECT COUNT(*) FROM document_templates dt WHERE dt.deleted_at IS NULL"
	querySelect := `
		SELECT dt.*, ou.name as organization_unit_name 
		FROM document_templates dt
		LEFT JOIN organization_units ou ON dt.organization_unit_id = ou.id
		WHERE dt.deleted_at IS NULL
	`

	var args []interface{}

	if organizationUnitID > 0 {
		whereUnit := fmt.Sprintf(" AND dt.organization_unit_id = $%d", len(args)+1)
		queryCount += whereUnit
		querySelect += whereUnit
		args = append(args, organizationUnitID)
	}

	if category != "" && category != "all" {
		whereCat := fmt.Sprintf(" AND dt.category = $%d", len(args)+1)
		queryCount += whereCat
		querySelect += whereCat
		args = append(args, category)
	}

	if isActive == "1" || isActive == "true" {
		queryCount += " AND dt.is_active = true"
		querySelect += " AND dt.is_active = true"
	} else if isActive == "0" || isActive == "false" {
		queryCount += " AND dt.is_active = false"
		querySelect += " AND dt.is_active = false"
	}

	if search != "" {
		searchTerm := "%" + search + "%"
		whereClause := fmt.Sprintf(" AND (dt.name ILIKE $%d OR dt.code ILIKE $%d)", len(args)+1, len(args)+2)
		queryCount += whereClause
		querySelect += whereClause
		args = append(args, searchTerm, searchTerm)
	}

	if err := r.DB.Get(&total, queryCount, args...); err != nil {
		return nil, nil, err
	}

	querySelect += fmt.Sprintf(" ORDER BY dt.id DESC LIMIT $%d OFFSET $%d", len(args)+1, len(args)+2)
	args = append(args, perPage, offset)

	if err := r.DB.Select(&templates, querySelect, args...); err != nil {
		return nil, nil, err
	}

	if templates == nil {
		templates = []models.DocumentTemplate{}
	}

	lastPage := (total + perPage - 1) / perPage
	paginationMeta := map[string]interface{}{
		"current_page": page,
		"last_page":    lastPage,
		"per_page":     perPage,
		"total":        total,
	}

	return templates, paginationMeta, nil
}

func (r *DocumentTemplateRepository) GetByID(id int) (*models.DocumentTemplate, error) {
	var template models.DocumentTemplate
	query := `
		SELECT dt.*, ou.name as organization_unit_name 
		FROM document_templates dt
		LEFT JOIN organization_units ou ON dt.organization_unit_id = ou.id
		WHERE dt.id = $1 AND dt.deleted_at IS NULL
	`
	err := r.DB.Get(&template, query, id)
	if err != nil {
		return nil, err
	}
	return &template, nil
}

func (r *DocumentTemplateRepository) Create(t *models.DocumentTemplate) error {
	if strings.TrimSpace(t.Code) == "" {
		code, err := generateAutoCode(r.DB, "document_templates", "TPL")
		if err != nil {
			return err
		}
		t.Code = code
	}
	query := `
		INSERT INTO document_templates (
			name, code, category, template_type, organization_unit_id, description,
			page_settings, header_settings, content_blocks, footer_settings, signature_settings,
			variables, numbering_format, numbering_group_id, is_active, created_by, created_at, updated_at
		) VALUES (
			:name, :code, :category, :template_type, :organization_unit_id, :description,
			:page_settings, :header_settings, :content_blocks, :footer_settings, :signature_settings,
			:variables, :numbering_format, :numbering_group_id, :is_active, :created_by, :created_at, :updated_at
		) RETURNING id
	`
	
	t.CreatedAt = time.Now()
	t.UpdatedAt = time.Now()
	
	rows, err := r.DB.NamedQuery(query, t)
	if err != nil {
		return err
	}
	defer rows.Close()

	if rows.Next() {
		err = rows.Scan(&t.ID)
		if err != nil {
			return err
		}
	}

	// Update numbering group ID if not set (own numbering)
	if t.NumberingGroupID == nil {
		_, err = r.DB.Exec("UPDATE document_templates SET numbering_group_id = $1 WHERE id = $1", t.ID)
		t.NumberingGroupID = &t.ID
	}
	
	return err
}

func (r *DocumentTemplateRepository) Update(t *models.DocumentTemplate) error {
	query := `
		UPDATE document_templates SET
			name = :name,
			code = :code,
			category = :category,
			template_type = :template_type,
			organization_unit_id = :organization_unit_id,
			description = :description,
			page_settings = :page_settings,
			header_settings = :header_settings,
			content_blocks = :content_blocks,
			footer_settings = :footer_settings,
			signature_settings = :signature_settings,
			variables = :variables,
			numbering_format = :numbering_format,
			is_active = :is_active,
			updated_by = :updated_by,
			updated_at = :updated_at
		WHERE id = :id AND deleted_at IS NULL
	`
	t.UpdatedAt = time.Now()
	_, err := r.DB.NamedExec(query, t)
	return err
}

func (r *DocumentTemplateRepository) Delete(id int) error {
	_, err := r.DB.Exec("UPDATE document_templates SET deleted_at = CURRENT_TIMESTAMP WHERE id = $1", id)
	return err
}

func (r *DocumentTemplateRepository) IsCodeExistsInOrgUnit(code string, orgUnitID int, excludeID int) (bool, error) {
	var count int
	query := "SELECT COUNT(*) FROM document_templates WHERE code = $1 AND organization_unit_id = $2 AND deleted_at IS NULL"
	args := []interface{}{code, orgUnitID}
	if excludeID > 0 {
		query += " AND id != $3"
		args = append(args, excludeID)
	}
	if err := r.DB.Get(&count, query, args...); err != nil {
		return false, err
	}
	return count > 0, nil
}

func (r *DocumentTemplateRepository) GetLinkedTemplates(numberingGroupID int) ([]models.DocumentTemplate, error) {
	var templates []models.DocumentTemplate
	query := `
		SELECT dt.*, ou.name as organization_unit_name
		FROM document_templates dt
		LEFT JOIN organization_units ou ON dt.organization_unit_id = ou.id
		WHERE dt.deleted_at IS NULL AND (dt.numbering_group_id = $1 OR dt.id = $1)
		ORDER BY dt.id ASC
	`
	if err := r.DB.Select(&templates, query, numberingGroupID); err != nil {
		return nil, err
	}
	if templates == nil {
		templates = []models.DocumentTemplate{}
	}
	return templates, nil
}

func (r *DocumentTemplateRepository) CountCurrentYearLettersByTemplateIDs(templateIDs []int) (int, error) {
	if len(templateIDs) == 0 {
		return 0, nil
	}
	query, args, err := sqlx.In("SELECT COUNT(*) FROM outgoing_letters WHERE template_id IN (?) AND EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND deleted_at IS NULL", templateIDs)
	if err != nil {
		return 0, err
	}
	query = r.DB.Rebind(query)
	var count int
	if err := r.DB.Get(&count, query, args...); err != nil {
		return 0, err
	}
	return count, nil
}

func (r *DocumentTemplateRepository) EnsureNumberingGroupID(templateID int, groupID int) error {
	_, err := r.DB.Exec("UPDATE document_templates SET numbering_group_id = $1 WHERE id = $2 AND numbering_group_id IS NULL", groupID, templateID)
	return err
}
