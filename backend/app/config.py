from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional


class Settings(BaseSettings):
    database_url: str = "postgresql+asyncpg://user:password@localhost:5432/absentee_db"
    secret_key: str = "change-me"
    model_path: str = "xgboost_model.json"
    feature_columns_path: str = "feature_columns.json"
    log_level: str = "INFO"
    threshold_excel_path: Optional[str] = None
    absences_excel_path: Optional[str] = None

    model_config = SettingsConfigDict(env_file=".env")


settings = Settings()
