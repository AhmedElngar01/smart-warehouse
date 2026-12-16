import { useEffect,useState } from 'react';
import { api } from '../../api/client';
import { ErrorBox } from '../../components/Common';
import { usePolling } from '../../usePolling';

export default function Employees(){
 const [rows,setRows]=useState([]),[warehouses,setWarehouses]=useState([]),[form,setForm]=useState({full_name:'',warehouse_id:''}),[message,setMessage]=useState(''),[error,setError]=useState('');
 const [selected,setSelected]=useState(null),[activity,setActivity]=useState(null);

 async function load(){
   setRows(await api('/users'));
   setWarehouses(await api('/warehouses'));
 }
 useEffect(()=>{load().catch(e=>setError(e.message))},[]);
 usePolling(load,e=>setError(e.message),5000);

 async function create(e){
   e.preventDefault();setError('');setMessage('');
   try{
     const result=await api('/users',{method:'POST',body:JSON.stringify({...form,role:'worker',warehouse_id:Number(form.warehouse_id)})});
     setMessage(`Worker created — Username: ${result.user.username} | Temporary password: ${result.temporaryPassword}`);
     setForm({full_name:'',warehouse_id:''});load();
   }catch(e){setError(e.message)}
 }

 async function reset(id){
   try{const r=await api(`/users/${id}/reset-password`,{method:'POST'});setMessage(`Temporary password: ${r.temporaryPassword}`)}catch(e){setError(e.message)}
 }
 async function promote(employee){
   const currentSupervisor=rows.find(r=>r.role==='supervisor'&&r.warehouse_id===employee.warehouse_id);
   const replacementNotice=currentSupervisor?` ${currentSupervisor.full_name} will return to the worker role.`:'';
   if(!window.confirm(`Promote ${employee.full_name} to supervisor for this warehouse?${replacementNotice}`))return;
   setError('');setMessage('');
   try{
     await api(`/warehouses/${employee.warehouse_id}/supervisor`,{method:'PUT',body:JSON.stringify({userId:employee.id})});
     setSelected({...employee,role:'supervisor'});
     setMessage(`${employee.full_name} is now a supervisor${currentSupervisor?`; ${currentSupervisor.full_name} is now a worker`:''}`);
     await load();
   }catch(e){setError(e.message)}
 }
 async function removeEmployee(employee){
   if(!window.confirm(`Delete ${employee.full_name}? This action cannot be undone.`))return;
   setError('');setMessage('');
   try{
     await api(`/users/${employee.id}`,{method:'DELETE'});
     setMessage(`${employee.full_name} was deleted`);
     setSelected(null);setActivity(null);load();
   }catch(e){setError(e.message)}
 }
 async function openEmployee(employee){
   setSelected(employee);setActivity(null);
   try{setActivity(await api(`/users/${employee.id}/activity`))}catch(e){setError(e.message)}
 }

 return <div className="page">
  <div className="page-heading"><div><span className="eyebrow">Administration</span><h1>Employees</h1></div></div>
  <ErrorBox error={error}/>{message&&<div className="notice"><strong>Account details</strong><div>{message}</div></div>}

  <form className="panel form-grid" onSubmit={create}>
   <div className="form-title"><h2>Add worker</h2><span>Supervisors are created only when a warehouse is created</span></div>
   <label>Full name<input placeholder="e.g. Ahmed Mohamed" value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})} required/></label>
   <label>Warehouse<select value={form.warehouse_id} onChange={e=>setForm({...form,warehouse_id:e.target.value})} required><option value="">Select warehouse</option>{warehouses.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
   <button className="primary">Create worker</button>
  </form>

  <div className="warehouse-teams">
   {warehouses.map(warehouse=>{
    const supervisor=rows.find(r=>r.role==='supervisor'&&r.warehouse_id===warehouse.id);
    const workers=rows.filter(r=>r.role==='worker'&&r.warehouse_id===warehouse.id);
    return <section className="team-panel" key={warehouse.id}>
     <div className="team-heading"><div><span className="eyebrow">Warehouse</span><h2>{warehouse.name}</h2></div><span className="count-badge">{workers.length} worker{workers.length===1?'':'s'}</span></div>
     {supervisor?<button className="employee-card supervisor-card" onClick={()=>openEmployee(supervisor)}>
      <div className="avatar">{supervisor.full_name.slice(0,1).toUpperCase()}</div><div><strong>{supervisor.full_name}</strong><span>Supervisor · {supervisor.username}</span></div><span className="role-chip">Supervisor</span>
     </button>:<div className="empty-team">No supervisor assigned</div>}
     <div className="worker-list">{workers.map(worker=><button className="employee-card" key={worker.id} onClick={()=>openEmployee(worker)}>
      <div className="avatar worker">{worker.full_name.slice(0,1).toUpperCase()}</div><div><strong>{worker.full_name}</strong><span>{worker.username}</span></div><span className="role-chip">Worker</span>
     </button>)}</div>
    </section>;
   })}
  </div>

  {selected&&<div className="drawer-backdrop" onMouseDown={()=>setSelected(null)}>
   <aside className="activity-drawer" onMouseDown={e=>e.stopPropagation()}>
    <div className="drawer-header"><div><span className="eyebrow">{selected.role}</span><h2>{selected.full_name}</h2><p>{selected.username}</p></div><button className="icon-button" onClick={()=>setSelected(null)}>×</button></div>
    <div className="drawer-actions">
     {selected.role==='worker'&&<button onClick={()=>promote(selected)}>Promote to supervisor</button>}
     <button onClick={()=>reset(selected.id)}>Reset password</button>
     <button className="danger" onClick={()=>removeEmployee(selected)}>Delete employee</button>
    </div>
    {!activity?<div className="loading-state">Loading activity...</div>:<>
      <section className="activity-section"><h3>Stock movements</h3>{activity.movements.length?activity.movements.map(item=><div className="activity-item" key={item.id}><span className={item.type==='IN'?'movement-in':'movement-out'}>{item.type}</span><div><strong>{item.product_name}</strong><p>{item.quantity} units · {item.warehouse_name}</p></div><time>{new Date(item.created_at).toLocaleString()}</time></div>):<p className="empty-copy">No stock movements</p>}</section>
      <section className="activity-section"><h3>Transfers</h3>{activity.transfers.length?activity.transfers.map(item=><div className="activity-item" key={item.id}><span className="activity-type">TR</span><div><strong>{item.product_name}</strong><p>{item.requesting_name} ↔ {item.supplying_name} · {item.status}</p></div><time>{new Date(item.updated_at).toLocaleString()}</time></div>):<p className="empty-copy">No transfer activity</p>}</section>
      <section className="activity-section"><h3>Purchase orders</h3>{activity.purchaseOrders.length?activity.purchaseOrders.map(item=><div className="activity-item" key={item.id}><span className="activity-type">PO</span><div><strong>{item.supplier_name}</strong><p>{item.warehouse_name} · {item.status}</p></div><time>{new Date(item.created_at).toLocaleString()}</time></div>):<p className="empty-copy">No purchase orders</p>}</section>
      <section className="activity-section"><h3>Worker requests</h3>{activity.workerRequests.length?activity.workerRequests.map(item=><div className="activity-item" key={item.id}><span className="activity-type">WR</span><div><strong>{item.full_name}</strong><p>{item.warehouse_name} · {item.status}</p></div><time>{new Date(item.created_at).toLocaleString()}</time></div>):<p className="empty-copy">No worker requests</p>}</section>
    </>}
   </aside>
  </div>}
 </div>;
}
