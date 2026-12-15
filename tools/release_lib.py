import html
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SEMVER = r"(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)"
SLUG = r"[a-z][a-z0-9]*(?:-[a-z0-9]+)*"


def registry():
    data = json.loads((ROOT / "release.json").read_text(encoding="utf-8-sig"))
    assert_version(data["version"], ROOT)
    ids, lengths, folders = set(), set(), set()
    for g in data["games"]:
        key, folder = g["id"], g["folder"]
        if (not re.fullmatch(SLUG, key) or not re.fullmatch(SLUG, folder)
                or key in ids | {"web", "www"} or folder in folders
                or not 1 <= g["port"] <= 65535 or not g["name"].strip()
                or not 1 <= g["digits"] <= 12 or g.get("prefix", g["digits"]) in lengths
                or ("prefix" in g and (not re.fullmatch(r"[DF][0-9]", g["prefix"]) or g["digits"] != 6))
                or not re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_]*", g["query"])):
            raise ValueError(f"Invalid or duplicate game settings: {key}")
        assert_version(g["version"], ROOT / "games" / folder)
        ids.add(key)
        lengths.add(g.get("prefix", g["digits"]))
        folders.add(folder)
    return data


def assert_version(version, folder):
    if not re.fullmatch(SEMVER, version) or f"`{version}`" not in (folder / "README.md").read_text(encoding="utf-8"):
        raise ValueError(f"Check version and README: {folder.name} {version}")


def render(out, enabled, domain):
    if not re.fullmatch(r"(?:[a-z0-9-]+\.)+[a-z]{2,}", domain):
        raise ValueError("Invalid domain")
    data = registry()
    games = [g for g in data["games"] if g["id"] in enabled]
    out.mkdir(parents=True, exist_ok=True)
    public = out / "public"
    public.mkdir()
    links = "".join(f'<a data-game="{g["id"]}" href="https://{g["id"]}.{domain}/">{html.escape(g["name"])}</a>' for g in games)
    routes = {g.get("prefix", g["digits"]): [f'https://{g["id"]}.{domain}/', g["query"]] for g in games}
    template = (ROOT / "deploy/hub.html").read_text(encoding="utf-8")
    (public / "index.html").write_text(template.replace("<!--games-->", links or "فعلاً بازی فعالی وجود ندارد.").replace("/*routes*/{}", json.dumps(routes)), encoding="utf-8")
    shutil.copyfile(ROOT / "deploy/covers.jpg", public / "covers.jpg")
    shutil.copyfile(ROOT / "deploy/classics.jpg", public / "classics.jpg")
    for asset in ("hub.css", "hub.js", "arcade.jpg", "thinking.jpg", "spy-banner.jpg", "malak-banner.jpg"):
        shutil.copyfile(ROOT / "deploy" / asset, public / asset)
    if "tank" in enabled:
        shutil.copyfile(ROOT / "games/tank/island.jpg", public / "island.jpg")
    if "tank2" in enabled:
        shutil.copyfile(ROOT / "games/tank2/wind.jpg", public / "wind.jpg")
    shutil.copyfile(ROOT / "games/spy/wwwroot/fonts/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2", public / "font.woff2")
    blocks = [f"www.{domain} {{\n redir https://{domain}{{uri}} 308\n}}"]
    root = [domain + " {", " header Cache-Control no-store"]
    services = {}
    for g in data["games"]:
        key = g["id"]
        root.append(f" redir /{key} https://{key}.{domain}/ 302")
        handler = f'reverse_proxy {key}:{g["port"]}' if key in enabled else 'respond "Game offline" 503'
        blocks.append(f"{key}.{domain} {{\n header Cache-Control no-store\n redir /all https://{domain}/ 302\n {handler}\n}}")
        dockerfile = {"malak": "deploy/Malak.Dockerfile", "spy": "deploy/Spy.Dockerfile"}.get(key, f'games/{g["folder"]}/Dockerfile')
        services[key] = {"build": {"context": str(ROOT), "dockerfile": dockerfile}, "restart": "unless-stopped"}
        if "prefix" in g:
            services[key]["build"]["dockerfile"] = "arcade/Dockerfile"
            services[key]["command"] = ["node", "games/" + key + "/server.cjs"]
            services[key]["environment"] = {"ARCADE_ENABLED": ",".join(x["id"] for x in games if "prefix" in x)}
    root.extend([" root * /srv", " file_server", "}"])
    (out / "Caddyfile").write_text("\n".join(root + blocks), encoding="utf-8")
    services["web"] = {"image": "caddy:2-alpine", "restart": "unless-stopped", "ports": ["80:80","443:443"],
                       "volumes": [f"{out}/Caddyfile:/etc/caddy/Caddyfile:ro", f"{public}:/srv:ro","certificates:/data"]}
    (out / "compose.json").write_text(json.dumps({"services": services, "volumes": {"certificates": {}}}), encoding="utf-8")
