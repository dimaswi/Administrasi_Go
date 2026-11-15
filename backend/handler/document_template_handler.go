package handler

import (
	"backend/models"
	"backend/repository"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

type DocumentTemplateHandler struct {
	Repo *repository.DocumentTemplateRepository
}

func NewDocumentTemplateHandler(repo *repository.DocumentTemplateRepository) *DocumentTemplateHandler {
	return &DocumentTemplateHandler{Repo: repo}
}

func (h *DocumentTemplateHandler) GetAll(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	perPage, _ := strconv.Atoi(c.DefaultQuery("per_page", "15"))
	search := c.Query("search")
	category := c.Query("category")
	isActive := c.Query("is_active")
	orgUnitParam := c.Query("organization_unit_id")

	userIDFloat, _ := c.Get("user_id")
	var userID int
	if userIDFloat != nil {
		userID = int(userIDFloat.(float64))
	}

	roleIDFloat, _ := c.Get("role_id")
	var roleID int
	if roleIDFloat != nil {
		roleID = int(roleIDFloat.(float64))
	}

	var orgUnitID int
	if orgUnitParam != "" && orgUnitParam != "all" {
		orgUnitID, _ = strconv.Atoi(orgUnitParam)
	} else if orgUnitParam == "" && roleID != 1 && roleID != 7 && userID > 0 {
		_ = h.Repo.DB.Get(&orgUnitID, "SELECT organization_unit_id FROM employees WHERE user_id = $1 LIMIT 1", userID)
	}

	templates, paginationMeta, err := h.Repo.GetAll(page, perPage, search, orgUnitID, category, isActive)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data":            templates,
		"pagination_meta": paginationMeta,
	})
}

func (h *DocumentTemplateHandler) GetByID(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}

	template, err := h.Repo.GetByID(id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": template})
}

func getAuthenticatedUserID(c *gin.Context) int {
	if val, exists := c.Get("user_id"); exists && val != nil {
		if f, ok := val.(float64); ok && f > 0 {
			return int(f)
		}
	}
	return 1
}

func (h *DocumentTemplateHandler) Create(c *gin.Context) {
	var t models.DocumentTemplate
	if err := c.ShouldBindJSON(&t); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userID := getAuthenticatedUserID(c)
	t.CreatedBy = userID
	if t.OrganizationUnitID == 0 {
		_ = h.Repo.DB.Get(&t.OrganizationUnitID, "SELECT organization_unit_id FROM employees WHERE user_id = $1 LIMIT 1", userID)
		if t.OrganizationUnitID == 0 {
			t.OrganizationUnitID = 1 // Fallback
		}
	}

	if t.Code != "" {
		exists, err := h.Repo.IsCodeExistsInOrgUnit(t.Code, t.OrganizationUnitID, 0)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		if exists {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Kode template sudah digunakan pada unit organisasi ini"})
			return
		}
	}

	err := h.Repo.Create(&t)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"data": t, "message": "Template created successfully"})
}

func (h *DocumentTemplateHandler) Update(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}

	var t models.DocumentTemplate
	if err := c.ShouldBindJSON(&t); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	t.ID = id
	userID := getAuthenticatedUserID(c)
	t.UpdatedBy = &userID

	if t.Code != "" && t.OrganizationUnitID > 0 {
		exists, err := h.Repo.IsCodeExistsInOrgUnit(t.Code, t.OrganizationUnitID, id)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		if exists {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Kode template sudah digunakan pada unit organisasi ini"})
			return
		}
	}

	err = h.Repo.Update(&t)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": t, "message": "Template updated successfully"})
}

func (h *DocumentTemplateHandler) Delete(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}

	err = h.Repo.Delete(id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Template deleted successfully"})
}

func (h *DocumentTemplateHandler) DuplicateInfo(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}

	template, err := h.Repo.GetByID(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Template tidak ditemukan"})
		return
	}

	numberingGroupID := template.ID
	if template.NumberingGroupID != nil && *template.NumberingGroupID > 0 {
		numberingGroupID = *template.NumberingGroupID
	}

	linkedTemplates, err := h.Repo.GetLinkedTemplates(numberingGroupID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	linkedIDs := make([]int, 0, len(linkedTemplates))
	for _, lt := range linkedTemplates {
		linkedIDs = append(linkedIDs, lt.ID)
	}
	if len(linkedIDs) == 0 {
		linkedIDs = append(linkedIDs, template.ID)
	}

	currentLetterCount, err := h.Repo.CountCurrentYearLettersByTemplateIDs(linkedIDs)
	if err != nil {
		currentLetterCount = 0
	}

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"template":             template,
			"numbering_group_id":   numberingGroupID,
			"linked_templates":     linkedTemplates,
			"current_letter_count": currentLetterCount,
		},
	})
}

type DuplicateTemplateRequest struct {
	Name               string  `json:"name" binding:"required"`
	Code               string  `json:"code" binding:"required"`
	OrganizationUnitID int     `json:"organization_unit_id" binding:"required"`
	NumberingFormat    *string `json:"numbering_format"`
	IsNewTemplate      bool    `json:"is_new_template"`
}

func (h *DocumentTemplateHandler) Duplicate(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}

	var req DuplicateTemplateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	source, err := h.Repo.GetByID(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Template asal tidak ditemukan"})
		return
	}

	exists, err := h.Repo.IsCodeExistsInOrgUnit(req.Code, req.OrganizationUnitID, 0)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if exists {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Kode template sudah digunakan pada unit organisasi tujuan"})
		return
	}

	var numberingGroupID *int
	if !req.IsNewTemplate {
		if req.Code != source.Code {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Untuk template terhubung (Share Template), kode harus sama dengan template asal"})
			return
		}
		groupID := source.ID
		if source.NumberingGroupID != nil && *source.NumberingGroupID > 0 {
			groupID = *source.NumberingGroupID
		} else {
			_ = h.Repo.EnsureNumberingGroupID(source.ID, groupID)
		}
		numberingGroupID = &groupID
	}

	numberingFormat := req.NumberingFormat
	if numberingFormat == nil || *numberingFormat == "" {
		numberingFormat = source.NumberingFormat
	}

	newTemplate := models.DocumentTemplate{
		Name:               req.Name,
		Code:               req.Code,
		Category:           source.Category,
		TemplateType:       source.TemplateType,
		OrganizationUnitID: req.OrganizationUnitID,
		NumberingGroupID:   numberingGroupID,
		Description:        source.Description,
		PageSettings:       source.PageSettings,
		HeaderSettings:     source.HeaderSettings,
		ContentBlocks:      source.ContentBlocks,
		FooterSettings:     source.FooterSettings,
		SignatureSettings:  source.SignatureSettings,
		Variables:          source.Variables,
		NumberingFormat:    numberingFormat,
		IsActive:           true,
		CreatedBy:          getAuthenticatedUserID(c),
	}

	if err := h.Repo.Create(&newTemplate); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"data":    newTemplate,
		"message": "Template berhasil diduplikasi",
	})
}
