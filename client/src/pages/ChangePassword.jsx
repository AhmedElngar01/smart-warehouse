import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ErrorBox } from '../components/Common';

export default function ChangePassword({ onDismiss, onComplete }) {
  const { changePassword, user } = useAuth();
  const dialogRef = useRef(null);
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirmPassword, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const mustChangePassword = Number(user?.must_change_password) === 1;
  const navigate = useNavigate();

  useEffect(() => {
    if (dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  function finish() {
    if (onComplete) onComplete();
    else navigate(`/${user.role}`, { replace: true });
  }

  function dismiss() {
    if (mustChangePassword) return;
    if (dialogRef.current?.open) dialogRef.current.close();
    else onDismiss?.();
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Password confirmation does not match');
      return;
    }

    setSubmitting(true);
    try {
      await changePassword(mustChangePassword ? undefined : currentPassword, newPassword, confirmPassword);
      finish();
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  return <dialog
    ref={dialogRef}
    className="password-dialog"
    aria-labelledby="password-dialog-title"
    onClose={onDismiss}
    onCancel={event => { if (mustChangePassword) event.preventDefault(); }}
    onClick={event => { if (event.target === dialogRef.current) dismiss(); }}
  >
    {!mustChangePassword && <button className="dialog-close password-dialog-close" type="button" aria-label="Close change password" onClick={dismiss}>×</button>}
    <form className="auth-card" onSubmit={submit}>
      <div className="brand-mark">SW</div>
      <h1 id="password-dialog-title">{mustChangePassword ? 'Create a new password' : 'Change password'}</h1>
      <p className="auth-copy">
        {mustChangePassword ? 'This is your first sign-in. Choose and confirm a new password to continue.' : 'Update your account password.'}
      </p>
      <ErrorBox error={error}/>
      {!mustChangePassword && <label>Current password<input type="password" autoComplete="current-password" value={currentPassword} onChange={e => setCurrent(e.target.value)} required/></label>}
      <label>New password<input type="password" autoComplete="new-password" value={newPassword} onChange={e => setNew(e.target.value)} minLength={8} required/><small>At least 8 characters</small></label>
      <label>Confirm new password<input type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirm(e.target.value)} minLength={8} required/></label>
      <button className="primary wide" disabled={submitting}>{submitting ? 'Saving...' : 'Save password'}</button>
    </form>
  </dialog>;
}
