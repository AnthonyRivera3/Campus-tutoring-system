"""CampusConnect backend-only password reset integration helper.

Run from the repo root after placing this file there:
    py install_backend_changes.py --check
    py install_backend_changes.py --apply

Patches only backend/server.js, backend/routes/auth.js, backend/middleware/auth.js.
Never replaces whole teammate files; aborts if expected snippets differ.
"""

from pathlib import Path
import difflib
import sys

ROOT = Path(__file__).resolve().parent


def replace_once(source, old, new, name):
    if new in source:
        return source  # patch already present
    occurrences = source.count(old)
    if occurrences != 1:
        raise ValueError(
            f"{name}: expected one exact original fragment, found {occurrences}. "
            "No files modified. Review the current file before manual integration."
        )
    return source.replace(old, new, 1)


def get_changes():
    changes = {}

    server_path = ROOT / 'backend/server.js'
    server = server_path.read_text(encoding='utf-8')
    server = replace_once(
        server,
        "const authRoutes = require('./routes/auth')",
        "const authRoutes = require('./routes/auth')\nconst passwordResetRoutes = require('./routes/passwordReset')",
        'server.js router import',
    )
    server = replace_once(
        server,
        "app.use('/api/auth', authRoutes)",
        "app.use('/api/auth', authRoutes)\napp.use('/api/auth/password-reset', passwordResetRoutes)",
        'server.js router mount',
    )
    changes[server_path] = server

    auth_path = ROOT / 'backend/routes/auth.js'
    auth = auth_path.read_text(encoding='utf-8')
    auth = replace_once(
        auth,
        'SELECT id, username, email, password_hash, role\n       FROM users',
        'SELECT id, username, email, password_hash, role, token_version\n       FROM users',
        'auth.js login SELECT',
    )
    auth = replace_once(
        auth,
        '{ userId: user.id },',
        '{ userId: user.id, tokenVersion: user.token_version },',
        'auth.js JWT contents',
    )
    changes[auth_path] = auth

    middleware_path = ROOT / 'backend/middleware/auth.js'
    middleware = middleware_path.read_text(encoding='utf-8')
    middleware = replace_once(
        middleware,
        "'SELECT id, role FROM users WHERE id = $1'",
        "'SELECT id, role, token_version FROM users WHERE id = $1'",
        'auth middleware token version SELECT',
    )
    middleware = replace_once(
        middleware,
        '      if (role && user.role !== role) {',
        """      // Password resets increment this value, revoking older JWTs.
      // Legacy JWTs issued before the feature was added have version 0.
      if ((decoded.tokenVersion ?? 0) !== user.token_version) {
        return res.status(401).json({ message: 'Your session is no longer valid. Please sign in again.' })
      }

      if (role && user.role !== role) {""",
        'auth middleware JWT revocation check',
    )
    changes[middleware_path] = middleware
    return changes


def main():
    if len(sys.argv) != 2 or sys.argv[1] not in ('--check', '--apply'):
        sys.exit('Usage: py install_backend_changes.py --check | --apply')
    try:
        changes = get_changes()
    except (OSError, ValueError) as err:
        sys.exit(f'No files changed: {err}')

    modified = []
    for path, proposed in changes.items():
        original = path.read_text(encoding='utf-8')
        if proposed == original:
            print(f'Unchanged: {path.relative_to(ROOT)}')
            continue
        modified.append((path, proposed))
        print(f'\n--- {path.relative_to(ROOT)} ---')
        print(''.join(difflib.unified_diff(
            original.splitlines(keepends=True),
            proposed.splitlines(keepends=True),
            fromfile='current',
            tofile='proposed',
        )))

    if sys.argv[1] == '--check':
        print(f'\nPreview only: {len(modified)} file(s) would change. Nothing written.')
        return

    for path, proposed in modified:
        path.write_text(proposed, encoding='utf-8')
    print(f'\nUpdated {len(modified)} existing backend file(s). Review git diff before committing.')


if __name__ == '__main__':
    main()
