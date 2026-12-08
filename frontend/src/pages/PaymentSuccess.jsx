/**
 * @file PaymentSuccess.jsx
 * @description Payment success page for Stripe checkout completion
 * @module pages/PaymentSuccess
 * 
 * Displays payment confirmation after successful Stripe checkout.
 * Verifies payment session with backend, enrolls student in purchased
 * courses, and shows success message with navigation options to
 * enrolled courses or home page.
 */

import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { FaCheckCircle } from 'react-icons/fa';
import { MdCancel } from 'react-icons/md';
import { resetCart } from '../slices/cartSlice';

const PaymentSuccess = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { token } = useSelector((state) => state.auth);
    const [verifying, setVerifying] = useState(true);
    const [success, setSuccess] = useState(false);
    const [failureMessage, setFailureMessage] = useState('');
    const verificationStarted = useRef(false);

    useEffect(() => {
        const verifyPayment = async () => {
            if (verificationStarted.current) return;
            verificationStarted.current = true;
            const sessionId = searchParams.get('session_id');

            if (!sessionId || !token) {
                setFailureMessage('We could not verify this payment session. Please sign in and try again.');
                setVerifying(false);
                toast.error('Invalid payment session');
                if (!token) navigate('/login');
                return;
            }

            try {
                const response = await fetch(
                    `${import.meta.env.VITE_APP_BASE_URL}/payment/verifyStripePayment`,
                    {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${token}`,
                        },
                        body: JSON.stringify({ sessionId }),
                    }
                );

                const data = await response.json();

                if (data.success) {
                    setSuccess(true);
                    dispatch(resetCart());
                    toast.success('Payment successful! You are now enrolled.');
                } else {
                    setFailureMessage(data.message || 'Payment verification failed.');
                    toast.error(data.message || 'Payment verification failed');
                }
            } catch (error) {
                console.error('Verification error:', error);
                setFailureMessage('We could not verify your payment. Please try again or contact support.');
                toast.error('Could not verify payment');
            } finally {
                setVerifying(false);
            }
        };

        verifyPayment();
    }, [searchParams, token, navigate, dispatch]);

    if (verifying) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-richblack-900">
                <div className="text-center">
                    <div className="spinner-border animate-spin inline-block w-16 h-16 border-4 border-yellow-50 border-t-transparent rounded-full"></div>
                    <p className="text-richblack-5 mt-4 text-xl">Verifying payment...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-richblack-900">
            <div className="text-center max-w-md mx-auto p-8">
                <div className="mb-6">
                    {success
                        ? <FaCheckCircle className="w-20 h-20 text-green-500 mx-auto" />
                        : <MdCancel className="w-20 h-20 text-red-500 mx-auto" />}
                </div>
                <h1 className="text-3xl font-bold text-richblack-5 mb-4">
                    {success ? 'Payment Successful!' : 'Payment Could Not Be Verified'}
                </h1>
                <p className="text-richblack-300 mb-8">
                    {success
                        ? 'Congratulations! You have successfully enrolled in the course.'
                        : failureMessage || 'Your payment has not been confirmed. Your enrollment is not complete yet.'}
                </p>
                <div className="flex gap-4 justify-center">
                    <button
                        onClick={() => navigate(success ? '/dashboard/enrolled-courses' : '/dashboard/cart')}
                        className="bg-yellow-50 text-richblack-900 px-6 py-3 rounded-md font-semibold hover:bg-yellow-25 transition"
                    >
                        {success ? 'Go to My Courses' : 'Return to Cart'}
                    </button>
                    <button
                        onClick={() => navigate('/')}
                        className="bg-richblack-700 text-richblack-5 px-6 py-3 rounded-md font-semibold hover:bg-richblack-600 transition"
                    >
                        Back to Home
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PaymentSuccess;
