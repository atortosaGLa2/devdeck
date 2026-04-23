"""Token bucket rate limiter async por clave.

GitHub permite 5 000 req/hora con token; Gitea unos 1 000 req/hora.
El bucket se rellena de forma continua proporcional al tiempo transcurrido.
Si el bucket se agota, se espera con backoff exponencial hasta que haya tokens.
"""
import asyncio
import time
from collections import defaultdict


class RateLimiter:
    """Token bucket rate limiter asíncrono por clave de identificación."""

    def __init__(self, rate: int, per: float = 3600.0):
        # rate  → número máximo de tokens (= peticiones permitidas en la ventana)
        # per   → duración de la ventana en segundos
        self._rate = rate
        self._per = per
        # Cada clave empieza con el bucket lleno
        self._allowance: dict[str, float] = defaultdict(lambda: float(rate))
        self._last_check: dict[str, float] = defaultdict(time.time)
        self._lock = asyncio.Lock()

    async def acquire(self, key: str = "default") -> None:
        """Consume un token del bucket. Si no hay tokens, espera con backoff exponencial."""
        backoff = 0.5  # segundos de espera inicial
        max_backoff = 60.0

        while True:
            async with self._lock:
                now = time.time()
                elapsed = now - self._last_check[key]
                self._last_check[key] = now

                # Rellenar tokens proporcional al tiempo transcurrido
                self._allowance[key] += elapsed * (self._rate / self._per)
                # No superar el máximo
                if self._allowance[key] > self._rate:
                    self._allowance[key] = float(self._rate)

                if self._allowance[key] >= 1.0:
                    self._allowance[key] -= 1.0
                    return  # Token consumido, se puede hacer la petición

            # No hay tokens disponibles — esperar y reintentar
            await asyncio.sleep(backoff)
            backoff = min(backoff * 2, max_backoff)

    def get_remaining(self, key: str = "default") -> int:
        """Devuelve una estimación de los tokens disponibles para la clave dada."""
        now = time.time()
        elapsed = now - self._last_check.get(key, now)
        current = self._allowance.get(key, float(self._rate))
        current += elapsed * (self._rate / self._per)
        current = min(current, float(self._rate))
        return max(0, int(current))


# Instancias globales listas para usar en los adapters
github_limiter = RateLimiter(rate=5000, per=3600.0)   # 5 000 req/hora
gitea_limiter = RateLimiter(rate=1000, per=3600.0)    # 1 000 req/hora
