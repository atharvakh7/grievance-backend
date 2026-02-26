-- ============================================================
-- AI-Powered Public Grievance Classifier — PostgreSQL Schema
-- Tables: complaints, spam_assessments, routing_history,
--         sop_rules, officers, audit_logs
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Complaints ──────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS complaints (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    -- Phase 1 output fields
    category            VARCHAR(100) NOT NULL DEFAULT 'unknown',
    subcategory         VARCHAR(100) DEFAULT '',
    category_confidence NUMERIC(4,3) DEFAULT 0,
    sentiment_score     NUMERIC(4,3) DEFAULT 0,
    severity_score      NUMERIC(4,2) DEFAULT 0,
    extracted_keywords  TEXT[] DEFAULT '{}',
    location            VARCHAR(255) DEFAULT '',
    landmark            VARCHAR(255) DEFAULT '',
    department_probabilities JSONB DEFAULT '[]',
    -- Decision engine results
    priority_score      NUMERIC(5,4) DEFAULT 0,
    risk_tier           VARCHAR(20) DEFAULT 'Low',
    spam_score          NUMERIC(5,4) DEFAULT 0,
    adjusted_priority   NUMERIC(5,4) DEFAULT 0,
    -- Meta
    user_id             VARCHAR(100),
    status              VARCHAR(30) DEFAULT 'pending',
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_complaints_category ON complaints(category);
CREATE INDEX idx_complaints_risk_tier ON complaints(risk_tier);
CREATE INDEX idx_complaints_user_id ON complaints(user_id);
CREATE INDEX idx_complaints_created_at ON complaints(created_at);
CREATE INDEX idx_complaints_status ON complaints(status);

-- ── Spam Assessments ────────────────────────────────────────

CREATE TABLE IF NOT EXISTS spam_assessments (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id    UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    spam_score      NUMERIC(5,4) DEFAULT 0,
    is_spam         BOOLEAN DEFAULT FALSE,
    requires_review BOOLEAN DEFAULT FALSE,
    flags           JSONB DEFAULT '[]',
    assessed_at     TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_spam_complaint ON spam_assessments(complaint_id);
CREATE INDEX idx_spam_is_spam ON spam_assessments(is_spam);

-- ── Routing History ─────────────────────────────────────────

CREATE TABLE IF NOT EXISTS routing_history (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id      UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    department        VARCHAR(200) NOT NULL,
    assigned_officer  VARCHAR(200),
    officer_id        VARCHAR(50),
    zone              VARCHAR(100),
    escalation_level  VARCHAR(30) DEFAULT 'Standard',
    routing_method    VARCHAR(200),
    routed_at         TIMESTAMPTZ DEFAULT NOW(),
    resolved_at       TIMESTAMPTZ,
    resolution_notes  TEXT
);

CREATE INDEX idx_routing_complaint ON routing_history(complaint_id);
CREATE INDEX idx_routing_officer ON routing_history(officer_id);
CREATE INDEX idx_routing_department ON routing_history(department);

-- ── SOP Rules (policy-configurable via DB) ──────────────────

CREATE TABLE IF NOT EXISTS sop_rules (
    id                     SERIAL PRIMARY KEY,
    category               VARCHAR(100) NOT NULL,
    subcategory            VARCHAR(100) DEFAULT '',
    min_severity           NUMERIC(4,2) DEFAULT 0,
    actions                JSONB NOT NULL DEFAULT '[]',
    estimated_response_time VARCHAR(50) DEFAULT '48 hours',
    is_active              BOOLEAN DEFAULT TRUE,
    created_at             TIMESTAMPTZ DEFAULT NOW(),
    updated_at             TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sop_category ON sop_rules(category, subcategory);

-- ── Officers ────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS officers (
    id            VARCHAR(50) PRIMARY KEY,
    name          VARCHAR(200) NOT NULL,
    department    VARCHAR(200) NOT NULL,
    zone          VARCHAR(100) NOT NULL,
    active_cases  INT DEFAULT 0,
    max_cases     INT DEFAULT 20,
    rank          VARCHAR(20) DEFAULT 'Junior',
    is_available  BOOLEAN DEFAULT TRUE,
    created_at    TIMESTAMPTZ DEFAULT NOW(),
    updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_officers_zone ON officers(zone);
CREATE INDEX idx_officers_department ON officers(department);
CREATE INDEX idx_officers_available ON officers(is_available);

-- ── Audit Logs ──────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS audit_logs (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id      UUID NOT NULL,
    event_type        VARCHAR(50) NOT NULL DEFAULT 'decision_engine_run',
    input_snapshot    JSONB NOT NULL,
    result_snapshot   JSONB NOT NULL,
    processing_time_ms INT DEFAULT 0,
    engine_version    VARCHAR(20),
    created_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_audit_complaint ON audit_logs(complaint_id);
CREATE INDEX idx_audit_created ON audit_logs(created_at);
CREATE INDEX idx_audit_event ON audit_logs(event_type);

-- ── User Profiles (for spam detection trust scores) ─────────

CREATE TABLE IF NOT EXISTS user_profiles (
    user_id           VARCHAR(100) PRIMARY KEY,
    is_verified       BOOLEAN DEFAULT FALSE,
    total_complaints  INT DEFAULT 0,
    false_reports     INT DEFAULT 0,
    trust_score       NUMERIC(4,3) DEFAULT 0.5,
    region            VARCHAR(255) DEFAULT '',
    created_at        TIMESTAMPTZ DEFAULT NOW(),
    updated_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_users_verified ON user_profiles(is_verified);
CREATE INDEX idx_users_trust ON user_profiles(trust_score);
