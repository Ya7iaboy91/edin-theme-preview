# edin-theme-preview

Preview only. This is the EDIN student dashboard theme build that used to be
deployed as the Vercel project `edin-theme-preview`, now published on GitHub
Pages by the workflow in `.github/workflows/pages.yml`.

- Preview: https://ya7iaboy91.github.io/edin-theme-preview/
- Production is not here. It stays on Vercel: https://edin-upei-student-dashboard.vercel.app/
  Nothing in this repo is used to build or deploy production.

`site/` holds the built static files exactly as the Vercel preview served them,
with one change: asset URLs are prefixed with `/edin-theme-preview/` so they
resolve under the Pages project path.

To publish a new preview build: replace the contents of `site/` with the new
build, commit, push to `main`. The workflow publishes it. No Vercel deploy, so
Vercel's deploy limits do not apply.

## `site/faculty-demo/`

The faculty (dean) profile demo, built from `student-dashboard` with `VITE_SAMPLE=1` and
`VITE_BASE=/edin-theme-preview/faculty-demo/`. It is a separate folder on purpose: the root of this
project keeps serving the database-connected build, and nothing here changes it.

- Preview: https://ya7iaboy91.github.io/edin-theme-preview/faculty-demo/
- Demo sign-in: the email decides the role and any password is accepted. The accounts are listed on
  the sign-in screen (dean, doctor, teaching assistant, student).
