// ============================================================
// Phase 3 — Smart Routing Engine
// Department resolution, geo-zone mapping, workload-aware
// officer assignment, and escalation determination.
// ============================================================

import type {
    Phase1Output,
    EngineConfig,
    RiskTier,
    RoutingResult,
    EscalationLevel,
    OfficerProfile,
} from "@/types";
import { normalizeString } from "./utils";

// ── Department Resolution ────────────────────────────────────
// 1. Use department_probabilities (pick highest probability).
// 2. Fallback: map category → department from config.
// 3. Final fallback: "General Administration".

export function resolveDepartment(
    input: Phase1Output,
    config: EngineConfig
): { department: string; method: string } {
    // Method 1: department_probabilities
    if (input.department_probabilities.length > 0) {
        const sorted = [...input.department_probabilities].sort(
            (a, b) => b.probability - a.probability
        );
        const top = sorted[0];
        if (top.probability > 0) {
            return {
                department: top.department,
                method: `department_probabilities (p=${top.probability})`,
            };
        }
    }

    // Method 2: category → department map
    const cat = normalizeString(input.category);
    if (cat && config.department_category_map[cat]) {
        return {
            department: config.department_category_map[cat],
            method: `category_map ("${cat}")`,
        };
    }

    // Method 3: partial match on category
    for (const [key, dept] of Object.entries(config.department_category_map)) {
        if (cat.includes(key) || key.includes(cat)) {
            return {
                department: dept,
                method: `category_map partial ("${key}")`,
            };
        }
    }

    // Fallback
    return {
        department: "General Administration",
        method: "fallback (no match found)",
    };
}

// ── Zone Resolution ──────────────────────────────────────────

export function resolveZone(
    location: string,
    landmark: string,
    config: EngineConfig
): { zone: string; matchedKey: string } {
    const loc = normalizeString(location);
    const lm = normalizeString(landmark);

    // Direct location match
    if (loc && config.zone_map[loc]) {
        return { zone: config.zone_map[loc].zone, matchedKey: loc };
    }

    // Partial location match
    for (const [key, mapping] of Object.entries(config.zone_map)) {
        if (key === "default") continue;
        if (loc && (loc.includes(key) || key.includes(loc))) {
            return { zone: mapping.zone, matchedKey: key };
        }
    }

    // Landmark-based match (less precise but useful)
    if (lm) {
        for (const [key, mapping] of Object.entries(config.zone_map)) {
            if (key === "default") continue;
            if (lm.includes(key) || key.includes(lm)) {
                return { zone: mapping.zone, matchedKey: `landmark~${key}` };
            }
        }
    }

    // Default zone
    const defaultMapping = config.zone_map["default"];
    return {
        zone: defaultMapping?.zone ?? "Zone-Central",
        matchedKey: "default",
    };
}

// ── Workload-Aware Officer Assignment ────────────────────────
// Pick the officer in the resolved zone/department with the
// lowest active_cases who hasn't exceeded max_cases.
// For Critical/High escalation, prefer Senior/Head rank.

export function assignOfficer(
    zone: string,
    department: string,
    escalationLevel: EscalationLevel,
    officers: OfficerProfile[]
): { officer: OfficerProfile | null; method: string } {
    // Filter candidates: matching zone OR department
    let candidates = officers.filter(
        (o) =>
            o.active_cases < o.max_cases &&
            (normalizeString(o.zone) === normalizeString(zone) ||
                normalizeString(o.department) === normalizeString(department))
    );

    // For senior/emergency escalation, prefer higher-rank officers
    if (escalationLevel === "Senior" || escalationLevel === "Emergency") {
        const seniorCandidates = candidates.filter(
            (o) => o.rank === "Senior" || o.rank === "Head"
        );
        if (seniorCandidates.length > 0) {
            candidates = seniorCandidates;
        }
    }

    if (candidates.length === 0) {
        // Broaden: any officer with capacity
        const anyCandidates = officers.filter(
            (o) => o.active_cases < o.max_cases
        );
        if (anyCandidates.length === 0) {
            return { officer: null, method: "no officers available (all at capacity)" };
        }
        // Sort by least loaded
        anyCandidates.sort((a, b) => a.active_cases - b.active_cases);
        return {
            officer: anyCandidates[0],
            method: "fallback (no zone/dept match, assigned least loaded officer)",
        };
    }

    // Sort by least loaded
    candidates.sort((a, b) => a.active_cases - b.active_cases);
    return {
        officer: candidates[0],
        method: `workload-aware (zone=${zone}, ${candidates.length} candidates)`,
    };
}

// ── Escalation Determination ─────────────────────────────────

export function determineEscalation(
    riskTier: RiskTier,
    config: EngineConfig
): EscalationLevel {
    return config.escalation_map[riskTier] ?? "Standard";
}

// ── Main Routing Function ────────────────────────────────────

export interface RoutingDetails {
    result: RoutingResult;
    department_method: string;
    zone_matched_key: string;
    officer_method: string;
}

export function routeComplaint(
    input: Phase1Output,
    riskTier: RiskTier,
    config: EngineConfig
): RoutingDetails {
    // 1. Resolve department
    const deptResult = resolveDepartment(input, config);

    // 2. Resolve zone
    const zoneResult = resolveZone(
        input.entities.location,
        input.entities.landmark,
        config
    );

    // 3. Determine escalation
    const escalation = determineEscalation(riskTier, config);

    // 4. Assign officer
    const officerResult = assignOfficer(
        zoneResult.zone,
        deptResult.department,
        escalation,
        config.officers
    );

    return {
        result: {
            department: deptResult.department,
            assigned_officer: officerResult.officer
                ? `${officerResult.officer.name} (${officerResult.officer.id})`
                : "Unassigned — escalate to supervisor",
            zone: zoneResult.zone,
            escalation_level: escalation,
        },
        department_method: deptResult.method,
        zone_matched_key: zoneResult.matchedKey,
        officer_method: officerResult.method,
    };
}
