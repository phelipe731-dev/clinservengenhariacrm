from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import auth, customers, dashboard, demands, equipments, fiscal, health, inventory, purchases, quotes, schedule, suppliers, users, work_orders
from app.core.config import settings


def create_app() -> FastAPI:
    app = FastAPI(title=settings.PROJECT_NAME, version="0.1.0")

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.BACKEND_CORS_ORIGINS,
        allow_origin_regex=settings.BACKEND_CORS_ORIGIN_REGEX,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health.router, prefix="/api")
    app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
    app.include_router(users.router, prefix="/api/users", tags=["users"])
    app.include_router(customers.router, prefix="/api/customers", tags=["customers"])
    app.include_router(equipments.router, prefix="/api/equipments", tags=["equipments"])
    app.include_router(suppliers.router, prefix="/api/suppliers", tags=["suppliers"])
    app.include_router(inventory.router, prefix="/api/inventory", tags=["inventory"])
    app.include_router(purchases.router, prefix="/api/purchases", tags=["purchases"])
    app.include_router(demands.router, prefix="/api/demands", tags=["demands"])
    app.include_router(schedule.router, prefix="/api/schedule", tags=["schedule"])
    app.include_router(work_orders.router, prefix="/api/work-orders", tags=["work-orders"])
    app.include_router(fiscal.router, prefix="/api", tags=["fiscal"])
    app.include_router(quotes.router, prefix="/api/quotes", tags=["quotes"])
    app.include_router(dashboard.router, prefix="/api/dashboard", tags=["dashboard"])

    return app


app = create_app()
