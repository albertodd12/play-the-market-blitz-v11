#!/usr/bin/env python3
"""Vendor MagicSVM test deps from static.crates.io.

Host egress to the crates.io sparse index stalls (0 bytes), while
static.crates.io downloads fine. This builds a local vendor dir from
tests-magicsvm-rs/Cargo.lock (cache first, static.crates.io second)
and writes a cargo source-replacement config so `cargo test --offline`
works. Vendor dir + config are gitignored build artifacts.
"""
import glob, json, os, re, subprocess, sys, tarfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOCK = os.path.join(ROOT, "tests-magicsvm-rs", "Cargo.lock")
VENDOR = os.path.join(ROOT, "vendor-test")
CACHE = {os.path.basename(p): p for p in glob.glob(os.path.expanduser("~/.cargo/registry/cache/*/*.crate"))}

lock = open(LOCK).read()
pkgs = re.findall(
    r'\[\[package\]\]\nname = "([^"]+)"\nversion = "([^"]+)"\nsource = "registry[^"]*"\nchecksum = "([^"]+)"',
    lock,
)
print(f"{len(pkgs)} registry packages")
os.makedirs(VENDOR, exist_ok=True)
names = {}
for name, version, checksum in pkgs:
    names.setdefault(name, []).append(version)
for name, version, checksum in pkgs:
    dirname = name if len(names[name]) == 1 else f"{name}-{version}"
    dest = os.path.join(VENDOR, dirname)
    if os.path.exists(os.path.join(dest, ".cargo-checksum.json")):
        continue
    crate = CACHE.get(f"{name}-{version}.crate")
    if not crate:
        crate = f"/tmp/crates/{name}-{version}.crate"
        os.makedirs("/tmp/crates", exist_ok=True)
        if not os.path.exists(crate):
            url = f"https://static.crates.io/crates/{name}/{name}-{version}.crate"
            subprocess.run(["curl", "-sfL", "-o", crate, url], check=True)
    os.makedirs(dest, exist_ok=True)
    with tarfile.open(crate, "r:gz") as tf:
        for member in tf.getmembers():
            parts = member.name.split("/", 1)
            if len(parts) < 2 or not parts[1]:
                continue
            member.name = parts[1]
            tf.extract(member, dest)
    with open(os.path.join(dest, ".cargo-checksum.json"), "w") as f:
        json.dump({"files": {}, "package": checksum}, f)
    print("vendored", name, version)

config_dir = os.path.join(ROOT, "tests-magicsvm-rs", ".cargo")
os.makedirs(config_dir, exist_ok=True)
with open(os.path.join(config_dir, "config.toml"), "w") as f:
    f.write(f'''[source.crates-io]
replace-with = "vendored-sources"

[source.vendored-sources]
directory = "{VENDOR}"
''')
print("config written", config_dir)
