// ============================================================
// Tests — AI-Powered Public Grievance Classifier
// Unit tests for scoring, spam, routing, SOP, and utils.
// ============================================================

import { normalizeSeverity, sentimentToUrgency, clamp, validatePhase1Input, round } from "../lib/utils";
import { computePriorityScore, classifyRiskTier, computeLocationRisk, computeKeywordRisk } from "../lib/scoring";
import { computeSpamScore, adjustPriority } from "../lib/spam";
import { resolveDepartment, resolveZone, assignOfficer, routeComplaint } from "../lib/routing";
import { matchSOPRule, generateActions } from "../lib/sop";
import config from "../lib/config";
import type { Phase1Output, SpamContext } from "../types";

// ── Helpers ──────────────────────────────────────────────────

function makeInput(overrides: Partial<Phase1Output> = {}): Phase1Output {
    return {
        category: "electricity",
        subcategory: "hazard",
        category_confidence: 0.85,
        sentiment_score: -0.7,
        severity_score: 8,
        extracted_keywords: ["electrocution", "danger", "broken"],
        entities: { location: "mumbai", landmark: "hospital" },
        department_probabilities: [
            { department: "Electricity Department", probability: 0.9 },
        ],
        ...overrides,
    };
}

function makeSpamContext(overrides: Partial<SpamContext> = {}): SpamContext {
    return {
        user: {
            user_id: "user-123",
            is_verified: true,
            total_complaints: 10,
            false_reports: 0,
            region: "mumbai",
        },
        recent_complaints: [],
        current_timestamp: Date.now(),
        ...overrides,
    };
}

// ════════════════════════════════════════════════════════════
// UTILS
// ════════════════════════════════════════════════════════════

describe("Utils", () => {
    test("normalizeSeverity scales 0-10 to 0-1", () => {
        expect(normalizeSeverity(0)).toBe(0);
        expect(normalizeSeverity(5)).toBe(0.5);
        expect(normalizeSeverity(10)).toBe(1);
    });

    test("normalizeSeverity clamps out-of-range values", () => {
        expect(normalizeSeverity(-5)).toBe(0);
        expect(normalizeSeverity(15)).toBe(1);
    });

    test("normalizeSeverity handles NaN", () => {
        expect(normalizeSeverity(NaN)).toBe(0);
    });

    test("sentimentToUrgency converts to absolute value", () => {
        expect(sentimentToUrgency(-0.7)).toBeCloseTo(0.7);
        expect(sentimentToUrgency(0.5)).toBeCloseTo(0.5);
        expect(sentimentToUrgency(0)).toBe(0);
    });

    test("clamp works correctly", () => {
        expect(clamp(0.5, 0, 1)).toBe(0.5);
        expect(clamp(-0.5, 0, 1)).toBe(0);
        expect(clamp(1.5, 0, 1)).toBe(1);
    });

    test("validatePhase1Input provides safe defaults for empty input", () => {
        const result = validatePhase1Input({});
        expect(result.category).toBe("unknown");
        expect(result.subcategory).toBe("");
        expect(result.category_confidence).toBe(0);
        expect(result.severity_score).toBe(0);
        expect(result.extracted_keywords).toEqual([]);
        expect(result.entities.location).toBe("");
        expect(result.entities.landmark).toBe("");
    });

    test("validatePhase1Input normalizes valid input", () => {
        const result = validatePhase1Input({
            category: " ELECTRICITY ",
            severity_score: 8,
            sentiment_score: -0.7,
            category_confidence: 0.85,
        });
        expect(result.category).toBe("electricity");
        expect(result.severity_score).toBe(8);
    });

    test("validatePhase1Input clamps out-of-range values", () => {
        const result = validatePhase1Input({
            severity_score: 15,
            sentiment_score: -5,
            category_confidence: 2,
        });
        expect(result.severity_score).toBe(10);
        expect(result.sentiment_score).toBe(-1);
        expect(result.category_confidence).toBe(1);
    });

    test("validatePhase1Input handles null and undefined", () => {
        expect(validatePhase1Input(null).category).toBe("unknown");
        expect(validatePhase1Input(undefined).category).toBe("unknown");
    });
});

// ════════════════════════════════════════════════════════════
// SCORING (Phase 2)
// ════════════════════════════════════════════════════════════

describe("Scoring Engine (Phase 2)", () => {
    test("computeLocationRisk returns risk for known location", () => {
        const result = computeLocationRisk("mumbai", "", config);
        expect(result.risk).toBeGreaterThan(0);
    });

    test("computeLocationRisk returns higher risk when both location and landmark match", () => {
        const withBoth = computeLocationRisk("mumbai", "hospital", config);
        const locOnly = computeLocationRisk("mumbai", "", config);
        expect(withBoth.risk).toBeGreaterThan(locOnly.risk);
    });

    test("computeLocationRisk returns 0 for unknown location", () => {
        const result = computeLocationRisk("randomville", "randomplace", config);
        expect(result.risk).toBe(0);
    });

    test("computeKeywordRisk identifies high-risk keywords", () => {
        const result = computeKeywordRisk(["electrocution", "fire"], config);
        expect(result.risk).toBeGreaterThanOrEqual(0.9);
        expect(result.matched.length).toBeGreaterThan(0);
    });

    test("computeKeywordRisk returns 0 for safe keywords", () => {
        const result = computeKeywordRisk(["nice", "good", "happy"], config);
        expect(result.risk).toBe(0);
    });

    test("computePriorityScore returns valid score and explainability", () => {
        const input = makeInput();
        const result = computePriorityScore(input, config);

        expect(result.priorityScore).toBeGreaterThanOrEqual(0);
        expect(result.priorityScore).toBeLessThanOrEqual(1);
        expect(result.riskTier).toBeDefined();
        expect(result.explainability.components.length).toBe(5);
        expect(result.explainability.formula).toContain("P =");
    });

    test("high severity + negative sentiment → high priority", () => {
        const input = makeInput({
            severity_score: 10,
            sentiment_score: -1.0,
            category_confidence: 0.95,
            extracted_keywords: ["death", "explosion"],
        });
        const result = computePriorityScore(input, config);
        expect(result.priorityScore).toBeGreaterThan(0.6);
        expect(["High", "Critical"]).toContain(result.riskTier);
    });

    test("low severity → low priority", () => {
        const input = makeInput({
            severity_score: 1,
            sentiment_score: -0.1,
            category_confidence: 0.3,
            extracted_keywords: ["delay"],
            entities: { location: "", landmark: "" },
        });
        const result = computePriorityScore(input, config);
        expect(result.priorityScore).toBeLessThan(0.4);
    });

    test("classifyRiskTier returns correct tiers", () => {
        expect(classifyRiskTier(0.1, config.risk_tiers)).toBe("Low");
        expect(classifyRiskTier(0.3, config.risk_tiers)).toBe("Low");
        expect(classifyRiskTier(0.5, config.risk_tiers)).toBe("Medium");
        expect(classifyRiskTier(0.7, config.risk_tiers)).toBe("High");
        expect(classifyRiskTier(0.9, config.risk_tiers)).toBe("Critical");
    });

    test("all-zero input produces zero priority", () => {
        const input = makeInput({
            severity_score: 0,
            sentiment_score: 0,
            category_confidence: 0,
            extracted_keywords: [],
            entities: { location: "", landmark: "" },
        });
        const result = computePriorityScore(input, config);
        expect(result.priorityScore).toBe(0);
        expect(result.riskTier).toBe("Low");
    });
});

// ════════════════════════════════════════════════════════════
// SPAM DETECTION (Phase 4)
// ════════════════════════════════════════════════════════════

describe("Spam Detection (Phase 4)", () => {
    test("clean complaint from verified user → low spam score", () => {
        const input = makeInput();
        const ctx = makeSpamContext();
        const result = computeSpamScore(input, ctx, config);
        expect(result.spam_score).toBeLessThan(0.3);
        expect(result.is_spam).toBe(false);
    });

    test("duplicate complaint flooding → high spam score", () => {
        const input = makeInput();
        const now = Date.now();
        const ctx = makeSpamContext({
            recent_complaints: Array.from({ length: 6 }, (_, i) => ({
                id: `dup-${i}`,
                user_id: "user-123",
                keywords: ["electrocution", "danger", "broken"],
                location: "mumbai",
                landmark: "hospital",
                category: "electricity",
                timestamp: now - i * 60000, // 1 min apart
            })),
        });
        const result = computeSpamScore(input, ctx, config);
        expect(result.spam_score).toBeGreaterThan(0.2);
        expect(result.flags.some((f) => f.layer === "duplicate_similarity" && f.triggered)).toBe(true);
    });

    test("unverified user with many false reports → trust flag triggered", () => {
        const input = makeInput();
        const ctx = makeSpamContext({
            user: {
                user_id: "spammer-1",
                is_verified: false,
                total_complaints: 20,
                false_reports: 15,
                region: "delhi",
            },
        });
        const result = computeSpamScore(input, ctx, config);
        const trustFlag = result.flags.find((f) => f.layer === "user_trust");
        expect(trustFlag?.triggered).toBe(true);
    });

    test("rate limiting triggers when too many complaints in window", () => {
        const input = makeInput();
        const now = Date.now();
        const ctx = makeSpamContext({
            recent_complaints: Array.from({ length: 6 }, (_, i) => ({
                id: `rate-${i}`,
                user_id: "user-123",
                keywords: [`kw-${i}`],
                location: "mumbai",
                landmark: "",
                category: "roads",
                timestamp: now - i * 120000,
            })),
        });
        const result = computeSpamScore(input, ctx, config);
        const rateFlag = result.flags.find((f) => f.layer === "rate_limiting");
        expect(rateFlag?.triggered).toBe(true);
    });

    test("coordinated attack detection triggers for clustered complaints", () => {
        const input = makeInput({ entities: { location: "mumbai", landmark: "" } });
        const now = Date.now();
        const ctx = makeSpamContext({
            recent_complaints: Array.from({ length: 4 }, (_, i) => ({
                id: `coord-${i}`,
                user_id: `other-user-${i}`,
                keywords: ["electrocution", "danger", "broken"],
                location: "mumbai",
                landmark: "",
                category: "electricity",
                timestamp: now - i * 60000,
            })),
        });
        const result = computeSpamScore(input, ctx, config);
        const coordFlag = result.flags.find((f) => f.layer === "coordinated_attack");
        expect(coordFlag?.triggered).toBe(true);
    });

    test("geo-inconsistency flag triggers for mismatched locations", () => {
        const input = makeInput({ entities: { location: "mumbai", landmark: "" } });
        const ctx = makeSpamContext({
            user: { ...makeSpamContext().user, region: "delhi" },
        });
        const result = computeSpamScore(input, ctx, config);
        const geoFlag = result.flags.find((f) => f.layer === "geo_consistency");
        expect(geoFlag?.triggered).toBe(true);
    });

    test("adjustPriority reduces score based on spam", () => {
        expect(adjustPriority(0.8, 0.2)).toBeCloseTo(0.64, 1);
        expect(adjustPriority(0.8, 0)).toBe(0.8);
        expect(adjustPriority(0.8, 1)).toBe(0);
    });
});

// ════════════════════════════════════════════════════════════
// ROUTING (Phase 3)
// ════════════════════════════════════════════════════════════

describe("Smart Routing (Phase 3)", () => {
    test("resolveDepartment uses department_probabilities when available", () => {
        const input = makeInput();
        const result = resolveDepartment(input, config);
        expect(result.department).toBe("Electricity Department");
        expect(result.method).toContain("department_probabilities");
    });

    test("resolveDepartment falls back to category map", () => {
        const input = makeInput({
            department_probabilities: [],
            category: "health",
        });
        const result = resolveDepartment(input, config);
        expect(result.department).toBe("Health Department");
        expect(result.method).toContain("category_map");
    });

    test("resolveDepartment falls back to General Administration", () => {
        const input = makeInput({
            department_probabilities: [],
            category: "xyzabc",
        });
        const result = resolveDepartment(input, config);
        expect(result.department).toBe("General Administration");
        expect(result.method).toContain("fallback");
    });

    test("resolveZone maps known location to zone", () => {
        const result = resolveZone("mumbai", "", config);
        expect(result.zone).toContain("Zone-West");
    });

    test("resolveZone returns default zone for unknown location", () => {
        const result = resolveZone("randomville", "", config);
        expect(result.zone).toBe("Zone-Central");
        expect(result.matchedKey).toBe("default");
    });

    test("assignOfficer picks least-loaded officer", () => {
        const result = assignOfficer(
            "Zone-West-1",
            "Electricity Department",
            "Standard",
            config.officers
        );
        expect(result.officer).not.toBeNull();
        expect(result.officer!.zone).toBe("Zone-West-1");
    });

    test("assignOfficer prefers seniors for Emergency escalation", () => {
        const result = assignOfficer(
            "Zone-West-1",
            "Electricity Department",
            "Emergency",
            config.officers
        );
        expect(result.officer).not.toBeNull();
        expect(["Senior", "Head"]).toContain(result.officer!.rank);
    });

    test("routeComplaint returns complete routing result", () => {
        const input = makeInput();
        const result = routeComplaint(input, "Critical", config);
        expect(result.result.department).toBeTruthy();
        expect(result.result.zone).toBeTruthy();
        expect(result.result.escalation_level).toBe("Emergency");
        expect(result.result.assigned_officer).toBeTruthy();
    });
});

// ════════════════════════════════════════════════════════════
// SOP / RECOMMENDED ACTIONS (Phase 3)
// ════════════════════════════════════════════════════════════

describe("SOP Actions (Phase 3)", () => {
    test("matchSOPRule finds exact match for electricity hazard", () => {
        const result = matchSOPRule("electricity", "hazard", 8, config);
        expect(result.rule).not.toBeNull();
        expect(result.matchType).toBe("exact");
        expect(result.rule!.actions.length).toBeGreaterThan(0);
    });

    test("matchSOPRule falls back to partial match", () => {
        const result = matchSOPRule("electricity", "unknown_sub", 5, config);
        expect(result.rule).not.toBeNull();
        expect(result.matchType).toContain("partial");
    });

    test("matchSOPRule returns null for unmatched category", () => {
        const result = matchSOPRule("xyzabc", "xyz", 5, config);
        expect(result.rule).toBeNull();
    });

    test("generateActions returns actions for known category", () => {
        const input = makeInput();
        const result = generateActions(input, "High", config);
        expect(result.actions.length).toBeGreaterThan(0);
        expect(result.estimated_response_time).toBeTruthy();
    });

    test("generateActions adds emergency step for Critical tier", () => {
        const input = makeInput();
        const result = generateActions(input, "Critical", config);
        const emergencyStep = result.actions.find((a) =>
            a.action.includes("emergency")
        );
        expect(emergencyStep).toBeDefined();
    });

    test("generateActions returns fallback for unknown category", () => {
        const input = makeInput({ category: "xyzabc" });
        const result = generateActions(input, "Medium", config);
        expect(result.sop_match_type).toBe("fallback_generic");
        expect(result.actions.length).toBeGreaterThan(0);
    });
});

// ════════════════════════════════════════════════════════════
// INTEGRATION / EDGE CASES
// ════════════════════════════════════════════════════════════

describe("Integration & Edge Cases", () => {
    test("full pipeline with high-risk input produces Critical result", () => {
        const input = makeInput({
            severity_score: 10,
            sentiment_score: -0.9,
            category_confidence: 0.95,
            extracted_keywords: ["death", "explosion", "fire"],
            entities: { location: "flood zone", landmark: "hospital" },
        });
        const scoring = computePriorityScore(input, config);
        expect(scoring.riskTier).toBe("Critical");
        expect(scoring.priorityScore).toBeGreaterThan(0.8);

        const routing = routeComplaint(input, scoring.riskTier, config);
        expect(routing.result.escalation_level).toBe("Emergency");

        const actions = generateActions(input, scoring.riskTier, config);
        expect(actions.actions.some((a) => a.action.includes("emergency"))).toBe(true);
    });

    test("full pipeline with all-zero input produces Low result", () => {
        const input = makeInput({
            severity_score: 0,
            sentiment_score: 0,
            category_confidence: 0,
            extracted_keywords: [],
            entities: { location: "", landmark: "" },
            department_probabilities: [],
            category: "unknown",
            subcategory: "",
        });
        const scoring = computePriorityScore(input, config);
        expect(scoring.riskTier).toBe("Low");
        expect(scoring.priorityScore).toBe(0);

        const routing = routeComplaint(input, scoring.riskTier, config);
        expect(routing.result.escalation_level).toBe("Standard");

        const spam = computeSpamScore(input, makeSpamContext(), config);
        expect(spam.is_spam).toBe(false);
    });

    test("extreme spam scenario: multiple layers triggered", () => {
        const now = Date.now();
        const sharedKeywords = ["electrocution", "danger", "broken"];
        const input = makeInput({
            severity_score: 9,
            sentiment_score: 0,
            category_confidence: 0.1,
            extracted_keywords: sharedKeywords,
            entities: { location: "mumbai", landmark: "" },
        });
        const ctx: SpamContext = {
            user: {
                user_id: "spammer",
                is_verified: false,
                total_complaints: 50,
                false_reports: 40,
                region: "delhi",
            },
            recent_complaints: Array.from({ length: 8 }, (_, i) => ({
                id: `spam-${i}`,
                user_id: i < 5 ? "spammer" : `bot-${i}`,
                keywords: sharedKeywords,
                location: "mumbai",
                landmark: "",
                category: "electricity",
                timestamp: now - i * 60000,
            })),
            current_timestamp: now,
        };

        const result = computeSpamScore(input, ctx, config);
        // Should trigger: user_trust, rate_limiting, duplicate_similarity, geo_consistency, content_quality, coordinated_attack
        expect(result.spam_score).toBeGreaterThan(0.2);
        expect(result.flags.filter((f) => f.triggered).length).toBeGreaterThanOrEqual(3);
    });
});
