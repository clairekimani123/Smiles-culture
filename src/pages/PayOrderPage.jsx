import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../api';
import { pollPaymentStatus } from '../api/mpesaPoll';
import { normalizeKenyanPhone } from '../utils/phone';
import toast from 'react-hot-toast';

const DEFAULT_DEPOSIT_PCT = 50; // mirrors Order.deposit_percentage's default

const kes = (v) =>
  v == null || v === '' ? '—' : Number(v).toLocaleString('en-KE', { maximumFractionDigits: 0 });

// The ORDER decides what is being paid, never the URL
function paymentFor(order) {
  if (!order) return null;
  const total = Number(order.total);
  switch (order.status) {
    case 'awaiting_deposit':
      return {
        title: 'Pay deposit',
        amount: order.deposit_amount ?? Math.round((total * DEFAULT_DEPOSIT_PCT) / 100),
        done: 'Deposit paid successfully!',
      };
    case 'awaiting_balance':
      return { title: 'Pay balance', amount: order.balance_amount, done: 'Balance paid successfully!' };
    case 'pending':
      return { title: 'Pay for your order', amount: order.total, done: 'Payment received!' };
    default:
      return null; // nothing to pay right now
  }
}

export default function PayOrderPage() {
  const { id } = useParams(); // the private order ticket (token)
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [phone, setPhone] = useState(searchParams.get('phone') || '');
  const [order, setOrder] = useState(null);
  const [orderLoaded, setOrderLoaded] = useState(false);

  const [loading, setLoading] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [stillWaiting, setStillWaiting] = useState(false);
  const [checkoutId, setCheckoutId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getOrder(id)
      .then((o) => {
        setOrder(o);
        // Pre-fill the number we already have (the placeholder doesn't count)
        setPhone((p) => p || (o.phone !== 'PENDING' ? o.phone : ''));
      })
      .catch(console.error)
      .finally(() => setOrderLoaded(true));
  }, [id]);

  const payment = paymentFor(order);

  const watchPayment = async (checkoutRequestId) => {
    setWaiting(true);
    setStillWaiting(false);
    setError('');

    const result = await pollPaymentStatus(checkoutRequestId);
    setWaiting(false);

    if (result.status === 'success') {
      toast.success(payment?.done || 'Payment received!');
      navigate(`/orders/${id}`);
    } else if (result.status === 'waiting') {
      setStillWaiting(true); // keep checkoutId so "Check again" works
    } else {
      setCheckoutId(null);
      setError(
        result.status === 'unknown'
          ? "We couldn't find that payment. Please try again."
          : result.result_desc || 'Payment failed.'
      );
    }
  };

  const handlePay = async (e) => {
    e.preventDefault();
    const msisdn = normalizeKenyanPhone(phone);
    if (!msisdn) {
      setError('Enter a valid Safaricom number, e.g. 0712 345 678');
      return;
    }

    setLoading(true);
    setError('');
    try {
      // No "purpose" is sent: the server works out what this order owes
      const stk = await api.initiateMpesa(id, { phone: msisdn });
      setCheckoutId(stk.checkout_request_id);
      setLoading(false);
      await watchPayment(stk.checkout_request_id);
    } catch (err) {
      setError(err.response?.data?.detail || 'Payment initiation failed.');
      setLoading(false);
      setWaiting(false);
    }
  };

  if (!orderLoaded) {
    return <div className="text-center py-20 text-[#A656A6]">Loading…</div>;
  }

  if (!order) {
    return (
      <div className="container mx-auto px-4 py-20 max-w-md text-center text-red-500">
        We couldn't find this order. Please open the full link from your order email.
      </div>
    );
  }

  if (!payment) {
    return (
      <div className="container mx-auto px-4 py-20 max-w-md text-center">
        <div className="text-5xl mb-4">✅</div>
        <p className="text-gray-700 mb-6">There's nothing to pay on this order right now.</p>
        <Link
          to={`/orders/${id}`}
          className="inline-block px-6 py-3 bg-[#A656A6] text-white rounded-xl font-semibold hover:bg-[#823C82] transition"
        >
          View my order
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-16 max-w-md text-center">
      <h2 className="text-2xl font-bold text-[#A656A6] mb-2">{payment.title}</h2>
      <p className="text-gray-600 mb-6">
        Order #{order.id} · Amount due: <strong>KES {kes(payment.amount)}</strong>
      </p>

      <form onSubmit={handlePay} className="bg-white shadow-lg rounded-2xl p-8 border border-purple-200">
        <input
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="M-Pesa number, e.g. 0712 345 678"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="w-full border-2 border-purple-200 focus:border-[#A656A6] outline-none rounded-xl p-3 mb-4 text-center"
        />

        {error && <p className="text-red-500 mb-4 text-sm">{error}</p>}

        {waiting && (
          <div className="bg-purple-50 p-4 rounded-xl mb-4 animate-pulse border border-purple-200">
            <p className="font-bold text-[#A656A6]">📱 Check your phone!</p>
            <p className="text-sm text-gray-700 mt-1">Enter your M-Pesa PIN to complete payment.</p>
          </div>
        )}

        {stillWaiting && (
          <div className="bg-yellow-50 p-4 rounded-xl mb-4 border border-yellow-200">
            <p className="font-bold text-yellow-800">Still confirming your payment…</p>
            <p className="text-sm text-gray-700 mt-1">
              If you've already entered your PIN, please don't pay again. This will update shortly.
            </p>
            <div className="flex gap-3 justify-center mt-3">
              <button
                type="button"
                onClick={() => watchPayment(checkoutId)}
                className="px-4 py-2 bg-[#A656A6] text-white rounded-lg text-sm font-semibold hover:bg-[#823C82] transition"
              >
                Check again
              </button>
              <button
                type="button"
                onClick={() => navigate(`/orders/${id}`)}
                className="px-4 py-2 border border-[#A656A6] text-[#A656A6] rounded-lg text-sm font-semibold hover:bg-purple-50 transition"
              >
                View my order
              </button>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || waiting || stillWaiting}
          className="w-full py-3 bg-[#A656A6] text-white rounded-xl font-semibold hover:bg-[#823C82] transition disabled:bg-purple-300"
        >
          {loading ? 'Processing...' : waiting ? 'Waiting for M-Pesa...' : `Pay KES ${kes(payment.amount)}`}
        </button>
      </form>
    </div>
  );
}