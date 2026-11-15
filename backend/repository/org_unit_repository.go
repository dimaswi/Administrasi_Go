package repository

import (
	"backend/models"
	"math"
	"strconv"
	"strings"

	"github.com/jmoiron/sqlx"
)

type OrgUnitRepository struct {
	db *sqlx.DB
}

func NewOrgUnitRepository(db *sqlx.DB) *OrgUnitRepository {
	return &OrgUnitRepository{db: db}
}

func (r *OrgUnitRepository) GetAll(page int, perPage int, search string, level string) (models.PaginatedResponse, error) {
	units := []models.OrganizationUnit{}
	
	offset := (page - 1) * perPage
	
	query := "SELECT * FROM organization_units WHERE 1=1"
	countQuery := "SELECT COUNT(*) FROM organization_units WHERE 1=1"
	
	args := []interface{}{}
	argId := 1

	if search != "" {
		query += " AND (name ILIKE $" + strconv.Itoa(argId) + " OR code ILIKE $" + strconv.Itoa(argId) + ")"
		countQuery += " AND (name ILIKE $" + strconv.Itoa(argId) + " OR code ILIKE $" + strconv.Itoa(argId) + ")"
		args = append(args, "%"+search+"%")
		argId++
	}

	if level != "" {
		query += " AND level = $" + strconv.Itoa(argId)
		countQuery += " AND level = $" + strconv.Itoa(argId)
		args = append(args, level)
		argId++
	}

	// Get Total
	var total int
	err := r.db.Get(&total, countQuery, args...)
	if err != nil {
		return models.PaginatedResponse{}, err
	}

	// Add ordering and pagination
	query += " ORDER BY level, name LIMIT $" + strconv.Itoa(argId) + " OFFSET $" + strconv.Itoa(argId+1)
	args = append(args, perPage, offset)

	err = r.db.Select(&units, query, args...)
	if err != nil {
		return models.PaginatedResponse{}, err
	}

	if units == nil {
		units = []models.OrganizationUnit{}
	}

	lastPage := int(math.Ceil(float64(total) / float64(perPage)))
	if lastPage == 0 {
		lastPage = 1
	}

	from := offset + 1
	if total == 0 {
		from = 0
	}
	to := offset + len(units)

	return models.PaginatedResponse{
		Data: units,
		PaginationMeta: models.PaginationMeta{
			CurrentPage: page,
			LastPage:    lastPage,
			PerPage:     perPage,
			Total:       total,
			From:        from,
			To:          to,
		},
	}, nil
}

func (r *OrgUnitRepository) GetByID(id int) (*models.OrganizationUnit, error) {
	var unit models.OrganizationUnit
	err := r.db.Get(&unit, "SELECT * FROM organization_units WHERE id = $1", id)
	return &unit, err
}

func (r *OrgUnitRepository) Create(unit *models.OrganizationUnit) error {
	if strings.TrimSpace(unit.Code) == "" {
		code, err := generateAutoCode(r.db, "organization_units", "UNIT")
		if err != nil {
			return err
		}
		unit.Code = code
	}
	query := `
		INSERT INTO organization_units (code, name, description, parent_id, level, head_id, is_active, created_at, updated_at)
		VALUES (:code, :name, :description, :parent_id, :level, :head_id, :is_active, :created_at, :updated_at)
		RETURNING id
	`
	rows, err := r.db.NamedQuery(query, unit)
	if err != nil {
		return err
	}
	defer rows.Close()

	if rows.Next() {
		rows.Scan(&unit.ID)
	}
	return nil
}

func (r *OrgUnitRepository) Update(unit *models.OrganizationUnit) error {
	query := `
		UPDATE organization_units
		SET code = :code, name = :name, description = :description, parent_id = :parent_id, 
		    level = :level, head_id = :head_id, is_active = :is_active, updated_at = :updated_at
		WHERE id = :id
	`
	_, err := r.db.NamedExec(query, unit)
	return err
}

func (r *OrgUnitRepository) Delete(id int) error {
	_, err := r.db.Exec("DELETE FROM organization_units WHERE id = $1", id)
	return err
}

type SupervisorInfo struct {
	UserID               int    `db:"user_id" json:"user_id"`
	EmployeeID           *int   `db:"employee_id" json:"employee_id"`
	Name                 string `db:"name" json:"name"`
	Position             string `db:"position" json:"position"`
	OrganizationUnitID   int    `db:"organization_unit_id" json:"organization_unit_id"`
	OrganizationUnitName string `db:"organization_unit_name" json:"organization_unit_name"`
}

// GetSupervisorByEmployeeID resolves an employee's direct supervisor from the organization unit hierarchy.
// For a regular employee, their supervisor is the head of their organization unit (or nearest ancestor unit with a head).
// For an organization unit head, their supervisor is the head of their parent organization unit (walking up until a different head is found).
func (r *OrgUnitRepository) GetSupervisorByEmployeeID(employeeID int) (*SupervisorInfo, error) {
	var emp struct {
		UserID             *int `db:"user_id"`
		OrganizationUnitID *int `db:"organization_unit_id"`
	}
	if err := r.db.Get(&emp, "SELECT user_id, organization_unit_id FROM employees WHERE id = $1", employeeID); err != nil {
		return nil, err
	}
	if emp.OrganizationUnitID == nil {
		return nil, nil
	}

	visited := make(map[int]bool)
	currentUnitID := emp.OrganizationUnitID

	for currentUnitID != nil {
		uid := *currentUnitID
		if visited[uid] {
			break
		}
		visited[uid] = true

		var unit struct {
			ID       int    `db:"id"`
			Name     string `db:"name"`
			ParentID *int   `db:"parent_id"`
			HeadID   *int   `db:"head_id"`
		}
		if err := r.db.Get(&unit, "SELECT id, name, parent_id, head_id FROM organization_units WHERE id = $1", uid); err != nil {
			return nil, err
		}

		if unit.HeadID != nil && (emp.UserID == nil || *unit.HeadID != *emp.UserID) {
			var info SupervisorInfo
			err := r.db.Get(&info, `
				SELECT
					u.id AS user_id,
					e.id AS employee_id,
					COALESCE(NULLIF(TRIM(CONCAT(e.first_name, ' ', COALESCE(e.last_name, ''))), ''), u.name) AS name,
					COALESCE(e.position, '') AS position
				FROM users u
				LEFT JOIN employees e ON e.user_id = u.id
				WHERE u.id = $1
				LIMIT 1
			`, *unit.HeadID)
			if err != nil {
				return nil, err
			}
			info.OrganizationUnitID = unit.ID
			info.OrganizationUnitName = unit.Name
			return &info, nil
		}

		currentUnitID = unit.ParentID
	}

	return nil, nil
}
