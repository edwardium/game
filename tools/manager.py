import json
import queue
import re
import subprocess
import tempfile
import threading
import uuid
from pathlib import Path
import tkinter as tk
from tkinter import filedialog, messagebox, simpledialog, ttk
from release_lib import ROOT, SLUG, registry

events = queue.Queue()
root = tk.Tk()
root.title("دورهمی | انتشار و به‌روزرسانی")
root.geometry("850x650")
tabs = ttk.Notebook(root)
tabs.pack(fill="x", padx=12, pady=10)
server, games = ttk.Frame(tabs, padding=12), ttk.Frame(tabs, padding=12)
tabs.add(server, text="سرور و انتشار")
tabs.add(games, text="بازی‌ها")
host = tk.StringVar(value="45.139.11.235")
user = tk.StringVar()
keyfile = tk.StringVar()
for row, (label, value) in enumerate([("سرور",host),("کاربر SSH",user),("مسیر کلید SSH (اختیاری)",keyfile)]):
    ttk.Label(server,text=label).grid(row=row,column=0,sticky="e")
    ttk.Entry(server,textvariable=value,width=42).grid(row=row,column=1)
ttk.Button(server,text="انتخاب کلید",command=lambda:keyfile.set(filedialog.askopenfilename())).grid(row=2,column=2)
listing = tk.Listbox(games, height=5, exportselection=False)
listing.pack(fill="x")
buttons = ttk.Frame(games)
buttons.pack()
server_buttons = ttk.Frame(server)
server_buttons.grid(row=3,columnspan=3,pady=8)
log = tk.Text(root,wrap="word",height=14)
log.pack(fill="both",expand=True,padx=12)
footer = ttk.Frame(root,padding=10)
footer.pack(fill="x")
version = tk.StringVar()
ttk.Label(footer,textvariable=version).pack(side="right")
running = False
installed = {}


def copy_log():
    root.clipboard_clear()
    root.clipboard_append(log.get("1.0","end-1c"))


ttk.Button(footer,text="کپی گزارش",command=copy_log).pack(side="left")


def refresh():
    data = registry()
    version.set("نسخه پروژه "+data["version"]+"   |   پس از تغییرات، پوش به GitHub را بررسی کنید")
    listing.delete(0,"end")
    for g in data["games"]:
        state = "وضعیت سرور بررسی نشده"
        if installed:
            state = ("فعال" if g["id"] in installed.get("enabled",[]) else "غیرفعال")+" | نصب‌شده "+installed.get("games",{}).get(g["id"],"—")
        listing.insert("end",f'{g["name"]}   |   نسخه محلی {g["version"]}   |   {state}')


def run(argv):
    proc = subprocess.Popen(argv,cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,encoding="utf-8",errors="replace")
    chunks = []
    for line in proc.stdout:
        events.put(("log",line))
        chunks.append(line)
    if proc.wait():
        raise RuntimeError(f"{argv[0]} exited with code {proc.returncode}")
    return "".join(chunks)


def work(action, game, address, login, identity):
    try:
        if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9.-]*",address) or not re.fullmatch(r"[a-z_][a-z0-9_-]*",login):
            raise ValueError("آدرس سرور و نام کاربر SSH را وارد کنید.")
        options = ["-o","ConnectTimeout=12","-o","BatchMode=yes","-o","StrictHostKeyChecking=yes"]
        if identity:
            options += ["-i",identity]
        destination = f"{login}@{address}"
        ssh = ["ssh",*options,destination]
        run([*ssh,"set -e; python3 --version; docker compose version; docker info --format '{{.ServerVersion}}'; df -h ."])
        if action in ("check","status"):
            status = run([*ssh,'if test -f ~/.appw-games/state.json; then cat ~/.appw-games/state.json; else echo "{}"; fi'])
            events.put(("state",json.loads(status)))
            if status.strip() != "{}":
                run([*ssh,"docker ps -a --filter label=com.docker.compose.project=appw --format '{{.Names}} {{.Status}}'"])
        else:
            if run(["git","status","--porcelain"]).strip():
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


def start(action):
    global running
    if running:
        return
    game = ""
    if action in ("enable","disable","update"):
        if not listing.curselection():
            messagebox.showinfo("بازی‌ها","ابتدا یک بازی انتخاب کنید.")
            return
        game = registry()["games"][listing.curselection()[0]]["id"]
    if action not in ("check","status") and not messagebox.askyesno("انتشار","عملیات روی سرور انجام شود؟ راه‌اندازی مجدد بازی می‌تواند اتاق‌های فعال آن را ببندد."):
        return
    running = True
    log.delete("1.0","end")
    threading.Thread(target=work,args=(action,game,host.get(),user.get(),keyfile.get()),daemon=True).start()


def add_game():
    if running:
        return
    path = filedialog.askdirectory(initialdir=ROOT/"games",title="پوشهٔ بازی دارای Dockerfile و README.md")
    if not path:
        return
    folder = Path(path).resolve()
    try:
        data = registry()
        if folder.parent != (ROOT/"games").resolve() or not re.fullmatch(SLUG,folder.name) or not (folder/"Dockerfile").is_file() or not (folder/"README.md").is_file():
            raise ValueError("پوشه باید داخل games و دارای Dockerfile و README.md باشد.")
        entry = {"folder":folder.name}
        for field,label,default in [("id","شناسهٔ زیردامنه",folder.name),("name","نام بازی",folder.name),("version","نسخهٔ درج‌شده در README","1.0.0"),("port","پورت داخلی","8080"),("digits","تعداد ارقام کد (یکتا)","7"),("query","نام پارامتر ورود با کد","room")]:
            value = simpledialog.askstring("افزودن بازی",label,initialvalue=default)
            if value is None:
                return
            entry[field] = int(value) if field in ("port","digits") else value.strip()
        data["games"].append(entry)
        path = ROOT/"release.json"
        old = path.read_bytes()
        path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        try:
            refresh()
        except Exception:
            path.write_bytes(old)
            raise
        messagebox.showinfo("بازی ثبت شد","نسخهٔ پروژه و README اصلی را به‌روز کنید، تغییرات را commit و push کنید و سپس بازی را فعال کنید.")
    except Exception as exc:
        messagebox.showerror("ثبت بازی",str(exc))


def poll():
    global running, installed
    while not events.empty():
        kind,msg = events.get()
        if kind=="state":
            installed=msg
            refresh()
        elif kind=="done":
            running=False
        else:
            log.insert("end",msg+"\n" if kind=="error" else msg)
            log.see("end")
            if kind=="error":
                copy_log()
                messagebox.showerror("خطا | گزارش کپی شد",msg)
    root.after(100,poll)


for parent, label, action in [(server_buttons,"بررسی اتصال","check"),(server_buttons,"انتشار کل پروژه","publish"),(buttons,"وضعیت سرور","status"),(buttons,"به‌روزرسانی بازی","update"),(buttons,"فعال کردن","enable"),(buttons,"غیرفعال کردن","disable")]:
    ttk.Button(parent,text=label,command=lambda a=action:start(a)).pack(side="left",padx=2)
ttk.Button(buttons,text="افزودن بازی",command=add_game).pack(side="left")
def close():
    if running:
        messagebox.showinfo("عملیات در حال اجراست","برای بستن پنجره تا پایان عملیات صبر کنید.")
    else:
        root.destroy()


root.protocol("WM_DELETE_WINDOW",close)
refresh()
poll()
root.mainloop()
