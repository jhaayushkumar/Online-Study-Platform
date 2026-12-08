/**
 * @file googleAuth.js
 * @description Legacy Google OAuth controller for the StudyX platform
 * @module controllers/googleAuth
 * 
 * Handles Google Sign-In authentication using Google OAuth 2.0.
 * Verifies Google ID tokens, creates new users or links existing accounts,
 * and generates JWT tokens for authenticated sessions.
 */

const { OAuth2Client } = require('google-auth-library');
const User = require('../models/user');
const Profile = require('../models/profile');
const jwt = require('jsonwebtoken');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

exports.googleLogin = async (req, res) => {
    try {
        const token = req.body.token || req.body.credential;
        const requestedAccountType = req.body.accountType || 'Student';

        if (!token) {
            return res.status(400).json({ success: false, message: 'Google credential is required' });
        }

        if (!['Student', 'Instructor'].includes(requestedAccountType)) {
            return res.status(400).json({ success: false, message: 'Invalid account type' });
        }

        // Verify Google token
        const ticket = await client.verifyIdToken({
            idToken: token,
            audience: process.env.GOOGLE_CLIENT_ID,
        });

        const payload = ticket.getPayload();
        const { email, given_name, family_name, picture, sub: googleId } = payload;

        // Check if user already exists
        let user = await User.findOne({ email }).populate('additionalDetails');

        if (!user) {
            // Create new user
            const profileDetails = await Profile.create({
                gender: null,
                dateOfBirth: null,
                about: null,
                contactNumber: null
            });

            user = await User.create({
                firstName: given_name,
                lastName: family_name || '',
                email: email,
                password: null, // Google users don't need password
                accountType: requestedAccountType,
                additionalDetails: profileDetails._id,
                approved: true,
                image: picture,
                googleId: googleId
            });

            // Populate additionalDetails for response
            user = await User.findById(user._id).populate('additionalDetails');
        }

        // Generate JWT token
        const jwtPayload = {
            email: user.email,
            id: user._id,
            accountType: user.accountType
        };

        const authToken = jwt.sign(jwtPayload, process.env.JWT_SECRET, {
            expiresIn: "24h",
        });

        user = user.toObject();
        user.token = authToken;
        user.password = undefined;

        // Set cookie
        const cookieOptions = {
            expires: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days
            httpOnly: true
        };

        res.cookie('token', authToken, cookieOptions).status(200).json({
            success: true,
            user,
            token: authToken,
            message: 'Google login successful'
        });

    } catch (error) {
        console.log('Error during Google login:', error);
        res.status(500).json({
            success: false,
            message: 'Google login failed',
            error: error.message
        });
    }
};
