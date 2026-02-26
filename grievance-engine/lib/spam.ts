// ============================================================
// Phase 4 — Multi-Layer Spam Detection Engine
// Six detection layers, all rule-based and explainable.
// Designed for future ML swap-in per layer.
// ============================================================

import type {
    Phase1Output,
    SpamAssessment,
    SpamFlag,
    SpamContext,
    EngineConfig,
} from "@/types";
import { normalizeString, round, clamp } from "./utils";

// ── Layer 1: Duplicate / Semantic Similarity ─────────────────
// Uses Jaccard similarity on extracted keywords against recent
// complaints. In production, swap with embedding cosine similarity.

function jaccardSimilarity(a: string[], b: string[]): number {
    if (a.length === 0 && b.length === 0) return 0;
    const setA = new Set(a.map((s) => normalizeString(s)));
    const setB = new Set(b.map((s) => normalizeString(s)));
    const intersection = new Set([...setA].filter((x) => setB.has(x)));
    const union = new Set([...setA, ...setB]);
    if (union.size === 0) return 0;
    return intersection.size / union.size;
}

function checkDuplicateSimilarity(
    input: Phase1Output,
    context: SpamContext,
    config: EngineConfig
): SpamFlag {
    const threshold = config.spam.similarity_threshold;
    let maxSim = 0;
    let matchId = "";

    for (const recent of context.recent_complaints) {
        const sim = jaccardSimilarity(input.extracted_keywords, recent.keywords);
        // Also check category + location match for extra signal
        const catMatch = normalizeString(input.category) === normalizeString(recent.category) ? 0.1 : 0;
        const locMatch = normalizeString(input.entities.location) === normalizeString(recent.location) ? 0.1 : 0;
        const combined = Math.min(1, sim + catMatch + locMatch);

        if (combined > maxSim) {
            maxSim = combined;
            matchId = recent.id;
        }
    }

    const triggered = maxSim >= threshold;
    return {
        layer: "duplicate_similarity",
        triggered,
        score: round(triggered ? maxSim : 0),
        reason: triggered
            ? `High similarity (${round(maxSim)}) with complaint ${matchId}`
            : "No near-duplicate detected",
    };
}

// ── Layer 2: User Trust Score ────────────────────────────────
// Formula: trust = verified_bonus - false_report_penalty + history_bonus
// Low trust → high spam contribution.

function checkUserTrust(
    context: SpamContext,
    config: EngineConfig
): SpamFlag {
    const user = context.user;

    // Base trust starts at 0.5
    let trust = 0.5;

    // Verified user bonus
    if (user.is_verified) trust += 0.25;

    // Complaint history: more real complaints = more trust (diminishing returns)
    const realComplaints = Math.max(0, user.total_complaints - user.false_reports);
    trust += Math.min(0.15, realComplaints * 0.01);

    // False report penalty
    const falseRate =
        user.total_complaints > 0
            ? user.false_reports / user.total_complaints
            : 0;
    trust -= falseRate * 0.4;

    trust = clamp(trust, 0, 1);

    // Spam contribution: low trust → high spam signal
    const spamSignal = 1 - trust;
    const triggered = trust < config.spam.trust_score_threshold;

    return {
        layer: "user_trust",
        triggered,
        score: round(triggered ? spamSignal : 0),
        reason: triggered
            ? `Low user trust score (${round(trust)}): verified=${user.is_verified}, false_rate=${round(falseRate)}`
            : `User trust acceptable (${round(trust)})`,
    };
}

// ── Layer 3: Rate Limiting & Temporal Analysis ───────────────

function checkRateLimit(
    context: SpamContext,
    config: EngineConfig
): SpamFlag {
    const windowMs = config.spam.rate_limit_window_ms;
    const maxComplaints = config.spam.rate_limit_max_complaints;
    const now = context.current_timestamp;

    // Count complaints from this user within the window
    const recentFromUser = context.recent_complaints.filter(
        (c) =>
            c.user_id === context.user.user_id &&
            now - c.timestamp <= windowMs
    );

    const count = recentFromUser.length;
    const triggered = count >= maxComplaints;

    // Score scales with how far over the limit they are
    const overageRatio = triggered
        ? Math.min(1, (count - maxComplaints + 1) / maxComplaints)
        : 0;

    return {
        layer: "rate_limiting",
        triggered,
        score: round(overageRatio),
        reason: triggered
            ? `Rate limit exceeded: ${count} complaints in window (max ${maxComplaints})`
            : `Within rate limit: ${count}/${maxComplaints}`,
    };
}

// ── Layer 4: Coordinated Attack Detection ────────────────────
// Detect clusters of complaints from different users that share
// similar location + keywords within a tight time window.

function checkCoordinatedAttack(
    input: Phase1Output,
    context: SpamContext,
    config: EngineConfig
): SpamFlag {
    const windowMs = config.spam.coordinated_time_window_ms;
    const minCluster = config.spam.coordinated_min_cluster_size;
    const now = context.current_timestamp;

    // Find recent complaints (from other users) that match location + keywords
    const cluster = context.recent_complaints.filter((c) => {
        if (c.user_id === context.user.user_id) return false; // exclude self
        if (now - c.timestamp > windowMs) return false; // outside window

        const locMatch =
            normalizeString(input.entities.location) ===
            normalizeString(c.location);
        const kwSim = jaccardSimilarity(input.extracted_keywords, c.keywords);

        return locMatch && kwSim >= 0.5;
    });

    const clusterSize = cluster.length + 1; // +1 for current complaint
    const triggered = clusterSize >= minCluster;

    return {
        layer: "coordinated_attack",
        triggered,
        score: round(
            triggered
                ? Math.min(1, (clusterSize - minCluster + 1) / minCluster)
                : 0
        ),
        reason: triggered
            ? `Coordinated pattern detected: ${clusterSize} similar complaints from different users in ${windowMs / 60000}min window`
            : `No coordination detected (cluster size ${clusterSize} < ${minCluster})`,
    };
}

// ── Layer 5: Geo-Consistency ─────────────────────────────────
// Flag if the reported location doesn't match the user's registered region.

function checkGeoConsistency(
    input: Phase1Output,
    context: SpamContext
): SpamFlag {
    const reportedLoc = normalizeString(input.entities.location);
    const userRegion = normalizeString(context.user.region);

    if (!reportedLoc || !userRegion) {
        return {
            layer: "geo_consistency",
            triggered: false,
            score: 0,
            reason: "Insufficient location data for geo-consistency check",
        };
    }

    // Simple check: does the reported location match the user's region?
    const consistent =
        reportedLoc.includes(userRegion) || userRegion.includes(reportedLoc);

    return {
        layer: "geo_consistency",
        triggered: !consistent,
        score: !consistent ? 0.3 : 0, // moderate signal, not definitive
        reason: !consistent
            ? `Geo mismatch: reported="${reportedLoc}", user_region="${userRegion}"`
            : `Location consistent with user region`,
    };
}

// ── Layer 6: Content Quality Heuristics ──────────────────────

function checkContentQuality(input: Phase1Output): SpamFlag {
    const issues: string[] = [];
    let score = 0;

    // Very few keywords may indicate insubstantial content
    if (input.extracted_keywords.length === 0) {
        score += 0.2;
        issues.push("no keywords extracted");
    } else if (input.extracted_keywords.length <= 1) {
        score += 0.1;
        issues.push("very few keywords");
    }

    // Very low confidence may indicate gibberish / unclear text
    if (input.category_confidence < 0.2) {
        score += 0.2;
        issues.push(`very low confidence (${input.category_confidence})`);
    }

    // Neutral sentiment on severe complaint is suspicious
    if (input.severity_score >= 8 && Math.abs(input.sentiment_score) < 0.1) {
        score += 0.15;
        issues.push("high severity but neutral sentiment (possible manipulation)");
    }

    const triggered = score >= 0.25;
    return {
        layer: "content_quality",
        triggered,
        score: round(Math.min(1, score)),
        reason:
            issues.length > 0
                ? `Content quality issues: ${issues.join("; ")}`
                : "Content quality acceptable",
    };
}

// ── Composite Spam Score ─────────────────────────────────────

export function computeSpamScore(
    input: Phase1Output,
    context: SpamContext,
    config: EngineConfig
): SpamAssessment {
    // Layer weights for aggregation
    const layerWeights: Record<string, number> = {
        duplicate_similarity: 0.30,
        user_trust: 0.20,
        rate_limiting: 0.20,
        coordinated_attack: 0.15,
        geo_consistency: 0.05,
        content_quality: 0.10,
    };

    const flags: SpamFlag[] = [
        checkDuplicateSimilarity(input, context, config),
        checkUserTrust(context, config),
        checkRateLimit(context, config),
        checkCoordinatedAttack(input, context, config),
        checkGeoConsistency(input, context),
        checkContentQuality(input),
    ];

    // Weighted aggregation
    let spamScore = 0;
    for (const flag of flags) {
        const w = layerWeights[flag.layer] ?? 0;
        spamScore += w * flag.score;
    }
    spamScore = round(clamp(spamScore, 0, 1));

    const isSpam = spamScore >= config.spam.overall_spam_threshold;
    const requiresManualReview =
        spamScore >= config.spam.manual_review_threshold && !isSpam;

    return {
        spam_score: spamScore,
        is_spam: isSpam,
        flags,
        requires_manual_review: requiresManualReview,
    };
}

// ── Adjust Priority ──────────────────────────────────────────

export function adjustPriority(
    basePriority: number,
    spamScore: number
): number {
    return round(basePriority * (1 - spamScore));
}
