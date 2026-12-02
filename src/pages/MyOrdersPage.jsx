import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { getSavedOrderTokens } from '../utils/orderTokens';
import toast from 'react-hot-toast';


const PAY_BTN =
  'w-full md:w-auto text-center px-6 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 transition font-semibold mb-2';

const STATUS_COLORS = {
  pending: 'bg-yellow-100 text-yellow-800',
  paid: 'bg-green-100 text-green-800',
  awaiting_timeframe: 'bg-orange-100 text-orange-800',
  awaiting_deposit: 'bg-orange-100 text-orange-800',
  in_production: 'bg-blue-100 text-blue-800',
  awaiting_balance: 'bg-orange-100 text-orange-800',
  shipped: 'bg-purple-100 text-purple-800',
  delivered: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
};

export default function MyOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadOrders = async () => {
      try {
        const tokens = getSavedOrderTokens();
        if (tokens.length === 0) {
          setOrders([]);
          return;
        }
        const data = await api.getMyOrders(tokens);
        setOrders([...data].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)));
      } catch (err) {
        console.error(err);
        toast.error('Failed to load orders.');
      } finally {
        setLoading(false);
      }
    };
    loadOrders();
  }, []);

  if (loading) return <div className="text-center py-20 text-[#A656A6]">Loading your orders…</div>;

  if (orders.length === 0) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center">
        <div className="text-6xl mb-6">📦</div>
        <h2 className="text-2xl font-semibold text-gray-800 mb-2">No orders yet</h2>
        <p className="text-gray-600 mb-8 max-w-md">
          Orders you place on this device appear here. Placed one on another phone? Open the link
          from your order email and it will show up here too.
        </p>
        <Link to="/products" className="px-8 py-3 bg-[#A656A6] text-white rounded-full hover:bg-[#823C82] transition font-medium">
          Start Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-10 max-w-4xl">
      <h2 className="text-3xl font-bold font-serif mb-8 text-[#A656A6]">My Orders</h2>

      <div className="space-y-4">
        {orders.map((order) => (
          <div key={order.id} className="bg-white p-6 rounded-xl shadow-md border border-purple-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:shadow-lg transition">

            <div>
              <div className="flex items-center gap-3 mb-2">
                <p className="font-bold text-lg text-gray-800">Order #{order.id}</p>
                <span className={`text-xs font-bold px-3 py-1 rounded-full capitalize ${STATUS_COLORS[order.status] || 'bg-gray-100 text-gray-800'}`}>
                  {order.status.replace(/_/g, ' ')}
                </span>
              </div>
              <p className="text-gray-500 text-sm mb-1">
                Placed on {new Date(order.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
              <p className="text-sm">
                {order.items.length} item{order.items.length > 1 ? 's' : ''} • Total: <span className="font-semibold text-[#A656A6]">KES {Number(order.total).toFixed(2)}</span>
              </p>
            </div>

               {order.status === 'pending' ? (
                <Link to={`/orders/${order.token}`} className={PAY_BTN}>
                  Pay Now
                </Link>
              ) : order.status === 'awaiting_deposit' ? (
                <Link to={`/orders/${order.token}`} className={PAY_BTN}>
                  Pay Deposit Now
                </Link>
              ) : order.status === 'awaiting_balance' ? (
                <Link to={`/orders/${order.token}`} className={PAY_BTN}>
                  Pay Balance Now
                </Link>
              ) : null}

          </div>
        ))}
      </div>
    </div>
  );
}