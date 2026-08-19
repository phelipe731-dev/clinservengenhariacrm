from __future__ import annotations

from copy import deepcopy
from datetime import datetime
from io import BytesIO
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile
from xml.etree import ElementTree as ET

from app.models.fiscal_invoice import FiscalInvoice
from app.models.work_order import WorkOrder

W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
XML_NS = "http://www.w3.org/XML/1998/namespace"
NS = {"w": W_NS}
W = f"{{{W_NS}}}"
TEMPLATE_PATH = Path(__file__).resolve().parents[1] / "templates" / "modelo-os.docx"


def _paragraph_text(paragraph: ET.Element) -> str:
    return "".join(node.text or "" for node in paragraph.findall(".//w:t", NS))


def _digits(value: str | None) -> str:
    return "".join(char for char in value or "" if char.isdigit())


def _format_date(value: datetime | None) -> str:
    if not value:
        return "__/__/____"
    return value.strftime("%d/%m/%Y")


def _format_money(value: float) -> str:
    integer, decimal = f"{value:.2f}".split(".")
    groups: list[str] = []
    while integer:
        groups.append(integer[-3:])
        integer = integer[:-3]
    return f"R$ {'.'.join(reversed(groups))},{decimal}"


def _clean_note_label(notes: str, label: str) -> str:
    patterns = [
        rf"{label}\s*:\s*\d{{2}}/\d{{2}}/\d{{4}}\.?",
        rf"{label}\s*:\s*\d{{2}}/\d{{2}}/\d{{4}}",
    ]
    cleaned = notes
    for pattern in patterns:
        cleaned = re.sub(pattern, "", cleaned, flags=re.IGNORECASE)
    return re.sub(r"\s+", " ", cleaned).strip(" .")


def _extract_signature_date(notes: str | None, label: str) -> str | None:
    if not notes:
        return None
    match = re.search(rf"{label}\s*:\s*(\d{{2}}/\d{{2}}/\d{{4}})", notes, flags=re.IGNORECASE)
    return match.group(1) if match else None


def _work_order_item_rows(work_order: WorkOrder) -> list[tuple[str, str, str]]:
    notes = work_order.technical_notes or ""
    rows: list[tuple[str, str, str]] = []
    for quantity, description, value in re.findall(
        r"(\d+(?:[.,]\d+)?)x\s+(.+?)\s*-\s*R\$\s*([\d\.,]+)",
        notes,
        flags=re.IGNORECASE,
    ):
        amount = float(value.replace(".", "").replace(",", "."))
        rows.append((description.strip(), quantity.replace(".", ","), _format_money(amount)))
    if rows:
        return rows[:5]

    active_parts = [part for part in work_order.parts if not part.reversed_at]
    for part in active_parts[:5]:
        description = part.item.name if part.item else f"Item #{part.item_id}"
        rows.append((description, f"{float(part.quantity):.0f}", _format_money(float(part.quantity) * float(part.unit_price_snapshot))))
    if rows:
        return rows

    if float(work_order.total_value or 0) > 0:
        return [("Servico executado", "01", _format_money(float(work_order.total_value or 0)))]
    return []


def _latest_invoice(work_order: WorkOrder) -> FiscalInvoice | None:
    if not work_order.fiscal_invoices:
        return None
    return max(work_order.fiscal_invoices, key=lambda invoice: invoice.created_at)


def _observation_lines(work_order: WorkOrder, invoice: FiscalInvoice | None) -> list[str]:
    lines = ["Serviço referente à NFS-e emitida por esta empresa, conforme dados abaixo:"]
    if invoice:
        lines.append(f"Chave de Acesso da NFS-e: {invoice.access_key or 'Nao informada'}")
        lines.append(f"Número da NFS-e: {invoice.number or invoice.id}")
        lines.append(f"Número da DPS: {invoice.number or invoice.id}")
        lines.append(f"Série da DPS: {invoice.series or '-'}")
        competency = invoice.authorized_at or invoice.issued_at or work_order.concluded_at or work_order.service_date
        lines.append(f"Competência da NFS-e: {_format_date(competency)}")
        return lines

    lines.append("NFS-e ainda nao emitida para esta OS.")
    return lines


def _set_cell_lines(cell: ET.Element, lines: list[str]) -> None:
    paragraph_template = cell.find("./w:p", NS)
    paragraph_props = deepcopy(paragraph_template.find("./w:pPr", NS)) if paragraph_template is not None and paragraph_template.find("./w:pPr", NS) is not None else None
    first_run = paragraph_template.find("./w:r", NS) if paragraph_template is not None else None
    run_props = deepcopy(first_run.find("./w:rPr", NS)) if first_run is not None and first_run.find("./w:rPr", NS) is not None else None

    for child in list(cell):
        if child.tag != f"{W}tcPr":
            cell.remove(child)

    content_lines = lines or [""]
    for line in content_lines:
        paragraph = ET.Element(f"{W}p")
        if paragraph_props is not None:
            paragraph.append(deepcopy(paragraph_props))
        run = ET.SubElement(paragraph, f"{W}r")
        if run_props is not None:
            run.append(deepcopy(run_props))
        text = ET.SubElement(run, f"{W}t")
        if line.startswith(" ") or line.endswith(" "):
            text.set(f"{{{XML_NS}}}space", "preserve")
        text.text = line
        cell.append(paragraph)


def _table_cells(table: ET.Element) -> list[list[ET.Element]]:
    return [[cell for cell in row.findall("./w:tc", NS)] for row in table.findall("./w:tr", NS)]


def work_order_docx(work_order: WorkOrder) -> bytes:
    if not TEMPLATE_PATH.exists():
        raise FileNotFoundError(f"Template DOCX nao encontrado em {TEMPLATE_PATH}")

    with ZipFile(TEMPLATE_PATH) as source_zip:
        source_files = {name: source_zip.read(name) for name in source_zip.namelist()}

    document_root = ET.fromstring(source_files["word/document.xml"])
    tables = document_root.findall(".//w:tbl", NS)

    customer = work_order.customer
    unit = work_order.unit
    equipment = work_order.equipment
    invoice = _latest_invoice(work_order)
    signature_tech_date = _extract_signature_date(work_order.technical_notes, "Assinatura do responsável técnico") or _format_date(work_order.concluded_at or work_order.service_date)
    signature_customer_date = _extract_signature_date(work_order.technical_notes, "Assinatura do cliente") or _format_date(work_order.concluded_at or work_order.service_date)
    technical_notes = _clean_note_label(_clean_note_label(work_order.technical_notes or "", "Assinatura do responsável técnico"), "Assinatura do cliente")
    occurrence = work_order.executed_service or work_order.recommended_service or work_order.reported_issue or "Nao informado"
    notes_footer = work_order.future_recommendations or "NOTA: Os serviços executados e a substituição de peças têm garantia assegurada de 90 (noventa) dias. Caso ocorra qualquer tipo de intervenção e/ou manutenção executada por terceiros, o cliente perderá o direito de requerer a garantia."

    t3 = _table_cells(tables[2])
    _set_cell_lines(t3[0][0], [f"Ordem de Serviço nº: {work_order.code}"])
    _set_cell_lines(t3[0][1], [f"Data do serviço: {_format_date(work_order.service_date or work_order.concluded_at or work_order.opened_at)}"])
    _set_cell_lines(t3[0][2], [f"Unidade: {unit.name if unit else '-'}"])

    t4 = _table_cells(tables[3])
    _set_cell_lines(t4[0][0], [f"Cliente: {customer.legal_name}"])
    address = customer.address or unit.address or "Nao informado"
    city_state = " - ".join(part for part in [customer.city, customer.state] if part)
    zip_code = customer.zip_code or ""
    suffix = " ".join(part for part in [city_state, zip_code] if part).strip()
    full_address = address if not suffix else f"{address} - {suffix}"
    _set_cell_lines(t4[1][0], [f"Endereço: {full_address}"])
    _set_cell_lines(t4[2][0], [f"Fone: {customer.phone or unit.phone or ''}"])
    _set_cell_lines(t4[2][1], [f"CNPJ/CPF: {customer.document}"])

    t5 = _table_cells(tables[4])
    _set_cell_lines(t5[0][0], [f"Equipamento: {equipment.name if equipment else '-'}"])
    _set_cell_lines(t5[0][1], [f"Modelo: {equipment.model if equipment and equipment.model else '-'}"])
    _set_cell_lines(t5[1][0], [f"Marca: {equipment.manufacturer if equipment and equipment.manufacturer else '-'}"])
    _set_cell_lines(t5[1][1], [f"Nº de série: {equipment.serial_number if equipment and equipment.serial_number else '-'}"])
    _set_cell_lines(t5[2][0], [f"Local: {unit.name if unit else '-'}"])
    _set_cell_lines(t5[2][1], [f"Nº de patrimônio: {equipment.asset_tag if equipment and equipment.asset_tag else '______________________'}"])

    t6 = _table_cells(tables[5])
    _set_cell_lines(t6[1][0], [occurrence])

    t7 = _table_cells(tables[6])
    rows = _work_order_item_rows(work_order)
    for index in range(1, min(len(t7), 6)):
        item = rows[index - 1] if index - 1 < len(rows) else ("", "", "")
        _set_cell_lines(t7[index][0], [item[0]])
        _set_cell_lines(t7[index][1], [item[1]])
        _set_cell_lines(t7[index][2], [item[2]])

    t8 = _table_cells(tables[7])
    observation_lines = _observation_lines(work_order, invoice)
    if technical_notes:
        observation_lines.extend(["", technical_notes])
    _set_cell_lines(t8[1][0], observation_lines)

    t9 = _table_cells(tables[8])
    _set_cell_lines(t9[1][0], [f"Responsável Técnico - Clinserv Engenharia    Data: {signature_tech_date}"])
    _set_cell_lines(t9[1][1], [f"Cliente    Data: {signature_customer_date}"])

    t10 = _table_cells(tables[9])
    _set_cell_lines(t10[0][0], [notes_footer])

    source_files["word/document.xml"] = ET.tostring(document_root, encoding="utf-8", xml_declaration=True)
    buffer = BytesIO()
    with ZipFile(buffer, "w", ZIP_DEFLATED) as output_zip:
        for name, content in source_files.items():
            output_zip.writestr(name, content)
    return buffer.getvalue()
