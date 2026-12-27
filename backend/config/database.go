package config

import (
	"fmt"
	"log"

	"github.com/jmoiron/sqlx"
	_ "github.com/lib/pq"
)

type DBConfig struct {
	Host     string
	Port     int
	User     string
	Password string
	DBName   string
	SSLMode  string
}

func ConnectDB(cfg DBConfig) *sqlx.DB {
	dsn := fmt.Sprintf("host=%s port=%d user=%s password=%s dbname=%s sslmode=%s",
		cfg.Host, cfg.Port, cfg.User, cfg.Password, cfg.DBName, cfg.SSLMode)

	db, err := sqlx.Connect("postgres", dsn)
	if err != nil {
		log.Fatalln("Failed to connect to database:", err)
	}

	// Auto Migrate Work Locations Table
	initSchema := `
	CREATE TABLE IF NOT EXISTS work_locations (
		id SERIAL PRIMARY KEY,
		name VARCHAR(255) NOT NULL,
		latitude DOUBLE PRECISION NOT NULL,
		longitude DOUBLE PRECISION NOT NULL,
		radius INT NOT NULL DEFAULT 100,
		address TEXT,
		is_active BOOLEAN NOT NULL DEFAULT TRUE,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		deleted_at TIMESTAMP NULL
	);

	INSERT INTO work_locations (name, latitude, longitude, radius, address, is_active)
	SELECT 'Kantor Utama Jakarta', -6.200000, 106.816666, 100, 'Jl. Jend. Sudirman No. 1, Jakarta', true
	WHERE NOT EXISTS (SELECT 1 FROM work_locations WHERE deleted_at IS NULL);

	INSERT INTO leave_types (code, name, description, default_quota, is_paid, requires_approval, allow_carry_over, max_carry_over_days, min_advance_days, max_consecutive_days, is_active, sort_order, color, created_at, updated_at)
	SELECT 'CT', 'Cuti Tahunan', 'Cuti tahunan reguler pegawai', 12, true, true, true, 6, 3, 12, true, 1, 'green', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
	WHERE NOT EXISTS (SELECT 1 FROM leave_types WHERE code = 'CT');

	INSERT INTO leave_types (code, name, description, default_quota, is_paid, requires_approval, allow_carry_over, max_carry_over_days, min_advance_days, max_consecutive_days, is_active, sort_order, color, created_at, updated_at)
	SELECT 'CS', 'Izin Sakit', 'Izin ketidakhadiran karena kondisi medis/sakit', 0, true, true, false, 0, 0, 14, true, 2, 'blue', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
	WHERE NOT EXISTS (SELECT 1 FROM leave_types WHERE code = 'CS');

	INSERT INTO leave_types (code, name, description, default_quota, is_paid, requires_approval, allow_carry_over, max_carry_over_days, min_advance_days, max_consecutive_days, is_active, sort_order, color, created_at, updated_at)
	SELECT 'IK', 'Izin Khusus / Alasan Penting', 'Izin untuk keperluan mendesak atau keluarga', 3, true, true, false, 0, 1, 3, true, 3, 'purple', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
	WHERE NOT EXISTS (SELECT 1 FROM leave_types WHERE code = 'IK');

	INSERT INTO leave_types (code, name, description, default_quota, is_paid, requires_approval, allow_carry_over, max_carry_over_days, min_advance_days, max_consecutive_days, is_active, sort_order, color, created_at, updated_at)
	SELECT 'CM', 'Cuti Melahirkan', 'Cuti melahirkan bagi karyawati', 90, true, true, false, 0, 30, 90, true, 4, 'pink', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
	WHERE NOT EXISTS (SELECT 1 FROM leave_types WHERE code = 'CM');

	INSERT INTO leave_types (code, name, description, default_quota, is_paid, requires_approval, allow_carry_over, max_carry_over_days, min_advance_days, max_consecutive_days, is_active, sort_order, color, created_at, updated_at)
	SELECT 'CN', 'Cuti Menikah', 'Cuti pernikahan karyawan', 3, true, true, false, 0, 7, 3, true, 5, 'cyan', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
	WHERE NOT EXISTS (SELECT 1 FROM leave_types WHERE code = 'CN');

	INSERT INTO leave_types (code, name, description, default_quota, is_paid, requires_approval, allow_carry_over, max_carry_over_days, min_advance_days, max_consecutive_days, is_active, sort_order, color, created_at, updated_at)
	SELECT 'CB', 'Cuti Bersama', 'Cuti bersama ketetapan pemerintah', 0, true, true, false, 0, 1, 5, true, 6, 'yellow', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
	WHERE NOT EXISTS (SELECT 1 FROM leave_types WHERE code = 'CB');

	INSERT INTO leave_types (code, name, description, default_quota, is_paid, requires_approval, allow_carry_over, max_carry_over_days, min_advance_days, max_consecutive_days, is_active, sort_order, color, created_at, updated_at)
	SELECT 'PC', 'Izin Pulang Cepat', 'Izin pulang lebih awal sebelum jam shift berakhir', 0, true, true, false, 0, 0, 1, true, 7, 'orange', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
	WHERE NOT EXISTS (SELECT 1 FROM leave_types WHERE code = 'PC');

	-- Migration for Multi-Shift Attendance support per day
	DO $$
	BEGIN
		IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attendances_employee_id_date_unique') THEN
			ALTER TABLE attendances DROP CONSTRAINT attendances_employee_id_date_unique;
		END IF;
		IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'attendances_emp_date_ws_unique') THEN
			CREATE UNIQUE INDEX attendances_emp_date_ws_unique ON attendances (employee_id, date, COALESCE(work_schedule_id, 0));
		END IF;
		IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'employee_educations' AND column_name = 'gpa') THEN
			ALTER TABLE employee_educations ALTER COLUMN gpa TYPE NUMERIC(6,2);
		END IF;
	END $$;

	CREATE TABLE IF NOT EXISTS trainings (
		id SERIAL PRIMARY KEY,
		code VARCHAR(50) NOT NULL UNIQUE,
		name VARCHAR(255) NOT NULL,
		description TEXT,
		type VARCHAR(50) NOT NULL,
		category VARCHAR(50),
		provider VARCHAR(255),
		duration_hours INT,
		cost NUMERIC(15,2),
		location VARCHAR(255),
		is_mandatory BOOLEAN NOT NULL DEFAULT FALSE,
		is_active BOOLEAN NOT NULL DEFAULT TRUE,
		objectives TEXT,
		prerequisites TEXT,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	);

	CREATE TABLE IF NOT EXISTS employee_trainings (
		id SERIAL PRIMARY KEY,
		employee_id INT NOT NULL,
		training_id INT NOT NULL,
		status VARCHAR(50) NOT NULL DEFAULT 'registered',
		start_date DATE,
		end_date DATE,
		completion_date DATE,
		score NUMERIC(5,2),
		grade VARCHAR(10),
		certificate_number VARCHAR(100),
		certificate_path VARCHAR(255),
		certificate_expiry DATE,
		feedback TEXT,
		rating INT,
		notes TEXT,
		approved_by INT,
		approved_at TIMESTAMP,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	);

	CREATE TABLE IF NOT EXISTS performance_periods (
		id SERIAL PRIMARY KEY,
		name VARCHAR(255) NOT NULL,
		type VARCHAR(50) NOT NULL,
		start_date DATE NOT NULL,
		end_date DATE NOT NULL,
		status VARCHAR(50) NOT NULL DEFAULT 'draft',
		description TEXT,
		is_current BOOLEAN NOT NULL DEFAULT FALSE,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	);

	CREATE TABLE IF NOT EXISTS performance_reviews (
		id SERIAL PRIMARY KEY,
		employee_id INT NOT NULL,
		period_id INT NOT NULL,
		reviewer_id INT,
		status VARCHAR(50) NOT NULL DEFAULT 'draft',
		self_score NUMERIC(5,2),
		manager_score NUMERIC(5,2),
		final_score NUMERIC(5,2),
		final_grade VARCHAR(10),
		employee_notes TEXT,
		manager_notes TEXT,
		strengths TEXT,
		improvements TEXT,
		development_plan TEXT,
		self_reviewed_at TIMESTAMP,
		manager_reviewed_at TIMESTAMP,
		completed_at TIMESTAMP,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	);

	CREATE TABLE IF NOT EXISTS feedback_360_sessions (
		id SERIAL PRIMARY KEY,
		period_id INT NOT NULL,
		name VARCHAR(255) NOT NULL,
		description TEXT,
		start_date DATE NOT NULL,
		end_date DATE NOT NULL,
		status VARCHAR(50) NOT NULL DEFAULT 'draft',
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	);

	CREATE TABLE IF NOT EXISTS feedback_360_participants (
		id SERIAL PRIMARY KEY,
		session_id INT NOT NULL,
		employee_id INT NOT NULL,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	);

	CREATE TABLE IF NOT EXISTS calibration_sessions (
		id SERIAL PRIMARY KEY,
		period_id INT NOT NULL,
		name VARCHAR(255) NOT NULL,
		description TEXT,
		date DATE NOT NULL,
		status VARCHAR(50) NOT NULL DEFAULT 'draft',
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	);

	CREATE TABLE IF NOT EXISTS calibration_reviews (
		id SERIAL PRIMARY KEY,
		session_id INT NOT NULL,
		review_id INT NOT NULL,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	);

	-- 1. Notifications
	CREATE TABLE IF NOT EXISTS notifications (
		id SERIAL PRIMARY KEY,
		user_id INT NOT NULL,
		title VARCHAR(255) NOT NULL,
		message TEXT,
		type VARCHAR(50) NOT NULL DEFAULT 'info',
		link VARCHAR(255),
		is_read BOOLEAN NOT NULL DEFAULT FALSE,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	);

	-- 2. Leave Balances
	CREATE TABLE IF NOT EXISTS leave_balances (
		id SERIAL PRIMARY KEY,
		employee_id INT NOT NULL,
		leave_type_id INT NOT NULL,
		year INT NOT NULL,
		quota INT NOT NULL DEFAULT 12,
		carry_over INT NOT NULL DEFAULT 0,
		used INT NOT NULL DEFAULT 0,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		UNIQUE (employee_id, leave_type_id, year)
	);

	-- 3. Overtime Requests & Attendance Corrections
	CREATE TABLE IF NOT EXISTS overtime_requests (
		id SERIAL PRIMARY KEY,
		employee_id INT NOT NULL,
		date DATE NOT NULL,
		start_time VARCHAR(10) NOT NULL,
		end_time VARCHAR(10) NOT NULL,
		duration_hours NUMERIC(5,2) NOT NULL DEFAULT 0,
		reason TEXT NOT NULL,
		status VARCHAR(30) NOT NULL DEFAULT 'pending',
		approved_by INT,
		approved_at TIMESTAMP,
		approval_notes TEXT,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	);

	CREATE TABLE IF NOT EXISTS attendance_corrections (
		id SERIAL PRIMARY KEY,
		employee_id INT NOT NULL,
		attendance_id INT,
		date DATE NOT NULL,
		correction_type VARCHAR(30) NOT NULL DEFAULT 'both',
		requested_clock_in VARCHAR(10),
		requested_clock_out VARCHAR(10),
		reason TEXT NOT NULL,
		status VARCHAR(30) NOT NULL DEFAULT 'pending',
		approved_by INT,
		approved_at TIMESTAMP,
		approval_notes TEXT,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	);

	-- 4. Employee Credentials (STR, SIP, SIK, Kontrak, Sertifikat)
	CREATE TABLE IF NOT EXISTS employee_license_credentials (
		id SERIAL PRIMARY KEY,
		employee_id INT NOT NULL,
		credential_type VARCHAR(50) NOT NULL,
		document_number VARCHAR(150) NOT NULL,
		issuer VARCHAR(255),
		issue_date DATE,
		expiry_date DATE,
		file_path VARCHAR(255),
		notes TEXT,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	);

	-- 5. Document Repository (SOP, SK, Akreditasi)
	CREATE TABLE IF NOT EXISTS document_repositories (
		id SERIAL PRIMARY KEY,
		document_number VARCHAR(100),
		title VARCHAR(255) NOT NULL,
		category VARCHAR(50) NOT NULL DEFAULT 'SOP',
		organization_unit_id INT,
		version VARCHAR(30) DEFAULT '1.0',
		effective_date DATE,
		description TEXT,
		file_path VARCHAR(255),
		file_name VARCHAR(255),
		file_size BIGINT DEFAULT 0,
		uploaded_by INT,
		is_public BOOLEAN NOT NULL DEFAULT TRUE,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	);

	-- 6. Audit Logs
	CREATE TABLE IF NOT EXISTS audit_logs (
		id SERIAL PRIMARY KEY,
		user_id INT,
		user_name VARCHAR(255),
		method VARCHAR(15) NOT NULL,
		path VARCHAR(500) NOT NULL,
		module VARCHAR(100),
		action VARCHAR(100),
		status_code INT NOT NULL DEFAULT 200,
		ip_address VARCHAR(100),
		summary TEXT,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	);

	-- 7. Payroll Lite
	CREATE TABLE IF NOT EXISTS payroll_periods (
		id SERIAL PRIMARY KEY,
		name VARCHAR(150) NOT NULL,
		month INT NOT NULL,
		year INT NOT NULL,
		status VARCHAR(30) NOT NULL DEFAULT 'draft',
		notes TEXT,
		created_by INT,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		UNIQUE (month, year)
	);

	CREATE TABLE IF NOT EXISTS payroll_items (
		id SERIAL PRIMARY KEY,
		period_id INT NOT NULL,
		employee_id INT NOT NULL,
		base_salary NUMERIC(15,2) NOT NULL DEFAULT 0,
		allowance NUMERIC(15,2) NOT NULL DEFAULT 0,
		overtime_pay NUMERIC(15,2) NOT NULL DEFAULT 0,
		bonus NUMERIC(15,2) NOT NULL DEFAULT 0,
		late_deduction NUMERIC(15,2) NOT NULL DEFAULT 0,
		bpjs_deduction NUMERIC(15,2) NOT NULL DEFAULT 0,
		other_deduction NUMERIC(15,2) NOT NULL DEFAULT 0,
		net_salary NUMERIC(15,2) NOT NULL DEFAULT 0,
		present_days INT NOT NULL DEFAULT 0,
		late_count INT NOT NULL DEFAULT 0,
		overtime_hours NUMERIC(6,2) NOT NULL DEFAULT 0,
		leave_days INT NOT NULL DEFAULT 0,
		notes TEXT,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		UNIQUE (period_id, employee_id)
	);

	-- 8. Leave Letter Attachment / Embed Columns
	ALTER TABLE leaves ADD COLUMN IF NOT EXISTS letter_source VARCHAR(30);
	ALTER TABLE leaves ADD COLUMN IF NOT EXISTS letter_ref_id INT;

	-- 9. Multi-Target Notifications & Per-User Read Tracking
	ALTER TABLE notifications ADD COLUMN IF NOT EXISTS target_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb;
	CREATE INDEX IF NOT EXISTS idx_notifications_target_user_ids ON notifications USING GIN (target_user_ids);
	CREATE TABLE IF NOT EXISTS notification_reads (
		notification_id INT NOT NULL,
		user_id INT NOT NULL,
		read_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
		PRIMARY KEY (notification_id, user_id)
	);

	-- 10. Dynamic Payroll Columns & Custom Components
	CREATE TABLE IF NOT EXISTS payroll_columns (
		id SERIAL PRIMARY KEY,
		code VARCHAR(60) NOT NULL UNIQUE,
		name VARCHAR(120) NOT NULL,
		kind VARCHAR(20) NOT NULL DEFAULT 'earning',
		sort_order INT NOT NULL DEFAULT 0,
		is_active BOOLEAN NOT NULL DEFAULT TRUE,
		created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
	);
	ALTER TABLE payroll_items ADD COLUMN IF NOT EXISTS custom_components JSONB NOT NULL DEFAULT '{}'::jsonb;

	-- 11. Immutable Template Snapshot for Outgoing Letters
	ALTER TABLE outgoing_letters ADD COLUMN IF NOT EXISTS template_snapshot JSONB;
	UPDATE outgoing_letters ol
	SET template_snapshot = jsonb_build_object(
		'id', dt.id,
		'name', dt.name,
		'code', dt.code,
		'category', dt.category,
		'numbering_format', dt.numbering_format,
		'template_type', dt.template_type,
		'page_settings', dt.page_settings,
		'header_settings', dt.header_settings,
		'content_blocks', dt.content_blocks,
		'footer_settings', dt.footer_settings,
		'signature_settings', dt.signature_settings,
		'variables', dt.variables
	)
	FROM document_templates dt
	WHERE ol.template_id = dt.id
	  AND ol.template_snapshot IS NULL;
	`
	if _, err := db.Exec(initSchema); err != nil {
		log.Printf("Warning: Failed to auto-migrate schema/seed: %v", err)
	}

	return db
}
