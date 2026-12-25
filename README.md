# Hotel Booking Frontend

React + Vite booking website for Grand Horizon Hotel. It calls the API through the relative path `/api`, so no backend address is built into the code.

Backend repository: `hotel-booking-backend`

## Run locally

Start the backend first, then:

```bash
npm ci
npm run dev      # http://localhost:5173
npm run build    # output in dist/
```

## Deployment

A push to `main` runs `.github/workflows/deploy.yml` on the self-hosted runner labelled `frontend`:

1. `npm ci` and `npm run build`
2. `rsync dist/` to `/var/www/hotel-booking`
3. Check that Nginx serves the site

Deploying the frontend does not rebuild or restart the backend.

## Runner setup

Prepare the VM first with `deploy/setup-vm.sh` from the backend repository. Then go to **Settings → Actions → Runners → New self-hosted runner** (Linux x64):

```bash
sudo -iu deploy
cd /opt/actions-runner/frontend
# download and extract using GitHub's commands, then:
./config.sh --url https://github.com/<OWNER>/hotel-booking-frontend \
  --token <REGISTRATION_TOKEN> --name frontend-runner --labels frontend --unattended
exit
cd /opt/actions-runner/frontend
sudo ./svc.sh install deploy && sudo ./svc.sh start
```

## Troubleshooting

| Problem | Check |
|---|---|
| Rooms do not load | `curl http://127.0.0.1/api/rooms` on the VM |
| Deploy permission denied | `/var/www/hotel-booking` is owned by `deploy` |
| Job stays queued | Runner is online with the `frontend` label |
