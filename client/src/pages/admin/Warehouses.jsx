import { useEffect,useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { ErrorBox } from '../../components/Common';

export default function Warehouses(){
 const [rows,setRows]=useState([]),[name,setName]=useState(''),[location,setLocation]=useState(''),[supervisorName,setSupervisorName]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState('');
 const [submitting,setSubmitting]=useState(false);
 async function load(){setRows(await api('/warehouses'))}
 useEffect(()=>{load()},[]);
 async function submit(e){e.preventDefault();setError('');setMessage('');
  setSubmitting(true);
  try{
   const created=await api('/warehouses',{method:'POST',body:JSON.stringify({name,location,supervisor_name:supervisorName})});
   setMessage(`Warehouse created — Supervisor username: ${created.supervisor.username} | Temporary password: ${created.temporaryPassword}`);
   setName('');setLocation('');setSupervisorName('');load();
  }catch(e){setError(e.message)}
  finally{setSubmitting(false)}
 }
 return <div className="page"><div className="page-heading"><div><span className="eyebrow">Locations</span><h1>Warehouses</h1></div></div>
 <ErrorBox error={error}/>{message&&<div className="notice"><strong>Supervisor account details</strong><div>{message}</div></div>}
 <form className="panel form-grid" onSubmit={submit}>
  <div className="form-title"><h2>Create warehouse</h2><span>A supervisor is required and will be created with this warehouse</span></div>
  <label>Warehouse name<input placeholder="e.g. Central Warehouse" value={name} onChange={e=>setName(e.target.value)} required/></label>
  <label>Location<input placeholder="e.g. Cairo" value={location} onChange={e=>setLocation(e.target.value)} /></label>
  <label>Supervisor full name<input placeholder="Supervisor name" value={supervisorName} onChange={e=>setSupervisorName(e.target.value)} required/></label>
  <button className="primary" disabled={submitting}>{submitting?'Creating warehouse...':'Create warehouse'}</button>
 </form>
 <div className="table-wrap"><table><thead><tr><th>Name</th><th>Location</th><th>Supervisor</th><th>Details</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.name}</td><td>{r.location||'—'}</td><td>{r.supervisor_name||'Not assigned'}</td><td><Link className="password-link" to={`/admin/warehouses/${r.id}`}>Open</Link></td></tr>)}</tbody></table></div></div>;
}
