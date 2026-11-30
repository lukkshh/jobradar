# JobRadar

JobRadar is a standalone Python application for collecting and organizing job
vacancies from Georgian employment websites. It is designed to support Georgian
and English vacancy data, broad job categories, and detailed IT role and
technology filters.

The project is intended to provide local vacancy storage and a Python
command-line interface, with support for scheduled collection and shared
PostgreSQL data.

## Running on Windows

Python 3.13 and `uv` are required. The website also requires Node.js and
`pnpm`. By default, JobRadar uses a local SQLite database at
`data/jobradar.db`.

From the project root, run:

```powershell
uv sync --python-preference only-system
uv run python -m jobradar --help
uv run python -m jobradar db upgrade
```

List and export vacancies:

```powershell
uv run python -m jobradar jobs list --source jobs_ge --category it --limit 20
uv run python -m jobradar jobs export --source jobs_ge --format json --output it-jobs.json
```

Fetch IT vacancies from Jobs.ge as JSON:

```powershell
uv run python -m jobradar scrape --source jobs-ge --category it --limit 10 --output it-jobs.json
```

To show the browser window while scraping:

```powershell
uv run python -m jobradar scrape --source jobs-ge --category it --limit 10 --headed
```

`scrape --source jobs-ge` writes results to a JSON file or the terminal. It
does not add vacancies to the database. `jobs list` and `jobs export` operate
on records already stored in the database. Use `db upgrade` to apply database
migrations.

## Running the local website

The website connects to JobRadar's local, read-only API. Open two terminals
and keep both processes running.

In the first terminal, from the project root, start the API:

```powershell
uv run python -m jobradar api
```

In the second terminal, install the web dependencies and start the website:

```powershell
Set-Location web
pnpm install --frozen-lockfile
pnpm dev
```

Open <http://127.0.0.1:3000>. The API listens at
<http://127.0.0.1:8765>. `web/.env.example` contains the default API URL; copy
it to `web/.env.local` if you need to change that URL.

To build and run the production website, run `pnpm build` and then `pnpm start`
from the `web` directory. The website and API are available only on this
computer and are not intended for public hosting.
