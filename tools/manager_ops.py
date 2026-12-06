import json
import queue
import re
import socket
import subprocess
import tempfile
import urllib.request
import uuid
from pathlib import Path
from release_lib import ROOT, registry

events = queue.Queue()

def run(argv):
    proc = subprocess.Popen(argv,cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,encoding="utf-8",errors="replace",creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
    chunks = []
    for line in proc.stdout:
        events.put(("log",line))
        chunks.append(line)
    if proc.wait():
        raise RuntimeError(f"{argv[0]} exited with code {proc.returncode}")
    return "".join(chunks)


def work(action, game, address, login, identity):
    try:
        if action == "preview":
            run(["git","status","--short","--branch"])
            run(["git","log","-1","--format=%h %s"])
            run(["git","diff","--check"])
            files=run(["git","ls-tree","--name-only","HEAD"])
            if "release.json" not in files.splitlines():
                raise RuntimeError("فهرست نسخه‌ها در بستهٔ انتشار نیست.")
            events.put(("log","بسته از آخرین commit ساخته می‌شود.\n"))
            return
        if action == "https":
            errors=[]
            for name in ["appw.ir","www.appw.ir"]+[g["id"]+".appw.ir" for g in registry()["games"]]:
                try:
                    ips=socket.getaddrinfo(name,443,type=socket.SOCK_STREAM)
                    events.put(("log",f"{name}  {ips[0][4][0]}\n"))
                    with urllib.request.urlopen("https://"+name+"/",timeout=8) as response:
                        events.put(("log",f"HTTPS {response.status}\n"))
                except OSError as exc:
                    errors.append(f"{name}: {exc}")
            if errors:
                raise RuntimeError("\n".join(errors))
            return
        if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9.-]*",address) or not re.fullmatch(r"[a-z_][a-z0-9_-]*",login):
            raise ValueError("آدرس سرور و نام کاربر SSH را وارد کنید.")
        options = ["-o","ConnectTimeout=12","-o","BatchMode=yes","-o","StrictHostKeyChecking=yes"]
        if identity:
            options += ["-i",identity]
        destination = f"{login}@{address}"
        ssh = ["ssh",*options,destination]
        run([*ssh,"set -e; python3 --version; docker compose version; docker info --format '{{.ServerVersion}}'; df -h ."])
        if action=="logs":
            run([*ssh,"docker ps -a --filter label=com.docker.compose.project=appw --format '{{.Names}}' | while read -r n; do echo \"[$n]\"; docker logs --tail 40 \"$n\" 2>&1 || exit 1; done"])
            return
        if action in ("check","status"):
            status = run([*ssh,'if test -f ~/.appw-games/state.json; then cat ~/.appw-games/state.json; else echo "{}"; fi'])
            events.put(("state",json.loads(status)))
            if status.strip() != "{}":
                run([*ssh,"docker ps -a --filter label=com.docker.compose.project=appw --format '{{.Names}} {{.Status}}'"])
        else:
            if action != "rollback" and run(["git","status","--porcelain"]).strip():
                raise RuntimeError("ابتدا تغییرات پروژه و نسخه‌ها را commit کنید. بستهٔ انتشار از HEAD ساخته می‌شود.")
            commit = run(["git","rev-parse","HEAD"]).strip()
            remote = ".appw-games/uploads/"+uuid.uuid4().hex
            with tempfile.TemporaryDirectory() as tmp:
                archive = str(Path(tmp)/"source.tar.gz")
                run(["git","archive","--format=tar.gz","-o",archive,commit])
                run([*ssh,"mkdir -p -m 700 "+remote])
                run(["scp",*options,archive,destination+":"+remote+"/source.tar.gz"])
                command = f"cd {remote} && tar xzf source.tar.gz && rm source.tar.gz && python3 -B tools/server_release.py {action}"
                run([*ssh,command+(" "+game if game else "")])
            status = run([*ssh,"cat ~/.appw-games/state.json"])
            events.put(("state",json.loads(status)))
        events.put(("log","عملیات انجام شد.\n"))
    except Exception as exc:
        events.put(("error",str(exc)))
    finally:
        events.put(("done",""))


