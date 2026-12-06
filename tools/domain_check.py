"""Run identical public DNS/HTTPS checks from Windows or the Ubuntu host."""
import socket
import sys
import urllib.error
import urllib.request


def inspect_domains(names, emit):
    failures = []
    for name in names:
        try:
            addresses = socket.getaddrinfo(name, 443, type=socket.SOCK_STREAM)
            ips = sorted({entry[4][0] for entry in addresses})
            emit(f"{name} | DNS: {', '.join(ips)}")
        except OSError as exc:
            failures.append(name)
            emit(f"{name} | DNS error: {exc}")
            continue
        try:
            with urllib.request.urlopen(f"https://{name}/", timeout=8) as response:
                emit(f"{name} | HTTPS {response.status} | {response.geturl()}")
        except (OSError, ValueError) as exc:
            failures.append(name)
            emit(f"{name} | HTTPS error: {exc}")
    if failures:
        raise RuntimeError("DNS/HTTPS: " + ", ".join(failures))


if __name__ == "__main__":
    try:
        inspect_domains(sys.argv[1:], lambda line: print(line, flush=True))
    except RuntimeError as error:
        sys.exit(str(error))
