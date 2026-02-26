// ============================================================
// POST /api/decision-engine
// Main pipeline: validate → spam → score → route → SOP → log
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { validatePhase1Input, round } from "@/lib/utils";
import config from "@/lib/config";
import { computePriorityScore } from "@/lib/scoring";
import { computeSpamScore, adjustPriority } from "@/lib/spam";
import { routeComplaint } from "@/lib/routing";
import { generateActions } from "@/lib/sop";
import type {
    DecisionEngineResult,
    AuditLogEntry,
    SpamContext,
} from "@/types";

// ── Engine version ───────────────────────────────────────────
const ENGINE_VERSION = "2.0.0";

// ── Default spam context (when no DB / user context provided) ─
function buildDefaultSpamContext(
    body: Record<string, unknown>
): SpamContext {
    // If the caller supplies user & recent_complaints alongside the
    // Phase 1 output, use them. Otherwise fall back to safe defaults.
    const rawUser = body.user_context as Record<string, unknown> | undefined;
    const rawRecent = body.recent_complaints as unknown[] | undefined;

    return {
        user: {
            user_id: String(rawUser?.user_id ?? "anonymous"),
            is_verified: Boolean(rawUser?.is_verified ?? false),
            total_complaints: Number(rawUser?.total_complaints ?? 0),
            false_reports: Number(rawUser?.false_reports ?? 0),
            region: String(rawUser?.region ?? ""),
        },
        recent_complaints: Array.isArray(rawRecent)
            ? rawRecent.map((r: unknown) => {
                const rc = r as Record<string, unknown>;
                return {
                    id: String(rc.id ?? ""),
                    user_id: String(rc.user_id ?? ""),
                    keywords: Array.isArray(rc.keywords)
                        ? (rc.keywords as string[])
                        : [],
                    location: String(rc.location ?? ""),
                    landmark: String(rc.landmark ?? ""),
                    category: String(rc.category ?? ""),
                    timestamp: Number(rc.timestamp ?? 0),
                };
            })
            : [],
        current_timestamp: Date.now(),
    };
}

// ── POST Handler ─────────────────────────────────────────────

export async function POST(request: NextRequest) {
    const startTime = Date.now();

    try {
        // 1. Parse request body
        const body = await request.json();

        // 2. Validate & normalize Phase 1 input
        const input = validatePhase1Input(body);

        // 3. Build spam context
        const spamContext = buildDefaultSpamContext(body);

        // 4. Spam detection (Phase 4)
        const spamAssessment = computeSpamScore(input, spamContext, config);

        // 5. Priority scoring (Phase 2)
        const scoring = computePriorityScore(input, config);

        // 6. Adjust priority based on spam score
        const adjustedPriority = adjustPriority(
            scoring.priorityScore,
            spamAssessment.spam_score
        );

        // 7. Smart routing (Phase 3)
        // Use adjusted risk tier if spam significantly lowers the score
        const effectiveRiskTier = scoring.riskTier;
        const routing = routeComplaint(input, effectiveRiskTier, config);

        // 8. SOP / Recommended actions (Phase 3)
        const sopResult = generateActions(input, effectiveRiskTier, config);

        // 9. Build final result
        const complaintId = uuidv4();
        const processedAt = new Date().toISOString();

        const result: DecisionEngineResult = {
            complaint_id: complaintId,
            priority_score: scoring.priorityScore,
            risk_tier: scoring.riskTier,
            spam_score: spamAssessment.spam_score,
            adjusted_priority: adjustedPriority,
            explainability: scoring.explainability,
            spam_assessment: spamAssessment,
            routing: routing.result,
            recommended_actions: sopResult.actions,
            estimated_response_time: sopResult.estimated_response_time,
            processed_at: processedAt,
            engine_version: ENGINE_VERSION,
        };

        // 10. Audit log (console for now; swap with DB insert in production)
        const processingTime = Date.now() - startTime;
        const auditLog: AuditLogEntry = {
            complaint_id: complaintId,
            timestamp: processedAt,
            input_snapshot: input,
            result_snapshot: result,
            processing_time_ms: processingTime,
        };
        console.log(
            "[AUDIT]",
            JSON.stringify({
                complaint_id: auditLog.complaint_id,
                processing_time_ms: auditLog.processing_time_ms,
                risk_tier: result.risk_tier,
                spam_score: result.spam_score,
                priority: result.priority_score,
                adjusted: result.adjusted_priority,
                department: result.routing.department,
                escalation: result.routing.escalation_level,
            })
        );

        // 11. Return response
        return NextResponse.json(result, { status: 200 });
    } catch (error: unknown) {
        const message =
            error instanceof Error ? error.message : "Internal server error";
        console.error("[DECISION-ENGINE ERROR]", message);

        return NextResponse.json(
            {
                error: "Decision engine processing failed",
                detail: message,
                engine_version: ENGINE_VERSION,
            },
            { status: 500 }
        );
    }
}

// ── GET Handler (health check) ───────────────────────────────

export async function GET() {
    return NextResponse.json({
        status: "healthy",
        engine_version: ENGINE_VERSION,
        modules: [
            "scoring (Phase 2)",
            "spam_detection (Phase 4)",
            "routing (Phase 3)",
            "sop_actions (Phase 3)",
        ],
        config_summary: {
            weights: config.weights,
            risk_tiers: config.risk_tiers,
            spam_thresholds: config.spam,
            departments_configured: Object.keys(config.department_category_map).length,
            sop_rules_configured: config.sop_rules.length,
            officers_configured: config.officers.length,
        },
    });
}
