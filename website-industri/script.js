document.addEventListener('DOMContentLoaded', function() {

    // ======================================================= //
    // --- KONFIGURASI API --- //
    // ======================================================= //
    const API_BASE = '/api';  // Nginx proxy ke Flask di /api

    // ======================================================= //
    // --- ELEMEN-ELEMEN DOM YANG SERING DIGUNAKAN --- //
    // ======================================================= //
    const hamburger       = document.querySelector('.hamburger');
    const navMenu         = document.querySelector('.nav-menu');
    const navbar          = document.querySelector('.navbar');
    const productGrid     = document.querySelector('.product-grid');
    const cartIcon        = document.querySelector('.cart-icon');
    const cartModal       = document.getElementById('cart-modal');
    const loginModal      = document.getElementById('login-modal');
    const loginBtn        = document.getElementById('login-btn');
    const logoutBtn       = document.getElementById('logout-btn');
    const loginForm       = document.getElementById('login-form');
    const checkoutBtn     = document.querySelector('.checkout-btn');
    const ctaButton       = document.querySelector('.cta-button');
    const contactForm     = document.getElementById('contact-form');

    // Elemen untuk Modal Pengembang
    const developerModal  = document.getElementById('developerModal');
    const modalAvatar     = document.getElementById('modalAvatar');
    const modalName       = document.getElementById('modalName');
    const modalRole       = document.getElementById('modalRole');
    const modalBio        = document.getElementById('modalBio');
    const modalDetailLink = document.getElementById('modalDetailLink');
    const closeModalBtn   = document.querySelector('.close-modal');

    // Elemen Register
    const registerForm    = document.getElementById('register-form');
    const showRegisterBtn = document.getElementById('show-register');
    const showLoginBtn    = document.getElementById('show-login');
    const loginFormContainer    = document.querySelector('.login-form-container');
    const registerFormContainer = document.querySelector('.register-form-container');

    // ======================================================= //
    // --- VARIABEL GLOBAL --- //
    // ======================================================= //
    let cart = [];
    let isLoggedIn = false;
    let currentUser = null;
    let currentPage = 'home';

    // ======================================================= //
    // --- HELPER FUNGSI FETCH KE API --- //
    // ======================================================= //

    async function apiPost(endpoint, body) {
        const res = await fetch(`${API_BASE}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(body),
        });
        return res.json();
    }

    async function apiGet(endpoint) {
        const res = await fetch(`${API_BASE}${endpoint}`, {
            method: 'GET',
            credentials: 'include',
        });
        return res.json();
    }

    async function apiDelete(endpoint) {
        const res = await fetch(`${API_BASE}${endpoint}`, {
            method: 'DELETE',
            credentials: 'include',
        });
        return res.json();
    }

    // ======================================================= //
    // --- FUNGSI-FUNGSI UTAMA --- //
    // ======================================================= //

    // Fungsi untuk menampilkan notifikasi
    function showNotification(message, type = 'success') {
        const notification = document.createElement('div');
        notification.className = 'notification';
        const bgColor = type === 'error' ? '#c0392b' : '#8b4513';
        notification.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background-color: ${bgColor};
            color: #f8f5f2;
            padding: 15px 25px;
            border-radius: 8px;
            box-shadow: 0 5px 20px rgba(0,0,0,0.3);
            z-index: 9999;
            max-width: 320px;
            font-size: 14px;
            transform: translateY(100px);
            opacity: 0;
            transition: transform 0.3s ease, opacity 0.3s ease;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.transform = 'translateY(0)';
            notification.style.opacity = '1';
        }, 100);

        setTimeout(() => {
            notification.style.transform = 'translateY(100px)';
            notification.style.opacity = '0';
            setTimeout(() => {
                if (document.body.contains(notification)) {
                    document.body.removeChild(notification);
                }
            }, 300);
        }, 3500);
    }

    // Perbarui tampilan navbar sesuai status login
    function updateAuthUI() {
        if (isLoggedIn && currentUser) {
            loginBtn.style.display = 'none';
            logoutBtn.style.display = 'block';
            logoutBtn.textContent = `Logout (${currentUser.name})`;
        } else {
            loginBtn.style.display = 'block';
            logoutBtn.style.display = 'none';
        }
    }

    // Cek status login saat halaman dimuat
    async function checkLoginStatus() {
        try {
            const data = await apiGet('/me');
            if (data.loggedIn) {
                isLoggedIn = true;
                currentUser = data.user;
            }
        } catch (e) {
            // Tidak ada koneksi ke backend — gunakan mode offline
        }
        updateAuthUI();
    }

    // Fungsi untuk menambahkan produk ke keranjang
    function addToCart(productCard) {
        const productId    = parseInt(productCard.dataset.id);
        const productName  = productCard.dataset.name;
        const productPrice = parseInt(productCard.dataset.price);
        const productImage = productCard.dataset.image;

        const existingItem = cart.find(item => item.id === productId);
        if (existingItem) {
            existingItem.quantity++;
        } else {
            cart.push({ id: productId, name: productName, price: productPrice, image: productImage, quantity: 1 });
        }

        updateCartUI();
        showNotification(`${productName} ditambahkan ke keranjang`);
    }

    // Fungsi untuk memperbarui tampilan keranjang
    function updateCartUI() {
        const cartCount  = document.querySelector('.cart-count');
        const cartItems  = document.querySelector('.cart-items');
        const totalPrice = document.getElementById('total-price');

        const totalItems = cart.reduce((total, item) => total + item.quantity, 0);
        cartCount.textContent = totalItems;

        cartItems.innerHTML = '';

        if (cart.length === 0) {
            cartItems.innerHTML = '<p style="text-align:center;color:#888;padding:20px;">Keranjang belanja Anda kosong</p>';
        } else {
            cart.forEach(item => {
                const cartItem = document.createElement('div');
                cartItem.className = 'cart-item';
                cartItem.innerHTML = `
                    <div class="cart-item-info">
                        <div class="cart-item-name">${item.name}</div>
                        <div class="cart-item-price">Rp ${item.price.toLocaleString('id-ID')}</div>
                    </div>
                    <div class="cart-item-quantity">
                        <button class="quantity-btn decrease" data-id="${item.id}">-</button>
                        <span>${item.quantity}</span>
                        <button class="quantity-btn increase" data-id="${item.id}">+</button>
                    </div>
                `;
                cartItems.appendChild(cartItem);
            });

            document.querySelectorAll('.quantity-btn.decrease').forEach(button => {
                button.addEventListener('click', function() {
                    updateQuantity(parseInt(this.getAttribute('data-id')), -1);
                });
            });
            document.querySelectorAll('.quantity-btn.increase').forEach(button => {
                button.addEventListener('click', function() {
                    updateQuantity(parseInt(this.getAttribute('data-id')), 1);
                });
            });
        }

        const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        totalPrice.textContent = `Rp ${total.toLocaleString('id-ID')}`;
    }

    // Fungsi untuk memperbarui jumlah item di keranjang
    function updateQuantity(productId, change) {
        const item = cart.find(item => item.id === productId);
        if (item) {
            item.quantity += change;
            if (item.quantity <= 0) {
                cart = cart.filter(item => item.id !== productId);
            }
            updateCartUI();
        }
    }

    // Fungsi untuk menampilkan produk berdasarkan kategori
    function displayProducts(category = 'all') {
        const allProductCards = document.querySelectorAll('.product-card');
        allProductCards.forEach(card => {
            if (category === 'all' || card.dataset.category === category) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });
    }

    // Fungsi untuk menampilkan halaman tertentu
    function showPage(pageId) {
        document.querySelectorAll('.page-section').forEach(section => {
            section.classList.remove('active');
        });
        const targetSection = document.getElementById(pageId);
        if (targetSection) {
            targetSection.classList.add('active');
            currentPage = pageId;
            document.querySelectorAll('.nav-link').forEach(link => {
                link.classList.remove('active');
                if (link.getAttribute('data-page') === pageId) {
                    link.classList.add('active');
                }
            });
            window.scrollTo(0, 0);
        }
    }

    // Toggle form login/register
    function showRegisterForm() {
        if (loginFormContainer)  loginFormContainer.style.display  = 'none';
        if (registerFormContainer) registerFormContainer.style.display = 'block';
    }
    function showLoginForm() {
        if (loginFormContainer)  loginFormContainer.style.display  = 'block';
        if (registerFormContainer) registerFormContainer.style.display = 'none';
    }

    // ======================================================= //
    // --- EVENT LISTENER NAVIGASI --- //
    // ======================================================= //

    hamburger.addEventListener('click', function() {
        hamburger.classList.toggle('active');
        navMenu.classList.toggle('active');
    });

    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', function() {
            if (!this.classList.contains('cart-icon') && !this.classList.contains('profile-icon')) {
                hamburger.classList.remove('active');
                navMenu.classList.remove('active');
            }
        });
    });

    document.querySelectorAll('.nav-link[data-page]').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            showPage(this.getAttribute('data-page'));
        });
    });

    document.querySelectorAll('.footer-links a[data-page]').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            showPage(this.getAttribute('data-page'));
        });
    });

    // ======================================================= //
    // --- EVENT LISTENER PRODUK --- //
    // ======================================================= //

    const filterButtons = document.querySelectorAll('.filter-btn');
    filterButtons.forEach(button => {
        button.addEventListener('click', function() {
            filterButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
            displayProducts(this.getAttribute('data-filter'));
        });
    });

    productGrid.addEventListener('click', function(e) {
        if (e.target.classList.contains('add-to-cart')) {
            addToCart(e.target.closest('.product-card'));
        }
    });

    // ======================================================= //
    // --- EVENT LISTENER KERANJANG & MODAL --- //
    // ======================================================= //

    cartIcon.addEventListener('click', function(e) {
        e.preventDefault();
        cartModal.style.display = 'block';
    });

    document.querySelectorAll('.close').forEach(button => {
        button.addEventListener('click', function() {
            cartModal.style.display  = 'none';
            loginModal.style.display = 'none';
        });
    });

    window.addEventListener('click', function(e) {
        if (e.target === cartModal)  cartModal.style.display  = 'none';
        if (e.target === loginModal) loginModal.style.display = 'none';
    });

    // ======================================================= //
    // --- CHECKOUT (kirim ke Flask API) --- //
    // ======================================================= //

    checkoutBtn.addEventListener('click', async function() {
        if (cart.length === 0) {
            showNotification('Keranjang belanja Anda kosong', 'error');
            return;
        }
        if (!isLoggedIn) {
            showNotification('Silakan login terlebih dahulu untuk melakukan checkout.', 'error');
            cartModal.style.display  = 'none';
            loginModal.style.display = 'block';
            return;
        }

        const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        checkoutBtn.textContent = 'Memproses...';
        checkoutBtn.disabled = true;

        try {
            const data = await apiPost('/checkout', { items: cart, total });
            if (data.success) {
                showNotification(data.message);
                cart = [];
                updateCartUI();
                cartModal.style.display = 'none';
            } else {
                showNotification(data.message, 'error');
            }
        } catch (e) {
            showNotification('Gagal terhubung ke server.', 'error');
        } finally {
            checkoutBtn.textContent = 'Checkout';
            checkoutBtn.disabled = false;
        }
    });

    // ======================================================= //
    // --- AUTENTIKASI USER (Flask API) --- //
    // ======================================================= //

    loginBtn.addEventListener('click', function(e) {
        e.preventDefault();
        showLoginForm();
        loginModal.style.display = 'block';
    });

    // Switch ke form register
    if (showRegisterBtn) {
        showRegisterBtn.addEventListener('click', function(e) {
            e.preventDefault();
            showRegisterForm();
        });
    }

    // Switch ke form login
    if (showLoginBtn) {
        showLoginBtn.addEventListener('click', function(e) {
            e.preventDefault();
            showLoginForm();
        });
    }

    // Login form submit
    loginForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        const email    = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-password').value;
        const submitBtn = this.querySelector('.login-submit-btn');

        submitBtn.textContent = 'Memproses...';
        submitBtn.disabled = true;

        try {
            const data = await apiPost('/login', { email, password });
            if (data.success) {
                isLoggedIn  = true;
                currentUser = data.user;
                updateAuthUI();
                loginModal.style.display = 'none';
                loginForm.reset();
                showNotification(data.message);
            } else {
                showNotification(data.message, 'error');
            }
        } catch (e) {
            showNotification('Gagal terhubung ke server.', 'error');
        } finally {
            submitBtn.textContent = 'Login';
            submitBtn.disabled = false;
        }
    });

    // Register form submit
    if (registerForm) {
        registerForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            const name      = document.getElementById('register-name').value.trim();
            const email     = document.getElementById('register-email').value.trim();
            const password  = document.getElementById('register-password').value;
            const submitBtn = this.querySelector('.register-submit-btn');

            submitBtn.textContent = 'Mendaftar...';
            submitBtn.disabled = true;

            try {
                const data = await apiPost('/register', { name, email, password });
                if (data.success) {
                    isLoggedIn  = true;
                    currentUser = data.user;
                    updateAuthUI();
                    loginModal.style.display = 'none';
                    registerForm.reset();
                    showNotification(data.message);
                } else {
                    showNotification(data.message, 'error');
                }
            } catch (e) {
                showNotification('Gagal terhubung ke server.', 'error');
            } finally {
                submitBtn.textContent = 'Daftar Sekarang';
                submitBtn.disabled = false;
            }
        });
    }

    // Logout
    logoutBtn.addEventListener('click', async function(e) {
        e.preventDefault();
        try {
            await apiPost('/logout', {});
        } catch (err) { /* ignore */ }
        isLoggedIn  = false;
        currentUser = null;
        updateAuthUI();
        showNotification('Anda telah berhasil logout.');
    });

    // ======================================================= //
    // --- FORM KONTAK (Flask API) --- //
    // ======================================================= //

    contactForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        const name      = document.getElementById('name').value.trim();
        const email     = document.getElementById('email').value.trim();
        const phone     = document.getElementById('phone').value.trim();
        const message   = document.getElementById('message').value.trim();
        const submitBtn = this.querySelector('.submit-btn');

        if (!name || !email || !message) {
            showNotification('Nama, email, dan pesan wajib diisi.', 'error');
            return;
        }

        submitBtn.textContent = 'Mengirim...';
        submitBtn.disabled = true;

        try {
            const data = await apiPost('/contact', { name, email, phone, message });
            if (data.success) {
                showNotification(data.message);
                contactForm.reset();
            } else {
                showNotification(data.message, 'error');
            }
        } catch (e) {
            showNotification('Gagal terhubung ke server.', 'error');
        } finally {
            submitBtn.textContent = 'Kirim Pesan';
            submitBtn.disabled = false;
        }
    });

    // ======================================================= //
    // --- TOMBOL CTA --- //
    // ======================================================= //

    ctaButton.addEventListener('click', function() {
        const originalText = this.textContent;
        this.textContent = 'Memuat...';
        this.disabled = true;
        setTimeout(() => {
            showPage('produk');
            this.textContent = originalText;
            this.disabled = false;
        }, 800);
    });

    // ======================================================= //
    // --- ADMIN PANEL (Flask API) --- //
    // ======================================================= //

    const adminLogin          = document.getElementById('admin-login');
    const ordersContainer     = document.getElementById('orders-container');
    const adminPasswordInput  = document.getElementById('admin-password');
    const adminLoginBtn       = document.getElementById('admin-login-btn');
    const adminLogoutBtn      = document.getElementById('admin-logout-btn');
    const ordersTableBody     = document.getElementById('orders-table-body');

    // Tampilkan pesanan dari API
    async function displayOrders() {
        ordersTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center">Memuat data...</td></tr>';
        try {
            const data = await apiGet('/admin/orders');
            ordersTableBody.innerHTML = '';

            if (!data.success) {
                ordersTableBody.innerHTML = `<tr><td colspan="5">Error: ${data.message}</td></tr>`;
                return;
            }

            if (data.orders.length === 0) {
                ordersTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center">Belum ada pesanan masuk.</td></tr>';
                return;
            }

            data.orders.forEach(order => {
                const row = document.createElement('tr');
                const itemsText = order.items.map(i => `${i.name} (x${i.quantity})`).join(', ');
                row.innerHTML = `
                    <td>#${order.id}</td>
                    <td>${order.date}</td>
                    <td>Rp ${parseInt(order.total).toLocaleString('id-ID')}</td>
                    <td>${itemsText || '-'}</td>
                    <td><button class="delete-btn" data-id="${order.id}">Hapus</button></td>
                `;
                ordersTableBody.appendChild(row);
            });
        } catch (e) {
            ordersTableBody.innerHTML = '<tr><td colspan="5">Gagal terhubung ke server.</td></tr>';
        }
    }

    // Login admin
    if (adminLoginBtn) {
        adminLoginBtn.addEventListener('click', async function() {
            const password = adminPasswordInput.value;
            adminLoginBtn.textContent = 'Memproses...';
            adminLoginBtn.disabled = true;

            try {
                const data = await apiPost('/admin/login', { password });
                if (data.success) {
                    adminLogin.style.display      = 'none';
                    ordersContainer.style.display = 'block';
                    displayOrders();
                    showNotification(data.message);
                } else {
                    showNotification(data.message, 'error');
                }
            } catch (e) {
                showNotification('Gagal terhubung ke server.', 'error');
            } finally {
                adminLoginBtn.textContent = 'Login';
                adminLoginBtn.disabled = false;
            }
        });
    }

    // Logout admin
    if (adminLogoutBtn) {
        adminLogoutBtn.addEventListener('click', async function() {
            try { await apiPost('/admin/logout', {}); } catch (e) {}
            adminLogin.style.display      = 'block';
            ordersContainer.style.display = 'none';
            adminPasswordInput.value = '';
            showPage('home');
        });
    }

    // Hapus pesanan (event delegation)
    if (ordersTableBody) {
        ordersTableBody.addEventListener('click', async function(e) {
            if (e.target.classList.contains('delete-btn')) {
                if (!confirm('Apakah Anda yakin ingin menghapus pesanan ini?')) return;
                const orderId = e.target.getAttribute('data-id');
                e.target.textContent = '...';
                e.target.disabled = true;
                try {
                    const data = await apiDelete(`/admin/orders/${orderId}`);
                    if (data.success) {
                        showNotification(data.message);
                        displayOrders();
                    } else {
                        showNotification(data.message, 'error');
                    }
                } catch (err) {
                    showNotification('Gagal menghapus pesanan.', 'error');
                }
            }
        });
    }

    // Tampilkan admin panel via hash URL
    function handleAdminPanel() {
        if (window.location.hash === '#admin-panel') {
            showPage('admin-panel');
        }
    }
    window.addEventListener('hashchange', handleAdminPanel);

    // ======================================================= //
    // --- MODAL PENGEMBANG --- //
    // ======================================================= //

    const developers = {
        1: { name: "Sofiah Rida",               role: "UI/UX Designer",     bio: "Spesialis dalam desain antarmuka pengguna dengan pengalaman 5 tahun di industri transportasi digital.",  PortofolioLink: "" },
        2: { name: "Vita Aprilia",               role: "Frontend Developer", bio: "Ahli dalam pengembangan frontend dengan teknologi modern seperti React dan Vue.js.",                       PortofolioLink: "https://github.com/pvitaaprillia-jpg/vitaaprilliaputri.porofolio.git" },
        3: { name: "Nalunk Pradita",             role: "Backend Developer",  bio: "Ahli backend developer.",                                                                                    PortofolioLink: "https://nalunkpradita8-svg.github.io/porto-nalunk/" },
        4: { name: "Muhamad Jhuhan Ixsa Alviano",role: "Mobile Developer",   bio: "Spesialis dalam pengembangan aplikasi mobile untuk platform Android.",                                       PortofolioLink: "https://muhamadjhuhan.github.io/portofolio_jhuhan/" },
        5: { name: "Sapta Mulya Putra",          role: "Data Analyst",       bio: "Analis data dengan fokus pengalaman pengguna.",                                                              PortofolioLink: "https://saptamulya.github.io/website.porto/" },
    };

    function openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) modal.style.display = 'block';
    }

    function closeAllModals() {
        document.querySelectorAll('.modal').forEach(modal => modal.style.display = 'none');
    }

    document.querySelectorAll('.developer-avatar').forEach(avatar => {
        avatar.addEventListener('click', function() {
            const dev = developers[this.getAttribute('data-developer')];
            modalAvatar.src         = this.querySelector('img').src;
            modalName.textContent   = dev.name;
            modalRole.textContent   = dev.role;
            modalBio.textContent    = dev.bio;
            modalDetailLink.href    = dev.PortofolioLink || '#';
            modalDetailLink.setAttribute('data-developer-id', this.getAttribute('data-developer'));
            openModal('developerModal');
        });
    });

    closeModalBtn.addEventListener('click', closeAllModals);

    window.addEventListener('click', function(event) {
        if (event.target.classList.contains('modal')) closeAllModals();
    });

    document.addEventListener('keydown', function(event) {
        if (event.key === 'Escape') closeAllModals();
    });

    modalDetailLink.addEventListener('click', function(e) {
        e.target.setAttribute('target', '_blank');
        e.target.setAttribute('rel', 'noopener noreferrer');
    });

    // ======================================================= //
    // --- INISIALISASI --- //
    // ======================================================= //

    showPage('home');
    displayProducts();
    updateCartUI();
    handleAdminPanel();

    // Cek status login dari session server
    checkLoginStatus();
});