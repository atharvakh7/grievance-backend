// ============================================================
// Phase 3 — SOP / Recommended Action Engine
// Maps category + subcategory + severity to actionable steps.
// ============================================================

import type {
    Phase1Output,
    EngineConfig,
    RiskTier,
    RecommendedAction,
    SOPRule,
} from "@/types";
import { normalizeString } from "./utils";

// ── Match SOP Rule ───────────────────────────────────────────
// Finds the best-matching SOP rule by:
// 1. Exact category + subcategory + severity >= min_severity → best match
// 2. Exact category + any subcategory → partial match
// 3. Fallback generic actions

export function matchSOPRule(
    category: string,
    subcategory: string,
    severity: number,
    config: EngineConfig
): { rule: SOPRule | null; matchType: string } {
    const cat = normalizeString(category);
    const subcat = normalizeString(subcategory);

    let bestMatch: SOPRule | null = null;
    let matchType = "none";

    // Pass 1: exact category + subcategory + severity qualifies
    for (const rule of config.sop_rules) {
        const rCat = normalizeString(rule.category);
        const rSub = normalizeString(rule.subcategory);

        if (rCat === cat && rSub === subcat && severity >= rule.min_severity) {
            bestMatch = rule;
            matchType = "exact";
            break;
        }
    }

    // Pass 2: exact category + partial subcategory match
    if (!bestMatch) {
        for (const rule of config.sop_rules) {
            const rCat = normalizeString(rule.category);
            const rSub = normalizeString(rule.subcategory);

            if (rCat === cat && severity >= rule.min_severity) {
                // Partial subcategory: either empty rule subcategory (catch-all) or partial string match
                if (!rSub || subcat.includes(rSub) || rSub.includes(subcat)) {
                    bestMatch = rule;
                    matchType = "partial_subcategory";
                    break;
                }
            }
        }
    }

    // Pass 3: category partial match
    if (!bestMatch) {
        for (const rule of config.sop_rules) {
            const rCat = normalizeString(rule.category);
            if (
                (cat.includes(rCat) || rCat.includes(cat)) &&
                severity >= rule.min_severity
            ) {
                bestMatch = rule;
                matchType = "partial_category";
                break;
            }
        }
    }

    return { rule: bestMatch, matchType };
}

// ── Generate Actions ─────────────────────────────────────────

export interface SOPResult {
    actions: RecommendedAction[];
    estimated_response_time: string;
    sop_match_type: string;
}

export function generateActions(
    input: Phase1Output,
    riskTier: RiskTier,
    config: EngineConfig
): SOPResult {
    const { rule, matchType } = matchSOPRule(
        input.category,
        input.subcategory,
        input.severity_score,
        config
    );

    if (rule) {
        let actions = [...rule.actions];

        // For Critical risk tier, prepend an emergency coordination step
        if (riskTier === "Critical") {
            actions = [
                {
                    step: 0,
                    action: "PRIORITY: Activate emergency response coordination",
                    responsible_party: "Emergency Control Room",
                },
                ...actions.map((a) => ({ ...a, step: a.step + 1 })),
            ];
        }

        // For High risk tier, append an escalation step
        if (riskTier === "High" || riskTier === "Critical") {
            actions.push({
                step: actions.length + 1,
                action: "Escalate to senior authority for oversight and review",
                responsible_party: "Department Head",
            });
        }

        // Adjust response time for critical
        let responseTime = rule.estimated_response_time;
        if (riskTier === "Critical") {
            responseTime = halveResponseTime(responseTime);
        }

        return {
            actions,
            estimated_response_time: responseTime,
            sop_match_type: matchType,
        };
    }

    // Fallback: generic actions
    return generateFallbackActions(input, riskTier);
}

// ── Fallback Actions ─────────────────────────────────────────

function generateFallbackActions(
    input: Phase1Output,
    riskTier: RiskTier
): SOPResult {
    const actions: RecommendedAction[] = [
        {
            step: 1,
            action: `Log complaint under category "${input.category}" for review`,
            responsible_party: "Receiving Office",
        },
        {
            step: 2,
            action: "Assign to relevant departmental officer for assessment",
            responsible_party: "Department Coordinator",
        },
        {
            step: 3,
            action: "Conduct on-ground verification and prepare report",
            responsible_party: "Field Officer",
        },
        {
            step: 4,
            action: "Take corrective action based on assessment report",
            responsible_party: "Department Head",
        },
        {
            step: 5,
            action: "Notify complainant of resolution and close ticket",
            responsible_party: "Public Relations",
        },
    ];

    // Determine response time based on risk
    const responseTimes: Record<RiskTier, string> = {
        Low: "72 hours",
        Medium: "48 hours",
        High: "24 hours",
        Critical: "6 hours",
    };

    return {
        actions,
        estimated_response_time: responseTimes[riskTier],
        sop_match_type: "fallback_generic",
    };
}

// ── Helper: Halve a response time string ─────────────────────

function halveResponseTime(time: string): string {
    const match = time.match(/^(\d+)\s*(hour|hours|hr|hrs|day|days|minute|minutes|min|mins)$/i);
    if (!match) return time;

    let value = parseInt(match[1], 10);
    const unit = match[2].toLowerCase();

    // Convert to minutes
    let minutes: number;
    if (unit.startsWith("day")) {
        minutes = value * 24 * 60;
    } else if (unit.startsWith("hour") || unit.startsWith("hr")) {
        minutes = value * 60;
    } else {
        minutes = value;
    }

    // Halve
    minutes = Math.max(15, Math.floor(minutes / 2));

    // Convert back
    if (minutes >= 1440) {
        return `${Math.round(minutes / 1440)} days`;
    } else if (minutes >= 60) {
        return `${Math.round(minutes / 60)} hours`;
    }
    return `${minutes} minutes`;
}
