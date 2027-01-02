import importlib.util
import subprocess
from pathlib import Path

import pytest

_spec = importlib.util.spec_from_file_location("pg", Path(__file__).with_name("protected-guard.py"))
pg = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pg)


def _git(repo: Path, *args: str) -> None:
    subprocess.run(["git", *args], cwd=repo, check=True, capture_output=True)


def test_tocados_exato_e_glob():
    pads = ["AGENTS.md", ".env*"]
    assert pg.tocados(["AGENTS.md", "src/a.py", ".env.local"], pads) == ["AGENTS.md", ".env.local"]


def test_sem_padroes(tmp_path):
    assert pg.padroes(tmp_path) == []


def test_padroes_ignora_comentarios(tmp_path):
    (tmp_path / ".kaizen").mkdir()
    (tmp_path / ".kaizen" / "protegidos.txt").write_text("# c\n\nCLAUDE.md\n", encoding="utf-8")
    assert pg.padroes(tmp_path) == ["CLAUDE.md"]


def test_has_exception_trailer():
    assert pg.has_exception(["docs: x\n\nProtected-Files: ok\n"]) is True


def test_has_exception_case_insensitive():
    assert pg.has_exception(["docs: x\n\nprotected-files: OK\n"]) is True


def test_sem_exception():
    assert pg.has_exception(["docs: x\n\nProtected-Files: no\n"]) is False
    assert pg.has_exception(["docs: x mentioning Protected-Files: ok inline"]) is False
    assert pg.has_exception([]) is False


def test_criacao_de_protegido_passa_modificacao_e_remocao_falham(tmp_path, monkeypatch):
    repo = tmp_path
    monkeypatch.chdir(repo)
    _git(repo, "init", "-q", "-b", "main")
    _git(repo, "config", "user.email", "t@t")
    _git(repo, "config", "user.name", "t")
    (repo / ".kaizen").mkdir()
    (repo / ".kaizen" / "protegidos.txt").write_text("AGENTS.md\n", encoding="utf-8")
    _git(repo, "add", ".")
    _git(repo, "commit", "-qm", "base")
    (repo / "AGENTS.md").write_text("novo\n", encoding="utf-8")
    _git(repo, "add", ".")
    _git(repo, "commit", "-qm", "cria")
    assert pg.alterados("HEAD~1", "HEAD") == []
    (repo / "AGENTS.md").write_text("mudou\n", encoding="utf-8")
    _git(repo, "add", ".")
    _git(repo, "commit", "-qm", "muda")
    assert pg.alterados("HEAD~1", "HEAD") == ["AGENTS.md"]
    (repo / "AGENTS.md").unlink()
    _git(repo, "add", ".")
    _git(repo, "commit", "-qm", "remove")
    assert pg.alterados("HEAD~1", "HEAD") == ["AGENTS.md"]


def _protected_repo(repo: Path) -> None:
    _git(repo, "init", "-q", "-b", "main")
    _git(repo, "config", "user.email", "t@t")
    _git(repo, "config", "user.name", "t")
    (repo / ".kaizen" / "rules").mkdir(parents=True)
    (repo / ".kaizen" / "rules" / "a.yml").write_text("id: a\n", encoding="utf-8")
    (repo / ".kaizen" / "protegidos.txt").write_text(
        ".kaizen/rules/*\n.kaizen/protegidos.txt\n", encoding="utf-8")
    _git(repo, "add", ".")
    _git(repo, "commit", "-qm", "base")


def _commit_all(repo: Path, message: str) -> None:
    _git(repo, "add", "-A")
    _git(repo, "commit", "-qm", message)


@pytest.mark.parametrize("change", ["edit", "delete", "move", "unlist"])
def test_rule_changes_need_the_trailer(tmp_path, monkeypatch, change):
    monkeypatch.chdir(tmp_path)
    _protected_repo(tmp_path)
    rule = tmp_path / ".kaizen" / "rules" / "a.yml"
    if change == "edit":
        rule.write_text("id: b\n", encoding="utf-8")
    elif change == "delete":
        rule.unlink()
    elif change == "move":
        rule.rename(tmp_path / "a.yml")
    else:
        (tmp_path / ".kaizen" / "protegidos.txt").write_text("", encoding="utf-8")
    _commit_all(tmp_path, "change")
    assert pg.main(["pg", "HEAD~1", "HEAD"]) == 1
    _git(tmp_path, "commit", "--allow-empty", "-qm", "ok\n\nProtected-Files: ok")
    assert pg.main(["pg", "HEAD~2", "HEAD"]) == 0
