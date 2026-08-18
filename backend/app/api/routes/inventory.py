from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.api.deps import require_roles
from app.db.session import get_db
from app.models.inventory_item import InventoryItem
from app.models.stock_movement import StockMovement
from app.models.supplier import Supplier
from app.models.user import User, UserRole
from app.schemas.inventory import InventoryItemCreate, InventoryItemDetail, InventoryItemRead, StockMovementCreate, StockMovementRead
from app.services.operations import apply_stock_movement, reverse_stock_movement

router = APIRouter()


def serialize_inventory_item(item: InventoryItem) -> InventoryItemRead:
    reserved_stock = float(item.reserved_stock)
    current_stock = float(item.current_stock)
    return InventoryItemRead(
        id=item.id,
        name=item.name,
        sku=item.sku,
        category=item.category,
        manufacturer=item.manufacturer,
        compatibility=item.compatibility,
        default_cost=float(item.default_cost),
        default_price=float(item.default_price),
        current_stock=current_stock,
        reserved_stock=reserved_stock,
        available_stock=current_stock - reserved_stock,
        minimum_stock=float(item.minimum_stock),
        location=item.location,
        supplier_id=item.supplier_id,
        supplier_name=item.supplier.legal_name if item.supplier else None,
        unit=item.unit,
        notes=item.notes,
        is_active=item.is_active,
        created_at=item.created_at,
    )


@router.get("", response_model=list[InventoryItemRead])
def list_inventory_items(
    q: str | None = Query(default=None),
    low_stock: bool = Query(default=False),
    movement_type: str | None = Query(default=None),
    work_order_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> list[InventoryItemRead]:
    query = select(InventoryItem).options(selectinload(InventoryItem.supplier)).order_by(InventoryItem.name)
    if q:
        like = f"%{q.strip()}%"
        query = query.where(or_(InventoryItem.name.ilike(like), InventoryItem.sku.ilike(like), InventoryItem.category.ilike(like)))
    if low_stock:
        query = query.where((InventoryItem.current_stock - InventoryItem.reserved_stock) <= InventoryItem.minimum_stock)
    if movement_type or work_order_id:
        query = query.join(InventoryItem.stock_movements)
        if movement_type:
            query = query.where(StockMovement.movement_type == movement_type)
        if work_order_id:
            query = query.where(StockMovement.work_order_id == work_order_id)
    items = list(db.scalars(query))
    return [serialize_inventory_item(item) for item in items]


@router.post("", response_model=InventoryItemRead, status_code=status.HTTP_201_CREATED)
def create_inventory_item(
    payload: InventoryItemCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR)),
) -> InventoryItemRead:
    if payload.supplier_id and not db.get(Supplier, payload.supplier_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fornecedor nao encontrado")
    item = InventoryItem(**payload.model_dump())
    db.add(item)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="SKU ja cadastrado") from exc
    db.refresh(item)
    return serialize_inventory_item(item)


@router.get("/{item_id}", response_model=InventoryItemDetail)
def get_inventory_item(
    item_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> InventoryItemDetail:
    item = db.scalar(
        select(InventoryItem)
        .where(InventoryItem.id == item_id)
        .options(selectinload(InventoryItem.supplier), selectinload(InventoryItem.stock_movements))
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item de estoque nao encontrado")
    recent_movements = sorted(item.stock_movements, key=lambda movement: movement.created_at, reverse=True)[:10]
    return InventoryItemDetail(
        **serialize_inventory_item(item).model_dump(),
        recent_movements=[StockMovementRead.model_validate(movement) for movement in recent_movements],
    )


@router.get("/{item_id}/movements", response_model=list[StockMovementRead])
def list_item_movements(
    item_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> list[StockMovementRead]:
    item = db.get(InventoryItem, item_id)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item de estoque nao encontrado")
    movements = list(
        db.scalars(select(StockMovement).where(StockMovement.item_id == item_id).order_by(StockMovement.created_at.desc()))
    )
    return [StockMovementRead.model_validate(movement) for movement in movements]


@router.post("/{item_id}/movements", response_model=StockMovementRead, status_code=status.HTTP_201_CREATED)
def create_stock_movement(
    item_id: int,
    payload: StockMovementCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO)),
) -> StockMovement:
    item = db.get(InventoryItem, item_id)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item de estoque nao encontrado")
    if payload.allow_negative_stock and current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Apenas ADMIN pode permitir estoque negativo")
    try:
        movement = apply_stock_movement(
            db=db,
            item=item,
            movement_type=payload.movement_type,
            quantity=payload.quantity,
            unit_cost=payload.unit_cost,
            notes=payload.notes,
            current_user=current_user,
            allow_negative_stock=payload.allow_negative_stock,
        )
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    db.commit()
    db.refresh(movement)
    return movement


@router.post("/{item_id}/movements/{movement_id}/reverse", response_model=StockMovementRead)
def reverse_item_movement(
    item_id: int,
    movement_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO)),
) -> StockMovementRead:
    movement = db.scalar(
        select(StockMovement)
        .where(StockMovement.id == movement_id, StockMovement.item_id == item_id)
        .options(selectinload(StockMovement.item))
    )
    if not movement:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Movimentacao nao encontrada")
    try:
        reversed_movement = reverse_stock_movement(db=db, movement=movement, current_user=current_user)
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    db.commit()
    db.refresh(reversed_movement)
    return StockMovementRead.model_validate(reversed_movement)
