import { useEffect,useState } from 'react';
import { useNavigate,useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ErrorBox } from '../components/Common';

export default function Login() {
  const [searchParams,setSearchParams]=useSearchParams();
  const requestedTab=searchParams.get('mode');
  const [tab,setTab]=useState(requestedTab==='signup'?'signup':'login');
  const [companyName,setCompanyName]=useState('');
  const [username,setUsername]=useState('');
  const [password,setPassword]=useState('');
  const [fullName,setFullName]=useState('');
  const [confirmPassword,setConfirmPassword]=useState('');
  const [error,setError]=useState('');
  const [submitting,setSubmitting]=useState(false);
  useEffect(()=>{
    setTab(requestedTab==='signup'?'signup':'login');
  },[requestedTab]);
  const { login,register }=useAuth(); const navigate=useNavigate();

  async function submit(e){
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try{
      if(tab==='signup'){
        if(companyName.trim().length<1){setError('Company name is required');setSubmitting(false);return;}
        if(fullName.trim().length<1){setError('Owner name is required');setSubmitting(false);return;}
        if(username.trim().length<3){setError('Username must be at least 3 characters');setSubmitting(false);return;}
        if(password.length<8){setError('Password must be at least 8 characters');setSubmitting(false);return;}
        if(password!==confirmPassword){setError('Password confirmation does not match');setSubmitting(false);return;}
        await register(companyName.trim(),fullName.trim(),username.trim(),password,confirmPassword);
        navigate('/admin',{replace:true});
      }else{
        const user=await login(username,password);
        navigate(Number(user.must_change_password) === 1 ? '/change-password' : `/${user.role}`);
      }
    }catch(e){setError(e.message);}
    finally{setSubmitting(false);}
  }

  function switchTab(nextTab){
    setTab(nextTab);
    setError('');
    setSearchParams(nextTab==='signup'?{mode:'signup'}:{});
  }

  return <div className="auth-page">
    <div className="auth-brand-panel">
      <div className="auth-brand"><div className="brand-mark small">S</div><strong>Stockly</strong><span>WAREHOUSE OS</span></div>
      <div className="auth-brand-copy">
        <span className="hero-eyebrow"><i/> INVENTORY, WITHOUT THE GUESSWORK</span>
        <h2>Know your stock.<br/>Move with confidence.</h2>
        <p>One calm, clear workspace for your warehouses, people, and daily operations.</p>
        <div className="auth-benefits">
          <div><span className="benefit-check">✓</span><span>Real-time stock visibility across locations</span></div>
          <div><span className="benefit-check">✓</span><span>Simple, accountable team workflows</span></div>
          <div><span className="benefit-check">✓</span><span>Every movement tracked in one place</span></div>
        </div>
      </div>
      <div className="auth-preview" aria-hidden="true">
        <div className="preview-head"><div><span>Inventory overview</span><strong>Warehouse stock</strong></div><b>● Preview</b></div>
        <div className="preview-metrics"><div><span>In stock</span><strong>12,480</strong><small>Sample quantity</small></div><div><span>Locations</span><strong>08</strong><small>Sample warehouses</small></div></div>
        <div className="preview-chart"><div className="preview-chart-label"><span>Stock activity</span><span>Last 7 days</span></div><div className="preview-bars"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div><div className="preview-dates"><span>MON</span><span>WED</span><span>FRI</span><span>SUN</span></div></div>
        <div className="preview-footer"><span><i className="preview-dot blue"/> Incoming</span><span><i className="preview-dot green"/> Outgoing</span><span>Illustrative sample</span></div>
      </div>
      <div className="auth-footnote">BUILT FOR TEAMS THAT KEEP THINGS MOVING</div>
    </div>
    <div className="auth-form-side"><form className="auth-card" onSubmit={submit}>
      <div className="auth-tabs">
        <button type="button" className={tab==='signup'?'active':''} onClick={()=>switchTab('signup')}>Create account</button>
        <button type="button" className={tab==='login'?'active':''} onClick={()=>switchTab('login')}>Sign in</button>
      </div>
      <div className="auth-heading">
        <span className="eyebrow">{tab==='signup'?'Company setup':'Welcome back'}</span>
        <h1>{tab==='signup'?'Create your company workspace':'Sign in to your account'}</h1>
        <p className="auth-copy">{tab==='signup'?'Your company gets its own private warehouses, products, and team.':'Enter your credentials to continue to your company workspace.'}</p>
      </div>
      <ErrorBox error={error}/>
      <>
          {tab==='signup'&&<label>Company name<input placeholder="e.g. Acme Trading" value={companyName} onChange={e=>setCompanyName(e.target.value)} required/></label>}
          {tab==='signup'&&<label>Your name<input placeholder="Full name" value={fullName} onChange={e=>setFullName(e.target.value)} required/></label>}
          <label>Username<input placeholder="Enter username" value={username} onChange={e=>setUsername(e.target.value)} minLength={tab==='signup'?3:1} required/>{tab==='signup'&&<small className="auth-username-hint">This username must be unique across Stockly.</small>}</label>
          <label>Password<input type="password" placeholder={tab==='signup'?'At least 8 characters':'Enter password'} value={password} onChange={e=>setPassword(e.target.value)} minLength={tab==='signup'?8:1} required/></label>
          {tab==='signup'&&<label>Confirm password<input type="password" placeholder="Repeat password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} minLength={8} required/></label>}
          <button className="primary wide" disabled={submitting}>{submitting?(tab==='signup'?'Creating account...':'Signing in...'):(tab==='signup'?'Create account':'Sign in')}</button>
      </>
      <p className="auth-legal">{tab==='signup'?'Your company data stays private to your workspace.':'Secure access to your company workspace.'}</p>
    </form></div>
  </div>;
}
