# Deploy a local POSnic fix on Ubuntu

This guide covers the official Ubuntu server installation. The examples assume the app lives in `/opt/posnic`, the systemd service is named `posnic`, and MongoDB uses the local `Posnic` database on port `27017`. Substitute your actual values if you customized the installation. For this example, the invoice fix is in the local Windows commit `2c74db01`, and `eddf9beb` also includes follow-up documentation and a Linux script permission fix.

## 1. Check the Ubuntu server

Open an SSH session and run:

```bash
systemctl show posnic -p WorkingDirectory -p User
cd /opt/posnic
git rev-parse HEAD
git status --short
```

Write down the commit shown by `git rev-parse`. Use the app directory and service account from the first command. Run Git and npm as the checkout's owner. If Git reports changes, save and review them before switching branches. Leave the server's `api/.env` in place.

## 2. Save and transfer the fix

If you are preparing a future fix, run its relevant tests on a separate development checkout. Use `git add -- <reviewed-files>` with the actual paths, review `git diff --cached`, and save the changes with `git commit -m "Describe the fix"`. The invoice example already has commits.

A **Git bundle** is a file containing commits that you can copy over SSH. It works without a GitHub push. The following example transfers the commits from after `09f5a63e` through `eddf9beb`. That range also includes Checkout and build-tooling changes. Review the range before using it. For an invoice-only deployment, prepare and test a separate commit containing only that fix.

In the Windows VS Code PowerShell terminal, run these commands from your POSnic checkout. Replace `YOUR_USER@YOUR_SERVER` with your SSH login and hostname.

```powershell
git log --oneline 09f5a63e..eddf9beb
git branch deploy/invoice-fix eddf9beb
git bundle create "$env:TEMP\posnic-invoice-fix.bundle" deploy/invoice-fix ^09f5a63e
scp "$env:TEMP\posnic-invoice-fix.bundle" YOUR_USER@YOUR_SERVER:~/posnic-invoice-fix.bundle
```

For a future fix, use a fresh branch and bundle filename, the tested commit at the tip, and the intended base commit after `^`. A bundle created this way requires the server to already have the base commit.

On Ubuntu, import and inspect the bundle. The last command prints the commits that the server would receive.

```bash
cd /opt/posnic
git bundle verify "$HOME/posnic-invoice-fix.bundle" &&
git fetch "$HOME/posnic-invoice-fix.bundle" \
  refs/heads/deploy/invoice-fix:refs/heads/deploy/invoice-fix &&
git merge-base --is-ancestor HEAD deploy/invoice-fix &&
git log --oneline HEAD..deploy/invoice-fix
```

Continue only if all commands succeed and the listed changes are expected. If the server and patch have diverged, apply and test the fix against the server's version in a separate checkout first.

## 3. Back up the database

Pick a quiet window and let staff finish their sales. Check that `mongodump --version` works before taking the app offline. If your database name, port, or authentication differs, use the backup connection settings for your installation.

```bash
cd /opt/posnic
stamp=$(date +%Y%m%d-%H%M%S)
backup="$HOME/posnic-backups/Posnic-$stamp.gz"
rollback="backup/before-invoice-fix-$stamp"

umask 077
mkdir -p "$HOME/posnic-backups" &&
git branch "$rollback" HEAD &&
printf 'Rollback branch: %s\n' "$rollback" &&
sudo systemctl stop posnic &&
mongodump --host 127.0.0.1 --port 27017 --db Posnic \
  --archive="$backup" --gzip &&
test -s "$backup" &&
ls -lh "$backup"
```

Write down the printed rollback branch. If the backup fails after the service stops, run `sudo systemctl start posnic` and resolve the backup issue before deploying. Copy the successful backup to private storage outside the server. Practice restoring it to a separate test database to verify it.

## 4. Deploy and verify

After the backup succeeds, run these commands on Ubuntu. Each step runs only if the previous one succeeds.

```bash
cd /opt/posnic
git switch deploy/invoice-fix &&
npm --prefix api ci --omit=dev &&
npm --prefix frontend ci &&
npm --prefix frontend run build:assets &&
sudo systemctl start posnic &&
sudo systemctl is-active posnic

sudo journalctl -u posnic -n 50 --no-pager
```

Reload your browser. For the invoice fix, verify in a test shop:

- [ ] Save a Checkout draft and a direct invoice using both `box` and `pack`.
- [ ] Issue an invoice for one box and two packs when each pack equals two boxes. Stock should drop by five boxes.
- [ ] Record payment and confirm that stock stays the same. Also try **Record Payment** on a separate unissued draft.
- [ ] Use **Sales History → More → Create invoice from sale** and confirm the completed sale is linked without another stock deduction.

For a future fix, write down the exact action that used to fail and the result you expect to see after deployment.

## 5. Roll back the app code if needed

Replace the example backup branch below with the one printed in step 3.

```bash
cd /opt/posnic
sudo systemctl stop posnic &&
git switch backup/before-invoice-fix-YYYYMMDD-HHMMSS &&
npm --prefix api ci --omit=dev &&
npm --prefix frontend ci &&
npm --prefix frontend run build:assets &&
sudo systemctl start posnic
```

A code rollback keeps the database in its current state. Restoring the old database backup is a separate decision because it can discard sales recorded after that backup.

## 6. Keep the fix available for the next update

Keep the bundle and a note of the deployed commit in private storage. Rerunning the official installer switches the live checkout to the configured upstream branch and resets its files to the upstream version. It preserves the existing database and `api/.env`. If the upstream version still has the bug, the error can return.

Before the next update, check whether upstream already includes the fix. If it still needs your patch, apply and test the fix in a separate checkout based on the new version. Then repeat the backup and deployment steps. The old bundle preserves the commits for reference and recovery.

See the [self-hosting guide](SELF_HOSTING.md) and the [installer source](../scripts/install-server.sh) for the default configuration and update behavior.
