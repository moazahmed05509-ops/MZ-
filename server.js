const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET_KEY = 'mz_super_secret_key_2026'; // In a real app, use environment variables

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname)); // Serve static files from current directory

// Default route to serve the main HTML file
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'mz-company.html'));
});

// Database Setup
const db = new sqlite3.Database('./database.sqlite', (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        
        // Create Users Table
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE,
            password TEXT
        )`);

        // Create Purchases Table
        db.run(`CREATE TABLE IF NOT EXISTS purchases (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            website_name TEXT,
            price INTEGER,
            purchase_date DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id)
        )`);

        // Create Courses Table
        db.run(`CREATE TABLE IF NOT EXISTS courses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT,
            description TEXT,
            language TEXT,
            price INTEGER,
            video_url TEXT,
            image_url TEXT
        )`, (err) => {
            if (!err) {
                // Seed data if empty
                db.get("SELECT COUNT(*) as count FROM courses", (err, row) => {
                    if (row && row.count === 0) {
                        const stmt = db.prepare("INSERT INTO courses (title, description, language, price, video_url, image_url) VALUES (?, ?, ?, ?, ?, ?)");
                        stmt.run("Mastering JavaScript", "تعلم الجافا سكريبت من الصفر للاحتراف", "JavaScript", 500, "https://www.youtube.com/embed/W6NZfCO5SIk", "https://upload.wikimedia.org/wikipedia/commons/6/6a/JavaScript-logo.png");
                        stmt.run("Python for Data Science", "كورس بايثون شامل لتحليل البيانات", "Python", 600, "https://www.youtube.com/embed/kqtD5dpn9C8", "https://upload.wikimedia.org/wikipedia/commons/c/c3/Python-logo-notext.svg");
                        stmt.run("C++ Fundamentals", "أساسيات لغة سي بلس بلس", "C++", 400, "https://www.youtube.com/embed/vLnPwxZdW4Y", "https://upload.wikimedia.org/wikipedia/commons/1/18/ISO_C%2B%2B_Logo.svg");
                        stmt.finalize();
                    }
                });
            }
        });

        // Create Course Purchases Table
        db.run(`CREATE TABLE IF NOT EXISTS course_purchases (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            course_id INTEGER,
            price INTEGER,
            purchase_date DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id),
            FOREIGN KEY(course_id) REFERENCES courses(id)
        )`);
    }
});

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (token == null) return res.status(401).json({ error: 'غير مصرح لك بالدخول' });

    jwt.verify(token, SECRET_KEY, (err, user) => {
        if (err) return res.status(403).json({ error: 'الجلسة انتهت، يرجى تسجيل الدخول مجدداً' });
        req.user = user;
        next();
    });
};

// --- API Endpoints ---

// Register
app.post('/api/register', async (req, res) => {
    const { username, password } = req.body;
    
    if (!username || !password) {
        return res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور' });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const stmt = db.prepare('INSERT INTO users (username, password) VALUES (?, ?)');
        
        stmt.run([username, hashedPassword], function(err) {
            if (err) {
                if (err.message.includes('UNIQUE')) {
                    return res.status(400).json({ error: 'اسم المستخدم موجود بالفعل' });
                }
                return res.status(500).json({ error: 'حدث خطأ أثناء التسجيل' });
            }
            
            // Create token after successful registration
            const token = jwt.sign({ id: this.lastID, username }, SECRET_KEY, { expiresIn: '24h' });
            res.status(201).json({ message: 'تم إنشاء الحساب بنجاح', token, username });
        });
    } catch (err) {
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// Login
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور' });
    }

    db.get('SELECT * FROM users WHERE username = ?', [username], async (err, user) => {
        if (err) return res.status(500).json({ error: 'حدث خطأ في الخادم' });
        if (!user) return res.status(400).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });

        try {
            if (await bcrypt.compare(password, user.password)) {
                const token = jwt.sign({ id: user.id, username: user.username }, SECRET_KEY, { expiresIn: '24h' });
                res.json({ message: 'تم تسجيل الدخول بنجاح', token, username: user.username });
            } else {
                res.status(400).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
            }
        } catch (err) {
            res.status(500).json({ error: 'حدث خطأ في الخادم' });
        }
    });
});

// Get Current User Info
app.get('/api/me', authenticateToken, (req, res) => {
    res.json({ username: req.user.username });
});

// --- Promo Codes Database (In-Memory for simulation) ---
const PROMO_CODES = {
    'MZ2026': 0.8, // 20% discount (price * 0.8)
    'FREE': 0.0,   // 100% discount
    'MZ50': 0.5    // 50% discount
};

// Validate Promo Code
app.post('/api/apply-promo', authenticateToken, (req, res) => {
    const { promo_code, original_price } = req.body;
    
    if (!promo_code || original_price === undefined) {
        return res.status(400).json({ error: 'بيانات غير مكتملة' });
    }

    const code = promo_code.toUpperCase();
    if (PROMO_CODES[code] !== undefined) {
        const discountFactor = PROMO_CODES[code];
        const final_price = Math.round(original_price * discountFactor);
        return res.json({ valid: true, final_price });
    } else {
        return res.status(400).json({ error: 'كود الخصم غير صحيح أو منتهي الصلاحية' });
    }
});

// Make a Purchase
app.post('/api/purchase', authenticateToken, (req, res) => {
    const { website_name, original_price, payment_method, payment_details, promo_code } = req.body;
    
    if (!website_name || original_price === undefined || !payment_method || !payment_details) {
        return res.status(400).json({ error: 'بيانات الشراء غير مكتملة' });
    }

    let final_price = original_price;

    // Apply promo code if provided
    if (promo_code) {
        const code = promo_code.toUpperCase();
        if (PROMO_CODES[code] !== undefined) {
            final_price = Math.round(original_price * PROMO_CODES[code]);
        }
    }

    // Strict Backend Validation for Payment Details
    if (payment_method === 'credit_card') {
        const isValidCard = /^\d{16}$/.test(payment_details);
        if (!isValidCard) {
            return res.status(400).json({ error: 'رقم البطاقة الائتمانية غير صحيح! يجب أن يتكون من 16 رقماً فقط.' });
        }
    } else if (payment_method === 'instapay' || payment_method === 'vodafone_cash') {
        const isValidPhone = /^01[0125]\d{8}$/.test(payment_details);
        if (!isValidPhone) {
            return res.status(400).json({ error: 'رقم الهاتف غير صحيح! يرجى إدخال رقم محمول مصري صحيح (مثل: 01012345678).' });
        }
    } else {
         return res.status(400).json({ error: 'وسيلة الدفع غير مدعومة.' });
    }

    const stmt = db.prepare('INSERT INTO purchases (user_id, website_name, price) VALUES (?, ?, ?)');
    stmt.run([req.user.id, website_name, final_price], function(err) {
        if (err) {
            return res.status(500).json({ error: 'حدث خطأ أثناء إتمام عملية الشراء' });
        }
        res.status(201).json({ message: 'تمت عملية الشراء بنجاح! مبروك موقعك الجديد.' });
    });
});

// Get User Purchases
app.get('/api/purchases', authenticateToken, (req, res) => {
    db.all('SELECT * FROM purchases WHERE user_id = ? ORDER BY purchase_date DESC', [req.user.id], (err, rows) => {
        if (err) return res.status(500).json({ error: 'حدث خطأ أثناء جلب المشتريات' });
        res.json(rows);
    });
});

// --- Learning Platform Endpoints ---

// Get All Courses
app.get('/api/courses', (req, res) => {
    db.all('SELECT * FROM courses', [], (err, rows) => {
        if (err) return res.status(500).json({ error: 'حدث خطأ أثناء جلب الكورسات' });
        res.json(rows);
    });
});

// Purchase Course
app.post('/api/purchase-course', authenticateToken, (req, res) => {
    const { course_id, payment_method, payment_details, promo_code } = req.body;
    
    if (!course_id || !payment_method || !payment_details) {
        return res.status(400).json({ error: 'بيانات الشراء غير مكتملة' });
    }

    db.get('SELECT price FROM courses WHERE id = ?', [course_id], (err, course) => {
        if (err || !course) return res.status(404).json({ error: 'الكورس غير موجود' });

        let final_price = course.price;

        if (promo_code) {
            const code = promo_code.toUpperCase();
            if (PROMO_CODES[code] !== undefined) {
                final_price = Math.round(course.price * PROMO_CODES[code]);
            }
        }

        // Strict Backend Validation for Payment Details
        if (payment_method === 'credit_card') {
            const isValidCard = /^\d{16}$/.test(payment_details);
            if (!isValidCard) return res.status(400).json({ error: 'رقم البطاقة الائتمانية غير صحيح! يجب أن يتكون من 16 رقماً فقط.' });
        } else if (payment_method === 'instapay' || payment_method === 'vodafone_cash') {
            const isValidPhone = /^01[0125]\d{8}$/.test(payment_details);
            if (!isValidPhone) return res.status(400).json({ error: 'رقم الهاتف غير صحيح! يرجى إدخال رقم محمول مصري صحيح (مثل: 01012345678).' });
        } else {
             return res.status(400).json({ error: 'وسيلة الدفع غير مدعومة.' });
        }

        const stmt = db.prepare('INSERT INTO course_purchases (user_id, course_id, price) VALUES (?, ?, ?)');
        stmt.run([req.user.id, course_id, final_price], function(err) {
            if (err) return res.status(500).json({ error: 'حدث خطأ أثناء إتمام عملية الشراء' });
            res.status(201).json({ message: 'تم شراء الكورس بنجاح! يمكنك الآن مشاهدته.' });
        });
    });
});

// Get My Courses
app.get('/api/my-courses', authenticateToken, (req, res) => {
    const query = `
        SELECT c.id, c.title, c.description, c.language, c.video_url, c.image_url, cp.purchase_date 
        FROM courses c 
        JOIN course_purchases cp ON c.id = cp.course_id 
        WHERE cp.user_id = ? 
        ORDER BY cp.purchase_date DESC
    `;
    db.all(query, [req.user.id], (err, rows) => {
        if (err) return res.status(500).json({ error: 'حدث خطأ أثناء جلب كورساتك' });
        res.json(rows);
    });
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
