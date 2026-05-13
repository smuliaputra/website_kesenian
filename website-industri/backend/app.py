import os
import time
import hashlib
import pymysql
from flask import Flask, request, jsonify, session
from flask_cors import CORS
from init_db import init_database

# ============================================================
# Konfigurasi Aplikasi Flask
# ============================================================
app = Flask(__name__)
app.secret_key = os.environ.get('SECRET_KEY', 'dwijaloka_secret_key_2024')
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'
app.config['SESSION_COOKIE_HTTPONLY'] = True

# Izinkan CORS dari semua origin (development)
CORS(app, supports_credentials=True, resources={r"/api/*": {"origins": "*"}})

# ============================================================
# Helper: Koneksi Database
# ============================================================
DB_CONFIG = {
    'host':     os.environ.get('MYSQL_HOST', 'db'),
    'port':     int(os.environ.get('MYSQL_PORT', 3306)),
    'user':     os.environ.get('MYSQL_USER', 'dwijaloka_user'),
    'password': os.environ.get('MYSQL_PASSWORD', 'dwijaloka_pass'),
    'database': os.environ.get('MYSQL_DATABASE', 'dwijaloka_db'),
    'charset':  'utf8mb4',
    'cursorclass': pymysql.cursors.DictCursor,
}

def get_db():
    """Buat koneksi baru ke MySQL dan return (conn, cursor)."""
    conn = pymysql.connect(**DB_CONFIG)
    return conn, conn.cursor()

def hash_password(password: str) -> str:
    """Hash password menggunakan SHA-256."""
    return hashlib.sha256(password.encode()).hexdigest()


# ============================================================
# Health Check
# ============================================================
@app.route('/api/health', methods=['GET'])
def health():
    """Endpoint untuk mengecek apakah backend berjalan."""
    try:
        conn, cursor = get_db()
        cursor.execute("SELECT 1")
        cursor.close()
        conn.close()
        return jsonify({'status': 'ok', 'database': 'connected'}), 200
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500


# ============================================================
# API: Produk
# ============================================================
@app.route('/api/products', methods=['GET'])
def get_products():
    """Ambil semua produk dari database."""
    try:
        category = request.args.get('category', 'all')
        conn, cursor = get_db()

        if category == 'all':
            cursor.execute("SELECT * FROM products ORDER BY id")
        else:
            cursor.execute(
                "SELECT * FROM products WHERE category = %s ORDER BY id",
                (category,)
            )

        products = cursor.fetchall()
        cursor.close()
        conn.close()
        return jsonify({'success': True, 'products': products}), 200
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


# ============================================================
# API: Autentikasi User
# ============================================================
@app.route('/api/register', methods=['POST'])
def register():
    """Registrasi user baru."""
    try:
        data = request.get_json()
        name     = data.get('name', '').strip()
        email    = data.get('email', '').strip().lower()
        password = data.get('password', '')

        # Validasi input
        if not name or not email or not password:
            return jsonify({'success': False, 'message': 'Semua field wajib diisi.'}), 400
        if len(password) < 6:
            return jsonify({'success': False, 'message': 'Password minimal 6 karakter.'}), 400

        conn, cursor = get_db()

        # Cek apakah email sudah terdaftar
        cursor.execute("SELECT id FROM users WHERE email = %s", (email,))
        if cursor.fetchone():
            cursor.close()
            conn.close()
            return jsonify({'success': False, 'message': 'Email sudah terdaftar.'}), 409

        # Simpan user baru
        hashed = hash_password(password)
        cursor.execute(
            "INSERT INTO users (name, email, password) VALUES (%s, %s, %s)",
            (name, email, hashed)
        )
        conn.commit()
        user_id = cursor.lastrowid

        # Set session
        session['user_id']    = user_id
        session['user_name']  = name
        session['user_email'] = email

        cursor.close()
        conn.close()
        return jsonify({
            'success': True,
            'message': f'Selamat datang, {name}! Akun berhasil dibuat.',
            'user': {'id': user_id, 'name': name, 'email': email}
        }), 201

    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


@app.route('/api/login', methods=['POST'])
def login():
    """Login user dengan email dan password."""
    try:
        data     = request.get_json()
        email    = data.get('email', '').strip().lower()
        password = data.get('password', '')

        if not email or not password:
            return jsonify({'success': False, 'message': 'Email dan password wajib diisi.'}), 400

        conn, cursor = get_db()
        hashed = hash_password(password)
        cursor.execute(
            "SELECT id, name, email FROM users WHERE email = %s AND password = %s",
            (email, hashed)
        )
        user = cursor.fetchone()
        cursor.close()
        conn.close()

        if not user:
            return jsonify({'success': False, 'message': 'Email atau password salah.'}), 401

        # Set session
        session['user_id']    = user['id']
        session['user_name']  = user['name']
        session['user_email'] = user['email']

        return jsonify({
            'success': True,
            'message': f'Selamat datang kembali, {user["name"]}!',
            'user': {'id': user['id'], 'name': user['name'], 'email': user['email']}
        }), 200

    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


@app.route('/api/logout', methods=['POST'])
def logout():
    """Logout user (hapus session)."""
    session.clear()
    return jsonify({'success': True, 'message': 'Berhasil logout.'}), 200


@app.route('/api/me', methods=['GET'])
def me():
    """Cek status login user saat ini."""
    if 'user_id' in session:
        return jsonify({
            'loggedIn': True,
            'user': {
                'id':    session['user_id'],
                'name':  session['user_name'],
                'email': session['user_email'],
            }
        }), 200
    return jsonify({'loggedIn': False}), 200


# ============================================================
# API: Checkout / Pesanan
# ============================================================
@app.route('/api/checkout', methods=['POST'])
def checkout():
    """Simpan pesanan baru ke database."""
    try:
        if 'user_id' not in session:
            return jsonify({'success': False, 'message': 'Silakan login terlebih dahulu.'}), 401

        data  = request.get_json()
        items = data.get('items', [])
        total = data.get('total', 0)

        if not items:
            return jsonify({'success': False, 'message': 'Keranjang kosong.'}), 400

        conn, cursor = get_db()

        # Simpan order
        cursor.execute(
            "INSERT INTO orders (user_id, total, status) VALUES (%s, %s, 'pending')",
            (session['user_id'], total)
        )
        order_id = cursor.lastrowid

        # Simpan setiap item
        for item in items:
            cursor.execute(
                """INSERT INTO order_items (order_id, product_id, name, price, quantity)
                   VALUES (%s, %s, %s, %s, %s)""",
                (order_id, item.get('id'), item.get('name'), item.get('price'), item.get('quantity', 1))
            )

        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({
            'success':  True,
            'message':  'Terima kasih! Pesanan Anda sedang diproses.',
            'order_id': order_id
        }), 201

    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


# ============================================================
# API: Form Kontak
# ============================================================
@app.route('/api/contact', methods=['POST'])
def contact():
    """Simpan pesan dari form kontak ke database."""
    try:
        data    = request.get_json()
        name    = data.get('name', '').strip()
        email   = data.get('email', '').strip()
        phone   = data.get('phone', '').strip()
        message = data.get('message', '').strip()

        if not name or not email or not message:
            return jsonify({'success': False, 'message': 'Nama, email, dan pesan wajib diisi.'}), 400

        conn, cursor = get_db()
        cursor.execute(
            "INSERT INTO contacts (name, email, phone, message) VALUES (%s, %s, %s, %s)",
            (name, email, phone, message)
        )
        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({
            'success': True,
            'message': 'Pesan Anda telah terkirim! Kami akan segera menghubungi Anda.'
        }), 201

    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


# ============================================================
# API: Admin
# ============================================================
@app.route('/api/admin/login', methods=['POST'])
def admin_login():
    """Login admin dengan password."""
    try:
        data     = request.get_json()
        password = data.get('password', '')

        if not password:
            return jsonify({'success': False, 'message': 'Password wajib diisi.'}), 400

        conn, cursor = get_db()
        hashed = hash_password(password)
        # Cek ke tabel admins (SHA2 di MySQL sama dengan sha256 python)
        cursor.execute(
            "SELECT id, username FROM admins WHERE password = SHA2(%s, 256)",
            (password,)
        )
        admin = cursor.fetchone()
        cursor.close()
        conn.close()

        if not admin:
            return jsonify({'success': False, 'message': 'Password admin salah!'}), 401

        session['admin_id']       = admin['id']
        session['admin_username'] = admin['username']

        return jsonify({'success': True, 'message': 'Login admin berhasil.'}), 200

    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


@app.route('/api/admin/logout', methods=['POST'])
def admin_logout():
    """Logout admin."""
    session.pop('admin_id', None)
    session.pop('admin_username', None)
    return jsonify({'success': True, 'message': 'Admin logout berhasil.'}), 200


@app.route('/api/admin/orders', methods=['GET'])
def admin_get_orders():
    """Ambil semua pesanan (hanya untuk admin)."""
    try:
        if 'admin_id' not in session:
            return jsonify({'success': False, 'message': 'Akses ditolak. Silakan login sebagai admin.'}), 403

        conn, cursor = get_db()
        cursor.execute("""
            SELECT
                o.id,
                o.total,
                o.status,
                o.created_at AS date,
                u.name  AS user_name,
                u.email AS user_email
            FROM orders o
            LEFT JOIN users u ON o.user_id = u.id
            ORDER BY o.created_at DESC
        """)
        orders = cursor.fetchall()

        # Ambil items untuk setiap order
        for order in orders:
            cursor.execute("""
                SELECT name, price, quantity
                FROM order_items
                WHERE order_id = %s
            """, (order['id'],))
            order['items'] = cursor.fetchall()
            # Format tanggal agar mudah dibaca
            if order['date']:
                order['date'] = order['date'].strftime('%d/%m/%Y %H:%M')

        cursor.close()
        conn.close()
        return jsonify({'success': True, 'orders': orders}), 200

    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


@app.route('/api/admin/orders/<int:order_id>', methods=['DELETE'])
def admin_delete_order(order_id):
    """Hapus pesanan berdasarkan ID (hanya untuk admin)."""
    try:
        if 'admin_id' not in session:
            return jsonify({'success': False, 'message': 'Akses ditolak.'}), 403

        conn, cursor = get_db()
        cursor.execute("DELETE FROM orders WHERE id = %s", (order_id,))
        affected = cursor.rowcount
        conn.commit()
        cursor.close()
        conn.close()

        if affected == 0:
            return jsonify({'success': False, 'message': 'Pesanan tidak ditemukan.'}), 404

        return jsonify({'success': True, 'message': 'Pesanan berhasil dihapus.'}), 200

    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


@app.route('/api/admin/contacts', methods=['GET'])
def admin_get_contacts():
    """Ambil semua pesan kontak (hanya untuk admin)."""
    try:
        if 'admin_id' not in session:
            return jsonify({'success': False, 'message': 'Akses ditolak.'}), 403

        conn, cursor = get_db()
        cursor.execute("SELECT * FROM contacts ORDER BY created_at DESC")
        contacts = cursor.fetchall()
        for c in contacts:
            if c.get('created_at'):
                c['created_at'] = c['created_at'].strftime('%d/%m/%Y %H:%M')
        cursor.close()
        conn.close()
        return jsonify({'success': True, 'contacts': contacts}), 200

    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


# ============================================================
# Entry Point
# ============================================================
if __name__ == '__main__':
    # Inisialisasi database sebelum aplikasi berjalan
    print("🚀 DWI JALOKA Backend Starting...")
    init_database()
    print("🌐 Flask server berjalan di http://0.0.0.0:5000")
    app.run(host='0.0.0.0', port=5000, debug=True)
