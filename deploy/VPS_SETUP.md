# WireBoard Pro — Hostinger VPS & GitHub CI/CD Setup

**Target VPS:** `31.97.228.29` (`srv933557.hstgr.cloud`, Debian GNU/Linux 12 Bookworm)  
**App URL:** `http://31.97.228.29:9094`  
**GitHub Repo:** `https://github.com/vinaykummar707/wireboard-pro.git` (`main` branch)

---

## 1. Add GitHub Actions Secrets

In **GitHub → `vinaykummar707/wireboard-pro` → Settings → Secrets and variables → Actions → Repository secrets**, add:

| Secret Name | Value |
|---|---|
| `VPS_HOST` | `31.97.228.29` |
| `VPS_USER` | `root` |
| `VPS_PORT` | `22` |
| `VPS_PASSWORD` | Your VPS root password *(never commit to repo)* |

*(Optional)* For stronger long-term security, generate an ED25519 deploy key on the VPS, store the private key in `VPS_SSH_KEY`, remove `VPS_PASSWORD`, and rotate your root password (`passwd root`).

---

## 2. What GitHub Actions Automates on Push to `main`

1. Runs `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm build`, and `pnpm test:e2e`.
2. Connects to `31.97.228.29:22` using `VPS_SSH_KEY` (if set) or `VPS_PASSWORD`.
3. `rsync`s `dist/` to `/var/www/wireboard-pro/` and `deploy/nginx-wireboard-pro.conf` to `/etc/nginx/sites-available/wireboard-pro`.
4. Symlinks the site in `/etc/nginx/sites-enabled/wireboard-pro`, runs `nginx -t && systemctl reload nginx`, and verifies `http://127.0.0.1:9094`.

*(Note: Make sure port `9094` is allowed in Hostinger's external VPS Firewall in hPanel if external browser requests time out.)*
