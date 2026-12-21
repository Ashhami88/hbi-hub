# Deploying HBI Hub to the Hostinger VPS

Run these **on the VPS** (Hostinger panel > VPS > Browser terminal, or SSH).

## 1. Check what is already running (don't skip)
```
docker ps --format '{{.Names}}  {{.Ports}}'
ss -ltnp | grep -E ':80 |:443 '
```
Your VPS already serves the Command Center over HTTPS, so something (often Traefik or Caddy) owns ports 80/443. Send the output of both commands to Claude so the next step matches it.

## 2. Get the code
```
cd ~ && git clone https://github.com/Ashhami88/hbi-hub.git && cd hbi-hub
```
(The repo is private: when asked, use your GitHub username and a personal access token as the password.)

## 3. Secrets
```
cp .env.example .env
sed -i "s/change-me-to-a-long-random-string/$(openssl rand -hex 32)/" .env
```
`.env` is never committed.

## 4. Start it
```
docker compose up -d --build
curl -I http://127.0.0.1:3100/login
```
You should see `HTTP/1.1 200 OK`. The app is now running on the VPS at port 3100. Step 5 (HTTPS web address) depends on the output from step 1.

## Public address (Traefik)
The compose file carries Traefik labels for `https://hub.srv1496218.hstgr.cloud` (same pattern as hbi-chat). Run `docker compose up -d` after pulling to apply.

## Update later
```
cd ~/hbi-hub && git pull && docker compose up -d --build
```
