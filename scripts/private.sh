#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
env_file=.private/config.env
users=.private/users.htpasswd

# Keep development settings and credentials from overriding this room.
unset DJANGO_SECRET_KEY POSTGRES_PASSWORD POSTGRES_USER POSTGRES_DB APP_ORIGINS WEB_PORT HSTS_SUBDOMAINS HSTS_PRELOAD
compose() {
    docker compose -p anonymous-space-private --env-file "$env_file" \
        -f docker-compose.yml -f compose.private.yml "$@"
}

invite() {
    local password hash
    password=$(openssl rand -hex 16)
    hash=$(printf '%s\n' "$password" | openssl passwd -6 -stdin)
    printf 'guest:%s\n' "$hash" > "$users.tmp"
    # Nginx workers need to read only the hash mounted into the container.
    chmod 644 "$users.tmp"
    mv -f "$users.tmp" "$users"
    printf 'User: guest\nPassword (shown once): %s\n' "$password"
}

case "${1:-}" in
    init)
        if [[ ! ${2:-} =~ ^https://[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:[0-9]{1,5})?$ ]]; then
            echo 'Specify one HTTPS VPN origin without a trailing slash.' >&2
            exit 1
        fi
        if [[ -e $env_file || -e $users ]]; then
            echo 'Already initialized. Use rotate to replace the invitation.' >&2
            exit 1
        fi
        mkdir -p .private
        key=$(openssl rand -hex 48)
        db_password=$(openssl rand -hex 32)
        printf 'APP_ORIGINS=%s\nDJANGO_SECRET_KEY=%s\nPOSTGRES_PASSWORD=%s\n' \
            "$2" "$key" "$db_password" > "$env_file"
        invite
        ;;
    up)
        [[ -s $users && -s $env_file ]] || { echo 'Run init first.' >&2; exit 1; }
        compose up --build -d --wait
        compose exec -T backend python manage.py migrate --noinput
        ;;
    wait) compose wait frontend ;;
    down) compose down ;;
    rotate)
        [[ -s $env_file ]] || { echo 'Run init first.' >&2; exit 1; }
        # End existing WebSockets and remount the new hash on the next up.
        compose down
        invite
        ;;
    *) echo "Usage: bash scripts/private.sh {init https://vpn-host|up|wait|down|rotate}" >&2; exit 1 ;;
esac
