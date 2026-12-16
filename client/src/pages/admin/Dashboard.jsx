import { useEffect,useState } from 'react';
import { Chart as ChartJS,CategoryScale,LinearScale,BarElement,LineElement,PointElement,ArcElement,Tooltip,Legend } from 'chart.js';
import { Bar,Doughnut,Line } from 'react-chartjs-2';
import { api } from '../../api/client';
import { ErrorBox } from '../../components/Common';
import { usePolling } from '../../usePolling';
ChartJS.register(CategoryScale,LinearScale,BarElement,LineElement,PointElement,ArcElement,Tooltip,Legend);

export default function Dashboard(){
 const [data,setData]=useState(null),[error,setError]=useState('');
 async function load(){setData(await api('/dashboard/company'));setError('')}
 useEffect(()=>{load().catch(e=>setError(e.message))},[]);
 usePolling(load,e=>setError(e.message),5000);
 if(!data)return <div className="page"><div className="page-heading"><div><span className="eyebrow">Operations</span><h1>Company overview</h1></div></div><ErrorBox error={error}/><div className="loading-state">Loading dashboard...</div></div>;
 const totalStock=data.stock.reduce((sum,x)=>sum+Number(x.total||0),0);
 return <div className="page"><div className="page-heading"><div><span className="eyebrow">Operations</span><h1>Company overview</h1></div></div>
 <ErrorBox error={error}/>
 <div className="cards"><div className="card">Warehouses<strong>{data.stock.length}</strong></div><div className="card">Total stock<strong>{totalStock}</strong></div><div className="card">Low-stock items<strong>{data.low.length}</strong></div><div className="card">Active products<strong>{data.active.length}</strong></div></div>
 <div className="grid charts">
  <div className="card"><h3>Stock per warehouse</h3><Bar data={{labels:data.stock.map(x=>x.name),datasets:[{label:'Quantity',data:data.stock.map(x=>x.total),backgroundColor:'#3b82f6'}]}}/></div>
  <div className="card"><h3>Most active products</h3><Bar data={{labels:data.active.map(x=>x.name),datasets:[{label:'Quantity',data:data.active.map(x=>x.quantity),backgroundColor:'#22c55e'}]}}/></div>
  <div className="card"><h3>Transfer requests</h3><Doughnut data={{labels:data.byStatus.map(x=>x.status),datasets:[{data:data.byStatus.map(x=>x.count),backgroundColor:['#3b82f6','#22c55e','#ef4444','#f59e0b','#8b5cf6','#64748b']}]}}/></div>
  <div className="card"><h3>IN vs OUT (30 days)</h3><Line data={{labels:[...new Set(data.trend.map(x=>x.date))],datasets:['IN','OUT'].map(t=>({label:t,data:data.trend.filter(x=>x.type===t).map(x=>x.quantity)}))}}/></div>
 </div><h3>Low stock</h3><div className="table-wrap"><table><thead><tr><th>Warehouse</th><th>Product</th><th>Quantity</th><th>Minimum</th></tr></thead><tbody>{data.low.map((x,i)=><tr key={i}><td>{x.warehouse}</td><td>{x.product}</td><td>{x.quantity}</td><td>{x.min_stock}</td></tr>)}</tbody></table></div></div>;
}
