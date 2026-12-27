"""Domain errors raised by services, translated to HTTP responses in one place.

Services stay free of HTTP concerns; the exception handler maps each error
type to a status code and returns {"detail": message}.
"""

from collections.abc import Sequence
from typing import Any

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class DomainError(Exception):
    status_code = 400

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class ConflictError(DomainError):
    status_code = 409


class AuthenticationError(DomainError):
    status_code = 401


class PermissionDeniedError(DomainError):
    status_code = 403


class NotFoundError(DomainError):
    status_code = 404


class BusinessRuleError(DomainError):
    """A well-formed request that a business rule does not allow (sold out, too late...)."""

    status_code = 400


class InvalidRequestError(DomainError):
    """Input that is well-formed but breaks a rule spanning several fields."""

    status_code = 422


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(DomainError)
    async def handle_domain_error(_: Request, error: DomainError) -> JSONResponse:
        return JSONResponse(status_code=error.status_code, content={"detail": error.message})

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_: Request, error: RequestValidationError) -> JSONResponse:
        # One readable sentence for clients, plus the structured errors for tooling.
        return JSONResponse(
            status_code=422,
            content={
                "detail": _describe(error.errors()),
                "errors": jsonable_encoder(error.errors()),
            },
        )


def _describe(errors: Sequence[Any]) -> str:
    """Turn pydantic errors into e.g. 'tickets: Input should be greater than or equal to 1'."""
    parts = []
    for item in errors:
        location = [str(part) for part in item["loc"] if part not in ("body", "query", "path")]
        field = ".".join(location) or "request"
        parts.append(f"{field}: {item['msg']}")
    return "; ".join(parts)
