package handler

import (
	"net/http"
	"strconv"

	"backend/models"
	"backend/repository"
	"github.com/gin-gonic/gin"
)

type TrainingHandler struct {
	repo *repository.TrainingRepository
}

func NewTrainingHandler(repo *repository.TrainingRepository) *TrainingHandler {
	return &TrainingHandler{repo: repo}
}

// ==================== Training Program ====================

func (h *TrainingHandler) GetAllTrainings(c *gin.Context) {
	search := c.Query("search")
	typeFilter := c.Query("type")
	category := c.Query("category")
	status := c.Query("status")

	data, err := h.repo.GetAllTrainings(search, typeFilter, category, status)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, data)
}

func (h *TrainingHandler) GetTrainingByID(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	t, err := h.repo.GetTrainingByID(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Training not found"})
		return
	}
	c.JSON(http.StatusOK, t)
}

func (h *TrainingHandler) CreateTraining(c *gin.Context) {
	var t models.Training
	if err := c.ShouldBindJSON(&t); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if err := h.repo.CreateTraining(&t); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, t)
}

func (h *TrainingHandler) UpdateTraining(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	var t models.Training
	if err := c.ShouldBindJSON(&t); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if err := h.repo.UpdateTraining(id, &t); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Training updated successfully"})
}

func (h *TrainingHandler) DeleteTraining(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	if err := h.repo.DeleteTraining(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Training deleted successfully"})
}

// ==================== Employee Training (Peserta) ====================

func (h *TrainingHandler) GetAllEmployeeTrainings(c *gin.Context) {
	search := c.Query("search")
	trainingID, _ := strconv.Atoi(c.Query("training_id"))
	status := c.Query("status")

	data, err := h.repo.GetAllEmployeeTrainings(search, trainingID, status)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, data)
}

func (h *TrainingHandler) GetEmployeeTrainingByID(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	et, err := h.repo.GetEmployeeTrainingByID(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Data not found"})
		return
	}
	c.JSON(http.StatusOK, et)
}

type employeeTrainingInput struct {
	EmployeeID        int      `json:"employee_id"`
	TrainingID        int      `json:"training_id"`
	Status            string   `json:"status"`
	StartDate         *string  `json:"start_date"`
	EndDate           *string  `json:"end_date"`
	CompletionDate    *string  `json:"completion_date"`
	Score             *float64 `json:"score"`
	Grade             *string  `json:"grade"`
	CertificateNumber *string  `json:"certificate_number"`
	CertificatePath   *string  `json:"certificate_path"`
	CertificateExpiry *string  `json:"certificate_expiry"`
	Feedback          *string  `json:"feedback"`
	Rating            *int     `json:"rating"`
	Notes             *string  `json:"notes"`
	ApprovedBy        *int     `json:"approved_by"`
}

func (in *employeeTrainingInput) toModel() (*models.EmployeeTraining, error) {
	startDate, err := parseFlexDatePtr(in.StartDate)
	if err != nil {
		return nil, err
	}
	endDate, err := parseFlexDatePtr(in.EndDate)
	if err != nil {
		return nil, err
	}
	completionDate, err := parseFlexDatePtr(in.CompletionDate)
	if err != nil {
		return nil, err
	}
	certificateExpiry, err := parseFlexDatePtr(in.CertificateExpiry)
	if err != nil {
		return nil, err
	}
	return &models.EmployeeTraining{
		EmployeeID:        in.EmployeeID,
		TrainingID:        in.TrainingID,
		Status:            in.Status,
		StartDate:         startDate,
		EndDate:           endDate,
		CompletionDate:    completionDate,
		Score:             in.Score,
		Grade:             in.Grade,
		CertificateNumber: in.CertificateNumber,
		CertificatePath:   in.CertificatePath,
		CertificateExpiry: certificateExpiry,
		Feedback:          in.Feedback,
		Rating:            in.Rating,
		Notes:             in.Notes,
		ApprovedBy:        in.ApprovedBy,
	}, nil
}

func (h *TrainingHandler) CreateEmployeeTraining(c *gin.Context) {
	var in employeeTrainingInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	et, err := in.toModel()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanggal tidak valid: " + err.Error()})
		return
	}
	if err := h.repo.CreateEmployeeTraining(et); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, et)
}

func (h *TrainingHandler) UpdateEmployeeTraining(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	var in employeeTrainingInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	et, err := in.toModel()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanggal tidak valid: " + err.Error()})
		return
	}
	if err := h.repo.UpdateEmployeeTraining(id, et); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Employee training updated successfully"})
}

func (h *TrainingHandler) DeleteEmployeeTraining(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	if err := h.repo.DeleteEmployeeTraining(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Employee training deleted successfully"})
}
