import { ArrowRight, CalendarDays, Eye, EyeOff, LockKeyhole, Mail, UserRound, UsersRound, BriefcaseBusiness, CircleAlert } from 'lucide-react';
import './login.css';
import { useEffect, useState } from 'react';
import { login, loginParent } from '../api/auth';
import { useAuth } from '../store/auth';
import { useLocation, useNavigate } from 'react-router-dom';
import { LanguageSelect, useLanguage } from '../i18n/language';
import { canUseNotifications } from '../api/notifications';

const Login = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { state } = useLocation();
  const { loginSuccess } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [dob, setDob] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isParentLogin, setIsParentLogin] = useState(false);

  const [visible, setVisible] = useState(false);
  useEffect(() => { document.title = t('Sign in') + ' · Sri Sri Gurukul'; }, [t]);

  const setMode = parent => {
    if (isParentLogin === parent) return;
    setError('');
    setEmail('');
    setPassword('');
    setDob('');
    setVisible(false);
    setIsParentLogin(parent);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      let resp;
      if (isParentLogin) {
        resp = await loginParent(email, dob);
      } else {
        resp = await login(email, password);
      }
      const token = resp?.token || resp?.data?.token;
      const user = resp?.user || resp?.data?.user || null;
      if (!token) throw new Error('Token missing in response');
      loginSuccess(token, user);
      if (typeof state?.notifications === 'string' && canUseNotifications(user?.role)) {
        navigate({ pathname: '/notifications', search: state.notifications }, { replace: true });
        return;
      }
      navigate(isParentLogin ? '/parent-dashboard' : user?.role === 'Security' ? '/security-scanner' : '/');
    } catch (err) {
      setError(err?.response?.data?.message || err.message || t('Login failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="signin">
      <div className="signin-art">
        <img className="signin-campus" src="/gurukul-campus.jpg" alt="" />
        <div className="signin-school">
          <img src="/gurukul-official-logo.png?v=2" alt="Ved Vignan Maha Vidya Peeth" />
          <div>Sri Sri Gurukul<small>Bengaluru</small></div>
        </div>
      </div>
      <div className="signin-side">
        <section className="signin-panel" aria-labelledby="signin-title">
          <div className="signin-panel-top">
            <div className="signin-eyebrow">{t('Academic portal')}</div>
            <LanguageSelect />
          </div>
          <h1 id="signin-title">{t('Welcome back')}</h1>
          <p>{t(isParentLogin ? 'Sign in to view your child’s records and requests.' : 'Sign in to your staff account to continue.')}</p>
          <div className="signin-modes" role="group" aria-label={t('Account type')}>
            <button type="button" aria-pressed={!isParentLogin} disabled={loading} onClick={() => setMode(false)}>
              <BriefcaseBusiness size={17} /> {t('Staff')}
            </button>
            <button type="button" aria-pressed={isParentLogin} disabled={loading} onClick={() => setMode(true)}>
              <UsersRound size={18} /> {t('Parent')}
            </button>
          </div>
          {error && <div className="signin-error" role="alert"><CircleAlert size={17}/>{error}</div>}
          <form onSubmit={onSubmit}>
            <div>
              <label htmlFor="contact">{t(isParentLogin ? 'Parent phone or email' : 'Email address')}</label>
              <div className="signin-field">
                {isParentLogin ? <UserRound size={18}/> : <Mail size={18}/>}
                <input id="contact" autoComplete="username" autoCapitalize="none" type={isParentLogin ? 'text' : 'email'}
                  value={email} onChange={event => setEmail(event.target.value)}
                  placeholder={t(isParentLogin ? 'Phone number or email' : 'Enter your email address')} required />
              </div>
            </div>
            {isParentLogin ? (
              <div>
                <label htmlFor="birth-date">{t('Child’s date of birth')}</label>
                <div className="signin-field">
                  <CalendarDays size={18}/>
                  <input type="text" id="birth-date" inputMode="numeric" value={dob} autoComplete="off" maxLength={8}
                    onChange={event => setDob(event.target.value.replace(/\D/g, '').slice(0, 8))}
                    placeholder="DDMMYYYY" aria-describedby="dob-help" required />
                </div>
                <small id="dob-help">{t('For 16 August 2012, enter 16082012.')}</small>
              </div>
            ) : (
              <div>
                <label htmlFor="password">{t('Password')}</label>
                <div className="signin-field">
                  <LockKeyhole size={18}/>
                  <input type={visible ? 'text' : 'password'} id="password" autoComplete="current-password" value={password}
                    onChange={event => setPassword(event.target.value)} required placeholder={t('Enter your password')} />
                  <button type="button" aria-label={t(visible ? 'Hide password' : 'Show password')} onClick={() => setVisible(!visible)}>
                    {visible ? <EyeOff size={19}/> : <Eye size={19}/>}
                  </button>
                </div>
              </div>
            )}
            <button className="signin-submit" type="submit" disabled={loading || (isParentLogin && dob.length !== 8)}>
              {t(loading ? 'Signing in…' : 'Sign in')}{!loading && <ArrowRight size={19}/>}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
};

export default Login;
