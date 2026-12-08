import io
import html
import re
from datetime import timedelta
import qrcode
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_RIGHT, TA_CENTER
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image, HRFlowable
from app.config import settings
from app import models

IST_OFFSET = timedelta(hours=5, minutes=30)

def _esc(val) -> str:
    """Escape XML special characters so ReportLab Paragraph never crashes on &, <, >."""
    if val is None:
        return ""
    return html.escape(str(val), quote=False)

def _fmt_inr(amount) -> str:
    """Format INR reliably in Helvetica (built-in Helvetica lacks the Unicode rupee glyph)."""
    val = float(amount or 0.0)
    return f"Rs. {val:,.2f}"

def _fmt_ist(dt) -> str:
    if not dt:
        return "N/A"
    ist_dt = dt + IST_OFFSET
    return ist_dt.strftime("%d %b %Y, %I:%M %p IST")

def _human_status(status: str) -> str:
    mapping = {
        "ORDER_PLACED": "Order Placed",
        "PAYMENT_UNDER_REVIEW": "Payment Under Review",
        "PAYMENT_CONFIRMED": "Payment Confirmed",
        "MATERIAL_AWAITING": "Awaiting Fabric",
        "MATERIAL_RECEIVED": "Fabric Received",
        "DESIGNING_IN_PROGRESS": "Cutting & Design",
        "STITCHING_IN_PROGRESS": "Stitching",
        "QUALITY_CHECK": "Quality Check",
        "READY_FOR_DELIVERY": "Ready for Delivery",
        "SHIPPED": "Out for Delivery",
        "DELIVERED": "Delivered",
        "CANCELLED": "Cancelled",
    }
    return mapping.get(status or "", (status or "Order Placed").replace("_", " ").title())

def _build_qr_image(url: str, size: int = 64) -> Image:
    qr_buffer = io.BytesIO()
    qr = qrcode.QRCode(box_size=4, border=2, error_correction=qrcode.constants.ERROR_CORRECT_M)
    qr.add_data(url)
    qr.make(fit=True)
    qr_img = qr.make_image(fill_color="#111111", back_color="#ffffff")
    qr_img.save(qr_buffer, format="PNG")
    qr_buffer.seek(0)
    return Image(qr_buffer, width=size, height=size)

def _clean_multiline_notes(raw_text: str) -> str:
    cleaned = re.sub(r'\n{2,}', '\n', (raw_text or "").strip())
    return _esc(cleaned).replace("\n", "<br/>")

def generate_invoice_pdf(order: models.Order) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=36,
        leftMargin=36,
        topMargin=32,
        bottomMargin=32,
        title=f"Invoice INV-{order.orderNumber}"
    )

    styles = getSampleStyleSheet()
    ink_dark = colors.HexColor("#111827")
    ink_muted = colors.HexColor("#6B7280")
    accent_gold = colors.HexColor("#B4891C")
    accent_green = colors.HexColor("#065F46")
    accent_red = colors.HexColor("#991B1B")
    surface_light = colors.HexColor("#F9FAFB")
    surface_warm = colors.HexColor("#FCF9F2")
    border_light = colors.HexColor("#E5E7EB")

    brand_style = ParagraphStyle(
        "BrandTitle",
        parent=styles["Heading1"],
        fontSize=20,
        leading=24,
        textColor=ink_dark,
        fontName="Helvetica-Bold",
        spaceAfter=2,
    )
    invoice_right_style = ParagraphStyle(
        "InvoiceRight",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13.5,
        textColor=ink_dark,
        alignment=TA_RIGHT,
    )
    section_label_style = ParagraphStyle(
        "SectionLabel",
        parent=styles["Normal"],
        fontSize=8,
        leading=11,
        textColor=accent_gold,
        fontName="Helvetica-Bold",
        spaceAfter=4,
    )
    bold_style = ParagraphStyle(
        "InvoiceBold",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13,
        textColor=ink_dark,
        fontName="Helvetica-Bold",
    )
    th_style = ParagraphStyle(
        "TableHead",
        parent=styles["Normal"],
        fontSize=9,
        leading=12,
        textColor=colors.white,
        fontName="Helvetica-Bold",
    )
    th_right_style = ParagraphStyle(
        "TableHeadRight",
        parent=th_style,
        alignment=TA_RIGHT,
    )
    normal_style = ParagraphStyle(
        "InvoiceNormal",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13.5,
        textColor=ink_dark,
    )
    small_muted_style = ParagraphStyle(
        "SmallMuted",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=12,
        textColor=ink_muted,
    )
    footer_style = ParagraphStyle(
        "FooterStyle",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=12,
        textColor=ink_muted,
        alignment=TA_CENTER,
    )

    story = []

    # --- 1. Header with Brand, Invoice Meta, and Order Tracking QR ---
    tracking_link = f"{settings.FRONTEND_URL.rstrip('/')}/track?orderId={order.orderNumber}"
    qr_img = _build_qr_image(tracking_link, size=62)

    header_row = [
        [
            Paragraph(
                "<b>AMMAJI FASHIONS</b><br/>"
                "<font size=9 color='#6B7280'>Bespoke Blouse Designing &amp; Custom Tailoring</font><br/>"
                f"<font size=8 color='#6B7280'>Helpline / WhatsApp: +{_esc(settings.BOUTIQUE_PHONE)}</font>",
                brand_style,
            ),
            Paragraph(
                "<font size=14><b>ORDER INVOICE</b></font><br/>"
                f"<b>Invoice #:</b> INV-{_esc(order.orderNumber)}<br/>"
                f"<b>Order #:</b> {_esc(order.orderNumber)}<br/>"
                f"<b>Date:</b> {_esc(_fmt_ist(order.createdAt))}",
                invoice_right_style,
            ),
            qr_img,
        ]
    ]
    t_header = Table(header_row, colWidths=[250, 200, 73])
    t_header.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ALIGN", (1, 0), (1, 0), "RIGHT"),
        ("ALIGN", (2, 0), (2, 0), "RIGHT"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(t_header)
    story.append(HRFlowable(width="100%", thickness=1.5, color=ink_dark, spaceBefore=4, spaceAfter=14))

    # --- 2. Customer & Order Metadata Two-Column Box ---
    user_name = _esc(order.user.name if (order.user and order.user.name) else "Valued Customer")
    user_email = _esc(order.user.email if (order.user and order.user.email) else "N/A")
    user_mobile = _esc(order.user.mobile if (order.user and order.user.mobile) else "N/A")
    address = _esc(order.deliveryAddress or (order.user.address if order.user else "N/A") or "N/A")

    payment_mode_label = "20% Advance Booking" if order.paymentType == "ADVANCE_20" else "Full Payment (100%)"
    pay_status_label = {
        "SUCCESS": "Paid / Confirmed",
        "UNDER_REVIEW": "Under Review",
        "REJECTED": "Verification Failed",
        "FAILED": "Failed",
        "PENDING": "Pending",
    }.get(order.paymentStatus or "PENDING", _esc(order.paymentStatus or "Pending"))

    courier_label = (
        "Boutique Doorstep Pickup"
        if order.courierOption == "BOUTIQUE"
        else "Self / Direct Fabric Drop"
    )
    fitting_label = (
        "Sample Blouse Provided"
        if getattr(order, "measurementType", "CUSTOM") == "SAMPLE_BLOUSE"
        else "Custom Tape Measurements"
    )

    info_data = [
        [
            Paragraph("BILLED TO", section_label_style),
            Paragraph("ORDER &amp; PAYMENT SUMMARY", section_label_style),
        ],
        [
            Paragraph(
                f"<b>{user_name}</b><br/>"
                f"Mobile: {user_mobile}<br/>"
                f"Email: {user_email}<br/>"
                f"Address: {address}",
                normal_style,
            ),
            Paragraph(
                f"<b>Order Status:</b> {_esc(_human_status(order.orderStatus))}<br/>"
                f"<b>Payment Plan:</b> {payment_mode_label}<br/>"
                f"<b>Payment Status:</b> {pay_status_label}<br/>"
                f"<b>Txn Reference:</b> {_esc(order.transactionNumber or 'N/A')}<br/>"
                f"<b>Fitting Method:</b> {fitting_label}",
                normal_style,
            ),
        ],
    ]
    t_info = Table(info_data, colWidths=[261, 262])
    t_info.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), surface_light),
        ("BOX", (0, 0), (-1, -1), 0.75, border_light),
        ("LINEBEFORE", (1, 0), (1, -1), 0.5, border_light),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, 0), 10),
        ("BOTTOMPADDING", (0, 0), (-1, 0), 2),
        ("TOPPADDING", (0, 1), (-1, 1), 2),
        ("BOTTOMPADDING", (0, 1), (-1, 1), 10),
    ]))
    story.append(t_info)
    story.append(Spacer(1, 16))

    # --- 3. Service / Item Table ---
    design_name = _esc(order.design.name if order.design else (order.customDesignName or "Custom Blouse Stitching"))
    raw_desc = order.design.description if order.design else (order.customDesignDetails or "Custom tailored blouse stitching")
    design_desc = _esc(raw_desc)

    items_data = [
        [
            Paragraph("ITEM &amp; STITCHING DESCRIPTION", th_style),
            Paragraph("LOGISTICS", th_style),
            Paragraph("AMOUNT (INR)", th_right_style),
        ],
        [
            Paragraph(
                f"<b>{design_name}</b><br/>"
                f"<font size=8.5 color='#6B7280'>{design_desc}</font>",
                normal_style,
            ),
            Paragraph(courier_label, normal_style),
            Paragraph(f"<b>{_fmt_inr(order.amount)}</b>", ParagraphStyle("AmtRight", parent=bold_style, alignment=TA_RIGHT)),
        ],
    ]
    t_items = Table(items_data, colWidths=[303, 120, 100])
    t_items.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), ink_dark),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("BOX", (0, 0), (-1, -1), 0.75, border_light),
        ("LINEBELOW", (0, 1), (-1, 1), 0.75, border_light),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, 0), 8),
        ("BOTTOMPADDING", (0, 0), (-1, 0), 8),
        ("TOPPADDING", (0, 1), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 1), (-1, -1), 10),
    ]))
    story.append(t_items)
    story.append(Spacer(1, 12))

    # --- 4. Payment Totals Card (Right-Aligned) ---
    paid_amt = order.paidAmount if order.paidAmount is not None else 0.0
    balance_amt = order.balanceAmount if order.balanceAmount is not None else max(0.0, float(order.amount or 0.0) - float(paid_amt))

    summary_rows = [
        [Paragraph("Order Total", normal_style), Paragraph(_fmt_inr(order.amount), invoice_right_style)],
        [
            Paragraph(f"Amount Paid ({'20% Advance' if order.paymentType == 'ADVANCE_20' else 'Paid Online'})", bold_style),
            Paragraph(f"<font color='#065F46'><b>{_fmt_inr(paid_amt)}</b></font>", invoice_right_style),
        ],
        [
            Paragraph("Balance Due on Delivery", bold_style),
            Paragraph(
                f"<font color='{'#991B1B' if balance_amt > 0 else '#065F46'}'><b>{_fmt_inr(balance_amt)}</b></font>",
                invoice_right_style,
            ),
        ],
    ]
    t_summary = Table(summary_rows, colWidths=[175, 115])
    t_summary.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), surface_warm),
        ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#E5D4A1")),
        ("LINEABOVE", (0, 2), (-1, 2), 0.75, colors.HexColor("#E5D4A1")),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    summary_wrapper = Table([["", t_summary]], colWidths=[233, 290])
    summary_wrapper.setStyle(TableStyle([
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))
    story.append(summary_wrapper)
    story.append(Spacer(1, 16))

    # --- 5. Measurements & Special Instructions Snapshot ---
    m = order.measurement
    has_measurements = bool(
        m and any([m.bust, m.waist, m.shoulder, m.blouseLength, m.sleeveLength, m.armhole, m.frontNeck, m.backNeck])
    )
    if has_measurements:
        def _inch(v):
            return f"{v:g} in" if v is not None else "-"

        meas_data = [
            [Paragraph("SAVED MEASUREMENTS (INCHES)", section_label_style), "", "", ""],
            [
                Paragraph(f"<b>Bust:</b> {_inch(m.bust)}", small_muted_style),
                Paragraph(f"<b>Waist:</b> {_inch(m.waist)}", small_muted_style),
                Paragraph(f"<b>Shoulder:</b> {_inch(m.shoulder)}", small_muted_style),
                Paragraph(f"<b>Length:</b> {_inch(m.blouseLength)}", small_muted_style),
            ],
            [
                Paragraph(f"<b>Sleeve:</b> {_inch(m.sleeveLength)}", small_muted_style),
                Paragraph(f"<b>Armhole:</b> {_inch(m.armhole)}", small_muted_style),
                Paragraph(f"<b>Front Neck:</b> {_inch(m.frontNeck)}", small_muted_style),
                Paragraph(f"<b>Back Neck:</b> {_inch(m.backNeck)}", small_muted_style),
            ],
        ]
        t_meas = Table(meas_data, colWidths=[130, 130, 131, 132])
        t_meas.setStyle(TableStyle([
            ("SPAN", (0, 0), (3, 0)),
            ("BACKGROUND", (0, 0), (-1, -1), surface_light),
            ("BOX", (0, 0), (-1, -1), 0.75, border_light),
            ("LEFTPADDING", (0, 0), (-1, -1), 10),
            ("RIGHTPADDING", (0, 0), (-1, -1), 10),
            ("TOPPADDING", (0, 0), (-1, 0), 8),
            ("BOTTOMPADDING", (0, 0), (-1, 0), 3),
            ("TOPPADDING", (0, 1), (-1, -1), 3),
            ("BOTTOMPADDING", (0, 1), (-1, -1), 6),
        ]))
        story.append(t_meas)
        story.append(Spacer(1, 12))

    if order.specialInstructions and order.specialInstructions.strip():
        notes_html = _clean_multiline_notes(order.specialInstructions)
        notes_box = Table(
            [
                [Paragraph("SPECIAL TAILORING NOTES", section_label_style)],
                [Paragraph(notes_html, small_muted_style)],
            ],
            colWidths=[523],
        )
        notes_box.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), surface_light),
            ("BOX", (0, 0), (-1, -1), 0.75, border_light),
            ("LEFTPADDING", (0, 0), (-1, -1), 10),
            ("RIGHTPADDING", (0, 0), (-1, -1), 10),
            ("TOPPADDING", (0, 0), (-1, 0), 8),
            ("BOTTOMPADDING", (0, 0), (-1, 0), 2),
            ("TOPPADDING", (0, 1), (-1, 1), 2),
            ("BOTTOMPADDING", (0, 1), (-1, 1), 8),
        ]))
        story.append(notes_box)
        story.append(Spacer(1, 16))

    # --- 6. Clean Footer ---
    story.append(HRFlowable(width="100%", thickness=0.5, color=border_light, spaceBefore=6, spaceAfter=10))
    story.append(Paragraph(
        f"Thank you for choosing <b>Ammaji Fashions</b>. Scan the QR code above anytime to track your stitching status.<br/>"
        f"Need help? Message us on WhatsApp at <b>+{_esc(settings.BOUTIQUE_PHONE)}</b>. This is a computer-generated invoice.",
        footer_style,
    ))

    doc.build(story)
    return buffer.getvalue()


def generate_job_card_pdf(order: models.Order) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=30,
        leftMargin=30,
        topMargin=30,
        bottomMargin=30,
        title=f"Job Card {order.orderNumber}"
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "JobCardTitle",
        parent=styles["Heading1"],
        fontSize=18,
        leading=22,
        textColor=colors.HexColor("#003366"),
        fontName="Helvetica-Bold",
    )
    bold_style = ParagraphStyle(
        "JobCardBold",
        parent=styles["Normal"],
        fontSize=10,
        leading=13,
        fontName="Helvetica-Bold",
    )
    normal_style = ParagraphStyle(
        "JobCardNormal",
        parent=styles["Normal"],
        fontSize=10,
        leading=13,
    )

    story = []

    tracking_link = f"{settings.FRONTEND_URL.rstrip('/')}/track?orderId={order.orderNumber}"
    reportlab_qr = _build_qr_image(tracking_link, size=70)

    # Header with QR code
    header_data = [
        [
            Paragraph(
                "<b>AMMAJI FASHIONS — WORKSHOP JOB CARD</b><br/>"
                f"<font size=12 color='#8B0000'><b>ORDER #{_esc(order.orderNumber)}</b></font><br/>"
                f"<font size=9 color='#666'>Date: {_esc(_fmt_ist(order.createdAt))}</font>",
                title_style,
            ),
            reportlab_qr,
        ]
    ]
    t_header = Table(header_data, colWidths=[440, 80])
    t_header.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ALIGN", (1, 0), (1, 0), "RIGHT"),
    ]))
    story.append(t_header)
    story.append(Spacer(1, 15))

    # Basic Info
    cust_name = order.user.name if (order.user and order.user.name) else "Customer"
    cust_phone = order.user.mobile if (order.user and order.user.mobile) else "N/A"
    design_name = order.design.name if order.design else (order.customDesignName or "Custom Pattern")

    order_info = [
        ["Customer Name:", cust_name, "Phone:", cust_phone],
        ["Design Pattern:", design_name, "Fabric Courier:", order.courierOption or "Standard"],
        ["Order Status:", _human_status(order.orderStatus), "Payment:", f"Paid: {_fmt_inr(order.paidAmount)} / Bal: {_fmt_inr(order.balanceAmount)}"],
    ]
    t_order_info = Table(order_info, colWidths=[100, 160, 100, 160])
    t_order_info.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F2F5F8")),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D0D8E0")),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(t_order_info)
    story.append(Spacer(1, 15))

    # Measurement Grid
    if getattr(order, "measurementType", "CUSTOM") == "SAMPLE_BLOUSE":
        sample_title = "<b>FITTING METHOD: SAMPLE BLOUSE SENT BY CUSTOMER</b><br/><font size=9 color='#666'>Master cutter: Copy exact chest, waist and armhole fit from customer's sample blouse.</font>"
        if getattr(order, "sampleBlouseNotes", None):
            sample_title += f"<br/><font color='#8B0000'><b>Customer Fit Notes on Sample:</b> {_esc(order.sampleBlouseNotes)}</font>"
        story.append(Paragraph(sample_title, bold_style))
        story.append(Spacer(1, 5))
    else:
        story.append(Paragraph("<b>TAILORING MEASUREMENTS (INCHES):</b>", bold_style))
        story.append(Spacer(1, 5))

    m = order.measurement
    m_data = [
        [
            Paragraph("<b>Bust Size:</b> " + (str(m.bust) + '"' if m and m.bust else "-"), normal_style),
            Paragraph("<b>Waist:</b> " + (str(m.waist) + '"' if m and m.waist else "-"), normal_style),
            Paragraph("<b>Shoulder:</b> " + (str(m.shoulder) + '"' if m and m.shoulder else "-"), normal_style),
        ],
        [
            Paragraph("<b>Blouse Length:</b> " + (str(m.blouseLength) + '"' if m and m.blouseLength else "-"), normal_style),
            Paragraph("<b>Sleeve Length:</b> " + (str(m.sleeveLength) + '"' if m and m.sleeveLength else "-"), normal_style),
            Paragraph("<b>Armhole:</b> " + (str(m.armhole) + '"' if m and m.armhole else "-"), normal_style),
        ],
        [
            Paragraph("<b>Front Neck Depth:</b> " + (str(m.frontNeck) + '"' if m and m.frontNeck else "-"), normal_style),
            Paragraph("<b>Back Neck Depth:</b> " + (str(m.backNeck) + '"' if m and m.backNeck else "-"), normal_style),
            Paragraph("<b>Cups/Padded:</b> Standard", normal_style),
        ],
    ]
    t_meas = Table(m_data, colWidths=[173, 173, 174])
    t_meas.setStyle(TableStyle([
        ("GRID", (0, 0), (-1, -1), 1, colors.HexColor("#003366")),
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FFFFFF")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    story.append(t_meas)
    story.append(Spacer(1, 15))

    # Special Instructions & Cutting Notes
    raw_notes = (order.specialInstructions or "None") + (" | " + m.otherMeasurements if (m and m.otherMeasurements) else "")
    notes_data = [
        [Paragraph("<b>Special Stitching &amp; Neck/Back Notes:</b>", bold_style)],
        [Paragraph(_clean_multiline_notes(raw_notes), normal_style)],
    ]
    t_notes = Table(notes_data, colWidths=[520])
    t_notes.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#FFF2E6")),
        ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#FFFAF5")),
        ("BOX", (0, 0), (-1, -1), 1, colors.HexColor("#FFB266")),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(t_notes)
    story.append(Spacer(1, 20))

    # Workshop Checklist
    checklist_data = [
        [
            Paragraph("<b>Step</b>", bold_style),
            Paragraph("<b>Tailor Signature</b>", bold_style),
            Paragraph("<b>Date / Notes</b>", bold_style),
        ],
        ["[  ] 1. Raw Fabric Checked & Ironed", "", ""],
        ["[  ] 2. Pattern Cut & Lined", "", ""],
        ["[  ] 3. Maggam / Zari Embroidery Verified", "", ""],
        ["[  ] 4. Machine Stitching & Piping", "", ""],
        ["[  ] 5. Tassels / Latkans Attached", "", ""],
        ["[  ] 6. Final QC & Ironing Pass", "", ""],
    ]
    t_check = Table(checklist_data, colWidths=[240, 140, 140])
    t_check.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#E0E0E0")),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#999999")),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(t_check)

    doc.build(story)
    return buffer.getvalue()
