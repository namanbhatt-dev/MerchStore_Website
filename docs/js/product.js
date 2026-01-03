async function updateAuthState() {
  try {
    const response1 = await fetch('/debug/user', { credentials: 'include' });
    const response = await fetch('/api/cart', { credentials: 'include' });
    const isAuthenticated = response.ok;
    const authData = await response1.json();
    const user = authData.user;
    const isAdmin = isAuthenticated && (await fetch('/admin/products', { credentials: 'include' })).ok;
    
    const welcomeMessage = document.getElementById('welcomeMessage');
    const loginLink = document.getElementById('loginLink');
    const logoutLink = document.getElementById('logoutLink');
    const adminLink = document.getElementById('adminLink');
    const ordersLink = document.getElementById('ordersLink');
    const notificationsLink = document.getElementById('notificationsLink');
    const historyLink = document.getElementById('historyLink');
    const cartToggle = document.getElementById('cartToggle');
    
    if (isAuthenticated) {
      welcomeMessage.textContent = `Welcome, ${user.nickname || user.name || user.email}`;
      loginLink.style.display = 'none';
      logoutLink.style.display = 'block';
      cartToggle.style.display = 'inline-block';
      adminLink.style.display = isAdmin ? 'block' : 'none';
      ordersLink.style.display = 'block';
      notificationsLink.style.display = 'block';
      historyLink.style.display = 'block';
    } else {
      welcomeMessage.textContent = 'Welcome, Guest!';
      loginLink.style.display = 'block';
      logoutLink.style.display = 'none';
      adminLink.style.display = 'none';
      ordersLink.style.display = 'none';
      notificationsLink.style.display = 'none';
      historyLink.style.display = 'none';
      cartToggle.style.display = 'none';
    }
    
    if (!isAuthenticated) {
      document.getElementById('cart').classList.remove('visible');
    }
  } catch (error) {
    console.error('Auth check failed:', error);
  }
}

async function updateCartDisplay() {
  try {
    const response = await fetch('/api/cart', { credentials: 'include', cache: 'no-cache' });
    const cart = await response.json();

    let html = '';
    cart.forEach(item => {
      html += `
        <div class="cart-item border-bottom py-2">
          <div class="d-flex justify-content-between align-items-center">
            <div>
              <h6 class="mb-1">${item.name}</h6>
              <small>$${item.original_price} x ${item.quantity}</small>
            </div>
            <div class="d-flex align-items-center">
              <select class="quantity-select form-control form-control-sm mr-2" style="width: 60px;">
                ${Array.from({length: item.quantity}, (_, i) => `
                  <option value="${i + 1}">${i + 1}</option>
                `).join('')}
              </select>
              <button onclick="removeFromCart(${item.id})" class="btn btn-sm btn-outline-dark paik">
                Remove
              </button>
            </div>
          </div>
        </div>
      `;
    });

    document.getElementById('cartItems').innerHTML = html || '<p>Your cart is empty</p>';
  } catch (error) {
    console.error('Cart error:', error);
  }
}

async function removeFromCart(productId) {
  try {
    const cartItem = event.target.closest('.cart-item');
    const quantitySelector = cartItem.querySelector('.quantity-select');
    const quantity = quantitySelector.value;

    const response = await fetch(`/api/cart/${productId}?quantity=${quantity}`, {
      method: 'DELETE',
      credentials: 'include'
    });

    if (response.ok) {
      await updateCartDisplay();
    } else {
      console.error('Failed to remove items');
    }
  } catch (error) {
    console.error('Remove error:', error);
  }
}

async function loadProductTypes() {
  try {
    const response = await fetch('/product-types');
    const types = await response.json();

    let html = types.map(type => `
      <a href="/?type=${type}" class="menu-item">
        ${type.charAt(0).toUpperCase() + type.slice(1)}
      </a>
    `).join('');

    document.getElementById('menuItems').innerHTML = html;
  } catch (error) {
    console.error('Error loading product types:', error);
  }
}

function toggleMenu() {
  const menu = document.getElementById('sideMenu');
  const container = document.querySelector('.container-fluid');
  const menuToggle = document.getElementById('menuToggle');
  menu.classList.toggle('open');
  container.classList.toggle('menu-open');
  if (menu.classList.contains('open')) {
    menuToggle.style.display = 'none';
  } else {
    menuToggle.style.display = 'block';
  }
}

document.getElementById('menuToggle').addEventListener('click', toggleMenu);
document.getElementById('closeMenu').addEventListener('click', toggleMenu);

document.addEventListener('click', (e) => {
  const menu = document.getElementById('sideMenu');
  const container = document.querySelector('.container-fluid');
  
  if (!e.target.closest('#sideMenu') && 
      !e.target.closest('#menuToggle') &&
      menu.classList.contains('open')) {
    toggleMenu();
  }
});

async function showNotifications() {
  try {
    const response = await fetch('/api/notifications', { credentials: 'include' });
    if (!response.ok) {
      throw new Error('Failed to fetch notifications');
    }
    const notifications = await response.json();

    let html = '';
    notifications.forEach(notif => {
      html += `
        <div class="alert alert-info" role="alert">
          ${notif.message} - ${new Date(notif.created_at).toLocaleString()}
        </div>
      `;
    });

    document.getElementById('notificationsList').innerHTML = html || '<p1>No notifications</p1>';
    $('#notificationsModal').modal('show');
  } catch (error) {
    console.error('Error fetching notifications:', error);
    alert('Failed to load notifications');
  }
}

async function showBrowsingHistory() {
  try {
    const response = await fetch('/history', { credentials: 'include' });
    if (!response.ok) throw new Error('Failed to fetch history');
    const history = await response.json();

    const uniqueProducts = new Map();
    history.forEach(item => {
      if (!uniqueProducts.has(item.id)) {
        uniqueProducts.set(item.id, item);
      }
    });

    let html = '<h7>Recently Viewed Items</h7>';
    uniqueProducts.forEach(item => {
      html += `
        <div class="card mb-2">
          <div class="card-body">
            <h7>${item.name}</h7>
            <p class="mb-0 text-muted small">
              Last viewed: ${new Date(item.viewed_at).toLocaleString()}
            </p>
            <button onclick="goToProductPage(${item.id})" 
                    class="btn btn-sm btn-primary mt-2">
              View Product
            </button>
          </div>
        </div>
      `;
    });

    const modalContent = `
      <div class="modal fade" id="historyModal" tabindex="-1">
        <div class="modal-dialog modal-dialog-scrollable">
          <div class="modal-content">
            <div class="modal-header">
              <h7 class="modal-title">Browsing History</h7>
              <button type="button" class="close" data-dismiss="modal">
                <span>&times;</span>
              </button>
            </div>
            <div class="modal-body">
              ${history.length ? html : '<p1>No browsing history found</p1>'}
            </div>
          </div>
        </div>
      </div>
    `;

    const existingModal = document.getElementById('historyModal');
    if (existingModal) existingModal.remove();
    
    document.body.insertAdjacentHTML('beforeend', modalContent);
    $('#historyModal').modal('show');
  } catch (error) {
    console.error('History error:', error);
    alert('Failed to load browsing history');
  }
}

function goToProductPage(productId) {
  window.location.href = `product.html?id=${productId}`;
}

async function loadProductDetails() {
  const urlParams = new URLSearchParams(window.location.search);
  const productId = urlParams.get('id');

  try {
    const response = await fetch(`/products/${productId}`);
    const product = await response.json();
    
    // Sort reviews by date descending to show newest first
    product.reviews.sort((a, b) => new Date(b.date) - new Date(a.date));
    
    // Format dates for display
    product.reviews.forEach(review => {
      review.date = new Date(review.date).toLocaleDateString();
    });

    const html = `
      <div class="product-container">
        <div class="product-image-container reveal">
          ${product.additionalImages && product.additionalImages.length > 0 ? `
            <div id="productCarousel" class="carousel slide" data-ride="carousel">
              <ol class="carousel-indicators">
                <li data-target="#productCarousel" data-slide-to="0" class="active"></li>
                ${product.additionalImages.map((_, index) => `
                  <li data-target="#productCarousel" data-slide-to="${index + 1}"></li>
                `).join('')}
              </ol>
              <div class="carousel-inner">
                <div class="carousel-item active">
                  <img src="${product.image_url}" class="d-block w-100" alt="${product.name}">
                </div>
                ${product.additionalImages.map(img => `
                  <div class="carousel-item">
                    <img src="${img}" class="d-block w-100" alt="${product.name}">
                  </div>
                `).join('')}
              </div>
              <a class="carousel-control-prev" href="#productCarousel" role="button" data-slide="prev">
                <span class="carousel-control-prev-icon" aria-hidden="true"></span>
                <span class="sr-only">Previous</span>
              </a>
              <a class="carousel-control-next" href="#productCarousel" role="button" data-slide="next">
                <span class="carousel-control-next-icon" aria-hidden="true"></span>
                <span class="sr-only">Next</span>
              </a>
            </div>
          ` : `
            <img src="${product.image_url}" class="product-image" alt="${product.name}">
          `}
        </div>
        <div class="product-details reveal">
          <h1>${product.name}</h1>
          <p class="price">$${product.original_price.toFixed(2)}</p>
          <p>${product.description}</p>
          
          ${product.colors.length > 0 ? `
          <div class="options-section">
            <h3>Colors</h3>
            ${product.colors.map(color => `
              <label class="mr-2">
                <input type="radio" name="color" value="${color.trim()}"> ${color.trim()}
              </label>
            `).join('')}
          </div>` : ''}
          
          ${product.sizes.length > 0 ? `
          <div class="options-section">
            <h3>Sizes</h3>
            <select id="sizeSelect" class="form-control w-50">
              ${product.sizes.map(size => `
                <option value="${size.trim()}">${size.trim()}</option>
              `).join('')}
            </select>
          </div>` : ''}
          
          <button onclick="addToCart()" class="btn btn-outline-dark custom-btn mt-3">Add to Cart</button>
          <div id="cartMessage" class="mt-2"></div>
        </div>
      </div>
      <div class="review-section mt-4 reveal">
        <h2>Reviews <button id="toggleReviews" class="btn btn-outline-dark custom-btn btn-sm" style="${product.reviews.length > 2 ? '' : 'display: none;'}">Show All</button></h2>
        <div id="reviewsList">
          ${product.reviews.map((review, index) => `
            <div class="review-card ${index >= 2 ? 'hidden' : ''}">
              <h4>${review.user_name} (${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)})</h4>
              <p>${review.comment}</p>
              <small>${review.date}</small>
            </div>
          `).join('')}
        </div>
        <h3>Write a Review</h3>
        <form onsubmit="submitReview(event)">
          <div class="form-group">
            <input type="text" name="name" placeholder="Your Name" class="form-control" required>
          </div>
          <div class="form-group">
            <select name="rating" class="form-control" required>
              <option value="5">★★★★★</option>
              <option value="4">★★★★☆</option>
              <option value="3">★★★☆☆</option>
              <option value="2">★★☆☆☆</option>
              <option value="1">★☆☆☆☆</option>
            </select>
          </div>
          <div class="form-group">
            <textarea name="comment" placeholder="Your Review" class="form-control" required></textarea>
          </div>
          <button type="submit" class="btn btn-outline-dark custom-btn">Submit Review</button>
        </form>
      </div>
    `;
    document.getElementById('productDetails').innerHTML = html;

    // Add event listener for toggle button if it exists
    const toggleButton = document.getElementById('toggleReviews');
    if (toggleButton) {
      toggleButton.addEventListener('click', toggleReviews);
    }

    const images = document.querySelectorAll('.product-image, .carousel-item img');
    images.forEach(img => {
      img.addEventListener('dblclick', function() {
        const src = this.src;
        document.getElementById('zoomedImage').src = src;
        $('#imageZoomModal').modal('show');
      });
    });
  } catch (error) {
    console.error('Error loading product:', error);
  }
}

function toggleReviews() {
  const button = document.getElementById('toggleReviews');
  const allReviews = document.querySelectorAll('.review-card');
  
  if (button.textContent === 'Show All') {
    allReviews.forEach(card => card.classList.remove('hidden'));
    button.textContent = 'Show Less';
  } else {
    allReviews.forEach((card, index) => {
      if (index >= 2) {
        card.classList.add('hidden');
      } else {
        card.classList.remove('hidden');
      }
    });
    button.textContent = 'Show All';
  }
}

function addToCart() {
  const productId = getProductId();
  const colorOptions = document.querySelectorAll('input[name="color"]');
  const sizeSelect = document.getElementById('sizeSelect');
  let validationPassed = true;

  if (colorOptions.length > 0) {
    const selectedColor = document.querySelector('input[name="color"]:checked');
    if (!selectedColor) {
      validationPassed = false;
    }
  }

  if (sizeSelect && sizeSelect.value === '') {
    validationPassed = false;
  }

  if (!validationPassed) {
    document.getElementById('cartMessage').textContent = 'Please select the size and color to add to cart';
    return;
  } else if (validationPassed) {
    document.getElementById('cartMessage').textContent = 'Adding item to cart...';
  }

  setTimeout(() => {
    document.getElementById('cartMessage').textContent = '';
  }, 2000);

  fetch('/api/cart', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ product_id: productId, quantity: 1 })
  })
  .then(response => {
    if (response.status === 401) {
      alert('Please login to add items to cart');
      window.location.href = '/login';
    } else if (response.ok) {
      updateCartDisplay();
      showCartIfOpen();
    } else {
      alert('Failed to add item to cart');
    }
  })
  .catch(error => console.error('Error:', error));
}

function showCartIfOpen() {
  const cart = document.getElementById('cart');
  if (cart.classList.contains('visible')) {
    updateCartDisplay();
  }
}

function appendReview(review) {
  const reviewsList = document.getElementById('reviewsList');
  const safeReview = {
    user_name: review.user_name || 'Anonymous',
    rating: review.rating !== undefined ? Math.max(1, Math.min(5, review.rating)) : 5,
    comment: review.comment || 'No comment provided',
    date: review.date && !isNaN(new Date(review.date).getTime()) 
      ? new Date(review.date).toLocaleDateString() 
      : 'Just now'
  };

  const reviewHtml = `
    <div class="review-card">
      <h4>${safeReview.user_name} (${'★'.repeat(safeReview.rating)}${'☆'.repeat(5 - safeReview.rating)})</h4>
      <p>${safeReview.comment}</p>
      <small>${safeReview.date}</small>
    </div>
  `;
  reviewsList.insertAdjacentHTML('afterbegin', reviewHtml);

  // Adjust visibility after adding a new review
  const toggleButton = document.getElementById('toggleReviews');
  const allReviews = document.querySelectorAll('.review-card');
  if (allReviews.length > 2) {
    toggleButton.style.display = 'inline-block';
    if (toggleButton.textContent === 'Show All') {
      allReviews.forEach((card, index) => {
        if (index >= 2) {
          card.classList.add('hidden');
        } else {
          card.classList.remove('hidden');
        }
      });
    }
  } else {
    toggleButton.style.display = 'none';
  }
}

async function submitReview(event) {
  event.preventDefault();
  const formData = new FormData(event.target);
  const review = {
    user_name: formData.get('name'),
    rating: parseInt(formData.get('rating')),
    comment: formData.get('comment')
  };

  try {
    const response = await fetch(`/products/${getProductId()}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(review)
    });

    if (response.ok) {
      const newReview = await response.json();
      console.log('Server response:', newReview);

      const normalizedReview = {
        user_name: newReview.user_name || review.user_name || 'Anonymous',
        rating: newReview.rating !== undefined ? newReview.rating : review.rating,
        comment: newReview.comment || review.comment || '',
        date: newReview.date || new Date().toISOString()
      };

      appendReview(normalizedReview);
      event.target.reset();
      alert('Review submitted successfully!');
    } else {
      const errorData = await response.json();
      console.error('Server error:', errorData);
      alert('Failed to submit review: ' + (errorData.message || 'Unknown error'));
    }
  } catch (error) {
    console.error('Error submitting review:', error);
    alert('Error submitting review');
  }
}

function getProductId() {
  return new URLSearchParams(window.location.search).get('id');
}

document.getElementById('cartToggle').addEventListener('click', function() {
  const cart = document.getElementById('cart');
  cart.classList.toggle('visible');
  if (cart.classList.contains('visible')) {
    updateCartDisplay();
  }
});

async function showOrders() {
  try {
    const response = await fetch('/orders1', { credentials: 'include' });
    if (!response.ok) {
      throw new Error('Failed to fetch orders');
    }
    const orders = await response.json();

    let html = '<h7>Your Orders</h7>';
    if (orders.length === 0) {
      html += '<p1>No orders found</p1>';
    } else {
      orders.forEach(order => {
        html += `
          <div class="card mb-2">
            <div class="card-body">
              <h6>Order #${order.id}</h6>
              <p class="mb-0">Total: $${order.total_price.toFixed(2)}</p>
              <p class="mb-0">Date: ${new Date(order.created_at).toLocaleString()}</p>
            </div>
          </div>
        `;
      });
    }

    const modalContent = `
      <div class="modal fade" id="ordersModal" tabindex="-1">
        <div class="modal-dialog modal-dialog-scrollable">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">Your Orders</h5>
              <button type="button" class="close" data-dismiss="modal">
                <span>&times;</span>
              </button>
            </div>
            <div class="modal-body">
              ${html}
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-dismiss="modal">Close</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const existingModal = document.getElementById('ordersModal');
    if (existingModal) existingModal.remove();
    document.body.insertAdjacentHTML('beforeend', modalContent);
    $('#ordersModal').modal('show');
  } catch (error) {
    console.error('Error fetching orders:', error);
    alert('Failed to load orders');
  }
}

function navigateBack() {
  document.querySelector('.container-fluid').classList.add('slide-out');
  
  setTimeout(() => {
    window.location.href = '/';
  }, 500);
  
  return false;
}

async function loadSimilarProducts() {
  try {
    const currentProductId = getProductId();
    const response = await fetch('/products');
    const allProducts = await response.json();
    const filteredProducts = allProducts.filter(product => product.id !== currentProductId);
    const similarProducts = getRandomProducts(filteredProducts, 10);
    displaySimilarProducts(similarProducts);
  } catch (error) {
    console.error('Error loading similar products:', error);
  }
}

function getRandomProducts(products, count) {
  const shuffled = products.sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

function displaySimilarProducts(products) {
  const html = `
    <div class="similar-products-header d-flex justify-content-between align-items-center">
      <h2>Similar Products</h2>
      ${products.length > 4 ? '<button id="toggleSimilarProducts" class="btn btn-outline-dark custom-btn">Show More</button>' : ''}
    </div>
    <div class="similar-products-grid">
      ${products.map((product, index) => `
        <div class="similar-product-card reveal ${index >= 4 ? 'hidden' : ''}">
          <img src="${product.image_url}" alt="${product.name}" class="similar-product-image">
          <h3>${product.name}</h3>
          <p>$${product.original_price.toFixed(2)}</p>
          <a href="/product.html?id=${product.id}" class="btn btn-outline-dark custom-btn">View Product</a>
        </div>
      `).join('')}
    </div>
  `;
  document.getElementById('similarProducts').innerHTML = html;
  if (products.length > 4) {
    document.getElementById('toggleSimilarProducts').addEventListener('click', toggleSimilarProducts);
  }
}

function toggleSimilarProducts() {
  const hiddenProducts = document.querySelectorAll('.similar-product-card.hidden');
  const button = document.getElementById('toggleSimilarProducts');
  if (hiddenProducts.length > 0) {
    hiddenProducts.forEach(product => product.classList.remove('hidden'));
    button.textContent = 'Show Less';
  } else {
    const allProducts = document.querySelectorAll('.similar-product-card');
    allProducts.forEach((product, index) => {
      if (index >= 4) {
        product.classList.add('hidden');
      }
    });
    button.textContent = 'Show More';
  }
}

function initProductScrollAnimations() {
  const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -100px 0px'
  };
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      } else {
        entry.target.classList.remove('visible');
      }
    });
  }, observerOptions);
  document.querySelectorAll('.reveal').forEach(element => {
    revealObserver.observe(element);
  });
}

window.addEventListener('load', async () => {
  updateAuthState();
  loadProductTypes();
  await loadProductDetails();
  await loadSimilarProducts();
  initProductScrollAnimations();
});