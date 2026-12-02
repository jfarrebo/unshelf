# Unshelf

**Plataforma web per compartir llibres entre particulars.** Unshelf permet deixar en préstec i regalar llibres a persones de la mateixa zona, de manera gratuïta i amb entrega en mà.

## Tecnologies

| Capa          | Tecnologia                                                              |
| ------------- | ----------------------------------------------------------------------- |
| Front-end     | Angular (SPA), TypeScript, SCSS                                         |
| Back-end      | Laravel (API REST), PHP 8.4, Laravel Sanctum (autenticació per _token_) |
| Base de dades | MySQL 8.4                                                               |
| Entorn        | Docker i Docker Compose (PHP-FPM, Nginx, MySQL, Adminer, Node)          |

## Estructura del repositori

```
.
├── backend/              API REST (Laravel)
├── frontend/             Aplicació web (Angular)
├── docker/
│   ├── php/Dockerfile    Imatge PHP 8.4 amb Composer i les extensions necessàries
│   └── nginx/            Configuració del servidor web
├── docs/                 Col·lecció de Postman
├── docker-compose.yml    Definició dels serveis
└── .env.example          Variables de Docker Compose
```

---

## Instal·lació (Windows)

### Requisits

- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- Git
- Powershell o CMD

### Passos

**1. Clonar el repositori i crear els fitxers de configuració**

```powershell
git clone https://github.com/jfarrebo/unshelf.git
cd unshelf
copy .env.example .env
copy backend\.env.example backend\.env
```

**2. Configurar el back-end**

Al `backend\.env` hi ha d'haver les linies:

```
APP_URL=http://localhost:8000

DB_CONNECTION=mysql
DB_HOST=db
DB_PORT=3306
DB_DATABASE=unshelf
DB_USERNAME=unshelf
DB_PASSWORD=secret

FRONTEND_URL=http://localhost:4200
ADMIN_EMAIL=admin@unshelf.cat
ADMIN_PASSWORD=secret
```

**3. Construir i aixecar els contenidors**

```powershell
docker compose build
docker compose up -d db adminer
```

**4. Instal·lar el back-end**

```powershell
docker compose run --rm app composer install
docker compose up -d app web
docker compose exec app php artisan key:generate
docker compose exec app php artisan migrate --seed
```

**5. Aixecar el front-end**

```powershell
docker compose up -d frontend
```

### Adreces

| Servei                  | URL                                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------- |
| Aplicació (Angular)     | http://localhost:4200                                                                          |
| API (Laravel)           | http://localhost:8000/api                                                                      |
| Adminer (base de dades) | http://localhost:8080 · servidor `db` · usuari `unshelf` · contrasenya `secret` · BD `unshelf` |

### Usuaris de prova

Només en local (el seeder no els crea a producció):

| Rol           | Correu               | Contrasenya                               |
| ------------- | -------------------- | ----------------------------------------- |
| Administrador | `admin@unshelf.test` | la d'`ADMIN_PASSWORD` del `backend/.env`  |
| Usuari        | `test@unshelf.test`  | `password` (Arnau Vidal)                  |
| Usuària       | `marta@unshelf.test` | `contrasenya123` (catàleg de demostració) |

---

## Desplegament (producció)

A producció, un sol servidor fa servir `docker-compose.prod.yml` amb tres contenidors:

- **web** (Nginx, port 80): el front-end compilat, `/api` cap a Laravel i `/storage` per a les fotos pujades;
- **app** (PHP-FPM): Laravel amb el codi dins la imatge; en arrencar, espera la base de dades, aplica les migracions i desa en caché la configuració, les rutes i les vistes;
- **db** (MySQL): sense cap port obert; les dades i les fotos, en volums de Docker.

El front-end crida l'API amb un camí relatiu (`/api`) i les fotos tenen URL relatives (`/storage/...`): l'aplicació funciona encara que la IP del servidor canviï.

### Passos

1. Copia `backend/.env.production.example` a `backend/.env.production` i omple els valors marcats amb «CANVIA»:
   - `APP_KEY`: `docker compose exec app php artisan key:generate --show` (amb l'entorn de desenvolupament);
   - `DB_PASSWORD` i `ADMIN_PASSWORD`: contrasenyes llargues i noves (la d'administració, de 12 caràcters com a mínim).
     Aquest fitxer no es puja mai al repositori.

2. Construeix les imatges d'una en una i arrenca:

   ```powershell
   docker compose -f docker-compose.prod.yml --env-file backend/.env.production build web
   docker compose -f docker-compose.prod.yml --env-file backend/.env.production build app
   docker compose -f docker-compose.prod.yml --env-file backend/.env.production up -d
   ```

   La imatge `web` compila Angular durant la construcció (`npm ci` i `ng build`). S'ha comprovat que compila amb 768 MB de memòria i sense swap, però és millor no construir les dues imatges alhora en un servidor petit (`up --build` les construeix en paral·lel). Si no hi ha prou memòria, es pot afegir un fitxer d'intercanvi (swap) al servidor o construir les imatges en un altre ordinador i portar-les-hi amb `docker save` i `docker load`.

3. Només la primera vegada, crea els gèneres i el compte d'administració:

   ```powershell
   docker compose -f docker-compose.prod.yml --env-file backend/.env.production exec app php artisan db:seed --force
   ```

   A producció no es crea l'usuari de proves ni el catàleg de demostració.

   **Catàleg de demostració (opcional, només si es vol):** carrega usuaris, llibres amb portada, exemplars i una sol·licitud. Abans, posa una `DEMO_PASSWORD` de 12 caràcters o més a `backend/.env.production` (és la contrasenya dels usuaris de demostració). No s'executa mai sol en arrencar:

   ```powershell
   docker compose -f docker-compose.prod.yml --env-file backend/.env.production exec app php artisan db:seed --class=DemoCatalogSeeder --force
   ```

   Usuaris: `marta@unshelf.test`, `jordi@unshelf.test`, `laia@unshelf.test`, `pau@unshelf.test` i `test@unshelf.test`, tots amb la `DEMO_PASSWORD`. Les portades són pròpies, generades per codi (`node scripts/demo-covers/generate.mjs`).

4. Per actualitzar després d'un canvi al codi, torna a executar el pas 2. Les migracions noves s'apliquen soles en arrencar.

## Registres: `docker compose -f docker-compose.prod.yml --env-file backend/.env.production logs app web`.

## API

Totes les rutes tenen el prefix `/api` i responen en JSON. Les rutes protegides necessiten la capçalera `Authorization: Bearer <token>`.

| Mètode | Ruta              | Accés         | Descripció                            |
| ------ | ----------------- | ------------- | ------------------------------------- |
| POST   | `/api/register`   | Públic        | Crea un compte i retorna el _token_   |
| POST   | `/api/login`      | Públic        | Inicia la sessió i retorna el _token_ |
| POST   | `/api/logout`     | Usuari        | Tanca la sessió (revoca el _token_)   |
| GET    | `/api/me`         | Usuari        | Dades de l'usuari actual              |
| PUT    | `/api/me`         | Usuari        | Edita el perfil                       |
| GET    | `/api/admin/ping` | Administrador | Comprovació del control de rols       |

### Proves

La col·lecció de Postman amb totes les peticions és a `docs/Unshelf.postman_collection.json`. La variable `base_url` apunta a `http://localhost:8000/api` i el _token_ es desa automàticament en fer el registre o l'inici de sessió.

---

## Llicència

MIT
