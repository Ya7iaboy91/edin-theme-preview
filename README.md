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

## The faculty (dean) profile

It is not a separate folder. The dean profile is part of the same app in `site/`, reached at
`#/dean/...` (for example `#/dean/4` for Load distribution), so there is no
`site/faculty-demo/` URL and nothing extra to publish.

It is the database-connected build, not the sample one: it reads and writes the `preview`
schema, and it needs a signed-in staff account. Sign-in is required, and the accounts are real
rows in `preview.college_staff`, so there is no "any password" demo mode.

To rebuild it, from the source repo `Ya7iaboy91/student-dashboard`:

```
VITE_PREVIEW=1 VITE_BASE=/edin-theme-preview/ npm run build
```

Then publish the build into `site/` as described above. `scripts/publish-preview.sh` in the source
repo does the copy, the asset prefixing and the schema-permission probe in one step.
