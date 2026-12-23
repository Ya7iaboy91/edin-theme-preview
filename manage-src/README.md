# Manage screen (Courses / Staff / Terms)

The college Manage screen for the EDIN preview dashboard: a small React app that mounts
over the published bundle whenever the app is on `#/dean/6`.

- Reads and writes the `preview` schema through its RPCs, with the session token the app
  keeps in `sessionStorage['edin-session-v1']`, sent as `x-preview-token`.
- Hides the old Manage panels and the year strip with CSS under `main.manage-open`, and
  re-mounts if the app re-renders over it.
- Build: `npm install && npm run build`, then copy `dist/manage.js` and `dist/style.css`
  to `site/manage/manage.js` and `site/manage/manage.css`.
