import json
import os
import re
import threading
import time
import webbrowser
from datetime import datetime
from pathlib import Path
import tkinter as tk
from tkinter import filedialog, messagebox, ttk
from manager_ops import events, work
from release_lib import ROOT, SLUG, registry

STORE = Path(os.getenv("LOCALAPPDATA", Path.home())) / "AppwGames" / "Manager"
STORE.mkdir(parents=True, exist_ok=True)
PROFILE = STORE / "connection.json"
INK, MUTED, BG, CARD, SIDE, GREEN = "#162d32","#526a70","#eef3f2","#ffffff","#142e32","#007b67"
FONT = "Segoe UI"


def read(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError,ValueError):
        return default


def label(parent,text,size=11,color=INK,bg=CARD,bold=False):
    return tk.Label(parent,text=text,fg=color,bg=bg,font=(FONT,size,"bold" if bold else "normal"),anchor="e",justify="right")


def button(parent,text,callback,primary=False):
    return tk.Button(parent,text=text,command=callback,font=(FONT,10,"bold"),padx=13,pady=6,
                     fg="white" if primary else INK,bg=GREEN if primary else "#e2eeeb",
                     activebackground="#bdddd5",relief="flat",cursor="hand2",borderwidth=0)


class Manager:
    pages=["پیشخوان","سرور و اتصال","بازی‌ها","انتشار و بازیابی","سلامت و عیب‌یابی","تاریخچهٔ عملیات","راهنمای انتشار"]
    names={"check":"آزمون اتصال","publish":"انتشار کل پروژه","update":"به‌روزرسانی بازی","enable":"فعال کردن بازی",
           "disable":"غیرفعال کردن بازی","preview":"پیش‌نمایش بسته","https":"بررسی دامنه و HTTPS",
           "logs":"دریافت لاگ سرویس‌ها","rollback":"بازگشت به انتشار قبلی","status":"وضعیت بازی‌ها"}

    def __init__(self,root):
        self.root=root
        root.title("دورهمی  |  مرکز انتشار")
        root.geometry("1140x795")
        root.minsize(910,700)
        profile=read(PROFILE,{})
        self.host=tk.StringVar(value=profile.get("host","45.139.11.235"))
        self.login=tk.StringVar(value=profile.get("user",""))
        self.identity=tk.StringVar(value=profile.get("key",""))
        self.state=None
        self.busy=False
        self.page=0
        for field in (self.host,self.login,self.identity):
            field.trace_add("write",self.invalidate_state)
        self.history=read(STORE/"history.json",[])
        self.status=tk.StringVar(value="آماده")
        side=tk.Frame(root,bg=SIDE,width=200)
        side.pack(side="right",fill="y")
        side.pack_propagate(False)
        label(side,"دورهمی",27,"#86e4c4",SIDE,True).pack(fill="x",padx=20,pady=(28,0))
        label(side,"مرکز انتشار بازی‌ها",11,"#bfd4d1",SIDE).pack(fill="x",padx=20,pady=(0,30))
        self.nav=[]
        for i,name in enumerate(self.pages):
            b=tk.Button(side,text=name,command=lambda n=i:self.show(n),anchor="e",padx=20,pady=10,
                        bd=0,relief="flat",font=(FONT,11),fg="white",bg=SIDE,activebackground=GREEN,activeforeground="white")
            b.pack(fill="x",padx=8,pady=2)
            self.nav.append(b)
        label(side,"appw.ir",12,"#86e4c4",SIDE,True).pack(side="bottom",pady=24)
        main=tk.Frame(root,bg=BG)
        main.pack(fill="both",expand=True)
        self.body=tk.Frame(main,bg=BG)
        self.body.pack(fill="both",expand=True,padx=22,pady=(18,2))
        panel=tk.Frame(main,bg="#172a32")
        panel.pack(fill="x",padx=20,pady=(6,12))
        bar=tk.Frame(panel,bg="#233a42")
        bar.pack(fill="x")
        label(bar,"گزارش عملیات",11,"white","#233a42",True).pack(side="right",padx=12)
        for text,cmd in [("کپی",self.copy),("ذخیره",self.export)]:
            tk.Button(bar,text=text,command=cmd,bg="#233a42",fg="#b7e5d6",relief="flat").pack(side="left",padx=4)
        tk.Label(bar,textvariable=self.status,bg="#233a42",fg="#c7e9dc").pack(side="left",padx=10)
        self.log=tk.Text(panel,bg="#172a32",fg="#d7ece6",font=("Consolas",10),height=6,wrap="word",bd=0,padx=10,pady=6,state="disabled")
        scroll=ttk.Scrollbar(panel,command=self.log.yview)
        scroll.pack(side="right",fill="y")
        self.log.configure(yscrollcommand=scroll.set)
        self.log.pack(fill="both",expand=True)
        self.progress=ttk.Progressbar(main,mode="indeterminate")
        self.progress.pack(fill="x",side="bottom")
        self.show(0)
        root.after(100,self.poll)
        root.protocol("WM_DELETE_WINDOW",self.close)

    def card(self,title):
        box=tk.Frame(self.body,bg=CARD,padx=15,pady=10)
        box.pack(fill="x",pady=4)
        label(box,title,12,bold=True).pack(anchor="e")
        return box

    def actions(self,box,pairs):
        row=tk.Frame(box,bg=CARD)
        row.pack(fill="x",pady=(7,1))
        for i,(name,cmd) in enumerate(pairs):
            b=button(row,name,cmd,i==0)
            b.pack(side="right",padx=3)
            if self.busy:
                b.configure(state="disabled")

    def show(self,page):
        self.page=page
        for child in self.body.winfo_children():
            child.destroy()
        for i,b in enumerate(self.nav):
            b.configure(bg=GREEN if i==page else SIDE)
        data=registry()
        label(self.body,self.pages[page],22,bg=BG,bold=True).pack(fill="x",pady=(0,8))
        if page==0:
            row=tk.Frame(self.body,bg=BG)
            row.pack(fill="x")
            for title,value in [("نسخهٔ پروژه",data["version"]),("بازی‌های ثبت‌شده",str(len(data["games"]))),("فعال روی سرور","—" if self.state is None else str(len(self.state.get("enabled",[]))))]:
                card=tk.Frame(row,bg=CARD,padx=12,pady=10)
                card.pack(side="right",expand=True,fill="both",padx=3)
                label(card,title,10,MUTED).pack(anchor="e")
                label(card,value,20,GREEN,bold=True).pack(anchor="e")
            hero=tk.Frame(self.body,bg="#174b46",padx=20,pady=14)
            hero.pack(fill="x",pady=(10,4))
            info=tk.Frame(hero,bg="#174b46")
            info.pack(side="right")
            label(info,"انتشار روی سرور",17,"white","#174b46",True).pack(anchor="e")
            label(info,self.host.get(),11,"#abdfce","#174b46").pack(anchor="e")
            button(hero,"انتشار نسخه",lambda:self.start("publish"),True).pack(side="left",padx=4)
            self.actions(self.card("دسترسی سریع"),[("آزمون اتصال",lambda:self.start("check")),("مدیریت بازی‌ها",lambda:self.show(2)),("بازکردن سایت",lambda:webbrowser.open("https://www.appw.ir"))])
            box=self.card("آخرین عملیات")
            last=self.history[-1] if self.history else None
            label(box,f'{last["time"]}   ·   {last["action"]}   ·   {last["result"]}' if last else "هنوز عملیاتی ثبت نشده است.",10,MUTED).pack(anchor="e")
        elif page==1:
            box=self.card("اتصال SSH")
            for caption,var in [("آدرس سرور",self.host),("نام کاربر",self.login),("فایل کلید خصوصی (اختیاری)",self.identity)]:
                row=tk.Frame(box,bg=CARD)
                row.pack(fill="x",pady=4)
                label(row,caption).pack(side="right",padx=8)
                entry=ttk.Entry(row,textvariable=var,width=44)
                entry.pack(side="left",padx=4)
                if self.busy:entry.configure(state="disabled")
                if var is self.identity:
                    button(row,"انتخاب فایل",self.browse_key).pack(side="left")
            self.actions(box,[("ذخیرهٔ اتصال",self.save_profile),("آزمون اتصال",lambda:self.start("check"))])
        elif page==2:
            box=self.card("فهرست بازی‌ها")
            self.listing=ttk.Treeview(box,columns=("status","remote","local","name"),show="headings",height=5,selectmode="browse")
            for col,title in zip(self.listing["columns"],["وضعیت سرور","نسخهٔ نصب‌شده","نسخهٔ محلی","نام بازی"]):
                self.listing.heading(col,text=title)
                self.listing.column(col,width=115,anchor="center")
            self.listing.pack(fill="x",pady=6)
            for g in data["games"]:
                state=self.state or {}
                active="بررسی نشده" if self.state is None else ("فعال" if g["id"] in state.get("enabled",[]) else "غیرفعال")
                self.listing.insert("","end",iid=g["id"],values=(active,state.get("games",{}).get(g["id"],"—"),g["version"],g["name"]))
            ids=self.listing.get_children()
            if ids:self.listing.selection_set(self.selected if getattr(self,"selected",None) in ids else ids[0])
            self.actions(box,[(s,lambda a=a:self.start(a)) for s,a in [("به‌روزرسانی","update"),("فعال","enable"),("غیرفعال","disable"),("خواندن وضعیت","status")]]+[("افزودن بازی",add_game)])
        elif page==3:
            box=self.card("انتشار نسخهٔ "+data["version"])
            label(box,"پیش از انتشار، وضعیت Git و محتوای بستهٔ آخرین commit را بررسی کنید.",10,MUTED).pack(anchor="e")
            self.actions(box,[("پیش‌نمایش بسته",lambda:self.start("preview")),("انتشار کل پروژه",lambda:self.start("publish"))])
            box=self.card("بازیابی انتشار")
            prev=(self.state or {}).get("previous",{})
            label(box,"نسخهٔ قابل‌بازگشت: "+prev.get("platform","هنوز تأیید نشده"),11,MUTED).pack(anchor="e")
            self.actions(box,[("بررسی نسخهٔ قبلی",lambda:self.start("status")),("بازگشت به نسخهٔ قبلی",lambda:self.start("rollback"))])
        elif page==4:
            for title,desc,action in [("زیرساخت سرور","اتصال SSH، دسترسی Docker، فضای دیسک و وضعیت کانتینرها","check"),("دامنه و گواهی","پاسخ DNS و HTTPS دامنهٔ اصلی و زیردامنه‌های بازی","https"),("لاگ سرویس‌ها","۴۰ خط آخر گزارش هر کانتینر پروژه","logs")]:
                box=self.card(title)
                label(box,desc,10,MUTED).pack(side="right")
                button(box,self.names[action],lambda a=action:self.start(a)).pack(side="left")
        elif page==5:
            box=self.card("تاریخچهٔ این دستگاه")
            self.records=ttk.Treeview(box,columns=("duration","result","action","time"),show="headings",height=7)
            for k,title in zip(self.records["columns"],["زمان اجرا","نتیجه","عملیات","تاریخ و ساعت"]):
                self.records.heading(k,text=title)
                self.records.column(k,width=135,anchor="center")
            self.records.pack(fill="x",pady=4)
            for i,h in reversed(list(enumerate(self.history))):
                self.records.insert("","end",iid=str(i),values=(f'{h["seconds"]} s',h["result"],h["action"],h["time"]))
            self.actions(box,[("نمایش گزارش انتخابی",self.old_log),("پوشهٔ گزارش‌ها",lambda:os.startfile(STORE))])
        else:
            box=self.card("از اتصال تا اولین انتشار")
            for line in ["۱. هنگام اولین آزمون اتصال، اثرانگشت SSH را با پنل سرور تطبیق دهید.","۲. در «سرور و اتصال» کاربر و کلید را ذخیره و اتصال را آزمایش کنید.","۳. تغییرات و نسخه‌ها را commit و به GitHub پوش کنید.","۴. در «انتشار و بازیابی» پیش‌نمایش بسته را بررسی و نسخه را منتشر کنید.","۵. در «بازی‌ها» وضعیت نصب را بخوانید؛ گزارش هر اجرا در تاریخچه می‌ماند."]:
                label(box,line,10,MUTED).pack(anchor="e",pady=4)
            self.actions(box,[("راهنمای کامل پروژه",lambda:os.startfile(ROOT/"README.md"))])

    def invalidate_state(self,*args):
        self.state=None

    def browse_key(self):
        if self.busy:return
        path=filedialog.askopenfilename()
        if path:self.identity.set(path)

    def save_profile(self):
        PROFILE.write_text(json.dumps(dict(host=self.host.get(),user=self.login.get(),key=self.identity.get())),encoding="utf-8")
        self.status.set("اتصال ذخیره شد")

    def append(self,text,clear=False):
        self.log.configure(state="normal")
        if clear:self.log.delete("1.0","end")
        self.log.insert("end",text)
        self.log.see("end")
        self.log.configure(state="disabled")

    def copy(self):
        self.root.clipboard_clear()
        self.root.clipboard_append(self.log.get("1.0","end-1c"))

    def export(self):
        dest=filedialog.asksaveasfilename(defaultextension=".txt")
        if dest:Path(dest).write_text(self.log.get("1.0","end-1c"),encoding="utf-8-sig")

    def old_log(self):
        ids=self.records.selection()
        if ids and not self.busy:
            path=STORE/self.history[int(ids[0])]["file"]
            if path.exists():self.append(path.read_text(encoding="utf-8"),True)

    def start(self,action):
        if self.busy:return
        key=""
        if action in ("enable","disable","update"):
            selected=self.listing.selection()
            if not selected:return
            key=self.selected=selected[0]
        if action not in ("preview","https") and not self.login.get().strip():
            self.show(1)
            messagebox.showinfo("اتصال SSH","نام کاربر SSH را وارد کنید.")
            return
        title=self.names[action]+(" · "+key if key else "")
        if action in ("publish","enable","disable","update","rollback") and not messagebox.askyesno(title,f"{title}\n{self.host.get()}\nاین عملیات می‌تواند اتاق‌های فعال بازی مربوط را ببندد. ادامه می‌دهید؟"):
            return
        self.busy=True
        self.failed=False
        self.title=title
        self.started=time.monotonic()
        self.stamp=datetime.now()
        self.status.set("در حال اجرا")
        self.progress.start(12)
        self.append(title+"\n",True)
        self.show(self.page)
        threading.Thread(target=work,args=(action,key,self.host.get().strip(),self.login.get().strip(),self.identity.get().strip()),daemon=True).start()

    def poll(self):
        while not events.empty():
            kind,msg=events.get()
            if kind=="trust":
                destination,choice,reply=msg
                try:
                    choice.append(messagebox.askokcancel("اولین اتصال به سرور",f"{destination}\nدر پنجرهٔ SSH که باز می‌شود، اثرانگشت SHA256 را با مقدار پنل یا کنسول سرور مقایسه کنید. فقط اگر یکسان بود yes بنویسید."))
                finally:
                    reply.set()
            elif kind=="state":self.state=msg
            elif kind=="done":
                self.busy=False
                self.progress.stop()
                result="خطا" if self.failed else "موفق"
                self.status.set(result)
                filename=self.stamp.strftime("%Y%m%d-%H%M%S-%f")+".log"
                (STORE/filename).write_text(self.log.get("1.0","end-1c"),encoding="utf-8")
                self.history.append(dict(time=self.stamp.strftime("%Y-%m-%d %H:%M"),action=self.title,result=result,seconds=round(time.monotonic()-self.started,1),file=filename))
                (STORE/"history.json").write_text(json.dumps(self.history,ensure_ascii=False),encoding="utf-8")
                self.show(self.page)
            elif kind=="error":
                self.failed=True
                self.append(msg+"\n")
                self.copy()
                messagebox.showerror("خطا • گزارش کپی شد",msg)
            else:self.append(msg)
        self.root.after(100,self.poll)

    def close(self):
        if self.busy:messagebox.showinfo("عملیات جاری","پس از پایان عملیات پنجره را ببندید.")
        else:self.root.destroy()


def add_game():
    if app.busy:
        return
    path = filedialog.askdirectory(initialdir=ROOT/"games",title="پوشهٔ بازی دارای Dockerfile و README.md")
    if not path:
        return
    folder = Path(path).resolve()
    try:
        data = registry()
        if folder.parent != (ROOT/"games").resolve() or not re.fullmatch(SLUG,folder.name) or not (folder/"Dockerfile").is_file() or not (folder/"README.md").is_file():
            raise ValueError("پوشه باید داخل games و دارای Dockerfile و README.md باشد.")
        dialog=tk.Toplevel(app.root,bg=CARD)
        dialog.title("ثبت بازی جدید")
        dialog.transient(app.root)
        dialog.grab_set()
        fields={}
        values={}
        def submit():
            try:
                for field,variable in fields.items():
                    value=variable.get().strip()
                    values[field]=int(value) if field in ("port","digits") else value
            except ValueError:
                messagebox.showerror("ثبت بازی","پورت و طول کد باید عدد باشند.",parent=dialog)
                return
            dialog.destroy()
        for row,(field,caption,default) in enumerate([("id","شناسهٔ زیردامنه",folder.name),("name","نام بازی",folder.name),("version","نسخهٔ بازی","1.0.0"),("port","پورت داخلی","8080"),("digits","تعداد ارقام کد","7"),("query","پارامتر ورود با کد","room")]):
            fields[field]=tk.StringVar(dialog,value=default)
            label(dialog,caption).grid(row=row,column=1,padx=12,pady=5,sticky="e")
            ttk.Entry(dialog,textvariable=fields[field],width=32).grid(row=row,column=0,padx=12,pady=5)
        button(dialog,"ثبت بازی",submit,True).grid(row=6,column=1,pady=12)
        button(dialog,"انصراف",lambda:(values.clear(),dialog.destroy())).grid(row=6,column=0)
        dialog.protocol("WM_DELETE_WINDOW",lambda:(values.clear(),dialog.destroy()))
        app.root.wait_window(dialog)
        if not values:return
        entry=dict(values,folder=folder.name)
        data["games"].append(entry)
        path = ROOT/"release.json"
        old = path.read_bytes()
        path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        try:
            registry()
            app.show(2)
        except Exception:
            path.write_bytes(old)
            raise
        messagebox.showinfo("بازی ثبت شد","نسخهٔ پروژه و README اصلی را به‌روز کنید، تغییرات را commit و push کنید و سپس بازی را فعال کنید.")
    except Exception as exc:
        messagebox.showerror("ثبت بازی",str(exc))



if __name__ == "__main__":
    root=tk.Tk()
    app=Manager(root)
    root.mainloop()
