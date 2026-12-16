import { useEffect,useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { ErrorBox } from '../../components/Common';
import { usePolling } from '../../usePolling';

export default function WarehouseDetail(){
 const {id}=useParams();const [warehouse,setWarehouse]=useState(null),[stock,setStock]=useState([]),[products,setProducts]=useState([]),[movements,setMovements]=useState([]),[error,setError]=useState('');
 async function load(){try{setWarehouse(await api(`/warehouses/${id}`));setStock(await api(`/warehouses/${id}/stock`));setMovements(await api(`/warehouses/${id}/movements`));setProducts(await api('/products'));setError('')}catch(e){setError(e.message)}}
 useEffect(()=>{load()},[id]);
 usePolling(load,e=>setError(e.message),5000);
 async function setMin(productId,min_stock){try{await api(`/warehouses/${id}/stock/${productId}`,{method:'PUT',body:JSON.stringify({min_stock:Number(min_stock)})});load()}catch(e){setError(e.message)}}
 async function move(productId,type,quantity){try{await api('/stock/movements',{method:'POST',body:JSON.stringify({warehouseId:Number(id),productId:Number(productId),type,quantity:Number(quantity)})});load()}catch(e){setError(e.message)}}
 if(!warehouse)return <div><h1>Warehouse</h1><ErrorBox error={error}/></div>;
 return <div><h1>{warehouse.name}</h1><p>{warehouse.location||''}</p><ErrorBox error={error}/><h2>Stock</h2>
 <StockEditor stock={stock} products={products} setMin={setMin} move={move}/>
 <h2>Employees</h2><div className="table-wrap"><table><thead><tr><th>Name</th><th>Username</th><th>Role</th></tr></thead><tbody>{warehouse.employees.map(e=><tr key={e.id}><td>{e.full_name}</td><td>{e.username}</td><td>{e.role}</td></tr>)}</tbody></table></div>
 <h2>Activity</h2><div className="table-wrap"><table><thead><tr><th>Date</th><th>Product</th><th>Type</th><th>Quantity</th><th>User</th></tr></thead><tbody>{movements.map(m=><tr key={m.id}><td>{m.created_at}</td><td>{m.product_name}</td><td>{m.type}</td><td>{m.quantity}</td><td>{m.full_name}</td></tr>)}</tbody></table></div></div>;
}

function StockEditor({stock,products,setMin,move}){
 const [productId,setProductId]=useState(''),[quantity,setQuantity]=useState(1),[type,setType]=useState('IN');
 return <><form className="inline"><select value={productId} onChange={e=>setProductId(e.target.value)}><option value="">Product</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><select value={type} onChange={e=>setType(e.target.value)}><option>IN</option><option>OUT</option></select><input type="number" min="1" value={quantity} onChange={e=>setQuantity(e.target.value)}/><button type="button" disabled={!productId} onClick={()=>move(productId,type,quantity)}>Record</button></form>
 <div className="table-wrap"><table><thead><tr><th>Product</th><th>Quantity</th><th>Minimum</th><th>Low</th></tr></thead><tbody>{stock.map(s=><tr key={s.product_id} className={s.low_stock?'low':''}><td>{s.name}</td><td>{s.quantity}</td><td><input type="number" min="0" defaultValue={s.min_stock} onBlur={e=>setMin(s.product_id,e.target.value)} /></td><td>{s.low_stock?'Yes':'No'}</td></tr>)}</tbody></table></div></>;
}
