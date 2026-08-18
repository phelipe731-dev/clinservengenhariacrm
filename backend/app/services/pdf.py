from io import BytesIO

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

from app.models.quote import Quote
from app.models.work_order import WorkOrder


def _base_canvas(buffer: BytesIO, title: str) -> canvas.Canvas:
    pdf = canvas.Canvas(buffer, pagesize=A4)
    pdf.setTitle(title)
    pdf.setFont("Helvetica-Bold", 16)
    pdf.drawString(20 * mm, 280 * mm, "Clinserv Engenharia")
    pdf.setFont("Helvetica", 10)
    return pdf


def work_order_pdf(work_order: WorkOrder) -> bytes:
    buffer = BytesIO()
    pdf = _base_canvas(buffer, f"OS {work_order.code}")
    lines = [
        f"Ordem de Servico: {work_order.code}",
        f"Cliente: {work_order.customer.legal_name}",
        f"Equipamento: {work_order.equipment.name if work_order.equipment else '-'}",
        f"Tecnico: {work_order.technician.name if work_order.technician else '-'}",
        f"Status: {work_order.status}",
        "",
        f"Defeito relatado: {work_order.reported_issue or '-'}",
        f"Diagnostico: {work_order.diagnosis or '-'}",
        f"Servico recomendado: {work_order.recommended_service or '-'}",
        f"Servico executado: {work_order.executed_service or '-'}",
        f"Observacoes tecnicas: {work_order.technical_notes or '-'}",
        f"Recomendacoes futuras: {work_order.future_recommendations or '-'}",
    ]
    y = 265 * mm
    for line in lines:
        pdf.drawString(20 * mm, y, line[:110])
        y -= 8 * mm
    pdf.showPage()
    pdf.save()
    return buffer.getvalue()


def quote_pdf(quote: Quote) -> bytes:
    buffer = BytesIO()
    pdf = _base_canvas(buffer, f"Orcamento {quote.code}")
    lines = [
        f"Orcamento: {quote.code}",
        f"Cliente: {quote.customer.legal_name}",
        f"OS vinculada: {quote.work_order.code if quote.work_order else '-'}",
        f"Status: {quote.status}",
        f"Validade: {quote.valid_until.isoformat() if quote.valid_until else '-'}",
        "",
    ]
    y = 265 * mm
    for line in lines:
        pdf.drawString(20 * mm, y, line[:110])
        y -= 8 * mm

    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawString(20 * mm, y, "Itens")
    y -= 8 * mm
    pdf.setFont("Helvetica", 10)
    for item in quote.items:
        description = f"{item.description} | qtd {item.quantity} | unit R$ {item.unit_price}"
        pdf.drawString(20 * mm, y, description[:110])
        y -= 7 * mm

    y -= 4 * mm
    summary = [
        f"Subtotal: R$ {quote.subtotal}",
        f"Desconto: R$ {quote.discount_value}",
        f"Total: R$ {quote.total_value}",
        f"Custo: R$ {quote.total_cost}",
        f"Margem: {quote.margin_percent}%",
    ]
    for line in summary:
        pdf.drawString(20 * mm, y, line[:110])
        y -= 8 * mm

    pdf.showPage()
    pdf.save()
    return buffer.getvalue()
