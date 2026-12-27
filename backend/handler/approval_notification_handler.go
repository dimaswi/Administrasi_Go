package handler

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"time"

	"backend/repository"

	"github.com/gin-gonic/gin"
	"github.com/jmoiron/sqlx"
)

type ApprovalNotificationHandler struct {
	db       *sqlx.DB
	roleRepo *repository.RoleRepository
}

func NewApprovalNotificationHandler(db *sqlx.DB, roleRepo *repository.RoleRepository) *ApprovalNotificationHandler {
	return &ApprovalNotificationHandler{db: db, roleRepo: roleRepo}
}

type ApprovalInboxItem struct {
	ID          string `json:"id"`
	Category    string `json:"category"` // leave, shift_exchange, overtime, attendance_correction, outgoing_letter, disposition, performance, credential
	Title       string `json:"title"`
	Subtitle    string `json:"subtitle"`
	Status      string `json:"status"`
	Date        string `json:"date"`
	Link        string `json:"link"`
	Priority    string `json:"priority"` // normal, high, urgent
}

type NotificationItem struct {
	ID               int       `db:"id" json:"id"`
	UserID           int       `db:"user_id" json:"user_id"`
	TargetUserIDsRaw string    `db:"target_user_ids" json:"-"`
	TargetUserIDs    []int     `db:"-" json:"target_user_ids"`
	Title            string    `db:"title" json:"title"`
	Message          *string   `db:"message" json:"message"`
	Type             string    `db:"type" json:"type"`
	Link             *string   `db:"link" json:"link"`
	IsRead           bool      `db:"is_read" json:"is_read"`
	CreatedAt        time.Time `db:"created_at" json:"created_at"`
}

// createNotification saves a notification visible to actor userID AND all targetUserIDs.
func createNotification(db *sqlx.DB, userID int, targetUserIDs []int, title, message, notifType, link string) {
	if db == nil {
		return
	}
	seen := make(map[int]bool)
	cleanTargets := make([]int, 0, len(targetUserIDs))
	for _, id := range targetUserIDs {
		if id > 0 && !seen[id] {
			seen[id] = true
			cleanTargets = append(cleanTargets, id)
		}
	}
	if userID <= 0 && len(cleanTargets) == 0 {
		return
	}
	if notifType == "" {
		notifType = "info"
	}
	targetsJSON, err := json.Marshal(cleanTargets)
	if err != nil {
		targetsJSON = []byte("[]")
	}
	_, _ = db.Exec(`
		INSERT INTO notifications (user_id, target_user_ids, title, message, type, link, is_read, created_at)
		VALUES ($1, $2::jsonb, $3, NULLIF($4, ''), $5, NULLIF($6, ''), FALSE, CURRENT_TIMESTAMP)
	`, userID, string(targetsJSON), title, message, notifType, link)
}

// getEmployeeUserID resolves employees.id -> users.id.
func getEmployeeUserID(db *sqlx.DB, employeeID int) int {
	if db == nil || employeeID <= 0 {
		return 0
	}
	var uid int
	_ = db.Get(&uid, `SELECT COALESCE(user_id, 0) FROM employees WHERE id = $1 LIMIT 1`, employeeID)
	return uid
}

// getUserIDsWithPermission returns all user IDs whose role has the given permission (or Admin roles 1/7).
func getUserIDsWithPermission(db *sqlx.DB, permName string) []int {
	if db == nil {
		return nil
	}
	var ids []int
	_ = db.Select(&ids, `
		SELECT DISTINCT u.id
		FROM users u
		LEFT JOIN role_permission rp ON rp.role_id = u.role_id
		LEFT JOIN permissions p ON p.id = rp.permission_id
		WHERE u.role_id IN (1, 7) OR p.name = $1
		LIMIT 50
	`, permName)
	return ids
}

func (h *ApprovalNotificationHandler) hasPerm(c *gin.Context, perm string) bool {
	if h.roleRepo == nil {
		return false
	}
	roleIDVal, exists := c.Get("role_id")
	if !exists {
		return false
	}
	var roleID int
	if v, ok := roleIDVal.(float64); ok {
		roleID = int(v)
	} else if v, ok := roleIDVal.(int); ok {
		roleID = v
	}
	if roleID == 1 || roleID == 7 {
		return true
	}
	perms, err := h.roleRepo.GetPermissionsByRoleID(roleID)
	if err != nil {
		return false
	}
	for _, p := range perms {
		if p == perm {
			return true
		}
	}
	return false
}

// GET /api/approvals/inbox
func (h *ApprovalNotificationHandler) GetApprovalInbox(c *gin.Context) {
	userID := getContextUserID(c)

	items := make([]ApprovalInboxItem, 0)
	counts := map[string]int{
		"leave":                 0,
		"shift_exchange":        0,
		"overtime":              0,
		"attendance_correction": 0,
		"outgoing_letter":       0,
		"disposition":           0,
		"performance":           0,
		"credential":            0,
	}

	// 1. Pending Leaves (if user can approve leaves)
	if h.hasPerm(c, "leave.approve") || h.hasPerm(c, "leave.edit") {
		type row struct {
			ID        int     `db:"id"`
			EmpName   string  `db:"emp_name"`
			TypeName  *string `db:"type_name"`
			StartDate string  `db:"start_date"`
			TotalDays int     `db:"total_days"`
		}
		var rows []row
		_ = h.db.Select(&rows, `
			SELECT l.id, TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS emp_name,
			       lt.name AS type_name, TO_CHAR(l.start_date, 'YYYY-MM-DD') AS start_date, COALESCE(l.total_days, 1) AS total_days
			FROM leaves l
			JOIN employees e ON e.id = l.employee_id
			LEFT JOIN leave_types lt ON lt.id = l.leave_type_id
			WHERE l.status = 'pending'
			ORDER BY l.created_at DESC LIMIT 20`)
		for _, r := range rows {
			tName := "Cuti / Izin"
			if r.TypeName != nil && *r.TypeName != "" {
				tName = *r.TypeName
			}
			items = append(items, ApprovalInboxItem{
				ID:       fmt.Sprintf("leave-%d", r.ID),
				Category: "leave",
				Title:    fmt.Sprintf("Pengajuan %s — %s", tName, r.EmpName),
				Subtitle: fmt.Sprintf("%d hari mulai %s", r.TotalDays, r.StartDate),
				Status:   "pending",
				Date:     r.StartDate,
				Link:     "/hr/leaves",
				Priority: "high",
			})
			counts["leave"]++
		}
	}

	// 2. Pending Shift Exchanges (Approvers see all; regular employees only see exchanges involving themselves)
	{
		isShiftApprover := h.hasPerm(c, "shift_exchange.approve")
		if isShiftApprover || h.hasPerm(c, "shift_exchange.view") {
			type row struct {
				ID      int    `db:"id"`
				ReqName string `db:"req_name"`
				TgtName string `db:"tgt_name"`
				Created string `db:"created"`
			}
			var rows []row
			if isShiftApprover {
				_ = h.db.Select(&rows, `
					SELECT se.id,
					       TRIM(COALESCE(e1.first_name,'') || ' ' || COALESCE(e1.last_name,'')) AS req_name,
					       TRIM(COALESCE(e2.first_name,'') || ' ' || COALESCE(e2.last_name,'')) AS tgt_name,
					       TO_CHAR(se.created_at, 'YYYY-MM-DD') AS created
					FROM shift_exchanges se
					LEFT JOIN employees e1 ON e1.id = se.requesting_employee_id
					LEFT JOIN employees e2 ON e2.id = se.target_employee_id
					WHERE se.status = 'pending'
					ORDER BY se.created_at DESC LIMIT 20`)
			} else {
				_ = h.db.Select(&rows, `
					SELECT se.id,
					       TRIM(COALESCE(e1.first_name,'') || ' ' || COALESCE(e1.last_name,'')) AS req_name,
					       TRIM(COALESCE(e2.first_name,'') || ' ' || COALESCE(e2.last_name,'')) AS tgt_name,
					       TO_CHAR(se.created_at, 'YYYY-MM-DD') AS created
					FROM shift_exchanges se
					LEFT JOIN employees e1 ON e1.id = se.requesting_employee_id
					LEFT JOIN employees e2 ON e2.id = se.target_employee_id
					WHERE se.status = 'pending'
					  AND (e1.user_id = $1 OR e2.user_id = $1)
					ORDER BY se.created_at DESC LIMIT 20`, userID)
			}
			for _, r := range rows {
				items = append(items, ApprovalInboxItem{
					ID:       fmt.Sprintf("shift-%d", r.ID),
					Category: "shift_exchange",
					Title:    fmt.Sprintf("Tukar Shift — %s ↔ %s", r.ReqName, r.TgtName),
					Subtitle: "Menunggu persetujuan tukar/limpah shift",
					Status:   "pending",
					Date:     r.Created,
					Link:     "/hr/shift-exchanges",
					Priority: "normal",
				})
				counts["shift_exchange"]++
			}
		}
	}

	// 3. Pending Overtime Requests
	if h.hasPerm(c, "overtime.approve") {
		type row struct {
			ID       int     `db:"id"`
			EmpName  string  `db:"emp_name"`
			Date     string  `db:"date"`
			Duration float64 `db:"duration_hours"`
		}
		var rows []row
		_ = h.db.Select(&rows, `
			SELECT o.id, TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS emp_name,
			       TO_CHAR(o.date, 'YYYY-MM-DD') AS date, o.duration_hours
			FROM overtime_requests o
			JOIN employees e ON e.id = o.employee_id
			WHERE o.status = 'pending'
			ORDER BY o.created_at DESC LIMIT 20`)
		for _, r := range rows {
			items = append(items, ApprovalInboxItem{
				ID:       fmt.Sprintf("overtime-%d", r.ID),
				Category: "overtime",
				Title:    fmt.Sprintf("Pengajuan Lembur — %s", r.EmpName),
				Subtitle: fmt.Sprintf("%.1f jam pada %s", r.Duration, r.Date),
				Status:   "pending",
				Date:     r.Date,
				Link:     "/hr/overtime-corrections",
				Priority: "normal",
			})
			counts["overtime"]++
		}
	}

	// 4. Pending Attendance Corrections
	if h.hasPerm(c, "attendance_correction.approve") {
		type row struct {
			ID      int    `db:"id"`
			EmpName string `db:"emp_name"`
			Date    string `db:"date"`
			Reason  string `db:"reason"`
		}
		var rows []row
		_ = h.db.Select(&rows, `
			SELECT ac.id, TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS emp_name,
			       TO_CHAR(ac.date, 'YYYY-MM-DD') AS date, ac.reason
			FROM attendance_corrections ac
			JOIN employees e ON e.id = ac.employee_id
			WHERE ac.status = 'pending'
			ORDER BY ac.created_at DESC LIMIT 20`)
		for _, r := range rows {
			items = append(items, ApprovalInboxItem{
				ID:       fmt.Sprintf("correction-%d", r.ID),
				Category: "attendance_correction",
				Title:    fmt.Sprintf("Koreksi Absensi — %s", r.EmpName),
				Subtitle: fmt.Sprintf("Tanggal %s: %s", r.Date, r.Reason),
				Status:   "pending",
				Date:     r.Date,
				Link:     "/hr/overtime-corrections?tab=corrections",
				Priority: "normal",
			})
			counts["attendance_correction"]++
		}
	}

	// 5. Outgoing Letters waiting for current user's signature
	{
		type row struct {
			LetterID int    `db:"letter_id"`
			Subject  string `db:"subject"`
			Date     string `db:"letter_date"`
		}
		var rows []row
		_ = h.db.Select(&rows, `
			SELECT ol.id AS letter_id, ol.subject, TO_CHAR(ol.letter_date, 'YYYY-MM-DD') AS letter_date
			FROM outgoing_letter_signatories ols
			JOIN outgoing_letters ol ON ol.id = ols.outgoing_letter_id
			WHERE ols.user_id = $1 AND ols.status = 'pending' AND ol.status IN ('pending', 'partially_signed')
			ORDER BY ol.created_at DESC LIMIT 20`, userID)
		for _, r := range rows {
			items = append(items, ApprovalInboxItem{
				ID:       fmt.Sprintf("sign-%d", r.LetterID),
				Category: "outgoing_letter",
				Title:    fmt.Sprintf("Tanda Tangan Surat — %s", r.Subject),
				Subtitle: "Menunggu tanda tangan elektronik Anda",
				Status:   "pending",
				Date:     r.Date,
				Link:     fmt.Sprintf("/admin/outgoing-letters/%d", r.LetterID),
				Priority: "urgent",
			})
			counts["outgoing_letter"]++
		}
	}

	// 6. Dispositions assigned to current user (pending / in_progress)
	{
		type row struct {
			ID          int    `db:"id"`
			Instruction string `db:"instruction"`
			Priority    string `db:"priority"`
			Created     string `db:"created"`
		}
		var rows []row
		_ = h.db.Select(&rows, `
			SELECT id, COALESCE(instruction, 'Disposisi Surat') AS instruction,
			       COALESCE(priority, 'normal') AS priority,
			       TO_CHAR(created_at, 'YYYY-MM-DD') AS created
			FROM dispositions
			WHERE to_user_id = $1 AND status IN ('pending', 'in_progress')
			ORDER BY created_at DESC LIMIT 20`, userID)
		for _, r := range rows {
			items = append(items, ApprovalInboxItem{
				ID:       fmt.Sprintf("disp-%d", r.ID),
				Category: "disposition",
				Title:    fmt.Sprintf("Disposisi Surat: %s", r.Instruction),
				Subtitle: "Perlu tindak lanjut disposisi",
				Status:   "pending",
				Date:     r.Created,
				Link:     fmt.Sprintf("/admin/dispositions/%d", r.ID),
				Priority: r.Priority,
			})
			counts["disposition"]++
		}
	}

	// 6b. Performance Reviews waiting for current user (Self Review or Manager Review)
	{
		type perfRow struct {
			ID         int    `db:"id"`
			EmpName    string `db:"emp_name"`
			PeriodName string `db:"period_name"`
			Status     string `db:"status"`
			IsMine     bool   `db:"is_mine"`
			Updated    string `db:"updated"`
		}
		var rows []perfRow
		_ = h.db.Select(&rows, `
			SELECT pr.id,
			       TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS emp_name,
			       pp.name AS period_name,
			       pr.status,
			       (e.user_id = $1) AS is_mine,
			       TO_CHAR(pr.updated_at, 'YYYY-MM-DD') AS updated
			FROM performance_reviews pr
			JOIN employees e ON e.id = pr.employee_id
			JOIN performance_periods pp ON pp.id = pr.period_id
			WHERE (e.user_id = $1 AND pr.status = 'draft')
			   OR (pr.reviewer_id = $1 AND pr.status IN ('self_review', 'manager_review'))
			ORDER BY pr.updated_at DESC LIMIT 20`, userID)
		for _, r := range rows {
			if r.IsMine {
				items = append(items, ApprovalInboxItem{
					ID:       fmt.Sprintf("perf-self-%d", r.ID),
					Category: "performance",
					Title:    fmt.Sprintf("Isi Self Review — %s", r.PeriodName),
					Subtitle: "Silakan lengkapi penilaian mandiri kinerja Anda",
					Status:   r.Status,
					Date:     r.Updated,
					Link:     fmt.Sprintf("/hr/my-performance/%d", r.ID),
					Priority: "high",
				})
			} else {
				items = append(items, ApprovalInboxItem{
					ID:       fmt.Sprintf("perf-mgr-%d", r.ID),
					Category: "performance",
					Title:    fmt.Sprintf("Siap Dinilai (Manager Review) — %s", r.EmpName),
					Subtitle: fmt.Sprintf("Periode %s • Menunggu evaluasi atasan", r.PeriodName),
					Status:   r.Status,
					Date:     r.Updated,
					Link:     fmt.Sprintf("/hr/performance-reviews/%d", r.ID),
					Priority: "high",
				})
			}
			counts["performance"]++
		}
	}

	// 7. Expiring Credentials (STR/SIP/Kontrak within 60 days) for HR/Admin
	if h.hasPerm(c, "credential.view") {
		type row struct {
			ID         int    `db:"id"`
			EmpName    string `db:"emp_name"`
			CredType   string `db:"credential_type"`
			DocNumber  string `db:"document_number"`
			ExpiryDate string `db:"expiry_date"`
		}
		var rows []row
		_ = h.db.Select(&rows, `
			SELECT ec.id, TRIM(COALESCE(e.first_name,'') || ' ' || COALESCE(e.last_name,'')) AS emp_name,
			       ec.credential_type, ec.document_number, TO_CHAR(ec.expiry_date, 'YYYY-MM-DD') AS expiry_date
			FROM employee_license_credentials ec
			JOIN employees e ON e.id = ec.employee_id
			WHERE ec.expiry_date IS NOT NULL AND ec.expiry_date <= CURRENT_DATE + INTERVAL '60 days'
			ORDER BY ec.expiry_date ASC LIMIT 15`)
		for _, r := range rows {
			items = append(items, ApprovalInboxItem{
				ID:       fmt.Sprintf("cred-%d", r.ID),
				Category: "credential",
				Title:    fmt.Sprintf("%s Akan Habis — %s", r.CredType, r.EmpName),
				Subtitle: fmt.Sprintf("No. %s • Berlaku s/d %s", r.DocNumber, r.ExpiryDate),
				Status:   "expiring",
				Date:     r.ExpiryDate,
				Link:     "/hr/credentials",
				Priority: "high",
			})
			counts["credential"]++
		}
	}

	// Stored notifications: ONLY visible to initiating user_id OR any user listed in target_user_ids
	var notifications []NotificationItem
	_ = h.db.Select(&notifications, `
		SELECT n.id,
		       n.user_id,
		       COALESCE(n.target_user_ids::text, '[]') AS target_user_ids,
		       n.title,
		       n.message,
		       n.type,
		       n.link,
		       (
		           (n.is_read AND n.user_id = $1 AND jsonb_array_length(COALESCE(n.target_user_ids, '[]'::jsonb)) = 0)
		           OR EXISTS (
		               SELECT 1 FROM notification_reads nr
		               WHERE nr.notification_id = n.id AND nr.user_id = $1
		           )
		       ) AS is_read,
		       n.created_at
		FROM notifications n
		WHERE n.user_id = $1
		   OR COALESCE(n.target_user_ids, '[]'::jsonb) @> to_jsonb($1::int)
		ORDER BY n.created_at DESC
		LIMIT 30`, userID)
	if notifications == nil {
		notifications = []NotificationItem{}
	}

	unreadNotifs := 0
	for i := range notifications {
		var parsedTargets []int
		if err := json.Unmarshal([]byte(notifications[i].TargetUserIDsRaw), &parsedTargets); err == nil && parsedTargets != nil {
			notifications[i].TargetUserIDs = parsedTargets
		} else {
			notifications[i].TargetUserIDs = []int{}
		}
		if !notifications[i].IsRead {
			unreadNotifs++
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"total_pending":        len(items),
		"unread_notifications": unreadNotifs,
		"counts":               counts,
		"items":                items,
		"notifications":        notifications,
	})
}

// POST /api/notifications/:id/read
func (h *ApprovalNotificationHandler) MarkNotificationRead(c *gin.Context) {
	userID := getContextUserID(c)
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return
	}
	_, _ = h.db.Exec(`
		INSERT INTO notification_reads (notification_id, user_id, read_at)
		SELECT n.id, $2, CURRENT_TIMESTAMP
		FROM notifications n
		WHERE n.id = $1
		  AND (n.user_id = $2 OR COALESCE(n.target_user_ids, '[]'::jsonb) @> to_jsonb($2::int))
		ON CONFLICT (notification_id, user_id) DO NOTHING
	`, id, userID)
	c.JSON(http.StatusOK, gin.H{"status": "ok"})
}

// POST /api/notifications/read-all
func (h *ApprovalNotificationHandler) MarkAllNotificationsRead(c *gin.Context) {
	userID := getContextUserID(c)
	_, _ = h.db.Exec(`
		INSERT INTO notification_reads (notification_id, user_id, read_at)
		SELECT n.id, $1, CURRENT_TIMESTAMP
		FROM notifications n
		WHERE n.user_id = $1
		   OR COALESCE(n.target_user_ids, '[]'::jsonb) @> to_jsonb($1::int)
		ON CONFLICT (notification_id, user_id) DO NOTHING
	`, userID)
	c.JSON(http.StatusOK, gin.H{"status": "ok"})
}
