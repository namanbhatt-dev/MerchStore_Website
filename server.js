const express = require('express');
const multer = require('multer');
const path = require('path');
const mysql = require('mysql2');
const cors = require('cors');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: process.env.DB_PASSWORD,
  database: 'merch_store',
  namedPlaceholders: true,
  decimalNumbers: true,
  dateStrings: true,
  typeCast: function (field, next) {
    if (field.type === 'JSON') {
      return JSON.parse(field.string());
    }
    return next();
  }
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, 'public', 'images'));
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueName + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 }
});

const Razorpay = require('razorpay');
const crypto = require('crypto');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const { auth } = require('express-openid-connect');
const sha256 = require('sha256');

const config = {
  authRequired: false,
  auth0Logout: true,
  secret: process.env.AUTH0_SECRET,
  baseURL: process.env.BASE_URL || 'http://localhost:5000',
  clientID: 'xNijACTyApRKBtBN0zNghXqqWv7sLJpb',
  issuerBaseURL: 'https://naman0101.us.auth0.com',
  authorizationParams: {
    scope: 'openid profile email'
  }
};

app.use(auth(config));

app.get('/debug/user', (req, res) => {
  res.json({
    isAuthenticated: req.oidc.isAuthenticated(),
    user: req.oidc.user
  });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use('/images', express.static(path.join(__dirname, 'public', 'images')));

app.get('/product-types', (req, res) => {
  db.query('SELECT DISTINCT type FROM products', (err, results) => {
    if(err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Failed to fetch product types' });
    }
    res.json(results.map(item => item.type));
  });
});

app.get('/products', (req, res) => {
  const type = req.query.type;
  const search = req.query.search;
  let query = `SELECT 
    p.id, 
    p.name, 
    COALESCE(NULLIF(p.description, ''), 'No description available') AS description,
    p.original_price, 
    p.image_url, 
    p.type,
    (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY id ASC LIMIT 1) as additional_image
    FROM products p`;
  const params = [];
  
  if(type) {
    query += ' WHERE p.type = ?';
    params.push(type);
  }
  if (search && search.trim() !== '') {
    const searchPattern = `%${search}%`;
    if (type) {
      query += ' AND (p.name LIKE ? OR p.description LIKE ?)';
    } else {
      query += ' WHERE (p.name LIKE ? OR p.description LIKE ?)';
    }
    params.push(searchPattern, searchPattern);
  }

  db.query(query, params, (err, results) => {
    if(err) throw err;
    const processed = results.map(product => ({
      ...product,
      original_price: Number(product.original_price),
      additional_image: product.additional_image || null
    }));
    res.json(processed);
  });
});

app.get('/products/popular', (req, res) => {
  db.query(`
    SELECT 
      p.*, 
      (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY id ASC LIMIT 1) as additional_image
    FROM products p 
    WHERE p.popular = TRUE
  `, (err, results) => {
    if (err) {
      console.error('Error fetching popular products:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    const processed = results.map(product => ({
      ...product,
      original_price: Number(product.original_price),
      colors: product.colors ? product.colors.split(',') : [],
      sizes: product.sizes ? product.sizes.split(',') : [],
      additional_image: product.additional_image || null
    }));
    res.json(processed);
  });
});

app.get('/products/search-suggestions', async (req, res) => {
  const query = req.query.query;
  if (!query || query.trim() === '') {
    return res.json([]);
  }
  try {
    const [products] = await db.promise().query(
      'SELECT DISTINCT name FROM products WHERE name LIKE ? LIMIT 5',
      [`%${query}%`]
    );
    let suggestions = products.map(item => ({ type: 'product', value: item.name }));

    if (req.oidc.isAuthenticated()) {
      const profileOptions = ['Orders', 'Notifications', 'Browsing History'];
      profileOptions.forEach(option => {
        if (option.toLowerCase().includes(query.toLowerCase())) {
          suggestions.push({ type: 'profile', value: option });
        }
      });
    }

    if ('contact us'.toLowerCase().includes(query.toLowerCase())) {
      suggestions.push({ type: 'contact', value: 'Contact Us' });
    }

    res.json(suggestions);
  } catch (err) {
    console.error('Search suggestions error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

app.get('/products/:id', async (req, res) => {
  const productId = req.params.id;

  if (req.oidc.isAuthenticated()) {
    try {
      const userId = await ensureUserExists(req.oidc.user);
      db.query(
        'INSERT INTO browsing_history (user_id, product_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE viewed_at = CURRENT_TIMESTAMP',
        [userId, productId]
      );
    } catch (error) {
      console.error('Error logging browsing history:', error);
    }
  }

  db.query('SELECT * FROM products WHERE id = ?', [productId], (err, productResults) => {
    if (err) {
      console.error('Product query error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    if (productResults.length === 0) return res.status(404).json({ error: 'Product not found' });

    db.query('SELECT user_name, rating, comment, created_at FROM product_reviews WHERE product_id = ?', 
      [productId], 
      (err, reviewResults) => {
        if (err) {
          console.error('Review query error:', err);
          return res.status(500).json({ error: 'Database error' });
        }

        db.query('SELECT image_url FROM product_images WHERE product_id = ?', [productId], (err, imageResults) => {
          if (err) {
            console.error('Image query error:', err);
            return res.status(500).json({ error: 'Database error' });
          }

          const additionalImages = imageResults.map(img => img.image_url);

          try {
            const product = {
              ...productResults[0],
              colors: productResults[0].colors ? productResults[0].colors.split(',') : [],
              sizes: productResults[0].sizes ? productResults[0].sizes.split(',') : [],
              reviews: reviewResults.map(review => ({
                ...review,
                date: new Date(review.created_at).toISOString()
              })),
              additionalImages: additionalImages
            };
            res.json(product);
          } catch (parseError) {
            console.error('Data processing error:', parseError);
            res.status(500).json({ error: 'Data processing error' });
          }
        });
      });
  });
});

app.post('/products/:id/reviews', (req, res) => {
  const { user_name, rating, comment } = req.body;
  
  if(![1,2,3,4,5].includes(Number(rating))) {
    return res.status(400).json({ error: 'Invalid rating' });
  }

  db.query(
    'INSERT INTO product_reviews (product_id, user_name, rating, comment) VALUES (?, ?, ?, ?)',
    [req.params.id, user_name, rating, comment],
    (err, result) => {
      if(err) {
        console.error('Review insert error:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ message: 'Review added successfully' });
    }
  );
});

const ensureUserExists = async (auth0User) => {
  return new Promise((resolve, reject) => {
    db.query(
      'INSERT IGNORE INTO users (auth0_id, email) VALUES (?, ?)',
      [auth0User.sub, auth0User.email],
      (err, result) => {
        if(err) return reject(err);
        db.query('SELECT id FROM users WHERE auth0_id = ?', [auth0User.sub], (err, results) => {
          if(err) return reject(err);
          resolve(results[0].id);
        });
      }
    );
  });
};

app.get('/api/cart', async (req, res) => {
  if(!req.oidc.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
  
  try {
    const userId = await ensureUserExists(req.oidc.user);
    db.query(
      `SELECT p.id, p.name, p.image_url, p.original_price, c.quantity 
       FROM carts c
       JOIN products p ON c.product_id = p.id
       WHERE c.user_id = ?`,
      [userId],
      (err, results) => {
        if(err) throw err;
        res.json(results);
      }
    );
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/cart', async (req, res) => {
  if(!req.oidc.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
  
  const { product_id, quantity } = req.body;
  try {
    const userId = await ensureUserExists(req.oidc.user);
    db.query(
      `INSERT INTO carts (user_id, product_id, quantity)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
      [userId, product_id, quantity],
      (err, result) => {
        if(err) throw err;
        res.json({ message: 'Item added to cart' });
      }
    );
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/orders', async (req, res) => {
  if(!req.oidc.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const userId = await ensureUserExists(req.oidc.user);
    const { items, total } = req.body;
    
    db.beginTransaction(async (err) => {
      const [order] = await db.promise().query(
        'INSERT INTO orders (user_id, total_price) VALUES (?, ?)',
        [userId, total]
      );
      
      await db.promise().query(
        'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES ?',
        [items.map(item => [
          order.insertId,
          item.product_id,
          item.quantity,
          item.price
        ])]
      );
      
      await db.promise().query(
        'DELETE FROM carts WHERE user_id = ?',
        [userId]
      );
      
      db.commit();
      res.json({ message: 'Order placed successfully!', orderId: order.insertId });
    });
  } catch (error) {
    db.rollback();
    res.status(500).json({ error: 'Order failed' });
  }
});

app.delete('/api/cart/:itemId', async (req, res) => {
  if (!req.oidc.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const userId = await ensureUserExists(req.oidc.user);
    const productId = req.params.itemId;
    const removeQuantity = parseInt(req.query.quantity) || 1;

    const [currentQtyResult] = await db.promise().query(
      'SELECT quantity FROM carts WHERE user_id = ? AND product_id = ?',
      [userId, productId]
    );

    if (currentQtyResult.length === 0) return res.status(404).json({ error: 'Item not found' });
    
    const currentQty = currentQtyResult[0].quantity;
    
    if (removeQuantity >= currentQty) {
      await db.promise().query(
        'DELETE FROM carts WHERE user_id = ? AND product_id = ?',
        [userId, productId]
      );
    } else {
      await db.promise().query(
        'UPDATE carts SET quantity = quantity - ? WHERE user_id = ? AND product_id = ?',
        [removeQuantity, userId, productId]
      );
    }
    
    res.json({ message: 'Cart updated successfully' });
    
  } catch (error) {
    console.error('Cart removal error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

const isAdmin = (req, res, next) => {
  if (req.oidc.isAuthenticated() && req.oidc.user.email === 'bhattnaman141@gmail.com'.toLowerCase()) {
    next();
  } else {
    res.status(403).json({ error: 'Forbidden: Admin access required' });
  }
};

app.get('/admin', isAdmin, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/admin/products', isAdmin, (req, res) => {
  db.query('SELECT * FROM products', (err, results) => {
    if (err) {
      console.error('Error fetching products:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    const processed = results.map(product => ({
      ...product,
      colors: product.colors ? product.colors.split(',') : [],
      sizes: product.sizes ? product.sizes.split(',') : [],
      original_price: Number(product.original_price),
    }));
    res.json(processed);
  });
});

app.post('/admin/products', isAdmin, upload.fields([
  { name: 'mainImage', maxCount: 1 },
  { name: 'additionalImages', maxCount: 5 }
]), (req, res) => {
  const mainImage = req.files.mainImage ? req.files.mainImage[0] : null;
  const image_url = mainImage ? `/images/${mainImage.filename}` : null;

  const additionalImages = req.files.additionalImages || [];
  const popular = req.body.popular === '1' ? 1 : 0;
  
  db.query(
    'INSERT INTO products (name, description, original_price, image_url, colors, sizes, type, popular) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [
      req.body.name,
      req.body.description,
      req.body.original_price,
      image_url,
      req.body.colors.split(',').join(','),
      req.body.sizes.split(',').join(','),
      req.body.type,
      popular
    ],
    (err, result) => {
      if (err) {
        console.error('Error adding product:', err);
        return res.status(500).json({ error: 'Database error' });
      }

      const productId = result.insertId;

      if (req.files.additionalImages) {
        const additionalImages = req.files.additionalImages;
        additionalImages.forEach((file) => {
          const imageUrl = `/images/${file.filename}`;
          db.query(
            'INSERT INTO product_images (product_id, image_url) VALUES (?, ?)',
            [productId, imageUrl]
          );
        });
      }
      res.json({ message: 'Product added successfully', productId: result.insertId });
    }
  );
});

app.put('/admin/products/:id', isAdmin, upload.fields([
  { name: 'mainImage', maxCount: 1 },
  { name: 'additionalImages', maxCount: 5 }
]), (req, res) => {
  const productId = req.params.id;
  let image_url = req.body.existing_image_url;
  if (req.files.mainImage && req.files.mainImage[0]) {
    image_url = `/images/${req.files.mainImage[0].filename}`;
  }

  const additionalImages = req.files.additionalImages || [];
  const popular = req.body.popular === '1' ? 1 : 0;

  if (req.files.additionalImages) {
    const additionalImages = req.files.additionalImages;
    additionalImages.forEach((file) => {
      const imageUrl = `/images/${file.filename}`;
      db.query(
        'INSERT INTO product_images (product_id, image_url) VALUES (?, ?)',
        [productId, imageUrl]
      );
    });
  }
  db.query(
    'UPDATE products SET name = ?, description = ?, original_price = ?, image_url = ?, colors = ?, sizes = ?, type = ?, popular = ? WHERE id = ?',
    [
      req.body.name,
      req.body.description,
      req.body.original_price,
      image_url,
      req.body.colors.split(',').join(','),
      req.body.sizes.split(',').join(','),
      req.body.type,
      popular,
      productId
    ],
    (err, result) => {
      if (err) {
        console.error('Error updating product:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ message: 'Product updated successfully' });
    }
  );
});

app.delete('/admin/products/:id', isAdmin, async (req, res) => {
  const productId = req.params.id;
  
  try {
    await db.promise().beginTransaction();

    await db.promise().query('DELETE FROM browsing_history WHERE product_id = ?', [productId]);
    await db.promise().query('DELETE FROM product_reviews WHERE product_id = ?', [productId]);
    await db.promise().query('DELETE FROM product_images WHERE product_id = ?', [productId]);
    await db.promise().query('DELETE FROM carts WHERE product_id = ?', [productId]);

    await db.promise().query('DELETE FROM products WHERE id = ?', [productId]);

    await db.promise().commit();
    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    await db.promise().rollback();
    console.error('Error deleting product:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

app.get('/api/notifications', async (req, res) => {
  if (!req.oidc.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const userId = await ensureUserExists(req.oidc.user);
    db.query(
      'SELECT id, message, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC',
      [userId],
      (err, results) => {
        if (err) {
          console.error('Error fetching notifications:', err);
          return res.status(500).json({ error: 'Database error' });
        }
        res.json(results);
      }
    );
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/history', async (req, res) => {
  if (!req.oidc.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const userId = await ensureUserExists(req.oidc.user);
    db.query(
      `SELECT p.id, p.name, p.image_url, p.original_price, MAX(bh.viewed_at) as viewed_at 
       FROM browsing_history bh 
       JOIN products p ON bh.product_id = p.id 
       WHERE bh.user_id = ? 
       GROUP BY bh.product_id 
       ORDER BY viewed_at DESC`,
      [userId],
      (err, results) => {
        if (err) throw err;
        res.json(results);
      }
    );
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/orders1', async (req, res) => {
  if (!req.oidc.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const userId = await ensureUserExists(req.oidc.user);
    db.query(
      'SELECT id, total_price, created_at FROM orders WHERE user_id = ? ORDER BY created_at DESC',
      [userId],
      (err, results) => {
        if (err) {
          console.error('Error fetching orders:', err);
          return res.status(500).json({ error: 'Database error' });
        }
        res.json(results);
      }
    );
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/create-pending-order', async (req, res) => {
  if (!req.oidc.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });

  const { delivery_address, payment_method } = req.body;
  if (!delivery_address || !payment_method) return res.status(400).json({ error: 'Delivery address and payment method are required' });

  try {
    const userId = await ensureUserExists(req.oidc.user);
    const [cartItems] = await db.promise().query(
      `SELECT p.id, p.name, p.original_price, c.quantity 
       FROM carts c
       JOIN products p ON c.product_id = p.id
       WHERE c.user_id = ?`,
      [userId]
    );

    if (cartItems.length === 0) return res.status(400).json({ error: 'Cart is empty' });

    const total = cartItems.reduce((sum, item) => sum + item.original_price * item.quantity, 0);

    const [orderResult] = await db.promise().query(
      'INSERT INTO orders (user_id, total_price, delivery_address, status) VALUES (?, ?, ?, ?)',
      [userId, total, JSON.stringify(delivery_address), 'pending']
    );
    const orderId = orderResult.insertId;

    await db.promise().query(
      'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES ?',
      [cartItems.map(item => [orderId, item.id, item.quantity, item.original_price])]
    );

    await db.promise().query('DELETE FROM carts WHERE user_id = ?', [userId]);

    if (payment_method === 'razorpay') {
      const razorpayOrder = await razorpay.orders.create({
        amount: total * 100,
        currency: 'INR',
        receipt: `receipt_${orderId}`,
      });
      await db.promise().query(
        'UPDATE orders SET payment_provider = ?, payment_order_id = ? WHERE id = ?',
        ['razorpay', razorpayOrder.id, orderId]
      );
      res.json({
        payment_method: 'razorpay',
        order_id: orderId,
        razorpay_order_id: razorpayOrder.id,
        total: total,
      });
    } else if (payment_method === 'stripe') {
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: cartItems.map(item => ({
          price_data: {
            currency: 'inr',
            product_data: {
              name: item.name,
            },
            unit_amount: Math.round(item.original_price * 100),
          },
          quantity: item.quantity,
        })),
        mode: 'payment',
        success_url: `${process.env.BASE_URL}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.BASE_URL}/payment-cancel`,
        metadata: {
          order_id: orderId.toString(),
        },
      });
      await db.promise().query(
        'UPDATE orders SET payment_provider = ?, payment_order_id = ? WHERE id = ?',
        ['stripe', session.id, orderId]
      );
      res.json({
        payment_method: 'stripe',
        session_id: session.id,
      });
    } else {
      return res.status(400).json({ error: 'Invalid payment method' });
    }
  } catch (error) {
    console.error('Error creating pending order:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/confirm-order', async (req, res) => {
  if (!req.oidc.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });

  const { order_id, razorpay_payment_id, razorpay_order_id, razorpay_signature } = req.body;

  try {
    const userId = await ensureUserExists(req.oidc.user);
    const [order] = await db.promise().query('SELECT user_id FROM orders WHERE id = ?', [order_id]);
    if (order.length === 0 || order[0].user_id !== userId) {
      return res.status(403).json({ success: false, error: 'Unauthorized' });
    }

    const generatedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(razorpay_order_id + '|' + razorpay_payment_id)
      .digest('hex');

    if (generatedSignature !== razorpay_signature) {
      return res.status(400).json({ success: false, error: 'Invalid signature' });
    }

    await db.promise().query(
      'UPDATE orders SET status = ?, payment_id = ? WHERE id = ?',
      ['paid', razorpay_payment_id, order_id]
    );

    await db.promise().query(
      'INSERT INTO notifications (user_id, message) VALUES (?, ?)',
      [userId, `Your order #${order_id} has been successfully paid.`]
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Error confirming order:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

app.get('/payment-success', async (req, res) => {
  if (!req.oidc.isAuthenticated()) return res.status(401).send('Unauthorized');
  const sessionId = req.query.session_id;
  if (!sessionId) return res.status(400).send('Missing session ID');

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status === 'paid') {
      const orderId = session.metadata.order_id;
      const userId = await ensureUserExists(req.oidc.user);
      const [order] = await db.promise().query('SELECT user_id FROM orders WHERE id = ?', [orderId]);
      if (order.length === 0 || order[0].user_id !== userId) {
        return res.status(403).send('Unauthorized');
      }
      await db.promise().query(
        'UPDATE orders SET status = ?, payment_id = ? WHERE id = ?',
        ['paid', session.payment_intent, orderId]
      );
      await db.promise().query(
        'INSERT INTO notifications (user_id, message) VALUES (?, ?)',
        [userId, `Your order #${orderId} has been successfully paid.`]
      );
      res.redirect('/orders1');
    } else {
      res.send('Payment not successful');
    }
  } catch (error) {
    console.error('Error confirming Stripe payment:', error);
    res.status(500).send('Server error');
  }
});

app.get('/payment-cancel', (req, res) => {
  res.send('Payment cancelled');
});

app.get('/contact.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'contact.html'));
});

app.get('/checkout.html', (req, res) => {
  if (!req.oidc.isAuthenticated()) {
    return res.redirect('/login');
  }
  res.sendFile(path.join(__dirname, 'public', 'checkout.html'));
});

app.post('/api/chat', async (req, res) => {
  const message = req.body.message.toLowerCase();
  
  try {
    const userId = req.oidc.isAuthenticated() ? await ensureUserExists(req.oidc.user) : null;

    if (message.includes('my order') || message.includes('order status')) {
      if (!userId) return res.json({ reply: 'Please log in to view your orders.' });

      const [orders] = await db.promise().query(
        'SELECT id, total_price, created_at, status FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
        [userId]
      );

      if (orders.length === 0) return res.json({ reply: 'You have no recent orders.' });

      const lastOrder = orders[0];
      return res.json({
        reply: `Your most recent order (#${lastOrder.id}) placed on ${new Date(lastOrder.created_at).toLocaleString()} is currently *${lastOrder.status}*. Total: ₹${lastOrder.total_price}`
      });
    }

    const typeMatch = message.match(/(hoodies|tshirts|caps|stickers|general)/i);
    if (typeMatch) {
      const [products] = await db.promise().query(
        'SELECT name FROM products WHERE type = ? LIMIT 3',
        [typeMatch[1]]
      );
      if (products.length) {
        return res.json({ reply: `Here are some ${typeMatch[1]}: ${products.map(p => p.name).join(', ')}` });
      }
    }

    const priceMatch = message.match(/under ?₹?(\d+)/i);
    if (priceMatch) {
      const maxPrice = parseFloat(priceMatch[1]);
      const [products] = await db.promise().query(
        'SELECT name FROM products WHERE original_price <= ? ORDER BY original_price LIMIT 3',
        [maxPrice]
      );
      if (products.length) {
        return res.json({ reply: `Products under ₹${maxPrice}: ${products.map(p => p.name).join(', ')}` });
      }
    }

    if (message.includes('order')) {
      return res.json({ reply: 'You can check your orders under your profile > Orders!' });
    }

    if (message.includes('delivery')) {
      return res.json({ reply: 'Orders are typically delivered within 3–5 business days.' });
    }

    if (message.includes('return')) {
      return res.json({ reply: 'You can return products within 7 days of delivery.' });
    }

    if (message.includes('help')) {
      return res.json({ reply: 'I can help you with product recommendations, order status, and more!' });
    }

    if (message.includes('hi') || message.includes('hello') || message.includes('hey')) {
      return res.json({ reply: 'Hello! How can I assist you today?' });
    }

    const [products] = await db.promise().query(
      `SELECT name FROM products WHERE name LIKE ? LIMIT 3`,
      [`%${message}%`]
    );

    if (products.length > 0) {
      const productNames = products.map(p => p.name).join(', ');
      return res.json({ reply: `Here are some matching products: ${productNames}` });
    }

    return res.json({ reply: 'I\'m not sure how to help with that yet, but we\'re improving every day!' });

  } catch (err) {
    console.error('Chatbot error:', err);
    res.status(500).json({ reply: 'Something went wrong. Please try again later.' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
console.log('Server is running on http://localhost:5000');