import { useState } from 'react'
import { Button, Field, Input, Notice } from '../components/ui'
import { supabase } from '../lib/supabase'
import { useAuth } from './context'

const wrong = (e, fallback) => (e.status === 429 ? 'Too many tries. Wait a few minutes, then try again.' : !e.status ? 'Could not reach the server. Check your internet and try again.' : fallback)

function Shell({ title, children }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink p-4">
      <div className="flex w-full max-w-[420px] flex-col gap-5 rounded-2xl bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-3 border-b border-inner pb-4">
          <span className="font-head text-lg font-bold tracking-tight">KEPLIX admin</span>
          <span className="rounded-md bg-[#5c1d14] px-2 py-0.5 text-xs font-semibold text-[#ffd9d2]">Internal, staff only</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {children}
      </div>
    </main>
  )
}

function Password({ notice }) {
  const { check } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const r = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (r.error) {
      setError(wrong(r.error, 'Wrong email or password.'))
      setBusy(false)
      return
    }
    await check()
  }
  return (
    <Shell title="Staff sign in">
      {notice && <Notice>{notice}</Notice>}
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Work email"><Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        {error && <Notice tone="bad">{error}</Notice>}
        <Button type="submit" busy={busy}>Continue</Button>
      </form>
      <p className="text-sm text-muted">Only KEPLIX staff accounts work here. There is no sign-up. Next you will be asked for the code from your authenticator app.</p>
    </Shell>
  )
}

function CodeForm({ factorId }) {
  const { check } = useAuth()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const r = await supabase.auth.mfa.challengeAndVerify({ factorId, code })
    if (r.error) {
      setError(wrong(r.error, 'That code is not right. Codes change every 30 seconds, so use the newest one.'))
      setCode('')
      setBusy(false)
      return
    }
    await check()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="6-digit code from your authenticator app">
        <Input inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" title="Six digits" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="text-lg tracking-[0.3em] tabular-nums" />
      </Field>
      {error && <Notice tone="bad">{error}</Notice>}
      <Button type="submit" busy={busy} disabled={code.length !== 6}>Sign in</Button>
    </form>
  )
}

function Setup() {
  const [factor, setFactor] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const start = async () => {
    setBusy(true)
    setError('')
    // a setup that was left half way blocks a new one
    const old = await supabase.auth.mfa.listFactors()
    for (const f of old.data?.all ?? []) if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id })
    const r = await supabase.auth.mfa.enroll({ factorType: 'totp', issuer: 'KEPLIX admin', friendlyName: 'KEPLIX admin' })
    if (r.error) setError(wrong(r.error, 'Could not start the setup. Try again.'))
    else setFactor({ id: r.data.id, qr: r.data.totp.qr_code, secret: r.data.totp.secret })
    setBusy(false)
  }
  if (!factor)
    return (
      <>
        <p className="text-ink2">This account has no authenticator app yet. Install one on your phone, such as Google Authenticator, then continue. You need it every time you sign in.</p>
        {error && <Notice tone="bad">{error}</Notice>}
        <Button onClick={start} busy={busy}>Show the QR code</Button>
      </>
    )
  return (
    <>
      <p className="text-ink2">Scan this with the authenticator app, then type the code it shows.</p>
      <img src={factor.qr} alt="QR code for your authenticator app" width="200" height="200" className="self-center" />
      <details className="text-sm">
        <summary className="flex min-h-11 items-center font-semibold">Can't scan it?</summary>
        <p className="text-muted">Type this key into the app instead. Do not share it with anyone.</p>
        <p className="mt-1 font-semibold break-all select-all">{factor.secret}</p>
      </details>
      <CodeForm factorId={factor.id} />
    </>
  )
}

export default function SignIn() {
  const { phase, notice, factorId, userId, email, message, check, signOut } = useAuth()
  if (phase === 'signin') return <Password notice={notice} />
  const other = <Button kind="plain" onClick={signOut}>Use another account</Button>
  if (phase === 'code') return <Shell title="Enter your code"><CodeForm factorId={factorId} />{other}</Shell>
  if (phase === 'setup') return <Shell title="Set up your authenticator"><Setup />{other}</Shell>
  if (phase === 'denied')
    return (
      <Shell title="This account has no access">
        <p className="text-ink2">{email} is not on the KEPLIX staff list. If it should be, send this account ID to the founder.</p>
        <p className="rounded-lg bg-page p-3 text-sm font-semibold break-all select-all">{userId}</p>
        {other}
      </Shell>
    )
  if (phase === 'error')
    return (
      <Shell title="Could not sign you in">
        <Notice tone="bad">{message}</Notice>
        <Button onClick={check}>Try again</Button>
        {other}
      </Shell>
    )
  return <div role="status" className="flex min-h-screen items-center justify-center bg-ink text-white">Loading</div>
}
