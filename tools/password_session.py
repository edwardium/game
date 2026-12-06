import base64
import hashlib
import threading
from pathlib import Path
import paramiko
from keyring.backends.Windows import WinVaultKeyring


def account(host):
    return "AppwGames/SSH/" + host.lower()


def saved_password(host, user):
    return WinVaultKeyring().get_password(account(host), user) if user else None


def remember(host, user, password):
    WinVaultKeyring().set_password(account(host), user, password)


class ConfirmHost(paramiko.MissingHostKeyPolicy):
    def __init__(self, events, hosts_file):
        self.events = events
        self.hosts_file = hosts_file

    def missing_host_key(self, client, hostname, key):
        digest = base64.b64encode(hashlib.sha256(key.asbytes()).digest()).decode().rstrip("=")
        answer, ready = [], threading.Event()
        self.events.put(("fingerprint", (hostname, "SHA256:" + digest, answer, ready)))
        ready.wait()
        if not answer or not answer[0]:
            raise RuntimeError("تأیید هویت سرور لغو شد.")
        client.get_host_keys().add(hostname, key.get_name(), key)
        client.save_host_keys(str(self.hosts_file))


class PasswordSession:
    def __init__(self, host, user, password, directory, events):
        self.client = paramiko.SSHClient()
        self.events = events
        known = Path.home() / ".ssh" / "known_hosts"
        if known.exists():
            self.client.load_system_host_keys(str(known))
        hosts_file = directory / "known_hosts"
        if hosts_file.exists():
            self.client.load_host_keys(str(hosts_file))
        self.client.set_missing_host_key_policy(ConfirmHost(events, hosts_file))
        try:
            self.client.connect(host, username=user, password=password, look_for_keys=False,
                                allow_agent=False, timeout=12, banner_timeout=15, auth_timeout=20)
        except paramiko.AuthenticationException as exc:
            self.client.close()
            raise RuntimeError("ورود رد شد. نام کاربری، رمز و فعال بودن ورود با رمز روی سرور را بررسی کنید.") from exc
        except Exception:
            self.client.close()
            raise

    def run(self, command):
        channel = self.client.get_transport().open_session(timeout=12)
        with channel:
            channel.set_combine_stderr(True)
            channel.exec_command(command)
            channel.shutdown_write()
            with channel.makefile("rb") as stream:
                lines = []
                for raw in stream:
                    line = raw.decode("utf-8", errors="replace")
                    self.events.put(("log", line))
                    lines.append(line)
            status = channel.recv_exit_status()
            if status:
                raise RuntimeError(f"فرمان سرور با کد {status} پایان یافت.")
            return "".join(lines)

    def upload(self, path, remote):
        with self.client.open_sftp() as sftp:
            sftp.put(str(path), remote)

    def close(self):
        self.client.close()
