async function loadProducts() {
    try {
      const response = await fetch('/admin/products', { credentials: 'include' });
      if (!response.ok) {
        window.location.href = '/'; // Redirect if not authorized
        return;
      }
      const products = await response.json();
      let html = '';
      products.forEach(product => {
        html += `
          <div class="product-item">
            <h4>${product.name} ${product.popular ? '<span class="badge badge-warning">POPULAR</span>' : ''}</h4>
            <p>Type: ${product.type}</p>
            <p>Price: $${product.original_price.toFixed(2)}</p>
            <button onclick="editProduct(${product.id})" class="btn btn-sm custom-btn">Edit</button>
            <button onclick="deleteProduct(${product.id})" class="btn btn-sm custom-btn ml-2">Delete</button>
          </div>
        `;
      });
      document.getElementById('productList').innerHTML = html;
    } catch (error) {
      console.error('Error loading products:', error);
    }
  }

  async function deleteProduct(productId) {
    if (confirm('Are you sure you want to delete this product?')) {
      try {
        const response = await fetch(`/admin/products/${productId}`, {
          method: 'DELETE',
          credentials: 'include'
        });
        if (response.ok) {
          alert('Product deleted successfully');
          loadProducts();
        } else {
          alert('Failed to delete product');
        }
      } catch (error) {
        console.error('Error deleting product:', error);
      }
    }
  }

  function editProduct(productId) {
    fetch(`/products/${productId}`)
      .then(response => response.json())
      .then(product => {
        document.getElementById('productId').value = product.id;
        document.getElementById('name').value = product.name;
        document.getElementById('description').value = product.description;
        document.getElementById('original_price').value = product.original_price;
        document.getElementById('existing_image_url').value = product.image_url;
        document.getElementById('colors').value = product.colors.join(',');
        document.getElementById('sizes').value = product.sizes.join(',');
        document.getElementById('type').value = product.type;
        document.getElementById('popular').checked = product.popular === 1;
        $('#productModal').modal('show');
      });
  }

  document.getElementById('addProductBtn').addEventListener('click', () => {
    document.getElementById('productForm').reset();
    document.getElementById('productId').value = '';
    $('#productModal').modal('show');
  });

  document.getElementById('productForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const formData = new FormData();
  const productId = document.getElementById('productId').value;

  const mainImage = document.getElementById('mainImage').files[0];
  const additionalImages = document.getElementById('additionalImages').files;
  const isPopular = document.getElementById('popular').checked ? '1' : '0';

  formData.append('popular', isPopular);
  formData.append('name', document.getElementById('name').value);
  formData.append('description', document.getElementById('description').value);
  formData.append('original_price', document.getElementById('original_price').value);
  formData.append('colors', document.getElementById('colors').value);
  formData.append('sizes', document.getElementById('sizes').value);
  formData.append('type', document.getElementById('type').value);
  formData.append('existing_image_url', document.getElementById('existing_image_url').value);

  if (mainImage) formData.append('mainImage', mainImage);
  for (let i = 0; i < additionalImages.length; i++) {
    formData.append('additionalImages', additionalImages[i]);
  }

  try {
    const method = productId ? 'PUT' : 'POST';
    const url = productId ? `/admin/products/${productId}` : '/admin/products';

    const response = await fetch(url, {
      method,
      credentials: 'include',
      body: formData
    });

    if (response.ok) {
      alert('Product saved successfully');
      $('#productModal').modal('hide');
      loadProducts();
    }
  } catch (error) {
    console.error('Error saving product:', error);
  }
});

  // Load products on page load
  loadProducts();