#!/usr/bin/env python3
"""Select and verify a completed private N22 archive. No database or network access."""
import hashlib
import os
import re
import stat
from pathlib import Path


def private_regular(path):
    info = path.lstat()
    return stat.S_ISREG(info.st_mode) and info.st_uid == os.getuid() and not (info.st_mode & 0o022) and info.st_size > 0


def select_backup(home):
    completed = []
    for directory in home.glob('nargis-hosted-backup.*'):
        info = directory.lstat()
        if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
            continue
        files = [directory / name for name in ('database.dump', 'SHA256SUMS', 'archive-list.txt')]
        if not all(p.exists() or p.is_symlink() for p in files):
            continue
        # A complete-looking but invalid archive must fail rather than silently use an older dump.
        completed.append((files[1].lstat().st_mtime_ns, directory, files))
    if not completed:
        raise ValueError('no completed private backup archive')
    _, directory, files = max(completed, key=lambda item: (item[0], str(item[1])))
    if not all(private_regular(p) for p in files):
        raise ValueError('archive files must be nonempty regular files owned by the current user and not writable by others')
    archive, manifest, _ = files
    if manifest.stat().st_size > 256:
        raise ValueError('unexpected checksum manifest size')
    match = re.fullmatch(r'([0-9a-f]{64}) [ *]database\.dump\n?', manifest.read_text(encoding='ascii'))
    if not match:
        raise ValueError('unexpected checksum manifest format')
    digest = hashlib.sha256()
    with archive.open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(block)
    if digest.hexdigest() != match.group(1):
        raise ValueError('database archive checksum mismatch')
    return directory


if __name__ == '__main__':
    try:
        print(select_backup(Path.home().resolve()))
    except (ValueError, OSError, UnicodeError):
        raise SystemExit('BLOCKED: no verifiable completed private archive; inspect backup files locally. No database changes.')
