#!/usr/bin/env python3
"""Falha se um diff modificar ou remover ficheiros protegidos (lista em .kaizen/protegidos.txt).
A criacao pura de um ficheiro protegido novo nao falha.

An explicit exception is allowed when any commit in the range carries the
git trailer «Protected-Files: ok».

Uso: python3 scripts/protected-guard.py <base-ref> [head-ref]
Linhas da lista: nomes exatos ou padroes fnmatch; '#' comenta.
"""
import fnmatch
import subprocess
import sys
from pathlib import Path


def filtrar(texto: str) -> list[str]:
    linhas = (ln.strip() for ln in texto.splitlines())
    return [ln for ln in linhas if ln and not ln.startswith("#")]


def padroes(raiz: Path) -> list[str]:
    ficheiro = raiz / ".kaizen" / "protegidos.txt"
    if not ficheiro.is_file():
        return []
    return filtrar(ficheiro.read_text(encoding="utf-8"))


def padroes_da_base(base: str) -> list[str]:
    out = subprocess.run(["git", "show", f"{base}:.kaizen/protegidos.txt"],
                         capture_output=True, text=True)
    return filtrar(out.stdout) if out.returncode == 0 else []


def alterados(base: str, head: str) -> list[str]:
    out = subprocess.run(
        ["git", "diff", "--name-only", "--no-renames", "--diff-filter=MD", f"{base}...{head}"],
        check=True, capture_output=True, text=True,
    ).stdout
    return [ln for ln in out.splitlines() if ln]


def tocados(ficheiros: list[str], pads: list[str]) -> list[str]:
    return [f for f in ficheiros if any(fnmatch.fnmatch(f, p) for p in pads)]


TRAILER = "protected-files: ok"


def mensagens(base: str, head: str) -> list[str]:
    out = subprocess.run(
        ["git", "log", "-z", f"{base}..{head}", "--format=%B"],
        check=True, capture_output=True, text=True,
    ).stdout
    return [m for m in out.split("\0") if m.strip()]


def has_exception(messages: list[str]) -> bool:
    return any(
        ln.strip().lower() == TRAILER
        for msg in messages
        for ln in msg.splitlines()
    )


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        print(__doc__)
        return 2
    base, head = argv[1], (argv[2] if len(argv) > 2 else "HEAD")
    hits = tocados(alterados(base, head), padroes_da_base(base))
    if hits:
        if has_exception(mensagens(base, head)):
            print("protected-guard: ok (exception: Protected-Files: ok)")
            return 0
        print("Ficheiros protegidos alterados:")
        for h in hits:
            print(f"  - {h}")
        return 1
    print("protected-guard: ok")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
