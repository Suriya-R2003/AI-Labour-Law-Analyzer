"""
Report Service
==============
Enterprise compliance report generator for the AI Labour Law Change Analyzer.

Generates professional PDF and DOCX reports with:
- Cover page with company name, date, and report ID
- Executive summary with risk and compliance score
- Dashboard snapshot with rendered chart images
- Detailed change analysis with risk/urgency indicators
- Compliance checklist with checkboxes
- Executive recommendations grouped by urgency
- Appendix with comparison summary and system info

Uses:
- ReportLab for PDF generation
- python-docx for DOCX generation
- matplotlib for rendering charts as images
"""

import json
import os
import uuid
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from typing import Optional

import matplotlib
matplotlib.use("Agg")  # Non-interactive backend
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch, mm
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_JUSTIFY, TA_RIGHT
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, Image, HRFlowable, KeepTogether, ListFlowable, ListItem,
)
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor

from docx import Document
from docx.shared import Inches, Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.style import WD_STYLE_TYPE

# ─── Configuration ────────────────────────────────────────────────────────────────

REPORTS_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "reports"
REPORTS_DIR.mkdir(parents=True, exist_ok=True)

APP_VERSION = "6.0"

# Color palette
COLORS = {
    "primary": HexColor("#0d9488"),      # teal
    "primary_dark": HexColor("#0f766e"),
    "high_risk": HexColor("#ef4444"),     # red
    "medium_risk": HexColor("#f59e0b"),   # amber
    "low_risk": HexColor("#10b981"),      # emerald
    "immediate": HexColor("#ef4444"),
    "within_30": HexColor("#f59e0b"),
    "future": HexColor("#6b7280"),
    "text": HexColor("#1f2937"),
    "text_light": HexColor("#6b7280"),
    "bg_light": HexColor("#f9fafb"),
    "white": colors.white,
    "border": HexColor("#e5e7eb"),
}

# Matplotlib chart colors
CHART_COLORS = {
    "High": "#ef4444",
    "Medium": "#f59e0b",
    "Low": "#10b981",
    "Immediate": "#ef4444",
    "Within 30 days": "#f59e0b",
    "Future": "#6b7280",
}

DEPT_COLORS = ["#0d9488", "#f59e0b", "#ef4444", "#8b5cf6", "#3b82f6", "#6b7280"]
CATEGORY_COLORS = ["#0d9488", "#f59e0b", "#ef4444", "#8b5cf6", "#3b82f6", "#10b981", "#ec4899", "#6b7280"]


# ─── Chart Generation ─────────────────────────────────────────────────────────────


def _render_risk_distribution_chart(risk_dist: dict) -> bytes:
    """Render risk distribution pie chart as PNG bytes."""
    fig, ax = plt.subplots(figsize=(4, 3))
    labels = []
    sizes = []
    chart_colors = []
    for risk in ["High", "Medium", "Low"]:
        count = risk_dist.get(risk, 0)
        if count > 0:
            labels.append(f"{risk} Risk\n({count})")
            sizes.append(count)
            chart_colors.append(CHART_COLORS[risk])

    if sizes:
        wedges, texts, autotexts = ax.pie(
            sizes, labels=labels, colors=chart_colors,
            autopct="%1.0f%%", startangle=90,
            textprops={"fontsize": 9},
        )
        for autotext in autotexts:
            autotext.set_fontsize(8)
            autotext.set_color("white")
            autotext.set_fontweight("bold")
    else:
        ax.text(0.5, 0.5, "No data", ha="center", va="center", fontsize=12)

    ax.set_title("Risk Distribution", fontsize=11, fontweight="bold", pad=10)
    plt.tight_layout()
    buf = BytesIO()
    fig.savefig(buf, format="png", dpi=150, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    buf.seek(0)
    return buf.getvalue()


def _render_department_impact_chart(dept_impacts: list) -> bytes:
    """Render department impact horizontal bar chart as PNG bytes."""
    fig, ax = plt.subplots(figsize=(5, 3))
    if dept_impacts:
        departments = [d["department"] for d in dept_impacts]
        counts = [d["count"] for d in dept_impacts]
        bar_colors = DEPT_COLORS[:len(departments)]

        bars = ax.barh(departments, counts, color=bar_colors, edgecolor="white", height=0.6)
        for bar, count in zip(bars, counts):
            ax.text(bar.get_width() + 0.1, bar.get_y() + bar.get_height() / 2,
                    str(count), va="center", fontsize=9)
        ax.set_xlabel("Number of Changes", fontsize=9)
    else:
        ax.text(0.5, 0.5, "No data", ha="center", va="center", fontsize=12,
                transform=ax.transAxes)

    ax.set_title("Department Impact", fontsize=11, fontweight="bold", pad=10)
    ax.invert_yaxis()
    plt.tight_layout()
    buf = BytesIO()
    fig.savefig(buf, format="png", dpi=150, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    buf.seek(0)
    return buf.getvalue()


def _render_urgency_chart(urgency_dist: dict) -> bytes:
    """Render urgency distribution pie chart as PNG bytes."""
    fig, ax = plt.subplots(figsize=(4, 3))
    labels = []
    sizes = []
    chart_colors = []
    for urgency in ["Immediate", "Within 30 days", "Future"]:
        count = urgency_dist.get(urgency, 0)
        if count > 0:
            labels.append(f"{urgency}\n({count})")
            sizes.append(count)
            chart_colors.append(CHART_COLORS[urgency])

    if sizes:
        wedges, texts, autotexts = ax.pie(
            sizes, labels=labels, colors=chart_colors,
            autopct="%1.0f%%", startangle=90,
            textprops={"fontsize": 8},
        )
        for autotext in autotexts:
            autotext.set_fontsize(8)
            autotext.set_color("white")
            autotext.set_fontweight("bold")
    else:
        ax.text(0.5, 0.5, "No data", ha="center", va="center", fontsize=12)

    ax.set_title("Urgency Breakdown", fontsize=11, fontweight="bold", pad=10)
    plt.tight_layout()
    buf = BytesIO()
    fig.savefig(buf, format="png", dpi=150, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    buf.seek(0)
    return buf.getvalue()


def _render_categories_chart(categories: list) -> bytes:
    """Render change categories bar chart as PNG bytes."""
    fig, ax = plt.subplots(figsize=(5, 3))
    if categories:
        cat_names = [c["category"] for c in categories]
        cat_counts = [c["count"] for c in categories]
        bar_colors = CATEGORY_COLORS[:len(cat_names)]

        bars = ax.bar(cat_names, cat_counts, color=bar_colors, edgecolor="white", width=0.6)
        for bar, count in zip(bars, cat_counts):
            ax.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 0.1,
                    str(count), ha="center", fontsize=9)
        ax.set_ylabel("Number of Changes", fontsize=9)
        plt.xticks(rotation=30, ha="right", fontsize=8)
    else:
        ax.text(0.5, 0.5, "No data", ha="center", va="center", fontsize=12,
                transform=ax.transAxes)

    ax.set_title("Change Categories", fontsize=11, fontweight="bold", pad=10)
    plt.tight_layout()
    buf = BytesIO()
    fig.savefig(buf, format="png", dpi=150, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    buf.seek(0)
    return buf.getvalue()


def _render_compliance_score_gauge(score: int) -> bytes:
    """Render compliance score gauge as PNG bytes."""
    fig, ax = plt.subplots(figsize=(3, 2.2))

    # Color based on score
    if score >= 85:
        gauge_color = "#10b981"
    elif score >= 70:
        gauge_color = "#0d9488"
    elif score >= 50:
        gauge_color = "#f59e0b"
    elif score >= 30:
        gauge_color = "#f97316"
    else:
        gauge_color = "#ef4444"

    # Draw a half-donut gauge
    theta1 = 180
    theta2 = 180 + (score / 100) * 180

    # Background arc
    bg_wedge = mpatches.Wedge(
        (0.5, 0), 0.4, 0, 180,
        facecolor="#e5e7eb", edgecolor="none", transform=ax.transAxes
    )
    ax.add_patch(bg_wedge)

    # Score arc
    score_wedge = mpatches.Wedge(
        (0.5, 0), 0.4, 180, theta2,
        facecolor=gauge_color, edgecolor="none", transform=ax.transAxes
    )
    ax.add_patch(score_wedge)

    # Inner circle for donut effect
    inner = mpatches.Circle(
        (0.5, 0), 0.22, facecolor="white", edgecolor="none", transform=ax.transAxes
    )
    ax.add_patch(inner)

    # Score text
    ax.text(0.5, 0.12, f"{score}%", ha="center", va="center",
            fontsize=18, fontweight="bold", color=gauge_color, transform=ax.transAxes)
    ax.text(0.5, 0.0, "Compliance Score", ha="center", va="center",
            fontsize=8, color="#6b7280", transform=ax.transAxes)

    ax.set_xlim(-0.1, 1.1)
    ax.set_ylim(-0.15, 0.55)
    ax.set_aspect("equal")
    ax.axis("off")

    plt.tight_layout()
    buf = BytesIO()
    fig.savefig(buf, format="png", dpi=150, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    buf.seek(0)
    return buf.getvalue()


# ─── Dashboard Data Computation ───────────────────────────────────────────────────


def compute_dashboard_data_for_report(
    compare_data: dict,
    analyze_data: dict,
) -> dict:
    """Compute dashboard analytics for the report, mirroring the frontend logic."""
    summary = compare_data.get("summary") or {}
    changes = compare_data.get("changes") or []
    ai_changes = analyze_data.get("changes") or []

    # Risk distribution
    risk_dist = {"High": 0, "Medium": 0, "Low": 0}
    for ac in ai_changes:
        risk = ac.get("risk", "Medium")
        if risk in risk_dist:
            risk_dist[risk] += 1
        else:
            risk_dist["Medium"] += 1

    # Urgency distribution
    urgency_dist = {"Immediate": 0, "Within 30 days": 0, "Future": 0}
    for ac in ai_changes:
        urgency = ac.get("urgency", "Within 30 days")
        if urgency in urgency_dist:
            urgency_dist[urgency] += 1
        else:
            urgency_dist["Within 30 days"] += 1

    # Department impact
    departments = analyze_data.get("affected_departments") or []
    if not departments:
        departments = ["HR", "Payroll", "Legal", "Finance", "Operations"]
    dept_counts = {d: 0 for d in departments}
    dept_counts["Other"] = 0
    for ac in ai_changes:
        text = f"{ac.get('impact', '')} {ac.get('section', '')}".lower()
        matched = False
        for dept in departments:
            if dept.lower() in text:
                dept_counts[dept] = dept_counts.get(dept, 0) + 1
                matched = True
                break
        if not matched:
            dept_counts["Other"] += 1

    total_changes = len(ai_changes) or 1
    dept_impacts = [
        {"department": d, "count": c, "percentage": round(c / total_changes * 100)}
        for d, c in sorted(dept_counts.items(), key=lambda x: x[1], reverse=True)
        if c > 0
    ]

    # Change categories
    CATEGORY_KEYWORDS = {
        "Compensation": ["wage", "salary", "pay", "compensation", "remuneration", "bonus",
                         "overtime pay", "da", "dearness allowance", "hra", "pf", "provident fund",
                         "esi", "gratuity", "minimum wage"],
        "Working Hours": ["working hours", "work hours", "overtime", "shift", "hours of work",
                          "daily hours", "weekly hours", "rest period", "break"],
        "Leave Policies": ["leave", "casual leave", "sick leave", "annual leave", "maternity",
                           "paternity", "earned leave", "holiday", "vacation", "absence"],
        "Benefits": ["benefit", "allowance", "medical", "insurance", "welfare", "transport",
                     "housing", "education", "training allowance"],
        "Safety": ["safety", "health", "hazard", "accident", "injury", "occupational",
                   "protective", "emergency", "first aid", "ppe"],
        "Contracts": ["contract", "agreement", "employment", "appointment", "termination",
                      "notice", "separation", "retrenchment", "dismissal", "probation"],
        "Compliance": ["compliance", "regulation", "filing", "return", "record", "register",
                       "inspection", "penalty", "fine", "violation", "audit"],
    }
    cat_map = {}
    for change in changes:
        if change.get("type") == "Unchanged":
            continue
        combined = f"{change.get('section', '')} {change.get('old_text', '')} {change.get('new_text', '')}".lower()
        category = "Other"
        for cat, keywords in CATEGORY_KEYWORDS.items():
            if any(kw in combined for kw in keywords):
                category = cat
                break
        cat_map[category] = cat_map.get(category, 0) + 1
    change_categories = [
        {"category": k, "count": v, "sections": []}
        for k, v in sorted(cat_map.items(), key=lambda x: x[1], reverse=True)
    ]

    # Compliance score
    score = 100
    score -= risk_dist["High"] * 15
    score -= risk_dist["Medium"] * 8
    score -= risk_dist["Low"] * 3
    score -= urgency_dist["Immediate"] * 10
    score -= urgency_dist["Within 30 days"] * 4
    checklist_count = len(analyze_data.get("compliance_checklist") or [])
    score += min(checklist_count, 10)
    score = max(0, min(100, round(score)))

    return {
        "risk_distribution": risk_dist,
        "urgency_distribution": urgency_dist,
        "department_impacts": dept_impacts,
        "change_categories": change_categories,
        "compliance_score": score,
        "total_changes": summary.get("added", 0) + summary.get("removed", 0) + summary.get("modified", 0),
    }


# ─── PDF Report Generation ────────────────────────────────────────────────────────


def _get_pdf_styles() -> dict:
    """Get custom PDF styles for professional report."""
    styles = getSampleStyleSheet()

    custom = {
        "cover_title": ParagraphStyle(
            "CoverTitle", parent=styles["Title"],
            fontSize=28, leading=34, textColor=COLORS["primary"],
            alignment=TA_CENTER, spaceAfter=12,
        ),
        "cover_subtitle": ParagraphStyle(
            "CoverSubtitle", parent=styles["Normal"],
            fontSize=14, leading=18, textColor=COLORS["text_light"],
            alignment=TA_CENTER, spaceAfter=8,
        ),
        "section_title": ParagraphStyle(
            "SectionTitle", parent=styles["Heading1"],
            fontSize=18, leading=22, textColor=COLORS["primary"],
            spaceBefore=20, spaceAfter=10,
        ),
        "subsection_title": ParagraphStyle(
            "SubsectionTitle", parent=styles["Heading2"],
            fontSize=14, leading=18, textColor=COLORS["primary_dark"],
            spaceBefore=14, spaceAfter=8,
        ),
        "body": ParagraphStyle(
            "BodyText2", parent=styles["Normal"],
            fontSize=10, leading=14, textColor=COLORS["text"],
            alignment=TA_JUSTIFY, spaceAfter=6,
        ),
        "body_bold": ParagraphStyle(
            "BodyBold", parent=styles["Normal"],
            fontSize=10, leading=14, textColor=COLORS["text"],
            alignment=TA_LEFT, spaceAfter=4,
            fontName="Helvetica-Bold",
        ),
        "risk_high": ParagraphStyle(
            "RiskHigh", parent=styles["Normal"],
            fontSize=10, leading=14, textColor=COLORS["high_risk"],
            fontName="Helvetica-Bold",
        ),
        "risk_medium": ParagraphStyle(
            "RiskMedium", parent=styles["Normal"],
            fontSize=10, leading=14, textColor=COLORS["medium_risk"],
            fontName="Helvetica-Bold",
        ),
        "risk_low": ParagraphStyle(
            "RiskLow", parent=styles["Normal"],
            fontSize=10, leading=14, textColor=COLORS["low_risk"],
            fontName="Helvetica-Bold",
        ),
        "small": ParagraphStyle(
            "SmallText", parent=styles["Normal"],
            fontSize=8, leading=10, textColor=COLORS["text_light"],
        ),
        "checklist": ParagraphStyle(
            "Checklist", parent=styles["Normal"],
            fontSize=10, leading=14, textColor=COLORS["text"],
            leftIndent=20, spaceAfter=3,
        ),
        "footer": ParagraphStyle(
            "Footer", parent=styles["Normal"],
            fontSize=7, leading=9, textColor=COLORS["text_light"],
            alignment=TA_CENTER,
        ),
    }
    return custom


def generate_pdf_report(
    company_name: str,
    compare_data: dict,
    analyze_data: dict,
    dashboard_data: dict,
    report_id: str,
) -> str:
    """
    Generate a professional PDF compliance report.

    Returns the file path of the generated PDF.
    """
    styles = _get_pdf_styles()
    filename = f"compliance-report-{report_id}.pdf"
    filepath = REPORTS_DIR / filename

    now = datetime.now(timezone.utc)

    # Render chart images
    risk_chart_bytes = _render_risk_distribution_chart(dashboard_data["risk_distribution"])
    dept_chart_bytes = _render_department_impact_chart(dashboard_data["department_impacts"])
    urgency_chart_bytes = _render_urgency_chart(dashboard_data["urgency_distribution"])
    categories_chart_bytes = _render_categories_chart(dashboard_data["change_categories"])
    score_chart_bytes = _render_compliance_score_gauge(dashboard_data["compliance_score"])

    # Build document
    doc = SimpleDocTemplate(
        str(filepath),
        pagesize=A4,
        leftMargin=25 * mm,
        rightMargin=25 * mm,
        topMargin=25 * mm,
        bottomMargin=25 * mm,
    )

    story = []

    # ─── Cover Page ──────────────────────────────────────────────────────────
    story.append(Spacer(1, 80))
    story.append(HRFlowable(width="100%", thickness=3, color=COLORS["primary"]))
    story.append(Spacer(1, 30))
    story.append(Paragraph("COMPLIANCE REPORT", styles["cover_title"]))
    story.append(Spacer(1, 10))
    story.append(Paragraph(company_name or "Organization", styles["cover_subtitle"]))
    story.append(Spacer(1, 20))
    story.append(HRFlowable(width="60%", thickness=1, color=COLORS["border"]))
    story.append(Spacer(1, 30))
    story.append(Paragraph("AI Labour Law Change Analyzer", styles["cover_subtitle"]))
    story.append(Spacer(1, 8))
    story.append(Paragraph(f"Analysis Date: {now.strftime('%B %d, %Y')}", styles["cover_subtitle"]))
    story.append(Paragraph(f"Generated: {now.strftime('%Y-%m-%d %H:%M UTC')}", styles["cover_subtitle"]))
    story.append(Paragraph(f"Report ID: {report_id}", styles["cover_subtitle"]))
    story.append(Paragraph(f"Version: {APP_VERSION}", styles["cover_subtitle"]))
    story.append(Spacer(1, 60))
    story.append(HRFlowable(width="100%", thickness=3, color=COLORS["primary"]))
    story.append(PageBreak())

    # ─── Executive Summary ───────────────────────────────────────────────────
    story.append(Paragraph("1. Executive Summary", styles["section_title"]))
    story.append(HRFlowable(width="100%", thickness=1, color=COLORS["border"]))
    story.append(Spacer(1, 8))

    overall_risk = analyze_data.get("overall_risk") or "Medium"
    risk_style = styles.get(f"risk_{overall_risk.lower()}", styles["risk_medium"])
    overall_summary = analyze_data.get("overall_summary") or "No summary available."

    story.append(Paragraph(f"<b>Overall Risk Level:</b> {overall_risk}", risk_style))
    story.append(Spacer(1, 4))
    story.append(Paragraph(
        f"<b>Compliance Score:</b> {dashboard_data['compliance_score']}%",
        styles["body_bold"],
    ))
    story.append(Spacer(1, 4))
    total_changes = dashboard_data.get("total_changes", 0)
    story.append(Paragraph(
        f"<b>Total Detected Changes:</b> {total_changes}",
        styles["body_bold"],
    ))
    story.append(Spacer(1, 8))
    story.append(Paragraph(overall_summary, styles["body"]))
    story.append(PageBreak())

    # ─── Dashboard Snapshot ──────────────────────────────────────────────────
    story.append(Paragraph("2. Dashboard Snapshot", styles["section_title"]))
    story.append(HRFlowable(width="100%", thickness=1, color=COLORS["border"]))
    story.append(Spacer(1, 8))

    # KPI summary table
    summary = compare_data.get("summary") or {}
    kpi_data = [
        ["Metric", "Value"],
        ["Added Sections", str(summary.get("added", 0))],
        ["Removed Sections", str(summary.get("removed", 0))],
        ["Modified Sections", str(summary.get("modified", 0))],
        ["High Risk Changes", str(dashboard_data["risk_distribution"].get("High", 0))],
        ["Medium Risk Changes", str(dashboard_data["risk_distribution"].get("Medium", 0))],
        ["Low Risk Changes", str(dashboard_data["risk_distribution"].get("Low", 0))],
        ["Immediate Actions", str(dashboard_data["urgency_distribution"].get("Immediate", 0))],
        ["Compliance Score", f"{dashboard_data['compliance_score']}%"],
    ]
    kpi_table = Table(kpi_data, colWidths=[200, 200])
    kpi_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), COLORS["primary"]),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 10),
        ("FONTSIZE", (0, 1), (-1, -1), 9),
        ("ALIGN", (0, 0), (-1, -1), "LEFT"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, COLORS["bg_light"]]),
        ("GRID", (0, 0), (-1, -1), 0.5, COLORS["border"]),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
    ]))
    story.append(kpi_table)
    story.append(Spacer(1, 16))

    # Charts - render as images
    chart_pairs = [
        ("Risk Distribution", risk_chart_bytes),
        ("Department Impact", dept_chart_bytes),
        ("Urgency Breakdown", urgency_chart_bytes),
        ("Change Categories", categories_chart_bytes),
    ]

    for title, chart_bytes in chart_pairs:
        story.append(Paragraph(f"<b>{title}</b>", styles["body_bold"]))
        story.append(Spacer(1, 4))
        img_buf = BytesIO(chart_bytes)
        img = Image(img_buf, width=350, height=230)
        story.append(img)
        story.append(Spacer(1, 12))

    # Compliance score gauge
    story.append(Paragraph("<b>Compliance Score</b>", styles["body_bold"]))
    story.append(Spacer(1, 4))
    score_buf = BytesIO(score_chart_bytes)
    score_img = Image(score_buf, width=250, height=180)
    story.append(score_img)
    story.append(PageBreak())

    # ─── Detailed Change Analysis ────────────────────────────────────────────
    story.append(Paragraph("3. Detailed Change Analysis", styles["section_title"]))
    story.append(HRFlowable(width="100%", thickness=1, color=COLORS["border"]))
    story.append(Spacer(1, 8))

    ai_changes = analyze_data.get("changes") or []
    compare_changes = compare_data.get("changes") or []

    # Build a map from section -> change entry for old/new text
    change_map = {}
    for c in compare_changes:
        change_map[c.get("section", "")] = c

    for i, ac in enumerate(ai_changes):
        section = ac.get("section", "Unknown")
        risk = ac.get("risk", "Medium")
        urgency = ac.get("urgency", "Within 30 days")
        explanation = ac.get("explanation", "")
        impact = ac.get("impact", "")
        actions = ac.get("recommended_actions", [])

        # Matched comparison entry for old/new text
        comp_entry = change_map.get(section, {})
        old_text = comp_entry.get("old_text", "")
        new_text = comp_entry.get("new_text", "")
        change_type = comp_entry.get("type", "Modified")

        # Risk color for indicator
        risk_color = COLORS.get(f"{risk.lower()}_risk", COLORS["medium_risk"])

        # Section card
        story.append(Paragraph(f"<b>3.{i+1} {section}</b>", styles["subsection_title"]))

        # Info table
        info_data = [
            ["Change Type", change_type],
            ["Risk Level", risk],
            ["Urgency", urgency],
        ]
        info_table = Table(info_data, colWidths=[120, 280])
        info_table.setStyle(TableStyle([
            ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("ALIGN", (0, 0), (-1, -1), "LEFT"),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("ROWBACKGROUNDS", (0, 0), (-1, -1), [colors.white, COLORS["bg_light"]]),
            ("GRID", (0, 0), (-1, -1), 0.5, COLORS["border"]),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ]))
        story.append(info_table)
        story.append(Spacer(1, 4))

        # Explanation
        story.append(Paragraph("<b>AI Explanation:</b>", styles["body_bold"]))
        story.append(Paragraph(explanation, styles["body"]))

        # Business Impact
        story.append(Paragraph("<b>Business Impact:</b>", styles["body_bold"]))
        story.append(Paragraph(impact, styles["body"]))

        # Old/New Text
        if old_text:
            story.append(Paragraph("<b>Previous Text:</b>", styles["body_bold"]))
            old_text_clean = old_text[:500].replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\n", "<br/>")
            story.append(Paragraph(old_text_clean, styles["small"]))
        if new_text:
            story.append(Paragraph("<b>Updated Text:</b>", styles["body_bold"]))
            new_text_clean = new_text[:500].replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\n", "<br/>")
            story.append(Paragraph(new_text_clean, styles["small"]))

        # Recommended Actions
        if actions:
            story.append(Paragraph("<b>Recommended Actions:</b>", styles["body_bold"]))
            for action in actions:
                action_clean = action.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                story.append(Paragraph(f"• {action_clean}", styles["checklist"]))

        story.append(Spacer(1, 10))

        # Page break every 3 changes to avoid overcrowding
        if (i + 1) % 3 == 0 and i < len(ai_changes) - 1:
            story.append(PageBreak())

    story.append(PageBreak())

    # ─── Compliance Checklist ────────────────────────────────────────────────
    story.append(Paragraph("4. Compliance Checklist", styles["section_title"]))
    story.append(HRFlowable(width="100%", thickness=1, color=COLORS["border"]))
    story.append(Spacer(1, 8))

    checklist = analyze_data.get("compliance_checklist") or []
    for item in checklist:
        item_clean = item.lstrip("☐").strip().replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        story.append(Paragraph(f"☐ {item_clean}", styles["checklist"]))

    if not checklist:
        story.append(Paragraph("No checklist items generated.", styles["body"]))

    story.append(PageBreak())

    # ─── Executive Recommendations ───────────────────────────────────────────
    story.append(Paragraph("5. Executive Recommendations", styles["section_title"]))
    story.append(HRFlowable(width="100%", thickness=1, color=COLORS["border"]))
    story.append(Spacer(1, 8))

    # Group AI changes by urgency
    immediate = [ac for ac in ai_changes if ac.get("urgency") == "Immediate"]
    within_30 = [ac for ac in ai_changes if ac.get("urgency") == "Within 30 days"]
    future = [ac for ac in ai_changes if ac.get("urgency") == "Future"]

    for group_name, group_items in [
        ("Immediate Actions", immediate),
        ("Within 30 Days", within_30),
        ("Future Considerations", future),
    ]:
        story.append(Paragraph(f"<b>{group_name}</b>", styles["subsection_title"]))
        if group_items:
            for item in group_items:
                section = item.get("section", "Unknown")
                actions = item.get("recommended_actions", [])
                risk = item.get("risk", "Medium")
                story.append(Paragraph(
                    f"<b>{section}</b> (Risk: {risk})",
                    styles["body_bold"],
                ))
                for action in actions:
                    action_clean = action.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                    story.append(Paragraph(f"→ {action_clean}", styles["checklist"]))
                story.append(Spacer(1, 4))
        else:
            story.append(Paragraph("No items in this category.", styles["body"]))
        story.append(Spacer(1, 8))

    story.append(PageBreak())

    # ─── Appendix ────────────────────────────────────────────────────────────
    story.append(Paragraph("6. Appendix", styles["section_title"]))
    story.append(HRFlowable(width="100%", thickness=1, color=COLORS["border"]))
    story.append(Spacer(1, 8))

    story.append(Paragraph("<b>Comparison Summary</b>", styles["body_bold"]))
    summary_data = [
        ["Metric", "Count"],
        ["Added", str(summary.get("added", 0))],
        ["Removed", str(summary.get("removed", 0))],
        ["Modified", str(summary.get("modified", 0))],
        ["Unchanged", str(summary.get("unchanged", 0))],
    ]
    summary_table = Table(summary_data, colWidths=[200, 200])
    summary_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), COLORS["primary"]),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ALIGN", (0, 0), (-1, -1), "LEFT"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, COLORS["bg_light"]]),
        ("GRID", (0, 0), (-1, -1), 0.5, COLORS["border"]),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(summary_table)
    story.append(Spacer(1, 16))

    story.append(Paragraph("<b>System Information</b>", styles["body_bold"]))
    sys_data = [
        ["Property", "Value"],
        ["Application", "AI Labour Law Change Analyzer"],
        ["Version", APP_VERSION],
        ["Report ID", report_id],
        ["Generated At", now.strftime("%Y-%m-%d %H:%M:%S UTC")],
        ["Company", company_name or "N/A"],
    ]
    sys_table = Table(sys_data, colWidths=[200, 200])
    sys_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), COLORS["primary"]),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ALIGN", (0, 0), (-1, -1), "LEFT"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, COLORS["bg_light"]]),
        ("GRID", (0, 0), (-1, -1), 0.5, COLORS["border"]),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(sys_table)
    story.append(Spacer(1, 16))

    story.append(Paragraph("<b>Document Statistics</b>", styles["body_bold"]))
    stats_data = [
        ["Statistic", "Value"],
        ["Total Changes Analyzed", str(total_changes)],
        ["AI Analysis Sections", str(len(ai_changes))],
        ["Compliance Checklist Items", str(len(checklist))],
        ["Affected Departments", str(len(analyze_data.get("affected_departments") or []))],
        ["High Risk Changes", str(dashboard_data["risk_distribution"].get("High", 0))],
        ["Immediate Actions Required", str(dashboard_data["urgency_distribution"].get("Immediate", 0))],
    ]
    stats_table = Table(stats_data, colWidths=[200, 200])
    stats_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), COLORS["primary"]),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ALIGN", (0, 0), (-1, -1), "LEFT"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, COLORS["bg_light"]]),
        ("GRID", (0, 0), (-1, -1), 0.5, COLORS["border"]),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(stats_table)

    # Build the PDF
    doc.build(story)
    return str(filepath)


# ─── DOCX Report Generation ───────────────────────────────────────────────────────


def generate_docx_report(
    company_name: str,
    compare_data: dict,
    analyze_data: dict,
    dashboard_data: dict,
    report_id: str,
) -> str:
    """
    Generate a professional DOCX compliance report.

    Returns the file path of the generated DOCX.
    """
    filename = f"compliance-report-{report_id}.docx"
    filepath = REPORTS_DIR / filename

    now = datetime.now(timezone.utc)
    doc = Document()

    # ─── Styles ──────────────────────────────────────────────────────────────
    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(11)
    style.paragraph_format.space_after = Pt(6)

    # Custom heading styles
    for level in [1, 2, 3]:
        heading_style = doc.styles[f"Heading {level}"]
        heading_style.font.color.rgb = RGBColor(0x0d, 0x94, 0x88)

    # ─── Cover Page ──────────────────────────────────────────────────────────
    doc.add_paragraph("")
    doc.add_paragraph("")
    doc.add_paragraph("")

    title = doc.add_heading("COMPLIANCE REPORT", level=0)
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    for run in title.runs:
        run.font.color.rgb = RGBColor(0x0d, 0x94, 0x88)
        run.font.size = Pt(28)

    subtitle = doc.add_paragraph()
    subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = subtitle.add_run(company_name or "Organization")
    run.font.size = Pt(16)
    run.font.color.rgb = RGBColor(0x6b, 0x72, 0x80)

    doc.add_paragraph("")

    # Horizontal line
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("─" * 60)
    run.font.color.rgb = RGBColor(0x0d, 0x94, 0x88)

    doc.add_paragraph("")

    for line in [
        "AI Labour Law Change Analyzer",
        f"Analysis Date: {now.strftime('%B %d, %Y')}",
        f"Generated: {now.strftime('%Y-%m-%d %H:%M UTC')}",
        f"Report ID: {report_id}",
        f"Version: {APP_VERSION}",
    ]:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = p.add_run(line)
        run.font.size = Pt(11)
        run.font.color.rgb = RGBColor(0x6b, 0x72, 0x80)

    doc.add_page_break()

    # ─── Executive Summary ───────────────────────────────────────────────────
    doc.add_heading("1. Executive Summary", level=1)

    overall_risk = analyze_data.get("overall_risk") or "Medium"
    overall_summary = analyze_data.get("overall_summary") or "No summary available."
    total_changes = dashboard_data.get("total_changes", 0)

    # Risk level
    p = doc.add_paragraph()
    run = p.add_run("Overall Risk Level: ")
    run.bold = True
    run = p.add_run(overall_risk)
    run.bold = True
    risk_colors = {"High": RGBColor(0xef, 0x44, 0x44), "Medium": RGBColor(0xf5, 0x9e, 0x0b), "Low": RGBColor(0x10, 0xb9, 0x81)}
    run.font.color.rgb = risk_colors.get(overall_risk, RGBColor(0xf5, 0x9e, 0x0b))

    p = doc.add_paragraph()
    run = p.add_run(f"Compliance Score: {dashboard_data['compliance_score']}%")
    run.bold = True

    p = doc.add_paragraph()
    run = p.add_run(f"Total Detected Changes: {total_changes}")
    run.bold = True

    doc.add_paragraph(overall_summary)
    doc.add_page_break()

    # ─── Dashboard Snapshot ──────────────────────────────────────────────────
    doc.add_heading("2. Dashboard Snapshot", level=1)

    # KPI summary table
    summary = compare_data.get("summary") or {}
    table = doc.add_table(rows=9, cols=2, style="Light Grid Accent 1")
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    kpi_rows = [
        ("Metric", "Value"),
        ("Added Sections", str(summary.get("added", 0))),
        ("Removed Sections", str(summary.get("removed", 0))),
        ("Modified Sections", str(summary.get("modified", 0))),
        ("High Risk Changes", str(dashboard_data["risk_distribution"].get("High", 0))),
        ("Medium Risk Changes", str(dashboard_data["risk_distribution"].get("Medium", 0))),
        ("Low Risk Changes", str(dashboard_data["risk_distribution"].get("Low", 0))),
        ("Immediate Actions", str(dashboard_data["urgency_distribution"].get("Immediate", 0))),
        ("Compliance Score", f"{dashboard_data['compliance_score']}%"),
    ]

    for i, (metric, value) in enumerate(kpi_rows):
        table.rows[i].cells[0].text = metric
        table.rows[i].cells[1].text = value
        if i == 0:
            for cell in table.rows[i].cells:
                for paragraph in cell.paragraphs:
                    for run in paragraph.runs:
                        run.bold = True

    doc.add_paragraph("")

    # Add chart images
    chart_data = [
        ("Risk Distribution", _render_risk_distribution_chart(dashboard_data["risk_distribution"])),
        ("Department Impact", _render_department_impact_chart(dashboard_data["department_impacts"])),
        ("Urgency Breakdown", _render_urgency_chart(dashboard_data["urgency_distribution"])),
        ("Change Categories", _render_categories_chart(dashboard_data["change_categories"])),
    ]

    for chart_title, chart_bytes in chart_data:
        doc.add_heading(chart_title, level=2)
        img_stream = BytesIO(chart_bytes)
        doc.add_picture(img_stream, width=Inches(5))

    doc.add_heading("Compliance Score", level=2)
    score_stream = BytesIO(_render_compliance_score_gauge(dashboard_data["compliance_score"]))
    doc.add_picture(score_stream, width=Inches(3.5))

    doc.add_page_break()

    # ─── Detailed Change Analysis ────────────────────────────────────────────
    doc.add_heading("3. Detailed Change Analysis", level=1)

    ai_changes = analyze_data.get("changes") or []
    compare_changes = compare_data.get("changes") or []
    change_map = {c.get("section", ""): c for c in compare_changes}

    for i, ac in enumerate(ai_changes):
        section = ac.get("section", "Unknown")
        risk = ac.get("risk", "Medium")
        urgency = ac.get("urgency", "Within 30 days")
        explanation = ac.get("explanation", "")
        impact = ac.get("impact", "")
        actions = ac.get("recommended_actions", [])
        comp_entry = change_map.get(section, {})
        old_text = comp_entry.get("old_text", "")
        new_text = comp_entry.get("new_text", "")
        change_type = comp_entry.get("type", "Modified")

        doc.add_heading(f"3.{i+1} {section}", level=2)

        # Info table
        info_table = doc.add_table(rows=3, cols=2, style="Light Grid Accent 1")
        info_table.rows[0].cells[0].text = "Change Type"
        info_table.rows[0].cells[1].text = change_type
        info_table.rows[1].cells[0].text = "Risk Level"
        info_table.rows[1].cells[1].text = risk
        info_table.rows[2].cells[0].text = "Urgency"
        info_table.rows[2].cells[1].text = urgency

        p = doc.add_paragraph()
        run = p.add_run("AI Explanation:")
        run.bold = True
        doc.add_paragraph(explanation)

        p = doc.add_paragraph()
        run = p.add_run("Business Impact:")
        run.bold = True
        doc.add_paragraph(impact)

        if old_text:
            p = doc.add_paragraph()
            run = p.add_run("Previous Text:")
            run.bold = True
            p = doc.add_paragraph(old_text[:500])
            p.style.font.size = Pt(9)

        if new_text:
            p = doc.add_paragraph()
            run = p.add_run("Updated Text:")
            run.bold = True
            p = doc.add_paragraph(new_text[:500])
            p.style.font.size = Pt(9)

        if actions:
            p = doc.add_paragraph()
            run = p.add_run("Recommended Actions:")
            run.bold = True
            for action in actions:
                doc.add_paragraph(action, style="List Bullet")

    doc.add_page_break()

    # ─── Compliance Checklist ────────────────────────────────────────────────
    doc.add_heading("4. Compliance Checklist", level=1)

    checklist = analyze_data.get("compliance_checklist") or []
    for item in checklist:
        clean = item.lstrip("☐").strip()
        doc.add_paragraph(f"☐ {clean}", style="List Bullet")

    if not checklist:
        doc.add_paragraph("No checklist items generated.")

    doc.add_page_break()

    # ─── Executive Recommendations ───────────────────────────────────────────
    doc.add_heading("5. Executive Recommendations", level=1)

    immediate = [ac for ac in ai_changes if ac.get("urgency") == "Immediate"]
    within_30 = [ac for ac in ai_changes if ac.get("urgency") == "Within 30 days"]
    future = [ac for ac in ai_changes if ac.get("urgency") == "Future"]

    for group_name, group_items in [
        ("Immediate Actions", immediate),
        ("Within 30 Days", within_30),
        ("Future Considerations", future),
    ]:
        doc.add_heading(group_name, level=2)
        if group_items:
            for item in group_items:
                section_name = item.get("section", "Unknown")
                actions = item.get("recommended_actions", [])
                risk_level = item.get("risk", "Medium")

                p = doc.add_paragraph()
                run = p.add_run(f"{section_name} (Risk: {risk_level})")
                run.bold = True

                for action in actions:
                    doc.add_paragraph(f"→ {action}", style="List Bullet")
        else:
            doc.add_paragraph("No items in this category.")

    doc.add_page_break()

    # ─── Appendix ────────────────────────────────────────────────────────────
    doc.add_heading("6. Appendix", level=1)

    doc.add_heading("Comparison Summary", level=2)
    summary_table = doc.add_table(rows=5, cols=2, style="Light Grid Accent 1")
    summary_rows = [
        ("Metric", "Count"),
        ("Added", str(summary.get("added", 0))),
        ("Removed", str(summary.get("removed", 0))),
        ("Modified", str(summary.get("modified", 0))),
        ("Unchanged", str(summary.get("unchanged", 0))),
    ]
    for i, (metric, value) in enumerate(summary_rows):
        summary_table.rows[i].cells[0].text = metric
        summary_table.rows[i].cells[1].text = value

    doc.add_heading("System Information", level=2)
    sys_table = doc.add_table(rows=6, cols=2, style="Light Grid Accent 1")
    sys_rows = [
        ("Property", "Value"),
        ("Application", "AI Labour Law Change Analyzer"),
        ("Version", APP_VERSION),
        ("Report ID", report_id),
        ("Generated At", now.strftime("%Y-%m-%d %H:%M:%S UTC")),
        ("Company", company_name or "N/A"),
    ]
    for i, (prop, val) in enumerate(sys_rows):
        sys_table.rows[i].cells[0].text = prop
        sys_table.rows[i].cells[1].text = val

    doc.add_heading("Document Statistics", level=2)
    stats_table = doc.add_table(rows=7, cols=2, style="Light Grid Accent 1")
    stats_rows = [
        ("Statistic", "Value"),
        ("Total Changes Analyzed", str(total_changes)),
        ("AI Analysis Sections", str(len(ai_changes))),
        ("Compliance Checklist Items", str(len(checklist))),
        ("Affected Departments", str(len(analyze_data.get("affected_departments") or []))),
        ("High Risk Changes", str(dashboard_data["risk_distribution"].get("High", 0))),
        ("Immediate Actions Required", str(dashboard_data["urgency_distribution"].get("Immediate", 0))),
    ]
    for i, (stat, val) in enumerate(stats_rows):
        stats_table.rows[i].cells[0].text = stat
        stats_table.rows[i].cells[1].text = val

    # Save the document
    doc.save(str(filepath))
    return str(filepath)


# ─── Main Report Generation Entry Point ───────────────────────────────────────────


def generate_report(
    company_name: str,
    format_type: str,  # "pdf", "docx", or "both"
    compare_data: dict,
    analyze_data: dict,
) -> dict:
    """
    Generate compliance report(s) in the specified format(s).

    Args:
        company_name: Name of the company for the report cover page.
        format_type: "pdf", "docx", or "both".
        compare_data: Comparison results from the comparison engine.
        analyze_data: AI analysis results from GLM.

    Returns:
        Dictionary with success status, report_id, and list of generated files.
    """
    report_id = str(uuid.uuid4())[:8]

    # Compute dashboard data
    dashboard_data = compute_dashboard_data_for_report(compare_data, analyze_data)

    generated_files = []

    try:
        if format_type in ("pdf", "both"):
            pdf_path = generate_pdf_report(
                company_name=company_name,
                compare_data=compare_data,
                analyze_data=analyze_data,
                dashboard_data=dashboard_data,
                report_id=report_id,
            )
            generated_files.append({
                "format": "pdf",
                "filename": os.path.basename(pdf_path),
                "filepath": pdf_path,
                "size": os.path.getsize(pdf_path),
            })

        if format_type in ("docx", "both"):
            docx_path = generate_docx_report(
                company_name=company_name,
                compare_data=compare_data,
                analyze_data=analyze_data,
                dashboard_data=dashboard_data,
                report_id=report_id,
            )
            generated_files.append({
                "format": "docx",
                "filename": os.path.basename(docx_path),
                "filepath": docx_path,
                "size": os.path.getsize(docx_path),
            })

        return {
            "success": True,
            "report_id": report_id,
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "company_name": company_name,
            "files": generated_files,
            "error": None,
        }

    except Exception as e:
        # Clean up any partially generated files
        for f in generated_files:
            try:
                os.remove(f["filepath"])
            except OSError:
                pass

        return {
            "success": False,
            "report_id": report_id,
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "company_name": company_name,
            "files": [],
            "error": str(e),
        }


def list_reports() -> list:
    """List all generated reports in the reports directory."""
    reports = []
    if not REPORTS_DIR.exists():
        return reports

    for filepath in sorted(REPORTS_DIR.iterdir(), key=lambda f: f.stat().st_mtime, reverse=True):
        if filepath.suffix not in (".pdf", ".docx"):
            continue

        stat = filepath.stat()
        # Extract report_id from filename: compliance-report-{id}.{ext}
        name_parts = filepath.stem.replace("compliance-report-", "").split("-")
        report_id = name_parts[0] if name_parts else "unknown"

        reports.append({
            "filename": filepath.name,
            "format": filepath.suffix.lstrip("."),
            "size": stat.st_size,
            "created_at": datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat(),
            "report_id": report_id,
        })

    return reports


def delete_report(filename: str) -> bool:
    """Delete a report file by filename. Returns True if deleted."""
    filepath = REPORTS_DIR / filename
    if not filepath.exists():
        return False
    # Security: ensure the file is in the reports directory
    if not str(filepath.resolve()).startswith(str(REPORTS_DIR.resolve())):
        return False
    filepath.unlink()
    return True


def get_report_path(filename: str) -> Optional[str]:
    """Get the full path for a report file. Returns None if not found."""
    filepath = REPORTS_DIR / filename
    if not filepath.exists():
        return None
    # Security: ensure the file is in the reports directory
    if not str(filepath.resolve()).startswith(str(REPORTS_DIR.resolve())):
        return None
    return str(filepath)


# ─── CLI Interface ─────────────────────────────────────────────────────────────────
# When called from command line, read request JSON from stdin and output result.
#
# Usage: echo '{"company_name":"...","format":"pdf","compare_data":{...},"analyze_data":{...}}' | python3 report_service.py
# Output: JSON object written to stdout
#
# Commands:
#   generate - Generate report (default, reads from stdin)
#   list     - List all reports
#   delete   - Delete a report (filename as arg)

if __name__ == "__main__":
    import sys

    if len(sys.argv) > 1 and sys.argv[1] == "list":
        reports = list_reports()
        print(json.dumps({"success": True, "reports": reports}))
    elif len(sys.argv) > 2 and sys.argv[1] == "delete":
        filename = sys.argv[2]
        deleted = delete_report(filename)
        if deleted:
            print(json.dumps({"success": True, "message": f"Report '{filename}' deleted."}))
        else:
            print(json.dumps({"success": False, "message": f"Report '{filename}' not found."}))
    else:
        # Generate report - read from stdin
        input_text = sys.stdin.read()
        try:
            request = json.loads(input_text)
            result = generate_report(
                company_name=request.get("company_name", "Organization"),
                format_type=request.get("format", "both"),
                compare_data=request.get("compare_data", {}),
                analyze_data=request.get("analyze_data", {}),
            )
            print(json.dumps(result))
        except json.JSONDecodeError as e:
            print(json.dumps({
                "success": False,
                "error": f"Invalid JSON input: {str(e)}",
            }))
            sys.exit(1)
        except Exception as e:
            print(json.dumps({
                "success": False,
                "error": str(e),
            }))
            sys.exit(1)
