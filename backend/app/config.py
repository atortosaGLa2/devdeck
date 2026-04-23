from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    github_token: str = ""
    gitea_url: str = ""
    gitea_token: str = ""
    cache_ttl: int = 300
    clone_base_path: str = "/data/repos"
    database_url: str = "sqlite:////data/devdeck.db"


settings = Settings()
