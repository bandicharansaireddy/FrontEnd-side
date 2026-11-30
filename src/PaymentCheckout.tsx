import {useEffect, useRef, useState} from 'react'
import {ArrowRight} from 'lucide-react'
import {useNavigate} from 'react-router-dom'
import {api, getApiErrorMessage} from './api'

type Proof = {razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string}
type Quote = {
  orderId: number; razorpayOrderId: string; amount: number; currency: string
  keyId: string; name: string; email: string; status: 'PENDING' | 'SUCCESS'
}
type Completion = {orderId: number; status: string}
type CheckoutOptions = {
  key: string; order_id: string; amount: number; currency: string; name: string
  prefill: {name: string; email: string}
  handler: (proof: Proof) => void
  modal: {ondismiss: () => void}
}
type CheckoutWindow = {open(): void; on(event: 'payment.failed', handler: () => void): void}
type RazorpayConstructor = new (options: CheckoutOptions) => CheckoutWindow
const host = window as Window & { Razorpay?: RazorpayConstructor }
let scriptLoad: Promise<RazorpayConstructor> | undefined

function loadCheckout(): Promise<RazorpayConstructor> {
  if (host.Razorpay) return Promise.resolve(host.Razorpay)
  if (!scriptLoad) {
    scriptLoad = new Promise<RazorpayConstructor>((resolve, reject) => {
      const script = document.createElement('script')
      const fail = () => {
        window.clearTimeout(timeout)
        script.remove()
        reject(new Error('Razorpay Checkout could not load. Your basket is unchanged.'))
      }
      const timeout = window.setTimeout(fail, 12000)
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.async = true
      script.onerror = fail
      script.onload = () => {
        if (!host.Razorpay) { fail(); return }
        window.clearTimeout(timeout)
        resolve(host.Razorpay)
      }
      document.head.appendChild(script)
    }).catch(error => { scriptLoad = undefined; throw error })
  }
  return scriptLoad
}

export function PaymentCheckout({owner, reload, disabled, empty = false}: {
  owner: number; reload: () => Promise<void>; disabled?: boolean; empty?: boolean
}) {
  const storageKey = 'freshmart-checkout-' + owner
  const [orderId, setOrderId] = useState<number | undefined>(() => {
    try { return Number(sessionStorage.getItem(storageKey)) || undefined } catch { return undefined }
  })
  const [progress, setProgress] = useState('')
  const [message, setMessage] = useState<{text: string; error: boolean}>()
  const [needsCheck, setNeedsCheck] = useState(Boolean(orderId))
  const active = useRef(false)
  const navigate = useNavigate()

  useEffect(() => {
    if (orderId) return
    const request = new AbortController()
    api.get<{pending: boolean}>("/payment/pending", {signal: request.signal})
      .then(({data}) => { if (!request.signal.aborted && data.pending) setNeedsCheck(true) })
      .catch(() => undefined)
    return () => request.abort()
  }, [orderId, owner])

  function reset() { active.current = false; setProgress('') }
  function begin(text: string) {
    if (active.current) return false
    active.current = true
    setProgress(text)
    setMessage(undefined)
    return true
  }

  async function success() {
    try { sessionStorage.removeItem(storageKey) } catch { /* Browser storage may be unavailable. */ }
    setOrderId(undefined)
    setNeedsCheck(false)
    await reload().catch(() => undefined)
    navigate('/orders', {state: {verifiedPayment: true}})
  }

  async function verify(proof: Proof) {
    setProgress('VERIFYING PAYMENT…')
    try {
      const {data} = await api.post<Completion>('/payment/verify', proof, {timeout: 30000})
      if (data.status !== 'SUCCESS') throw new Error('Payment verification is incomplete.')
      await success()
    } catch (error) {
      setNeedsCheck(true)
      setMessage({text: getApiErrorMessage(error, 'Payment verification was interrupted. Check payment status before paying again.'), error: true})
    } finally { reset() }
  }

  async function recover() {
    if (!begin('CHECKING PAYMENT…')) return
    try {
      const {data} = await api.post<Completion>('/payment/recover', {orderId}, {timeout: 30000})
      if (data.status !== 'SUCCESS') throw new Error('Payment verification is incomplete.')
      await success()
    } catch (error) {
      setMessage({text: getApiErrorMessage(error, 'Could not confirm payment status.'), error: true})
    } finally { reset() }
  }

  async function create() {
    if (disabled || !begin('OPENING CHECKOUT…')) return
    try {
      const {data} = await api.post<Quote>('/payment/create', undefined, {timeout: 30000})
      if (data.status === 'SUCCESS') { await success(); reset(); return }
      setOrderId(data.orderId)
      setNeedsCheck(true)
      try { sessionStorage.setItem(storageKey, String(data.orderId)) } catch { /* Server recovery remains available. */ }
      if (!data.keyId.startsWith('rzp_test_') || data.currency !== 'INR') throw new Error('Invalid Test Mode checkout.')
      let Razorpay: RazorpayConstructor
      try { Razorpay = await loadCheckout() }
      catch {
        setMessage({text: 'Razorpay Checkout could not load. Your basket is unchanged.', error: true})
        reset()
        return
      }
      let verifying = false
      let failed = false
      const checkout = new Razorpay({
        key: data.keyId, order_id: data.razorpayOrderId, amount: data.amount, currency: data.currency,
        name: 'FreshMart', prefill: {name: data.name, email: data.email},
        handler: proof => {
          if (verifying) return
          verifying = true
          void verify(proof)
        },
        modal: {ondismiss: () => {
          if (verifying) return
          setMessage({text: failed ? 'Payment failed. Your basket is unchanged.' : 'Checkout closed. Your basket is unchanged.', error: failed})
          reset()
        }},
      })
      checkout.on('payment.failed', () => {
        if (verifying) return
        failed = true
        setMessage({text: 'Payment failed. Your basket is unchanged.', error: true})
      })
      checkout.open()
    } catch (error) {
      setNeedsCheck(true)
      setMessage({text: getApiErrorMessage(error, 'Checkout could not be opened. Check payment status before trying again.'), error: true})
      reset()
    }
  }

  return <>
    {!empty && <button type="button" className="button button-dark checkout-button" disabled={disabled || Boolean(progress)}
      onClick={() => void create()}>{progress || 'LET’S CHECK OUT'} <ArrowRight size={18}/></button>}
    {needsCheck && <button type="button" className="text-link payment-status-button" disabled={Boolean(progress)}
      onClick={() => void recover()}>{progress === 'CHECKING PAYMENT…' ? progress : 'CHECK PAYMENT STATUS'}</button>}
    {message && <p className={message.error ? 'form-error' : 'demo-note'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
  </>
}
