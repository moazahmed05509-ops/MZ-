document.addEventListener('DOMContentLoaded', () => {
    // --- UI Interactions ---

    // Header scroll effect
    const header = document.querySelector('header');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
    });

    // Mobile menu toggle
    const mobileMenuBtn = document.querySelector('.mobile-menu');
    const navLinks = document.querySelector('.nav-links');
    if (mobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', () => {
            if (navLinks.style.display === 'flex') {
                navLinks.style.display = 'none';
            } else {
                navLinks.style.display = 'flex';
                navLinks.style.flexDirection = 'column';
                navLinks.style.position = 'absolute';
                navLinks.style.top = '100%';
                navLinks.style.left = '0';
                navLinks.style.right = '0';
                navLinks.style.background = 'rgba(10, 25, 47, 0.95)';
                navLinks.style.backdropFilter = 'blur(10px)';
                navLinks.style.padding = '20px';
                navLinks.style.borderBottom = '1px solid rgba(255, 255, 255, 0.1)';
            }
        });
    }

    // Smooth scrolling for anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            if (window.innerWidth <= 768 && navLinks.style.display === 'flex') {
                navLinks.style.display = 'none';
            }
            const targetId = this.getAttribute('href');
            if (targetId === '#') return;
            const targetElement = document.querySelector(targetId);
            if (targetElement) {
                const headerHeight = header.offsetHeight;
                const elementPosition = targetElement.getBoundingClientRect().top;
                const offsetPosition = elementPosition + window.pageYOffset - headerHeight;
                window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
            }
        });
    });

    // --- Authentication & Modals ---

    const authModal = document.getElementById('auth-modal');
    const msgModal = document.getElementById('msg-modal');
    const loginBtn = document.getElementById('login-btn');
    const closeBtns = document.querySelectorAll('.close-modal, .close-msg-btn');
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    
    // Auth UI State Update
    const updateAuthUI = () => {
        const token = localStorage.getItem('mz_token');
        const username = localStorage.getItem('mz_username');
        const authSection = document.getElementById('auth-section');
        
        if (token && username) {
            authSection.innerHTML = `
                <div class="user-profile">
                    <i class="fas fa-user-circle"></i> ${username}
                    <span class="logout-btn" onclick="logout()">(خروج)</span>
                </div>
            `;
        } else {
            authSection.innerHTML = `
                <button class="btn btn-outline btn-small" id="login-btn">تسجيل الدخول</button>
            `;
            document.getElementById('login-btn').addEventListener('click', () => {
                authModal.classList.add('active');
            });
        }
    };

    window.logout = () => {
        localStorage.removeItem('mz_token');
        localStorage.removeItem('mz_username');
        updateAuthUI();
        showMessage('تم تسجيل الخروج بنجاح', 'نراك قريباً!', 'success');
    };

    updateAuthUI();

    // Modal behavior
    if (loginBtn) {
        loginBtn.addEventListener('click', () => {
            authModal.classList.add('active');
        });
    }

    closeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            authModal.classList.remove('active');
            msgModal.classList.remove('active');
        });
    });

    // Tabs switching
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(`${btn.dataset.tab}-tab`).classList.add('active');
        });
    });

    // Show messages modal
    const showMessage = (title, text, type = 'success') => {
        document.getElementById('msg-title').innerText = title;
        document.getElementById('msg-text').innerText = text;
        const icon = document.getElementById('msg-icon');
        icon.className = `msg-icon ${type}`;
        icon.innerHTML = type === 'success' ? '<i class="fas fa-check-circle"></i>' : '<i class="fas fa-exclamation-circle"></i>';
        msgModal.classList.add('active');
    };

    // --- API Calls ---

    const API_BASE = '/api';

    // Login Form Submit
    document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value;
        const password = document.getElementById('login-password').value;
        const errorEl = document.getElementById('login-error');
        errorEl.innerText = '';

        try {
            const res = await fetch(`${API_BASE}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await res.json();
            
            if (res.ok) {
                localStorage.setItem('mz_token', data.token);
                localStorage.setItem('mz_username', data.username);
                authModal.classList.remove('active');
                updateAuthUI();
                showMessage('أهلاً بك مجدداً', 'تم تسجيل الدخول بنجاح', 'success');
            } else {
                errorEl.innerText = data.error;
            }
        } catch (err) {
            errorEl.innerText = 'حدث خطأ في الاتصال بالخادم';
        }
    });

    // Register Form Submit
    document.getElementById('register-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('register-username').value;
        const password = document.getElementById('register-password').value;
        const errorEl = document.getElementById('register-error');
        errorEl.innerText = '';

        try {
            const res = await fetch(`${API_BASE}/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await res.json();
            
            if (res.ok) {
                localStorage.setItem('mz_token', data.token);
                localStorage.setItem('mz_username', data.username);
                authModal.classList.remove('active');
                updateAuthUI();
                showMessage('مرحباً بك!', 'تم إنشاء حسابك بنجاح', 'success');
            } else {
                errorEl.innerText = data.error;
            }
        } catch (err) {
            errorEl.innerText = 'حدث خطأ في الاتصال بالخادم';
        }
    });

    // --- Checkout & Purchasing Logic ---
    const checkoutModal = document.getElementById('checkout-modal');
    const checkoutForm = document.getElementById('checkout-form');
    let currentWebsite = '';
    let currentOriginalPrice = 0;
    let currentFinalPrice = 0;
    
    // Payment method switch
    const paymentMethodSelect = document.getElementById('payment-method');
    const paymentDetailsLabel = document.getElementById('payment-details-label');
    const paymentDetailsInput = document.getElementById('payment-details');
    
    paymentMethodSelect.addEventListener('change', (e) => {
        if (e.target.value === 'credit_card') {
            paymentDetailsLabel.innerText = 'رقم البطاقة الائتمانية';
            paymentDetailsInput.placeholder = 'أدخل 14-16 رقم';
            paymentDetailsInput.type = 'text';
        } else {
            paymentDetailsLabel.innerText = 'رقم الهاتف (للمحفظة)';
            paymentDetailsInput.placeholder = 'أدخل رقم الهاتف (11 رقم)';
            paymentDetailsInput.type = 'tel';
        }
    });

    // Close checkout modal
    document.querySelector('#checkout-modal .close-modal').addEventListener('click', () => {
        checkoutModal.classList.remove('active');
    });

    // Open checkout from buy buttons
    document.querySelectorAll('.buy-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const token = localStorage.getItem('mz_token');
            if (!token) {
                authModal.classList.add('active');
                return;
            }

            currentWebsite = btn.dataset.website;
            currentOriginalPrice = parseInt(btn.dataset.price);
            currentFinalPrice = currentOriginalPrice;

            document.getElementById('checkout-website-name').innerText = currentWebsite;
            document.getElementById('checkout-price').innerText = currentOriginalPrice;
            document.getElementById('checkout-final-price').innerText = currentFinalPrice;
            
            // Reset form
            checkoutForm.reset();
            document.getElementById('promo-msg').innerText = '';
            document.getElementById('checkout-error').innerText = '';
            paymentMethodSelect.dispatchEvent(new Event('change')); // trigger label update

            checkoutModal.classList.add('active');
        });
    });

    // Apply Promo Code
    document.getElementById('apply-promo-btn').addEventListener('click', async () => {
        const promoCode = document.getElementById('promo-code').value.trim();
        const promoMsg = document.getElementById('promo-msg');
        
        if (!promoCode) {
            promoMsg.innerText = 'يرجى إدخال الكود أولاً';
            promoMsg.className = 'promo-msg error';
            return;
        }

        const token = localStorage.getItem('mz_token');
        try {
            const res = await fetch(`${API_BASE}/apply-promo`, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ promo_code: promoCode, original_price: currentOriginalPrice })
            });
            const data = await res.json();
            
            if (res.ok && data.valid) {
                currentFinalPrice = data.final_price;
                document.getElementById('checkout-final-price').innerText = currentFinalPrice;
                promoMsg.innerText = 'تم تطبيق الخصم بنجاح!';
                promoMsg.className = 'promo-msg success';
            } else {
                promoMsg.innerText = data.error || 'كود غير صحيح';
                promoMsg.className = 'promo-msg error';
                currentFinalPrice = currentOriginalPrice;
                document.getElementById('checkout-final-price').innerText = currentFinalPrice;
            }
        } catch (err) {
            promoMsg.innerText = 'خطأ في الاتصال بالخادم';
            promoMsg.className = 'promo-msg error';
        }
    });

    // Submit Checkout
    checkoutForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const token = localStorage.getItem('mz_token');
        const paymentMethod = document.getElementById('payment-method').value;
        const paymentDetails = document.getElementById('payment-details').value.trim();
        const promoCode = document.getElementById('promo-code').value.trim();
        const errorEl = document.getElementById('checkout-error');
        errorEl.innerText = '';

        // Strict Frontend validation
        if (paymentMethod === 'credit_card') {
            const isValidCard = /^\d{16}$/.test(paymentDetails);
            if (!isValidCard) {
                errorEl.innerText = 'رقم البطاقة الائتمانية غير صحيح! يجب إدخال 16 رقماً.';
                return;
            }
        } else if (paymentMethod === 'instapay' || paymentMethod === 'vodafone_cash') {
            const isValidPhone = /^01[0125]\d{8}$/.test(paymentDetails);
            if (!isValidPhone) {
                errorEl.innerText = 'رقم الهاتف غير صحيح! يجب إدخال رقم محمول مصري صحيح.';
                return;
            }
        }

        try {
            const res = await fetch(`${API_BASE}/purchase`, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ 
                    website_name: currentWebsite, 
                    original_price: currentOriginalPrice,
                    payment_method: paymentMethod,
                    payment_details: paymentDetails,
                    promo_code: promoCode
                })
            });
            const data = await res.json();
            
            if (res.ok) {
                checkoutModal.classList.remove('active');
                showMessage('عملية دفع ناجحة!', `تم خصم ${currentFinalPrice} ج.م وتم شراء "${currentWebsite}". سيصلك الكود قريباً.`, 'success');
            } else {
                errorEl.innerText = data.error || 'حدث خطأ أثناء الدفع';
                if (res.status === 401 || res.status === 403) {
                    checkoutModal.classList.remove('active');
                    logout();
                }
            }
        } catch (err) {
            errorEl.innerText = 'تعذر الاتصال بالخادم لإتمام الدفع';
        }
    });

    // Verify token on load
    const verifyUser = async () => {
        const token = localStorage.getItem('mz_token');
        if (token) {
            try {
                const res = await fetch(`${API_BASE}/me`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (!res.ok) {
                    logout(); // Invalid token
                }
            } catch (e) {
                console.error(e);
            }
        }
    };
    verifyUser();

    // Initialize 3D Tilt Effect if VanillaTilt is loaded
    if (typeof VanillaTilt !== 'undefined') {
        VanillaTilt.init(document.querySelectorAll(".glass-card"), {
            max: 5,
            speed: 400,
            glare: true,
            "max-glare": 0.1,
            scale: 1.02
        });
    }
});
