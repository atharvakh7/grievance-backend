// ============================================================
// AI-Powered Public Grievance Classifier — Utility Functions
// Input validation, normalization, and shared helpers.
// ============================================================

import type { Phase1Output, Entities, DepartmentProbability } from "@/types";

// ── Clamp ────────────────────────────────────────────────────

export function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

// ── Normalize severity 0–10 → 0–1 ───────────────────────────

export function normalizeSeverity(score: number): number {
    if (typeof score !== "number" || isNaN(score)) return 0;
    return clamp(score / 10, 0, 1);
}

// ── Convert sentiment score to urgency (absolute value) ──────

export function sentimentToUrgency(score: number): number {
    if (typeof score !== "number" || isNaN(score)) return 0;
    return clamp(Math.abs(score), 0, 1);
}

// ── Round to N decimal places ────────────────────────────────

export function round(value: number, decimals: number = 4): number {
    const factor = Math.pow(10, decimals);
    return Math.round(value * factor) / factor;
}

// ── Safe string normalizer ───────────────────────────────────

export function normalizeString(s: unknown): string {
    if (typeof s === "string") return s.trim().toLowerCase();
    return "";
}

// ── Validate & sanitize Phase 1 input ────────────────────────
// Returns a fully populated Phase1Output with safe defaults.

export function validatePhase1Input(raw: unknown): Phase1Output {
    const obj = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
        string,
        unknown
    >;

    const entities = (
        typeof obj.entities === "object" && obj.entities !== null
            ? obj.entities
            : {}
    ) as Record<string, unknown>;

    const safeEntities: Entities = {
        location: normalizeString(entities.location),
        landmark: normalizeString(entities.landmark),
    };

    // department_probabilities
    let deptProbs: DepartmentProbability[] = [];
    if (Array.isArray(obj.department_probabilities)) {
        deptProbs = obj.department_probabilities
            .filter(
                (d: unknown) =>
                    typeof d === "object" &&
                    d !== null &&
                    typeof (d as Record<string, unknown>).department === "string" &&
                    typeof (d as Record<string, unknown>).probability === "number"
            )
            .map((d: unknown) => {
                const dp = d as Record<string, unknown>;
                return {
                    department: String(dp.department),
                    probability: clamp(Number(dp.probability), 0, 1),
                };
            });
    }

    // extracted_keywords
    let keywords: string[] = [];
    if (Array.isArray(obj.extracted_keywords)) {
        keywords = obj.extracted_keywords
            .filter((k: unknown) => typeof k === "string")
            .map((k: unknown) => normalizeString(k))
            .filter((k: string) => k.length > 0);
    }

    return {
        category: normalizeString(obj.category) || "unknown",
        subcategory: normalizeString(obj.subcategory) || "",
        category_confidence: clamp(
            typeof obj.category_confidence === "number"
                ? obj.category_confidence
                : 0,
            0,
            1
        ),
        sentiment_score: clamp(
            typeof obj.sentiment_score === "number" ? obj.sentiment_score : 0,
            -1,
            1
        ),
        severity_score: clamp(
            typeof obj.severity_score === "number" ? obj.severity_score : 0,
            0,
            10
        ),
        extracted_keywords: keywords,
        entities: safeEntities,
        department_probabilities: deptProbs,
    };
}
