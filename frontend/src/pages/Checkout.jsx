import { useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useSite } from '../context/SiteContext';
import { useToast } from '../context/ToastContext';
import * as addressService from '../services/addressService';
import * as catalogService from '../services/catalogService';
import * as orderService from '../services/orderService';
import { setAuthToken, clearCartToken } from '../services/api';
import { formatCurrency, extractErrorMessage } from '../utils/format';
import { trackEvent } from '../utils/analytics';
import { isValidPhone, isValidEmail, sanitizePhoneDigits, formatPhoneDisplay } from '../utils/validators';
import Button from '../components/ui/Button';
import { Input, PasswordInput, Textarea, Checkbox } from '../components/ui/FormField';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import Seo from '../components/common/Seo';

const EMPTY_FORM = {
  shipping_full_name: '',
  shipping_phone: '',
  shipping_email: '',
  shipping_address: '',
  shipping_city: '',
  shipping_area: '',
  shipping_postal_code: '',
  delivery_notes: '',
};

const EMPTY_ALT_SHIPPING = {
  full_name: '',
  phone: '',
  address: '',
  city: '',
  area: '',
  postal_code: '',
};

export default function Checkout() {
  const { cart, items, basketInstances, subtotal, refresh: refreshCart } = useCart();
  const { isAuthenticated, user, login, refresh: refreshAuth } = useAuth();
  const { settings } = useSite();
  const toast = useToast();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [useNewAddress, setUseNewAddress] = useState(!isAuthenticated);
  const [form, setForm] = useState({
    ...EMPTY_FORM,
    shipping_full_name: user?.name || '',
    shipping_email: user?.email || '',
    shipping_phone: sanitizePhoneDigits(user?.phone || ''),
  });
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [couponCode, setCouponCode] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [shipping, setShipping] = useState({ amount: 0, zone: null });
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [saveAddress, setSaveAddress] = useState(false);
  const [shipToDifferentAddress, setShipToDifferentAddress] = useState(false);
  const [altShipping, setAltShipping] = useState(EMPTY_ALT_SHIPPING);
  const [showLogin, setShowLogin] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const checkoutTracked = useRef(false);

  useEffect(() => {
    if (checkoutTracked.current || items.length === 0) return;
    checkoutTracked.current = true;
    trackEvent('begin_checkout', {
      currency: 'PKR',
      value: subtotal,
      items: items.map((item) => ({
        item_id: String(item.product.id),
        item_name: item.product.name,
        price: item.quantity ? item.line_total / item.quantity : item.line_total,
        quantity: item.quantity,
      })),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  function validate() {
    if (!useNewAddress) return true;

    const next = {};
    if (!form.shipping_full_name.trim()) next.shipping_full_name = 'Full name is required.';
    if (!isValidPhone(form.shipping_phone, { required: true })) next.shipping_phone = 'Enter a valid Pakistani mobile number, e.g. 0300 1234567.';
    if (!isAuthenticated && !isValidEmail(form.shipping_email)) {
      next.shipping_email = 'A valid email is required so we can send your order details and account access.';
    } else if (form.shipping_email && !isValidEmail(form.shipping_email)) {
      next.shipping_email = 'Enter a valid email address.';
    }
    if (!form.shipping_address.trim()) next.shipping_address = 'Address is required.';
    if (!form.shipping_city.trim()) next.shipping_city = 'City is required.';

    if (shipToDifferentAddress) {
      if (!altShipping.full_name.trim()) next.alt_full_name = 'Full name is required.';
      if (!isValidPhone(altShipping.phone, { required: true })) next.alt_phone = 'Enter a valid Pakistani mobile number, e.g. 0300 1234567.';
      if (!altShipping.address.trim()) next.alt_address = 'Address is required.';
      if (!altShipping.city.trim()) next.alt_city = 'City is required.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  useEffect(() => {
    if (isAuthenticated) {
      addressService.getAddresses().then((data) => {
        setAddresses(data);
        const def = data.find((a) => a.is_default) || data[0];
        if (def) {
          setSelectedAddressId(def.id);
          setUseNewAddress(false);
        } else {
          setUseNewAddress(true);
        }
      });
    }
  }, [isAuthenticated]);

  // Fills in account details after logging in mid-checkout, without overwriting
  // anything the customer already typed as a guest.
  useEffect(() => {
    if (!user) return;
    setForm((f) => ({
      ...f,
      shipping_full_name: f.shipping_full_name || user.name || '',
      shipping_email: f.shipping_email || user.email || '',
      shipping_phone: f.shipping_phone || sanitizePhoneDigits(user.phone || ''),
    }));
  }, [user]);

  async function handleInlineLogin(e) {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      await login(loginForm);
      await refreshCart();
      setShowLogin(false);
      toast.success('Logged in successfully');
    } catch (err) {
      setLoginError(extractErrorMessage(err, 'Invalid email or password'));
    } finally {
      setLoggingIn(false);
    }
  }

  const city = useNewAddress
    ? (shipToDifferentAddress ? altShipping.city : form.shipping_city)
    : addresses.find((a) => a.id === selectedAddressId)?.city;

  const cartWeight =
    items.reduce((sum, item) => sum + item.quantity * (item.product.weight ?? 1), 0) +
    basketInstances.reduce(
      (sum, cb) => sum + (cb.items || []).reduce((s, bi) => s + bi.quantity * (bi.product.weight ?? 1), 0),
      0
    );

  useEffect(() => {
    if (!city || !subtotal) return;
    const discountedSubtotal = coupon ? subtotal - coupon.discount_amount : subtotal;
    catalogService.estimateShipping(city, discountedSubtotal, cartWeight).then(setShipping).catch(() => {});
  }, [city, subtotal, coupon, cartWeight]);

  async function handleApplyCoupon() {
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    try {
      const data = await catalogService.validateCoupon(couponCode.trim(), subtotal);
      setCoupon(data);
      toast.success(`Coupon applied: -${formatCurrency(data.discount_amount)}`);
    } catch (err) {
      setCoupon(null);
      toast.error(extractErrorMessage(err, 'Invalid coupon'));
    } finally {
      setCouponLoading(false);
    }
  }

  const discount = coupon?.discount_amount || 0;
  const tax = 0;
  const total = Math.max(0, subtotal - discount + (shipping.amount || 0) + tax);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!items.length && !basketInstances.filter((cb) => cb.items?.length > 0).length) {
      toast.error('Your cart is empty');
      return;
    }
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = {
        payment_method: paymentMethod,
        coupon_code: coupon?.code,
        delivery_notes: form.delivery_notes,
      };

      if (!useNewAddress && selectedAddressId) {
        payload.address_id = selectedAddressId;
      } else if (shipToDifferentAddress) {
        Object.assign(payload, {
          billing_same_as_shipping: false,
          billing_full_name: form.shipping_full_name,
          billing_phone: form.shipping_phone,
          billing_address: form.shipping_address,
          billing_city: form.shipping_city,
          billing_area: form.shipping_area,
          billing_postal_code: form.shipping_postal_code,
          shipping_full_name: altShipping.full_name,
          shipping_phone: altShipping.phone,
          shipping_email: form.shipping_email,
          shipping_address: altShipping.address,
          shipping_city: altShipping.city,
          shipping_area: altShipping.area,
          shipping_postal_code: altShipping.postal_code,
        });
      } else {
        Object.assign(payload, {
          shipping_full_name: form.shipping_full_name,
          shipping_phone: form.shipping_phone,
          shipping_email: form.shipping_email,
          shipping_address: form.shipping_address,
          shipping_city: form.shipping_city,
          shipping_area: form.shipping_area,
          shipping_postal_code: form.shipping_postal_code,
        });
      }

      const order = await orderService.checkout(payload);

      trackEvent('purchase', {
        transaction_id: order.order_number,
        currency: 'PKR',
        value: order.total,
        shipping: order.shipping_amount,
        items: (order.items || []).map((item) => ({
          item_id: String(item.product_id ?? item.product_slug ?? item.product_name),
          item_name: item.product_name,
          price: item.price,
          quantity: item.quantity,
        })),
      });

      // A first-time guest checkout creates an account behind the scenes so
      // the order can be tracked — log the browser into it transparently.
      if (order.auth_token) {
        setAuthToken(order.auth_token);
        clearCartToken();
        await refreshAuth();
      }

      await refreshCart();

      if (saveAddress && useNewAddress) {
        try {
          await addressService.createAddress({
            full_name: form.shipping_full_name,
            phone: form.shipping_phone,
            address_line: form.shipping_address,
            city: form.shipping_city,
            area: form.shipping_area,
            postal_code: form.shipping_postal_code,
          });
        } catch {
          // Order already placed successfully — don't block on a non-critical save.
        }
      }

      toast.success('Order placed successfully!');
      if (paymentMethod === 'jazzcash' || paymentMethod === 'easypaisa') {
        navigate(`/payment-instructions/${order.order_number}`, { state: { order } });
      } else {
        navigate(`/order-confirmation/${order.order_number}`, { state: { order } });
      }
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Checkout failed'));
    } finally {
      setSubmitting(false);
    }
  }

  if (!cart) return <LoadingSpinner className="min-h-[50vh]" />;

  const filledBaskets = basketInstances.filter((cb) => cb.items?.length > 0);

  if (!items.length && !filledBaskets.length) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-slate-600">Your cart is empty.</p>
        <Button as={Link} to="/shop" className="mt-4">Continue Shopping</Button>
      </div>
    );
  }

  const codEnabled = settings['payment.cod_enabled'] === '1';
  const onlineEnabled = settings['payment.online_enabled'] === '1';
  const jazzcashEnabled = settings['payment.jazzcash_enabled'] === '1';
  const easypaisaEnabled = settings['payment.easypaisa_enabled'] === '1';

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Seo title="Checkout" noindex />
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Checkout</h1>
      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-sm font-bold text-slate-900">
              {useNewAddress && shipToDifferentAddress ? 'Billing Address' : 'Delivery Address'}
            </h2>

            {!isAuthenticated && (
              <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                {!showLogin ? (
                  <p className="text-sm text-slate-600">
                    Already have an account?{' '}
                    <button type="button" className="font-medium text-emerald-700 hover:underline" onClick={() => setShowLogin(true)}>
                      Log in
                    </button>{' '}
                    to use your saved address, or continue below as a guest.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">Log In</h3>
                      <button type="button" className="text-xs text-slate-500 hover:underline" onClick={() => setShowLogin(false)}>
                        Continue as guest instead
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Input
                        label="Email"
                        type="email"
                        value={loginForm.email}
                        onChange={(e) => setLoginForm((f) => ({ ...f, email: e.target.value }))}
                      />
                      <PasswordInput
                        label="Password"
                        value={loginForm.password}
                        onChange={(e) => setLoginForm((f) => ({ ...f, password: e.target.value }))}
                      />
                    </div>
                    {loginError && <p className="text-xs text-red-600">{loginError}</p>}
                    <div className="flex items-center gap-3">
                      <Button type="button" size="sm" loading={loggingIn} onClick={handleInlineLogin}>Log In</Button>
                      <Link to="/forgot-password" className="text-xs text-slate-500 hover:underline">Forgot password?</Link>
                    </div>
                  </div>
                )}
              </div>
            )}

            {isAuthenticated && addresses.length > 0 && (
              <div className="mb-4 space-y-2">
                {addresses.map((addr) => (
                  <label key={addr.id} className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50">
                    <input
                      type="radio"
                      name="address"
                      checked={!useNewAddress && selectedAddressId === addr.id}
                      onChange={() => {
                        setSelectedAddressId(addr.id);
                        setUseNewAddress(false);
                      }}
                      className="mt-1"
                    />
                    <span>
                      <strong>{addr.full_name}</strong> — {addr.address_line}, {addr.city} {addr.postal_code}
                      <br />
                      <span className="text-slate-500">{addr.phone}</span>
                    </span>
                  </label>
                ))}
                <label className="flex cursor-pointer items-center gap-2 text-sm text-emerald-700">
                  <input type="radio" name="address" checked={useNewAddress} onChange={() => setUseNewAddress(true)} />
                  Use a new address
                </label>
              </div>
            )}

            {useNewAddress && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Full Name"
                  required
                  error={errors.shipping_full_name}
                  value={form.shipping_full_name}
                  onChange={(e) => setForm((f) => ({ ...f, shipping_full_name: e.target.value }))}
                />
                <Input
                  label="Mobile Number"
                  type="tel"
                  required
                  placeholder="0300 1234567"
                  error={errors.shipping_phone}
                  value={formatPhoneDisplay(form.shipping_phone)}
                  onChange={(e) => setForm((f) => ({ ...f, shipping_phone: sanitizePhoneDigits(e.target.value) }))}
                />
                <div className="sm:col-span-2">
                  <Input
                    label="Email"
                    type="email"
                    required={!isAuthenticated}
                    error={errors.shipping_email}
                    value={form.shipping_email}
                    onChange={(e) => setForm((f) => ({ ...f, shipping_email: e.target.value }))}
                  />
                  {!isAuthenticated && !errors.shipping_email && (
                    <p className="mt-1 text-xs text-slate-500">We'll email your order details and account login.</p>
                  )}
                </div>
                <Input
                  label="Address"
                  required
                  className="sm:col-span-2"
                  error={errors.shipping_address}
                  value={form.shipping_address}
                  onChange={(e) => setForm((f) => ({ ...f, shipping_address: e.target.value }))}
                />
                <Input
                  label="City"
                  required
                  error={errors.shipping_city}
                  value={form.shipping_city}
                  onChange={(e) => setForm((f) => ({ ...f, shipping_city: e.target.value }))}
                />
                <Input label="Area" value={form.shipping_area} onChange={(e) => setForm((f) => ({ ...f, shipping_area: e.target.value }))} />
                <Input label="Postal Code" value={form.shipping_postal_code} onChange={(e) => setForm((f) => ({ ...f, shipping_postal_code: e.target.value }))} />

                <div className="sm:col-span-2 space-y-2 border-t border-slate-100 pt-3">
                  <Checkbox
                    label="Save this information for future orders"
                    checked={saveAddress}
                    onChange={(e) => setSaveAddress(e.target.checked)}
                  />
                  <Checkbox
                    label="Ship to a different address"
                    checked={shipToDifferentAddress}
                    onChange={(e) => setShipToDifferentAddress(e.target.checked)}
                  />
                </div>
              </div>
            )}

            {useNewAddress && shipToDifferentAddress && (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <h3 className="mb-3 text-sm font-bold text-slate-900">Shipping Address</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Full Name"
                    required
                    error={errors.alt_full_name}
                    value={altShipping.full_name}
                    onChange={(e) => setAltShipping((f) => ({ ...f, full_name: e.target.value }))}
                  />
                  <Input
                    label="Mobile Number"
                    type="tel"
                    required
                    placeholder="0300 1234567"
                    error={errors.alt_phone}
                    value={formatPhoneDisplay(altShipping.phone)}
                    onChange={(e) => setAltShipping((f) => ({ ...f, phone: sanitizePhoneDigits(e.target.value) }))}
                  />
                  <Input
                    label="Address"
                    required
                    className="sm:col-span-2"
                    error={errors.alt_address}
                    value={altShipping.address}
                    onChange={(e) => setAltShipping((f) => ({ ...f, address: e.target.value }))}
                  />
                  <Input
                    label="City"
                    required
                    error={errors.alt_city}
                    value={altShipping.city}
                    onChange={(e) => setAltShipping((f) => ({ ...f, city: e.target.value }))}
                  />
                  <Input label="Area" value={altShipping.area} onChange={(e) => setAltShipping((f) => ({ ...f, area: e.target.value }))} />
                  <Input
                    label="Postal Code"
                    value={altShipping.postal_code}
                    onChange={(e) => setAltShipping((f) => ({ ...f, postal_code: e.target.value }))}
                  />
                </div>
              </div>
            )}

            <Textarea
              label="Delivery Notes (optional)"
              className="mt-3"
              value={form.delivery_notes}
              onChange={(e) => setForm((f) => ({ ...f, delivery_notes: e.target.value }))}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-sm font-bold text-slate-900">Payment Method</h2>
            <div className="space-y-2">
              {codEnabled && (
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50">
                  <input type="radio" name="payment" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} />
                  Cash on Delivery
                </label>
              )}
              {onlineEnabled && (
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50">
                  <input type="radio" name="payment" checked={paymentMethod === 'online'} onChange={() => setPaymentMethod('online')} />
                  Online Payment
                </label>
              )}
              {jazzcashEnabled && (
                <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50">
                  <input type="radio" name="payment" checked={paymentMethod === 'jazzcash'} onChange={() => setPaymentMethod('jazzcash')} />
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#CF0A2C] text-[10px] font-bold text-[#FFD700]">JC</span>
                  <span>
                    <span className="font-semibold text-slate-800">JazzCash</span>
                    <span className="ml-1 text-slate-500">— Pay via mobile wallet</span>
                  </span>
                </label>
              )}
              {easypaisaEnabled && (
                <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50">
                  <input type="radio" name="payment" checked={paymentMethod === 'easypaisa'} onChange={() => setPaymentMethod('easypaisa')} />
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1B5E20] text-[10px] font-bold text-white">EP</span>
                  <span>
                    <span className="font-semibold text-slate-800">EasyPaisa</span>
                    <span className="ml-1 text-slate-500">— Pay via mobile wallet</span>
                  </span>
                </label>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 h-fit">
          <h2 className="mb-4 text-sm font-bold text-slate-900">Order Summary</h2>
          <div className="max-h-48 space-y-2 overflow-y-auto border-b border-slate-100 pb-3 text-sm">
            {items.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-2 text-slate-600">
                <div className="flex min-w-0 items-center gap-2">
                  <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-md bg-slate-100">
                    {item.product.image_url ? (
                      <img src={item.product.image_url} alt={item.product.name} loading="lazy" className="h-full w-full object-cover" />
                    ) : item.product.video_url ? (
                      <>
                        <video src={item.product.video_url} muted playsInline preload="metadata" className="h-full w-full object-cover opacity-80" />
                        <span className="absolute inset-0 flex items-center justify-center text-white">
                          <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5 drop-shadow"><path d="M8 5v14l11-7z" /></svg>
                        </span>
                      </>
                    ) : null}
                  </div>
                  <span className="line-clamp-1">
                    {item.product.name}
                    {item.variation && <span className="text-slate-400"> ({item.variation.label})</span>}
                    {' '}× {item.quantity}
                    {item.note && <span title={item.note}> 📝</span>}
                  </span>
                </div>
                <span className="shrink-0">{formatCurrency(item.line_total)}</span>
              </div>
            ))}
            {filledBaskets.map((cb) => (
              <div key={`basket-${cb.id}`} className="flex justify-between text-slate-600">
                <span className="line-clamp-1">🧺 {cb.name}</span>
                <span>{formatCurrency(cb.amount)}</span>
              </div>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            <input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              placeholder="Coupon code"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
            <Button type="button" variant="secondary" size="sm" onClick={handleApplyCoupon} loading={couponLoading}>
              Apply
            </Button>
          </div>

          <div className="mt-4 space-y-1 text-sm text-slate-600">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
            {discount > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{formatCurrency(discount)}</span></div>}
            <div className="flex justify-between"><span>Shipping</span><span>{shipping.amount ? formatCurrency(shipping.amount) : 'Free'}</span></div>
            <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-bold text-slate-900"><span>Total</span><span>{formatCurrency(total)}</span></div>
          </div>

          <Button type="submit" size="lg" loading={submitting} className="mt-4 w-full">
            Place Order
          </Button>
        </div>
      </form>
    </div>
  );
}
