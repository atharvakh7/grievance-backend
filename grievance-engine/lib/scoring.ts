// ============================================================
// Phase 2 — Priority Scoring Engine
// Weighted, explainable, rule-based priority computation.
// ============================================================

import type {
    Phase1Output,
    EngineConfig,
    RiskTier,
    ExplainabilityBreakdown,
    ComponentContribution,
} from "@/types";
import { normalizeSeverity, sentimentToUrgency, round, normalizeString } from "./utils";

// ── Location Risk ────────────────────────────────────────────

export function computeLocationRisk(
    location: string,
    landmark: string,
    config: EngineConfig
): { risk: number; details: string } {
    const loc = normalizeString(location);
    const lm = normalizeString(landmark);

    let locRisk = 0;
    let lmRisk = 0;
    const parts: string[] = [];

    // Check exact match first, then partial match
    if (loc && config.sensitive_locations[loc] !== undefined) {
        locRisk = config.sensitive_locations[loc];
        parts.push(`location "${loc}" risk=${locRisk}`);
    } else if (loc) {
        // Partial match: check if any sensitive location key is contained in the location
        for (const [key, val] of Object.entries(config.sensitive_locations)) {
            if (loc.includes(key) || key.includes(loc)) {
                locRisk = Math.max(locRisk, val);
                parts.push(`location partial-match "${key}" risk=${val}`);
            }
        }
    }

    if (lm && config.sensitive_landmarks[lm] !== undefined) {
        lmRisk = config.sensitive_landmarks[lm];
        parts.push(`landmark "${lm}" risk=${lmRisk}`);
    } else if (lm) {
        for (const [key, val] of Object.entries(config.sensitive_landmarks)) {
            if (lm.includes(key) || key.includes(lm)) {
                lmRisk = Math.max(lmRisk, val);
                parts.push(`landmark partial-match "${key}" risk=${val}`);
            }
        }
    }

    // Combine: take the higher of the two, then boost slightly if both are present
    let combined = Math.max(locRisk, lmRisk);
    if (locRisk > 0 && lmRisk > 0) {
        combined = Math.min(1, combined + 0.1);
        parts.push("both-present bonus +0.1");
    }

    return {
        risk: round(combined),
        details: parts.length > 0 ? parts.join("; ") : "no sensitive location/landmark match",
    };
}

// ── Keyword Risk ─────────────────────────────────────────────

export function computeKeywordRisk(
    keywords: string[],
    config: EngineConfig
): { risk: number; matched: string[] } {
    if (!keywords || keywords.length === 0) return { risk: 0, matched: [] };

    const matched: string[] = [];
    let maxRisk = 0;

    for (const kw of keywords) {
        const normalized = normalizeString(kw);
        if (config.high_risk_keywords[normalized] !== undefined) {
            const val = config.high_risk_keywords[normalized];
            maxRisk = Math.max(maxRisk, val);
            matched.push(`${normalized}(${val})`);
        } else {
            // Partial keyword match
            for (const [key, val] of Object.entries(config.high_risk_keywords)) {
                if (normalized.includes(key) || key.includes(normalized)) {
                    maxRisk = Math.max(maxRisk, val);
                    matched.push(`${normalized}~${key}(${val})`);
                    break; // one partial match per keyword is enough
                }
            }
        }
    }

    return { risk: round(maxRisk), matched };
}

// ── Priority Score ───────────────────────────────────────────

export interface ScoringResult {
    priorityScore: number;
    riskTier: RiskTier;
    explainability: ExplainabilityBreakdown;
}

export function computePriorityScore(
    input: Phase1Output,
    config: EngineConfig
): ScoringResult {
    const w = config.weights;

    // Normalize inputs
    const severity = normalizeSeverity(input.severity_score);
    const sentiment = sentimentToUrgency(input.sentiment_score);
    const confidence = input.category_confidence;

    // Context enrichment
    const locationResult = computeLocationRisk(
        input.entities.location,
        input.entities.landmark,
        config
    );
    const keywordResult = computeKeywordRisk(input.extracted_keywords, config);

    // Build component contributions
    const components: ComponentContribution[] = [
        {
            name: "severity",
            raw_value: round(severity),
            weight: w.severity,
            weighted_value: round(w.severity * severity),
        },
        {
            name: "sentiment_urgency",
            raw_value: round(sentiment),
            weight: w.sentiment,
            weighted_value: round(w.sentiment * sentiment),
        },
        {
            name: "location_risk",
            raw_value: locationResult.risk,
            weight: w.location_risk,
            weighted_value: round(w.location_risk * locationResult.risk),
        },
        {
            name: "category_confidence",
            raw_value: round(confidence),
            weight: w.confidence,
            weighted_value: round(w.confidence * confidence),
        },
        {
            name: "keyword_risk",
            raw_value: keywordResult.risk,
            weight: w.keyword_risk,
            weighted_value: round(w.keyword_risk * keywordResult.risk),
        },
    ];

    // Weighted sum
    const totalBeforeClamp = components.reduce(
        (sum, c) => sum + c.weighted_value,
        0
    );
    const priorityScore = round(Math.min(1, Math.max(0, totalBeforeClamp)));

    // Build formula string for transparency
    const formula = components
        .map((c) => `(${c.weight} × ${c.raw_value})`)
        .join(" + ");

    // Risk Tier
    const riskTier = classifyRiskTier(priorityScore, config.risk_tiers);

    return {
        priorityScore,
        riskTier,
        explainability: {
            components,
            formula: `P = ${formula} = ${round(totalBeforeClamp)}`,
            total_before_clamp: round(totalBeforeClamp),
        },
    };
}

// ── Risk Tier Classification ─────────────────────────────────

export function classifyRiskTier(
    score: number,
    thresholds: EngineConfig["risk_tiers"]
): RiskTier {
    if (score <= thresholds.low_max) return "Low";
    if (score <= thresholds.medium_max) return "Medium";
    if (score <= thresholds.high_max) return "High";
    return "Critical";
}
