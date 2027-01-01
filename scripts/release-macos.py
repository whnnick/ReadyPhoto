"""Assemble public assets from a verified kit and pinned libvips review inputs."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from zipfile import ZipFile, ZIP_DEFLATED

kit, evidence, output = map(Path, sys.argv[1:])
version = json.loads(Path("package.json").read_text())["version"]
name = f"ReadyPhoto-{version}-macOS-arm64"
output.mkdir()
subprocess.run(["shasum", "-a", "256", "-c", "SHA256SUMS"], cwd=kit, check=True)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def add(archive, path, relative):
    if path.is_symlink() or not path.is_file():
        raise ValueError(path)
    archive.write(path, relative)


manifest = Path("scripts/libvips-sources.txt")
inputs = []
notices = [evidence / "THIRD-PARTY-NOTICES.md"]
for line in manifest.read_text().splitlines():
    sha, filename, url = line.split()
    item = evidence / filename
    if item.name != filename or digest(item) != sha:
        raise ValueError(filename)
    inputs.append(item)
    if ".tar." in filename:
        notices.append(evidence / (filename + ".notices"))
    if filename.endswith(".txt"):
        notices.append(item)

with ZipFile(output / (name + ".zip"), "x", ZIP_DEFLATED) as archive:
    for filename in ("ReadyPhoto-User.pkg", "connect-codex.command", "readyphotoctl",
                     "uninstall-user.sh", "README.md", "README.zh-CN.md", "SHA256SUMS"):
        add(archive, kit / filename, name + "/" + filename)
    for item in notices + [manifest]:
        add(archive, item, name + "/ThirdParty/" + item.name)
    for group, files in (("v1.0", ("LOCAL", "LOCAL-ACCEPTANCE")), ("v1.1", ("PRODUCT", "ACCEPTANCE")), ("v1.2", ("PRODUCT", "ACCEPTANCE")), ("v1.3", ("PRODUCT", "ACCEPTANCE"))):
        for doc in files:
            for suffix in (".md", ".zh-CN.md"):
                path = Path("docs/versions") / group / (doc + suffix)
                add(archive, path, name + "/" + path.as_posix())

with ZipFile(output / f"ReadyPhoto-{version}-libvips-sources.zip", "x") as archive:
    for item in inputs + [manifest]:
        add(archive, item, "libvips-sources/" + item.name)

assets = sorted(output.glob("*.zip"))
for asset in assets:
    with ZipFile(asset) as archive:
        if archive.testzip() is not None:
            raise ValueError(asset)
(output / "SHA256SUMS").write_text("".join(f"{digest(p)}  {p.name}\n" for p in assets))
