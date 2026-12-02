import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useParams, useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import { ArrowDownRight, ArrowRight, Check, ChevronDown, Menu, Minus, Plus, Search, ShoppingBasket, Sprout, Truck, X } from 'lucide-react'
import { api, getApiErrorMessage } from './api'
import { AccountPage, AdminLoginPage, AdminRoute, AuthProvider, ForgotPasswordPage, LoginPage, ProtectedRoute, RegisterPage, ResetPasswordPage, VerifyOtpPage, useAuth } from './auth'
import {PaymentCheckout} from './PaymentCheckout'
import { AdminActions, AdminHeader, formatReportInr } from './AdminWorkspace'
import './style.css'

type Product = { id: number; name: string; category: string; price: number; unit: string; badge?: string; color: string; image: string; description: string; stockQuantity?: number }
type CartLine = { product: Product; quantity: number; lineTotal?: number }
const products: Product[] = [
  { id: 1, name: 'Sunshine mangoes', category: 'Fruit', price: 149, unit: '2 pcs', badge: 'IN SEASON', color: 'yellow', image: 'https://images.unsplash.com/photo-1553279768-865429fa0078?auto=format&fit=crop&w=900&q=85', description: 'Golden, juicy mangoes picked at peak ripeness. A little sunshine for your breakfast bowl.' },
  { id: 2, name: 'Baby spinach', category: 'Greens', price: 49, unit: 'bunch', badge: 'FARM PICK', color: 'green', image: 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=900&q=85', description: 'Tender, crisp baby spinach from nearby growers. Washed, fresh, and ready for your next salad.' },
  { id: 3, name: 'Heirloom tomatoes', category: 'Vegetables', price: 79, unit: '500 g', color: 'red', image: 'https://images.unsplash.com/photo-1546094096-0df4bcaaa337?auto=format&fit=crop&w=900&q=85', description: 'Deep red, wonderfully imperfect tomatoes bursting with garden-fresh flavour.' },
  { id: 4, name: 'Avocado duo', category: 'Fruit', price: 129, unit: '2 pcs', badge: 'BESTSELLER', color: 'green', image: 'https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?auto=format&fit=crop&w=900&q=85', description: 'Creamy avocados that are just right for toast, dips, and everything in between.' },
  { id: 5, name: 'Rainbow carrots', category: 'Vegetables', price: 69, unit: '500 g', color: 'orange', image: 'https://images.unsplash.com/photo-1445282768818-728615cc910a?auto=format&fit=crop&w=900&q=85', description: 'Sweet, colourful carrots grown in rich soil. Roast them whole or snack them raw.' },
  { id: 6, name: 'Strawberry crush', category: 'Fruit', price: 119, unit: '250 g', badge: 'JUST PICKED', color: 'pink', image: 'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?auto=format&fit=crop&w=900&q=85', description: 'Small-batch strawberries, sweet and fragrant from the first bite.' },
  { id: 7, name: 'Crisp cucumbers', category: 'Vegetables', price: 39, unit: '500 g', color: 'green', image: 'https://images.unsplash.com/photo-1604977042946-1eecc30f269e?auto=format&fit=crop&w=900&q=85', description: 'Cool, crunchy cucumbers harvested fresh for your salads and snacks.' },
  { id: 8, name: 'Sweet oranges', category: 'Fruit', price: 89, unit: '4 pcs', color: 'orange', image: 'https://images.unsplash.com/photo-1547514701-42782101795e?auto=format&fit=crop&w=900&q=85', description: 'Bright, juicy oranges packed with sunshine and easy-to-peel goodness.' },
]
type CartSummary = { subtotalInr: number; shippingInr: number; totalProducts: number; totalInr: number }
type CartSnapshot = { items: Array<{productId: number; name: string; description: string; imageUrl: string | null; unit: string; unitPriceInr: number; quantity: number; lineTotalInr: number}>; summary: CartSummary }
type CartContextValue = {
  cart: CartLine[]; summary: CartSummary | null; count: number; loading: boolean; busy: boolean;
  add: (product: Product, quantity?: number) => Promise<boolean>;
  change: (id: number, quantity: number) => Promise<boolean>;
  remove: (id: number) => Promise<boolean>;
  reload: () => Promise<void>;
}
const cartMoney = (amount: number) => `₹${amount.toFixed(2)}`
const CartContext = createContext<CartContextValue | null>(null)
const useCart = () => { const value = useContext(CartContext); if (!value) throw new Error('Cart context missing'); return value }
const money = (n: number) => `₹${n.toFixed(0)}`
type CatalogItem = { id:number; name:string; description:string; priceInr:number; unit:string; stockQuantity:number; imageUrl:string|null; imageUrls?: string[]; categoryName:string }
const toCatalogProduct = (item: CatalogItem, index: number): Product => ({
  id: item.id, name: item.name, description: item.description, price: Number(item.priceInr), unit: item.unit, stockQuantity: item.stockQuantity,
  category: item.categoryName, color: ['yellow','green','red','orange','pink'][index % 5],
  image: item.imageUrls?.[0] || item.imageUrl || '',
})
function useCatalog(enabled = true, allowDemo = true) {
  const [items, setItems] = useState(allowDemo ? products : [])
  const [loading, setLoading] = useState(true)
  const [catalogMessage, setCatalogMessage] = useState('')
  useEffect(() => {
    if (!enabled) return
    let active = true
    api.get<{ content?: CatalogItem[] } | CatalogItem[]>('/public/products', { params: { page: 0, size: 100 } })
      .then(({ data }) => {
        const rows = Array.isArray(data) ? data : data.content || []
        if (!active || (allowDemo && rows.length === 0)) return
        if (!allowDemo) {
          setItems(rows.map(toCatalogProduct))
          return
        }
        setItems(rows.map((item, index) => ({
          id: item.id, name: item.name, description: item.description, price: Number(item.priceInr), unit: item.unit, stockQuantity: item.stockQuantity,
          category: item.categoryName, color: ['yellow','green','red','orange','pink'][index % 5],
          image: item.imageUrl || products[index % products.length].image,
        })))
        setCatalogMessage('')
      })
      .catch(error => { if (active && allowDemo) setCatalogMessage(`${getApiErrorMessage(error, 'Catalog unavailable')} Showing the local demo catalog.`) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [enabled, allowDemo])
  return { items, loading, catalogMessage }
}

type CatalogCategory = { id: number; name: string; slug: string }
type CatalogPage = { content: CatalogItem[]; totalPages: number; username: string }

function useCustomerCatalog(enabled: boolean, selected: string, query: string, sort: string, page: number) {
  const [categories, setCategories] = useState<CatalogCategory[]>([])
  const [categoryError, setCategoryError] = useState('')
  const [loadingCategories, setLoadingCategories] = useState(enabled)
  const [result, setResult] = useState<{ key: string; items: Product[]; totalPages: number; error: string }>()
  const category = categories.find(item => item.name === selected)?.name ?? categories[0]?.name
  const key = JSON.stringify([category, query, sort, page])

  useEffect(() => {
    if (!enabled) return
    const request = new AbortController()
    api.get<CatalogCategory[]>('/categories', { signal: request.signal })
      .then(({ data }) => { if (!request.signal.aborted) setCategories(data) })
      .catch(error => { if (!request.signal.aborted) setCategoryError(getApiErrorMessage(error, 'Could not load categories.')) })
      .finally(() => { if (!request.signal.aborted) setLoadingCategories(false) })
    return () => request.abort()
  }, [enabled])

  useEffect(() => {
    if (!enabled || !category) return
    const request = new AbortController()
    api.get<CatalogPage>('/products', {
      signal: request.signal,
      params: { categoryName: category, q: query, sort, page, size: 24 },
    }).then(({ data }) => {
      if (!request.signal.aborted) setResult({ key, items: data.content.map(toCatalogProduct), totalPages: data.totalPages, error: '' })
    }).catch(error => {
      if (!request.signal.aborted) setResult({ key, items: [], totalPages: 0, error: getApiErrorMessage(error, 'Could not load fresh picks.') })
    })
    return () => request.abort()
  }, [enabled, category, query, sort, page, key])

  return {
    categories, category, items: result?.key === key ? result.items : [],
    totalPages: result?.key === key ? result.totalPages : 0,
    loading: loadingCategories || Boolean(category && result?.key !== key),
    error: categoryError || (result?.key === key ? result.error : ''),
  }
}

function Header() {
  const { count } = useCart(); const [open, setOpen] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [logoutError, setLogoutError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const signOut = async () => {
    setSigningOut(true)
    setLogoutError('')
    try {
      await logout()
      setOpen(false)
      navigate(user?.role === 'ADMIN' ? '/admin/login' : '/login', { replace: true })
    } catch (error) {
      setLogoutError(getApiErrorMessage(error, 'Could not sign out. Please try again.'))
    } finally {
      setSigningOut(false)
    }
  }
  const customerHome = useLocation().pathname === '/customerhome'
  const profile = user && <details className="profile-menu"><summary title={customerHome ? user.username : undefined}>{customerHome ? user.username : 'My account'}</summary><div className="profile-links"><Link to="/account" onClick={event => { event.currentTarget.closest('details')?.removeAttribute('open'); setOpen(false) }}>Account</Link><Link to="/orders" onClick={event => { event.currentTarget.closest('details')?.removeAttribute('open'); setOpen(false) }}>Orders</Link><button type="button" disabled={signingOut} onClick={signOut}>Logout</button>{logoutError && <span className="form-error" role="alert">{logoutError}</span>}</div></details>
  return <><div className="announcement">GOOD FOOD, GOOD MOOD <span>✳</span> FREE DELIVERY ON ORDERS OVER ₹499</div><header className="site-header"><Link to={customerHome ? "/customerhome" : "/"} className="wordmark"><span className="brand-icon"><Sprout size={22}/></span>freshmart<span className="brand-dot">.</span></Link><button className="mobile-toggle" aria-label="Toggle menu" onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button><nav className={open ? 'main-nav open' : 'main-nav'}><NavLink to="/shop" onClick={() => setOpen(false)}>Shop all</NavLink><a href="/#seasonal" onClick={() => setOpen(false)}>In season</a><NavLink to="/about" onClick={() => setOpen(false)}>Our story</NavLink><NavLink to="/contact" onClick={() => setOpen(false)}>Contact</NavLink>{user ? (!customerHome && profile) : <NavLink to="/login" onClick={() => setOpen(false)}>Sign in</NavLink>}</nav><div className="header-actions">{customerHome && profile}<Link to="/shop" className="search-link" aria-label="Shop"><Search size={20}/></Link><Link to="/cart" className="cart-link"><ShoppingBasket size={19}/><span>Basket</span><b>{count}</b></Link></div></header></>
}
function Footer() { const customerHome = useLocation().pathname === "/customerhome"; return <footer className="footer"><div className="footer-main"><div><Link to="/" className="wordmark"><span className="brand-icon"><Sprout size={22}/></span>freshmart<span className="brand-dot">.</span></Link><p>Fresh from good people.<br/>Delivered to your door.</p></div><div className="footer-links"><strong>THE GOOD STUFF</strong><Link to="/shop">Shop produce</Link><Link to="/about">{customerHome ? "About" : "Our story"}</Link><Link to="/contact">Get in touch</Link></div><div className="footer-note"><span>✳ GROWN WITH CARE</span><p>Little farms. Big flavour.<br/>A better kind of grocery run.</p></div></div><div className="footer-bottom"><span>© 2025 FreshMart Market</span><span>GOOD FOOD, NO FUSS.</span><div><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></div></div></footer> }
function ProductPhoto({ image, name }: { image: string; name: string }) {
  const [failed, setFailed] = useState(false)
  return image && !failed
    ? <img src={image} alt={name} loading="lazy" onError={() => setFailed(true)}/>
    : <span className="product-image-placeholder" role="img" aria-label={name + ' image unavailable'}><Sprout size={40}/></span>
}
function ProductCard({ product, customer = false }: { product: Product; customer?: boolean }) {
  const { cart, add, change, remove, busy } = useCart()
  const quantity = cart.find(line => line.product.id === product.id)?.quantity ?? 0
  const cannotAdd = busy || quantity >= (product.stockQuantity ?? Infinity)
  return <article className="product-card">
    <Link to={`/product/${product.id}`} className={`product-photo ${product.color}`}><ProductPhoto key={product.image} image={product.image} name={product.name}/><span className="photo-arrow"><ArrowDownRight size={20}/></span>{product.badge && <span className="product-badge">{product.badge}</span>}</Link>
    <div className="product-info"><div><Link to={`/product/${product.id}`} className="product-name">{product.name}</Link><span className="product-unit">{product.unit}</span>{customer && <p className="product-unit catalog-description">{product.description}</p>}</div>
      <div className="product-buy"><strong>{customer ? `₹${product.price.toFixed(2)}` : money(product.price)}</strong>{quantity === 0
        ? <button aria-label={`Add ${product.name} to basket`} disabled={cannotAdd} onClick={() => void add(product)}><Plus size={18}/></button>
        : <div className="product-card-quantity" role="group" aria-label={`${product.name} basket quantity`}>
            <button type="button" aria-label={`Decrease ${product.name} quantity`} disabled={busy}
              onClick={() => void (quantity === 1 ? remove(product.id) : change(product.id, quantity - 1))}><Minus size={14}/></button>
            <output aria-label={`${product.name} units in basket`}>{quantity}</output>
            <button type="button" aria-label={`Increase ${product.name} quantity`} disabled={cannotAdd}
              onClick={() => void change(product.id, quantity + 1)}><Plus size={14}/></button>
          </div>}</div></div>
  </article>
}
function ProductGrid({ items, customer }: { items: Product[]; customer?: boolean }) {
  return <div className="product-grid">{items.map(product => <ProductCard key={product.id} product={product} customer={customer}/>)}</div>
}
function Home() { const {items}=useCatalog(); const featured = items.slice(0, 4); return <><main><section className="hero"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-line"/> YOUR NEIGHBOURHOOD GREENGROCER</div><h1>Good food<br/>starts <em>here.</em></h1><p className="hero-description">Fresh-from-the-farm fruit & veg, picked with care and at your door before you can say “what’s for dinner?”</p><Link to="/shop" className="button button-dark">SHOP THE HARVEST <ArrowRight size={18}/></Link><div className="hero-footnote"><span>✳</span> FARM FRESH. ALWAYS.</div></div><div className="hero-art"><img className="hero-image" src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1300&q=90" alt="A colourful market display of fresh fruit and vegetables"/><div className="hero-sticker"><span>100%</span><small>GOOD<br/>GROWING</small></div><div className="hero-caption">PICKED FRESH<br/>DELIVERED DAILY ↗</div></div><div className="hero-number">01 — FRESHNESS FIRST</div></section><div className="ticker"><div>FRESH IS A FEELING <span>✳</span> EAT THE COLOURS <span>✳</span> GOOD FOOD, GOOD MOOD <span>✳</span> FRESH IS A FEELING <span>✳</span> EAT THE COLOURS <span>✳</span> GOOD FOOD, GOOD MOOD <span>✳</span></div></div><section className="section categories-section"><div className="section-heading"><div><div className="eyebrow">A LITTLE BIT OF EVERYTHING</div><h2>Pick your <em>colour.</em></h2></div><Link className="text-link" to="/shop">EXPLORE ALL <ArrowRight size={16}/></Link></div><div className="category-grid"><Link to="/shop?category=Fruit" className="category-tile cat-fruit"><div><span>01 / FRUIT</span><h3>Sweet<br/>& sunny.</h3><span className="category-link">SHOP FRUIT ↗</span></div><span className="category-emoji">🍊</span></Link><Link to="/shop?category=Vegetables" className="category-tile cat-veg"><div><span>02 / VEG</span><h3>Good green<br/>things.</h3><span className="category-link">SHOP VEG ↗</span></div><span className="category-emoji">🥬</span></Link><Link to="/shop?category=Greens" className="category-tile cat-greens"><div><span>03 / GREENS</span><h3>Leaf it<br/>to us.</h3><span className="category-link">SHOP GREENS ↗</span></div><span className="category-emoji">🌿</span></Link></div></section><section className="section featured-section" id="seasonal"><div className="section-heading"><div><div className="eyebrow">RIGHT NOW, AT THEIR BEST</div><h2>Fresh picks <em>this week.</em></h2></div><Link className="text-link" to="/shop">SHOP EVERYTHING <ArrowRight size={16}/></Link></div><ProductGrid items={featured}/></section><section className="promise"><div className="promise-mark">✳</div><div className="promise-copy"><div className="eyebrow">A GOOD THING, DELIVERED</div><h2>From the soil<br/>to your <em>soul.</em></h2></div><div className="promise-text"><p>We work with small farms and thoughtful growers to bring you produce that’s picked at its best. Less time in transit means more taste on your table.</p><Link to="/about" className="button button-dark">MEET YOUR GROWERS <ArrowRight size={18}/></Link></div></section><section className="trust-row"><div><span>✳</span><strong>Picked at peak</strong><small>Only when it’s ready.</small></div><div><Truck size={25}/><strong>Fast & fresh</strong><small>Same-day delivery slots.</small></div><div><span>♡</span><strong>Good people</strong><small>Fair prices for growers.</small></div><div><Check size={24}/><strong>No funny stuff</strong><small>Just the good produce.</small></div></section><section className="newsletter"><div><span className="eyebrow">THE GOOD STUFF, WEEKLY</span><h2>A little fresh<br/>in your inbox.</h2><p>New season picks, quick recipes and market notes. No spam, promise.</p></div><NewsletterForm/></section></main></> }
function NewsletterForm() { const [email, setEmail] = useState(''); const [done, setDone] = useState(false); return <form className="newsletter-form" onSubmit={e => { e.preventDefault(); if (email.includes('@')) setDone(true) }}><label htmlFor="newsletter-email">YOUR EMAIL ADDRESS</label><div><input id="newsletter-email" type="email" placeholder="you@example.com" required value={email} onChange={e => setEmail(e.target.value)}/><button className="button button-dark">{done ? 'YOU’RE ON THE LIST ✓' : 'COUNT ME IN ↗'}</button></div><small>By subscribing, you agree to receive our occasional market notes.</small></form> }
function Shop({ customer = false }: { customer?: boolean }) {
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState(params.get('q') || '')
  const [sort, setSort] = useState('featured')
  const [page, setPage] = useState(0)
  const selected = params.get('category') || ''
  const guest = useCatalog(!customer)
  const customerSort = sort === 'low' ? 'price-asc' : sort === 'high' ? 'price-desc' : 'featured'
  const secured = useCustomerCatalog(customer, selected, query, customerSort, page)
  const category = customer ? secured.category : selected || 'All produce'
  const tabs = customer ? secured.categories.map(item => item.name) : ['All produce', 'Fruit', 'Vegetables', 'Greens']
  const guestMatches = useMemo(() => guest.items
    .filter(product => (category === 'All produce' || product.category === category) && product.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : a.id - b.id),
    [guest.items, category, query, sort])
  const items = customer ? secured.items : guestMatches
  const loading = customer ? secured.loading : guest.loading
  const message = customer ? secured.error : guest.catalogMessage

  return <main className="page-shell shop-page">
    <div className="page-kicker">THE MARKET / <span>SHOP</span></div>
    <div className="shop-title"><div><div className="eyebrow">FRESH FROM OUR GROWERS</div><h1>Good things<br/>are <em>in season.</em></h1></div><p>Small-batch produce with a big dose of good. Picked fresh, delivered happy.</p></div>
    <div className="shop-toolbar">
      <div className="filter-list">{tabs.map(name => <button key={name} className={category === name ? 'filter active' : 'filter'}
        aria-pressed={category === name} onClick={() => { setPage(0); setParams(name === 'All produce' ? {} : {category: name}) }}>{name}</button>)}</div>
      <div className="shop-controls">
        <label className="search-box"><Search size={17}/><input value={query} onChange={event => { setPage(0); setQuery(event.target.value) }} placeholder="Find something fresh" aria-label="Search products"/></label>
        <label className="sort-box"><select value={sort} onChange={event => { setPage(0); setSort(event.target.value) }} aria-label="Sort products"><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select><ChevronDown size={16}/></label>
      </div>
    </div>
    {message && <p className="api-note" role={customer ? 'alert' : 'status'}>{message}</p>}
    {(!customer || (!loading && !message)) && <p className="result-count">{items.length} GOOD THING{items.length === 1 ? '' : 'S'} TO EAT</p>}
    {loading && !items.length ? <div className="empty-state" role="status">Loading fresh picks…</div>
      : items.length ? <ProductGrid items={items} customer={customer}/>
      : customer ? !message && <div className="empty-state"><h2>No products found</h2></div>
      : <div className="empty-state"><span>🥭</span><h2>Nothing in this crate.</h2><p>Try another search or browse the whole market.</p><button className="button button-dark" onClick={() => {setQuery('');setParams({})}}>SHOW ALL PRODUCE</button></div>}
    {customer && secured.totalPages > 1 && <nav className="filter-list" aria-label="Product pages">
      <button className="filter" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
      <button className="filter" disabled={page + 1 >= secured.totalPages} onClick={() => setPage(page + 1)}>Next</button>
    </nav>}
  </main>
}
function ProductDetail() {
  const { id } = useParams()
  const { items, loading } = useCatalog(true, false)
  const productId = Number(id)
  return <SelectedProductDetail key={id} productId={productId} items={items} loading={loading}/>
}

function SelectedProductDetail({productId, items, loading}: {productId: number; items: Product[]; loading: boolean}) {
  const { add, busy } = useCart()
  const [qty, setQty] = useState(1)
  const [added, setAdded] = useState(false)
  const [detail, setDetail] = useState<Product | null>()
  const listed = items.find(item => item.id === productId)
  const validId = Number.isSafeInteger(productId) && productId > 0

  useEffect(() => {
    if (!validId || loading || listed) return
    const request = new AbortController()
    api.get<CatalogItem>(`/public/products/${productId}`, {signal: request.signal})
      .then(({data}) => {
        if (!request.signal.aborted) setDetail(data.id === productId ? toCatalogProduct(data, 0) : null)
      })
      .catch(() => {
        if (!request.signal.aborted) setDetail(null)
      })
    return () => request.abort()
  }, [validId, productId, loading, listed])

  const product = listed ?? detail
  if (validId && !product && (loading || detail === undefined)) {
    return <main className="page-shell empty-state" role="status">Loading fresh picks…</main>
  }
  if(!product) return <main className="page-shell empty-state"><h1>That produce is out of season.</h1><Link to="/shop" className="button button-dark">BACK TO THE MARKET</Link></main>; return <main className="page-shell detail-page"><div className="page-kicker"><Link to="/shop">THE MARKET</Link> / {product.category.toUpperCase()} / <span>{product.name.toUpperCase()}</span></div><div className="detail-grid"><div className={`detail-photo ${product.color}`}><img src={product.image} alt={product.name}/>{product.badge && <span className="product-badge">{product.badge}</span>}</div><div className="detail-copy"><div className="eyebrow">✳ FRESH FROM OUR GROWERS</div><h1>{product.name}<em>.</em></h1><p className="detail-unit">Sold by {product.unit} · Grown with care</p><div className="detail-price">{money(product.price)} <small>/ {product.unit}</small></div><p className="detail-description">{product.description}</p><div className="stock-note"><span/> PICKED FRESH — AVAILABLE TODAY</div><div className="detail-actions"><div className="quantity"><button aria-label="Decrease quantity" onClick={()=>setQty(Math.max(1,qty-1))}><Minus size={17}/></button><span>{qty}</span><button aria-label="Increase quantity" onClick={()=>setQty(qty+1)}><Plus size={17}/></button></div><button className="button button-dark" disabled={busy} onClick={async()=>{setAdded(await add(product,qty))}}>{added?'ADDED TO YOUR BASKET ✓':`ADD TO BASKET · ${money(product.price*qty)}`} <ShoppingBasket size={18}/></button></div><div className="detail-perks"><span>✳ Picked at peak</span><span><Truck size={16}/> Delivered with care</span></div></div></div><section className="related"><div className="section-heading"><div><div className="eyebrow">YOU MIGHT ALSO LIKE</div><h2>More good <em>stuff.</em></h2></div><Link to="/shop" className="text-link">VIEW MARKET <ArrowRight size={16}/></Link></div><ProductGrid items={items.filter(p=>p.id!==product.id).slice(0,4)}/></section></main> }
function Cart() {
  const { cart, change, remove, summary, loading, busy, reload } = useCart()
  const { user } = useAuth()
  if (loading) return <main className="page-shell cart-page"><p className="empty-state" role="status">Loading your basket…</p></main>
  if (!summary) return <main className="page-shell cart-page"><div className="empty-state"><h2>Could not load your basket.</h2><button className="button button-dark" onClick={() => void reload().catch(() => undefined)}>TRY AGAIN</button></div></main>
  const { subtotalInr, shippingInr, totalProducts, totalInr } = summary
  return <main className="page-shell cart-page"><div className="page-kicker">THE MARKET / <span>YOUR BASKET</span></div><div className="cart-heading"><h1>Your good<br/><em>stuff.</em></h1><span>{totalProducts} ITEM{totalProducts===1?'':'S'}</span></div>{cart.length===0 ? <div className="empty-state"><span>🧺</span><h2>Your cart is empty. Start shopping!</h2><p>It’s a good time to fill it with something fresh.</p><Link className="button button-dark" to={user ? "/customerhome" : "/shop"}>{user ? "CONTINUE SHOPPING" : "SHOP THE HARVEST"} <ArrowRight size={17}/></Link>{user && <PaymentCheckout owner={user.id} reload={reload} empty/>}</div> : <div className="cart-layout"><div className="cart-lines">{cart.map(({product,quantity,lineTotal})=><div className="cart-line" key={product.id}><Link to={`/product/${product.id}`} className={`cart-thumb ${product.color}`}><ProductPhoto key={product.image} image={product.image} name={product.name}/></Link><div className="line-main"><Link to={`/product/${product.id}`} className="product-name">{product.name}</Link><span>{product.unit} · {cartMoney(product.price)} each</span><div className="line-quantity"><button aria-label="Decrease quantity" disabled={busy} onClick={()=>void change(product.id,quantity-1)}><Minus size={15}/></button><b>{quantity}</b><button aria-label="Increase quantity" disabled={busy} onClick={()=>void change(product.id,quantity+1)}><Plus size={15}/></button></div></div><strong>{cartMoney(lineTotal ?? product.price*quantity)}</strong><button className="remove-line" aria-label={`Remove ${product.name}`} disabled={busy} onClick={()=>void remove(product.id)}><X size={17}/></button></div>)}</div><aside className="order-summary"><h2>Your total, so far.</h2><div><span>Subtotal</span><strong>{cartMoney(subtotalInr)}</strong></div><div><span>Delivery</span><strong>{shippingInr===0?'FREE':cartMoney(shippingInr)}</strong></div><div><span>Total products</span><strong>{totalProducts}</strong></div>{shippingInr>0&&<p className="delivery-hint">Add {cartMoney(499-subtotalInr)} for free delivery.</p>}<div className="summary-total"><span>TOTAL</span><strong>{cartMoney(totalInr)}</strong></div>{user ? <PaymentCheckout owner={user.id} reload={reload} disabled={busy}/> : <Link to="/login" state={{from:'/cart'}} className="button button-dark checkout-button">LET’S CHECK OUT <ArrowRight size={18}/></Link>}</aside></div>}</main> }
function Checkout() { const { cart, reload, summary, loading }=useCart(); const {user}=useAuth(); const [placed,setPlaced]=useState(false); const [orderId,setOrderId]=useState<number|null>(null); const [busy,setBusy]=useState(false); const [error,setError]=useState(''); if(loading)return <main className="page-shell empty-state" role="status">Loading your basket…</main>; if(!cart.length&&!placed)return <main className="page-shell empty-state"><h1>Nothing to check out.</h1><Link to="/shop" className="button button-dark">FILL YOUR BASKET</Link></main>; if(placed)return <main className="page-shell confirmation"><div className="success-mark">✓</div><div className="eyebrow">ORDER RECEIVED / DEMO MODE</div><h1>That’s a good<br/><em>thing.</em></h1><p>{orderId?`Order #${orderId} is recorded as unpaid demo checkout. No payment was collected.`:'Your demo order is confirmed locally. No payment was collected.'} Thanks for shopping fresh!</p><Link to="/shop" className="button button-dark">BACK TO THE MARKET <ArrowRight size={17}/></Link></main>; return <main className="page-shell checkout-page"><div className="page-kicker">THE MARKET / <Link to="/cart">YOUR BASKET</Link> / <span>CHECKOUT</span></div><div className="checkout-head"><h1>Almost<br/><em>yours.</em></h1><span>DEMO CHECKOUT · NO PAYMENT TAKEN</span></div><div className="checkout-layout"><form className="address-form" onSubmit={async e=>{e.preventDefault();setError('');setBusy(true);try{const v=Object.fromEntries(new FormData(e.currentTarget).entries());if(user){const {data:address}=await api.post<{id:number}>('/addresses',{fullName:v.fullName,mobile:v.mobile,addressLine:v.addressLine,city:v.city,pincode:v.pincode});const {data:order}=await api.post<{id:number}>('/orders',{addressId:address.id});setOrderId(order.id);await reload()}else setOrderId(null);setPlaced(true)}catch(err){setError(getApiErrorMessage(err,'Could not place this order. Please try again.'))}finally{setBusy(false)}}}><h2>Where should we drop it?</h2><div className="field-grid"><label>FULL NAME<input name="fullName" required minLength={3} placeholder="Your name"/></label><label>MOBILE NUMBER<input name="mobile" required pattern="[0-9]{10}" inputMode="numeric" placeholder="10-digit number" title="Enter a 10 digit mobile number"/></label><label className="field-wide">DELIVERY ADDRESS<textarea name="addressLine" required minLength={8} placeholder="Flat, street, neighbourhood" rows={3}/></label><label>CITY<input name="city" required placeholder="City" defaultValue="Hyderabad"/></label><label>PIN CODE<input name="pincode" required pattern="[0-9]{6}" inputMode="numeric" placeholder="6-digit PIN"/></label></div>{error&&<p className="form-error" role="alert">{error}</p>}<button className="button button-dark" disabled={busy}>{busy?'PLACING ORDER…':'PLACE DEMO ORDER'} <ArrowRight size={18}/></button><p className="demo-note">This is a development flow. No payment is collected and no delivery is scheduled.</p></form><aside className="order-summary"><h2>Your basket</h2>{cart.map(l=><div key={l.product.id}><span>{l.quantity} × {l.product.name}</span><strong>{cartMoney(l.lineTotal ?? l.quantity*l.product.price)}</strong></div>)}<div className="summary-total"><span>DEMO TOTAL</span><strong>{cartMoney(summary?.totalInr ?? 0)}</strong></div></aside></div></main> }
type HistoryItem = {
  productId: number; name: string; description: string; imageUrl: string | null;
  quantity: number; unitPriceInr: number; lineTotalInr: number;
}
type HistoryOrder = {
  id: number; status: string; paymentStatus: string; totalInr: number; deliveryFeeInr: number;
  createdAt: string; items: HistoryItem[];
}
function OrderHistory() {
  const location = useLocation()
  const [orders, setOrders] = useState<HistoryOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const request = new AbortController()
    api.get<{orders: HistoryOrder[]}>('/orders', {params: {page: 0, size: 50}, signal: request.signal})
      .then(({data}) => {
        if (!Array.isArray(data.orders)) throw new Error('Paid order history is unavailable')
        if (!request.signal.aborted) setOrders(data.orders)
      })
      .catch(err => {
        if (!request.signal.aborted) setError(getApiErrorMessage(err, 'Could not load your orders.'))
      })
      .finally(() => { if (!request.signal.aborted) setLoading(false) })
    return () => request.abort()
  }, [])

  return <main className="page-shell account-page">
    <div className="page-kicker">FRESHMART / <span>ORDER HISTORY</span></div>
    <div className="account-banner">
      <div className="eyebrow">YOUR MARKET RUNS</div>
      <h1>Good things<br/><em>you ordered.</em></h1>
      <p>View your completed Test Mode purchases here. No real payment or delivery is scheduled.</p>
      {location.state?.verifiedPayment && <p className="auth-success" role="status">Payment successful</p>}
    </div>
    {loading ? <div className="empty-state" role="status">Loading your orders…</div>
      : error ? <p className="auth-error" role="alert">{error}</p>
      : orders.length === 0 ? <div className="empty-state">
        <h2>You have not placed any orders yet</h2>
        <p>Your first FreshMart order is a few good picks away.</p>
        <Link className="button button-dark" to="/customerhome">START SHOPPING</Link>
      </div> : <div className="order-history">{orders.map(order => <article className="account-card" key={order.id}>
        <div className="eyebrow">ORDER #{order.id} · {new Date(order.createdAt).toLocaleDateString()}</div>
        <h2>{cartMoney(order.totalInr)} <small>· {order.paymentStatus.replaceAll('_', ' ')}</small></h2>
        <div className="cart-lines">{order.items.map(item => <div className="cart-line" key={item.productId}>
          <div className="cart-thumb"><ProductPhoto key={item.imageUrl} image={item.imageUrl ?? ''} name={item.name}/></div>
          <div className="line-main">
            <strong className="product-name">{item.quantity} × {item.name}</strong>
            {item.description && <span>{item.description}</span>}
            <span>{cartMoney(item.unitPriceInr)} each</span>
            <span>Item total {cartMoney(item.lineTotalInr)}</span>
          </div>
        </div>)}</div>
        <p>Delivery {cartMoney(order.deliveryFeeInr)}</p>
        <span className="stock-note">{order.status}</span>
      </article>)}</div>}
    <Link to="/account" className="text-link">BACK TO YOUR ACCOUNT <ArrowRight size={16}/></Link>
  </main>
}
const editableOrderStatuses = ['PLACED','PROCESSING','READY','DELIVERED','CANCELLED']
function AdminPage(){type ProductRow={id:number;name:string;priceInr:number;stockQuantity:number;categoryId:number;description:string;unit:string;imageUrl:string|null};type OrderRow={id:number;status:string;totalInr:number;fullName:string;createdAt:string};type UserRow={id:number;fullName:string;email:string;role:string};const[dashboard,setDashboard]=useState<{products:number;users:number;orders:number;pendingOrders:number;paidOrders:number;collectedRevenueInr:string;undatedPaidOrders:number}|null>(null);const[products,setProducts]=useState<ProductRow[]>([]);const[categories,setCategories]=useState<{id:number;name:string}[]>([]);const[orders,setOrders]=useState<OrderRow[]>([]);const[users,setUsers]=useState<UserRow[]>([]);const[error,setError]=useState('');const[message,setMessage]=useState('');const[categoryName,setCategoryName]=useState('');const[categorySlug,setCategorySlug]=useState('');const load=async()=>{
  setError('')
  // Allow the hosted database pool to establish connections before timing out.
  const timeout = 25_000
  const results = await Promise.allSettled([
    api.get('/admin/dashboard',{timeout}).then(({data})=>setDashboard(data)),
    api.get('/products',{timeout,params:{page:0,size:100}}).then(({data})=>setProducts(data.content||[])),
    api.get('/admin/orders',{timeout,params:{page:0,size:30}}).then(({data})=>setOrders(data.content||[])),
    api.get('/admin/users',{timeout,params:{page:0,size:30}}).then(({data})=>setUsers(data.content||[])),
    api.get('/categories',{timeout}).then(({data})=>setCategories(data)),
  ])
  const failure = results.find(result=>result.status==='rejected')
  if(failure) setError(getApiErrorMessage(failure.reason,'Admin data could not be loaded.'))
};useEffect(()=>{void load()},[]);const createCategory=async(e:React.FormEvent)=>{e.preventDefault();try{await api.post('/admin/categories',{name:categoryName,slug:categorySlug});setMessage('Category created.');setCategoryName('');setCategorySlug('');await load()}catch(err){setError(getApiErrorMessage(err,'Could not create the category.'))}};return <main className="page-shell account-page admin-workspace"><AdminHeader logo={<Link to="/" className="wordmark"><span className="brand-icon"><Sprout size={22}/></span>freshmart<span className="brand-dot">.</span></Link>}/><div className="page-kicker">FRESHMART / <span>ADMIN WORKSPACE</span></div><div className="account-banner"><div className="eyebrow">MARKET CONTROL ROOM</div><h1>Keep things<br/><em>growing.</em></h1><p>Operational counts include unpaid orders. Recorded paid totals can include Test Mode payments.</p></div>{error&&<p className="auth-error" role="alert">{error}</p>}{message&&<p className="auth-success" role="status">{message}</p>}<div className="trust-row admin-metrics">{[['PRODUCTS',dashboard?.products],['ACCOUNTS',dashboard?.users],['ORDERS',dashboard?.orders],['PLACED',dashboard?.pendingOrders],['PAID ORDERS',dashboard?.paidOrders],['COLLECTED TOTAL',dashboard?.collectedRevenueInr ? formatReportInr(dashboard.collectedRevenueInr) : undefined]].map(([label,value])=>{
  const collected = label === 'COLLECTED TOTAL'
  const amount = value ?? '…'
  const fontSize = collected ? 'min(30px, calc(100cqi / ' + String(Math.max(1, String(amount).length * 0.72)) + '))' : undefined
  return <div key={String(label)} className={collected ? 'collected-total-card' : undefined}><strong style={collected ? {fontSize} : undefined}>{amount}</strong><small>{label}</small></div>
})}</div><AdminActions products={products} categories={categories} reload={load}/><div className="account-grid"><section className="account-card"><div className="eyebrow">CATALOG</div><h2>Manage existing products.</h2><div className="admin-list">{products.map(product=><div key={product.id} className="admin-product-row"><span><strong>{product.name}</strong><small>{money(Number(product.priceInr))} · {product.stockQuantity} in stock</small></span><div className="admin-product-controls"><button type="button" className="button" onClick={async()=>{const name=window.prompt("Product name",product.name);if(name===null)return;const rawPrice=window.prompt("Price in INR",String(product.priceInr));if(rawPrice===null)return;try{await api.put(`/admin/products/${product.id}`,{categoryId:product.categoryId,name,description:product.description,priceInr:Number(rawPrice),unit:product.unit,stockQuantity:product.stockQuantity,imageUrl:product.imageUrl,active:true});await load()}catch(err){setError(getApiErrorMessage(err))}}}>EDIT</button><button type="button" className="button admin-destructive" aria-label={`Deactivate ${product.name}`} onClick={async()=>{try{await api.delete(`/admin/products/${product.id}`);await load()}catch(err){setError(getApiErrorMessage(err))}}}>DELETE</button></div></div>)}</div></section><div className="account-card"><div className="eyebrow">ORDER DESK</div><h2>Recent orders.</h2>{orders.map(order=><label key={order.id} className="admin-order"><span><strong>#{order.id} · {order.fullName}</strong><small>{money(Number(order.totalInr))}</small></span><select value={order.status} disabled={!editableOrderStatuses.includes(order.status)} onChange={async e=>{try{await api.patch(`/admin/orders/${order.id}/status`,{status:e.target.value});await load()}catch(err){setError(getApiErrorMessage(err))}}}>{!editableOrderStatuses.includes(order.status) && <option value={order.status}>{order.status}</option>}{editableOrderStatuses.map(s=><option key={s}>{s}</option>)}</select></label>)}<form className="admin-category" onSubmit={createCategory}><h2>Add a category.</h2><label>NAME<input value={categoryName} onChange={e=>setCategoryName(e.target.value)} required/></label><label>SLUG<input value={categorySlug} onChange={e=>setCategorySlug(e.target.value)} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" required/></label><button className="button button-dark">CREATE CATEGORY</button></form></div></div><section className="account-card admin-users"><div className="eyebrow">CUSTOMERS</div><h2>Latest accounts.</h2>{users.map(person=><p key={person.id}><strong>{person.fullName}</strong> · {person.email} · {person.role}</p>)}</section></main>}
function InfoPage({title, eyebrow, children}: {title:React.ReactNode;eyebrow:string;children:React.ReactNode}) { return <main className="page-shell info-page"><div className="page-kicker">FRESHMART / <span>{eyebrow}</span></div><div className="info-banner"><div className="eyebrow">{eyebrow}</div><h1>{title}</h1></div><div className="info-content">{children}</div></main> }
function About() { return <InfoPage title={<>Good people.<br/><em>Good produce.</em></>} eyebrow="OUR STORY"><p>FreshMart started with a simple thought: the best food comes from people who care about how it grows.</p><p>We partner with small farms and local growers, bringing their seasonal harvest straight to your neighbourhood. That means fresher produce for your table and fairer prices for the people who grow it.</p><h2>Picked with purpose.</h2><p>Every week, we choose what’s at its best. We keep the journey short, the standards high, and the packaging thoughtful. Good food should feel good all the way home.</p><Link to="/shop" className="button button-dark">MEET THIS WEEK’S HARVEST <ArrowRight size={17}/></Link></InfoPage> }
function Contact() { const [sent,setSent]=useState(false); return <InfoPage title={<>Let’s talk<br/><em>fresh.</em></>} eyebrow="CONTACT"><p>Questions about your order, a grower you’d like us to meet, or a recipe worth sharing? Drop us a note.</p>{sent?<div className="success-message">Thanks for reaching out. We’ll be in touch soon. ✳</div>:<form className="contact-form" onSubmit={e=>{e.preventDefault();setSent(true)}}><label>YOUR NAME<input required minLength={2} placeholder="Name"/></label><label>EMAIL ADDRESS<input required type="email" placeholder="you@example.com"/></label><label>WHAT’S ON YOUR MIND?<textarea required minLength={10} rows={5} placeholder="Tell us a little more…"/></label><button className="button button-dark">SEND YOUR NOTE <ArrowRight size={17}/></button></form>}</InfoPage> }
function SimplePolicy({terms=false}:{terms?:boolean}) { return <InfoPage title={terms?<>The fine<br/><em>print.</em></>:<>Your privacy<br/><em>matters.</em></>} eyebrow={terms?'TERMS':'PRIVACY'}><p>Last updated October 2025</p><h2>{terms?'Using FreshMart':'Information we collect'}</h2><p>This FreshMart demo storefront is built for local development. It does not process payments or transmit personal information to a production service. Contact and newsletter forms show a local confirmation only.</p><h2>{terms?'Orders and availability':'How we use information'}</h2><p>Products, prices, delivery details and order flows shown here are illustrative. A real FreshMart service would explain its data practices, delivery coverage, refund policy, and terms before accepting live orders.</p><Link to="/shop" className="text-link">BACK TO THE MARKET <ArrowRight size={16}/></Link></InfoPage> }
function NotFound(){return <main className="page-shell empty-state"><span>🥬</span><h1>We can’t find that aisle.</h1><p>Let’s take you back to the good stuff.</p><Link to="/" className="button button-dark">GO HOME</Link></main>}
const GUEST_CART_KEY = 'freshmart-cart'
const GUEST_IMPORT_KEY = 'freshmart-cart-import'

function readGuestCart(): CartLine[] {
  try { const data = JSON.parse(localStorage.getItem(GUEST_CART_KEY) || '[]'); return Array.isArray(data) ? data : [] }
  catch { return [] }
}

async function importGuestCart(owner: number, signal: AbortSignal) {
  const items = readGuestCart().map(line => ({productId: line.product.id, quantity: line.quantity}))
  if (!items.length) return
  const stored = localStorage.getItem(GUEST_IMPORT_KEY)
  const pending = stored ? JSON.parse(stored) as { owner: number; importId: string } : { owner, importId: crypto.randomUUID() }
  if (pending.owner !== owner) return
  const mark = JSON.stringify(pending)
  if (!stored) localStorage.setItem(GUEST_IMPORT_KEY, mark)
  const {data} = await api.post<CartSnapshot>('/cart/merge', {importId: pending.importId, items}, {signal})
  if (localStorage.getItem(GUEST_IMPORT_KEY) === mark) {
    localStorage.removeItem(GUEST_CART_KEY)
    localStorage.removeItem(GUEST_IMPORT_KEY)
  }
  return data
}

function App() {
  const { user } = useAuth()
  const [guest, setGuest] = useState<CartLine[]>(() => user ? [] : readGuestCart())
  const [server, setServer] = useState<CartSnapshot | null>(null)
  const [loading, setLoading] = useState(Boolean(user))
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{message: string; error: boolean} | null>(null)
  const pending = useRef(false)

  const cartRevision = useRef(0)

  async function reload() {
    if (!user) return
    const revision = ++cartRevision.current
    try {
      const {data} = await api.get<CartSnapshot>('/cart')
      if (revision !== cartRevision.current || pending.current) return
      setServer(data)
      setNotice(null)
    } catch (error) {
      if (revision === cartRevision.current && !pending.current) {
        setNotice({message: getApiErrorMessage(error, 'Could not load your saved basket.'), error: true})
      }
      throw error
    }
  }

  useEffect(() => {
    if (!user) return
    const request = new AbortController()
    const options = { signal: request.signal }
    async function initialize(owner: number) {
      try {
        const imported = await importGuestCart(owner, request.signal).catch(error => {
          if (!request.signal.aborted) setNotice({message: getApiErrorMessage(error, 'Could not import your guest basket.'), error: true})
        })
        const data = imported ?? (await api.get<CartSnapshot>('/cart', options)).data
        if (!request.signal.aborted) setServer(data)
      } catch (error) {
        if (!request.signal.aborted) setNotice({message: getApiErrorMessage(error, 'Could not load your saved basket.'), error: true})
      } finally {
        if (!request.signal.aborted) setLoading(false)
      }
    }
    void initialize(user.id)
    return () => request.abort()
  }, [user?.id])

  useEffect(() => {
    if (!user) localStorage.setItem(GUEST_CART_KEY, JSON.stringify(guest))
  }, [guest, user?.id])

  function updateGuest(update: (current: CartLine[]) => CartLine[]) {
    localStorage.removeItem(GUEST_IMPORT_KEY)
    setGuest(update)
  }

  async function mutate(write: () => Promise<{data: CartSnapshot}>, message?: string) {
    if (loading || pending.current) return false
    pending.current = true
    cartRevision.current++
    setBusy(true)
    setNotice(null)
    try {
      setServer((await write()).data)
      if (message) setNotice({message, error: false})
      return true
    } catch (error) {
      setNotice({message: getApiErrorMessage(error, 'Could not update your basket.'), error: true})
      return false
    } finally {
      cartRevision.current++
      pending.current = false
      setBusy(false)
    }
  }

  const cart = user ? server?.items.map(item => ({
    quantity: item.quantity, lineTotal: item.lineTotalInr,
    product: {id: item.productId, name: item.name, description: item.description, category: 'Produce',
      price: item.unitPriceInr, unit: item.unit, color: 'green', image: item.imageUrl || ''},
  })) ?? [] : guest
  const localSubtotal = user ? 0 : guest.reduce((total, line) => total + line.product.price * line.quantity, 0)
  const localCount = guest.reduce((sum, line) => sum + line.quantity, 0)
  const localShipping = !guest.length || localSubtotal >= 499 ? 0 : 40
  const summary = user ? server?.summary ?? null : {
    subtotalInr: localSubtotal, shippingInr: localShipping, totalProducts: localCount, totalInr: localSubtotal + localShipping,
  }
  const value: CartContextValue = {
    cart, summary, loading, busy: loading || busy, count: summary?.totalProducts ?? 0, reload,
    async add(product, quantity = 1) {
      if (user) return mutate(() => quantity === 1
        ? api.post<CartSnapshot>('/cart/add', {productId: product.id})
        : api.post<CartSnapshot>('/cart/items', {productId: product.id, quantity}), 'Added to cart')
      updateGuest(current => current.some(line => line.product.id === product.id)
        ? current.map(line => line.product.id === product.id ? {...line, quantity: line.quantity + quantity} : line)
        : [...current, {product, quantity}])
      return true
    },
    async change(productId, quantity) {
      if (user) return mutate(() => api.put<CartSnapshot>('/cart/update', {productId, quantity}))
      updateGuest(current => quantity < 1 ? current.filter(line => line.product.id !== productId)
        : current.map(line => line.product.id === productId ? {...line, quantity} : line))
      return true
    },
    async remove(productId) {
      if (user) return mutate(() => api.delete<CartSnapshot>('/cart/remove', {data: {productId}}))
      updateGuest(current => current.filter(line => line.product.id !== productId))
      return true
    },
  }

  return <CartContext.Provider value={value}>
    {notice && <div className="api-note" role={notice.error ? 'alert' : 'status'}>{notice.message}</div>}
    <Header/><Routes><Route path="/" element={<Home/>}/><Route path="/shop" element={<Shop/>}/><Route path="/customerhome" element={<ProtectedRoute><Shop customer/></ProtectedRoute>}/><Route path="/product/:id" element={<ProductDetail/>}/><Route path="/cart" element={<Cart/>}/><Route path="/checkout" element={<Navigate to="/cart" replace/>}/>{import.meta.env.VITE_ENABLE_DEMO_CHECKOUT === "true" && <Route path="/demo-checkout" element={<ProtectedRoute><Checkout/></ProtectedRoute>}/>}<Route path="/orders" element={<ProtectedRoute><OrderHistory/></ProtectedRoute>}/><Route path="/admin/login" element={<AdminLoginPage/>}/><Route path="/admin" element={<AdminRoute><AdminPage/></AdminRoute>}/><Route path="/about" element={<About/>}/><Route path="/contact" element={<Contact/>}/><Route path="/privacy" element={<SimplePolicy/>}/><Route path="/terms" element={<SimplePolicy terms/>}/><Route path="/login" element={<LoginPage/>}/><Route path="/register" element={<RegisterPage/>}/><Route path="/forgot-password" element={<ForgotPasswordPage/>}/><Route path="/verify-otp" element={<VerifyOtpPage/>}/><Route path="/reset-password" element={<ResetPasswordPage/>}/><Route path="/account" element={<ProtectedRoute><AccountPage/></ProtectedRoute>}/><Route path="*" element={<NotFound/>}/></Routes><Footer/>
  </CartContext.Provider>
}

function SessionApp() {
  const { user } = useAuth()
  return <App key={user?.id ?? 'guest'} />
}

createRoot(document.getElementById('app')!).render(<React.StrictMode><BrowserRouter><AuthProvider><SessionApp/></AuthProvider></BrowserRouter></React.StrictMode>)
