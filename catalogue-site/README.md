# LOS Solutions catalogue

Static HTML, CSS and JavaScript. The catalogue is separate from the POS application, and the Pi serves only the files in `public/`.

## Project layout

```text
~/projects/los-solutions/             # Editable copy on the Pi
├── public/                          # Everything NGINX serves
│   ├── index.html                   # Product cards and homepage
│   ├── contact/index.html           # Contact and RFQ page
│   ├── contact-config.js            # Public inquiry inbox
│   ├── contact.js
│   ├── site.css
│   └── images/                      # Five supplied photos, optimized as WebP
└── deploy/los-solutions.nginx.conf

/var/www/los-solutions/               # Published copy of public/
/etc/nginx/sites-available/los-solutions
/etc/nginx/sites-enabled/los-solutions
```

## Develop on the Pi

Copy this directory to the Pi. For example, run the following from this directory's parent on your workstation, replacing `pi-user` and `pi-host` with your actual SSH user and host.

```sh
ssh pi-user@pi-host "mkdir -p ~/projects/los-solutions"
scp -r catalogue-site/public catalogue-site/deploy catalogue-site/README.md pi-user@pi-host:~/projects/los-solutions/
```

On Raspberry Pi OS, install the local tools and start the preview.

```sh
sudo apt update
sudo apt install nginx rsync python3
cd ~/projects/los-solutions
python3 -m http.server 8000 --bind 127.0.0.1 --directory public
```

From your workstation, open a second terminal and forward the development port over SSH. Visit [the local preview](http://127.0.0.1:8000/) while both commands are running. Edit the Pi copy over SSH and refresh the browser. The live site uses a separate directory.

```sh
ssh -N -L 8000:127.0.0.1:8000 pi-user@pi-host
```

## Before publishing

Set the receiving inbox in `public/contact-config.js`. Open one quote link and a general inquiry, send a test email from the draft, and confirm the message arrives. Visitors use their own mail app to send. The Pi does not store or submit inquiry data. The copy button gives visitors another way to use their preferred mail service.

Product descriptions are based on the photos. Confirm package contents and any hardware or software inclusions before sharing the site with customers. Package names and slugs are used in both `public/index.html` and the product options in `public/contact/index.html`.

## Serve the site with NGINX

Run on the Pi from `~/projects/los-solutions`. The NGINX example listens on port 8080 on loopback so the connector can reach it on the same Pi. Check the port is available first. If you change it, use the same port in the config, local check and tunnel route.

```sh
sudo install -d -m 0755 /var/www/los-solutions
sudo rsync -rt --chmod=Du=rwx,Dgo=rx,Fu=rw,Fgo=r public/ /var/www/los-solutions/
sudo install -m 0644 deploy/los-solutions.nginx.conf /etc/nginx/sites-available/los-solutions
sudo ln -s /etc/nginx/sites-available/los-solutions /etc/nginx/sites-enabled/los-solutions
sudo nginx -t && sudo systemctl reload nginx
curl -fsS -o /dev/null -w '%{http_code}\n' -H 'Host: los-solutions.satoworx.com' http://127.0.0.1:8080/contact/
```

Run the `rsync` command again to publish content edits. If you intentionally remove files from the source, review corresponding files in the published directory and remove stale copies there. Reload NGINX only when changing its configuration. [NGINX directive reference](https://nginx.org/en/docs/http/ngx_http_core_module.html).

## Connect Cloudflare Tunnel

1. In the Cloudflare dashboard for `satoworx.com`, open **Networking → Tunnels**. Use an existing connector on the Pi or create a remotely managed tunnel.
2. For a new connector, run `dpkg --print-architecture` on the Pi and follow the dashboard's Linux installation command for that architecture. Run its service install command on the Pi. Keep the tunnel token out of the project files and web root.
3. Add a **Published application** route for `los-solutions.satoworx.com`. Set the origin to `http://127.0.0.1:8080`. Use this hostname without a Cloudflare Access login policy so customers can browse publicly. Keep router port forwarding disabled for this site.
4. From a separate device, visit [the public catalogue](https://los-solutions.satoworx.com/) and check product photos, the contact page, package preselection, and test email receipt. [Cloudflare Tunnel setup](https://developers.cloudflare.com/tunnel/get-started/).
