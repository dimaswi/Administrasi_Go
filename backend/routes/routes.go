package routes

import (
	"backend/handler"
	"backend/middleware"
	"backend/repository"
	"backend/service"

	"github.com/gin-gonic/gin"
	"github.com/jmoiron/sqlx"
)

func SetupRouter(db *sqlx.DB, jwtSecret string) *gin.Engine {
	r := gin.Default()

	// Serve static files for uploads
	r.Static("/uploads", "./uploads")

	// Enable CORS
	r.Use(func(c *gin.Context) {
		origin := c.Request.Header.Get("Origin")
		if origin != "" {
			c.Writer.Header().Set("Access-Control-Allow-Origin", origin)
		} else {
			c.Writer.Header().Set("Access-Control-Allow-Origin", "*")
		}
		c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization, accept, origin, Cache-Control, X-Requested-With")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS, GET, PUT, DELETE, PATCH")
		c.Writer.Header().Set("Access-Control-Expose-Headers", "Content-Length, Content-Disposition")
		c.Writer.Header().Add("Vary", "Origin")

		// Prevent browsers (like Brave) from caching API responses (e.g. auth/me, permissions)
		c.Writer.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
		c.Writer.Header().Set("Pragma", "no-cache")
		c.Writer.Header().Set("Expires", "0")

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}
		c.Next()
	})

	// Setup Repositories
	userRepo := repository.NewUserRepository(db)
	orgUnitRepo := repository.NewOrgUnitRepository(db)
	employeeRepo := repository.NewEmployeeRepository(db)
	workScheduleRepo := repository.NewWorkScheduleRepository(db)
	leaveRepo := repository.NewLeaveRepository(db)
	incomingLetterRepo := repository.NewIncomingLetterRepository(db)
	dispositionRepo := repository.NewDispositionRepository(db)
	jobCategoryRepo := repository.NewJobCategoryRepository(db)
	employmentStatusRepo := repository.NewEmploymentStatusRepository(db)
	educationLevelRepo := repository.NewEducationLevelRepository(db)
	leaveTypeRepo := repository.NewLeaveTypeRepository(db)
	roleRepo := repository.NewRoleRepository(db)
	permissionRepo := repository.NewPermissionRepository(db)
	roomRepo := repository.NewRoomRepository(db)
	meetingRepo := repository.NewMeetingRepository(db)
	settingRepo := repository.NewSettingRepository(db)
	shiftExchangeRepo := repository.NewShiftExchangeRepository(db)
	documentTemplateRepo := repository.NewDocumentTemplateRepository(db)
	outgoingLetterRepo := repository.NewOutgoingLetterRepository(db)
	kpiRepo := repository.NewKpiRepository(db)

	// Setup Services
	authService := service.NewAuthService(userRepo, roleRepo, jwtSecret)

	// Setup Handlers
	authHandler := handler.NewAuthHandler(authService)
	orgUnitHandler := handler.NewOrgUnitHandler(orgUnitRepo)
	employeeHandler := handler.NewEmployeeHandler(employeeRepo, userRepo, roleRepo)
	workScheduleHandler := handler.NewWorkScheduleHandler(workScheduleRepo)
	leaveHandler := handler.NewLeaveHandler(leaveRepo)
	incomingLetterHandler := handler.NewIncomingLetterHandler(incomingLetterRepo)
	dispositionHandler := handler.NewDispositionHandler(dispositionRepo, incomingLetterRepo)
	documentTemplateHandler := handler.NewDocumentTemplateHandler(documentTemplateRepo)
	outgoingLetterHandler := handler.NewOutgoingLetterHandler(outgoingLetterRepo)
	employeeScheduleRepo := repository.NewEmployeeScheduleRepository(db)
	employeeScheduleHandler := handler.NewEmployeeScheduleHandler(employeeScheduleRepo)
	rosterScheduleRepo := repository.NewRosterScheduleRepository(db)
	rosterScheduleHandler := handler.NewRosterScheduleHandler(rosterScheduleRepo)
	workLocationRepo := repository.NewWorkLocationRepository(db)
	workLocationHandler := handler.NewWorkLocationHandler(workLocationRepo)
	attendanceRepo := repository.NewAttendanceRepository(db)
	attendanceHandler := handler.NewAttendanceHandler(attendanceRepo, settingRepo, employeeRepo, workLocationRepo)
	jobCategoryHandler := handler.NewJobCategoryHandler(jobCategoryRepo)
	employmentStatusHandler := handler.NewEmploymentStatusHandler(employmentStatusRepo)
	educationLevelHandler := handler.NewEducationLevelHandler(educationLevelRepo)
	leaveTypeHandler := handler.NewLeaveTypeHandler(leaveTypeRepo)
	userHandler := handler.NewUserHandler(userRepo)
	roleHandler := handler.NewRoleHandler(roleRepo)
	permissionHandler := handler.NewPermissionHandler(permissionRepo)
	roomHandler := handler.NewRoomHandler(roomRepo)
	meetingHandler := handler.NewMeetingHandler(meetingRepo)
	settingHandler := handler.NewSettingHandler(settingRepo)
	shiftExchangeHandler := handler.NewShiftExchangeHandler(shiftExchangeRepo, rosterScheduleRepo)
	kpiHandler := handler.NewKpiHandler(kpiRepo)
	trainingRepo := repository.NewTrainingRepository(db)
	trainingHandler := handler.NewTrainingHandler(trainingRepo)
	performanceRepo := repository.NewPerformanceRepository(db)
	performanceHandler := handler.NewPerformanceHandler(performanceRepo, orgUnitRepo, roleRepo)

	employeeDetailRepo := repository.NewEmployeeDetailRepository(db)
	employeeDetailHandler := handler.NewEmployeeDetailHandler(employeeDetailRepo)

	// New Enterprise HR & Admin Feature Handlers
	approvalNotificationHandler := handler.NewApprovalNotificationHandler(db, roleRepo)
	leaveBalanceHandler := handler.NewLeaveBalanceHandler(db)
	overtimeCorrectionHandler := handler.NewOvertimeCorrectionHandler(db)
	credentialHandler := handler.NewCredentialHandler(db)
	documentRepositoryHandler := handler.NewDocumentRepositoryHandler(db)
	auditLogHandler := handler.NewAuditLogHandler(db)
	payrollHandler := handler.NewPayrollHandler(db)
	kioskAttendanceHandler := handler.NewKioskAttendanceHandler(db, jwtSecret)

	api := r.Group("/api")
	{
		// Public routes
		auth := api.Group("/auth")
		{
			auth.POST("/login", authHandler.Login)
			auth.POST("/register", authHandler.Register)
		}

		api.GET("/settings", settingHandler.GetAll)
		api.GET("/verify/outgoing-letters/:id", outgoingLetterHandler.Verify)

		// Protected routes
		protected := api.Group("/")
		protected.Use(middleware.JWTAuthMiddleware(jwtSecret))
		protected.Use(middleware.AuditLogger(db))
		{
			// Auth User Info
			protected.GET("/auth/me", authHandler.Me)
			// Organization Units
			orgUnits := protected.Group("/org-units")
			{
				orgUnits.GET("", orgUnitHandler.GetAll)
				orgUnits.GET("/:id", orgUnitHandler.GetByID)
				orgUnits.POST("", middleware.RequirePermission(roleRepo, "organization.create"), orgUnitHandler.Create)
				orgUnits.PUT("/:id", middleware.RequirePermission(roleRepo, "organization.edit"), orgUnitHandler.Update)
				orgUnits.DELETE("/:id", middleware.RequirePermission(roleRepo, "organization.delete"), orgUnitHandler.Delete)
			}

			// Master Data - Job Categories
			jobCategories := protected.Group("/job-categories")
			{
				jobCategories.GET("", jobCategoryHandler.GetAll)
				jobCategories.GET("/:id", jobCategoryHandler.GetByID)
				jobCategories.POST("", middleware.RequirePermission(roleRepo, "job_category.create"), jobCategoryHandler.Create)
				jobCategories.PUT("/:id", middleware.RequirePermission(roleRepo, "job_category.edit"), jobCategoryHandler.Update)
				jobCategories.DELETE("/:id", middleware.RequirePermission(roleRepo, "job_category.delete"), jobCategoryHandler.Delete)
			}

			// Master Data - Employment Statuses
			employmentStatuses := protected.Group("/employment-statuses")
			{
				employmentStatuses.GET("", employmentStatusHandler.GetAll)
				employmentStatuses.GET("/:id", employmentStatusHandler.GetByID)
				employmentStatuses.POST("", middleware.RequirePermission(roleRepo, "employment_status.create"), employmentStatusHandler.Create)
				employmentStatuses.PUT("/:id", middleware.RequirePermission(roleRepo, "employment_status.edit"), employmentStatusHandler.Update)
				employmentStatuses.DELETE("/:id", middleware.RequirePermission(roleRepo, "employment_status.delete"), employmentStatusHandler.Delete)
			}

			// Master Data - Education Levels
			educationLevels := protected.Group("/education-levels")
			{
				educationLevels.GET("", educationLevelHandler.GetAll)
				educationLevels.GET("/:id", educationLevelHandler.GetByID)
				educationLevels.POST("", middleware.RequirePermission(roleRepo, "education_level.create"), educationLevelHandler.Create)
				educationLevels.PUT("/:id", middleware.RequirePermission(roleRepo, "education_level.edit"), educationLevelHandler.Update)
				educationLevels.DELETE("/:id", middleware.RequirePermission(roleRepo, "education_level.delete"), educationLevelHandler.Delete)
			}

			// Master Data - Leave Types
			leaveTypes := protected.Group("/leave-types")
			{
				leaveTypes.GET("", leaveTypeHandler.GetAll)
				leaveTypes.GET("/:id", leaveTypeHandler.GetByID)
				leaveTypes.POST("", middleware.RequirePermission(roleRepo, "leave_type.create"), leaveTypeHandler.Create)
				leaveTypes.PUT("/:id", middleware.RequirePermission(roleRepo, "leave_type.edit"), leaveTypeHandler.Update)
				leaveTypes.DELETE("/:id", middleware.RequirePermission(roleRepo, "leave_type.delete"), leaveTypeHandler.Delete)
			}

			// Access Management - Users
			users := protected.Group("/users")
			{
				users.GET("", userHandler.GetAll)
				users.GET("/:id", userHandler.GetByID)
				users.POST("", middleware.RequirePermission(roleRepo, "user.create"), userHandler.Create)
				users.PUT("/:id", middleware.RequirePermission(roleRepo, "user.edit"), userHandler.Update)
				users.DELETE("/:id", middleware.RequirePermission(roleRepo, "user.delete"), userHandler.Delete)
			}

			// Access Management - Roles
			roles := protected.Group("/roles")
			{
				roles.GET("", middleware.RequirePermission(roleRepo, "role.view"), roleHandler.GetAll)
				roles.GET("/:id", middleware.RequirePermission(roleRepo, "role.view"), roleHandler.GetByID)
				roles.POST("", middleware.RequirePermission(roleRepo, "role.create"), roleHandler.Create)
				roles.PUT("/:id", middleware.RequirePermission(roleRepo, "role.edit"), roleHandler.Update)
				roles.DELETE("/:id", middleware.RequirePermission(roleRepo, "role.delete"), roleHandler.Delete)
				roles.GET("/:id/permissions", middleware.RequirePermission(roleRepo, "role.manage_permissions"), roleHandler.GetPermissions)
				roles.POST("/:id/permissions", middleware.RequirePermission(roleRepo, "role.manage_permissions"), roleHandler.AssignPermissions)
			}

			// Access Management - Permissions
			permissions := protected.Group("/permissions")
			{
				permissions.GET("", middleware.RequirePermission(roleRepo, "permission.view"), permissionHandler.GetAll)
				permissions.GET("/:id", middleware.RequirePermission(roleRepo, "permission.view"), permissionHandler.GetByID)
				permissions.POST("", middleware.RequirePermission(roleRepo, "permission.create"), permissionHandler.Create)
				permissions.PUT("/:id", middleware.RequirePermission(roleRepo, "permission.edit"), permissionHandler.Update)
				permissions.DELETE("/:id", middleware.RequirePermission(roleRepo, "permission.delete"), permissionHandler.Delete)
			}

			// Employees
			employees := protected.Group("/employees")
			{
				employees.GET("", employeeHandler.GetAll)
				employees.GET("/:id", employeeHandler.GetByID)
				employees.GET("/:id/supervisor", orgUnitHandler.GetSupervisorByEmployee)
				employees.GET("/by-user/:userId", employeeHandler.GetByUserID)
				employees.POST("", middleware.RequirePermission(roleRepo, "employee.create"), employeeHandler.Create)
				employees.PUT("/:id", middleware.RequirePermission(roleRepo, "employee.edit"), employeeHandler.Update)
				employees.POST("/:id/account", middleware.RequirePermission(roleRepo, "employee.manage_account"), employeeHandler.ManageAccount)
				employees.POST("/:id/register-face", middleware.RequirePermission(roleRepo, "employee.face_register"), employeeHandler.RegisterFace)

				// Employee Details - Family
				employees.GET("/:id/families", employeeDetailHandler.GetFamilies)
				employees.POST("/:id/families", middleware.RequirePermission(roleRepo, "employee.edit"), employeeDetailHandler.CreateFamily)
				employees.PUT("/:id/families/:detailId", middleware.RequirePermission(roleRepo, "employee.edit"), employeeDetailHandler.UpdateFamily)
				employees.DELETE("/:id/families/:detailId", middleware.RequirePermission(roleRepo, "employee.edit"), employeeDetailHandler.DeleteFamily)

				// Employee Details - Education
				employees.GET("/:id/educations", employeeDetailHandler.GetEducations)
				employees.POST("/:id/educations", middleware.RequirePermission(roleRepo, "employee.edit"), employeeDetailHandler.CreateEducation)
				employees.PUT("/:id/educations/:detailId", middleware.RequirePermission(roleRepo, "employee.edit"), employeeDetailHandler.UpdateEducation)
				employees.DELETE("/:id/educations/:detailId", middleware.RequirePermission(roleRepo, "employee.edit"), employeeDetailHandler.DeleteEducation)

				// Employee Details - Work History
				employees.GET("/:id/work-histories", employeeDetailHandler.GetWorkHistories)
				employees.POST("/:id/work-histories", middleware.RequirePermission(roleRepo, "employee.edit"), employeeDetailHandler.CreateWorkHistory)
				employees.PUT("/:id/work-histories/:detailId", middleware.RequirePermission(roleRepo, "employee.edit"), employeeDetailHandler.UpdateWorkHistory)
				employees.DELETE("/:id/work-histories/:detailId", middleware.RequirePermission(roleRepo, "employee.edit"), employeeDetailHandler.DeleteWorkHistory)
			}

			// Work Schedules
			workSchedules := protected.Group("/work-schedules")
			{
				workSchedules.GET("", workScheduleHandler.GetAll)
				workSchedules.GET("/:id", workScheduleHandler.GetByID)
				workSchedules.POST("", middleware.RequirePermission(roleRepo, "work_schedule.create"), workScheduleHandler.Create)
				workSchedules.PUT("/:id", middleware.RequirePermission(roleRepo, "work_schedule.edit"), workScheduleHandler.Update)
				workSchedules.DELETE("/:id", middleware.RequirePermission(roleRepo, "work_schedule.delete"), workScheduleHandler.Delete)
			}

			// Leaves
			leaves := protected.Group("/leaves")
			{
				leaves.GET("", leaveHandler.GetAll)
				leaves.GET("/available-letters", leaveHandler.GetAvailableLetters)
				leaves.POST("/upload-attachment", leaveHandler.UploadAttachment)
				leaves.GET("/:id", leaveHandler.GetByID)
				leaves.POST("", leaveHandler.Create)
				leaves.PUT("/:id/status", middleware.RequirePermission(roleRepo, "leave.approve"), leaveHandler.UpdateStatus)
			}

			// Employee Schedules
			employeeSchedules := protected.Group("/employee-schedules")
			{
				employeeSchedules.GET("", middleware.RequirePermission(roleRepo, "employee_schedule.view"), employeeScheduleHandler.GetAll)
				employeeSchedules.POST("", middleware.RequirePermission(roleRepo, "employee_schedule.manage"), employeeScheduleHandler.Create)
			}

			// Roster Schedules
			rosterSchedules := protected.Group("/roster-schedules")
			{
				rosterSchedules.GET("", middleware.RequirePermission(roleRepo, "roster.view"), rosterScheduleHandler.GetAll)
				rosterSchedules.POST("", middleware.RequirePermission(roleRepo, "roster.create"), rosterScheduleHandler.Create)
				rosterSchedules.GET("/unit/:unit_id/:year_month", middleware.RequirePermission(roleRepo, "roster.view"), rosterScheduleHandler.GetByUnitAndMonth)
				rosterSchedules.POST("/assign", middleware.RequirePermission(roleRepo, "roster.create"), rosterScheduleHandler.AssignShift)
				rosterSchedules.POST("/auto-generate", middleware.RequirePermission(roleRepo, "roster.auto_generate"), rosterScheduleHandler.AutoGenerate)
			}

			// Shift Exchanges
			shiftExchanges := protected.Group("/shift-exchanges")
			{
				shiftExchanges.GET("", shiftExchangeHandler.GetAll)
				shiftExchanges.POST("", shiftExchangeHandler.Create)
				shiftExchanges.PUT("/:id/status", middleware.RequirePermission(roleRepo, "shift_exchange.approve"), shiftExchangeHandler.UpdateStatus)
			}

			// Work Locations (Geofencing Master)
			workLocations := protected.Group("/work-locations")
			{
				workLocations.GET("", workLocationHandler.GetAll)
				workLocations.GET("/:id", workLocationHandler.GetByID)
				workLocations.POST("", middleware.RequirePermission(roleRepo, "work_location.create"), workLocationHandler.Create)
				workLocations.PUT("/:id", middleware.RequirePermission(roleRepo, "work_location.edit"), workLocationHandler.Update)
				workLocations.DELETE("/:id", middleware.RequirePermission(roleRepo, "work_location.delete"), workLocationHandler.Delete)
			}

			// Attendances
			attendances := protected.Group("/attendances")
			{
				attendances.GET("", attendanceHandler.GetAll)
				attendances.GET("/today-status", attendanceHandler.GetTodayStatus)
				attendances.POST("/check-in", attendanceHandler.CheckIn)
				attendances.POST("/check-out", attendanceHandler.CheckOut)
				attendances.PUT("/:id", middleware.RequirePermission(roleRepo, "attendance.edit"), attendanceHandler.Update)
			}

			// Incoming Letters
			incomingLetters := protected.Group("/incoming-letters")
			{
				incomingLetters.GET("", middleware.RequirePermission(roleRepo, "incoming_letter.view"), incomingLetterHandler.Index)
				incomingLetters.GET("/:id", middleware.RequirePermission(roleRepo, "incoming_letter.view"), incomingLetterHandler.Show)
				incomingLetters.POST("", middleware.RequirePermission(roleRepo, "incoming_letter.create"), incomingLetterHandler.Create)
				incomingLetters.PUT("/:id", middleware.RequirePermission(roleRepo, "incoming_letter.edit"), incomingLetterHandler.Update)
				incomingLetters.DELETE("/:id", middleware.RequirePermission(roleRepo, "incoming_letter.delete"), incomingLetterHandler.Delete)

				// Dispositions for a specific letter
				incomingLetters.GET("/:id/dispositions", middleware.RequirePermission(roleRepo, "disposition.view"), dispositionHandler.GetByLetter)
			}

			// Document Templates
			documentTemplates := protected.Group("/document-templates")
			{
				documentTemplates.GET("", middleware.RequirePermission(roleRepo, "document_template.view"), documentTemplateHandler.GetAll)
				documentTemplates.GET("/:id", middleware.RequirePermission(roleRepo, "document_template.view"), documentTemplateHandler.GetByID)
				documentTemplates.GET("/:id/duplicate-info", middleware.RequirePermission(roleRepo, "document_template.create"), documentTemplateHandler.DuplicateInfo)
				documentTemplates.POST("/:id/duplicate", middleware.RequirePermission(roleRepo, "document_template.create"), documentTemplateHandler.Duplicate)
				documentTemplates.POST("", middleware.RequirePermission(roleRepo, "document_template.create"), documentTemplateHandler.Create)
				documentTemplates.PUT("/:id", middleware.RequirePermission(roleRepo, "document_template.edit"), documentTemplateHandler.Update)
				documentTemplates.DELETE("/:id", middleware.RequirePermission(roleRepo, "document_template.delete"), documentTemplateHandler.Delete)
			}

			// Outgoing Letters
			outgoingLetters := protected.Group("/outgoing-letters")
			{
				outgoingLetters.GET("", middleware.RequirePermission(roleRepo, "outgoing_letter.view"), outgoingLetterHandler.GetAll)
				outgoingLetters.GET("/:id", middleware.RequirePermission(roleRepo, "outgoing_letter.view"), outgoingLetterHandler.GetByID)
				outgoingLetters.POST("", middleware.RequirePermission(roleRepo, "outgoing_letter.create"), outgoingLetterHandler.Create)
				outgoingLetters.PUT("/:id", middleware.RequirePermission(roleRepo, "outgoing_letter.edit"), outgoingLetterHandler.Update)
				outgoingLetters.PUT("/:id/submit", middleware.RequirePermission(roleRepo, "outgoing_letter.submit"), outgoingLetterHandler.Submit)
				outgoingLetters.PUT("/:id/sign", middleware.RequirePermission(roleRepo, "outgoing_letter.sign"), outgoingLetterHandler.SignLetter)
				outgoingLetters.PUT("/:id/reject", middleware.RequirePermission(roleRepo, "outgoing_letter.sign"), outgoingLetterHandler.RejectLetter)
				outgoingLetters.GET("/:id/pdf", outgoingLetterHandler.GeneratePDF)
			}

			// Dispositions
			dispositions := protected.Group("/dispositions")
			{
				dispositions.GET("", middleware.RequirePermission(roleRepo, "disposition.view"), dispositionHandler.GetMyDispositions)
				dispositions.GET("/:id", middleware.RequirePermission(roleRepo, "disposition.view"), dispositionHandler.Show)
				dispositions.POST("", middleware.RequirePermission(roleRepo, "disposition.create"), dispositionHandler.Create)
				dispositions.PUT("/:id/status", middleware.RequirePermission(roleRepo, "disposition.update_status"), dispositionHandler.UpdateStatus)
				dispositions.POST("/:id/follow-ups", middleware.RequirePermission(roleRepo, "disposition.add_follow_up"), dispositionHandler.StoreFollowUp)
				dispositions.DELETE("/:id", middleware.RequirePermission(roleRepo, "disposition.delete"), dispositionHandler.Delete)
			}

			// Rooms
			rooms := protected.Group("/rooms")
			{
				rooms.GET("", middleware.RequirePermission(roleRepo, "room.view"), roomHandler.GetAll)
				rooms.GET("/:id", middleware.RequirePermission(roleRepo, "room.view"), roomHandler.GetByID)
				rooms.POST("", middleware.RequirePermission(roleRepo, "room.create"), roomHandler.Create)
				rooms.PUT("/:id", middleware.RequirePermission(roleRepo, "room.edit"), roomHandler.Update)
				rooms.DELETE("/:id", middleware.RequirePermission(roleRepo, "room.delete"), roomHandler.Delete)
			}

			// Meetings
			meetings := protected.Group("/meetings")
			{
				meetings.GET("", middleware.RequirePermission(roleRepo, "meeting.view"), meetingHandler.GetAll)
				meetings.GET("/:id", middleware.RequirePermission(roleRepo, "meeting.view"), meetingHandler.GetByID)
				meetings.POST("", middleware.RequirePermission(roleRepo, "meeting.create"), meetingHandler.Create)
				meetings.PUT("/:id", middleware.RequirePermission(roleRepo, "meeting.edit"), meetingHandler.Update)
				meetings.DELETE("/:id", middleware.RequirePermission(roleRepo, "meeting.delete"), meetingHandler.Delete)

				// Lifecycle
				meetings.POST("/:id/start", middleware.RequirePermission(roleRepo, "meeting.complete"), meetingHandler.StartMeeting)
				meetings.PUT("/:id/complete", middleware.RequirePermission(roleRepo, "meeting.complete"), meetingHandler.CompleteMeeting)
				meetings.POST("/:id/cancel", middleware.RequirePermission(roleRepo, "meeting.complete"), meetingHandler.CancelMeeting)

				// Participants
				meetings.GET("/:id/participants", middleware.RequirePermission(roleRepo, "meeting.view"), meetingHandler.GetParticipants)
				meetings.POST("/:id/participants", middleware.RequirePermission(roleRepo, "meeting.manage-participants"), meetingHandler.AddParticipant)
				meetings.DELETE("/:id/participants/:participantId", middleware.RequirePermission(roleRepo, "meeting.manage-participants"), meetingHandler.RemoveParticipant)
				meetings.PUT("/:id/participants/:participantId/attendance", middleware.RequirePermission(roleRepo, "meeting.mark-attendance"), meetingHandler.UpdateAttendance)

				// Action Items
				meetings.GET("/:id/action-items", middleware.RequirePermission(roleRepo, "meeting.view"), meetingHandler.GetActionItems)
				meetings.POST("/:id/action-items", middleware.RequirePermission(roleRepo, "meeting.edit"), meetingHandler.CreateActionItem)
				meetings.PUT("/:id/action-items/:itemId", middleware.RequirePermission(roleRepo, "meeting.edit"), meetingHandler.UpdateActionItem)
				meetings.DELETE("/:id/action-items/:itemId", middleware.RequirePermission(roleRepo, "meeting.edit"), meetingHandler.DeleteActionItem)

				// Docs
				meetings.GET("/:id/generate-memo", middleware.RequirePermission(roleRepo, "meeting.generate-documents"), meetingHandler.GenerateMemo)
				meetings.GET("/:id/generate-attendance", middleware.RequirePermission(roleRepo, "meeting.generate-documents"), meetingHandler.GenerateAttendance)
				meetings.GET("/:id/generate-invitation", middleware.RequirePermission(roleRepo, "meeting.generate-documents"), meetingHandler.GenerateInvitation)

				// Features
				meetings.POST("/:id/check-in", meetingHandler.CheckIn)
				meetings.POST("/check-in-by-token", meetingHandler.CheckInByToken)
				meetings.PUT("/:id/memo", middleware.RequirePermission(roleRepo, "meeting.complete"), meetingHandler.UpdateMemo)
				meetings.POST("/:id/generate-checkin-token", middleware.RequirePermission(roleRepo, "meeting.mark-attendance"), meetingHandler.GenerateCheckinToken)
			}

			// Settings
			settings := protected.Group("/settings")
			{
				settings.PUT("", middleware.RequirePermission(roleRepo, "settings.edit"), settingHandler.Update)
				settings.POST("/upload-logo", middleware.RequirePermission(roleRepo, "settings.edit"), settingHandler.UploadLogo)
				settings.POST("/upload-icon", middleware.RequirePermission(roleRepo, "settings.edit"), settingHandler.UploadIcon)
			}

			// KPI Management
			kpi := protected.Group("/kpi")
			{
				// Categories
				kpi.GET("/categories", kpiHandler.GetAllCategories)
				kpi.GET("/categories/:id", kpiHandler.GetCategoryByID)
				kpi.POST("/categories", middleware.RequirePermission(roleRepo, "kpi.create"), kpiHandler.CreateCategory)
				kpi.PUT("/categories/:id", middleware.RequirePermission(roleRepo, "kpi.edit"), kpiHandler.UpdateCategory)
				kpi.DELETE("/categories/:id", middleware.RequirePermission(roleRepo, "kpi.delete"), kpiHandler.DeleteCategory)

				// Templates
				kpi.GET("/templates", kpiHandler.GetAllTemplates)
				kpi.GET("/templates/:id", kpiHandler.GetTemplateByID)
				kpi.POST("/templates", middleware.RequirePermission(roleRepo, "kpi.create"), kpiHandler.CreateTemplate)
				kpi.PUT("/templates/:id", middleware.RequirePermission(roleRepo, "kpi.edit"), kpiHandler.UpdateTemplate)
				kpi.DELETE("/templates/:id", middleware.RequirePermission(roleRepo, "kpi.delete"), kpiHandler.DeleteTemplate)
			}

			// Trainings (Master Data Program Training)
			trainings := protected.Group("/trainings")
			{
				trainings.GET("", middleware.RequirePermission(roleRepo, "training.view"), trainingHandler.GetAllTrainings)
				trainings.GET("/:id", middleware.RequirePermission(roleRepo, "training.view"), trainingHandler.GetTrainingByID)
				trainings.POST("", middleware.RequirePermission(roleRepo, "training.create"), trainingHandler.CreateTraining)
				trainings.PUT("/:id", middleware.RequirePermission(roleRepo, "training.edit"), trainingHandler.UpdateTraining)
				trainings.DELETE("/:id", middleware.RequirePermission(roleRepo, "training.delete"), trainingHandler.DeleteTraining)
			}

			// Employee Trainings (Peserta Training)
			employeeTrainings := protected.Group("/employee-trainings")
			{
				employeeTrainings.GET("", middleware.RequirePermission(roleRepo, "employee_training.view"), trainingHandler.GetAllEmployeeTrainings)
				employeeTrainings.GET("/:id", middleware.RequirePermission(roleRepo, "employee_training.view"), trainingHandler.GetEmployeeTrainingByID)
				employeeTrainings.POST("", middleware.RequirePermission(roleRepo, "employee_training.create"), trainingHandler.CreateEmployeeTraining)
				employeeTrainings.PUT("/:id", middleware.RequirePermission(roleRepo, "employee_training.edit"), trainingHandler.UpdateEmployeeTraining)
				employeeTrainings.DELETE("/:id", middleware.RequirePermission(roleRepo, "employee_training.delete"), trainingHandler.DeleteEmployeeTraining)
			}

			// Performance Periods (Periode Penilaian)
			performancePeriods := protected.Group("/performance-periods")
			{
				performancePeriods.GET("", middleware.RequireAnyPermission(roleRepo, "performance_period.view", "performance_review.view", "performance_review.create", "performance_review.edit"), performanceHandler.GetAllPeriods)
				performancePeriods.GET("/:id", middleware.RequireAnyPermission(roleRepo, "performance_period.view", "performance_review.view", "performance_review.create", "performance_review.edit"), performanceHandler.GetPeriodByID)
				performancePeriods.POST("", middleware.RequirePermission(roleRepo, "performance_period.create"), performanceHandler.CreatePeriod)
				performancePeriods.PUT("/:id", middleware.RequirePermission(roleRepo, "performance_period.edit"), performanceHandler.UpdatePeriod)
				performancePeriods.DELETE("/:id", middleware.RequirePermission(roleRepo, "performance_period.delete"), performanceHandler.DeletePeriod)
			}

			// Performance Reviews (Penilaian Kinerja)
			performanceReviews := protected.Group("/performance-reviews")
			{
				performanceReviews.GET("", middleware.RequirePermission(roleRepo, "performance_review.view"), performanceHandler.GetAllReviews)
				performanceReviews.GET("/:id", middleware.RequirePermission(roleRepo, "performance_review.view"), performanceHandler.GetReviewByID)
				performanceReviews.POST("", middleware.RequirePermission(roleRepo, "performance_review.create"), performanceHandler.CreateReview)
				performanceReviews.PUT("/:id", middleware.RequirePermission(roleRepo, "performance_review.edit"), performanceHandler.UpdateReview)
				performanceReviews.DELETE("/:id", middleware.RequirePermission(roleRepo, "performance_review.delete"), performanceHandler.DeleteReview)
				performanceReviews.POST("/:id/self-review", middleware.RequirePermission(roleRepo, "performance_review.self_review"), performanceHandler.SubmitSelfReview)
				performanceReviews.POST("/:id/manager-review", middleware.RequirePermission(roleRepo, "performance_review.manager_review"), performanceHandler.SubmitManagerReview)
				performanceReviews.POST("/:id/complete", middleware.RequirePermission(roleRepo, "performance_review.complete"), performanceHandler.CompleteReview)
			}

			// 360 Feedback Sessions
			feedback360 := protected.Group("/feedback360")
			{
				feedback360.GET("", middleware.RequirePermission(roleRepo, "feedback_360.view"), performanceHandler.GetAllFeedback360Sessions)
				feedback360.GET("/:id", middleware.RequirePermission(roleRepo, "feedback_360.view"), performanceHandler.GetFeedback360SessionByID)
				feedback360.POST("", middleware.RequirePermission(roleRepo, "feedback_360.create"), performanceHandler.CreateFeedback360Session)
				feedback360.PUT("/:id", middleware.RequirePermission(roleRepo, "feedback_360.edit"), performanceHandler.UpdateFeedback360Session)
				feedback360.DELETE("/:id", middleware.RequirePermission(roleRepo, "feedback_360.delete"), performanceHandler.DeleteFeedback360Session)
			}

			// Calibration Sessions
			calibration := protected.Group("/calibration")
			{
				calibration.GET("", middleware.RequirePermission(roleRepo, "calibration.view"), performanceHandler.GetAllCalibrationSessions)
				calibration.GET("/:id", middleware.RequirePermission(roleRepo, "calibration.view"), performanceHandler.GetCalibrationSessionByID)
				calibration.POST("", middleware.RequirePermission(roleRepo, "calibration.create"), performanceHandler.CreateCalibrationSession)
				calibration.PUT("/:id", middleware.RequirePermission(roleRepo, "calibration.edit"), performanceHandler.UpdateCalibrationSession)
				calibration.DELETE("/:id", middleware.RequirePermission(roleRepo, "calibration.delete"), performanceHandler.DeleteCalibrationSession)
			}

			// 1. Approval Center & Notifications
			protected.GET("/approvals/inbox", approvalNotificationHandler.GetApprovalInbox)
			protected.POST("/notifications/:id/read", approvalNotificationHandler.MarkNotificationRead)
			protected.POST("/notifications/read-all", approvalNotificationHandler.MarkAllNotificationsRead)

			// 2. Leave Balances (Saldo Cuti Tahunan)
			leaveBalances := protected.Group("/leave-balances")
			{
				leaveBalances.GET("", middleware.RequirePermission(roleRepo, "leave_balance.view"), leaveBalanceHandler.GetAll)
				leaveBalances.PUT("/:id", middleware.RequirePermission(roleRepo, "leave_balance.edit"), leaveBalanceHandler.Update)
				leaveBalances.POST("/reset-year", middleware.RequirePermission(roleRepo, "leave_balance.edit"), leaveBalanceHandler.InitializeYear)
			}

			// 3. Overtime Requests & Attendance Corrections
			overtimes := protected.Group("/overtime-requests")
			{
				overtimes.GET("", middleware.RequirePermission(roleRepo, "overtime.view"), overtimeCorrectionHandler.GetAllOvertimes)
				overtimes.GET("/:id", middleware.RequirePermission(roleRepo, "overtime.view"), overtimeCorrectionHandler.GetOvertimeByID)
				overtimes.POST("", middleware.RequirePermission(roleRepo, "overtime.create"), overtimeCorrectionHandler.CreateOvertime)
				overtimes.PUT("/:id", middleware.RequirePermission(roleRepo, "overtime.edit"), overtimeCorrectionHandler.UpdateOvertime)
				overtimes.POST("/:id/review", middleware.RequirePermission(roleRepo, "overtime.approve"), overtimeCorrectionHandler.ReviewOvertime)
			}
			corrections := protected.Group("/attendance-corrections")
			{
				corrections.GET("", middleware.RequirePermission(roleRepo, "attendance_correction.view"), overtimeCorrectionHandler.GetAllCorrections)
				corrections.GET("/:id", middleware.RequirePermission(roleRepo, "attendance_correction.view"), overtimeCorrectionHandler.GetCorrectionByID)
				corrections.POST("", middleware.RequirePermission(roleRepo, "attendance_correction.create"), overtimeCorrectionHandler.CreateCorrection)
				corrections.PUT("/:id", middleware.RequirePermission(roleRepo, "attendance_correction.edit"), overtimeCorrectionHandler.UpdateCorrection)
				corrections.POST("/:id/review", middleware.RequirePermission(roleRepo, "attendance_correction.approve"), overtimeCorrectionHandler.ReviewCorrection)
			}

			// 4. Employee Credentials (STR, SIP, SIK, Kontrak)
			credentials := protected.Group("/employee-credentials")
			{
				credentials.GET("", middleware.RequirePermission(roleRepo, "credential.view"), credentialHandler.GetAll)
				credentials.GET("/:id", middleware.RequirePermission(roleRepo, "credential.view"), credentialHandler.GetByID)
				credentials.POST("", middleware.RequirePermission(roleRepo, "credential.create"), credentialHandler.Create)
				credentials.PUT("/:id", middleware.RequirePermission(roleRepo, "credential.edit"), credentialHandler.Update)
				credentials.DELETE("/:id", middleware.RequirePermission(roleRepo, "credential.delete"), credentialHandler.Delete)
			}

			// 5. Document Repository (SOP, SK, Akreditasi)
			docRepo := protected.Group("/document-repository")
			{
				docRepo.GET("", middleware.RequirePermission(roleRepo, "document_repository.view"), documentRepositoryHandler.GetAll)
				docRepo.GET("/:id", middleware.RequirePermission(roleRepo, "document_repository.view"), documentRepositoryHandler.GetByID)
				docRepo.POST("", middleware.RequirePermission(roleRepo, "document_repository.create"), documentRepositoryHandler.Create)
				docRepo.PUT("/:id", middleware.RequirePermission(roleRepo, "document_repository.edit"), documentRepositoryHandler.Update)
				docRepo.DELETE("/:id", middleware.RequirePermission(roleRepo, "document_repository.delete"), documentRepositoryHandler.Delete)
			}

			// 6. Audit Logs
			protected.GET("/audit-logs", middleware.RequirePermission(roleRepo, "audit_log.view"), auditLogHandler.GetAll)

			// 7. Payroll Lite
			payroll := protected.Group("/payroll")
			{
				payroll.GET("/columns", middleware.RequirePermission(roleRepo, "payroll.view"), payrollHandler.GetColumns)
				payroll.POST("/columns", middleware.RequirePermission(roleRepo, "payroll.edit"), payrollHandler.CreateColumn)
				payroll.DELETE("/columns/:id", middleware.RequirePermission(roleRepo, "payroll.edit"), payrollHandler.DeleteColumn)
				payroll.GET("/periods", middleware.RequirePermission(roleRepo, "payroll.view"), payrollHandler.GetPeriods)
				payroll.POST("/periods", middleware.RequirePermission(roleRepo, "payroll.create"), payrollHandler.CreatePeriod)
				payroll.GET("/periods/:id/items", middleware.RequirePermission(roleRepo, "payroll.view"), payrollHandler.GetPeriodItems)
				payroll.PUT("/periods/:id/status", middleware.RequirePermission(roleRepo, "payroll.finalize"), payrollHandler.UpdatePeriodStatus)
				payroll.GET("/items/:id", middleware.RequirePermission(roleRepo, "payroll.view"), payrollHandler.GetItemByID)
				payroll.PUT("/items/:id", middleware.RequirePermission(roleRepo, "payroll.edit"), payrollHandler.UpdateItem)
				payroll.DELETE("/items/:id", middleware.RequirePermission(roleRepo, "payroll.edit"), payrollHandler.DeleteItem)
			}

			// 8. Kiosk QR Attendance (Tanpa GPS) & Scoped Dashboard Summaries
			protected.GET("/hr/dashboard-summary", kioskAttendanceHandler.GetHRDashboardSummary)
			protected.GET("/admin/dashboard-summary", kioskAttendanceHandler.GetAdminDashboardSummary)
			protected.GET("/attendances/kiosk-token", middleware.RequireAnyPermission(roleRepo, "attendance.kiosk_display", "attendance.view"), kioskAttendanceHandler.GetKioskToken)
			protected.POST("/attendances/kiosk-checkin", kioskAttendanceHandler.KioskCheckInOut)
		}
	}

	return r
}
