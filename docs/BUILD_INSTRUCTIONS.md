# Build POSnic from VS Code

## One-time setup

Use Git, VS Code, and Node.js 22 with npm 10. The minimum Node version is
22.12.0 (see [.nvmrc](../.nvmrc)). The Windows verification used Node
22.23.5 and npm 10.9.9. Use an x64 Node installation for x64 Windows
and Ubuntu builds. The first setup needs access to the npm registry and
the Electron, Electron Builder, and MongoDB download servers.

- **Windows**. Install Node with its PATH option, or add the directory
  containing your portable `node.exe` and `npm.cmd` to your Windows user
  Path once in **Edit environment variables for your account**. Completely
  exit VS Code and launch it again from the Start menu or a fresh shell.
  In the integrated PowerShell terminal run `Get-Command node,npm.cmd`,
  `node --version` and `npm.cmd --version`. If several installations
  appear, correct their order in PATH. Use `npm.cmd` in PowerShell if
  execution policy blocks `npm.ps1`, as the Windows tasks already do.
- **Ubuntu**. Open a checkout on the x64 Ubuntu 22.04 build host, or open
  it through VS Code Remote with the Linux tools available on that host.
  Check `command -v node npm`, `node --version` and `npm --version`.
  Install curl and tar if missing. Use a checkout on the Linux filesystem
  and install its dependencies there.

From the repository root, run `npm run setup:build` or choose
**Tasks: Run Task**, then **POSnic: Install build dependencies**. This runs
`npm ci` in the root, API, and frontend, in that order. It replaces their
generated dependency trees using the checked-in lockfiles. Repeat it
after changing branches when a dependency manifest or lockfile changes.
For a single project, use `npm ci`, `npm --prefix api ci` or
`npm --prefix frontend ci` as appropriate.

Use `npm start` for the desktop app or `npm run dev` for the local web
development server. The web command builds the frontend assets and starts
the development API. It uses the existing local configuration or creates
development configuration on first run.

## Windows x64

Install the Microsoft Visual C++ 2015–2022 Redistributable (x64) on the
build machine. From the repository root, use PowerShell:

```powershell
.\src\download-mongodb.bat
npm.cmd run check:runtime-deps
npm.cmd run build
```

Run the download command on initial setup if `mongodb/bin/mongod.exe`
is missing. The build uses the binary already present in that directory
and copies the required VC runtime DLLs next to it. Check its version with
`.\mongodb\bin\mongod.exe --version` when reproducing a build. The
download helper pins the MongoDB version for a fresh setup.
Use **Tasks: Run Build Task**, then **POSnic: Build Windows installers**
for subsequent builds. Expected outputs are
`dist/Posnic-<version>-windows-x64-installer.exe` and
`dist/Posnic-<version>-windows-x64-portable.exe`. The unpacked app is in
`dist/win-unpacked`. Ordinary local builds use unsigned artifacts unless
signing has been configured.

## Ubuntu x64

From the Linux checkout:

```bash
npm run setup:build
bash scripts/prepare-linux-mongodb.sh
npm run check:runtime-deps
npm run build:linux:desktop
```

The MongoDB helper stages the pinned Ubuntu 22.04 build of `mongod`
in a temporary directory and installs it into `mongodb/bin`.
Choose **POSnic: Build Ubuntu packages** for subsequent builds. The
desktop targets are Debian and AppImage. Look for `dist/posnic_*_amd64.deb`
and `dist/Posnic-*-linux-x86_64.AppImage`, plus the unpacked app under
`dist/linux-unpacked`. Use `npm run build:linux` for all configured Linux
targets, including Snap, with its build tooling installed. Verify both
desktop outputs on the intended Ubuntu host,
including first-run database startup and extraction of the API modules.

## Checks and troubleshooting

```text
npm run prepare:frontend
npm test
npm --prefix api run test:local
npm run check:runtime-deps
npm run check:modules
npm run check:declared-deps
npm run check:attribution
```

- The API suite starts a local test database. Run it with the bundled
  MongoDB binary available and no unrelated service on its test port.
- A missing module or a stale lockfile calls for checking the Node and npm
  versions and rerunning the locked setup for the affected project.
- The API dependency check recognizes two specific Sharp 0.35.5 diagnostics
  from npm's traversal of the linked desktop package. It independently
  validates the desktop production tree and verifies the affected dependency
  belongs solely to development.
- If Electron Builder fails with a cache or extraction error, close any
  running unpacked app, check disk space and the reported download error,
  then rerun. `npm run clean:build` explicitly removes generated `dist`
  and `builds/api-runtime` directories. It is optional.
- Public builds expect `builds/sync-agent` to be absent or contain its
  placeholder only. Move stale private files outside the checkout. Cloud
  activation obtains the signed agent separately.
- Inspect the unpacked app, installer contents, and nested API module
  archive before any distribution. The build commands above publish nothing.

The unpacked application contains `resources/app.asar`, the built
frontend, the bundled MongoDB server, and `resources/api/node_modules.zip`.
Electron extracts the API archive into the application profile on first
launch. Keep the companion `node_modules.zip.id` with the archive so later
launches can reuse the extracted runtime. Verify startup and setup in a
fresh test profile before distributing.

## Corresponding source for a branded release

Prepare a ZIP of the exact POS source tree used for the binary, including the
branding inputs, package lockfiles, installer scripts and this build guide.
Exclude local data, credentials, generated output and separate private cloud
components. Keep the audited archive outside the frontend and installer.

Offer the exact ZIP alongside the installer download at no extra charge.
A QR code can point to the same stable URL. Keep it available for recipients
of that build. For a network-served deployment, prominently offer the
matching source to users of that deployment. See the third-party notices for
the separate component source locations.
