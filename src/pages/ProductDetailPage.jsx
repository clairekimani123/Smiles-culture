import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../utils/axios'
import { api as apiWrapper } from '../api' // Imported for direct order creation
import { useCart } from '../context/CartContext'
import toast from 'react-hot-toast'

function SkeletonDetail() {
  return (
    <div className="container mx-auto px-4 py-8 animate-pulse">
      <div className="grid md:grid-cols-2 gap-8">
        <div className="w-full h-96 bg-gray-200 rounded shadow" />
        <div className="flex flex-col gap-4">
          <div className="h-8 bg-gray-200 rounded w-3/4" />
          <div className="h-6 bg-gray-200 rounded w-1/3" />
          <div className="h-4 bg-gray-200 rounded w-full" />
          <div className="h-4 bg-gray-200 rounded w-5/6" />
          <div className="h-4 bg-gray-200 rounded w-4/6" />
          <div className="h-6 bg-gray-200 rounded w-20" />
          <div className="flex gap-4 mt-4">
            <div className="h-12 bg-gray-200 rounded-lg w-36" />
            <div className="h-12 bg-gray-200 rounded-lg w-36" />
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ProductDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [quantity, setQuantity] = useState(1)
  const [isProcessing, setIsProcessing] = useState(false)
  const { addToCart } = useCart()

  useEffect(() => {
    api.get(`products/${id}/`)
      .then(r => setProduct(r.data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return <SkeletonDetail />
  if (!product) return <div className="p-8 text-center text-gray-500 font-medium">Product not found.</div>

  const isMadeToOrder = product.stock === 0;

    const handleAction = async () => {
    if (!isMadeToOrder) {
      // Normal In-Stock: Add to Cart
      addToCart({
        productId: product.id,
        name: product.name,
        price: product.price,
        image: product.image_url || product.image,
        quantity,
        stock: product.stock
      })
      toast.success(`${product.name} added to cart!`, { icon: '🛒' })
    } else {
      // Made to Order: Redirect instantly to Order Page
      setIsProcessing(true);
      try {
        const orderPayload = {
          name: "Guest",
          phone: "PENDING", // They will fill this in on the order page
          email: "",
          area: "",
          total: (Number(product.price) * quantity).toFixed(2),
          items: [{
            product: product.id,
            quantity: quantity,
            unit_price: Number(product.price).toFixed(2)
          }]
        };

        const order = await apiWrapper.createOrder(orderPayload); // use 'api.createOrder' in ProductCard
        toast.success('Order created! Please enter your phone number to pay the deposit.', { duration: 4000 });
        
        // Redirect straight to the Order page
        window.location.href = `/orders/${order.id}`;

      } catch (err) {
        console.error(err);
        toast.error("Failed to create order. Please try again.");
        setIsProcessing(false);
      }
    }
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="grid md:grid-cols-2 gap-8">
        <img
          src={product.image_url || product.image || '/placeholder.png'}
          alt={product.name}
          className="w-full rounded shadow object-cover"
        />

        <div>
          <h1 className="text-3xl font-bold mb-2 text-gray-800">{product.name}</h1>
          <p className="text-[#A656A6] text-2xl font-bold mb-4">
            KES {Number(product.price).toFixed(2)}
          </p>
          <p className="mb-6 text-gray-700">{product.description}</p>

          <span className={`inline-block text-sm font-medium px-3 py-1 rounded-full mb-4 ${
            product.stock > 0 ? 'bg-green-100 text-green-700' : 'bg-purple-100 text-[#A656A6]'
          }`}>
            {product.stock > 0 ? 'In Stock' : 'Made to Order (Requires Deposit)'}
          </span>

          <div className="flex items-center gap-3 mb-6">
            <span className="text-gray-700 font-medium">Quantity:</span>
            <button
              onClick={() => setQuantity(q => Math.max(1, q - 1))}
              className="w-9 h-9 rounded-full border border-[#A656A6] text-[#A656A6] font-bold hover:bg-[#A656A6] hover:text-white transition"
            >
              −
            </button>
            <span className="font-semibold text-gray-800 w-6 text-center">{quantity}</span>
            <button
              onClick={() => setQuantity(q => q + 1)}
              className="w-9 h-9 rounded-full border border-[#A656A6] text-[#A656A6] font-bold hover:bg-[#A656A6] hover:text-white transition"
            >
              +
            </button>
          </div>

          <div className="flex gap-4 flex-wrap">
            <button
              onClick={handleAction}
              disabled={isProcessing}
              className={`px-6 py-3 rounded-lg text-white font-medium transition ${
                isMadeToOrder 
                  ? 'bg-gray-800 hover:bg-black' 
                  : 'bg-[#A656A6] hover:bg-[#823C82]'
              } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {isProcessing ? 'Processing...' : (isMadeToOrder ? 'Make to Order' : 'Add to Cart')}
            </button>

            {!isMadeToOrder && (
              <button
                onClick={() => navigate('/cart')}
                className="px-6 py-3 border border-[#A656A6] text-[#A656A6] rounded-lg hover:bg-[#A656A6] hover:text-white transition font-medium"
              >
                Go to Cart
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}