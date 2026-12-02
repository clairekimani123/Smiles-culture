import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../api';
import { normalizeKenyanPhone } from '../utils/phone';

const STATUS_COPY = {
  pending:            'Order received! Complete your payment to confirm it.',
  paid:               '✅ Payment received! We will let you know when it ships.',
  awaiting_timeframe: '👗 Being made to order — our designer is reviewing your order.',
  awaiting_deposit:   '💳 Deposit required to start production.',
  in_production:      '✂️ Your order is being made!',
  awaiting_balance:   '📦 Your piece is ready! Balance due.',
  shipped:            '🚚 On its way!',
  delivered:          '🎉 Delivered. Thank you for shopping with us!',
  cancelled:          'This order was cancelled.',
  refunded:           'This order was refunded.',
};

const STATUS_PILL = {
  pending: 'bg-yellow-100 text-yellow-800',
  paid: 'bg-green-100 text-green-800',
  awaiting_timeframe: 'bg-orange-100 text-orange-800',
  awaiting_deposit: 'bg-orange-100 text-orange-800',
  in_production: 'bg-blue-100 text-blue-800',
  awaiting_balance: 'bg-orange-100 text-orange-800',
  shipped: 'bg-purple-100 text-purple-800',
  delivered: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
  refunded: 'bg-gray-200 text-gray-700',
};

// No point refreshing these: nothing will change on its own
const DONE_STATUSES = new Set(['shipped', 'delivered', 'cancelled', 'refunded']);

const DEFAULT_DEPOSIT_PCT = 50; // mirrors Order.deposit_percentage's default
const WHATSAPP = import.meta.env.VITE_WHATSAPP_NUMBER; // optional, e.g. 2547XXXXXXXX

const MADE_TO_ORDER_STEPS = ['Placed', 'Deposit', 'Making', 'Balance', 'Shipped'];
const STANDARD_STEPS = ['Placed', 'Paid', 'Shipped'];

// How many steps are finished for each status (the next one is "current")
const MADE_TO_ORDER_DONE = {
  pending: 1, awaiting_timeframe: 1, awaiting_deposit: 1,
  in_production: 2, awaiting_balance: 3, shipped: 5, delivered: 5,
};
const STANDARD_DONE = { pending: 1, paid: 2, shipped: 3, delivered: 3 };

// The server flags made-to-order orders when they are created
const isMadeToOrder = (order) => order.has_out_of_stock;

const kes = (v) =>
  v == null || v === ''
    ? '—'
    : Number(v).toLocaleString('en-KE', { maximumFractionDigits: 0 });

const formatDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });



// Anyone with the link can see this page, so never show the full number
const maskPhone = (p) =>
  p && p !== 'PENDING' && p.length >= 8 ? `${p.slice(0, 4)}•••${p.slice(-3)}` : null;

function Stepper({ steps, done }) {
  return (
    <ol className="flex items-start w-full">
      {steps.map((label, i) => {
        const complete = i < done;
        const current = i === done;
        return (
          <li
            key={label}
            aria-current={current ? 'step' : undefined}
            className="relative flex-1 flex flex-col items-center"
          >
            {i > 0 && (
              <span
                className={`absolute top-4 right-1/2 w-full h-0.5 ${
                  i <= done ? 'bg-[#A656A6]' : 'bg-gray-200'
                }`}
              />
            )}
            <span
              className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                complete
                  ? 'bg-[#A656A6] text-white'
                  : current
                  ? 'bg-white border-2 border-[#A656A6] text-[#A656A6] ring-4 ring-purple-100'
                  : 'bg-gray-100 text-gray-400'
              }`}
            >
              {complete ? '✓' : i + 1}
            </span>
            <span
              className={`mt-2 text-[11px] sm:text-xs text-center ${
                complete || current ? 'text-gray-800 font-semibold' : 'text-gray-400'
              }`}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Stat({ label, value, highlight }) {
  return (
    <div className={`rounded-xl p-3 ${highlight ? 'bg-[#A656A6] text-white' : 'bg-purple-50 text-gray-800'}`}>
      <p className={`text-[11px] uppercase tracking-wide ${highlight ? 'text-purple-100' : 'text-gray-500'}`}>
        {label}
      </p>
      <p className="font-bold text-sm sm:text-base mt-1">{value}</p>
    </div>
  );
}

function OrderSkeleton() {
  return (
    <div className="container mx-auto px-4 py-10 max-w-3xl animate-pulse space-y-4">
      <div className="h-24 rounded-2xl bg-gray-200" />
      <div className="h-32 rounded-2xl bg-gray-200" />
      <div className="h-64 rounded-2xl bg-gray-200" />
    </div>
  );
}

const CARD = 'bg-white rounded-2xl shadow-sm border border-purple-100 p-5 sm:p-6';
const PRIMARY_BTN =
  'px-6 py-3 bg-[#A656A6] text-white rounded-xl font-semibold shadow hover:bg-[#823C82] transition';

export default function OrderDetailPage() {
  // The route says :id, but it now holds the private order ticket (token)
  const { id: token } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let timerId;
    let loadedOnce = false;

    const fetchOrder = async () => {
      try {
        const data = await api.getOrder(token);
        if (cancelled) return;

        loadedOnce = true;
        setOrder(data);
        setError('');

        if (!DONE_STATUSES.has(data.status)) {
          timerId = setTimeout(fetchOrder, 5000);
        }
      } catch (err) {
        if (cancelled) return;
        console.error(err);

        if (err?.response?.status === 404) {
          setError("We couldn't find this order. Please open the full link from your order email.");
        } else if (loadedOnce) {
          timerId = setTimeout(fetchOrder, 5000); // network blip: keep what we have
        } else {
          setError('Could not load order details.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchOrder();

    return () => {
      cancelled = true;
      clearTimeout(timerId);
    };
  }, [token]);

  if (loading) return <OrderSkeleton />;

  if (error || !order) {
    return (
      <div className="container mx-auto px-4 py-20 max-w-md text-center">
        <div className="text-5xl mb-4">🔍</div>
        <p className="text-gray-700 mb-6">{error || 'Order not found'}</p>
        <Link to="/products" className={`inline-block ${PRIMARY_BTN}`}>
          Back to the shop
        </Link>
      </div>
    );
  }

  const madeToOrder = isMadeToOrder(order);
  const steps = madeToOrder ? MADE_TO_ORDER_STEPS : STANDARD_STEPS;
  const done = (madeToOrder ? MADE_TO_ORDER_DONE : STANDARD_DONE)[order.status] ?? 1;
  const showStepper = !['cancelled', 'refunded'].includes(order.status);

  // Preview only: the backend is the source of truth and rounds to whole shillings
  const displayDeposit =
    order.deposit_amount ?? Math.round((Number(order.total) * DEFAULT_DEPOSIT_PCT) / 100);
  const displayBalance = order.balance_amount ?? Number(order.total) - Number(displayDeposit);

  const showDeposit = order.status === 'awaiting_deposit';
  const showPayNow = order.status === 'pending';

  const details = [
    ['Name', order.name],
    ['Delivery area', order.area],
    ['Phone', maskPhone(order.phone)],
  ].filter(([, value]) => value);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Order link copied. Keep it safe, it is your key to this order.');
    } catch {
      toast.error('Could not copy. Please copy the address from your browser.');
    }
  };

  const handleDepositSubmit = (e) => {
    e.preventDefault();
    const phone = normalizeKenyanPhone(e.target.phone.value);
    if (!phone) return toast.error('Enter a valid Safaricom number, e.g. 0712 345 678');
    navigate(`/orders/${token}/pay?purpose=deposit&phone=${phone}`);
  };

  return (
    <div className="bg-purple-50/50 min-h-[80vh]">
      <div className="container mx-auto px-4 py-8 sm:py-12 max-w-3xl space-y-5">

        {/* Header */}
        <div className={`${CARD} flex flex-wrap items-center justify-between gap-3`}>
          <div>
            <p className="text-xs uppercase tracking-widest text-gray-400">Order</p>
            <h1 className="text-2xl sm:text-3xl font-bold font-serif text-[#A656A6]">#{order.id}</h1>
            <p className="text-sm text-gray-500 mt-1">Placed {formatDate(order.created_at)}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold capitalize ${
                STATUS_PILL[order.status] || 'bg-gray-100 text-gray-800'
              }`}
            >
              {order.status.replace(/_/g, ' ')}
            </span>
            <button type="button" onClick={copyLink} className="text-xs text-[#A656A6] hover:underline">
              🔗 Copy order link
            </button>
          </div>
        </div>

        {/* Status + progress */}
        <div className={CARD}>
          <p className="text-lg font-semibold text-gray-800 text-center">
            {STATUS_COPY[order.status] || order.status}
          </p>

          {showStepper && (
            <div className="mt-6">
              <Stepper steps={steps} done={done} />
            </div>
          )}

          {order.target_completion_date && (
            <p className="text-sm text-gray-600 text-center mt-5">
              Target completion: <strong>{formatDate(order.target_completion_date)}</strong>
            </p>
          )}

          {order.owner_note_to_customer && (
            <blockquote className="mt-4 text-sm text-gray-600 italic border-l-4 border-[#A656A6] bg-purple-50 rounded-r-lg px-4 py-3">
              “{order.owner_note_to_customer}”
            </blockquote>
          )}
        </div>

        {/* Deposit */}
        {showDeposit && (
          <div className={`${CARD} border-2 border-yellow-200`}>
            <div className="grid grid-cols-3 gap-3 text-center mb-5">
              <Stat label="Order total" value={`KES ${kes(order.total)}`} />
              <Stat label="Deposit now" value={`KES ${kes(displayDeposit)}`} highlight />
              <Stat label="Balance later" value={`KES ${kes(displayBalance)}`} />
            </div>

            {order.phone === 'PENDING' ? (
              <form onSubmit={handleDepositSubmit} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="tel"
                  name="phone"
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="M-Pesa number, e.g. 0712 345 678"
                  required
                  className="flex-1 border-2 border-purple-200 focus:border-[#A656A6] outline-none rounded-xl px-4 py-3 text-center sm:text-left"
                />
                <button type="submit" className={PRIMARY_BTN}>
                  Pay deposit
                </button>
              </form>
            ) : (
              <Link to={`/orders/${token}/pay?purpose=deposit`} className={`block text-center ${PRIMARY_BTN}`}>
                Pay deposit now
              </Link>
            )}

            <p className="text-xs text-gray-500 text-center mt-3">
              You'll get an M-Pesa prompt on your phone. We start making your piece once the deposit is received.
            </p>
          </div>
        )}

                {/* Pay in full: an in-stock order waiting for payment */}
        {showPayNow && (
          <div className={`${CARD} border-2 border-yellow-200`}>
            <div className="text-center mb-5">
              <p className="text-xs uppercase tracking-wide text-gray-500">Amount due</p>
              <p className="text-3xl font-bold text-[#A656A6] mt-1">KES {kes(order.total)}</p>
            </div>
            <Link to={`/orders/${token}/pay`} className={`block text-center ${PRIMARY_BTN}`}>
              Pay now
            </Link>
            <p className="text-xs text-gray-500 text-center mt-3">
              You'll get an M-Pesa prompt on your phone. We'll confirm your order as soon as it's paid.
            </p>
          </div>
        )}

        {/* Balance */}
        {order.status === 'awaiting_balance' && (
          <div className={`${CARD} border-2 border-yellow-200 text-center`}>
            <p className="font-semibold text-gray-800">🎉 Your piece is ready!</p>
            <p className="text-sm text-gray-600 mt-1">
              Balance due: <strong>KES {kes(order.balance_amount)}</strong>
            </p>
            <Link to={`/orders/${token}/pay?purpose=balance`} className={`inline-block mt-4 ${PRIMARY_BTN}`}>
              Pay balance now
            </Link>
          </div>
        )}

        {/* Items */}
        <div className={CARD}>
          <h2 className="text-lg font-bold text-gray-800 mb-4">
            Your {order.items.length > 1 ? 'items' : 'item'}
          </h2>

          <div className="space-y-5">
            {order.items.map((item) => (
              <div key={item.id} className="flex gap-4 sm:gap-6">
                <Link
                  to={`/products/${item.product}`}
                  className="group shrink-0 overflow-hidden rounded-xl bg-gray-100 shadow-sm w-32 h-40 sm:w-44 sm:h-56"
                >
                  <img
                    src={item.product_image || '/placeholder.png'}
                    alt={item.product_name}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </Link>

                <div className="flex-1 min-w-0 flex flex-col justify-between py-1">
                  <div>
                    <Link
                      to={`/products/${item.product}`}
                      className="font-semibold text-lg text-gray-800 hover:text-[#A656A6] transition"
                    >
                      {item.product_name}
                    </Link>
                    {item.was_out_of_stock_at_purchase && (
                      <span className="ml-2 text-xs bg-purple-100 text-[#A656A6] px-2 py-1 rounded-full align-middle">
                        Made to order
                      </span>
                    )}
                    <p className="text-sm text-gray-500 mt-2">
                      Qty: {item.quantity} × KES {kes(item.unit_price)}
                    </p>
                  </div>
                  <p className="text-xl font-bold text-[#A656A6]">KES {kes(item.line_total)}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-4 border-t flex justify-between items-center">
            <span className="text-gray-600">Order total</span>
            <span className="text-xl font-bold text-gray-800">KES {kes(order.total)}</span>
          </div>
        </div>

        {/* Delivery details */}
        {details.length > 0 && (
          <div className={`${CARD} grid sm:grid-cols-3 gap-4 text-sm`}>
            {details.map(([label, value]) => (
              <div key={label}>
                <p className="text-xs uppercase tracking-wide text-gray-400">{label}</p>
                <p className="text-gray-800 font-medium mt-1">{value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Optional help link: set VITE_WHATSAPP_NUMBER to show it */}
        {WHATSAPP && (
          <p className="text-center text-sm text-gray-500">
            Questions about your order?{' '}
            <a
              href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(
                `Hi, I have a question about order #${order.id}`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="text-[#A656A6] font-semibold hover:underline"
            >
              Chat with us on WhatsApp
            </a>
          </p>
        )}
      </div>
    </div>
  );
}