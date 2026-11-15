package repository

import (
	"backend/models"
	"context"
	"database/sql"
	"strconv"

	"github.com/jmoiron/sqlx"
)

type DispositionRepository struct {
	db *sqlx.DB
}

func NewDispositionRepository(db *sqlx.DB) *DispositionRepository {
	return &DispositionRepository{db: db}
}

type DispositionLetterItem struct {
	models.Disposition
	FromUserName string                       `db:"from_user_name" json:"from_user_name"`
	ToUserName   string                       `db:"to_user_name" json:"to_user_name"`
	FollowUps    []models.DispositionFollowUp `db:"-" json:"follow_ups"`
}

func (r *DispositionRepository) GetByLetterID(ctx context.Context, letterID int64) ([]DispositionLetterItem, error) {
	var dispositions []DispositionLetterItem
	query := `
		SELECT d.*, fu.name AS from_user_name, tu.name AS to_user_name
		FROM dispositions d
		JOIN users fu ON d.from_user_id = fu.id
		JOIN users tu ON d.to_user_id = tu.id
		WHERE d.incoming_letter_id = $1 AND d.deleted_at IS NULL
		ORDER BY d.created_at ASC
	`
	if err := r.db.SelectContext(ctx, &dispositions, query, letterID); err != nil {
		return nil, err
	}

	var followUps []models.DispositionFollowUp
	fQuery := `
		SELECT 
			df.*,
			u.name AS creator_name,
			m.meeting_number AS meeting_number,
			m.title AS meeting_title
		FROM disposition_follow_ups df
		JOIN dispositions d ON df.disposition_id = d.id
		JOIN users u ON df.created_by = u.id
		LEFT JOIN meetings m ON df.meeting_id = m.id
		WHERE d.incoming_letter_id = $1 AND d.deleted_at IS NULL AND df.deleted_at IS NULL
		ORDER BY df.follow_up_date ASC, df.created_at ASC
	`
	if err := r.db.SelectContext(ctx, &followUps, fQuery, letterID); err == nil {
		fuMap := make(map[int64][]models.DispositionFollowUp)
		for _, fu := range followUps {
			fuMap[fu.DispositionID] = append(fuMap[fu.DispositionID], fu)
		}
		for i := range dispositions {
			if list, ok := fuMap[dispositions[i].ID]; ok {
				dispositions[i].FollowUps = list
			} else {
				dispositions[i].FollowUps = []models.DispositionFollowUp{}
			}
		}
	}

	return dispositions, nil
}

func (r *DispositionRepository) Create(ctx context.Context, disposition *models.Disposition) error {
	query := `
		INSERT INTO dispositions (
			incoming_letter_id, parent_disposition_id, from_user_id, to_user_id, instruction, notes, priority, deadline, status, created_at, updated_at
		) VALUES (
			:incoming_letter_id, :parent_disposition_id, :from_user_id, :to_user_id, :instruction, :notes, :priority, :deadline, :status, NOW(), NOW()
		) RETURNING id, created_at, updated_at
	`
	stmt, err := r.db.PrepareNamedContext(ctx, query)
	if err != nil {
		return err
	}
	defer stmt.Close()

	return stmt.GetContext(ctx, disposition, disposition)
}

func (r *DispositionRepository) UpdateStatus(ctx context.Context, id int64, status string) error {
	query := `UPDATE dispositions SET status = $1, updated_at = NOW()`

	if status == "read" {
		query += `, read_at = COALESCE(read_at, NOW())`
	} else if status == "completed" {
		query += `, completed_at = NOW()`
	}

	query += ` WHERE id = $2`

	_, err := r.db.ExecContext(ctx, query, status, id)
	return err
}

func (r *DispositionRepository) GetByID(ctx context.Context, id int64) (*models.Disposition, error) {
	var disposition models.Disposition
	query := `SELECT * FROM dispositions WHERE id = $1 AND deleted_at IS NULL`
	err := r.db.GetContext(ctx, &disposition, query, id)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &disposition, nil
}

func (r *DispositionRepository) GetDetailByID(ctx context.Context, id int64) (*models.DispositionDetail, error) {
	var detail models.DispositionDetail
	query := `
		SELECT 
			d.*,
			fu.name AS from_user_name,
			tu.name AS to_user_name,
			il.incoming_number AS incoming_number,
			il.original_number AS original_number,
			il.subject AS incoming_subject,
			il.sender AS incoming_sender,
			il.received_date AS incoming_received_date,
			il.classification AS incoming_classification,
			il.file_path AS incoming_file_path
		FROM dispositions d
		JOIN users fu ON d.from_user_id = fu.id
		JOIN users tu ON d.to_user_id = tu.id
		JOIN incoming_letters il ON d.incoming_letter_id = il.id
		WHERE d.id = $1 AND d.deleted_at IS NULL
	`
	err := r.db.GetContext(ctx, &detail, query, id)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}

	if detail.ParentDispositionID != nil {
		var parent models.DispositionParentSummary
		pQuery := `
			SELECT d.id, fu.name AS from_user_name, tu.name AS to_user_name, d.instruction, d.priority
			FROM dispositions d
			JOIN users fu ON d.from_user_id = fu.id
			JOIN users tu ON d.to_user_id = tu.id
			WHERE d.id = $1 AND d.deleted_at IS NULL
		`
		if err := r.db.GetContext(ctx, &parent, pQuery, *detail.ParentDispositionID); err == nil {
			detail.ParentDisposition = &parent
		}
	}

	var children []models.DispositionChildSummary
	cQuery := `
		SELECT d.id, d.to_user_id, tu.name AS to_user_name, d.instruction, d.priority, d.status, d.created_at
		FROM dispositions d
		JOIN users tu ON d.to_user_id = tu.id
		WHERE d.parent_disposition_id = $1 AND d.deleted_at IS NULL
		ORDER BY d.created_at ASC
	`
	if err := r.db.SelectContext(ctx, &children, cQuery, id); err == nil {
		detail.ChildDispositions = children
	}
	if detail.ChildDispositions == nil {
		detail.ChildDispositions = []models.DispositionChildSummary{}
	}

	var followUps []models.DispositionFollowUp
	fQuery := `
		SELECT 
			df.*,
			u.name AS creator_name,
			m.meeting_number AS meeting_number,
			m.title AS meeting_title
		FROM disposition_follow_ups df
		JOIN users u ON df.created_by = u.id
		LEFT JOIN meetings m ON df.meeting_id = m.id
		WHERE df.disposition_id = $1 AND df.deleted_at IS NULL
		ORDER BY df.follow_up_date DESC, df.created_at DESC
	`
	if err := r.db.SelectContext(ctx, &followUps, fQuery, id); err == nil {
		detail.FollowUps = followUps
	}
	if detail.FollowUps == nil {
		detail.FollowUps = []models.DispositionFollowUp{}
	}

	return &detail, nil
}

func (r *DispositionRepository) CountFollowUps(ctx context.Context, dispositionID int64) (int, error) {
	var count int
	err := r.db.GetContext(ctx, &count, `SELECT COUNT(*) FROM disposition_follow_ups WHERE disposition_id = $1 AND deleted_at IS NULL`, dispositionID)
	return count, err
}

func (r *DispositionRepository) CountChildren(ctx context.Context, dispositionID int64) (int, error) {
	var count int
	err := r.db.GetContext(ctx, &count, `SELECT COUNT(*) FROM dispositions WHERE parent_disposition_id = $1 AND deleted_at IS NULL`, dispositionID)
	return count, err
}

func (r *DispositionRepository) CreateFollowUp(ctx context.Context, followUp *models.DispositionFollowUp) error {
	query := `
		INSERT INTO disposition_follow_ups (
			disposition_id, follow_up_date, follow_up_type, description, file_path, outgoing_letter_id, meeting_id, status, created_by, created_at, updated_at
		) VALUES (
			:disposition_id, :follow_up_date, :follow_up_type, :description, :file_path, :outgoing_letter_id, :meeting_id, :status, :created_by, NOW(), NOW()
		) RETURNING id, created_at, updated_at
	`
	stmt, err := r.db.PrepareNamedContext(ctx, query)
	if err != nil {
		return err
	}
	defer stmt.Close()

	return stmt.GetContext(ctx, followUp, followUp)
}

func (r *DispositionRepository) Delete(ctx context.Context, id int64) error {
	_, err := r.db.ExecContext(ctx, `UPDATE dispositions SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1`, id)
	return err
}

func (r *DispositionRepository) GetMyDispositions(ctx context.Context, userID int64, limit, offset int, status, priority string) ([]models.DispositionWithDetails, int, error) {
	var dispositions []models.DispositionWithDetails
	var total int

	query := `
		SELECT 
			d.*,
			u.name AS from_user_name,
			tu.name AS to_user_name,
			il.incoming_number AS incoming_number,
			il.subject AS incoming_subject,
			il.sender AS incoming_sender,
			il.received_date AS incoming_received_date,
			il.classification AS incoming_classification,
			(SELECT COUNT(*) FROM dispositions cd WHERE cd.parent_disposition_id = d.id AND cd.deleted_at IS NULL) AS child_count
		FROM dispositions d
		JOIN users u ON d.from_user_id = u.id
		JOIN users tu ON d.to_user_id = tu.id
		JOIN incoming_letters il ON d.incoming_letter_id = il.id
		WHERE d.to_user_id = $1 AND d.deleted_at IS NULL
	`
	countQuery := `SELECT COUNT(*) FROM dispositions d WHERE d.to_user_id = $1 AND d.deleted_at IS NULL`

	var args []interface{}
	args = append(args, userID)
	argID := 2

	if status != "" {
		query += " AND d.status = $" + strconv.Itoa(argID)
		countQuery += " AND d.status = $" + strconv.Itoa(argID)
		args = append(args, status)
		argID++
	}

	if priority != "" {
		query += " AND d.priority = $" + strconv.Itoa(argID)
		countQuery += " AND d.priority = $" + strconv.Itoa(argID)
		args = append(args, priority)
		argID++
	}

	err := r.db.GetContext(ctx, &total, countQuery, args...)
	if err != nil {
		return nil, 0, err
	}

	query += " ORDER BY d.created_at DESC LIMIT $" + strconv.Itoa(argID) + " OFFSET $" + strconv.Itoa(argID+1)
	args = append(args, limit, offset)

	err = r.db.SelectContext(ctx, &dispositions, query, args...)
	if err != nil {
		return nil, 0, err
	}

	return dispositions, total, nil
}
