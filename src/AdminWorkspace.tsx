import { PackagePlus, Trash2, Contact, UserRoundCog, CalendarDays, CalendarRange, Calendar, ClipboardList } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from './auth'
import { api, getApiErrorMessage } from './api'
import './admin-workspace.css'

const actions = ['Add Product', 'Delete Product', 'View User Details', 'Modify User', 'Daily Business', 'Monthly Business', 'Yearly Business', 'Overall Business'] as const
type Action = typeof actions[number]
const actionIcons = {
  'Add Product': PackagePlus, 'Delete Product': Trash2, 'View User Details': Contact, 'Modify User': UserRoundCog,
  'Daily Business': CalendarDays, 'Monthly Business': CalendarRange, 'Yearly Business': Calendar, 'Overall Business': ClipboardList,
} satisfies Record<Action, typeof PackagePlus>
type Product = { id: number; name: string }
type Category = { id: number; name: string }
type Report = { period: string; timeZone: string; totalRevenueInr: string; categories: { id: number; name: string; quantitySold: number }[] }
type UserDetails = { id: number; username: string; email: string; role: string; joiningDate: string }
const indianDigits = new Intl.NumberFormat('en-IN')
export function formatReportInr(amount: string) {
  const [whole, paise = ''] = amount.split('.')
  return '₹' + indianDigits.format(BigInt(whole)) + '.' + paise.padEnd(2, '0')
}

export function ReportResult({ report }: { report: Report }) {
  return <section className="admin-report-result" aria-label="Report results">
    <p>{report.period} · {report.timeZone}</p>
    <p>Total revenue {formatReportInr(report.totalRevenueInr)}</p>
    <p>Recorded paid totals can include Test Mode payments.</p>
    {report.categories.length ? <table><caption>Items sold by category</caption>
      <thead><tr><th scope="col">Category</th><th scope="col">Items sold</th></tr></thead>
      <tbody>{report.categories.map(row => <tr key={row.id}><th scope="row">{row.name}</th><td>{indianDigits.format(row.quantitySold)}</td></tr>)}</tbody>
    </table> : <p>No sales in this period.</p>}
  </section>
}

export function UserResult({ user }: { user: UserDetails }) {
  return <dl className="admin-user-result" aria-label="User details">
    <dt>User ID</dt><dd>{user.id}</dd><dt>Username</dt><dd>{user.username}</dd>
    <dt>Email</dt><dd>{user.email}</dd><dt>Role</dt><dd>{user.role}</dd>
    <dt>Joining date</dt><dd><time dateTime={user.joiningDate}>{new Date(user.joiningDate).toLocaleDateString('en-IN')}</time></dd>
  </dl>
}

export function AdminModal({ title, children, close, busy, trigger }: {
  title: string; children: ReactNode; close: () => void; busy: boolean; trigger: HTMLButtonElement
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const node = dialog.current!
    const previous = document.body.style.overflow
    node.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      node.close()
      document.body.style.overflow = previous
      if (trigger.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [trigger])

  return <dialog ref={dialog} aria-labelledby={titleId} className="account-card admin-modal"
    onCancel={event => { event.preventDefault(); if (!busy) close() }}
    onKeyDown={event => {
      if (event.key !== 'Tab') return
      const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)'))
      const first = controls[0]
      const last = controls.at(-1)
      if (!first || !last) return
      const active = document.activeElement
      if (!controls.some(control => control === active) || (event.shiftKey ? active === first : active === last)) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
      }
    }}>
    <header className="admin-modal-header"><h2 id={titleId}>{title}</h2>
      <button type="button" className="button" autoFocus disabled={busy} onClick={close}>Close</button>
    </header>
    {children}
  </dialog>
}

function ActionForm({ action, products, categories, reload, close, trigger }: {
  action: Action; products: Product[]; categories: Category[]; reload: () => Promise<void>; close: () => void; trigger: HTMLButtonElement
}) {
  const [busy, setBusy] = useState(false)
  const requestActive = useRef(false)
  const [error, setError] = useState('')
  const [validation, setValidation] = useState('')
  const [success, setSuccess] = useState('')
  const [productId, setProductId] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const deleting = action === 'Delete Product'
  const add = action === 'Add Product'
  const selected = products.find(product => product.id === Number(productId))
  const submitLabel = ({
    'Add Product': 'Add Product', 'Delete Product': 'Delete', 'View User Details': 'View User',
    'Modify User': 'Save Changes', 'Daily Business': 'Generate Report', 'Monthly Business': 'Generate Report',
    'Yearly Business': 'Generate Report', 'Overall Business': 'View Report',
  })[action]
  const reportType = ({
    'Daily Business': 'daily', 'Monthly Business': 'monthly', 'Yearly Business': 'yearly', 'Overall Business': 'overall',
  } as Partial<Record<Action, string>>)[action]
  const [report, setReport] = useState<Report | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if ((!reportType && !add && (!deleting || !confirmed)) || requestActive.current) return
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    requestActive.current = true
    setBusy(true)
    setError('')
    setValidation('')
    setSuccess('')
    setReport(null)
    try {
      if (reportType) {
        const response = await api.get<Report>('/admin/business/' + reportType, { params: values })
        setReport(response.data)
        return
      }
      if (deleting) {
        await api.delete('/admin/products/delete', { params: { productId } })
        setProductId('')
        setConfirmed(false)
        setSuccess('Product deleted.')
      } else {
        await api.post('/admin/products/add', {
          ...values, categoryId: Number(values.categoryId), priceInr: Number(values.priceInr),
          stockQuantity: Number(values.stockQuantity),
        })
        form.reset()
        setSuccess('Product added to the market.')
      }
      await reload()
    } catch (err) {
      setError(getApiErrorMessage(err, reportType ? 'Could not load the report.' : deleting ? 'Could not delete the product.' : 'Could not save the product.'))
    } finally {
      requestActive.current = false
      setBusy(false)
    }
  }

  return <AdminModal title={action} close={close} busy={busy} trigger={trigger}>
    <form className="admin-action-form" onSubmit={submit} onChange={() => {
        setValidation('')
        if (reportType) { setReport(null); setError('') }
      }}
      onInvalid={event => { const field = event.target; if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) setValidation(field.validationMessage) }}>
      <div className="field-grid">
        {add && <>
          <label>Product name<input name="name" required maxLength={120}/></label>
          <label>Category<select name="categoryId" required defaultValue="">
            <option value="" disabled>Select category</option>
            {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select></label>
          <label className="field-wide">Description<textarea name="description" required maxLength={1000}/></label>
          <label>Price (INR)<input name="priceInr" type="number" min="0.01" step="0.01" required/></label>
          <label>Unit<input name="unit" required maxLength={40} placeholder="500 g"/></label>
          <label>Stock<input name="stockQuantity" type="number" min="0" max="100000" required/></label>
          <label>Image URL<input name="imageUrl" type="url" pattern="https?://.+" maxLength={500} required/></label>
        </>}
        {action === 'Delete Product' && <label>Product ID<input type="number" min="1" required value={productId} onChange={event => { setProductId(event.target.value); setConfirmed(false); setSuccess(''); setError('') }}/></label>}
        {action === 'Daily Business' && <label>Date<input name="date" type="date" min="0001-01-01" max="9999-12-31" disabled={busy} required onInput={() => { setReport(null); setError(''); setValidation('') }}/></label>}
        {action === 'Monthly Business' && <label>Month<select name="month" disabled={busy} required defaultValue="">
          <option value="" disabled>Select month</option>
          {Array.from({ length: 12 }, (_, month) => <option value={month + 1} key={month}>{new Intl.DateTimeFormat('en-IN', { month: 'long' }).format(new Date(2000, month, 1))}</option>)}
        </select></label>}
        {(action === 'Monthly Business' || action === 'Yearly Business') && <label>Year<input name="year" type="number" min="1" max="9999" disabled={busy} required/></label>}
      </div>
      {deleting && <>
        {selected && <p>{selected.name}</p>}
        <label><input type="checkbox" checked={confirmed} disabled={busy} onChange={event => setConfirmed(event.target.checked)}/> Are you sure?</label>
      </>}
      {report && <ReportResult report={report}/>}
      {validation && <p className="auth-error" role="alert">{validation}</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {busy && <p role="status">{reportType ? 'Loading report…' : deleting ? 'Deleting product…' : 'Saving product…'}</p>}
      {success && <p className="auth-success" role="status">{success}</p>}
      <div className="admin-action-buttons">
        <button type="button" className="button" disabled={busy} onClick={close}>Cancel</button>
        <button type="submit" className={action === 'Delete Product' ? 'button admin-destructive' : 'button button-dark'}
          disabled={busy || (deleting && !confirmed)}>{submitLabel}</button>
      </div>
    </form>
  </AdminModal>
}

function UserAction({ editing, close, trigger, reload }: {
  editing: boolean; close: () => void; trigger: HTMLButtonElement; reload: () => Promise<void>
}) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const requestActive = useRef(false)
  const [busy, setBusy] = useState(false)
  const [id, setId] = useState('')
  const [details, setDetails] = useState<UserDetails | null>(null)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('CUSTOMER')
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const roleChanged = details !== null && role !== details.role

  function select(result: UserDetails) {
    setDetails(result)
    setUsername(result.username)
    setEmail(result.email)
    setRole(result.role)
    setConfirmed(false)
  }

  async function request(save: boolean) {
    if (requestActive.current || (save && (!details || (roleChanged && !confirmed)))) return
    if (!/^[1-9][0-9]*$/.test(id) || BigInt(id) > 9223372036854775807n) {
      setError('Enter a positive user ID within range.')
      return
    }
    requestActive.current = true
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (save && details) {
        const updates = {
          ...(username === details.username ? {} : { username }),
          ...(email === details.email ? {} : { email }),
          ...(roleChanged ? { role, confirmRoleChange: confirmed } : {}),
        }
        if (!Object.keys(updates).length) { setMessage('No changes to save.'); return }
        const response = await api.patch<UserDetails>('/admin/user/modify', { userId: id, ...updates })
        select(response.data)
        setMessage('User updated.')
        if (response.data.id === user?.id) {
          await logout()
          navigate('/admin/login', { replace: true })
          return
        }
        await reload()
      } else {
        setDetails(null)
        const response = await api.get<UserDetails>('/admin/user/getbyid', { params: { userId: id } })
        select(response.data)
      }
    } catch (reason) {
      setError(getApiErrorMessage(reason, save ? 'Could not update the user.' : 'Could not load the user.'))
    } finally {
      requestActive.current = false
      setBusy(false)
    }
  }

  return <AdminModal title={editing ? 'Modify User' : 'View User Details'} close={close} busy={busy} trigger={trigger}>
    <form className="admin-action-form" onSubmit={event => { event.preventDefault(); void request(editing && details !== null) }}>
      <div className="field-grid">
        <label>User ID<input type="text" inputMode="numeric" value={id} onChange={event => {
          setId(event.target.value); setDetails(null); setError(''); setMessage('')
        }} disabled={busy} required/></label>
        {editing && details && <>
          <label>Username<input value={username} maxLength={40} required disabled={busy} onChange={event => setUsername(event.target.value)}/></label>
          <label>Email<input type="email" value={email} maxLength={254} required disabled={busy} onChange={event => setEmail(event.target.value)}/></label>
          <label>Role<select value={role} disabled={busy} onChange={event => {setRole(event.target.value); setConfirmed(false)}}>
            <option>CUSTOMER</option><option>ADMIN</option>
          </select></label>
        </>}
      </div>
      {!editing && details && <UserResult user={details}/>}
      {roleChanged && <label><input type="checkbox" checked={confirmed} disabled={busy} onChange={event => setConfirmed(event.target.checked)}/> Confirm role change to {role}</label>}
      {busy && <p role="status">Working…</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {message && <p className="auth-success" role="status">{message}</p>}
      <div className="admin-action-buttons">
        <button type="button" className="button" disabled={busy} onClick={close}>Cancel</button>
        <button type="submit" className="button button-dark" disabled={busy || (roleChanged && !confirmed)}>
          {editing ? (details ? 'Save Changes' : 'Load User') : 'View User'}
        </button>
      </div>
    </form>
  </AdminModal>
}

export function AdminActions({ products, categories, reload }: { products: Product[]; categories: Category[]; reload: () => Promise<void> }) {
  const [selection, setSelection] = useState<{ action: Action; trigger: HTMLButtonElement } | null>(null)
  return <section aria-labelledby="admin-action-heading">
    <h2 id="admin-action-heading">Admin actions</h2>
    <div className="admin-action-grid">
      {actions.map(action => { const Icon = actionIcons[action]; return <button type="button" className="account-card admin-action-card" aria-haspopup="dialog" key={action}
        onClick={event => setSelection({ action, trigger: event.currentTarget })}><span className="admin-action-icon" aria-hidden="true"><Icon size={21}/></span>{action}</button>})}
    </div>
    {selection && (selection.action === 'View User Details' || selection.action === 'Modify User'
      ? <UserAction key={selection.action} editing={selection.action === 'Modify User'} trigger={selection.trigger} reload={reload} close={() => setSelection(null)}/>
      : <ActionForm key={selection.action} {...selection} products={products} categories={categories} reload={reload} close={() => setSelection(null)}/>)}
  </section>
}

export function AdminHeader({ logo }: { logo: ReactNode }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function signOut() {
    setBusy(true)
    setError('')
    try {
      await logout()
      navigate('/admin/login', { replace: true })
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not sign out. Please try again.'))
      setBusy(false)
    }
  }
  return <header className="admin-workspace-header">
    {logo}
    <p>Welcome, admin{user?.username ? ' · ' + user.username : ''}</p>
    <button type="button" className="button button-dark" onClick={signOut} disabled={busy}>{busy ? 'Signing out…' : 'Logout'}</button>
    {error && <p className="auth-error" role="alert">{error}</p>}
  </header>
}
