/**
 * @file stripePayments.js
 * @description Payment processing controller for the StudyX platform
 * @module controllers/stripePayments
 * 
 * Handles all payment operations using Stripe payment gateway including
 * creating checkout sessions, verifying payments, enrolling students after
 * successful payment, webhook handling, and UPI payment support for India.
 */

const Stripe = require('stripe');
const mailSender = require('../utils/mailSender');
const { courseEnrollmentEmail } = require('../mail/templates/courseEnrollmentEmail');
require('dotenv').config();

const User = require('../models/user');
const Course = require('../models/course');
const CourseProgress = require("../models/courseProgress");

const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

const enrollStudents = async (courses, userId) => {
    if (!courses || !userId) {
        throw new Error("Please provide data for Courses or UserId");
    }

    console.log(`📚 Starting enrollment for ${courses.length} course(s)...`);

    for (const courseId of [...new Set(courses.map(String))]) {
        try {
            console.log(`Processing course: ${courseId}`);

            const enrolledCourse = await Course.findOneAndUpdate(
                { _id: courseId, studentsEnrolled: { $ne: userId } },
                { $addToSet: { studentsEnrolled: userId } },
                { new: true },
            );

            const course = enrolledCourse || await Course.findById(courseId);
            if (!course) throw new Error(`Course not found: ${courseId}`);
            if (enrolledCourse) console.log(`✅ Added student to course: ${course.courseName}`);

            // Keep the enrollment records in sync when webhook and return-page
            // verification arrive together, or when one path previously failed.
            let courseProgress = await CourseProgress.findOne({ courseID: courseId, userId });
            if (!courseProgress) {
                courseProgress = await CourseProgress.create({
                    courseID: courseId,
                    userId: userId,
                    completedVideos: [],
                });
            }

            console.log(`📊 Created course progress`);

            const enrolledStudent = await User.findByIdAndUpdate(
                userId,
                {
                    $addToSet: {
                        courses: courseId,
                        courseProgress: courseProgress._id,
                    },
                },
                { new: true }
            );
            if (!enrolledStudent) throw new Error(`Student not found: ${userId}`);

            console.log(`👤 Updated student profile`);

            // Send enrollment email (don't fail if email fails)
            if (enrolledCourse) {
                try {
                    await mailSender(
                        enrolledStudent.email,
                        `Successfully Enrolled into ${course.courseName}`,
                        courseEnrollmentEmail(course.courseName, `${enrolledStudent.firstName}`)
                    );
                    console.log(`📧 Enrollment email sent`);
                } catch (emailError) {
                    console.error(`⚠️ Email sending failed (non-critical):`, emailError.message);
                }
            }
        } catch (error) {
            console.error(`❌ Error enrolling in course ${courseId}:`, error);
            throw error;
        }
    }
    
    console.log(`🎉 All enrollments completed successfully!`);
    return true;
};

exports.createStripeCheckout = async (req, res) => {
    const { coursesId } = req.body;
    const userId = req.user.id;

    if (!Array.isArray(coursesId) || coursesId.length === 0) {
        return res.status(400).json({ success: false, message: "Please provide Course Id" });
    }

    if (!stripe) {
        return res.status(503).json({ success: false, message: 'Card payments are not configured' });
    }

    let totalAmount = 0;
    let courseDetails = [];

    const uniqueCourseIds = [...new Set(coursesId.map(String))];
    for (const course_id of uniqueCourseIds) {
        try {
            const course = await Course.findById(course_id);
            if (!course) {
                return res.status(404).json({ success: false, message: "Could not find the course" });
            }
            if (course.status !== 'Published') {
                return res.status(400).json({ success: false, message: "This course is not available for purchase" });
            }

            if (course.studentsEnrolled.some((studentId) => studentId.toString() === userId)) {
                return res.status(400).json({ success: false, message: "Student is already Enrolled" });
            }

            totalAmount += course.price;
            courseDetails.push({
                id: course._id.toString(),
                name: course.courseName,
                price: course.price,
            });
        } catch (error) {
            console.log(error);
            return res.status(500).json({ success: false, message: error.message });
        }
    }

    try {
        const session = await stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            line_items: courseDetails.map(course => ({
                price_data: {
                    currency: 'inr',
                    product_data: {
                        name: course.name,
                    },
                    unit_amount: course.price * 100,
                },
                quantity: 1,
            })),
            mode: 'payment',
            success_url: `${process.env.FRONTEND_URL}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${process.env.FRONTEND_URL}/payment-cancel`,
            metadata: {
                userId: userId,
                coursesId: JSON.stringify(uniqueCourseIds),
            },
        });

        res.status(200).json({
            success: true,
            sessionId: session.id,
            checkoutUrl: session.url,
            amount: totalAmount,
            message: 'Stripe checkout session created successfully'
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Could not create Stripe checkout session",
            error: error.message
        });
    }
};

exports.verifyStripePayment = async (req, res) => {
    const { sessionId } = req.body;
    const userId = req.user.id;

    if (!sessionId) {
        return res.status(400).json({
            success: false,
            message: "Missing session ID"
        });
    }

    if (!stripe) {
        return res.status(503).json({ success: false, message: 'Card payments are not configured' });
    }

    try {
        const session = await stripe.checkout.sessions.retrieve(sessionId);

        if (session.payment_status !== 'paid') {
            return res.status(400).json({
                success: false,
                message: "Payment not completed"
            });
        }

        if (session.metadata.userId !== userId) {
            return res.status(403).json({
                success: false,
                message: "Unauthorized access"
            });
        }

        const coursesId = JSON.parse(session.metadata.coursesId);

        await enrollStudents(coursesId, userId);

        return res.status(200).json({
            success: true,
            message: "Payment Verified and Enrollment Successful"
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Payment verification failed",
            error: error.message
        });
    }
};

exports.handleStripeWebhook = async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    let event;

    if (!stripe || !webhookSecret) {
        return res.status(503).send('Stripe webhook is not configured');
    }

    try {
        event = stripe.webhooks.constructEvent(req.rawBody || req.body, sig, webhookSecret);
    } catch (err) {
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        if (session.payment_status === 'paid' && session.metadata?.userId && session.metadata?.coursesId) {
            try {
                await enrollStudents(JSON.parse(session.metadata.coursesId), session.metadata.userId);
            } catch (error) {
                console.error('Stripe webhook enrollment failed:', error);
                return res.status(500).send('Enrollment failed; Stripe will retry this event');
            }
        }
    }

    res.json({ received: true });
};

exports.createUPIOrder = async (req, res) => {
    return res.status(503).json({
        success: false,
        message: 'UPI payments are temporarily unavailable until transaction verification is configured.'
    });
};

exports.verifyUPIPayment = async (req, res) => {
    return res.status(503).json({
        success: false,
        message: 'UPI payments are temporarily unavailable until transaction verification is configured.'
    });
};

exports.checkPaymentStatus = async (req, res) => {
    return res.status(503).json({
        success: false,
        message: 'UPI payment status is unavailable until transaction verification is configured.'
    });
};
