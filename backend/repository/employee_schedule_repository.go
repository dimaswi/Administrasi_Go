package repository

import (
	"backend/models"

	"github.com/jmoiron/sqlx"
)

type EmployeeScheduleRepository struct {
	db *sqlx.DB
}

func NewEmployeeScheduleRepository(db *sqlx.DB) *EmployeeScheduleRepository {
	return &EmployeeScheduleRepository{db: db}
}

const employeeScheduleSelectCols = `
	es.id,
	es.employee_id AS user_id,
	COALESCE(es.effective_date::text, '') AS start_date,
	es.end_date::text AS end_date,
	es.monday_shift_id, es.tuesday_shift_id, es.wednesday_shift_id,
	es.thursday_shift_id, es.friday_shift_id, es.saturday_shift_id, es.sunday_shift_id,
	COALESCE(es.created_at, CURRENT_TIMESTAMP) AS created_at,
	COALESCE(es.updated_at, CURRENT_TIMESTAMP) AS updated_at
`

func (r *EmployeeScheduleRepository) GetAll() ([]models.EmployeeSchedule, error) {
	schedules := []models.EmployeeSchedule{}
	err := r.db.Select(&schedules, "SELECT "+employeeScheduleSelectCols+" FROM employee_schedules es ORDER BY es.effective_date DESC")
	return schedules, err
}

func (r *EmployeeScheduleRepository) GetByUserID(userID int) ([]models.EmployeeSchedule, error) {
	schedules := []models.EmployeeSchedule{}
	query := `
		SELECT ` + employeeScheduleSelectCols + `
		FROM employee_schedules es
		LEFT JOIN employees e ON e.id = es.employee_id
		WHERE es.employee_id = $1 OR e.user_id = $1
		ORDER BY es.effective_date DESC
	`
	err := r.db.Select(&schedules, query, userID)
	return schedules, err
}

func (r *EmployeeScheduleRepository) Create(schedule *models.EmployeeSchedule) error {
	// Resolve employee_id if schedule.UserID actually refers to users.id
	empID := schedule.UserID
	var resolvedID int
	if err := r.db.Get(&resolvedID, `SELECT id FROM employees WHERE id = $1 OR user_id = $1 ORDER BY (id = $1) DESC LIMIT 1`, schedule.UserID); err == nil && resolvedID > 0 {
		empID = resolvedID
	}
	schedule.UserID = empID

	query := `
		INSERT INTO employee_schedules (
			employee_id, effective_date, end_date, monday_shift_id, tuesday_shift_id, wednesday_shift_id,
			thursday_shift_id, friday_shift_id, saturday_shift_id, sunday_shift_id, created_at, updated_at
		) VALUES (
			:user_id, :start_date, :end_date, :monday_shift_id, :tuesday_shift_id, :wednesday_shift_id,
			:thursday_shift_id, :friday_shift_id, :saturday_shift_id, :sunday_shift_id, :created_at, :updated_at
		) RETURNING id
	`
	rows, err := r.db.NamedQuery(query, schedule)
	if err != nil {
		return err
	}
	defer rows.Close()

	if rows.Next() {
		rows.Scan(&schedule.ID)
	}
	return nil
}
