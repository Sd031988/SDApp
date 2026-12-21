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
import threading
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


INSTALL_RESERVE_GIB = 12
SETUP_LOCK = threading.Lock()
MODEL_TAGS = frozenset(row[0] for row in MODELS)


def recommend(total, available, disk, installed=(), ollama_present=True, install_disk=None):
    if not ollama_present and (install_disk is None or install_disk < INSTALL_RESERVE_GIB):
        return None
    eligible = [row for row in MODELS if total >= row[1] and available >= row[2]]
    for name, _, _, _ in eligible:
        if ollama_present and name in installed:
            return name
    reserve = 0 if ollama_present else INSTALL_RESERVE_GIB
    for name, _, _, space in eligible:
        if disk >= space + reserve:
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
    default = Path(os.environ["LOCALAPPDATA"]) / "Programs" / "Ollama" / "ollama.exe"
    candidates = [default]
    for key in ("ProgramFiles", "ProgramFiles(x86)"):
        if os.environ.get(key):
            candidates.append(Path(os.environ[key]) / "Ollama" / "ollama.exe")
    return next((str(p) for p in candidates if p.is_absolute() and p.is_file()), None)


def winget_executable():
    candidate = Path(os.environ["LOCALAPPDATA"]) / "Microsoft" / "WindowsApps" / "winget.exe"
    return str(candidate) if candidate.is_absolute() and candidate.is_file() else None


def powershell_executable():
    candidate = Path(os.environ["SystemRoot"]) / "System32" / "WindowsPowerShell" / "v1.0" / "powershell.exe"
    return str(candidate) if candidate.is_absolute() and candidate.is_file() else None


def local_environment():
    env = dict(os.environ)
    env["OLLAMA_HOST"] = "127.0.0.1:11434"
    env["OLLAMA_NO_CLOUD"] = "1"
    return env


# Fixed operations only. No shell, external command strings, PATH lookup, or
# caller-supplied executable. Paths originate from the local Windows environment.
def list_command():
    exe = ollama_executable()
    if not exe:
        raise FileNotFoundError("Ollama nicht gefunden.")
    return subprocess.run([exe, "list"], shell=False, env=local_environment(),
                          stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=15, check=True)


def pull_model(model):
    if model not in MODEL_TAGS:
        raise ValueError("Nicht freigegebenes lokales Modell.")
    exe = ollama_executable()
    if not exe:
        raise FileNotFoundError("Ollama nicht gefunden.")
    return subprocess.run([exe, "pull", model], shell=False, env=local_environment(),
                          stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=7200, check=True)


def install_ollama():
    exe = winget_executable()
    if not exe:
        raise FileNotFoundError("Windows-Paketmanager fehlt.")
    return subprocess.run([exe, "install", "--id", "Ollama.Ollama", "--exact",
                           "--source", "winget", "--accept-source-agreements",
                           "--accept-package-agreements", "--disable-interactivity"],
                          shell=False, env=local_environment(), stdin=subprocess.DEVNULL,
                          capture_output=True, text=True, timeout=1800, check=True)


def installed_models(exe):
    if not exe:
        return None
    try:
        lines = list_command().stdout.splitlines()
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
    powershell = powershell_executable()
    if not powershell:
        return []
    try:
        result = subprocess.run([powershell, "-NoProfile", "-NonInteractive", "-Command",
                                 "Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name | ConvertTo-Json -Compress"],
                                shell=False, env=local_environment(), stdin=subprocess.DEVNULL,
                                capture_output=True, text=True, timeout=15, check=True)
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
    install_disk = shutil.disk_usage(Path(os.environ["LOCALAPPDATA"])).free / GIB
    return {
        "supported": True, "ram_gib": round(total, 1), "free_ram_gib": round(available, 1),
        "free_disk_gib": round(disk, 1), "gpu_names": gpu_names(), "gpu_verified": False,
        "ollama_installed": bool(exe), "ollama_reachable": installed is not None,
        "installed_supported_models": installed or [],
        "recommended": recommend(total, available, disk, installed or (), bool(exe), install_disk),
    }


def setup(approved, expected_model, progress=lambda message: None, *, agreements_approved=False):
    """Only call after a local user gesture; agreements require separate consent."""
    if approved is not True or expected_model not in MODEL_TAGS:
        raise PermissionError("Installation oder Modell nicht bestätigt.")
    if not SETUP_LOCK.acquire(blocking=False):
        raise RuntimeError("Einrichtung läuft bereits.")
    try:
        return _setup(expected_model, progress, agreements_approved)
    finally:
        SETUP_LOCK.release()


def _setup(expected_model, progress, agreements_approved):
    state = inspect()
    if not state["supported"] or not state["recommended"]:
        raise RuntimeError("Kein geeignetes Modell für die ermittelten Ressourcen.")
    model = state["recommended"]
    if expected_model != model:
        raise RuntimeError("Modell-Empfehlung hat sich geändert. Bitte erneut bestätigen.")
    exe = ollama_executable()
    if not exe:
        if agreements_approved is not True:
            raise PermissionError("Winget-Quell- und Paketbedingungen müssen bestätigt werden.")
        # inspect() already reserves combined space conservatively. Recheck
        # immediately before launching the installer.
        if inspect().get("recommended") != model:
            raise RuntimeError("Zu wenig Speicherplatz oder geänderte Modell-Empfehlung.")
        progress("Ollama wird über Windows-Paketmanager installiert.")
        install_ollama()
        exe = ollama_executable()
        if not exe:
            raise RuntimeError("Ollama wurde nicht gefunden. Anwendung starten und erneut prüfen.")
    installed = installed_models(exe)
    if installed is None:
        raise RuntimeError("Ollama ist nicht erreichbar. Starte die lokale Ollama-Anwendung.")
    # Recheck resources before downloading; never silently change approved model.
    total, available = memory_windows()
    space = disk_space()
    row = next(r for r in MODELS if r[0] == model)
    if total < row[1] or available < row[2] or (model not in installed and space < row[3]):
        raise RuntimeError("Geräteressourcen haben sich geändert. Bitte erneut prüfen.")
    if model not in installed:
        progress("Lokales Modell wird heruntergeladen: " + model)
        pull_model(model)
    if model not in (installed_models(exe) or []):
        raise RuntimeError("Modell konnte nicht lokal bestätigt werden.")
    progress("Lokales Modell vorhanden. Funktionstest im Agenten erforderlich.")
    return {"model": model, "downloaded_or_present": True, "inference_verified": False}
