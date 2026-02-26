# AI-Powered Public Grievance Classifier — Decision Engine

**Phases 2, 3, & 4**: Decision Intelligence, Smart Routing, SOP Recommendations, and Multi-Layer Spam Detection.

---

## Architecture

```
POST /api/decision-engine
        │
        ▼
┌──────────────┐
│  Validate &  │
│  Normalize   │
└──────┬───────┘
       ▼
┌──────────────┐     ┌──────────────┐
│ Spam Detect  │────▶│ 6-Layer      │
│ (Phase 4)    │     │ Assessment   │
└──────┬───────┘     └──────────────┘
       ▼
┌──────────────┐     ┌──────────────┐
│ Priority     │────▶│ Weighted     │
│ Score (Ph 2) │     │ Explainable  │
└──────┬───────┘     └──────────────┘
       ▼
┌──────────────┐     ┌──────────────┐
│ Route (Ph 3) │────▶│ Dept + Zone  │
│              │     │ + Officer    │
└──────┬───────┘     └──────────────┘
       ▼
┌──────────────┐     ┌──────────────┐
│ SOP Actions  │────▶│ Step-by-step │
│ (Phase 3)    │     │ Playbook     │
└──────┬───────┘     └──────────────┘
       ▼
   JSON Response + Audit Log
```

---

## Quick Start

### 1. Install Dependencies

```bash
cd grievance-engine
npm install
```

### 2. Run Dev Server

```bash
npm run dev
```

Server starts at `http://localhost:3000`.

### 3. Run Tests

```bash
npx jest --verbose
```

### 4. Setup PostgreSQL (Optional)

```bash
psql -U your_user -d your_db -f db/schema.sql
```

---

## API Reference

### `POST /api/decision-engine`

**Request Body** — Phase 1 output plus optional spam context:

```json
{
  "category": "electricity",
  "subcategory": "hazard",
  "category_confidence": 0.85,
  "sentiment_score": -0.7,
  "severity_score": 8,
  "extracted_keywords": ["electrocution", "danger", "broken wire"],
  "entities": {
    "location": "mumbai",
    "landmark": "hospital"
  },
  "department_probabilities": [
    { "department": "Electricity Department", "probability": 0.9 },
    { "department": "Public Works Department", "probability": 0.1 }
  ],
  "user_context": {
    "user_id": "user-123",
    "is_verified": true,
    "total_complaints": 10,
    "false_reports": 0,
    "region": "mumbai"
  },
  "recent_complaints": []
}
```

**Response:**

```json
{
  "complaint_id": "b7e3f1a2-...",
  "priority_score": 0.84,
  "risk_tier": "Critical",
  "spam_score": 0.02,
  "adjusted_priority": 0.82,
  "explainability": {
    "components": [
      { "name": "severity", "raw_value": 0.8, "weight": 0.35, "weighted_value": 0.28 },
      { "name": "sentiment_urgency", "raw_value": 0.7, "weight": 0.2, "weighted_value": 0.14 },
      { "name": "location_risk", "raw_value": 0.8, "weight": 0.15, "weighted_value": 0.12 },
      { "name": "category_confidence", "raw_value": 0.85, "weight": 0.15, "weighted_value": 0.1275 },
      { "name": "keyword_risk", "raw_value": 1.0, "weight": 0.15, "weighted_value": 0.15 }
    ],
    "formula": "P = (0.35 × 0.8) + (0.2 × 0.7) + (0.15 × 0.8) + (0.15 × 0.85) + (0.15 × 1) = 0.8175",
    "total_before_clamp": 0.8175
  },
  "spam_assessment": {
    "spam_score": 0.02,
    "is_spam": false,
    "flags": [],
    "requires_manual_review": false
  },
  "routing": {
    "department": "Electricity Department",
    "assigned_officer": "Rajesh Kumar (OFF-001)",
    "zone": "Zone-West-1",
    "escalation_level": "Emergency"
  },
  "recommended_actions": [
    { "step": 0, "action": "PRIORITY: Activate emergency response coordination", "responsible_party": "Emergency Control Room" },
    { "step": 1, "action": "Dispatch emergency electrical team immediately", "responsible_party": "Electricity Department" },
    { "step": 2, "action": "Cordon off the affected area within 30 minutes", "responsible_party": "Local Police" },
    { "step": 3, "action": "Conduct safety inspection and file incident report", "responsible_party": "Safety Inspector" },
    { "step": 4, "action": "Restore power after safety clearance", "responsible_party": "Electricity Department" },
    { "step": 5, "action": "Escalate to senior authority for oversight and review", "responsible_party": "Department Head" }
  ],
  "estimated_response_time": "30 minutes",
  "processed_at": "2026-02-26T14:10:00.000Z",
  "engine_version": "2.0.0"
}
```

### `GET /api/decision-engine`

Health check returning engine version and config summary.

---

## Project Structure

```
grievance-engine/
├── app/
│   └── api/
│       └── decision-engine/
│           └── route.ts          # API handler (pipeline orchestrator)
├── lib/
│   ├── config.ts                 # All weights, thresholds, SOP rules
│   ├── scoring.ts                # Phase 2 — Priority scoring
│   ├── spam.ts                   # Phase 4 — Spam detection
│   ├── routing.ts                # Phase 3 — Smart routing
│   ├── sop.ts                    # Phase 3 — SOP action engine
│   └── utils.ts                  # Validation & normalization
├── types/
│   └── index.ts                  # TypeScript type definitions
├── db/
│   └── schema.sql                # PostgreSQL schema
├── __tests__/
│   └── decision-engine.test.ts   # Unit & integration tests
└── README.md
```

---

## Module Details

### Phase 2 — Priority Scoring (`lib/scoring.ts`)

**Formula:**
```
P = w1·severity + w2·sentiment + w3·location_risk + w4·confidence + w5·keyword_risk
```

| Weight | Default | Component |
|--------|---------|-----------|
| w1 | 0.35 | Severity (0–10 → 0–1) |
| w2 | 0.20 | Sentiment urgency (\|score\|) |
| w3 | 0.15 | Location/landmark risk |
| w4 | 0.15 | Category confidence |
| w5 | 0.15 | Keyword risk |

**Risk Tiers:** Low (0–0.3) · Medium (0.3–0.6) · High (0.6–0.8) · Critical (0.8–1.0)

### Phase 3 — Smart Routing (`lib/routing.ts`)

1. **Department:** `department_probabilities` → category map → fallback
2. **Zone:** geo-lookup with partial matching
3. **Officer:** workload-aware, rank-aware assignment
4. **Escalation:** Low→Standard, Medium→Elevated, High→Senior, Critical→Emergency

### Phase 3 — SOP Actions (`lib/sop.ts`)

- Three-pass matching: exact → partial subcategory → partial category
- Emergency steps prepended for Critical tier
- Escalation steps appended for High/Critical
- Fallback generic actions when no SOP matches

### Phase 4 — Spam Detection (`lib/spam.ts`)

| Layer | Weight | Method |
|-------|--------|--------|
| Duplicate Similarity | 30% | Jaccard similarity on keywords |
| User Trust | 20% | Verification, history, false-report rate |
| Rate Limiting | 20% | Complaints per user in time window |
| Coordinated Attack | 15% | Multi-user cluster detection |
| Geo-Consistency | 5% | Location vs. user region |
| Content Quality | 10% | Keyword count, confidence, sentiment consistency |

```
SpamScore = Σ(layer_weight × layer_score)
FinalPriority = BasePriority × (1 − SpamScore)
```

---

## Configuration

All policy parameters live in `lib/config.ts`. To tune the system:

- **Weights** — adjust priority component weights (should sum to ~1.0)
- **Risk Tiers** — change breakpoints
- **Sensitive Locations/Landmarks** — add/remove entries with risk multipliers
- **High-Risk Keywords** — add/remove keywords with weights
- **SOP Rules** — add/modify response playbooks
- **Spam Thresholds** — adjust sensitivity per layer

---

## Database

Run `db/schema.sql` to create all tables:

- **complaints** — stores Phase 1 input + engine results
- **spam_assessments** — per-complaint spam analysis
- **routing_history** — assignment and resolution tracking
- **sop_rules** — policy-configurable SOP rules
- **officers** — officer roster with workload
- **audit_logs** — full input/output snapshots
- **user_profiles** — trust scoring for spam detection
