import { useEffect, useRef, useState } from 'react';
import { api } from '../../api/client';
import { ErrorBox } from '../../components/Common';

const emptyForm = { name: '', sku: '', category: '', unit_price: '' };

export default function Catalogue() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const imageInput = useRef(null);

  async function load() {
    setRows(await api('/products'));
  }

  useEffect(() => { load().catch(e => setError(e.message)); }, []);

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
        {product.image_url ? <img src={product.image_url} alt={product.name}/> : <div className="product-placeholder">{product.name.slice(0, 1).toUpperCase()}</div>}
        <div className="product-info">
          <span className="sku">{product.sku}</span>
          <h3>{product.name}</h3>
          <p>{product.category || 'Uncategorised'} · {Number(product.unit_price || 0).toFixed(2)}</p>
          <button className="secondary product-edit" type="button" onClick={() => editProduct(product)}>Edit product</button>
        </div>
      </article>)}
    </div>
  </div>;
}
