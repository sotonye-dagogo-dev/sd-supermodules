"""Typed errors for the data kit core."""

from __future__ import annotations


class DataKitError(Exception):
    """Base error with a stable machine-readable code."""

    def __init__(self, message: str, *, code: str = "data_kit_error") -> None:
        super().__init__(message)
        self.message = message
        self.code = code


class ApiStartupError(DataKitError):
    """The API refused an unsafe bind configuration."""

    def __init__(self, message: str) -> None:
        super().__init__(message, code="unsafe_bind")


class DataLoadError(DataKitError):
    """A source could not be read within the configured limits."""

    def __init__(self, message: str, *, code: str = "load_error") -> None:
        super().__init__(message, code=code)


class EngineError(DataKitError):
    """The engine boundary rejected a request."""

    def __init__(self, message: str, *, code: str = "engine_error") -> None:
        super().__init__(message, code=code)


class PipelineError(DataKitError):
    """A pipeline definition or step failed."""

    def __init__(self, message: str, *, code: str = "pipeline_error") -> None:
        super().__init__(message, code=code)


class ExportError(DataKitError):
    """An export could not be written."""

    def __init__(self, message: str, *, code: str = "export_error") -> None:
        super().__init__(message, code=code)
