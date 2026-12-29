"""Import an Electron demo export into the packaged app on a disposable Xvfb display."""
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
from tempfile import TemporaryDirectory
import time


def exercise(home, launcher, fixture):
    env = dict(os.environ, HOME=str(home), SB_USER_DATA=str(home / "scholar"),
               XDG_CONFIG_HOME=str(home / ".config"), XDG_DATA_HOME=str(home / ".local/share"),
               XDG_CACHE_HOME=str(home / ".cache"), LANGUAGE="en", LANG="C.UTF-8",
               XDG_SESSION_TYPE="x11", WEBKIT_DISABLE_DMABUF_RENDERER="1", GDK_BACKEND="x11")
    env.pop("WAYLAND_DISPLAY", None)

    def x(*args):
        return subprocess.check_output(["xdotool", *args], env=env, timeout=15, text=True)

    def focus(pattern):
        window = x("search", "--sync", "--onlyvisible", "--name", pattern).splitlines()[-1]
        x("windowfocus", window)

    def click(a, b):
        x("mousemove", str(a), str(b), "click", "1")

    proc = subprocess.Popen([launcher], env=env, start_new_session=True)
    try:
        focus("Scholar")
        time.sleep(5)
        click(650, 385)  # Import
        focus("Open|Choose|Select")
        time.sleep(0.5)
        x("key", "ctrl+l")
        time.sleep(0.4)
        x("type", "--delay", "6", str(fixture))
        time.sleep(0.3)
        x("key", "Return")
        time.sleep(7)
        focus("Scholar")
        click(144, 871)  # Settings
        time.sleep(3)
        click(1197, 413)  # Export
        focus("Open|Choose|Select")
        time.sleep(1)
        click(52, 60)  # Temporary HOME
        time.sleep(1.5)
        click(1047, 800)  # Select directory
        for _ in range(20):
            time.sleep(0.5)
            exported = next(home.glob("Scholar-Board-*.json"), None)
            if exported:
                expected = json.loads(fixture.read_text())
                actual = json.loads(exported.read_text())
                assert actual == expected, "The restored profile changed during the round trip"
                tables = actual["tables"]
                print(f"Matched {sum(map(len, tables.values()))} records in {len(tables)} tables")
                return
        raise TimeoutError("The exported profile did not appear")
    finally:
        proc.terminate()
        time.sleep(0.6)
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        proc.wait()


if __name__ == "__main__":
    with TemporaryDirectory() as root:
        exercise(Path(root), Path(sys.argv[1]).resolve(strict=True), Path(sys.argv[2]).resolve(strict=True))
