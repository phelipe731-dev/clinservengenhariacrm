from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import require_roles
from app.db.session import get_db
from app.models.customer import Customer
from app.models.quote import Quote
from app.models.user import User, UserRole
from app.models.work_order import WorkOrder
from app.schemas.quotes import QuoteCreate, QuoteDetail, QuoteRead, QuoteUpdate
from app.services.operations import create_quote_code, quote_totals, replace_quote_items, sync_work_order_totals
from app.services.pdf import quote_pdf

router = APIRouter()


@router.get("", response_model=list[QuoteRead])
def list_quotes(
    q: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> list[Quote]:
    query = select(Quote).options(selectinload(Quote.items)).order_by(Quote.created_at.desc())
    if q:
        like = f"%{q.strip()}%"
        query = query.where(or_(Quote.code.ilike(like), Quote.status.ilike(like)))
    return list(db.scalars(query))


@router.post("", response_model=QuoteRead, status_code=status.HTTP_201_CREATED)
def create_quote(
    payload: QuoteCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO)),
) -> Quote:
    if not db.get(Customer, payload.customer_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente nao encontrado")
    if payload.work_order_id and not db.get(WorkOrder, payload.work_order_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="OS nao encontrada")
    if not payload.items:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="O orcamento precisa ter pelo menos um item")

    items_payload = [item.model_dump() for item in payload.items]
    totals = quote_totals(items_payload, payload.discount_value)
    quote = Quote(
        code=create_quote_code(db),
        customer_id=payload.customer_id,
        work_order_id=payload.work_order_id,
        status=payload.status,
        valid_until=payload.valid_until,
        lead_time=payload.lead_time,
        notes=payload.notes,
        payment_terms=payload.payment_terms,
        **totals,
    )
    replace_quote_items(quote, items_payload)
    db.add(quote)
    db.commit()
    sync_work_order_totals(db, quote.work_order_id)
    db.commit()
    db.refresh(quote)
    return db.scalar(select(Quote).where(Quote.id == quote.id).options(selectinload(Quote.items)))


@router.patch("/{quote_id}", response_model=QuoteRead)
def update_quote(
    quote_id: int,
    payload: QuoteUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO)),
) -> Quote:
    quote = db.scalar(select(Quote).where(Quote.id == quote_id).options(selectinload(Quote.items)))
    if not quote:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Orcamento nao encontrado")
    updates = payload.model_dump(exclude_unset=True)
    items_payload = None
    if "items" in updates:
        items_payload = [item.model_dump() for item in payload.items or []]
        updates.pop("items", None)
    for key, value in updates.items():
        setattr(quote, key, value)
    if items_payload is not None:
        replace_quote_items(quote, items_payload)
    totals = quote_totals(
        items_payload if items_payload is not None else [QuoteRead.model_validate(quote).model_dump()["items"][0] for _ in []],
        float(quote.discount_value),
    )
    if items_payload is not None:
        totals = quote_totals(items_payload, float(quote.discount_value))
    else:
        totals = quote_totals(
            [
                {
                    "item_type": item.item_type,
                    "description": item.description,
                    "quantity": float(item.quantity),
                    "unit_cost": float(item.unit_cost),
                    "unit_price": float(item.unit_price),
                    "discount_value": float(item.discount_value),
                }
                for item in quote.items
            ],
            float(quote.discount_value),
        )
    for key, value in totals.items():
        setattr(quote, key, value)
    db.commit()
    sync_work_order_totals(db, quote.work_order_id)
    db.commit()
    db.refresh(quote)
    return quote


@router.get("/{quote_id}", response_model=QuoteDetail)
def get_quote(
    quote_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> QuoteDetail:
    quote = db.scalar(
        select(Quote)
        .where(Quote.id == quote_id)
        .options(selectinload(Quote.customer), selectinload(Quote.work_order), selectinload(Quote.items))
    )
    if not quote:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Orcamento nao encontrado")
    return QuoteDetail(
        **QuoteRead.model_validate(quote).model_dump(),
        customer_name=quote.customer.legal_name,
        work_order_code=quote.work_order.code if quote.work_order else None,
    )


@router.get("/{quote_id}/pdf")
def get_quote_pdf(
    quote_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> Response:
    quote = db.scalar(
        select(Quote)
        .where(Quote.id == quote_id)
        .options(selectinload(Quote.customer), selectinload(Quote.work_order), selectinload(Quote.items))
    )
    if not quote:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Orcamento nao encontrado")
    return Response(
        content=quote_pdf(quote),
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{quote.code}.pdf"'},
    )
