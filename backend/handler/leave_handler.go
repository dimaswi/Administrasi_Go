package handler

import (
	"backend/models"
	"backend/repository"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

type LeaveHandler struct {
	repo *repository.LeaveRepository
}

func NewLeaveHandler(repo *repository.LeaveRepository) *LeaveHandler {
	return &LeaveHandler{repo: repo}
}

func (h *LeaveHandler) GetAll(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	perPage, _ := strconv.Atoi(c.DefaultQuery("perPage", "10"))
	search := c.Query("search")
	employeeID, _ := strconv.Atoi(c.Query("employee_id"))

	if page < 1 {
		page = 1
	}
	if perPage < 1 {
		perPage = 10
	}

	result, err := h.repo.GetAll(page, perPage, search, employeeID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch leaves"})
		return
	}
	c.JSON(http.StatusOK, result)
}

func (h *LeaveHandler) GetByID(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}

	leave, err := h.repo.GetByID(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Leave not found"})
		return
	}
	c.JSON(http.StatusOK, leave)
}

type UpdateLeaveStatusRequest struct {
	Status string `json:"status" binding:"required"`
	Notes  string `json:"approval_notes"`
}

func (h *LeaveHandler) UpdateStatus(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}

	var req UpdateLeaveStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	approvedBy := getContextUserID(c)
	if approvedBy == 0 {
		approvedBy = 1 // Fallback
	}

	if err := h.repo.UpdateStatus(id, req.Status, req.Notes, approvedBy); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update leave status"})
		return
	}

	// Notify requester & delegation user (if any) along with the approver
	if leave, errGet := h.repo.GetByID(id); errGet == nil && leave != nil {
		targets := []int{getEmployeeUserID(h.repo.DB(), leave.EmployeeID)}
		if leave.DelegationTo != nil && *leave.DelegationTo > 0 {
			targets = append(targets, getEmployeeUserID(h.repo.DB(), *leave.DelegationTo))
		}
		statusText := "Disetujui (ACC)"
		notifType := "success"
		if req.Status == "rejected" {
			statusText = "Ditolak"
			notifType = "warning"
		}
		empName := "Pegawai"
		if leave.EmployeeName != nil && *leave.EmployeeName != "" {
			empName = *leave.EmployeeName
		}
		createNotification(
			h.repo.DB(),
			approvedBy,
			targets,
			fmt.Sprintf("Pengajuan Cuti %s — %s", statusText, empName),
			fmt.Sprintf("Periode %s s/d %s (%d hari). %s", leave.StartDate, leave.EndDate, leave.TotalDays, req.Notes),
			notifType,
			"/hr/presensi",
		)
	}

	c.JSON(http.StatusOK, gin.H{"message": "Leave status updated successfully"})
}

func (h *LeaveHandler) Create(c *gin.Context) {
	var leave models.Leave
	if err := c.ShouldBindJSON(&leave); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if leave.Status == "" {
		leave.Status = "pending"
	}

	if err := h.repo.Create(&leave); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create leave request: " + err.Error()})
		return
	}

	// Notify actor + all leave approvers + optional delegation colleague
	actorUID := getContextUserID(c)
	if actorUID == 0 {
		actorUID = getEmployeeUserID(h.repo.DB(), leave.EmployeeID)
	}
	targets := getUserIDsWithPermission(h.repo.DB(), "leave.approve")
	if empUID := getEmployeeUserID(h.repo.DB(), leave.EmployeeID); empUID > 0 {
		targets = append(targets, empUID)
	}
	if leave.DelegationTo != nil && *leave.DelegationTo > 0 {
		targets = append(targets, getEmployeeUserID(h.repo.DB(), *leave.DelegationTo))
	}
	createNotification(
		h.repo.DB(),
		actorUID,
		targets,
		"Pengajuan Cuti / Izin Baru",
		fmt.Sprintf("Tanggal %s s/d %s (%d hari) — %s", leave.StartDate, leave.EndDate, leave.TotalDays, leave.Reason),
		"info",
		"/hr/leaves",
	)

	c.JSON(http.StatusCreated, gin.H{
		"message": "Pengajuan berhasil dikirim",
		"data":    leave,
	})
}

func (h *LeaveHandler) UploadAttachment(c *gin.Context) {
	file, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File lampiran wajib dipilih"})
		return
	}
	if file.Size > 10*1024*1024 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Ukuran file maksimal 10 MB"})
		return
	}

	ext := strings.ToLower(filepath.Ext(file.Filename))
	allowed := map[string]bool{
		".pdf": true, ".jpg": true, ".jpeg": true, ".png": true,
		".webp": true, ".doc": true, ".docx": true,
	}
	if !allowed[ext] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format file harus PDF, JPG, PNG, WEBP, DOC, atau DOCX"})
		return
	}

	uploadDir := filepath.Join("uploads", "leaves")
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyiapkan direktori upload"})
		return
	}

	baseName := strings.TrimSuffix(filepath.Base(file.Filename), ext)
	safeName := strings.Map(func(r rune) rune {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') || r == '-' || r == '_' {
			return r
		}
		return '_'
	}, baseName)
	if len(safeName) > 40 {
		safeName = safeName[:40]
	}
	fileName := fmt.Sprintf("leave_%d_%s%s", time.Now().UnixNano(), safeName, ext)
	dst := filepath.Join(uploadDir, fileName)

	if err := c.SaveUploadedFile(file, dst); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan file lampiran"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"url":      "/uploads/leaves/" + fileName,
		"filename": file.Filename,
	})
}

func (h *LeaveHandler) GetAvailableLetters(c *gin.Context) {
	search := strings.TrimSpace(c.Query("search"))
	letters, err := h.repo.GetAvailableLetters(search)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat daftar surat"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": letters})
}

