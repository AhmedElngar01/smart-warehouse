import { useEffect,useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { ErrorBox,StatusBadge } from '../../components/Common';
import { usePolling } from '../../usePolling';
import { Chart as ChartJS,CategoryScale,LinearScale,BarElement,LineElement,PointElement,Tooltip,Legend } from 'chart.js';
import { Bar,Line } from 'react-chartjs-2';
ChartJS.register(CategoryScale,LinearScale,BarElement,LineElement,PointElement,Tooltip,Legend);

export function SupervisorDashboard(){
 const {user}=useAuth();const [d,setD]=useState(null),[error,setError]=useState('');
 async function load(){setD(await api(`/dashboard/warehouse/${user.warehouse_id}`));setError('')}
 useEffect(()=>{load().catch(e=>setError(e.message))},[user.warehouse_id]);
 usePolling(load,e=>setError(e.message),5000);
 if(!d)return <div className="page"><div className="page-heading"><div><span className="eyebrow">Warehouse</span><h1>Overview</h1></div></div><ErrorBox error={error}/><div className="loading-state">Loading dashboard...</div></div>;
 return <div className="page"><div className="page-heading"><div><span className="eyebrow">Warehouse</span><h1>Overview</h1></div></div><ErrorBox error={error}/><div className="cards"><div className="card">Products<strong>{d.summary.products}</strong></div><div className="card">Total quantity<strong>{d.summary.total}</strong></div><div className="card">Low stock<strong>{d.summary.low}</strong></div><div className="card">Pending requests<strong>{d.summary.pending}</strong></div></div>
 <div className="grid charts"><div className="card"><h3>Current stock</h3><Bar data={{labels:d.stock.map(x=>x.name),datasets:[{label:'Quantity',data:d.stock.map(x=>x.quantity),backgroundColor:'#3b82f6'}]}}/></div><div className="card"><h3>Worker activity</h3><Bar data={{labels:d.workers.map(x=>x.name),datasets:[{label:'Movements',data:d.workers.map(x=>x.movements),backgroundColor:'#22c55e'}]}}/></div></div>
 <h3>Low stock</h3><div className="table-wrap"><table><thead><tr><th>Product</th><th>Quantity</th><th>Minimum</th></tr></thead><tbody>{d.low.map((x,i)=><tr className="low" key={i}><td>{x.name}</td><td>{x.quantity}</td><td>{x.min_stock}</td></tr>)}</tbody></table></div></div>;
}

export function SupervisorStock(){
 const {user}=useAuth();const [stock,setStock]=useState([]),[products,setProducts]=useState([]),[error,setError]=useState('');
 async function refreshStock(){setStock(await api(`/warehouses/${user.warehouse_id}/stock`))}
 async function load(){setProducts(await api('/products'));await refreshStock()}
 useEffect(()=>{load().catch(e=>setError(e.message))},[user.warehouse_id]);
 usePolling(refreshStock,e=>setError(e.message),5000);
 async function move(productId,type,quantity,note){setError('');try{await api('/stock/movements',{method:'POST',body:JSON.stringify({warehouseId:user.warehouse_id,productId:Number(productId),type,quantity:Number(quantity),note})});await refreshStock()}catch(e){setError(e.message)}}
 async function min(productId,value){setError('');try{await api(`/warehouses/${user.warehouse_id}/stock/${productId}`,{method:'PUT',body:JSON.stringify({min_stock:Number(value)})});await refreshStock()}catch(e){setError(e.message)}}
 const [productId,setProductId]=useState(''),[type,setType]=useState('IN'),[quantity,setQuantity]=useState(1),[note,setNote]=useState('');
 return <div><h1>Own Warehouse Stock</h1><ErrorBox error={error}/><form className="inline" onSubmit={e=>{e.preventDefault();move(productId,type,quantity,note)}}><select value={productId} onChange={e=>setProductId(e.target.value)} required><option value="">Product</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><select value={type} onChange={e=>setType(e.target.value)}><option>IN</option><option>OUT</option></select><input type="number" min="1" value={quantity} onChange={e=>setQuantity(e.target.value)} required/><input placeholder="Note" value={note} onChange={e=>setNote(e.target.value)}/><button>Record</button></form>
 <div className="table-wrap"><table><thead><tr><th>Product</th><th>Quantity</th><th>Minimum</th><th>Low</th></tr></thead><tbody>{stock.map(s=><tr className={s.low_stock?'low':''} key={s.product_id}><td>{s.name}</td><td>{s.quantity}</td><td><input type="number" min="0" defaultValue={s.min_stock} onBlur={e=>min(s.product_id,e.target.value)} /></td><td>{s.low_stock?'Yes':'No'}</td></tr>)}</tbody></table></div></div>;
}

export function WorkersActivity(){
 const {user}=useAuth();const [rows,setRows]=useState([]),[users,setUsers]=useState([]),[worker,setWorker]=useState(''),[from,setFrom]=useState(''),[error,setError]=useState('');
 async function load(){const params=new URLSearchParams();if(worker)params.set('user_id',worker);if(from)params.set('from',from);setRows(await api(`/warehouses/${user.warehouse_id}/movements?${params}`));const wh=await api(`/warehouses/${user.warehouse_id}`);setUsers(wh.employees||[]);setError('')}
 useEffect(()=>{load().catch(e=>setError(e.message))},[worker,from,user.warehouse_id]);
 usePolling(load,e=>setError(e.message),5000);
 return <div><h1>Workers Activity</h1><ErrorBox error={error}/><form className="inline"><select value={worker} onChange={e=>setWorker(e.target.value)}><option value="">All workers</option>{users.map(u=><option key={u.id} value={u.id}>{u.full_name}</option>)}</select><input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></form>
 <div className="table-wrap"><table><thead><tr><th>Date</th><th>User</th><th>Product</th><th>Type</th><th>Quantity</th><th>Note</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.created_at}</td><td>{r.full_name}</td><td>{r.product_name}</td><td>{r.type}</td><td>{r.quantity}</td><td>{r.note}</td></tr>)}</tbody></table></div></div>;
}

export function OtherWarehouses(){
 const {user}=useAuth();const [warehouses,setWarehouses]=useState([]),[selected,setSelected]=useState(''),[stock,setStock]=useState([]),[product,setProduct]=useState(''),[quantity,setQuantity]=useState(1),[error,setError]=useState('');
 useEffect(()=>{api('/warehouses').then(r=>setWarehouses(r.filter(w=>w.id!==user.warehouse_id)))},[user.warehouse_id]);
 async function load(id){setSelected(id);setStock(await api(`/warehouses/${id}/stock`))}
 async function request(e){e.preventDefault();setError('');try{await api('/transfers',{method:'POST',body:JSON.stringify({supplyingWarehouseId:Number(selected),productId:Number(product),quantity:Number(quantity)})});setQuantity(1)}catch(e){setError(e.message)}}
 return <div><h1>Other Warehouses</h1><ErrorBox error={error}/><select value={selected} onChange={e=>load(e.target.value)}><option value="">Select warehouse</option>{warehouses.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select>
 {selected&&<><form className="inline" onSubmit={request}><select value={product} onChange={e=>setProduct(e.target.value)} required><option value="">Product</option>{stock.map(s=><option key={s.product_id} value={s.product_id}>{s.name} (available {s.available})</option>)}</select><input type="number" min="1" value={quantity} onChange={e=>setQuantity(e.target.value)}/><button>Send request</button></form><div className="table-wrap"><table><thead><tr><th>Product</th><th>Quantity</th><th>Available</th></tr></thead><tbody>{stock.map(s=><tr key={s.product_id}><td>{s.name}</td><td>{s.quantity}</td><td>{s.available}</td></tr>)}</tbody></table></div></>}</div>;
}

export function MyRequests(){
 const [rows,setRows]=useState([]),[error,setError]=useState('');async function load(){setRows(await api('/transfers?box=outgoing'))}useEffect(()=>{load()},[]);
 async function action(id,action){try{await api(`/transfers/${id}/${action}`,{method:'PATCH',body:JSON.stringify({reason:action==='escalate'?prompt('Reason')||'':undefined})});load()}catch(e){setError(e.message)}}
 return <div><h1>My Transfer Requests</h1><ErrorBox error={error}/><div className="table-wrap"><table><thead><tr><th>ID</th><th>Product</th><th>Warehouse</th><th>Quantity</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.id}</td><td>{r.product_name}</td><td>{r.supplying_name}</td><td>{r.quantity}</td><td><StatusBadge status={r.status}/></td><td>{r.status==='Rejected'&&<><button onClick={()=>action(r.id,'close')}>Close</button><button onClick={()=>action(r.id,'escalate')}>Escalate</button></>}</td></tr>)}</tbody></table></div></div>;
}

export function IncomingRequests(){
 const [rows,setRows]=useState([]),[error,setError]=useState('');async function load(){setRows(await api('/transfers?box=incoming'))}useEffect(()=>{load()},[]);
 async function action(r,action){try{await api(`/transfers/${r.id}/${action}`,{method:'PATCH',body:JSON.stringify(action==='reject'?{reason:prompt('Reason')||''}:{})});load()}catch(e){setError(e.message)}}
 return <div><h1>Incoming Transfer Requests</h1><ErrorBox error={error}/><div className="table-wrap"><table><thead><tr><th>ID</th><th>From</th><th>Product</th><th>Quantity</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.id}</td><td>{r.requesting_name}</td><td>{r.product_name}</td><td>{r.quantity}</td><td><StatusBadge status={r.status}/></td><td>{r.status==='Pending'&&<><button onClick={()=>action(r,'approve')}>Approve</button><button onClick={()=>action(r,'reject')}>Reject</button></>}</td></tr>)}</tbody></table></div></div>;
}

export function WorkerRequests(){
 const [rows,setRows]=useState([]),[fullName,setFullName]=useState(''),[note,setNote]=useState(''),[error,setError]=useState('');
 async function load(){setRows(await api('/worker-requests'))}useEffect(()=>{load()},[]);
 async function submit(e){e.preventDefault();setError('');try{await api('/worker-requests',{method:'POST',body:JSON.stringify({full_name:fullName,note})});setFullName('');setNote('');load()}catch(e){setError(e.message)}}
 return <div><h1>Worker Requests</h1><ErrorBox error={error}/><form className="inline" onSubmit={submit}><input placeholder="Worker full name" value={fullName} onChange={e=>setFullName(e.target.value)} required/><input placeholder="Note" value={note} onChange={e=>setNote(e.target.value)}/><button>Request worker</button></form>
 <div className="table-wrap"><table><thead><tr><th>Name</th><th>Note</th><th>Status</th><th>Reason</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.full_name}</td><td>{r.note}</td><td><StatusBadge status={r.status}/></td><td>{r.decision_reason}</td></tr>)}</tbody></table></div></div>;
}

export function Suppliers(){
 const {user}=useAuth();const [rows,setRows]=useState([]),[form,setForm]=useState({name:'',phone:'',email:'',address:''}),[error,setError]=useState('');
 async function load(){setRows(await api(`/warehouses/${user.warehouse_id}/suppliers`))}useEffect(()=>{load()},[user.warehouse_id]);
 async function submit(e){e.preventDefault();setError('');try{await api(`/warehouses/${user.warehouse_id}/suppliers`,{method:'POST',body:JSON.stringify(form)});setForm({name:'',phone:'',email:'',address:''});load()}catch(e){setError(e.message)}}
 async function remove(id){try{await api(`/suppliers/${id}`,{method:'DELETE'});load()}catch(e){setError(e.message)}}
 return <div><h1>Suppliers</h1><ErrorBox error={error}/><form className="inline" onSubmit={submit}><input placeholder="Name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required/><input placeholder="Phone" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/><input placeholder="Email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/><input placeholder="Address" value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/><button>Add</button></form>
 <div className="table-wrap"><table><thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Address</th><th>Action</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.name}</td><td>{r.phone}</td><td>{r.email}</td><td>{r.address}</td><td><button onClick={()=>remove(r.id)}>Delete</button></td></tr>)}</tbody></table></div></div>;
}

export function PurchaseOrders(){
 const {user}=useAuth();const [pos,setPos]=useState([]),[suppliers,setSuppliers]=useState([]),[products,setProducts]=useState([]),[supplierId,setSupplierId]=useState(''),[items,setItems]=useState([{productId:'',quantity:1}]),[error,setError]=useState('');
 async function load(){setPos(await api(`/warehouses/${user.warehouse_id}/purchase-orders`));setSuppliers(await api(`/warehouses/${user.warehouse_id}/suppliers`));setProducts(await api('/products'))}useEffect(()=>{load()},[user.warehouse_id]);
 async function create(e){e.preventDefault();setError('');try{await api(`/warehouses/${user.warehouse_id}/purchase-orders`,{method:'POST',body:JSON.stringify({supplierId:Number(supplierId),items:items.map(i=>({productId:Number(i.productId),quantity:Number(i.quantity)}))})});load()}catch(e){setError(e.message)}}
 async function action(id,path){try{await api(`/purchase-orders/${id}/${path}`,{method:'PATCH'});load()}catch(e){setError(e.message)}}
 return <div><h1>Purchase Orders</h1><ErrorBox error={error}/><form onSubmit={create}><select value={supplierId} onChange={e=>setSupplierId(e.target.value)} required><option value="">Supplier</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>{items.map((item,i)=><div className="line" key={i}><select value={item.productId} onChange={e=>setItems(items.map((x,j)=>j===i?{...x,productId:e.target.value}:x))} required><option value="">Product</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><input type="number" min="1" value={item.quantity} onChange={e=>setItems(items.map((x,j)=>j===i?{...x,quantity:e.target.value}:x))}/></div>)}<button type="button" onClick={()=>setItems([...items,{productId:'',quantity:1}])}>Add line</button><button>Create PO</button></form>
 <div className="table-wrap"><table><thead><tr><th>ID</th><th>Supplier</th><th>Status</th><th>Actions</th></tr></thead><tbody>{pos.map(r=><tr key={r.id}><td>{r.id}</td><td>{r.supplier_name}</td><td><StatusBadge status={r.status}/></td><td>{r.status==='Pending'&&<button onClick={()=>action(r.id,'approve')}>Approve</button>}{r.status==='Approved'&&<button onClick={()=>action(r.id,'receive')}>Receive</button>}</td></tr>)}</tbody></table></div></div>;
}
