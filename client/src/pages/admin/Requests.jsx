import { useEffect,useState } from 'react';
import { api } from '../../api/client';
import { ErrorBox,StatusBadge } from '../../components/Common';

export default function Requests(){
 const [tab,setTab]=useState('transfers'),[transfers,setTransfers]=useState([]),[workers,setWorkers]=useState([]),[error,setError]=useState(''),[message,setMessage]=useState('');
 async function load(){try{setTransfers(await api('/transfers?box=escalated'));setWorkers(await api('/worker-requests'))}catch(e){setError(e.message)}}useEffect(()=>{load()},[]);
 async function transfer(id,path,reason=''){try{await api(`/transfers/${id}/${path}`,{method:'PATCH',body:JSON.stringify({reason})});load()}catch(e){setError(e.message)}}
 async function worker(id,path,body){setError('');setMessage('');try{const result=await api(`/worker-requests/${id}/${path}`,{method:'PATCH',body:JSON.stringify(body||{})});if(path==='approve')setMessage(`Worker account created — Username: ${result.user.username} | Temporary password: ${result.temporaryPassword}`);load()}catch(e){setError(e.message)}}
 return <div><h1>Requests</h1><div className="tabs"><button onClick={()=>setTab('transfers')}>Escalated transfers</button><button onClick={()=>setTab('workers')}>Worker requests</button></div><ErrorBox error={error}/>{message&&<div className="notice">{message}</div>}
 {tab==='transfers'?<div className="table-wrap"><table><thead><tr><th>ID</th><th>Product</th><th>Quantity</th><th>Route</th><th>Status</th><th>Actions</th></tr></thead><tbody>{transfers.map(r=><tr key={r.id}><td>{r.id}</td><td>{r.product_name}</td><td>{r.quantity}</td><td>{r.requesting_name} → {r.supplying_name}</td><td><StatusBadge status={r.status}/></td><td>{r.status==='Escalated'&&<><button onClick={()=>transfer(r.id,'admin-approve')}>Approve</button><button onClick={()=>transfer(r.id,'admin-reject')}>Reject</button></>}</td></tr>)}</tbody></table></div>:
 <div className="table-wrap"><table><thead><tr><th>Name</th><th>Warehouse</th><th>Status</th><th>Actions</th></tr></thead><tbody>{workers.map(r=><tr key={r.id}><td>{r.full_name}</td><td>{r.warehouse_name}</td><td><StatusBadge status={r.status}/></td><td>{r.status==='Pending'&&<><button onClick={()=>worker(r.id,'approve')}>Approve & generate account</button><button onClick={()=>worker(r.id,'reject',{reason:prompt('Reason')||''})}>Reject</button></>}</td></tr>)}</tbody></table></div>}</div>;
}
