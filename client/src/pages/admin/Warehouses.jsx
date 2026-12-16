import { useEffect,useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { ErrorBox } from '../../components/Common';
import { usePolling } from '../../usePolling';

export default function Warehouses(){
 const [rows,setRows]=useState([]),[name,setName]=useState(''),[location,setLocation]=useState(''),[supervisorName,setSupervisorName]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState('');
 const [submitting,setSubmitting]=useState(false);
 async function load(){setRows(await api('/warehouses'));setError('')}
 useEffect(()=>{load().catch(e=>setError(e.message))},[]);
 usePolling(load,e=>setError(e.message),5000);
 async function submit(e){e.preventDefault();setError('');setMessage('');
  setSubmitting(true);
  try{
   const created=await api('/warehouses',{method:'POST',body:JSON.stringify({name,location,supervisor_name:supervisorName})});
   setMessage(`Warehouse created — Supervisor username: ${created.supervisor.username} | Temporary password: ${created.temporaryPassword}`);
   setName('');setLocation('');setSupervisorName('');await load();
  }catch(e){setError(e.message)}
  finally{setSubmitting(false)}
 }
 return <div className="page"> <div className="page-heading"><div><span className="eyebrow">Locations</span><h1>Warehouses</h1></div><span className="count-badge">{rows.length} warehouse{rows.length===1?'':'s'}</span></div>
 <ErrorBox error={error}/>{message&&<div className="notice"><strong>Supervisor account details</strong><div>{message}</div></div>}
 <form className="panel form-grid" onSubmit={submit}>
  <div className="form-title"><h2>Create warehouse</h2><span>A supervisor is required and will be created with this warehouse</span></div>
  <label>Warehouse name<input placeholder="e.g. Central Warehouse" value={name} onChange={e=>setName(e.target.value)} required/></label>
  <label>Location<input placeholder="e.g. Cairo" value={location} onChange={e=>setLocation(e.target.value)} /></label>
  <label>Supervisor full name<input placeholder="Supervisor name" value={supervisorName} onChange={e=>setSupervisorName(e.target.value)} required/></label>
  <button className="primary" disabled={submitting}>{submitting?'Creating warehouse...':'Create warehouse'}</button>
 </form>
 <div className="warehouse-card-grid">{rows.map(r=><article className="warehouse-card" key={r.id}>
  <div className="warehouse-card-icon" aria-hidden="true">WH</div>
  <span className="eyebrow">{r.location||'Location not set'}</span>
  <h2>{r.name}</h2>
  <div className="warehouse-card-supervisor"><span>Supervisor</span><strong>{r.supervisor_name||'Not assigned'}</strong></div>
  <Link className="warehouse-card-link" to={`/admin/warehouses/${r.id}`}>Open warehouse <span aria-hidden="true">→</span></Link>
 </article>)}
 {rows.length===0&&<div className="empty-copy">No warehouses yet. Create one above to get started.</div>}</div></div>;
}
