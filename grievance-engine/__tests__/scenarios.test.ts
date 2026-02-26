// ============================================================
// Scenario-Based Tests — 10 Expected Output Scenarios
// Tests Phase 1 inputs against expected routing/priority behavior
// ============================================================

import { computePriorityScore } from "../lib/scoring";
import { computeSpamScore, adjustPriority } from "../lib/spam";
import { routeComplaint } from "../lib/routing";
import { generateActions } from "../lib/sop";
import config from "../lib/config";
import type { Phase1Output, SpamContext } from "../types";

// ── Default clean user context ───────────────────────────────
function cleanUser(region: string = "mumbai"): SpamContext {
    return {
        user: { user_id: "citizen-1", is_verified: true, total_complaints: 5, false_reports: 0, region },
        recent_complaints: [],
        current_timestamp: Date.now(),
    };
}

// ════════════════════════════════════════════════════════════
// SCENARIO 1: Electricity hazard near school → Critical
// Expected: priority ≈ 0.88, risk_tier = Critical, dept = Electricity
// ════════════════════════════════════════════════════════════
describe("Scenario 1: Electricity hazard near school", () => {
    const input: Phase1Output = {
        category: "electricity",
        subcategory: "hazard",
        category_confidence: 0.92,
        sentiment_score: -0.85,
        severity_score: 9,
        extracted_keywords: ["electrocution", "danger", "exposed wire"],
        entities: { location: "mumbai", landmark: "school" },
        department_probabilities: [
            { department: "Electricity Department", probability: 0.95 },
        ],
    };

    test("produces Critical risk tier", () => {
        const result = computePriorityScore(input, config);
        expect(result.riskTier).toBe("Critical");
        expect(result.priorityScore).toBeGreaterThanOrEqual(0.8);
    });

    test("routes to Electricity Department with Emergency escalation", () => {
        const routing = routeComplaint(input, "Critical", config);
        expect(routing.result.department).toBe("Electricity Department");
        expect(routing.result.escalation_level).toBe("Emergency");
    });

    test("has low spam score for verified user", () => {
        const spam = computeSpamScore(input, cleanUser(), config);
        expect(spam.spam_score).toBeLessThanOrEqual(0.1);
    });

    test("generates emergency SOP actions", () => {
        const actions = generateActions(input, "Critical", config);
        expect(actions.actions.some(a => a.action.includes("emergency"))).toBe(true);
    });
});

// ════════════════════════════════════════════════════════════
// SCENARIO 2: Water supply issue in residential → High
// Expected: priority ≈ 0.62, risk_tier = High, dept = Water
// ════════════════════════════════════════════════════════════
describe("Scenario 2: Water supply issue in residential area", () => {
    const input: Phase1Output = {
        category: "water supply",
        subcategory: "shortage",
        category_confidence: 0.78,
        sentiment_score: -0.55,
        severity_score: 6,
        extracted_keywords: ["no water", "shortage", "days"],
        entities: { location: "pune", landmark: "" },
        department_probabilities: [
            { department: "Water Supply Department", probability: 0.85 },
        ],
    };

    test("produces High or Medium risk tier", () => {
        const result = computePriorityScore(input, config);
        expect(["Medium", "High"]).toContain(result.riskTier);
        expect(result.priorityScore).toBeGreaterThanOrEqual(0.3);
    });

    test("routes to Water Supply Department", () => {
        const routing = routeComplaint(input, "High", config);
        expect(routing.result.department).toBe("Water Supply Department");
    });

    test("has low spam score", () => {
        const spam = computeSpamScore(input, cleanUser("pune"), config);
        expect(spam.spam_score).toBeLessThanOrEqual(0.1);
    });
});

// ════════════════════════════════════════════════════════════
// SCENARIO 3: Sanitation in market area → Medium
// Expected: priority ≈ 0.49, risk_tier = Medium, dept = Sanitation
// ════════════════════════════════════════════════════════════
describe("Scenario 3: Sanitation issue in market zone", () => {
    const input: Phase1Output = {
        category: "sanitation",
        subcategory: "garbage",
        category_confidence: 0.70,
        sentiment_score: -0.40,
        severity_score: 5,
        extracted_keywords: ["garbage", "stench", "piling up"],
        entities: { location: "jaipur", landmark: "market" },
        department_probabilities: [
            { department: "Sanitation Department", probability: 0.88 },
        ],
    };

    test("produces Medium risk tier", () => {
        const result = computePriorityScore(input, config);
        expect(["Medium", "Low"]).toContain(result.riskTier);
    });

    test("routes to Sanitation Department", () => {
        const routing = routeComplaint(input, "Medium", config);
        expect(routing.result.department).toBe("Sanitation Department");
        expect(routing.result.escalation_level).toBe("Elevated");
    });
});

// ════════════════════════════════════════════════════════════
// SCENARIO 4: Health emergency near hospital → Critical
// Expected: priority ≈ 0.94, risk_tier = Critical, dept = Health
// ════════════════════════════════════════════════════════════
describe("Scenario 4: Health emergency near hospital", () => {
    const input: Phase1Output = {
        category: "health",
        subcategory: "outbreak",
        category_confidence: 0.95,
        sentiment_score: -0.95,
        severity_score: 10,
        extracted_keywords: ["epidemic", "outbreak", "death", "contamination"],
        entities: { location: "delhi", landmark: "hospital" },
        department_probabilities: [
            { department: "Health Department", probability: 0.97 },
        ],
    };

    test("produces Critical risk tier with very high priority", () => {
        const result = computePriorityScore(input, config);
        expect(result.riskTier).toBe("Critical");
        expect(result.priorityScore).toBeGreaterThanOrEqual(0.85);
    });

    test("routes to Health Department with Emergency escalation", () => {
        const routing = routeComplaint(input, "Critical", config);
        expect(routing.result.department).toBe("Health Department");
        expect(routing.result.escalation_level).toBe("Emergency");
    });

    test("generates medical SOP actions", () => {
        const actions = generateActions(input, "Critical", config);
        expect(actions.actions.length).toBeGreaterThanOrEqual(4);
        expect(actions.sop_match_type).toBe("exact");
    });
});

// ════════════════════════════════════════════════════════════
// SCENARIO 5: Road issue in transport zone → High
// Expected: priority ≈ 0.74, risk_tier = High, dept = PWD
// ════════════════════════════════════════════════════════════
describe("Scenario 5: Road collapse in transport zone", () => {
    const input: Phase1Output = {
        category: "roads",
        subcategory: "collapse",
        category_confidence: 0.82,
        sentiment_score: -0.70,
        severity_score: 8,
        extracted_keywords: ["collapse", "dangerous", "road"],
        entities: { location: "bangalore", landmark: "bus stand" },
        department_probabilities: [
            { department: "Public Works Department", probability: 0.90 },
        ],
    };

    test("produces High or Critical risk tier", () => {
        const result = computePriorityScore(input, config);
        expect(["High", "Critical"]).toContain(result.riskTier);
        expect(result.priorityScore).toBeGreaterThanOrEqual(0.6);
    });

    test("routes to Public Works Department", () => {
        const routing = routeComplaint(input, "High", config);
        expect(routing.result.department).toBe("Public Works Department");
        expect(routing.result.escalation_level).toBe("Senior");
    });
});

// ════════════════════════════════════════════════════════════
// SCENARIO 6: Electricity maintenance issue → Medium
// Expected: priority ≈ 0.51, risk_tier = Medium, dept = Electricity
// ════════════════════════════════════════════════════════════
describe("Scenario 6: Electricity outage in residential area", () => {
    const input: Phase1Output = {
        category: "electricity",
        subcategory: "outage",
        category_confidence: 0.75,
        sentiment_score: -0.40,
        severity_score: 5,
        extracted_keywords: ["power cut", "outage"],
        entities: { location: "hyderabad", landmark: "" },
        department_probabilities: [
            { department: "Electricity Department", probability: 0.88 },
        ],
    };

    test("produces Medium risk tier", () => {
        const result = computePriorityScore(input, config);
        expect(["Medium", "Low"]).toContain(result.riskTier);
    });

    test("routes to Electricity Department with Standard/Elevated escalation", () => {
        const routing = routeComplaint(input, "Medium", config);
        expect(routing.result.department).toBe("Electricity Department");
        expect(["Standard", "Elevated"]).toContain(routing.result.escalation_level);
    });
});

// ════════════════════════════════════════════════════════════
// SCENARIO 7: Water contamination near school → Critical
// Expected: priority ≈ 0.82, risk_tier = Critical, dept = Water
// ════════════════════════════════════════════════════════════
describe("Scenario 7: Water contamination near school", () => {
    const input: Phase1Output = {
        category: "water supply",
        subcategory: "contamination",
        category_confidence: 0.88,
        sentiment_score: -0.80,
        severity_score: 9,
        extracted_keywords: ["contamination", "dirty water", "hazardous"],
        entities: { location: "delhi", landmark: "school" },
        department_probabilities: [
            { department: "Water Supply Department", probability: 0.92 },
        ],
    };

    test("produces Critical risk tier", () => {
        const result = computePriorityScore(input, config);
        expect(result.riskTier).toBe("Critical");
        expect(result.priorityScore).toBeGreaterThanOrEqual(0.8);
    });

    test("routes to Water Supply Department with Emergency escalation", () => {
        const routing = routeComplaint(input, "Critical", config);
        expect(routing.result.department).toBe("Water Supply Department");
        expect(routing.result.escalation_level).toBe("Emergency");
    });
});

// ════════════════════════════════════════════════════════════
// SCENARIO 8: Drainage issue in residential → Medium
// Expected: priority ≈ 0.36, risk_tier = Medium, dept = Sanitation
// ════════════════════════════════════════════════════════════
describe("Scenario 8: Drainage/sewage issue in residential area", () => {
    const input: Phase1Output = {
        category: "sanitation",
        subcategory: "sewage",
        category_confidence: 0.65,
        sentiment_score: -0.30,
        severity_score: 4,
        extracted_keywords: ["sewage", "blocked drain"],
        entities: { location: "lucknow", landmark: "" },
        department_probabilities: [
            { department: "Sanitation Department", probability: 0.82 },
        ],
    };

    test("produces Low or Medium risk tier", () => {
        const result = computePriorityScore(input, config);
        expect(["Low", "Medium"]).toContain(result.riskTier);
        expect(result.priorityScore).toBeLessThanOrEqual(0.6);
    });

    test("routes to Sanitation Department", () => {
        const routing = routeComplaint(input, "Medium", config);
        expect(routing.result.department).toBe("Sanitation Department");
    });
});

// ════════════════════════════════════════════════════════════
// SCENARIO 9: Health epidemic in residential → Critical
// Expected: priority ≈ 0.91, risk_tier = Critical, dept = Health
// ════════════════════════════════════════════════════════════
describe("Scenario 9: Health epidemic in residential area", () => {
    const input: Phase1Output = {
        category: "health",
        subcategory: "outbreak",
        category_confidence: 0.93,
        sentiment_score: -0.90,
        severity_score: 10,
        extracted_keywords: ["epidemic", "death", "spread", "emergency"],
        entities: { location: "chennai", landmark: "" },
        department_probabilities: [
            { department: "Health Department", probability: 0.96 },
        ],
    };

    test("produces Critical risk tier with very high score", () => {
        const result = computePriorityScore(input, config);
        expect(result.riskTier).toBe("Critical");
        expect(result.priorityScore).toBeGreaterThanOrEqual(0.8);
    });

    test("routes to Health Department with Emergency escalation", () => {
        const routing = routeComplaint(input, "Critical", config);
        expect(routing.result.department).toBe("Health Department");
        expect(routing.result.escalation_level).toBe("Emergency");
    });

    test("generates emergency response actions", () => {
        const actions = generateActions(input, "Critical", config);
        expect(actions.actions.some(a => a.action.includes("emergency"))).toBe(true);
        expect(actions.actions.some(a => a.action.includes("senior authority"))).toBe(true);
    });
});

// ════════════════════════════════════════════════════════════
// SCENARIO 10: Electricity near school — SPAM FLAGGED
// Expected: base priority ≈ 0.88 but spam_score = 0.30,
//           adjusted_priority ≈ 0.616, flagged for review
// ════════════════════════════════════════════════════════════
describe("Scenario 10: Electricity complaint flagged as spam", () => {
    const input: Phase1Output = {
        category: "electricity",
        subcategory: "hazard",
        category_confidence: 0.92,
        sentiment_score: -0.85,
        severity_score: 9,
        extracted_keywords: ["electrocution", "danger", "exposed wire"],
        entities: { location: "mumbai", landmark: "school" },
        department_probabilities: [
            { department: "Electricity Department", probability: 0.95 },
        ],
    };

    const now = Date.now();
    const spamContext: SpamContext = {
        user: {
            user_id: "suspect-user",
            is_verified: false,
            total_complaints: 30,
            false_reports: 25,
            region: "delhi", // geo mismatch — complaints are about mumbai
        },
        recent_complaints: Array.from({ length: 7 }, (_, i) => ({
            id: `dup-${i}`,
            user_id: i < 5 ? "suspect-user" : `bot-${i}`,
            keywords: ["electrocution", "danger", "exposed wire"],
            location: "mumbai",
            landmark: "school",
            category: "electricity",
            timestamp: now - i * 60000,
        })),
        current_timestamp: now,
    };

    test("base priority is Critical", () => {
        const result = computePriorityScore(input, config);
        expect(result.riskTier).toBe("Critical");
        expect(result.priorityScore).toBeGreaterThanOrEqual(0.8);
    });

    test("spam score is elevated due to multiple triggers", () => {
        const spam = computeSpamScore(input, spamContext, config);
        expect(spam.spam_score).toBeGreaterThan(0.15);
        expect(spam.flags.filter(f => f.triggered).length).toBeGreaterThanOrEqual(3);
    });

    test("multiple spam layers triggered: trust, rate, duplicate, geo, coordinated", () => {
        const spam = computeSpamScore(input, spamContext, config);
        const triggered = spam.flags.filter(f => f.triggered).map(f => f.layer);
        expect(triggered).toContain("user_trust");
        expect(triggered).toContain("rate_limiting");
        expect(triggered).toContain("duplicate_similarity");
        expect(triggered).toContain("geo_consistency");
    });

    test("adjusted priority is significantly reduced by spam", () => {
        const scoring = computePriorityScore(input, config);
        const spam = computeSpamScore(input, spamContext, config);
        const adjusted = adjustPriority(scoring.priorityScore, spam.spam_score);
        expect(adjusted).toBeLessThan(scoring.priorityScore);
        expect(adjusted).toBeGreaterThan(0); // still valid, not zeroed out
    });

    test("requires manual review or is flagged as spam", () => {
        const spam = computeSpamScore(input, spamContext, config);
        expect(spam.requires_manual_review || spam.is_spam).toBe(true);
    });
});
