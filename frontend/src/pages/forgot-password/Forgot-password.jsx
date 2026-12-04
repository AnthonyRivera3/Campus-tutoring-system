import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import '../Login.css'
import './Forgot-password.css'
import './Forgot-password-mobile.css'

const API_URL = 'http://localhost:5001/api/auth/password-reset'
const STEPS = ['email', 'code', 'password', 'success']

async function resetRequest(endpoint, body) {
  const response = await fetch(`${API_URL}/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || 'Something went wrong. Please try again.')
  return data
}

export default function ForgotPassword() {
  const [step, setStep] = useState('email')
  const [slideDirection, setSlideDirection] = useState('forward')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [resendSeconds, setResendSeconds] = useState(0)

  // Visual cooldown mirrors the backend's 60-second per-account limit.
  useEffect(() => {
    if (resendSeconds <= 0) return undefined
    const timer = window.setTimeout(() => setResendSeconds((seconds) => Math.max(0, seconds - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [resendSeconds])

  const currentStep = STEPS.indexOf(step)

  function move(next) {
    setError('')
    setNotice('')
    setSlideDirection(STEPS.indexOf(next) < STEPS.indexOf(step) ? 'backward' : 'forward')
    setStep(next)
  }

  async function submit(event) {
    event.preventDefault()
    if (loading) return
    setError('')
    setNotice('')

    if (step === 'password' && password !== confirm) {
      setError('Your passwords do not match.')
      return
    }
    if (step === 'password' && password.length < 10) {
      setError('Choose a password with at least 10 characters.')
      return
    }

    setLoading(true)
    try {
      if (step === 'email') {
        await resetRequest('request', { email: email.trim().toLowerCase() })
        setResendSeconds(60)
        setSlideDirection('forward')
        setStep('code')
        setNotice('If an account uses this email, a six-digit code is on its way.')
      } else if (step === 'code') {
        const result = await resetRequest('verify', { email: email.trim().toLowerCase(), code })
        setResetToken(result.reset_token)
        move('password')
      } else if (step === 'password') {
        await resetRequest('complete', {
          email: email.trim().toLowerCase(),
          reset_token: resetToken,
          password,
        })
        setResetToken('')
        setPassword('')
        setConfirm('')
        move('success')
      }
    } catch (err) {
      setError(err.message || 'Unable to connect to CampusConnect. Try again.')
    } finally {
      setLoading(false)
    }
  }

  async function resendCode() {
    if (loading || resendSeconds > 0) return
    setLoading(true)
    setError('')
    setNotice('')
    try {
      await resetRequest('request', { email: email.trim().toLowerCase() })
      setResendSeconds(60)
      setCode('')
      setNotice('If your account exists, a new code will arrive. You can request another after 60 seconds.')
    } catch (err) {
      setError(err.message || 'Unable to resend the code.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-page fp-page">
      <aside className="login-hero fp-hero">
        <div className="login-logo"><span className="login-logo-icon">▮▮</span> CampusConnect</div>
        <p className="login-tagline">YOUR CAMPUS. YOUR CONNECTION.</p>
        <h2 className="login-heading">Back to learning.<br /><span className="login-accent">In a few steps.</span></h2>
        <p className="login-description">A quick, secure way back to your tutors, upcoming sessions, and the campus community.</p>
        <ul className="login-features">
          <li>✓ Verify your email</li>
          <li>✓ Set a fresh password</li>
          <li>✓ Pick up where you left off</li>
        </ul>
        <div className="fp-hero-foot">Account recovery · CampusConnect</div>
      </aside>

      <section className="login-card fp-card" aria-label="Recover your password">
        <Link className="fp-back" to="/login">← Back to login</Link>
        <div className="fp-step-heading">
          <p className="fp-eyebrow">ACCOUNT RECOVERY</p>
          <h1 className="login-title">
            {step === 'email' && 'Forgot your password?'}
            {step === 'code' && 'Check your inbox.'}
            {step === 'password' && 'Create a new password.'}
            {step === 'success' && 'You’re all set.'}
          </h1>
          <p className="fp-intro">
            {step === 'email' && 'Enter the email associated with your CampusConnect account.'}
            {step === 'code' && `Enter the six-digit code sent to ${email.trim().toLowerCase()}.`}
            {step === 'password' && 'Choose a strong, memorable password to secure your account.'}
            {step === 'success' && 'Your password was updated successfully. Sign in with your new credentials.'}
          </p>
        </div>

        <ol className="fp-progress" aria-label="Recovery steps">
          {['Email', 'Verify', 'Reset'].map((label, index) => (
            <li key={label} className={index < currentStep ? 'is-done' : index === currentStep ? 'is-current' : ''}>
              <span className="fp-progress-number">{index < currentStep ? '✓' : index + 1}</span>
              <span>{label}</span>
            </li>
          ))}
        </ol>

        {error && <p className="auth-error fp-feedback" role="alert">{error}</p>}
        {notice && <p className="auth-success fp-feedback" role="status">{notice}</p>}

        <div className="fp-stage-viewport">
          <div className={`fp-slide ${slideDirection === "backward" ? "fp-slide-back" : ""}`} key={step}>
            {step === 'success' ? (
              <div className="fp-success">
                <div className="fp-success-icon" aria-hidden="true">✓</div>
                <p>Your existing student or tutor account is ready to use.</p>
                <Link to="/login" className="fp-action fp-action-link">Return to login →</Link>
              </div>
            ) : (
              <form onSubmit={submit}>
                {step === 'email' && (
                  <>
                    <label htmlFor="fp-email">Email address</label>
                    <input id="fp-email" type="email" autoComplete="email" placeholder="you@college.edu" maxLength={254}
                      value={email} onChange={(e) => { setEmail(e.target.value); setResendSeconds(0) }} disabled={loading} required autoFocus />
                    <p className="fp-hint">For privacy, we'll show the same confirmation whether or not the email is registered.</p>
                  </>
                )}
                {step === 'code' && (
                  <>
                    <label htmlFor="fp-code">Six-digit verification code</label>
                    <input id="fp-code" className="fp-code-input" type="text" inputMode="numeric" autoComplete="one-time-code"
                      pattern="[0-9]{6}" placeholder="000000" minLength={6} maxLength={6}
                      value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      disabled={loading} required autoFocus />
                    <p className="fp-hint">The code expires in 10 minutes. Check your spam folder if you don't see it.</p>
                    <div className="fp-inline-actions">
                      <button type="button" className="fp-text-button" disabled={loading} onClick={() => move('email')}>Change email</button>
                      <button type="button" className="fp-text-button" disabled={loading || resendSeconds > 0} onClick={resendCode}>{resendSeconds > 0 ? `Resend in ${resendSeconds}s` : 'Resend code'}</button>
                    </div>
                  </>
                )}
                {step === 'password' && (
                  <>
                    <label htmlFor="fp-password">New password</label>
                    <div className="fp-password-wrap">
                      <input id="fp-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password"
                        minLength={10} maxLength={72} placeholder="At least 10 characters" value={password}
                        onChange={(e) => setPassword(e.target.value)} disabled={loading} required autoFocus />
                      <button type="button" className="fp-show-password" aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button>
                    </div>
                    <label htmlFor="fp-confirm">Confirm new password</label>
                    <input id="fp-confirm" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Re-enter your new password"
                      value={confirm} onChange={(e) => setConfirm(e.target.value)} disabled={loading} required />
                    <p className="fp-hint">Use a unique password you don't use on other websites.</p>
                  </>
                )}
                <button type="submit" className="submit-button fp-submit" disabled={loading}>
                  {loading ? 'Please wait…' : step === 'email' ? 'Send verification code →' : step === 'code' ? 'Verify code →' : 'Update password →'}
                </button>
              </form>
            )}
          </div>
        </div>
        <p className="fp-bottom">Remembered your password? <Link to="/login">Sign in</Link></p>
      </section>
    </main>
  )
}
