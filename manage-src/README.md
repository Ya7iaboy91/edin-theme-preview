# Manage screen (Courses / Staff / Terms)

The college Manage screen for the EDIN preview dashboard: a small React app that mounts
over the published bundle whenever the app is on `#/dean/6`.

- Reads and writes the `preview` schema through its RPCs, with the session token the app
  keeps in `sessionStorage['edin-session-v1']`, sent as `x-preview-token`.
- Hides the old Manage panels and the year strip with CSS under `main.manage-open`, and
  re-mounts if the app re-renders over it.

**This is legacy and it is not published.** The Manage screen now ships inside the app bundle
itself (the faculty layer in `src/dean.tsx` of the source repo `Ya7iaboy91/student-dashboard`), so
the app no longer loads an external manage script. There is no `site/manage/` folder in this repo,
and `site/manage/manage.js` 404s. The code here is kept for reference only; its build output is not
copied anywhere.
