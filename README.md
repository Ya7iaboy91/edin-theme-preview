# edin-theme-preview

Retired. The dashboard is built and published from `Ya7iaboy91/student-dashboard`: source on main,
the build in GitHub Actions, and Pages serving what the build produced.

This repository now holds one thing: the redirect that sends an old link to the new address.

- Old: https://ya7iaboy91.github.io/edin-theme-preview/
- New: https://ya7iaboy91.github.io/student-dashboard/

`site/index.html` forwards the root, keeping the hash route so `#/dean/4?term=...` lands on the same
screen. `site/pref.html` forwards the Course Preferences form. Nothing else is published from here,
and no build output or source is committed.
