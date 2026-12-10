import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ErrorBox } from '../components/Common';

export default function ChangePassword(){
  const {changePassword,user}=useAuth(); const [currentPassword,setCurrent]=useState(''); const [newPassword,setNew]=useState(''); const [confirmPassword,setConfirm]=useState(''); const [error,setError]=useState('');
  const navigate=useNavigate();
  async function submit(e){e.preventDefault();setError('');
    if(newPassword!==confirmPassword){setError('Password confirmation does not match');return;}
    try{await changePassword(user?.must_change_password ? undefined : currentPassword,newPassword,confirmPassword);navigate(`/${user.role}`);}catch(e){setError(e.message)}
  }
  return <div className="auth-page"><form className="auth-card" onSubmit={submit}>
    <div className="brand-mark">SW</div><h1>{user?.must_change_password?'Create a new password':'Change password'}</h1>
    <p className="auth-copy">{user?.must_change_password?'This is your first sign-in. Choose a secure password to continue.':'Update your account password.'}</p><ErrorBox error={error}/>
    {!user?.must_change_password&&<label>Current password<input type="password" value={currentPassword} onChange={e=>setCurrent(e.target.value)} required/></label>}
    <label>New password<input type="password" value={newPassword} onChange={e=>setNew(e.target.value)} minLength={8} required/><small>At least 8 characters</small></label>
    <label>Confirm new password<input type="password" value={confirmPassword} onChange={e=>setConfirm(e.target.value)} minLength={8} required/></label>
    <button className="primary wide">Save password</button>
  </form></div>;
}
