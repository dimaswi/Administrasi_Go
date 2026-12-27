package handler

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"backend/models"
	"backend/repository"

	"github.com/gin-gonic/gin"
)

func parseFlexDate(raw string) (time.Time, error) {
	s := strings.TrimSpace(raw)
	layouts := []string{
		"2006-01-02",
		"2006-01-02T15:04",
		"2006-01-02T15:04:05",
		"2006-01-02 15:04:05",
		time.RFC3339,
		time.RFC3339Nano,
	}
	for _, layout := range layouts {
		if t, err := time.Parse(layout, s); err == nil {
			return t, nil
		}
	}
	return time.Time{}, &time.ParseError{Layout: "2006-01-02", Value: s, Message: "format tanggal harus YYYY-MM-DD"}
}

func parseFlexDatePtr(raw *string) (*time.Time, error) {
	if raw == nil || strings.TrimSpace(*raw) == "" {
		return nil, nil
	}
	t, err := parseFlexDate(*raw)
	if err != nil {
		return nil, err
	}
	return &t, nil
}

type performancePeriodInput struct {
	Name        string  `json:"name"`
	Type        string  `json:"type"`
	StartDate   string  `json:"start_date"`
	EndDate     string  `json:"end_date"`
	Status      string  `json:"status"`
	Description *string `json:"description"`
	IsCurrent   bool    `json:"is_current"`
}

func (in *performancePeriodInput) toModel() (*models.PerformancePeriod, error) {
	start, err := parseFlexDate(in.StartDate)
	if err != nil {
		return nil, err
	}
	end, err := parseFlexDate(in.EndDate)
	if err != nil {
		return nil, err
	}
	return &models.PerformancePeriod{
		Name:        in.Name,
		Type:        in.Type,
		StartDate:   start,
		EndDate:     end,
		Status:      in.Status,
		Description: in.Description,
		IsCurrent:   in.IsCurrent,
	}, nil
}

type PerformanceHandler struct {
	repo        *repository.PerformanceRepository
	orgUnitRepo *repository.OrgUnitRepository
	roleRepo    *repository.RoleRepository
}

func NewPerformanceHandler(
	repo *repository.PerformanceRepository,
	orgUnitRepo *repository.OrgUnitRepository,
	roleRepo *repository.RoleRepository,
) *PerformanceHandler {
	return &PerformanceHandler{
		repo:        repo,
		orgUnitRepo: orgUnitRepo,
		roleRepo:    roleRepo,
	}
}

// ==================== Performance Periods ====================

func (h *PerformanceHandler) GetAllPeriods(c *gin.Context) {
	search := c.Query("search")
	typeFilter := c.Query("type")
	status := c.Query("status")

	data, err := h.repo.GetAllPeriods(search, typeFilter, status)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, data)
}

func (h *PerformanceHandler) GetPeriodByID(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	p, err := h.repo.GetPeriodByID(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Period not found"})
		return
	}
	c.JSON(http.StatusOK, p)
}

func (h *PerformanceHandler) CreatePeriod(c *gin.Context) {
	var in performancePeriodInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	p, err := in.toModel()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanggal tidak valid: " + err.Error()})
		return
	}
	if err := h.repo.CreatePeriod(p); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, p)
}

func (h *PerformanceHandler) UpdatePeriod(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	var in performancePeriodInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	p, err := in.toModel()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanggal tidak valid: " + err.Error()})
		return
	}
	if err := h.repo.UpdatePeriod(id, p); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Period updated successfully"})
}

func (h *PerformanceHandler) DeletePeriod(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	if err := h.repo.DeletePeriod(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Period deleted successfully"})
}

func (h *PerformanceHandler) currentUserAndAdmin(c *gin.Context) (*int, bool) {
	var userID *int
	if uidVal, exists := c.Get("user_id"); exists {
		if f, ok := uidVal.(float64); ok {
			rid := int(f)
			userID = &rid
		} else if i, ok := uidVal.(int); ok {
			userID = &i
		}
	}

	isAdmin := false
	if roleVal, exists := c.Get("role_id"); exists && h.roleRepo != nil {
		var roleID int
		if f, ok := roleVal.(float64); ok {
			roleID = int(f)
		} else if i, ok := roleVal.(int); ok {
			roleID = i
		}
		if roleID > 0 {
			if role, err := h.roleRepo.GetByID(roleID); err == nil && role != nil {
				if role.Name == "super_admin" || role.Name == "admin" {
					isAdmin = true
				}
			}
		}
	}

	return userID, isAdmin
}

// ==================== Performance Reviews ====================

func (h *PerformanceHandler) GetAllReviews(c *gin.Context) {
	search := c.Query("search")
	periodID, _ := strconv.Atoi(c.Query("period_id"))
	status := c.Query("status")
	scope := c.Query("scope") // "mine", "team", or ""

	userID, isAdmin := h.currentUserAndAdmin(c)
	var viewerUserID *int
	if scope == "mine" {
		// Always scope strictly to logged-in user's own reviews
		viewerUserID = userID
	} else if !isAdmin {
		viewerUserID = userID
	}

	data, err := h.repo.GetAllReviews(search, periodID, status, viewerUserID, scope)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, data)
}

func (h *PerformanceHandler) GetReviewByID(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}

	userID, isAdmin := h.currentUserAndAdmin(c)
	if !isAdmin && userID != nil {
		allowed, err := h.repo.CanUserAccessReview(id, *userID)
		if err != nil || !allowed {
			c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses ke penilaian ini"})
			return
		}
	}

	r, err := h.repo.GetReviewByID(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Review not found"})
		return
	}
	c.JSON(http.StatusOK, r)
}

func (h *PerformanceHandler) CreateReview(c *gin.Context) {
	var pr models.PerformanceReview
	if err := c.ShouldBindJSON(&pr); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if pr.ReviewerID == nil && h.orgUnitRepo != nil {
		if sup, err := h.orgUnitRepo.GetSupervisorByEmployeeID(pr.EmployeeID); err == nil && sup != nil {
			pr.ReviewerID = &sup.UserID
		}
	}
	if err := h.repo.CreateReview(&pr); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, pr)
}

func (h *PerformanceHandler) UpdateReview(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	var pr models.PerformanceReview
	if err := c.ShouldBindJSON(&pr); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if err := h.repo.UpdateReview(id, &pr); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Review updated successfully"})
}

func (h *PerformanceHandler) DeleteReview(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	if err := h.repo.DeleteReview(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Review deleted successfully"})
}

type SelfReviewRequest struct {
	Items         []models.PerformanceReviewItem `json:"items"`
	EmployeeNotes *string                        `json:"employee_notes"`
}

func (h *PerformanceHandler) SubmitSelfReview(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	var req SelfReviewRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userID, isAdmin := h.currentUserAndAdmin(c)
	review, err := h.repo.GetReviewByID(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Review not found"})
		return
	}
	if !isAdmin && (review.EmployeeUserID == nil || userID == nil || *review.EmployeeUserID != *userID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Hanya pegawai yang dievaluasi yang dapat mengisi self review"})
		return
	}

	if err := h.repo.SubmitSelfReview(id, req.Items, req.EmployeeNotes); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Self review berhasil disimpan"})
}

type ManagerReviewRequest struct {
	Items           []models.PerformanceReviewItem `json:"items"`
	ManagerNotes    *string                        `json:"manager_notes"`
	Strengths       *string                        `json:"strengths"`
	Improvements    *string                        `json:"improvements"`
	DevelopmentPlan *string                        `json:"development_plan"`
}

func (h *PerformanceHandler) SubmitManagerReview(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	var req ManagerReviewRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	reviewerID, isAdmin := h.currentUserAndAdmin(c)

	// Enforce organization hierarchy: only the assigned reviewer / hierarchy supervisor (or super_admin/admin) can submit manager review
	review, err := h.repo.GetReviewByID(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Review not found"})
		return
	}

	expectedReviewerID := review.ReviewerID
	if expectedReviewerID == nil && h.orgUnitRepo != nil {
		if sup, err := h.orgUnitRepo.GetSupervisorByEmployeeID(review.EmployeeID); err == nil && sup != nil {
			expectedReviewerID = &sup.UserID
		}
	}

	if !isAdmin && expectedReviewerID != nil && (reviewerID == nil || *reviewerID != *expectedReviewerID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Hanya atasan langsung sesuai hierarki organisasi yang dapat mengisi review atasan untuk karyawan ini"})
		return
	}

	if err := h.repo.SubmitManagerReview(id, reviewerID, req.Items, req.ManagerNotes, req.Strengths, req.Improvements, req.DevelopmentPlan); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Review atasan berhasil disimpan"})
}

func (h *PerformanceHandler) CompleteReview(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	if err := h.repo.CompleteReview(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Penilaian berhasil diselesaikan"})
}

// ==================== 360 Feedback ====================

func (h *PerformanceHandler) GetAllFeedback360Sessions(c *gin.Context) {
	search := c.Query("search")
	status := c.Query("status")

	data, err := h.repo.GetAllFeedback360Sessions(search, status)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, data)
}

func (h *PerformanceHandler) GetFeedback360SessionByID(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	fs, err := h.repo.GetFeedback360SessionByID(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Session not found"})
		return
	}
	c.JSON(http.StatusOK, fs)
}

type feedback360SessionInput struct {
	PeriodID    int     `json:"period_id"`
	Name        string  `json:"name"`
	Description *string `json:"description"`
	StartDate   string  `json:"start_date"`
	EndDate     string  `json:"end_date"`
	Status      string  `json:"status"`
}

func (in *feedback360SessionInput) toModel() (*models.Feedback360Session, error) {
	start, err := parseFlexDate(in.StartDate)
	if err != nil {
		return nil, err
	}
	end, err := parseFlexDate(in.EndDate)
	if err != nil {
		return nil, err
	}
	return &models.Feedback360Session{
		PeriodID:    in.PeriodID,
		Name:        in.Name,
		Description: in.Description,
		StartDate:   start,
		EndDate:     end,
		Status:      in.Status,
	}, nil
}

func (h *PerformanceHandler) CreateFeedback360Session(c *gin.Context) {
	var in feedback360SessionInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	fs, err := in.toModel()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanggal tidak valid: " + err.Error()})
		return
	}
	if err := h.repo.CreateFeedback360Session(fs); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, fs)
}

func (h *PerformanceHandler) UpdateFeedback360Session(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	var in feedback360SessionInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	fs, err := in.toModel()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanggal tidak valid: " + err.Error()})
		return
	}
	if err := h.repo.UpdateFeedback360Session(id, fs); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Session updated successfully"})
}

func (h *PerformanceHandler) DeleteFeedback360Session(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	if err := h.repo.DeleteFeedback360Session(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Session deleted successfully"})
}

// ==================== Calibration ====================

func (h *PerformanceHandler) GetAllCalibrationSessions(c *gin.Context) {
	search := c.Query("search")
	status := c.Query("status")

	data, err := h.repo.GetAllCalibrationSessions(search, status)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, data)
}

func (h *PerformanceHandler) GetCalibrationSessionByID(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	cs, err := h.repo.GetCalibrationSessionByID(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Session not found"})
		return
	}
	c.JSON(http.StatusOK, cs)
}

type calibrationSessionInput struct {
	PeriodID    int     `json:"period_id"`
	Name        string  `json:"name"`
	Description *string `json:"description"`
	Date        string  `json:"date"`
	Status      string  `json:"status"`
}

func (in *calibrationSessionInput) toModel() (*models.CalibrationSession, error) {
	d, err := parseFlexDate(in.Date)
	if err != nil {
		return nil, err
	}
	return &models.CalibrationSession{
		PeriodID:    in.PeriodID,
		Name:        in.Name,
		Description: in.Description,
		Date:        d,
		Status:      in.Status,
	}, nil
}

func (h *PerformanceHandler) CreateCalibrationSession(c *gin.Context) {
	var in calibrationSessionInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	cs, err := in.toModel()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanggal tidak valid: " + err.Error()})
		return
	}
	if err := h.repo.CreateCalibrationSession(cs); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, cs)
}

func (h *PerformanceHandler) UpdateCalibrationSession(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	var in calibrationSessionInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	cs, err := in.toModel()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanggal tidak valid: " + err.Error()})
		return
	}
	if err := h.repo.UpdateCalibrationSession(id, cs); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Session updated successfully"})
}

func (h *PerformanceHandler) DeleteCalibrationSession(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}
	if err := h.repo.DeleteCalibrationSession(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Session deleted successfully"})
}
