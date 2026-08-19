from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "Clinserv Gestao"
    ENVIRONMENT: str = "development"
    DATABASE_URL: str = "postgresql+psycopg://clinserv:clinserv@localhost:5432/clinserv"
    SECRET_KEY: str = Field(default="change-me-in-production")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 8
    BACKEND_CORS_ORIGINS: list[str] = ["http://localhost:3010"]
    BACKEND_CORS_ORIGIN_REGEX: str = r"https?://(localhost|127\.0\.0\.1)(:\d+)?$"
    NFSE_PROVIDER: str = "CUBATAO_NOTA_FISCAL_NACIONAL"
    NFSE_WSDL_URL: str | None = "https://pm-cubatao.smarapd.com.br/tbw/services/NotaFiscalNacional?wsdl"
    NFSE_SERVICE_URL: str | None = "https://pm-cubatao.smarapd.com.br/tbw/services/NotaFiscalNacional"
    NFSE_AUTH_MODE: str = "WSINTERFACE"
    NFSE_WSINTERFACE_URL: str | None = "https://pm-cubatao.smarapd.com.br/tbw/services/WSInterface"
    NFSE_WS_USER: str | None = None
    NFSE_WS_PASSWORD: str | None = None
    NFSE_WS_PASSWORD_HASH: str | None = None
    NFSE_HOMOLOGATION: bool = True
    NFSE_SEND_ENABLED: bool = False
    NFSE_HTTP_TIMEOUT_SECONDS: int = 30
    NFSE_ISSUER_CNPJ: str = "55996217000195"
    NFSE_ISSUER_MUNICIPAL_REGISTRATION: str = "40742"
    NFSE_ISSUER_MUNICIPALITY_CODE: str = "3513504"
    NFSE_DEFAULT_SERIES: str = "49999"
    NFSE_DEFAULT_SERVICE_ITEM: str = "14.01"
    NFSE_DEFAULT_SERVICE_CITY_CODE: str = "3513504"
    NFSE_DEFAULT_ISS_WITHHELD: int = 2
    NFSE_DEFAULT_TAX_RATE: float = 2.14
    NFSE_DEFAULT_OPTANTE_SIMPLES: int = 2
    NFSE_DEFAULT_INCENTIVO_FISCAL: int = 2
    NFSE_DEFAULT_EXIGIBILIDADE_ISS: int = 1

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
