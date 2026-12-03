import React, { useState } from 'react';
import { useCart } from '../context/CartContext';
import { api } from '../api';
import { pollPaymentStatus } from '../api/mpesaPoll';
import toast from 'react-hot-toast';

export default function CheckoutPage() {
  const { cartItems, clearCart } = useCart();

  const [form, setForm] = useState({
    name: '',
    phone: '',
    area: '',
    email: '',
    payment: 'mpesa',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [waitingForPin, setWaitingForPin] = useState(false);
  const [stillWaiting, setStillWaiting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null); // created once, reused on retry
  const [checkoutId, setCheckoutId] = useState(null);

  const total = cartItems.reduce((s, i) => s + Number(i.price) * i.quantity, 0);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const watchPayment = async (orderToken, checkoutRequestId) => {
    setWaitingForPin(true);
    setStillWaiting(false);
    setError('');

    const result = await pollPaymentStatus(checkoutRequestId);
    setWaitingForPin(false);

    if (result.status === 'success') {
      toast.success('Payment received!', { duration: 5000 });
      clearCart();
      window.location.href = `/orders/${orderToken}?paid=1`;
    } else if (result.status === 'waiting') {
      setStillWaiting(true); // keep checkoutId so "Check again" works
    } else {
      setCheckoutId(null);   // payment is over, allow a fresh push on the SAME order
      setError(
        result.status === 'unknown'
          ? "We couldn't find that payment. Please try again."
          : result.result_desc || 'Payment failed.'
      );
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // 1. Create the order once. A retry reuses it instead of making duplicates.
      let order = createdOrder;
      if (!order) {
        order = await api.createOrder({
          name: form.name,
          phone: form.phone,
          email: form.email,
          area: form.area,
          total: total.toFixed(2),
          items: cartItems.map((item) => ({
            product: item.productId,
            quantity: item.quantity,
            unit_price: Number(item.price).toFixed(2),
          })),
        });
        setCreatedOrder(order);
      }

      // 2. M-Pesa
      if (form.payment === 'mpesa') {
        toast.loading('Sending M-Pesa prompt to your phone...', {
          id: 'mpesa-toast',
          duration: Infinity,
        });

        const stk = await api.initiateMpesa(order.token, { phone: form.phone });
        toast.dismiss('mpesa-toast');

        setCheckoutId(stk.checkout_request_id);
        setLoading(false);
        await watchPayment(order.token, stk.checkout_request_id);
      } else {
        clearCart();
        window.location.href = `/orders/${order.token}`;
      }
    } catch (err) {
      console.error(err);
      toast.dismiss('mpesa-toast'); // never leave the spinner toast behind
      setError(err.response?.data?.detail || 'Checkout failed. Please try again.');
      toast.error('Checkout failed.');
      setWaitingForPin(false);
      setLoading(false);
    }
  };

  const busy = loading || waitingForPin || stillWaiting;

  return (
    <div className="w-full max-w-2xl mx-auto px-6 py-10">
      <h2 className="text-3xl font-bold font-serif text-center mb-8 text-[#A656A6]">
        Checkout
      </h2>

      <form onSubmit={handleSubmit} className="space-y-6 bg-white shadow-lg rounded-xl p-8 border border-purple-200">

        <div>
          <label className="block text-gray-700 mb-2 font-semibold">Full Name</label>
          <input
            type="text" name="name" placeholder="Enter your full name" required
            value={form.name} onChange={handleChange}
            className="w-full border-2 border-purple-300 rounded-lg p-3 focus:outline-none focus:border-[#A656A6] transition"
          />
        </div>

        <div>
          <label className="block text-gray-700 mb-2 font-semibold">Phone Number</label>
          <input
            type="text" name="phone" placeholder="e.g. 2547XXXXXXXX" required
            value={form.phone} onChange={handleChange}
            className="w-full border-2 border-purple-300 rounded-lg p-3 focus:outline-none focus:border-[#A656A6] transition"
          />
        </div>

        <div>
          <label className="block text-gray-700 mb-2 font-semibold">Email (Optional)</label>
          <input
            type="email" name="email" placeholder="For order receipts"
            value={form.email} onChange={handleChange}
            className="w-full border-2 border-purple-300 rounded-lg p-3 focus:outline-none focus:border-[#A656A6] transition"
          />
        </div>

        <div>
          <label className="block text-gray-700 mb-2 font-semibold">Area / Location</label>
          <input
            type="text" name="area" placeholder="Enter area or location" required
            value={form.area} onChange={handleChange}
            className="w-full border-2 border-purple-300 rounded-lg p-3 focus:outline-none focus:border-[#A656A6] transition"
          />
        </div>

        <div>
          <label className="block text-gray-700 mb-2 font-semibold">Payment Method</label>
          <select
            name="payment" value={form.payment} onChange={handleChange}
            className="w-full border-2 border-purple-300 rounded-lg p-3 focus:outline-none focus:border-[#A656A6] transition bg-white"
          >
            <option value="mpesa">M-Pesa</option>
          </select>
        </div>

        <p className="font-bold text-lg text-gray-700 text-center">
          Total: <span className="text-[#A656A6]">KES {total.toFixed(2)}</span>
        </p>

        {error && (
          <p className="text-red-600 text-center text-sm font-medium bg-red-50 p-3 rounded-lg">{error}</p>
        )}

        {waitingForPin && (
          <div className="bg-purple-50 border-2 border-purple-200 p-4 rounded-lg text-center animate-pulse">
            <p className="text-lg font-bold text-[#A656A6] mb-2">📱 Check your phone!</p>
            <p className="text-sm text-gray-700">Enter your M-Pesa PIN to complete the payment.</p>
            <p className="text-xs text-gray-500 mt-2">Do not close this page.</p>
          </div>
        )}

        {stillWaiting && (
          <div className="bg-yellow-50 border-2 border-yellow-200 p-4 rounded-lg text-center">
            <p className="font-bold text-yellow-800 mb-1">Still confirming your payment…</p>
            <p className="text-sm text-gray-700">
              If you've already entered your PIN, please don't pay again. This will update shortly.
            </p>
            <div className="flex gap-3 justify-center mt-3">
              <button
                type="button"
                onClick={() => watchPayment(createdOrder.token, checkoutId)}
                className="px-4 py-2 bg-[#A656A6] text-white rounded-lg text-sm font-semibold hover:bg-[#823C82] transition"
              >
                Check again
              </button>
              <button
                type="button"
                onClick={() => { window.location.href = `/orders/${createdOrder.token}`; }}
                className="px-4 py-2 border border-[#A656A6] text-[#A656A6] rounded-lg text-sm font-semibold hover:bg-purple-50 transition"
              >
                View my order
              </button>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className={`w-full py-3 rounded-lg font-semibold text-white transition ${
            busy ? 'bg-purple-300 cursor-not-allowed' : 'bg-[#A656A6] hover:bg-[#823C82]'
          }`}
        >
          {loading
            ? 'Processing...'
            : waitingForPin
            ? 'Waiting for M-Pesa...'
            : stillWaiting
            ? 'Confirming payment...'
            : createdOrder
            ? 'Retry payment'
            : 'Submit Order'}
        </button>
      </form>
    </div>
  );
}