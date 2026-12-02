#!/bin/sh
# Arrencada de Laravel a producció: espera la base de dades, aplica les migracions i desa en caché
# la configuració, les rutes i les vistes. Després arrenca PHP-FPM.
set -e

echo "Unshelf: esperant la base de dades…"
tries=0
until php -r 'new PDO("mysql:host=".getenv("DB_HOST").";port=".(getenv("DB_PORT") ?: 3306), getenv("DB_USERNAME"), getenv("DB_PASSWORD"));' 2>/dev/null; do
  tries=$((tries + 1))
  if [ "$tries" -ge 30 ]; then
    echo "Unshelf: no es pot connectar a la base de dades." >&2
    exit 1
  fi
  sleep 2
done

php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan migrate --force

echo "Unshelf: a punt."
exec "$@"
