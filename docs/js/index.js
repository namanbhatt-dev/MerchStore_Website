document.getElementById('searchToggle').addEventListener('click', function() {
    const searchContainer = document.querySelector('.search-container');
    searchContainer.classList.toggle('active');
    
    if (searchContainer.classList.contains('active')) {
      document.getElementById('searchInput').focus();
    }
  });

  document.addEventListener('click', (e) => {
    const searchContainer = document.querySelector('.search-container');
    if (!e.target.closest('.search-container') && 
        !e.target.closest('#searchToggle') &&
        searchContainer.classList.contains('active')) {
      searchContainer.classList.remove('active');
    }
  });

  const loadingVideo = document.getElementById('loadingVideo');
  const videoSource = document.getElementById('videoSource');

  if (/Android|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)) {
      videoSource.src = 'videos/loadvideo.mp4';
  } else {
      videoSource.src = 'videos/loadtext.mp4';
  }

  loadingVideo.load();

  async function updateAuthState() {
      try {
          const response1 = await fetch('/debug/user', { credentials: 'include' });
          const response = await fetch('/api/cart', { credentials: 'include' });
          const isAuthenticated = response.ok;
          const authData = await response1.json();
          const isAuthenticated1 = authData.isAuthenticated1;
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
                <select class="quantity-select form-control form-control-sm mr-2" 
                        style="width: 60px;">
                  ${Array.from({length: item.quantity}, (_, i) => `
                    <option value="${i + 1}">${i + 1}</option>
                  `).join('')}
                </select>
                <button onclick="removeFromCart(${item.id})" 
                        class="btn btn-sm btn-outline-dark">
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
  
  function goToProductPage(productId) {
    window.location.href = `product.html?id=${productId}`;
  }

  async function loadPopularProducts() {
    try {
      const response = await fetch('/products/popular');
      const products = await response.json();
      const swiperWrapper = document.querySelector('.swiper-wrapper');

      let html = '';
      products.forEach(product => {
        html += `
          <div class="swiper-slide">
            <div class="product-card banner-product-card" onclick="goToProductPage(${product.id})">
              <img src="${product.image_url}" 
                  data-original-src="${product.image_url}"
                  data-hover-image="${product.additional_image || product.image_url}" 
                  class="product-image" 
                  alt="${product.name}">
              <div class="product-info">
                <div class="popular-badge">POPULAR</div>
                <h5 class="product-name">${product.name}</h5>
              </div>
            </div>
          </div>
        `;
      });

      swiperWrapper.innerHTML = html;

      const swiper = new Swiper('.swiper', {
        loop: true,
        slidesPerView: 'auto',
        centeredSlides: true,
        spaceBetween: 20,
        autoplay: {
          delay: 3000,
          disableOnInteraction: false,
        },
        navigation: {
          nextEl: '.swiper-button-next',
          prevEl: '.swiper-button-prev',
        },
        breakpoints: {
          320: { slidesPerView: 1 },
          768: { slidesPerView: 2 },
          1024: { slidesPerView: 3 }
        }
      });

      const swiperContainer = document.querySelector('.swiper');
      
      swiperContainer.addEventListener('mouseenter', function(e) {
        const card = e.target.closest('.banner-product-card');
        if (card) {
          const img = card.querySelector('.product-image');
          if (img) {
            const hoverImg = img.getAttribute('data-hover-image');
            if (hoverImg && hoverImg !== img.src) {
              img.src = hoverImg;
            }
          }
        }
      });

      swiperContainer.addEventListener('mouseleave', function(e) {
        const card = e.target.closest('.banner-product-card');
        if (card) {
          const img = card.querySelector('.product-image');
          if (img) {
            const originalSrc = img.getAttribute('data-original-src');
            if (originalSrc) {
              img.src = originalSrc;
            }
          }
        }
      });

    } catch (error) {
      console.error('Error loading popular products:', error);
    }
  }

  function generateProductCard(product, extraClass = '') {
    return `
      <div class="product-card reveal ${extraClass}" onclick="goToProductPage(${product.id})">
        <img src="${product.image_url}" 
             data-hover-image="${product.additional_image || product.image_url}" 
             class="product-image" 
             alt="${product.name}">
        <div class="product-info">
          <h5 class="product-name">${product.name}</h5>
          <p class="product-description">
            ${product.description ? 
              (product.description.length > 50 ? 
                product.description.substring(0, 50) + '...' : 
                product.description) : 
              'No description available'}
          </p>
          <span class="price">$${(product.original_price || 0).toFixed(2)}</span>
        </div>
      </div>
    `;
  }

  async function loadProducts(url = '/products', isGrouped = false) {
    try {
      const response = await fetch(url);
      const products = await response.json();
      
      const urlParams = new URLSearchParams(url.split('?')[1]);
      const type = urlParams.get('type');
      
      let html = '';
      if (isGrouped) {
        const productsByType = {};
        products.forEach(product => {
          if (!productsByType[product.type]) {
            productsByType[product.type] = [];
          }
          productsByType[product.type].push(product);
        });
        
        const sortedTypes = Object.keys(productsByType).sort((a, b) => {
          return window.productTypesOrder.indexOf(a) - window.productTypesOrder.indexOf(b);
        });
        
        sortedTypes.forEach(type => {
          const typeProducts = productsByType[type];
          html += `<div class="type-section" data-type="${type}">`;
          html += `<h3 class="type-header">${type}</h3>`;
          html += '<div class="product-grid">';
          html += typeProducts.map((product, index) => 
            generateProductCard(product, index >= 4 ? 'extra-product hidden' : '')
          ).join('');
          html += '</div>';
          if (typeProducts.length > 4) {
            html += `
              <div class="button-container">
                <button class="show-more-btn btn custom-btn">Show More</button>
                <button class="show-less-btn btn custom-btn hidden">Show Less</button>
              </div>
            `;
          }
          html += '</div>';
        });
      } else if (type) {
        html += `<div class="type-section">`;
        html += `<h3 class="type-header">${type}</h3>`;
        html += '<div class="product-grid">';
        html += products.map(product => generateProductCard(product)).join('');
        html += '</div>';
        html += '</div>';
      } else {
        html += '<div class="product-grid">';
        html += products.map(product => generateProductCard(product)).join('');
        html += '</div>';
      }
      
      document.getElementById('productsContainer').innerHTML = html || '<div class="col-12 text-center">No products found</div>';

      // Observe new product cards with .reveal class
      document.querySelectorAll('#productsContainer .reveal').forEach(element => {
        revealObserver.observe(element);
      });
      
      document.querySelectorAll('.product-card').forEach(card => {
        const img = card.querySelector('.product-image');
        if (img) {
          card.addEventListener('mouseenter', () => {
            const hoverImg = img.getAttribute('data-hover-image');
            if (hoverImg) {
              img.setAttribute('data-original-src', img.src);
              img.src = hoverImg;
            }
          });
          card.addEventListener('mouseleave', () => {
            const originalSrc = img.getAttribute('data-original-src');
            if (originalSrc) {
              img.src = originalSrc;
            }
          });

          // New touch event listeners
            card.addEventListener('touchstart', (e) => {
              const hoverImg = img.getAttribute('data-hover-image');
              if (hoverImg && hoverImg !== img.src) {
                  img.setAttribute('data-original-src', img.src);
                  img.src = hoverImg;
              }
          }, { passive: true });

          card.addEventListener('touchend', (e) => {
              const originalSrc = img.getAttribute('data-original-src');
              if (originalSrc) {
                  img.src = originalSrc;
              }
          }, { passive: true });
      }
  });
  } catch (error) {
  console.error('Error loading products:', error);
  }
  }

  document.getElementById('productsContainer').addEventListener('click', function(e) {
    if (e.target.classList.contains('show-more-btn')) {
      const typeSection = e.target.closest('.type-section');
      const extraProducts = typeSection.querySelectorAll('.extra-product');
      extraProducts.forEach(product => product.classList.remove('hidden'));
      const showMoreBtn = typeSection.querySelector('.show-more-btn');
      const showLessBtn = typeSection.querySelector('.show-less-btn');
      showMoreBtn.classList.add('hidden');
      showLessBtn.classList.remove('hidden');
    } else if (e.target.classList.contains('show-less-btn')) {
      const typeSection = e.target.closest('.type-section');
      const extraProducts = typeSection.querySelectorAll('.extra-product');
      extraProducts.forEach(product => product.classList.add('hidden'));
      const showMoreBtn = typeSection.querySelector('.show-more-btn');
      const showLessBtn = typeSection.querySelector('.show-less-btn');
      showMoreBtn.classList.remove('hidden');
      showLessBtn.classList.add('hidden');
    }
  });

  async function loadProductTypes() {
    try {
      const response = await fetch('/product-types');
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const types = await response.json();
      window.productTypesOrder = types;
      
      let menuHtml = types.map(type => `
        <div class="menu-item" onclick="filterByType('${type}')">
          ${type.charAt(0).toUpperCase() + type.slice(1)}
        </div>
      `).join('');
      document.getElementById('menuItems').innerHTML = menuHtml;
      
      let dropdownHtml = types.map(type => `
        <a class="dropdown-item" href="#" onclick="filterByType('${type}'); return false;">
          ${type.charAt(0).toUpperCase() + type.slice(1)}
        </a>
      `).join('');
      document.getElementById('categoriesMenu').innerHTML = dropdownHtml;
    } catch (error) {
      console.error('Error loading product types:', error);
      document.getElementById('menuItems').innerHTML = `
        <div class="text-danger">Failed to load categories</div>
      `;
      document.getElementById('categoriesMenu').innerHTML = `
        <div class="dropdown-item text-danger">Failed to load categories</div>
      `;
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

  function filterByType(type) {
    document.querySelector('.banner').style.display = 'none';
    const url = type ? `/products?type=${encodeURIComponent(type)}` : '/products';
    const isGrouped = !type;
    loadProducts(url, isGrouped);
  }

  function handleResize() {
    const menu = document.getElementById('sideMenu');
    const container = document.querySelector('.container-fluid');
    
    if (window.innerWidth > 768 && menu.classList.contains('open')) {
      container.style.width = `calc(100% - 300px)`;
    } else {
      container.style.width = '100%';
    }
  }

  window.addEventListener('resize', handleResize);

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

  document.getElementById('cartToggle').addEventListener('click', function() {
    const cart = document.getElementById('cart');
    cart.classList.toggle('visible');
    if (cart.classList.contains('visible')) {
      updateCartDisplay();
    }
  });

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
            </div>`;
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
        </div>`;

        const existingModal = document.getElementById('historyModal');
        if (existingModal) existingModal.remove();
        
        document.body.insertAdjacentHTML('beforeend', modalContent);
        $('#historyModal').modal('show');
        
    } catch (error) {
        console.error('History error:', error);
        alert('Failed to load browsing history');
    }
  }
   
  async function showOrders() {
      try {
          const response = await fetch('/orders1', { credentials: 'include' });
          if (!response.ok) {
              throw new Error('Failed to fetch orders');
          }
          const orders = await response.json();

          let html = '<h7>Your Orders</h7>';
          if (orders.length === 0) {
              html += '<p>No orders found</p>';
          } else {
              orders.forEach(order => {
                  html += `
                      <div class="card mb-2">
                          <div class="card-body">
                              <h6>Order #${order.id}</h6>
                              <p1 class="mb-0">Total: $${order.total_price.toFixed(2)}</p1>
                              <p1 class="mb-0">Date: ${new Date(order.created_at).toLocaleString()}</p1>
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
                              <h7 class="modal-title">Your Orders</h7>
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

  function debounce(func, wait) {
    let timeout;
    return function (...args) {
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(this, args), wait);
    };
  }

  function checkout() {
    window.location.href = '/checkout.html';
  }

  let currentSuggestions = [];

  document.getElementById('searchInput').addEventListener('input', debounce(async function(e) {
    const searchTerm = e.target.value.trim();
    const suggestionsContainer = document.getElementById('searchSuggestions');
    
    if (searchTerm.length === 0) {
      suggestionsContainer.style.display = 'none';
      return;
    }

    try {
      const response = await fetch(`/products/search-suggestions?query=${encodeURIComponent(searchTerm)}`);
      const suggestions = await response.json();
      currentSuggestions = suggestions;
      
      const html = suggestions.map(suggestion => `
        <div class="suggestion-item" data-value="${suggestion.value}">
          ${suggestion.value}
          <span class="suggestion-type">${suggestion.type}</span>
        </div>
      `).join('');
      
      suggestionsContainer.innerHTML = html;
      suggestionsContainer.style.display = 'block';
    } catch (error) {
      console.error('Suggestions error:', error);
      suggestionsContainer.style.display = 'none';
    }
  }, 300));

  document.getElementById('searchSuggestions').addEventListener('click', (e) => {
    if (e.target.classList.contains('suggestion-item')) {
      const value = e.target.dataset.value;
      document.getElementById('searchInput').value = value;
      loadProducts(`/products?search=${encodeURIComponent(value)}`);
      document.getElementById('searchSuggestions').style.display = 'none';
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
      document.getElementById('searchSuggestions').style.display = 'none';
    }
  });

  document.getElementById('searchInput').addEventListener('keydown', (e) => {
    const suggestions = document.querySelectorAll('.suggestion-item');
    if (!suggestions.length) return;

    const currentFocus = document.querySelector('.suggestion-item.highlighted');
    let index = Array.from(suggestions).indexOf(currentFocus);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      index = (index + 1) % suggestions.length;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      index = (index - 1 + suggestions.length) % suggestions.length;
    } else if (e.key === 'Enter' && currentFocus) {
      e.preventDefault();
      currentFocus.click();
      return;
    }

    suggestions.forEach(s => s.classList.remove('highlighted'));
    if (index >= 0) suggestions[index].classList.add('highlighted');
  });

  document.getElementById('chatToggleBtn').addEventListener('click', () => {
    const chatBox = document.getElementById('chatBox');
    chatBox.style.display = chatBox.style.display === 'none' ? 'flex' : 'none';
  });

  document.getElementById('chatInput').addEventListener('keypress', async function (e) {
    if (e.key === 'Enter') {
      const userMsg = this.value.trim();
      if (!userMsg) return;
      
      const chatMessages = document.getElementById('chatMessages');
      chatMessages.innerHTML += `<div><strong>You:</strong> ${userMsg}</div>`;
      this.value = '';

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg })
      });

      const data = await res.json();
      chatMessages.innerHTML += `<div><strong>Bot:</strong> ${data.reply}</div>`;
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
  });

    // Define revealObserver globally
    let revealObserver;

    function initScrollAnimations() {
      const observerOptions = {
        threshold: 0.1, // Trigger when 10% of the card is visible
        rootMargin: '0px 0px -100px 0px' // Start animation 100px before the card enters the viewport
      };

      revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
          } else {
            entry.target.classList.remove('visible');
          }
        });
      }, observerOptions);

      // Observe all existing .reveal elements (e.g., banner and initial product cards)
      document.querySelectorAll('.reveal').forEach(element => {
        revealObserver.observe(element);
      });

      // Rest of the function (aggressiveObserver) remains unchanged
      const aggressiveObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.style.animation = 'slideIn 1s ease-out forwards';
            aggressiveObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.15 });

      document.querySelectorAll('.banner, .type-section, .product-grid, .footer').forEach(element => {
        aggressiveObserver.observe(element);
      });
    }


  window.addEventListener('load', async () => {
    const isReturning = sessionStorage.getItem('returningFromProduct');
    const loadingOverlay = document.getElementById('loadingOverlay');
    const container = document.querySelector('.container-fluid');

    if (isReturning) {
      loadingOverlay.style.display = 'none';
      loadingOverlay.remove();
      container.classList.add('slide-in');
      sessionStorage.removeItem('returningFromProduct');
    } else {
      const loadingVideo = document.getElementById('loadingVideo');
      loadingVideo.addEventListener('ended', () => {
        loadingOverlay.classList.add('fade-up');
        setTimeout(() => {
          loadingOverlay.remove();
        }, 500);
      });
    }

    updateAuthState();
    loadPopularProducts();
    await loadProductTypes();
    loadProducts();
    initScrollAnimations();
    
  });