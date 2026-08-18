from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import require_roles
from app.db.session import get_db
from app.models.fiscal_invoice import FiscalInvoice
from app.models.user import User, UserRole
from app.models.work_order import WorkOrder
from app.schemas.fiscal_invoices import FiscalInvoiceCreateResponse, FiscalInvoicePreview, FiscalInvoiceRead
from app.services.fiscal import create_work_order_nfse_draft, load_work_order_for_nfse, preview_fiscal_invoice, send_fiscal_invoice

router = APIRouter()


@router.get("/work-orders/{work_order_id}/nfse", response_model=list[FiscalInvoiceRead])
def list_work_order_nfse(
    work_order_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> list[FiscalInvoiceRead]:
    work_order = db.scalar(select(WorkOrder).where(WorkOrder.id == work_order_id).options(selectinload(WorkOrder.fiscal_invoices)))
    if not work_order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="OS nao encontrada")
    return list(work_order.fiscal_invoices)


@router.post("/work-orders/{work_order_id}/nfse", response_model=FiscalInvoiceCreateResponse, status_code=status.HTTP_201_CREATED)
def create_work_order_nfse(
    work_order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> FiscalInvoiceCreateResponse:
    work_order = load_work_order_for_nfse(db, work_order_id)
    if not work_order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="OS nao encontrada")
    if not work_order.total_value or float(work_order.total_value) <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A OS precisa ter valor para emitir NFS-e")
    try:
        invoice = create_work_order_nfse_draft(db=db, work_order=work_order, current_user=current_user)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return FiscalInvoiceCreateResponse.model_validate(invoice)


@router.get("/fiscal-invoices/{invoice_id}", response_model=FiscalInvoiceRead)
def get_fiscal_invoice(
    invoice_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> FiscalInvoiceRead:
    invoice = db.get(FiscalInvoice, invoice_id)
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NFS-e nao encontrada")
    return FiscalInvoiceRead.model_validate(invoice)


@router.get("/fiscal-invoices/{invoice_id}/preview", response_model=FiscalInvoicePreview)
def preview_fiscal_invoice_route(
    invoice_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> FiscalInvoicePreview:
    invoice = db.scalar(
        select(FiscalInvoice)
        .where(FiscalInvoice.id == invoice_id)
        .options(selectinload(FiscalInvoice.work_order).selectinload(WorkOrder.customer))
    )
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NFS-e nao encontrada")
    return FiscalInvoicePreview.model_validate(preview_fiscal_invoice(invoice))


@router.post("/fiscal-invoices/{invoice_id}/send", response_model=FiscalInvoiceRead)
def send_fiscal_invoice_route(
    invoice_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.FINANCEIRO)),
) -> FiscalInvoiceRead:
    invoice = db.get(FiscalInvoice, invoice_id)
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NFS-e nao encontrada")
    try:
        send_fiscal_invoice(invoice)
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    db.commit()
    db.refresh(invoice)
    return FiscalInvoiceRead.model_validate(invoice)
