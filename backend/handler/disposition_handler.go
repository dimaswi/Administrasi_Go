package handler

import (
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"backend/models"
	"backend/repository"
	"github.com/gin-gonic/gin"
)

type DispositionHandler struct {
	repo       *repository.DispositionRepository
	letterRepo *repository.IncomingLetterRepository
}

func NewDispositionHandler(repo *repository.DispositionRepository, letterRepo *repository.IncomingLetterRepository) *DispositionHandler {
	return &DispositionHandler{
		repo:       repo,
		letterRepo: letterRepo,
	}
}

func (h *DispositionHandler) GetByLetter(c *gin.Context) {
	letterID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid letter ID format"})
		return
	}

	dispositions, err := h.repo.GetByLetterID(c.Request.Context(), letterID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": dispositions})
}

func (h *DispositionHandler) Show(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid disposition ID"})
		return
	}

	detail, err := h.repo.GetDetailByID(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if detail == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Disposisi tidak ditemukan"})
		return
	}

	currentUserID := int64(c.GetFloat64("user_id"))
	if detail.ToUserID == currentUserID && detail.Status == "pending" {
		if err := h.repo.UpdateStatus(c.Request.Context(), id, "read"); err == nil {
			if refreshed, err := h.repo.GetDetailByID(c.Request.Context(), id); err == nil && refreshed != nil {
				detail = refreshed
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{"data": detail})
}

func (h *DispositionHandler) Create(c *gin.Context) {
	var input struct {
		IncomingLetterID    int64   `json:"incoming_letter_id" binding:"required"`
		ParentDispositionID *int64  `json:"parent_disposition_id"`
		FromUserID          int64   `json:"from_user_id"`
		ToUserID            int64   `json:"to_user_id" binding:"required"`
		Instruction         string  `json:"instruction" binding:"required"`
		Notes               *string `json:"notes"`
		Priority            string  `json:"priority" binding:"required,oneof=normal high urgent"`
		Deadline            *string `json:"deadline"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	fromUserID := int64(c.GetFloat64("user_id"))
	if fromUserID <= 0 {
		fromUserID = input.FromUserID
	}
	if fromUserID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Pengirim disposisi tidak valid"})
		return
	}

	var deadlinePtr *time.Time
	if input.Deadline != nil && strings.TrimSpace(*input.Deadline) != "" {
		raw := strings.TrimSpace(*input.Deadline)
		if parsed, err := time.Parse("2006-01-02", raw); err == nil {
			deadlinePtr = &parsed
		} else if parsed, err := time.Parse(time.RFC3339, raw); err == nil {
			deadlinePtr = &parsed
		} else {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Format batas waktu tidak valid (gunakan YYYY-MM-DD)"})
			return
		}
	}

	disposition := &models.Disposition{
		IncomingLetterID:    input.IncomingLetterID,
		ParentDispositionID: input.ParentDispositionID,
		FromUserID:          fromUserID,
		ToUserID:            input.ToUserID,
		Instruction:         strings.TrimSpace(input.Instruction),
		Notes:               input.Notes,
		Priority:            input.Priority,
		Deadline:            deadlinePtr,
		Status:              "pending",
	}

	if err := h.repo.Create(c.Request.Context(), disposition); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	letter, err := h.letterRepo.GetByID(c.Request.Context(), disposition.IncomingLetterID)
	if err == nil && letter != nil {
		if letter.Status == "new" {
			letter.Status = "disposed"
			h.letterRepo.Update(c.Request.Context(), letter)
		}
	}

	c.JSON(http.StatusCreated, gin.H{"data": disposition, "message": "Disposisi berhasil dibuat"})
}

func (h *DispositionHandler) UpdateStatus(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid disposition ID"})
		return
	}

	var input struct {
		Status string `json:"status" binding:"required,oneof=pending read in_progress completed"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	disposition, err := h.repo.GetByID(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if disposition == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Disposisi tidak ditemukan"})
		return
	}

	currentUserID := int64(c.GetFloat64("user_id"))
	roleID := int64(c.GetFloat64("role_id"))
	if disposition.ToUserID != currentUserID && roleID != 1 {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses untuk mengubah status disposisi ini"})
		return
	}

	if input.Status == "completed" {
		count, err := h.repo.CountFollowUps(c.Request.Context(), id)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		if count == 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Silakan tambahkan tindak lanjut terlebih dahulu sebelum menyelesaikan disposisi"})
			return
		}
	}

	if err := h.repo.UpdateStatus(c.Request.Context(), id, input.Status); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Status disposisi berhasil diperbarui"})
}

func (h *DispositionHandler) StoreFollowUp(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid disposition ID"})
		return
	}

	disposition, err := h.repo.GetByID(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if disposition == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Disposisi tidak ditemukan"})
		return
	}

	currentUserID := int64(c.GetFloat64("user_id"))
	roleID := int64(c.GetFloat64("role_id"))
	if disposition.ToUserID != currentUserID && roleID != 1 {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses untuk menambahkan tindak lanjut"})
		return
	}

	if err := c.Request.ParseMultipartForm(10 << 20); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Gagal memproses form: " + err.Error()})
		return
	}

	followUpDateStr := strings.TrimSpace(c.PostForm("follow_up_date"))
	followUpType := strings.TrimSpace(c.PostForm("follow_up_type"))
	description := strings.TrimSpace(c.PostForm("description"))

	if followUpDateStr == "" || followUpType == "" || description == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tanggal, jenis, dan deskripsi tindak lanjut wajib diisi"})
		return
	}

	followUpDate, err := time.Parse("2006-01-02", followUpDateStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format tanggal tindak lanjut tidak valid"})
		return
	}

	var meetingID *int64
	if rawMeeting := strings.TrimSpace(c.PostForm("meeting_id")); rawMeeting != "" {
		if parsed, err := strconv.ParseInt(rawMeeting, 10, 64); err == nil && parsed > 0 {
			meetingID = &parsed
		}
	}

	var filePathPtr *string
	file, fileHeader, err := c.Request.FormFile("file")
	if err == nil {
		defer file.Close()
		uploadDir := filepath.Join("uploads", "disposition_follow_ups")
		_ = os.MkdirAll(uploadDir, os.ModePerm)
		filename := fmt.Sprintf("%d_%s", time.Now().Unix(), strings.ReplaceAll(fileHeader.Filename, " ", "_"))
		fullPath := filepath.Join(uploadDir, filename)
		out, err := os.Create(fullPath)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan file lampiran"})
			return
		}
		defer out.Close()
		if _, err := io.Copy(out, file); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menulis file lampiran"})
			return
		}
		logicalPath := "/uploads/disposition_follow_ups/" + filename
		filePathPtr = &logicalPath
	} else if err != http.ErrMissingFile {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Gagal membaca file lampiran: " + err.Error()})
		return
	}

	followUp := &models.DispositionFollowUp{
		DispositionID: id,
		FollowUpDate:  followUpDate,
		FollowUpType:  followUpType,
		Description:   description,
		FilePath:      filePathPtr,
		MeetingID:     meetingID,
		Status:        "completed",
		CreatedBy:     currentUserID,
	}

	if err := h.repo.CreateFollowUp(c.Request.Context(), followUp); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	if disposition.Status == "pending" || disposition.Status == "read" {
		_ = h.repo.UpdateStatus(c.Request.Context(), id, "in_progress")
	}

	c.JSON(http.StatusCreated, gin.H{"data": followUp, "message": "Tindak lanjut berhasil ditambahkan"})
}

func (h *DispositionHandler) Delete(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid disposition ID"})
		return
	}

	disposition, err := h.repo.GetByID(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if disposition == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Disposisi tidak ditemukan"})
		return
	}

	currentUserID := int64(c.GetFloat64("user_id"))
	roleID := int64(c.GetFloat64("role_id"))
	if disposition.FromUserID != currentUserID && roleID != 1 {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak dapat membatalkan disposisi ini"})
		return
	}
	if disposition.Status != "pending" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Hanya disposisi dengan status Menunggu yang dapat dibatalkan"})
		return
	}

	childrenCount, err := h.repo.CountChildren(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if childrenCount > 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tidak dapat membatalkan disposisi yang sudah memiliki sub-disposisi"})
		return
	}

	if err := h.repo.Delete(c.Request.Context(), id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Disposisi berhasil dibatalkan"})
}

func (h *DispositionHandler) GetMyDispositions(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	perPage, _ := strconv.Atoi(c.DefaultQuery("per_page", "10"))
	status := c.Query("status")
	priority := c.Query("priority")

	if page < 1 {
		page = 1
	}
	if perPage < 1 {
		perPage = 10
	}
	offset := (page - 1) * perPage

	userID := int64(c.GetFloat64("user_id"))

	dispositions, total, err := h.repo.GetMyDispositions(c.Request.Context(), userID, perPage, offset, status, priority)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data":         dispositions,
		"current_page": page,
		"per_page":     perPage,
		"total":        total,
	})
}
