"""
Terminal PTY bidireccional para contenedores Docker.
Abre una shell interactiva mediante 'docker exec -it' y conecta
stdin/stdout del proceso con el WebSocket del cliente.
"""
import asyncio
import asyncio.subprocess as asp

from fastapi import WebSocket, WebSocketDisconnect


async def terminal_handler(websocket: WebSocket, cid: str) -> None:
    """
    Terminal PTY bidireccional para contenedores Docker.
    Usa 'docker exec -it' para abrir una shell interactiva.
    Datos del cliente → stdin del proceso
    stdout del proceso → WebSocket
    """
    await websocket.accept()

    try:
        proc = await asp.create_subprocess_exec(
            "docker", "exec", "-i", cid, "/bin/sh",
            stdin=asp.PIPE,
            stdout=asp.PIPE,
            stderr=asp.STDOUT,
        )
    except FileNotFoundError:
        await websocket.send_text("# Error: 'docker' no encontrado en el PATH\n")
        await websocket.close()
        return
    except Exception as e:
        await websocket.send_text(f"# Error al abrir terminal: {e}\n")
        await websocket.close()
        return

    async def read_output():
        """Lee stdout del proceso y lo envía al WebSocket."""
        try:
            while True:
                chunk = await proc.stdout.read(1024)
                if not chunk:
                    break
                await websocket.send_bytes(chunk)
        except Exception:
            pass

    async def write_input():
        """Recibe datos del WebSocket y los escribe en stdin del proceso."""
        try:
            while True:
                data = await websocket.receive_bytes()
                proc.stdin.write(data)
                await proc.stdin.drain()
        except WebSocketDisconnect:
            pass
        except Exception:
            pass

    # Ejecuta lectura y escritura en paralelo; termina cuando cualquiera acabe
    tasks = [
        asyncio.create_task(read_output()),
        asyncio.create_task(write_input()),
    ]
    try:
        done, pending = await asyncio.wait(
            tasks,
            return_when=asyncio.FIRST_COMPLETED,
        )
        for task in pending:
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass
    except WebSocketDisconnect:
        pass
    except Exception as e:
        try:
            await websocket.send_text(f"# Terminal error: {e}\n")
        except Exception:
            pass
    finally:
        # Termina el proceso hijo si sigue corriendo
        try:
            proc.terminate()
        except Exception:
            pass
        try:
            await websocket.close()
        except Exception:
            pass
