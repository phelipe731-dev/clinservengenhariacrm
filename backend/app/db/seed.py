from app.db.session import SessionLocal
from app.services.users import ensure_initial_admin


def main() -> None:
    db = SessionLocal()
    try:
        ensure_initial_admin(db)
    finally:
        db.close()


if __name__ == "__main__":
    main()
