// ============================================================
// AI-Powered Public Grievance Classifier — Configuration
// All weights, thresholds, mappings, and SOP rules live here.
// Policy-makers can tune these without modifying engine code.
// ============================================================

import type { EngineConfig } from "@/types";

const config: EngineConfig = {
    // ── Priority Weights (must sum ≈ 1.0) ────────────────────
    weights: {
        severity: 0.35,
        sentiment: 0.20,
        location_risk: 0.15,
        confidence: 0.15,
        keyword_risk: 0.15,
    },

    // ── Risk Tier Boundaries ──────────────────────────────────
    risk_tiers: {
        low_max: 0.3,
        medium_max: 0.6,
        high_max: 0.8,
        // > 0.8 → Critical
    },

    // ── Sensitive Locations (location string → risk multiplier 0–1) ─
    sensitive_locations: {
        "mumbai": 0.7,
        "delhi": 0.8,
        "chennai": 0.6,
        "kolkata": 0.6,
        "bangalore": 0.5,
        "hyderabad": 0.5,
        "pune": 0.4,
        "lucknow": 0.5,
        "jaipur": 0.4,
        "ahmedabad": 0.4,
        "slum area": 0.9,
        "industrial zone": 0.8,
        "flood zone": 1.0,
        "earthquake zone": 1.0,
        "border area": 0.9,
    },

    // ── Sensitive Landmarks ────────────────────────────────────
    sensitive_landmarks: {
        "hospital": 0.9,
        "school": 0.9,
        "government office": 0.7,
        "railway station": 0.7,
        "bus stand": 0.5,
        "temple": 0.6,
        "mosque": 0.6,
        "church": 0.6,
        "market": 0.5,
        "dam": 0.8,
        "power plant": 0.9,
        "water treatment plant": 0.9,
    },

    // ── High-Risk Keywords (keyword → additive weight 0–1) ────
    high_risk_keywords: {
        "death": 1.0,
        "fire": 0.9,
        "flood": 0.9,
        "collapse": 0.9,
        "explosion": 1.0,
        "electrocution": 1.0,
        "epidemic": 1.0,
        "outbreak": 0.9,
        "contamination": 0.8,
        "hazardous": 0.8,
        "emergency": 0.8,
        "dangerous": 0.7,
        "injury": 0.7,
        "threat": 0.6,
        "corruption": 0.6,
        "bribe": 0.6,
        "illegal": 0.6,
        "pollution": 0.5,
        "sewage": 0.5,
        "broken": 0.3,
        "delay": 0.2,
        "pothole": 0.3,
        "garbage": 0.4,
        "stench": 0.4,
    },

    // ── Department ↔ Category Mapping ─────────────────────────
    department_category_map: {
        "electricity": "Electricity Department",
        "water supply": "Water Supply Department",
        "roads": "Public Works Department",
        "sanitation": "Sanitation Department",
        "health": "Health Department",
        "education": "Education Department",
        "law and order": "Police Department",
        "transport": "Transport Department",
        "housing": "Housing Department",
        "environment": "Environment Department",
        "tax": "Revenue Department",
        "social welfare": "Social Welfare Department",
        "public grievance": "General Administration",
        "corruption": "Anti-Corruption Bureau",
        "infrastructure": "Public Works Department",
    },

    // ── Zone Mapping (location → zone + officer pool) ─────────
    zone_map: {
        "mumbai": { zone: "Zone-West-1", officers: ["OFF-001", "OFF-002", "OFF-003"] },
        "delhi": { zone: "Zone-North-1", officers: ["OFF-004", "OFF-005", "OFF-006"] },
        "chennai": { zone: "Zone-South-1", officers: ["OFF-007", "OFF-008"] },
        "kolkata": { zone: "Zone-East-1", officers: ["OFF-009", "OFF-010"] },
        "bangalore": { zone: "Zone-South-2", officers: ["OFF-011", "OFF-012"] },
        "hyderabad": { zone: "Zone-South-3", officers: ["OFF-013", "OFF-014"] },
        "pune": { zone: "Zone-West-2", officers: ["OFF-015", "OFF-016"] },
        "lucknow": { zone: "Zone-North-2", officers: ["OFF-017", "OFF-018"] },
        "default": { zone: "Zone-Central", officers: ["OFF-100", "OFF-101"] },
    },

    // ── Escalation Rules ──────────────────────────────────────
    escalation_map: {
        "Low": "Standard",
        "Medium": "Elevated",
        "High": "Senior",
        "Critical": "Emergency",
    },

    // ── Officer Roster ─────────────────────────────────────────
    officers: [
        { id: "OFF-001", name: "Rajesh Kumar", department: "Electricity Department", zone: "Zone-West-1", active_cases: 5, max_cases: 20, rank: "Junior" },
        { id: "OFF-002", name: "Priya Sharma", department: "Water Supply Department", zone: "Zone-West-1", active_cases: 3, max_cases: 20, rank: "Senior" },
        { id: "OFF-003", name: "Anil Mehta", department: "Public Works Department", zone: "Zone-West-1", active_cases: 12, max_cases: 15, rank: "Head" },
        { id: "OFF-004", name: "Sunita Verma", department: "Health Department", zone: "Zone-North-1", active_cases: 7, max_cases: 20, rank: "Senior" },
        { id: "OFF-005", name: "Vikram Singh", department: "Police Department", zone: "Zone-North-1", active_cases: 10, max_cases: 20, rank: "Senior" },
        { id: "OFF-006", name: "Neha Gupta", department: "Sanitation Department", zone: "Zone-North-1", active_cases: 2, max_cases: 20, rank: "Junior" },
        { id: "OFF-007", name: "Karthik Rajan", department: "Electricity Department", zone: "Zone-South-1", active_cases: 8, max_cases: 20, rank: "Senior" },
        { id: "OFF-008", name: "Lakshmi Iyer", department: "Education Department", zone: "Zone-South-1", active_cases: 1, max_cases: 20, rank: "Junior" },
        { id: "OFF-009", name: "Debashish Roy", department: "Transport Department", zone: "Zone-East-1", active_cases: 6, max_cases: 20, rank: "Senior" },
        { id: "OFF-010", name: "Mitali Das", department: "Housing Department", zone: "Zone-East-1", active_cases: 4, max_cases: 20, rank: "Junior" },
        { id: "OFF-011", name: "Ganesh Rao", department: "Environment Department", zone: "Zone-South-2", active_cases: 9, max_cases: 20, rank: "Senior" },
        { id: "OFF-012", name: "Fatima Begum", department: "Social Welfare Department", zone: "Zone-South-2", active_cases: 2, max_cases: 20, rank: "Junior" },
        { id: "OFF-013", name: "Ravi Teja", department: "Revenue Department", zone: "Zone-South-3", active_cases: 7, max_cases: 20, rank: "Senior" },
        { id: "OFF-014", name: "Sravani Reddy", department: "General Administration", zone: "Zone-South-3", active_cases: 3, max_cases: 20, rank: "Junior" },
        { id: "OFF-015", name: "Amol Patil", department: "Anti-Corruption Bureau", zone: "Zone-West-2", active_cases: 11, max_cases: 15, rank: "Head" },
        { id: "OFF-016", name: "Sneha Joshi", department: "Public Works Department", zone: "Zone-West-2", active_cases: 4, max_cases: 20, rank: "Junior" },
        { id: "OFF-017", name: "Mahesh Tiwari", department: "Health Department", zone: "Zone-North-2", active_cases: 5, max_cases: 20, rank: "Senior" },
        { id: "OFF-018", name: "Asha Mishra", department: "Water Supply Department", zone: "Zone-North-2", active_cases: 6, max_cases: 20, rank: "Junior" },
        { id: "OFF-100", name: "Central Coordinator A", department: "General Administration", zone: "Zone-Central", active_cases: 8, max_cases: 25, rank: "Senior" },
        { id: "OFF-101", name: "Central Coordinator B", department: "General Administration", zone: "Zone-Central", active_cases: 3, max_cases: 25, rank: "Junior" },
    ],

    // ── SOP Rules ──────────────────────────────────────────────
    sop_rules: [
        {
            category: "electricity",
            subcategory: "hazard",
            min_severity: 7,
            actions: [
                { step: 1, action: "Dispatch emergency electrical team immediately", responsible_party: "Electricity Department" },
                { step: 2, action: "Cordon off the affected area within 30 minutes", responsible_party: "Local Police" },
                { step: 3, action: "Conduct safety inspection and file incident report", responsible_party: "Safety Inspector" },
                { step: 4, action: "Restore power after safety clearance", responsible_party: "Electricity Department" },
            ],
            estimated_response_time: "1 hour",
        },
        {
            category: "electricity",
            subcategory: "outage",
            min_severity: 3,
            actions: [
                { step: 1, action: "Log outage and identify affected circuit", responsible_party: "Control Room" },
                { step: 2, action: "Dispatch repair crew to restore power", responsible_party: "Electricity Department" },
                { step: 3, action: "Notify affected residents with ETA", responsible_party: "Public Relations" },
            ],
            estimated_response_time: "4 hours",
        },
        {
            category: "health",
            subcategory: "outbreak",
            min_severity: 6,
            actions: [
                { step: 1, action: "Deploy medical team for on-ground assessment", responsible_party: "Health Department" },
                { step: 2, action: "Set up temporary medical camp", responsible_party: "District Medical Officer" },
                { step: 3, action: "Begin contact tracing and containment", responsible_party: "Epidemiology Unit" },
                { step: 4, action: "Issue public health advisory", responsible_party: "Public Health Office" },
            ],
            estimated_response_time: "2 hours",
        },
        {
            category: "health",
            subcategory: "contamination",
            min_severity: 5,
            actions: [
                { step: 1, action: "Collect samples for lab analysis", responsible_party: "Health Inspector" },
                { step: 2, action: "Issue advisory to avoid consumption", responsible_party: "Public Health Office" },
                { step: 3, action: "Identify and shut contamination source", responsible_party: "Environment Department" },
            ],
            estimated_response_time: "6 hours",
        },
        {
            category: "water supply",
            subcategory: "contamination",
            min_severity: 5,
            actions: [
                { step: 1, action: "Shut off contaminated water supply line", responsible_party: "Water Supply Department" },
                { step: 2, action: "Arrange alternative water supply (tankers)", responsible_party: "Municipal Corporation" },
                { step: 3, action: "Test water quality and identify source", responsible_party: "Water Quality Lab" },
                { step: 4, action: "Flush and restore safe supply", responsible_party: "Water Supply Department" },
            ],
            estimated_response_time: "4 hours",
        },
        {
            category: "water supply",
            subcategory: "shortage",
            min_severity: 3,
            actions: [
                { step: 1, action: "Assess shortage area and demand", responsible_party: "Water Supply Department" },
                { step: 2, action: "Deploy water tankers", responsible_party: "Municipal Corporation" },
                { step: 3, action: "Schedule supply restoration", responsible_party: "Water Supply Department" },
            ],
            estimated_response_time: "8 hours",
        },
        {
            category: "roads",
            subcategory: "pothole",
            min_severity: 2,
            actions: [
                { step: 1, action: "Survey and mark pothole locations", responsible_party: "Public Works Department" },
                { step: 2, action: "Schedule repair crew", responsible_party: "Road Maintenance Division" },
                { step: 3, action: "Complete repair and verify", responsible_party: "Public Works Department" },
            ],
            estimated_response_time: "48 hours",
        },
        {
            category: "roads",
            subcategory: "collapse",
            min_severity: 7,
            actions: [
                { step: 1, action: "Evacuate affected area immediately", responsible_party: "Disaster Management" },
                { step: 2, action: "Cordon off collapse zone", responsible_party: "Local Police" },
                { step: 3, action: "Deploy structural assessment team", responsible_party: "Structural Engineering Division" },
                { step: 4, action: "Begin emergency repairs", responsible_party: "Public Works Department" },
            ],
            estimated_response_time: "2 hours",
        },
        {
            category: "sanitation",
            subcategory: "garbage",
            min_severity: 2,
            actions: [
                { step: 1, action: "Assign sanitation crew for cleanup", responsible_party: "Sanitation Department" },
                { step: 2, action: "Ensure regular collection schedule", responsible_party: "Ward Supervisor" },
            ],
            estimated_response_time: "24 hours",
        },
        {
            category: "sanitation",
            subcategory: "sewage",
            min_severity: 4,
            actions: [
                { step: 1, action: "Dispatch drainage maintenance crew", responsible_party: "Sanitation Department" },
                { step: 2, action: "Clear blockage and sanitize area", responsible_party: "Drainage Division" },
                { step: 3, action: "Spray disinfectant in affected area", responsible_party: "Health Department" },
            ],
            estimated_response_time: "12 hours",
        },
        {
            category: "law and order",
            subcategory: "threat",
            min_severity: 6,
            actions: [
                { step: 1, action: "Register FIR and assign investigating officer", responsible_party: "Police Department" },
                { step: 2, action: "Deploy patrol unit to area", responsible_party: "Local Police Station" },
                { step: 3, action: "Provide protection to complainant if needed", responsible_party: "Police Department" },
            ],
            estimated_response_time: "1 hour",
        },
        {
            category: "corruption",
            subcategory: "",
            min_severity: 4,
            actions: [
                { step: 1, action: "Log complaint in confidential register", responsible_party: "Anti-Corruption Bureau" },
                { step: 2, action: "Assign investigating officer", responsible_party: "ACB Head" },
                { step: 3, action: "Conduct preliminary inquiry", responsible_party: "Investigation Team" },
                { step: 4, action: "File report with appropriate authority", responsible_party: "Vigilance Commissioner" },
            ],
            estimated_response_time: "72 hours",
        },
        {
            category: "environment",
            subcategory: "pollution",
            min_severity: 4,
            actions: [
                { step: 1, action: "Collect environmental samples", responsible_party: "Environment Department" },
                { step: 2, action: "Identify pollution source", responsible_party: "Pollution Control Board" },
                { step: 3, action: "Issue notice to violator", responsible_party: "Environment Department" },
            ],
            estimated_response_time: "24 hours",
        },
    ],

    // ── Spam Detection Thresholds ──────────────────────────────
    spam: {
        similarity_threshold: 0.7,
        rate_limit_window_ms: 3600000, // 1 hour
        rate_limit_max_complaints: 5,
        trust_score_threshold: 0.3,
        coordinated_min_cluster_size: 3,
        coordinated_time_window_ms: 1800000, // 30 minutes
        overall_spam_threshold: 0.6,
        manual_review_threshold: 0.4,
    },
};

export default config;
