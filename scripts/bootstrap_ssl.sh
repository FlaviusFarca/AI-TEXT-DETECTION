#!/bin/sh
set -e

# Creates certs directory if not exists
mkdir -p ./certs

# Generate fallback self-signed SSL certificates for first-time Docker/Nginx boot
if [ ! -f ./certs/fullchain.pem ] || [ ! -f ./certs/privkey.pem ]; then
  echo "Generating initial self-signed SSL certificate for TextScan..."
  openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
    -keyout ./certs/privkey.pem \
    -out ./certs/fullchain.pem \
    -subj "/CN=localhost"
  echo "Self-signed certificate generated successfully in ./certs."
  echo "Nginx will now start cleanly on ports 80 and 443, enabling Certbot HTTP-01 challenges."
else
  echo "Existing SSL certificates found in ./certs. Skipping generation."
fi
