# Backup and future maintenance

Repository: https://github.com/samsusan936602-pixel/classwell-supply-storefront (private)

The 2026-10-12 backup captures the local project including previously uncommitted changes. The GitHub Release `backup-2026-10-12` also contains local project data, crawler databases/media, reports, browser captures and previous deployment archives that are not normally tracked by Git. Dependencies and rebuildable caches are excluded. Credentials are excluded.

Production information found in the deployment configuration:

- Website: https://adronlaveno.com
- Project: `/opt/adronlaveno/current`
- Environment file: `/etc/adronlaveno.env`
- Service: `adronlaveno`
- Service account: `adronlaveno`

This is a backup of the local project. It does not assert that local files match every current production file or back up server-only order/payment data.

For changes through GitHub, clone this repository, check out the backup commit/tag, install dependencies with `npm ci`, and use the existing deployment procedure after validation. Pushing to GitHub alone is not evidence of deployment.

For changes directly on the server, take a server-side backup of the current project and environment first. Afterwards, synchronize source changes back to GitHub so the two copies do not diverge. Keep production environment secrets outside the repository.

SSH keys remain in `C:\Users\app\.ssh`. The local SSH askpass helper remains under `D:\codex-project\web11\.local-retained\deployment`. The server address, login and exact key association have not been verified by this backup task; do not guess them from unrelated key filenames.

To restore auxiliary data, download the release archive, check its SHA-256 against the release checksum file, and extract it into the restored project. `backup-manifest.json` records the size and SHA-256 of each included file.
