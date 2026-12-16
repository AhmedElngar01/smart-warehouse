import { useEffect,useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { ErrorBox } from '../../components/Common';
import { usePolling } from '../../usePolling';

export default function Record(){
 const {user}=useAuth();const [products,setProducts]=useState([]),[stock,setStock]=useState([]),[movements,setMovements]=useState([]),[form,setForm]=useState({productId:'',type:'IN',quantity:1,note:''}),[error,setError]=useState('');
 async function refreshStock(){const [nextStock,nextMovements]=await Promise.all([api(`/warehouses/${user.warehouse_id}/stock`),api('/stock/my-movements')]);setStock(nextStock);setMovements(nextMovements)}
 async function load(){setProducts(await api('/products'));await refreshStock()}
 useEffect(()=>{load().catch(e=>setError(e.message))},[user.warehouse_id]);
 usePolling(refreshStock,e=>setError(e.message),5000);
 async function submit(e){e.preventDefault();setError('');try{await api('/stock/movements',{method:'POST',body:JSON.stringify({...form,productId:Number(form.productId),quantity:Number(form.quantity)})});setForm({...form,quantity:1,note:''});await refreshStock()}catch(e){setError(e.message)}}
 return <div className="page"><div className="page-heading"><div><span className="eyebrow">Warehouse operations</span><h1>Stock movement</h1></div></div>
 <ErrorBox error={error}/>
 <form className="panel form-grid" onSubmit={submit}>
  <div className="form-title"><h2>Record movement</h2><span>Record an IN or OUT transaction</span></div>
  <label>Product<select value={form.productId} onChange={e=>setForm({...form,productId:e.target.value})} required><option value="">Select product</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
  <label>Movement<select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}><option>IN</option><option>OUT</option></select></label>
  <label>Quantity<input type="number" min="1" value={form.quantity} onChange={e=>setForm({...form,quantity:e.target.value})} required/></label>
  <label>Note<input placeholder="Optional note" value={form.note} onChange={e=>setForm({...form,note:e.target.value})}/></label>
  <button className="primary">Submit movement</button>
 </form>
 <div className="grid"><section><h2>Current stock</h2><div className="table-wrap"><table><thead><tr><th>Product</th><th>Quantity</th></tr></thead><tbody>{stock.map(s=><tr key={s.product_id}><td>{s.name}</td><td>{s.quantity}</td></tr>)}</tbody></table></div></section>
 <section><h2>My recent records</h2><div className="table-wrap"><table><thead><tr><th>Date</th><th>Product</th><th>Type</th><th>Quantity</th></tr></thead><tbody>{movements.map(m=><tr key={m.id}><td>{new Date(m.created_at).toLocaleDateString()}</td><td>{m.product_name}</td><td><span className="badge">{m.type}</span></td><td>{m.quantity}</td></tr>)}</tbody></table></div></section></div></div>;
}
