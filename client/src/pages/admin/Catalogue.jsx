import { useEffect, useRef, useState } from 'react';
import { api } from '../../api/client';
import { ErrorBox } from '../../components/Common';

const emptyForm = { name: '', sku: '', category: '', unit_price: '' };

export default function Catalogue() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const imageInput = useRef(null);
  const detailsDialog = useRef(null);

  async function load() {
    setRows(await api('/products'));
  }

  useEffect(() => { load().catch(e => setError(e.message)); }, []);
  useEffect(() => {
    if (selectedProduct && detailsDialog.current && !detailsDialog.current.open) {
      detailsDialog.current.showModal();
    }
  }, [selectedProduct]);

  function editProduct(product) {
    setEditingId(product.id);
    setForm({
      name: product.name,
      sku: product.sku,
      category: product.category || '',
      unit_price: String(Number(product.unit_price || 0))
    });
    if (imageInput.current) imageInput.current.value = '';
    setError('');
    setMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    if (imageInput.current) imageInput.current.value = '';
    setError('');
  }

  function closeDetails() {
    if (detailsDialog.current?.open) detailsDialog.current.close();
    else setSelectedProduct(null);
  }

  function editSelectedProduct() {
    if (!selectedProduct) return;
    const product = selectedProduct;
    closeDetails();
    editProduct(product);
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const payload = { ...form, unit_price: Number(form.unit_price || 0) };
      const product = editingId
        ? await api(`/products/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) })
        : await api('/products', { method: 'POST', body: JSON.stringify(payload) });
      if (!editingId) {
        setEditingId(product.id);
      }

      if (imageInput.current?.files?.[0]) {
        const body = new FormData();
        body.append('image', imageInput.current.files[0]);
        await api(`/products/${product.id}/image`, { method: 'POST', body });
      }

      await load();
      setMessage(editingId ? 'Product updated successfully.' : 'Product added successfully.');
      setEditingId(null);
      setForm(emptyForm);
      if (imageInput.current) imageInput.current.value = '';
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  return <div className="page">
    <div className="page-heading"><div><span className="eyebrow">Inventory</span><h1>Product Catalogue</h1></div></div>
    <ErrorBox error={error}/>{message && <div className="notice">{message}</div>}
    <form className="panel form-grid catalogue-form" onSubmit={submit}>
      <div className="form-title">
        <h2>{editingId ? 'Edit product' : 'Add product'}</h2>
        <span>{editingId ? 'Update its details or upload a replacement image' : 'Upload an optional JPEG, PNG or WebP image'}</span>
      </div>
      <label>Product name<input placeholder="e.g. Laptop" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required/></label>
      <label>SKU<input placeholder="e.g. SKU-LAP-001" value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} required/></label>
      <label>Category<input placeholder="e.g. Equipment" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}/></label>
      <label>Unit price<input placeholder="0.00" type="number" min="0" step=".01" value={form.unit_price} onChange={e => setForm({ ...form, unit_price: e.target.value })}/></label>
      <label>Product image<input ref={imageInput} type="file" accept="image/jpeg,image/png,image/webp"/></label>
      <div className="catalogue-actions">
        <button className="primary" disabled={submitting}>{submitting ? 'Saving...' : editingId ? 'Save changes' : 'Add product'}</button>
        {editingId && <button className="secondary" type="button" onClick={cancelEdit} disabled={submitting}>Cancel</button>}
      </div>
    </form>
    <div className="product-grid">
      {rows.map(product => <article className="product-card" key={product.id}>
        <button className="product-card-button" type="button" onClick={() => setSelectedProduct(product)} aria-label={`View details for ${product.name}`}>
          {product.image_url ? <img src={product.image_url} alt=""/> : <div className="product-placeholder">{product.name.slice(0, 1).toUpperCase()}</div>}
          <div className="product-info">
            <span className="sku">{product.sku}</span>
            <h3>{product.name}</h3>
            <p>{product.category || 'Uncategorised'} · {Number(product.unit_price || 0).toFixed(2)}</p>
          </div>
        </button>
      </article>)}
    </div>
    {selectedProduct && <dialog
      ref={detailsDialog}
      className="product-dialog"
      aria-labelledby="product-dialog-title"
      onClose={() => setSelectedProduct(null)}
      onClick={event => { if (event.target === detailsDialog.current) closeDetails(); }}
    >
      <div className="product-dialog-header">
        <span className="eyebrow">Product details</span>
        <button className="dialog-close" type="button" aria-label="Close product details" onClick={closeDetails}>×</button>
      </div>
      <div className="product-dialog-body">
        {selectedProduct.image_url
          ? <img className="product-dialog-image" src={selectedProduct.image_url} alt={selectedProduct.name}/>
          : <div className="product-dialog-image product-placeholder">{selectedProduct.name.slice(0, 1).toUpperCase()}</div>}
        <div className="product-dialog-copy">
          <span className="sku">{selectedProduct.sku}</span>
          <h2 id="product-dialog-title">{selectedProduct.name}</h2>
          <dl className="product-detail-list">
            <div><dt>SKU</dt><dd>{selectedProduct.sku}</dd></div>
            <div><dt>Category</dt><dd>{selectedProduct.category || 'Uncategorised'}</dd></div>
            <div><dt>Unit price</dt><dd>{Number(selectedProduct.unit_price || 0).toFixed(2)}</dd></div>
            <div><dt>Product ID</dt><dd>{selectedProduct.id}</dd></div>
            {selectedProduct.created_at && <div><dt>Added</dt><dd>{new Date(selectedProduct.created_at).toLocaleDateString()}</dd></div>}
          </dl>
          <button className="secondary" type="button" onClick={editSelectedProduct}>Edit product</button>
        </div>
      </div>
    </dialog>}
  </div>;
}
