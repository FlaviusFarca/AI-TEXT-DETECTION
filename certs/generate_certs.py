import os
import datetime
from cryptography import x509
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import serialization

certs_dir = r"d:\licenta_practica\AI_Detector_App\certs"
os.makedirs(certs_dir, exist_ok=True)

# Generate private key
key = rsa.generate_private_key(
    public_exponent=65537,
    key_size=2048,
)

# Write private key
privkey_path = os.path.join(certs_dir, "privkey.pem")
with open(privkey_path, "wb") as f:
    f.write(
        key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.TraditionalOpenSSL,
            encryption_algorithm=serialization.NoEncryption(),
        )
    )

# Subject & Issuer
subject = issuer = x509.Name([
    x509.NameAttribute(NameOID.COUNTRY_NAME, "US"),
    x509.NameAttribute(NameOID.STATE_OR_PROVINCE_NAME, "California"),
    x509.NameAttribute(NameOID.LOCALITY_NAME, "San Francisco"),
    x509.NameAttribute(NameOID.ORGANIZATION_NAME, "TextScan AI"),
    x509.NameAttribute(NameOID.COMMON_NAME, "localhost"),
])

# Create certificate
cert = (
    x509.CertificateBuilder()
    .subject_name(subject)
    .issuer_name(issuer)
    .public_key(key.public_key())
    .serial_number(x509.random_serial_number())
    .not_valid_before(datetime.datetime.now(datetime.timezone.utc))
    .not_valid_after(datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=3650))
    .add_extension(
        x509.SubjectAlternativeName([
            x509.DNSName("localhost"),
            x509.DNSName("textscan.local"),
            x509.DNSName("textscan.ai"),
        ]),
        critical=False,
    )
    .sign(key, hashes.SHA256())
)

fullchain_path = os.path.join(certs_dir, "fullchain.pem")
with open(fullchain_path, "wb") as f:
    f.write(cert.public_bytes(serialization.Encoding.PEM))

print(f"Generated SSL certs in {certs_dir}:\n  {privkey_path}\n  {fullchain_path}")
