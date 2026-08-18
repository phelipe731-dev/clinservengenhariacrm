import os

os.environ.setdefault("DATABASE_URL", "sqlite:///./clinserv-dev.db")
os.environ.setdefault("SECRET_KEY", "dev-secret")

from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.services.users import ensure_initial_admin


def main() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        ensure_initial_admin(db)
    finally:
        db.close()

    import uvicorn

    uvicorn.run("app.main:app", host="127.0.0.1", port=8000)


if __name__ == "__main__":
    main()
