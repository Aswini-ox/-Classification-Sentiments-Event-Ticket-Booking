"""Application settings, read from environment variables or a local .env file."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite+aiosqlite:///./tickets.db"
    jwt_secret: str = "dev-only-secret-change-me-in-production"
    jwt_algorithm: str = "HS256"
    jwt_expires_minutes: int = 120
    # bcrypt work factor; tests lower it because hashing is deliberately slow.
    bcrypt_rounds: int = 12
    cors_origins: list[str] = ["http://localhost:5173"]
    admin_email: str = "admin@example.com"
    admin_password: str = "admin12345"


@lru_cache
def get_settings() -> Settings:
    return Settings()
