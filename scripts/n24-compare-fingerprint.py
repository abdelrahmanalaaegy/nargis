#!/usr/bin/env python3
"""Fail closed if isolated archive fingerprints differ from the reviewed source baseline."""
import json
import re
import sys
from pathlib import Path

SECTIONS = {'relations', 'columns', 'constraints', 'policies', 'routines',
            'triggers', 'indexes', 'public_taxonomy', 'migration_versions'}


def load(path):
    def unique(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError('duplicate JSON key')
            result[key] = value
        return result
    value = json.loads(Path(path).read_text(encoding='utf-8'), object_pairs_hook=unique)
    if not isinstance(value, dict) or set(value) != SECTIONS:
        raise ValueError('unexpected fingerprint sections')
    for entry in value.values():
        if (not isinstance(entry, dict) or set(entry) != {'entries', 'sha256'}
                or type(entry['entries']) is not int or entry['entries'] <= 0
                or not isinstance(entry['sha256'], str)
                or not re.fullmatch(r'[0-9a-f]{64}', entry['sha256'])):
            raise ValueError('invalid fingerprint entry')
    return value


def compare(expected, actual):
    return sorted(key for key in SECTIONS if expected[key] != actual[key])


def main(args):
    if len(args) != 2:
        print('BLOCKED: expected two fingerprint files')
        return 2
    try:
        changed = compare(load(args[0]), load(args[1]))
    except (ValueError, OSError, UnicodeError):
        print('BLOCKED: missing or invalid fingerprint evidence')
        return 2
    if changed:
        print('BLOCKED: fingerprint mismatch in ' + ', '.join(changed))
        return 2
    print('PASS: all nine source/restore fingerprint sections match')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
