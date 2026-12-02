import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../api'; // Correct import

export default function ProductCard({ product, onAdd }) {
  const [quantity, setQuantity] = useState(1);
  const [isProcessing, setIsProcessing] = useState(false);
  const navigate = useNavigate();

  const isMadeToOrder = product.stock === 0;

  const handleAction = async () => {
    if (!isMadeToOrder) {
      // 1. Normal In-Stock: Add to Cart
      onAdd({ // <-- FIXED: Use onAdd, not addToCart
        productId: product.id,
        name: product.name,
        price: product.price,
        image: product.image_url || product.image,
        quantity: quantity,
        stock: product.stock
      });

      toast.success(`${product.name} added to cart! 🛒`, {
        duration: 2500,
        position: 'top-center',
        icon: '🎉',
      });

      setQuantity(1);
    } else {
      // 2. Made to Order: Bypass Cart & Create Order Immediately
      setIsProcessing(true);
      try {
        const orderPayload = {
          name: "Guest",
          phone: "PENDING", 
          email: "",
          area: "",
          total: (Number(product.price) * quantity).toFixed(2),
          items: [{
            product: product.id,
            quantity: quantity,
            unit_price: Number(product.price).toFixed(2)
          }]
        };

        const order = await api.createOrder(orderPayload); // <-- FIXED: Use api, not apiWrapper
        toast.success('Order created! Please enter your phone number to pay the deposit.', { duration: 4000 });
        
        // Redirect straight to the Order page
        window.location.href = `/orders/${order.token}`;

      } catch (err) {
        console.error(err);
        toast.error("Failed to create order. Please try again.");
        setIsProcessing(false);
      }
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-md p-4 flex flex-col transform hover:scale-105 hover:shadow-lg transition duration-100">
      <img
        src={product.image_url || product.image || '/placeholder.png'}
        alt={product.name}
        className="h-150 w-full object-cover rounded mb-4"
      />

      <Link
        to={`/products/${product.id}`}
        className="font-semibold text-lg text-gray-800 hover:text-[#A656A6] hover:underline transition"
      >
        {product.name}
      </Link>

      <p className="text-gray-600 text-sm mt-1">{product.description}</p>
      <p className="font-bold text-brand mt-2">KES {product.price}</p>

      <div className="flex items-center gap-3 mt-3">
        <button
          onClick={() => setQuantity(q => Math.max(1, q - 1))}
          className="w-8 h-8 rounded-full border border-[#A656A6] text-[#A656A6] font-bold hover:bg-[#A656A6] hover:text-white transition"
        >
          −
        </button>
        <span className="font-semibold text-gray-800 w-4 text-center">{quantity}</span>
        <button
          onClick={() => setQuantity(q => q + 1)}
          className="w-8 h-8 rounded-full border border-[#A656A6] text-[#A656A6] font-bold hover:bg-[#A656A6] hover:text-white transition"
        >
          +
        </button>
      </div>

      <button
        onClick={handleAction}
        disabled={isProcessing}
        className={`w-full py-2 rounded-full mt-4 font-semibold text-white transition ${
          isMadeToOrder 
            ? 'bg-gray-800 hover:bg-black' 
            : 'bg-[#A656A6] hover:bg-[#823C82]'
        } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        {isProcessing ? 'Processing...' : (isMadeToOrder ? 'Make to Order' : 'Add to Cart')}
      </button>
    </div>

    
  );
}