const API_BASE = '/api';

// ── Static Course Data (no backend needed) ──────
const STATIC_COURSES = [
    { id: 1, title: 'HTML & CSS من الصفر',         price: 299 },
    { id: 2, title: 'JavaScript الحديث',            price: 499 },
    { id: 3, title: 'React.js للمحترفين',           price: 699 },
    { id: 4, title: 'Python للمبتدئين',             price: 399 },
    { id: 5, title: 'قواعد البيانات SQL',           price: 449 },
    { id: 6, title: 'الذكاء الاصطناعي بـ Python',  price: 899 }
];

// State
let allCourses = STATIC_COURSES;
let myCourses = [];
let currentCheckoutCourse = null;
let currentDiscount = 1; // 1 means no discount

// DOM Elements
const authButtons = document.getElementById('auth-buttons');
const userProfile = document.getElementById('user-profile');
const usernameDisplay = document.getElementById('username-display');
const myLearningLink = document.getElementById('my-learning-link');
const myLearningSection = document.getElementById('my-learning-section');
const coursesGrid = document.getElementById('courses-grid');
const myCoursesGrid = document.getElementById('my-courses-grid');

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    checkAuthStatus();
    // NOTE: Courses are hardcoded in HTML — no API call needed.

    // Event Listeners for Forms
    document.getElementById('login-form').addEventListener('submit', handleLogin);
    document.getElementById('register-form').addEventListener('submit', handleRegister);
    document.getElementById('checkout-form').addEventListener('submit', handleCheckout);
    document.getElementById('apply-promo-btn').addEventListener('click', applyPromoCode);

    // Payment Method change listener to update input label
    document.querySelectorAll('input[name="payment_method"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            const label = document.getElementById('payment-details-label');
            const input = document.getElementById('payment_details');
            if (e.target.value === 'credit_card') {
                label.innerText = 'رقم البطاقة (16 رقم)';
                input.placeholder = 'مثال: 1234567812345678';
            } else {
                label.innerText = 'رقم الهاتف (إنستاباي / فودافون كاش)';
                input.placeholder = 'مثال: 01012345678';
            }
        });
    });
});

// Utilities
function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    toast.innerText = message;
    toast.className = isError ? 'toast show error' : 'toast show';
    setTimeout(() => { toast.className = toast.className.replace('show', ''); }, 3000);
}

function openModal(modalId) {
    document.getElementById(modalId).style.display = 'flex';
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

// Authentication
function getToken() {
    return localStorage.getItem('mz_token');
}

function setToken(token) {
    localStorage.setItem('mz_token', token);
}

async function checkAuthStatus() {
    const token = getToken();
    if (!token) {
        authButtons.style.display = 'block';
        userProfile.style.display = 'none';
        myLearningLink.style.display = 'none';
        myLearningSection.style.display = 'none';
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/me`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            const data = await res.json();
            authButtons.style.display = 'none';
            userProfile.style.display = 'flex';
            usernameDisplay.innerText = `أهلاً، ${data.username}`;
            myLearningLink.style.display = 'inline-block';
            loadMyCourses();
        } else {
            localStorage.removeItem('mz_token');
            checkAuthStatus();
        }
    } catch (err) {
        console.error(err);
    }
}

function logout() {
    localStorage.removeItem('mz_token');
    showToast('تم تسجيل الخروج بنجاح');
    checkAuthStatus();
    loadCourses(); // Refresh
}

async function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;

    try {
        const res = await fetch(`${API_BASE}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (res.ok) {
            setToken(data.token);
            closeModal('login-modal');
            showToast('تم تسجيل الدخول بنجاح');
            checkAuthStatus();
            loadCourses();
        } else {
            showToast(data.error, true);
        }
    } catch (err) {
        showToast('خطأ في الاتصال بالخادم', true);
    }
}

async function handleRegister(e) {
    e.preventDefault();
    const username = document.getElementById('reg-username').value;
    const password = document.getElementById('reg-password').value;

    try {
        const res = await fetch(`${API_BASE}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (res.ok) {
            setToken(data.token);
            closeModal('register-modal');
            showToast('تم إنشاء الحساب بنجاح');
            checkAuthStatus();
            loadCourses();
        } else {
            showToast(data.error, true);
        }
    } catch (err) {
        showToast('خطأ في الاتصال بالخادم', true);
    }
}

// Data — courses are static (hardcoded in HTML)
// loadCourses() is kept as no-op for compatibility
function loadCourses() { /* static — no-op */ }

async function loadMyCourses() {
    const token = getToken();
    if (!token) return;

    try {
        const res = await fetch(`${API_BASE}/my-courses`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            myCourses = await res.json();
            if (myCourses.length > 0) {
                myLearningSection.style.display = 'block';
                renderMyCourses();
                // Update purchase buttons on hardcoded cards
                updatePurchaseButtons();
            } else {
                myLearningSection.style.display = 'none';
            }
        }
    } catch (err) {
        console.error(err);
    }
}

// Mark already-purchased courses on the static cards
function updatePurchaseButtons() {
    const purchasedIds = myCourses.map(c => c.id);
    document.querySelectorAll('#courses-grid .course-card').forEach((card, i) => {
        const courseId = i + 1;
        if (purchasedIds.includes(courseId)) {
            const btn = card.querySelector('button');
            if (btn) {
                btn.textContent = '✓ تم الشراء';
                btn.classList.remove('btn-primary');
                btn.classList.add('btn-outline');
                btn.disabled = true;
            }
        }
    });
}

// renderCourses is a no-op — cards are static HTML
function renderCourses() { /* static cards — no-op */ }

function renderMyCourses() {
    myCoursesGrid.innerHTML = '';

    myCourses.forEach(course => {
        const card = document.createElement('div');
        card.className = 'course-card';
        card.innerHTML = `
            <img src="${course.image_url}" alt="${course.title}" class="course-img">
            <div class="course-content">
                <h3 class="course-title">${course.title}</h3>
                <p class="course-desc">${course.description}</p>
                <button class="btn btn-primary btn-block" onclick="playVideo('${course.title}', '${course.video_url}')">▶ مشاهدة الكورس</button>
            </div>
        `;
        myCoursesGrid.appendChild(card);
    });
}

// Checkout Flow
function initiateCheckout(courseId) {
    if (!getToken()) {
        showToast('يجب تسجيل الدخول أولاً لشراء الكورس', true);
        openModal('login-modal');
        return;
    }

    currentCheckoutCourse = allCourses.find(c => c.id === courseId);
    if (!currentCheckoutCourse) return;

    currentDiscount = 1;
    document.getElementById('checkout-course-title').innerText = currentCheckoutCourse.title;
    document.getElementById('checkout-price').innerText = `${currentCheckoutCourse.price} ج.م`;
    updateFinalPrice();
    
    document.getElementById('promo-code').value = '';
    document.getElementById('promo-message').innerText = '';
    document.getElementById('payment_details').value = '';
    
    openModal('checkout-modal');
}

function updateFinalPrice() {
    const finalPrice = Math.round(currentCheckoutCourse.price * currentDiscount);
    document.getElementById('checkout-final-price').innerText = `${finalPrice} ج.م`;
}

async function applyPromoCode() {
    const promoCode = document.getElementById('promo-code').value;
    const msgElement = document.getElementById('promo-message');
    
    if (!promoCode) return;

    try {
        const res = await fetch(`${API_BASE}/apply-promo`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${getToken()}`
            },
            body: JSON.stringify({
                promo_code: promoCode,
                original_price: currentCheckoutCourse.price
            })
        });
        
        const data = await res.json();
        
        if (res.ok) {
            currentDiscount = data.final_price / currentCheckoutCourse.price;
            if(currentDiscount === 0) currentDiscount = 0.001; // Avoid 0/0 edge cases
            if(data.final_price === 0) currentDiscount = 0;

            updateFinalPrice();
            msgElement.innerText = 'تم تطبيق كود الخصم بنجاح!';
            msgElement.style.color = 'var(--success)';
        } else {
            msgElement.innerText = data.error;
            msgElement.style.color = 'var(--danger)';
            currentDiscount = 1;
            updateFinalPrice();
        }
    } catch (err) {
        msgElement.innerText = 'خطأ في التحقق من الكود';
    }
}

async function handleCheckout(e) {
    e.preventDefault();
    const paymentMethod = document.querySelector('input[name="payment_method"]:checked').value;
    const paymentDetails = document.getElementById('payment_details').value;
    const promoCode = document.getElementById('promo-code').value;

    const payBtn = document.querySelector('.btn-pay');
    payBtn.innerText = 'جاري التنفيذ...';
    payBtn.disabled = true;

    try {
        const res = await fetch(`${API_BASE}/purchase-course`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${getToken()}`
            },
            body: JSON.stringify({
                course_id: currentCheckoutCourse.id,
                payment_method: paymentMethod,
                payment_details: paymentDetails,
                promo_code: promoCode
            })
        });

        const data = await res.json();
        
        if (res.ok) {
            showToast('تمت عملية الشراء بنجاح! مبروك 🎉');
            closeModal('checkout-modal');
            loadMyCourses(); // Reload purchased courses
        } else {
            showToast(data.error, true);
        }
    } catch (err) {
        showToast('حدث خطأ أثناء الشراء', true);
    } finally {
        payBtn.innerText = 'إتمام الشراء الآن 🚀';
        payBtn.disabled = false;
    }
}

// Video Player Modal
function playVideo(title, url) {
    document.getElementById('video-title').innerText = title;
    document.getElementById('course-video-frame').src = url;
    openModal('video-modal');
}

// Stop video when modal closes
document.querySelector('#video-modal .close-btn').addEventListener('click', () => {
    document.getElementById('course-video-frame').src = '';
});

// Close modals when clicking outside
window.onclick = function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.style.display = "none";
        // If it's video modal, stop video
        if(event.target.id === 'video-modal') {
            document.getElementById('course-video-frame').src = '';
        }
    }
}
