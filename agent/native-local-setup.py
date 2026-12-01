"""Native Windows setup helper for the protected SD Lotze PC agent.

No CLI entry point or network-accessible endpoint. Call only from the native UI
after a real user gesture. Never pass model-generated text into these functions.
"""
import ctypes
import json
import os
import platform
import shutil
import subprocess
from pathlib import Path

GIB = 1024 ** 3
# Conservative initial estimates, not measured VRAM or guaranteed performance.
# (model, total RAM GiB, free RAM GiB, free disk GiB)
MODELS = (
    ("qwen3.5:9b", 32, 16, 12),
    ("qwen3.5:4b", 16, 8, 8),
    ("qwen3.5:2b", 8, 4, 6),
    ("qwen3.5:0.8b", 6, 3, 4),
)


def recommend(total, available, disk, installed=()):
    for name, ram, free, space in MODELS:
        if total >= ram and available >= free and (name in installed or disk >= space):
            return name
    return None


def memory_windows():
    class Memory(ctypes.Structure):
        _fields_ = [("length", ctypes.c_ulong), ("load", ctypes.c_ulong)] + [
            (key, ctypes.c_ulonglong) for key in
            ("total", "available", "page", "page_available", "virtual", "virtual_available", "extended")
        ]
    data = Memory()
    data.length = ctypes.sizeof(data)
    if not ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(data)):
        raise OSError("Arbeitsspeicher konnte nicht ermittelt werden.")
    return data.total / GIB, data.available / GIB


def ollama_executable():
    default = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "Programs" / "Ollama" / "ollama.exe"
    return str(default) if default.is_file() else shutil.which("ollama")


def local_environment():
    env = dict(os.environ)
    env["OLLAMA_HOST"] = "127.0.0.1:11434"
    env["OLLAMA_NO_CLOUD"] = "1"
    return env


def run_command(args, timeout):
    return subprocess.run(args, shell=False, env=local_environment(),
                          capture_output=True, text=True, timeout=timeout, check=True)


def installed_models(exe):
    if not exe:
        return None
    try:
        lines = run_command([exe, "list"], 15).stdout.splitlines()
    except (OSError, subprocess.SubprocessError):
        return None
    names = {line.split()[0] for line in lines[1:] if line.strip()}
    # Only the specifically supported local model tags; never use cloud tags.
    return sorted(names.intersection(row[0] for row in MODELS))


def disk_space():
    target = Path(os.environ.get("OLLAMA_MODELS", str(Path.home() / ".ollama" / "models"))).expanduser().absolute()
    while not target.exists() and target != target.parent:
        target = target.parent
    return shutil.disk_usage(target).free / GIB


def gpu_names():
    # Adapter names only. Win32_VideoController.AdapterRAM is unreliable
    # for larger cards and does not measure currently available VRAM.
    powershell = shutil.which("powershell.exe")
    if not powershell:
        return []
    try:
        result = run_command([powershell, "-NoProfile", "-NonInteractive", "-Command",
                              "Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name | ConvertTo-Json -Compress"], 15)
        names = json.loads(result.stdout)
        if isinstance(names, str):
            names = [names]
        return [name for name in (names or []) if isinstance(name, str)]
    except (OSError, ValueError, TypeError, subprocess.SubprocessError):
        return []


def inspect():
    if platform.system() != "Windows":
        return {"supported": False, "reason": "Windows-Einrichtung; andere Systeme noch nicht integriert."}
    total, available = memory_windows()
    disk = disk_space()
    exe = ollama_executable()
    installed = installed_models(exe)
    return {
        "supported": True, "ram_gib": round(total, 1), "free_ram_gib": round(available, 1),
        "free_disk_gib": round(disk, 1), "gpu_names": gpu_names(), "gpu_verified": False,
        "ollama_installed": bool(exe), "ollama_reachable": installed is not None,
        "installed_supported_models": installed or [],
        "recommended": recommend(total, available, disk, installed or ()),
    }


def setup(approved, expected_model, progress=lambda message: None):
    """Must run off the UI thread after local user confirmation. Never auto-call."""
    if approved is not True:
        raise PermissionError("Installation nicht bestätigt.")
    state = inspect()
    if not state["supported"] or not state["recommended"]:
        raise RuntimeError("Kein geeignetes Modell für die ermittelten Ressourcen.")
    model = state["recommended"]
    if expected_model != model:
        raise RuntimeError("Modell-Empfehlung hat sich geändert. Bitte erneut bestätigen.")
    exe = ollama_executable()
    if not exe:
        winget = shutil.which("winget")
        if not winget:
            raise RuntimeError("Windows-Paketmanager fehlt. Offizieller Ollama-Installer erforderlich.")
        if state["free_disk_gib"] < 12:
            raise RuntimeError("Zu wenig Speicherplatz für Ollama und Modell.")
        progress("Ollama wird über Windows-Paketmanager installiert.")
        run_command([winget, "install", "--id", "Ollama.Ollama", "--exact", "--source", "winget"], 1800)
        exe = ollama_executable()
        if not exe:
            raise RuntimeError("Ollama wurde nicht gefunden. Anwendung starten und erneut prüfen.")
    installed = installed_models(exe)
    if installed is None:
        raise RuntimeError("Ollama ist nicht erreichbar. Starte die lokale Ollama-Anwendung.")
    # Recheck resources before downloading; never silently change approved model.
    state = inspect()
    if state.get("recommended") != model:
        raise RuntimeError("Geräteressourcen haben sich geändert. Bitte erneut prüfen.")
    if model not in installed:
        progress("Lokales Modell wird heruntergeladen: " + model)
        run_command([exe, "pull", model], 7200)
    if model not in (installed_models(exe) or []):
        raise RuntimeError("Modell konnte nicht lokal bestätigt werden.")
    progress("Lokales Modell vorhanden. Funktionstest im Agenten erforderlich.")
    return {"model": model, "downloaded_or_present": True, "inference_verified": False}
