import argparse
import fcntl
import json
import os
import subprocess
import tempfile
import time
from pathlib import Path
from release_lib import registry, render, ROOT

BASE = Path.home() / ".appw-games"
STATE = BASE / "state.json"


def compose(config, *args, check=True):
    return subprocess.run(["docker", "compose", "-p", "appw", "-f", str(config), *args], check=check)


def save_state(state, old):
    state = dict(state)
    if old:
        state["previous"] = {k: v for k,v in old.items() if k != "previous"}
    temp = STATE.with_suffix(".tmp")
    temp.write_text(json.dumps(state))
    os.replace(temp, STATE)


def apply(action, key):
    catalog = registry()
    games = {g["id"]: g for g in catalog["games"]}
    if key and key not in games:
        raise ValueError("Unknown game")
    old = json.loads(STATE.read_text()) if STATE.exists() else {}
    if action == "status":
        print(json.dumps(old, ensure_ascii=False), flush=True)
        if old:
            compose(old["config"], "ps", "-a")
        return
    if not old and action != "publish":
        raise ValueError("Publish the platform first")
    if action == "rollback":
        saved = old.get("previous")
        if not saved:
            raise ValueError("No previous deployment is available")
        try:
            compose(saved["config"], "up", "-d", "--no-build", "--wait", "web", *saved["enabled"])
            for extra in set(old["enabled"]) - set(saved["enabled"]):
                compose(old["config"], "stop", extra)
            save_state(saved, old)
        except Exception:
            compose(old["config"], "up", "-d", "--no-build", "web", *old["enabled"], check=False)
            for extra in set(saved["enabled"]) - set(old["enabled"]):
                compose(saved["config"], "stop", extra, check=False)
            raise
        return
    active = set(old.get("enabled", games))
    active.intersection_update(games)
    if action == "enable":
        active.add(key)
    if action == "disable":
        active.discard(key)
    versions = dict(old.get("games", {}))
    selected = set(games) if action == "publish" else {key}
    out = Path(tempfile.mkdtemp(prefix="config-", dir=BASE))
    render(out, active, "appw.ir")
    config = out / "compose.json"
    previous = json.loads(Path(old["config"]).read_text()) if old else {}
    spec = json.loads(config.read_text())
    for game in games:
        service = spec["services"][game]
        if game in selected and action != "disable":
            service["image"] = f"appw-{game}:{out.name}"
            versions[game] = games[game]["version"]
        elif game in previous.get("services", {}):
            spec["services"][game] = previous["services"][game]
        else:
            active.discard(game)
    config.write_text(json.dumps(spec))
    builds = sorted(selected) if action != "disable" else []
    if builds:
        compose(config, "build", *builds)
    try:
        # Keep unrelated games and their in-memory rooms running.
        starts = sorted(active & selected)
        if starts:
            compose(config, "up", "-d", "--no-build", *starts)
        compose(config, "up", "-d", "web")
        compose(config, "exec", "-T", "web", "caddy", "validate", "--config", "/etc/caddy/Caddyfile")
        for service in starts:
            url = f"http://{service}:{games[service]['port']}/"
            for attempt in range(12):
                probe = compose(config, "exec", "-T", "web", "wget", "-q", "-T", "3", "-O", "/dev/null", url, check=False)
                if probe.returncode == 0:
                    break
                time.sleep(1)
            else:
                compose(config, "logs", "--tail", "40", service, check=False)
                raise RuntimeError(f"Game did not respond: {service}")
        if action == "disable":
            compose(config, "stop", key)
        state = {"platform": catalog["version"], "games": versions, "enabled": sorted(active), "config": str(config)}
        save_state(state, old)
    except Exception:
        if old:
            compose(old["config"], "up", "-d", "--no-build", "web", *old["enabled"], check=False)
            for extra in active - set(old["enabled"]):
                compose(config, "stop", extra, check=False)
        raise
    print(json.dumps(state, ensure_ascii=False))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["publish","update","enable","disable","status","rollback"])
    parser.add_argument("key", nargs="?")
    args = parser.parse_args()
    BASE.mkdir(mode=0o700, exist_ok=True)
    with (BASE / "lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        apply(args.action, args.key)
