import pymysql
import os
import time

# ============================================================
# Konfigurasi Database
# ============================================================
DB_CONFIG = {
    'host': os.environ.get('MYSQL_HOST', 'db'),
    'port': int(os.environ.get('MYSQL_PORT', 3306)),
    'user': os.environ.get('MYSQL_USER', 'dwijaloka_user'),
    'password': os.environ.get('MYSQL_PASSWORD', 'dwijaloka_pass'),
    'database': os.environ.get('MYSQL_DATABASE', 'dwijaloka_db'),
    'charset': 'utf8mb4',
}

# ============================================================
# Data Produk (sesuai dengan HTML yang ada)
# ============================================================
PRODUCTS = [
    (1, 'Kuda Lumping',   'Jaranan',   500000,  'image/produk1.jpeg'),
    (2, 'Barongan',       'Barongan',  1200000, 'image/produk2.jpeg'),
    (3, 'Celeng Jaranan', 'Jaranan',   450000,  'image/produk3.jpeg'),
    (4, 'Kendang Tong',   'Aksesoris', 3000000, 'image/produk4.jpeg'),
    (5, 'Pecut',          'Aksesoris', 250000,  'image/produk5.jpg'),
    (6, 'Barongan',       'Barongan',  280000,  'image/produk6.jpeg'),
    (7, 'Reog Ponorogo',  'Barongan',  2500000, 'image/produk7.jpeg'),
    (8, 'Barongan',       'Barongan',  2000000, 'image/produk8.jpeg'),
    (9, 'Topeng',         'Aksesoris', 550000,  'image/produk9.jpeg'),
]

def wait_for_db(max_retries=30, delay=2):
    """Tunggu database siap sebelum melakukan koneksi."""
    print("⏳ Menunggu database MySQL siap...")
    for attempt in range(max_retries):
        try:
            conn = pymysql.connect(
                host=DB_CONFIG['host'],
                port=DB_CONFIG['port'],
                user=DB_CONFIG['user'],
                password=DB_CONFIG['password'],
                charset=DB_CONFIG['charset'],
            )
            conn.close()
            print("✅ Database MySQL sudah siap!")
            return True
        except pymysql.err.OperationalError as e:
            print(f"   Percobaan {attempt + 1}/{max_retries}: Database belum siap ({e})")
            time.sleep(delay)
    print("❌ Database tidak dapat dijangkau setelah beberapa percobaan.")
    return False


def init_database():
    """Buat database, tabel, dan seed data awal."""
    if not wait_for_db():
        return

    conn = pymysql.connect(
        host=DB_CONFIG['host'],
        port=DB_CONFIG['port'],
        user=DB_CONFIG['user'],
        password=DB_CONFIG['password'],
        charset=DB_CONFIG['charset'],
    )
    cursor = conn.cursor()

    print(f"📦 Membuat database '{DB_CONFIG['database']}'...")
    cursor.execute(f"CREATE DATABASE IF NOT EXISTS `{DB_CONFIG['database']}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")
    cursor.execute(f"USE `{DB_CONFIG['database']}`")

    # --------------------------------------------------------
    # Tabel: users
    # --------------------------------------------------------
    print("📋 Membuat tabel users...")
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id          INT AUTO_INCREMENT PRIMARY KEY,
            name        VARCHAR(100) NOT NULL,
            email       VARCHAR(150) NOT NULL UNIQUE,
            password    VARCHAR(255) NOT NULL,
            created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """)

    # --------------------------------------------------------
    # Tabel: admins
    # --------------------------------------------------------
    print("📋 Membuat tabel admins...")
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS admins (
            id          INT AUTO_INCREMENT PRIMARY KEY,
            username    VARCHAR(100) NOT NULL UNIQUE,
            password    VARCHAR(255) NOT NULL,
            created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """)

    # --------------------------------------------------------
    # Tabel: products
    # --------------------------------------------------------
    print("📋 Membuat tabel products...")
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS products (
            id          INT AUTO_INCREMENT PRIMARY KEY,
            name        VARCHAR(150) NOT NULL,
            category    VARCHAR(100) NOT NULL,
            price       INT NOT NULL,
            image       VARCHAR(255),
            stock       INT DEFAULT 100,
            created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """)

    # --------------------------------------------------------
    # Tabel: orders
    # --------------------------------------------------------
    print("📋 Membuat tabel orders...")
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS orders (
            id          INT AUTO_INCREMENT PRIMARY KEY,
            user_id     INT,
            total       INT NOT NULL,
            status      VARCHAR(50) DEFAULT 'pending',
            created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """)

    # --------------------------------------------------------
    # Tabel: order_items
    # --------------------------------------------------------
    print("📋 Membuat tabel order_items...")
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS order_items (
            id          INT AUTO_INCREMENT PRIMARY KEY,
            order_id    INT NOT NULL,
            product_id  INT,
            name        VARCHAR(150) NOT NULL,
            price       INT NOT NULL,
            quantity    INT NOT NULL DEFAULT 1,
            FOREIGN KEY (order_id)   REFERENCES orders(id) ON DELETE CASCADE,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """)

    # --------------------------------------------------------
    # Tabel: contacts
    # --------------------------------------------------------
    print("📋 Membuat tabel contacts...")
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS contacts (
            id          INT AUTO_INCREMENT PRIMARY KEY,
            name        VARCHAR(100) NOT NULL,
            email       VARCHAR(150) NOT NULL,
            phone       VARCHAR(20),
            message     TEXT NOT NULL,
            created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """)

    # --------------------------------------------------------
    # Seed: Admin default
    # --------------------------------------------------------
    cursor.execute("SELECT COUNT(*) FROM admins")
    if cursor.fetchone()[0] == 0:
        print("🔐 Membuat admin default (password: admin123)...")
        # Hash sederhana menggunakan SHA2 — di produksi gunakan bcrypt
        cursor.execute("""
            INSERT INTO admins (username, password) VALUES
            ('admin', SHA2('admin123', 256))
        """)

    # --------------------------------------------------------
    # Seed: Data produk
    # --------------------------------------------------------
    cursor.execute("SELECT COUNT(*) FROM products")
    if cursor.fetchone()[0] == 0:
        print("🛍️  Memasukkan data produk...")
        cursor.executemany("""
            INSERT INTO products (id, name, category, price, image)
            VALUES (%s, %s, %s, %s, %s)
        """, PRODUCTS)

    conn.commit()
    cursor.close()
    conn.close()
    print("✅ Inisialisasi database selesai!")


if __name__ == '__main__':
    init_database()
