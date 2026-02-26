// ============================================================
// AI-Powered Public Grievance Classifier — Type Definitions
// ============================================================

// ── Phase 1 Output (Input to Decision Engine) ───────────────

export interface DepartmentProbability {
  department: string;
  probability: number;
}

export interface Entities {
  location: string;
  landmark: string;
}

export interface Phase1Output {
  category: string;
  subcategory: string;
  category_confidence: number;
  sentiment_score: number;
  severity_score: number;
  extracted_keywords: string[];
  entities: Entities;
  department_probabilities: DepartmentProbability[];
}

// ── Risk & Escalation ────────────────────────────────────────

export type RiskTier = "Low" | "Medium" | "High" | "Critical";

export type EscalationLevel =
  | "Standard"
  | "Elevated"
  | "Senior"
  | "Emergency";

// ── Explainability ───────────────────────────────────────────

export interface ComponentContribution {
  name: string;
  raw_value: number;
  weight: number;
  weighted_value: number;
}

export interface ExplainabilityBreakdown {
  components: ComponentContribution[];
  formula: string;
  total_before_clamp: number;
}

// ── Spam Assessment ──────────────────────────────────────────

export interface SpamFlag {
  layer: string;
  triggered: boolean;
  score: number;
  reason: string;
}

export interface SpamAssessment {
  spam_score: number;
  is_spam: boolean;
  flags: SpamFlag[];
  requires_manual_review: boolean;
}

// ── Spam Context (history fed to spam detector) ──────────────

export interface UserProfile {
  user_id: string;
  is_verified: boolean;
  total_complaints: number;
  false_reports: number;
  region: string;
}

export interface RecentComplaint {
  id: string;
  user_id: string;
  keywords: string[];
  location: string;
  landmark: string;
  category: string;
  timestamp: number; // epoch ms
}

export interface SpamContext {
  user: UserProfile;
  recent_complaints: RecentComplaint[];
  current_timestamp: number;
}

// ── Routing ──────────────────────────────────────────────────

export interface RoutingResult {
  department: string;
  assigned_officer: string;
  zone: string;
  escalation_level: EscalationLevel;
}

// ── SOP / Recommended Actions ────────────────────────────────

export interface RecommendedAction {
  step: number;
  action: string;
  responsible_party: string;
}

export interface SOPRule {
  category: string;
  subcategory: string;
  min_severity: number;
  actions: RecommendedAction[];
  estimated_response_time: string;
}

// ── Officers ─────────────────────────────────────────────────

export interface OfficerProfile {
  id: string;
  name: string;
  department: string;
  zone: string;
  active_cases: number;
  max_cases: number;
  rank: "Junior" | "Senior" | "Head";
}

// ── Final Engine Output ──────────────────────────────────────

export interface DecisionEngineResult {
  complaint_id: string;
  priority_score: number;
  risk_tier: RiskTier;
  spam_score: number;
  adjusted_priority: number;
  explainability: ExplainabilityBreakdown;
  spam_assessment: SpamAssessment;
  routing: RoutingResult;
  recommended_actions: RecommendedAction[];
  estimated_response_time: string;
  processed_at: string;
  engine_version: string;
}

// ── Audit Log ────────────────────────────────────────────────

export interface AuditLogEntry {
  complaint_id: string;
  timestamp: string;
  input_snapshot: Phase1Output;
  result_snapshot: DecisionEngineResult;
  processing_time_ms: number;
}

// ── Config Types ─────────────────────────────────────────────

export interface PriorityWeights {
  severity: number;
  sentiment: number;
  location_risk: number;
  confidence: number;
  keyword_risk: number;
}

export interface RiskTierThresholds {
  low_max: number;
  medium_max: number;
  high_max: number;
  // anything above high_max is Critical
}

export interface SpamThresholds {
  similarity_threshold: number;
  rate_limit_window_ms: number;
  rate_limit_max_complaints: number;
  trust_score_threshold: number;
  coordinated_min_cluster_size: number;
  coordinated_time_window_ms: number;
  overall_spam_threshold: number;
  manual_review_threshold: number;
}

export interface ZoneMapping {
  zone: string;
  officers: string[]; // officer IDs
}

export interface EngineConfig {
  weights: PriorityWeights;
  risk_tiers: RiskTierThresholds;
  sensitive_locations: Record<string, number>;
  sensitive_landmarks: Record<string, number>;
  high_risk_keywords: Record<string, number>;
  department_category_map: Record<string, string>;
  zone_map: Record<string, ZoneMapping>;
  escalation_map: Record<RiskTier, EscalationLevel>;
  sop_rules: SOPRule[];
  officers: OfficerProfile[];
  spam: SpamThresholds;
}
