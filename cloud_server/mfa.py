import pyotp
import qrcode
import io
import base64

def generate_mfa_secret():
    """Generates a random base32 secret string."""
    return pyotp.random_base32()

def generate_qr_code_base64(username, secret):
    """Creates a QR code image and returns it as a base64 string."""
    # This URI format is recognized by Google Authenticator, Authy, etc.
    uri = pyotp.totp.TOTP(secret).provisioning_uri(name=username, issuer_name="GamingHouse")
    
    img = qrcode.make(uri)
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    return base64.b64encode(buf.getvalue()).decode('utf-8')

def verify_mfa_code(secret, code):
    """Verifies if the 6-digit code matches the secret."""
    if not secret or not code:
        return False
    totp = pyotp.TOTP(secret)
    # valid_window=1 allows the code to be valid for 30 seconds before/after
    return totp.verify(code, valid_window=1)