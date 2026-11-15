package models

import (
	"time"
)

type Disposition struct {
	ID                  int64      `db:"id" json:"id"`
	IncomingLetterID    int64      `db:"incoming_letter_id" json:"incoming_letter_id"`
	ParentDispositionID *int64     `db:"parent_disposition_id" json:"parent_disposition_id"`
	FromUserID          int64      `db:"from_user_id" json:"from_user_id"`
	ToUserID            int64      `db:"to_user_id" json:"to_user_id"`
	Instruction         string     `db:"instruction" json:"instruction"`
	Notes               *string    `db:"notes" json:"notes"`
	Priority            string     `db:"priority" json:"priority"`
	Deadline            *time.Time `db:"deadline" json:"deadline"`
	Status              string     `db:"status" json:"status"`
	ReadAt              *time.Time `db:"read_at" json:"read_at"`
	CompletedAt         *time.Time `db:"completed_at" json:"completed_at"`
	CreatedAt           time.Time  `db:"created_at" json:"created_at"`
	UpdatedAt           time.Time  `db:"updated_at" json:"updated_at"`
	DeletedAt           *time.Time `db:"deleted_at" json:"deleted_at,omitempty"`
}

type DispositionWithDetails struct {
	Disposition
	FromUserName           string    `db:"from_user_name" json:"from_user_name"`
	ToUserName             string    `db:"to_user_name" json:"to_user_name,omitempty"`
	IncomingNumber         string    `db:"incoming_number" json:"incoming_number"`
	IncomingSubject        string    `db:"incoming_subject" json:"incoming_subject"`
	IncomingSender         string    `db:"incoming_sender" json:"incoming_sender"`
	IncomingReceivedDate   time.Time `db:"incoming_received_date" json:"incoming_received_date"`
	IncomingClassification string    `db:"incoming_classification" json:"incoming_classification"`
	ChildCount             int       `db:"child_count" json:"child_count"`
}

type DispositionChildSummary struct {
	ID          int64     `db:"id" json:"id"`
	ToUserID    int64     `db:"to_user_id" json:"to_user_id"`
	ToUserName  string    `db:"to_user_name" json:"to_user_name"`
	Instruction string    `db:"instruction" json:"instruction"`
	Priority    string    `db:"priority" json:"priority"`
	Status      string    `db:"status" json:"status"`
	CreatedAt   time.Time `db:"created_at" json:"created_at"`
}

type DispositionParentSummary struct {
	ID           int64  `db:"id" json:"id"`
	FromUserName string `db:"from_user_name" json:"from_user_name"`
	ToUserName   string `db:"to_user_name" json:"to_user_name"`
	Instruction  string `db:"instruction" json:"instruction"`
	Priority     string `db:"priority" json:"priority"`
}

type DispositionFollowUp struct {
	ID               int64      `db:"id" json:"id"`
	DispositionID    int64      `db:"disposition_id" json:"disposition_id"`
	FollowUpDate     time.Time  `db:"follow_up_date" json:"follow_up_date"`
	FollowUpType     string     `db:"follow_up_type" json:"follow_up_type"`
	Description      string     `db:"description" json:"description"`
	FilePath         *string    `db:"file_path" json:"file_path"`
	OutgoingLetterID *int64     `db:"outgoing_letter_id" json:"outgoing_letter_id"`
	MeetingID        *int64     `db:"meeting_id" json:"meeting_id"`
	Status           string     `db:"status" json:"status"`
	CreatedBy        int64      `db:"created_by" json:"created_by"`
	CreatorName      string     `db:"creator_name" json:"creator_name"`
	MeetingNumber    *string    `db:"meeting_number" json:"meeting_number,omitempty"`
	MeetingTitle     *string    `db:"meeting_title" json:"meeting_title,omitempty"`
	CreatedAt        time.Time  `db:"created_at" json:"created_at"`
	UpdatedAt        time.Time  `db:"updated_at" json:"updated_at"`
	DeletedAt        *time.Time `db:"deleted_at" json:"deleted_at,omitempty"`
}

type DispositionDetail struct {
	Disposition
	FromUserName           string                    `db:"from_user_name" json:"from_user_name"`
	ToUserName             string                    `db:"to_user_name" json:"to_user_name"`
	IncomingNumber         string                    `db:"incoming_number" json:"incoming_number"`
	OriginalNumber         string                    `db:"original_number" json:"original_number"`
	IncomingSubject        string                    `db:"incoming_subject" json:"incoming_subject"`
	IncomingSender         string                    `db:"incoming_sender" json:"incoming_sender"`
	IncomingReceivedDate   time.Time                 `db:"incoming_received_date" json:"incoming_received_date"`
	IncomingClassification string                    `db:"incoming_classification" json:"incoming_classification"`
	IncomingFilePath       *string                   `db:"incoming_file_path" json:"incoming_file_path"`
	ParentDisposition      *DispositionParentSummary `db:"-" json:"parent_disposition"`
	ChildDispositions      []DispositionChildSummary `db:"-" json:"child_dispositions"`
	FollowUps              []DispositionFollowUp     `db:"-" json:"follow_ups"`
}
