import json
import queue
import re
import socket
import subprocess
import tempfile
import threading
import shlex
from domain_check import inspect_domains
import uuid
from pathlib import Path
from release_lib import ROOT, registry

events = queue.Queue()

class CommandError(RuntimeError):
    def __init__(self, argv, code, output):
        self.output = output
        super().__init__(f"{argv[0]} exited with code {code}")


def identity_options(value):
    if not value:
        return []
    path = Path(value.strip('"')).expanduser()
    if not path.is_file() or path.suffix.lower() == ".pub":
        raise ValueError("در قسمت «فایل کلید خصوصی» یک فایل کلید موجود انتخاب کنید یا آن را برای استفاده از کلید پیش‌فرض خالی بگذارید. نام کاربر SSH را در کادر نام کاربر وارد کنید.")
    return ["-i", str(path.resolve())]


def check_server(ssh, action, destination, probe=None):
    probe = probe or "set -e; python3 --version; docker compose version; docker info --format '{{.ServerVersion}}'; df -h ."
    try:
        run([*ssh, probe])
        return
    except CommandError as exc:
        unknown = "is known for" in exc.output and "strict checking" in exc.output
        if not (unknown and action in ("check", "status", "server_domains")):
            if "Permission denied" in exc.output:
                raise RuntimeError("ورود SSH رد شد. نام کاربر و کلید مجاز آن حساب یا وضعیت ssh-agent را بررسی کنید.") from exc
            raise
    reply = threading.Event()
    choice = []
    events.put(("trust", (destination, choice, reply)))
    reply.wait()
    if not choice or not choice[0]:
        raise RuntimeError("تأیید هویت سرور لغو شد.")
    # Let OpenSSH verify and record the exact key shown to the operator.
    # Disable authentication methods here: this window is only for host trust.
    subprocess.run(["ssh","-o","ConnectTimeout=12","-o","StrictHostKeyChecking=ask",
                    "-o","BatchMode=no","-o","PreferredAuthentications=none",
                    destination,"exit"], creationflags=subprocess.CREATE_NEW_CONSOLE)
    try:
        run([*ssh, probe])
    except CommandError as exc:
        if "Permission denied" in exc.output:
            raise RuntimeError("کلید میزبان بررسی شد؛ ورود به حساب رد شد. نام کاربر و کلید خصوصی مجاز را بررسی کنید.") from exc
        raise


def run(argv):
    proc = subprocess.Popen(argv,cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,encoding="utf-8",errors="replace",creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
    chunks = []
    for line in proc.stdout:
        events.put(("log",line))
        chunks.append(line)
    if proc.wait():
        raise CommandError(argv, proc.returncode, "".join(chunks))
    return "".join(chunks)


def work(action, game, address, login, identity, password=None, directory=None):
    session = None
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
        if action == "tcp":
            with socket.create_connection((address, 22), timeout=8) as connection:
                events.put(("log", f"{connection.getpeername()[0]}:22 | TCP OK\n"))
            return
        if action in ("https", "server_domains"):
            domains = ["appw.ir", "www.appw.ir"] + [g["id"]+".appw.ir" for g in registry()["games"]]
            if action == "https":
                inspect_domains(domains, lambda line: events.put(("log", line+"\n")))
                return
        if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9.-]*",address) or not re.fullmatch(r"[a-z_][a-z0-9_-]*",login):
            raise ValueError("آدرس سرور و نام کاربر SSH را وارد کنید.")
        destination = f"{login}@{address}"
        if password is not None:
            from password_session import PasswordSession, remember
            session = PasswordSession(address, login, password, directory, events)
            remember(address, login, password)
            events.put(("authenticated", (address, login, "password")))
            if action=="connect":
                return
            remote_run = session.run
            upload = session.upload
            if action != "server_domains":
                remote_run("set -e; python3 --version; docker compose version; docker info --format '{{.ServerVersion}}'; df -h .")
        else:
            options = ["-o","ConnectTimeout=12","-o","BatchMode=yes","-o","StrictHostKeyChecking=yes"]
            options += identity_options(identity)
            ssh = ["ssh",*options,destination]
            check_server(ssh, action, destination, "true" if action=="server_domains" else None)
            events.put(("authenticated",(address,login,"key",identity)))
            def remote_run(command):
                return run([*ssh,command])
            def upload(path, remote_path):
                run(["scp",*options,path,destination+":"+remote_path])
        if action == "server_domains":
            script = (ROOT / "tools/domain_check.py").read_text(encoding="utf-8")
            remote_run(shlex.join(["python3", "-c", script, *domains]))
            return
        if action=="logs":
            remote_run("docker ps -a --filter label=com.docker.compose.project=appw --format '{{.Names}}' | while read -r n; do echo \"[$n]\"; docker logs --tail 40 \"$n\" 2>&1 || exit 1; done")
            return
        if action in ("check","status"):
            status = remote_run('if test -f ~/.appw-games/state.json; then cat ~/.appw-games/state.json; else echo "{}"; fi')
            events.put(("state",json.loads(status)))
            if status.strip() != "{}":
                remote_run("docker ps -a --filter label=com.docker.compose.project=appw --format '{{.Names}} {{.Status}}'")
        else:
            if action != "rollback" and run(["git","status","--porcelain"]).strip():
                raise RuntimeError("ابتدا تغییرات پروژه و نسخه‌ها را commit کنید. بستهٔ انتشار از HEAD ساخته می‌شود.")
            commit = run(["git","rev-parse","HEAD"]).strip()
            remote = ".appw-games/uploads/"+uuid.uuid4().hex
            with tempfile.TemporaryDirectory() as tmp:
                archive = str(Path(tmp)/"source.tar.gz")
                run(["git","archive","--format=tar.gz","-o",archive,commit])
                remote_run("mkdir -p -m 700 "+remote)
                upload(archive, remote+"/source.tar.gz")
                command = f"cd {remote} && tar xzf source.tar.gz && rm source.tar.gz && python3 -B tools/server_release.py {action}"
                remote_run(command+(" "+game if game else ""))
            status = remote_run("cat ~/.appw-games/state.json")
            events.put(("state",json.loads(status)))
        events.put(("log","عملیات انجام شد.\n"))
    except Exception as exc:
        events.put(("error",str(exc)))
    finally:
        if session is not None:
            session.close()
        events.put(("done",""))


