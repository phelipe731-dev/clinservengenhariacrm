from __future__ import annotations

from datetime import datetime, timezone
from xml.etree import ElementTree as ET
from html import escape
import base64
import hashlib

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.models.fiscal_invoice import FiscalInvoice, FiscalInvoiceStatus
from app.models.user import User
from app.models.work_order import WorkOrder

ABRASF_NS = "http://www.abrasf.org.br/nfse.xsd"
SOAP_ENV_NS = "http://schemas.xmlsoap.org/soap/envelope/"
SIL_NS = "http://webservices.sil.com/"
ET.register_namespace("", ABRASF_NS)
ET.register_namespace("soapenv", SOAP_ENV_NS)
ET.register_namespace("web", SIL_NS)


def _text(value: object | None) -> str:
    if value is None:
        return ""
    return str(value)


def _digits(value: object | None) -> str:
    return "".join(char for char in _text(value) if char.isdigit())


def _date(value: datetime | None = None) -> str:
    return (value or datetime.now(timezone.utc)).date().isoformat()


def nfse_password_hash(password: str) -> str:
    return base64.b64encode(hashlib.sha1(password.encode("utf-8")).digest()).decode("ascii")


def wsinterface_hash_senha() -> str | None:
    if settings.NFSE_WS_PASSWORD_HASH:
        return settings.NFSE_WS_PASSWORD_HASH
    if settings.NFSE_WS_PASSWORD:
        return nfse_password_hash(settings.NFSE_WS_PASSWORD)
    return None


def _add(parent: ET.Element, tag: str, text: object | None = None) -> ET.Element:
    child = ET.SubElement(parent, f"{{{ABRASF_NS}}}{tag}")
    if text is not None:
        child.text = _text(text)
    return child


def build_enviar_lote_rps_xml(work_order: WorkOrder, *, rps_number: int, lote_number: int) -> str:
    customer = work_order.customer
    service_description = work_order.executed_service or work_order.recommended_service or work_order.reported_issue
    service_description = service_description or f"Prestacao de servicos referente a OS {work_order.code}"
    service_value = float(work_order.total_value or 0)

    root = ET.Element(f"{{{ABRASF_NS}}}EnviarLoteRpsEnvio")
    lote = _add(root, "LoteRps")
    lote.set("Id", f"lote_{lote_number}")
    lote.set("versao", "2.01")
    _add(lote, "NumeroLote", lote_number)
    cpf_cnpj = _add(lote, "CpfCnpj")
    _add(cpf_cnpj, "Cnpj", _digits(settings.NFSE_ISSUER_CNPJ))
    _add(lote, "InscricaoMunicipal", settings.NFSE_ISSUER_MUNICIPAL_REGISTRATION)
    _add(lote, "QuantidadeRps", "1")

    lista_rps = _add(lote, "ListaRps")
    rps = _add(lista_rps, "Rps")
    declaracao = _add(rps, "InfDeclaracaoPrestacaoServico")

    rps_node = _add(declaracao, "Rps")
    identificacao = _add(rps_node, "IdentificacaoRps")
    _add(identificacao, "Numero", rps_number)
    _add(identificacao, "Serie", settings.NFSE_DEFAULT_SERIES)
    _add(identificacao, "Tipo", "1")
    _add(rps_node, "DataEmissao", _date(work_order.concluded_at or work_order.service_date))
    _add(rps_node, "Status", "1")

    _add(declaracao, "Competencia", _date(work_order.concluded_at or work_order.service_date))
    servico = _add(declaracao, "Servico")
    valores = _add(servico, "Valores")
    _add(valores, "ValorServicos", f"{service_value:.2f}")
    _add(valores, "Aliquota", f"{float(settings.NFSE_DEFAULT_TAX_RATE) / 100:.4f}")
    _add(servico, "IssRetido", settings.NFSE_DEFAULT_ISS_WITHHELD)
    _add(servico, "ItemListaServico", settings.NFSE_DEFAULT_SERVICE_ITEM)
    _add(servico, "Discriminacao", service_description)
    _add(servico, "CodigoMunicipio", settings.NFSE_DEFAULT_SERVICE_CITY_CODE)
    _add(servico, "ExigibilidadeISS", settings.NFSE_DEFAULT_EXIGIBILIDADE_ISS)

    prestador = _add(declaracao, "Prestador")
    prestador_cpf_cnpj = _add(prestador, "CpfCnpj")
    _add(prestador_cpf_cnpj, "Cnpj", _digits(settings.NFSE_ISSUER_CNPJ))
    _add(prestador, "InscricaoMunicipal", settings.NFSE_ISSUER_MUNICIPAL_REGISTRATION)

    tomador = _add(declaracao, "Tomador")
    identificacao_tomador = _add(tomador, "IdentificacaoTomador")
    tomador_cpf_cnpj = _add(identificacao_tomador, "CpfCnpj")
    customer_document = _digits(customer.document)
    _add(tomador_cpf_cnpj, "Cnpj" if len(customer_document) == 14 else "Cpf", customer_document)
    _add(tomador, "RazaoSocial", customer.legal_name)
    if customer.address or customer.city or customer.state or customer.zip_code:
        endereco = _add(tomador, "Endereco")
        _add(endereco, "Endereco", customer.address or "Nao informado")
        _add(endereco, "Numero", "0")
        _add(endereco, "Bairro", "Nao informado")
        _add(endereco, "CodigoMunicipio", settings.NFSE_DEFAULT_SERVICE_CITY_CODE)
        _add(endereco, "Uf", customer.state or "SP")
        _add(endereco, "CodigoPais", "1058")
        _add(endereco, "Cep", _digits(customer.zip_code) or "00000000")
    if customer.phone or customer.email:
        contato = _add(tomador, "Contato")
        _add(contato, "Telefone", _digits(customer.phone))
        _add(contato, "Email", customer.email)

    _add(declaracao, "OptanteSimplesNacional", settings.NFSE_DEFAULT_OPTANTE_SIMPLES)
    _add(declaracao, "IncentivoFiscal", settings.NFSE_DEFAULT_INCENTIVO_FISCAL)
    return ET.tostring(root, encoding="unicode", xml_declaration=True)


def build_consultar_lote_rps_xml(protocol: str) -> str:
    root = ET.Element(f"{{{ABRASF_NS}}}ConsultarLoteRpsEnvio")
    prestador = _add(root, "Prestador")
    cpf_cnpj = _add(prestador, "CpfCnpj")
    _add(cpf_cnpj, "Cnpj", _digits(settings.NFSE_ISSUER_CNPJ))
    _add(prestador, "InscricaoMunicipal", settings.NFSE_ISSUER_MUNICIPAL_REGISTRATION)
    _add(root, "Protocolo", protocol)
    return ET.tostring(root, encoding="unicode", xml_declaration=True)


def build_consultar_nfse_rps_xml(rps_number: int) -> str:
    root = ET.Element(f"{{{ABRASF_NS}}}ConsultarNfseRpsEnvio")
    identificacao = _add(root, "IdentificacaoRps")
    _add(identificacao, "Numero", rps_number)
    _add(identificacao, "Serie", settings.NFSE_DEFAULT_SERIES)
    _add(identificacao, "Tipo", "1")
    prestador = _add(root, "Prestador")
    cpf_cnpj = _add(prestador, "CpfCnpj")
    _add(cpf_cnpj, "Cnpj", _digits(settings.NFSE_ISSUER_CNPJ))
    _add(prestador, "InscricaoMunicipal", settings.NFSE_ISSUER_MUNICIPAL_REGISTRATION)
    return ET.tostring(root, encoding="unicode", xml_declaration=True)


def build_cancelar_nfse_xml(invoice_number: str) -> str:
    root = ET.Element(f"{{{ABRASF_NS}}}CancelarNfseEnvio")
    pedido = _add(root, "Pedido")
    inf = _add(pedido, "InfPedidoCancelamento")
    inf.set("Id", f"cancelamento_{_digits(settings.NFSE_ISSUER_CNPJ)}_{_digits(invoice_number)}")
    identificacao = _add(inf, "IdentificacaoNfse")
    _add(identificacao, "Numero", invoice_number)
    cpf_cnpj = _add(identificacao, "CpfCnpj")
    _add(cpf_cnpj, "Cnpj", _digits(settings.NFSE_ISSUER_CNPJ))
    _add(identificacao, "InscricaoMunicipal", settings.NFSE_ISSUER_MUNICIPAL_REGISTRATION)
    _add(identificacao, "CodigoMunicipio", settings.NFSE_ISSUER_MUNICIPALITY_CODE)
    _add(inf, "CodigoCancelamento", "1")
    return ET.tostring(root, encoding="unicode", xml_declaration=True)


def build_nota_fiscal_nacional_soap(operation: str, xml_payload: str) -> str:
    return (
        '<?xml version="1.0" encoding="utf-8"?>'
        f'<soapenv:Envelope xmlns:soapenv="{SOAP_ENV_NS}" xmlns:web="{SIL_NS}">'
        "<soapenv:Header/>"
        "<soapenv:Body>"
        f"<web:{operation}>"
        f"<xml>{escape(xml_payload)}</xml>"
        f"</web:{operation}>"
        "</soapenv:Body>"
        "</soapenv:Envelope>"
    )


def build_wsinterface_soap(xml_payload: str) -> str:
    usuario = settings.NFSE_WS_USER or ""
    hash_senha = wsinterface_hash_senha() or ""
    return (
        '<?xml version="1.0" encoding="utf-8"?>'
        f'<soapenv:Envelope xmlns:soapenv="{SOAP_ENV_NS}" xmlns:web="{SIL_NS}">'
        "<soapenv:Header/>"
        "<soapenv:Body>"
        "<web:execute>"
        f"<usuario>{escape(usuario)}</usuario>"
        f"<hashSenha>{escape(hash_senha)}</hashSenha>"
        f"<xml>{escape(xml_payload)}</xml>"
        "</web:execute>"
        "</soapenv:Body>"
        "</soapenv:Envelope>"
    )


def extract_soap_return(response_text: str) -> str:
    root = ET.fromstring(response_text)
    for element in root.iter():
        if element.tag.endswith("return"):
            return element.text or ""
    return response_text


def _local_name(tag: str) -> str:
    return tag.rsplit("}", 1)[-1]


def _find_first_text(root: ET.Element, name: str) -> str:
    for element in root.iter():
        if _local_name(element.tag) == name:
            return (element.text or "").strip()
    return ""


def _find_all_texts(root: ET.Element, names: set[str]) -> list[str]:
    values: list[str] = []
    for element in root.iter():
        if _local_name(element.tag) in names:
            text = (element.text or "").strip()
            if text:
                values.append(text)
    return values


def validate_work_order_for_nfse(work_order: WorkOrder) -> list[str]:
    errors: list[str] = []
    customer = work_order.customer

    if work_order.status != "CONCLUIDA":
        errors.append("A OS precisa estar com status CONCLUIDA para emitir NFS-e")
    if not work_order.concluded_at and not work_order.service_date:
        errors.append("A OS precisa ter data de conclusao ou data de atendimento")
    if not work_order.total_value or float(work_order.total_value) <= 0:
        errors.append("A OS precisa ter valor para emitir NFS-e")

    service_description = work_order.executed_service or work_order.recommended_service or work_order.reported_issue
    if not service_description:
        errors.append("A OS precisa ter servico executado, recomendado ou defeito relatado")

    if not customer:
        errors.append("Cliente da OS nao carregado")
        return errors

    customer_document = _digits(customer.document)
    if len(customer_document) not in {11, 14}:
        errors.append("Cliente precisa ter CPF ou CNPJ valido para emissao")
    if not customer.legal_name:
        errors.append("Cliente precisa ter razao social para emissao")
    if not customer.address:
        errors.append("Cliente precisa ter endereco para emissao")
    if not customer.city:
        errors.append("Cliente precisa ter cidade para emissao")
    if not customer.state:
        errors.append("Cliente precisa ter UF para emissao")
    if not customer.zip_code:
        errors.append("Cliente precisa ter CEP para emissao")
    return errors


def _invoice_customer_warnings(invoice: FiscalInvoice) -> list[str]:
    warnings: list[str] = []
    customer = invoice.work_order.customer if invoice.work_order else None
    if not customer:
        return ["Tomador nao carregado para validacao"]
    if not customer.address:
        warnings.append("Endereco do tomador ausente; alguns retornos podem rejeitar ou exigir revisao manual")
    if not customer.zip_code:
        warnings.append("CEP do tomador ausente; alguns retornos podem rejeitar ou exigir revisao manual")
    if not customer.state:
        warnings.append("UF do tomador ausente; sera usado SP como fallback no XML")
    return warnings


def validate_fiscal_invoice_xml(invoice: FiscalInvoice) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    if invoice.work_order:
        errors.extend(validate_work_order_for_nfse(invoice.work_order))
    xml_payload = invoice.provider_request_xml or ""
    if not xml_payload.strip():
        return ["XML de envio nao gerado"], warnings

    try:
        root = ET.fromstring(xml_payload)
    except ET.ParseError as exc:
        return [f"XML invalido: {exc}"], warnings

    if _local_name(root.tag) != "EnviarLoteRpsEnvio":
        errors.append("XML deve iniciar com EnviarLoteRpsEnvio")

    required_fields = {
        "NumeroLote": "Numero do lote ausente",
        "Cnpj": "CNPJ ausente",
        "InscricaoMunicipal": "Inscricao municipal ausente",
        "QuantidadeRps": "Quantidade de RPS ausente",
        "Numero": "Numero do RPS ausente",
        "Serie": "Serie do RPS ausente",
        "Tipo": "Tipo do RPS ausente",
        "DataEmissao": "Data de emissao ausente",
        "Competencia": "Competencia ausente",
        "ValorServicos": "Valor do servico ausente",
        "Aliquota": "Aliquota ausente",
        "IssRetido": "Indicador de ISS retido ausente",
        "ItemListaServico": "Item da lista de servico ausente",
        "Discriminacao": "Discriminacao do servico ausente",
        "CodigoMunicipio": "Codigo do municipio ausente",
        "RazaoSocial": "Razao social do tomador ausente",
    }
    for tag_name, message in required_fields.items():
        if not _find_first_text(root, tag_name):
            errors.append(message)

    try:
        service_value = float(_find_first_text(root, "ValorServicos") or "0")
    except ValueError:
        errors.append("Valor do servico precisa ser numerico")
    else:
        if service_value <= 0:
            errors.append("Valor do servico precisa ser maior que zero")

    try:
        aliquota = float(_find_first_text(root, "Aliquota") or "0")
    except ValueError:
        errors.append("Aliquota precisa ser numerica")
    else:
        if aliquota < 0:
            errors.append("Aliquota nao pode ser negativa")

    warnings.extend(_invoice_customer_warnings(invoice))
    if not settings.NFSE_SEND_ENABLED:
        warnings.append("Envio real esta desabilitado por NFSE_SEND_ENABLED=false")
    if settings.NFSE_AUTH_MODE.upper() == "WSINTERFACE" and (not settings.NFSE_WS_USER or not wsinterface_hash_senha()):
        warnings.append("Credenciais do WSInterface ainda nao configuradas")
    return errors, warnings


def preview_fiscal_invoice(invoice: FiscalInvoice) -> dict[str, object]:
    errors, warnings = validate_fiscal_invoice_xml(invoice)
    provider_request_xml = invoice.provider_request_xml or ""
    auth_mode = settings.NFSE_AUTH_MODE.upper()
    if auth_mode == "WSINTERFACE":
        soap_preview_xml = build_wsinterface_soap(provider_request_xml)
        if settings.NFSE_WS_USER:
            soap_preview_xml = soap_preview_xml.replace(settings.NFSE_WS_USER, "***usuario***")
        hash_senha = wsinterface_hash_senha()
        if hash_senha:
            soap_preview_xml = soap_preview_xml.replace(hash_senha, "***hashSenha***")
    else:
        soap_preview_xml = build_nota_fiscal_nacional_soap("NotaFiscalNacionalGerar", provider_request_xml)
    return {
        "invoice_id": invoice.id,
        "is_valid": not errors,
        "errors": errors,
        "warnings": warnings,
        "provider_request_xml": provider_request_xml,
        "soap_preview_xml": soap_preview_xml,
    }


def build_work_order_nfse_xml(work_order: WorkOrder) -> str:
    return build_enviar_lote_rps_xml(work_order, rps_number=work_order.id, lote_number=work_order.id)


def _provider_response_errors(response_xml: str) -> list[str]:
    if not response_xml.strip():
        return ["Resposta vazia do provedor"]
    try:
        root = ET.fromstring(response_xml)
    except ET.ParseError:
        lowered = response_xml.lower()
        if "erro" in lowered or "reje" in lowered:
            return [response_xml.strip()]
        return []

    errors = _find_all_texts(root, {"Mensagem", "MensagemRetorno", "Correcao", "Descricao", "faultstring"})
    codes = _find_all_texts(root, {"Codigo", "CodigoErro"})
    combined: list[str] = []
    for value in errors:
        combined.append(value)
    for value in codes:
        if value not in combined:
            combined.append(value)
    return combined


def create_work_order_nfse_draft(db: Session, work_order: WorkOrder, current_user: User) -> FiscalInvoice:
    existing = db.scalar(
        select(FiscalInvoice)
        .where(FiscalInvoice.work_order_id == work_order.id)
        .order_by(FiscalInvoice.created_at.desc())
    )
    if existing and existing.status in {
        FiscalInvoiceStatus.RASCUNHO.value,
        FiscalInvoiceStatus.PENDENTE_ENVIO.value,
        FiscalInvoiceStatus.AUTORIZADA.value,
    }:
        raise ValueError("Ja existe uma NFS-e ativa para esta OS")
    validation_errors = validate_work_order_for_nfse(work_order)
    if validation_errors:
        raise ValueError("; ".join(validation_errors))

    service_description = work_order.executed_service or work_order.recommended_service or work_order.reported_issue
    if not service_description:
        service_description = f"Prestacao de servicos referente a OS {work_order.code}"

    invoice = FiscalInvoice(
        work_order_id=work_order.id,
        provider=settings.NFSE_PROVIDER,
        status=FiscalInvoiceStatus.PENDENTE_ENVIO.value if settings.NFSE_WSDL_URL else FiscalInvoiceStatus.RASCUNHO.value,
        service_description=service_description,
        service_value=float(work_order.total_value or 0),
        tax_rate=settings.NFSE_DEFAULT_TAX_RATE,
        tax_value=round(float(work_order.total_value or 0) * float(settings.NFSE_DEFAULT_TAX_RATE) / 100, 2),
        series=settings.NFSE_DEFAULT_SERIES,
        provider_request_xml=build_work_order_nfse_xml(work_order),
        issued_at=datetime.now(timezone.utc),
        created_by_user_id=current_user.id,
    )
    db.add(invoice)
    db.commit()
    db.refresh(invoice)
    return invoice


def send_fiscal_invoice(invoice: FiscalInvoice) -> FiscalInvoice:
    if not settings.NFSE_SEND_ENABLED:
        raise ValueError("Envio de NFS-e desabilitado. Configure NFSE_SEND_ENABLED=true apos validar assinatura e homologacao.")
    if not invoice.provider_request_xml:
        raise ValueError("XML de envio nao gerado")
    errors, _ = validate_fiscal_invoice_xml(invoice)
    if errors:
        raise ValueError("; ".join(errors))

    auth_mode = settings.NFSE_AUTH_MODE.upper()
    if auth_mode == "WSINTERFACE":
        if not settings.NFSE_WSINTERFACE_URL:
            raise ValueError("NFSE_WSINTERFACE_URL nao configurada")
        if not settings.NFSE_WS_USER or not wsinterface_hash_senha():
            raise ValueError("Credenciais do WSInterface nao configuradas")
        service_url = settings.NFSE_WSINTERFACE_URL
        soap_body = build_wsinterface_soap(invoice.provider_request_xml)
    else:
        if not settings.NFSE_SERVICE_URL:
            raise ValueError("NFSE_SERVICE_URL nao configurada")
        service_url = settings.NFSE_SERVICE_URL
        soap_body = build_nota_fiscal_nacional_soap("NotaFiscalNacionalGerar", invoice.provider_request_xml)

    response = httpx.post(
        service_url,
        content=soap_body.encode("utf-8"),
        headers={"Content-Type": "text/xml; charset=utf-8"},
        timeout=settings.NFSE_HTTP_TIMEOUT_SECONDS,
    )
    invoice.provider_response_xml = extract_soap_return(response.text)
    if not response.is_success:
        invoice.status = FiscalInvoiceStatus.ERRO.value
        invoice.error_message = f"HTTP {response.status_code}"
        return invoice

    provider_errors = _provider_response_errors(invoice.provider_response_xml or "")
    if provider_errors:
        invoice.status = FiscalInvoiceStatus.REJEITADA.value
        invoice.error_message = "; ".join(provider_errors[:5])
    else:
        invoice.status = FiscalInvoiceStatus.PENDENTE_ENVIO.value
        invoice.error_message = None
    return invoice


def load_work_order_for_nfse(db: Session, work_order_id: int) -> WorkOrder | None:
    return db.scalar(
        select(WorkOrder)
        .where(WorkOrder.id == work_order_id)
        .options(
            selectinload(WorkOrder.customer),
            selectinload(WorkOrder.equipment),
            selectinload(WorkOrder.technician),
            selectinload(WorkOrder.fiscal_invoices),
        )
    )
