import { useEffect,useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api } from '../api/client';
import { ErrorBox } from '../components/Common';

export default function Register(){
  const { register }=useAuth();
  const navigate=useNavigate();
  const [status,setStatus]=useState(null);
  const [form,setForm]=useState({full_name:'',username:'',password:'',confirmPassword:''});
  const [error,setError]=useState('');
  const [submitting,setSubmitting]=useState(false);

  useEffect(()=>{
    api('/auth/status').then(value=>{
      setStatus(value.needs_registration);
      if(!value.needs_registration) navigate('/login',{replace:true});
    }).catch(()=>setStatus(true));
  },[navigate]);

  async function submit(e){
    e.preventDefault();setError('');
    if(form.username.trim().length<3){setError('Username must be at least 3 characters');return;}
    if(form.password!==form.confirmPassword){setError('Password confirmation does not match');return;}
    setSubmitting(true);
    try{
      await register(form.full_name.trim(),form.username.trim(),form.password,form.confirmPassword);
      navigate('/admin',{replace:true});
    }catch(e){setError(e.message);}
    finally{setSubmitting(false);}
  }
  if(status===false)return null;
  if(status===null)return <div className="auth-page"><div className="loading-state">Loading setup...</div></div>;
  return <div className="auth-page"><form className="auth-card" onSubmit={submit}>
    <div className="brand-mark">SW</div><h1>Create owner account</h1>
    <p className="auth-copy">Set up the company owner account for your warehouse system.</p>
    <ErrorBox error={error}/>
    <label>Owner name<input placeholder="Full name" value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})} required/></label>
    <label>Username<input placeholder="Choose a username" value={form.username} onChange={e=>setForm({...form,username:e.target.value})} minLength={3} required/></label>
    <label>Password<input type="password" placeholder="At least 8 characters" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} minLength={8} required/></label>
    <label>Confirm password<input type="password" placeholder="Repeat password" value={form.confirmPassword} onChange={e=>setForm({...form,confirmPassword:e.target.value})} minLength={8} required/></label>
    <button className="primary wide" disabled={submitting}>{submitting?'Creating account...':'Create owner account'}</button>
  </form></div>;
}
