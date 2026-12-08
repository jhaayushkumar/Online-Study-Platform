/**
 * @file ratingAndReview.js
 * @description Course rating and review controller for the StudyX platform
 * @module controllers/ratingAndReview
 * 
 * Handles course ratings and reviews including creating new reviews
 * (only for enrolled students), calculating average ratings using
 * MongoDB aggregation, and fetching all reviews with user and course details.
 */

const User = require('../models/user')
const Course = require('../models/course')
const RatingAndReview = require('../models/ratingAndReview')
const mongoose = require('mongoose');

// ================ Create Rating ================
exports.createRating = async (req, res) => {
    try {
        // get data
        const { rating, review, courseId } = req.body;

        const userId = req.user.id;

        // validation
        const numericRating = Number(rating);
        if (!review || !courseId || !Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
            return res.status(401).json({
                success: false,
                message: "A review, course ID, and rating from 1 to 5 are required"
            });
        }

        // check user is enrollded in course ?
        const courseDetails = await Course.findOne({ 
            _id: courseId,
            studentsEnrolled: { $in: [userId] }
        });


        if (!courseDetails) {
            return res.status(404).json({
                success: false,
                message: 'Student is not enrolled in the course. Please enroll first to add a review.'
            });
        }


        // check user already reviewd ?
        const alreadyReviewd = await RatingAndReview.findOne(
            { course:courseId, user:userId }
        );

        if (alreadyReviewd) {
            return res.status(403).json({
                success: false,
                message: 'Course is already reviewed by the user'
            });
        }

        // create entry in DB
        const ratingReview = await RatingAndReview.create({
            user:userId, course:courseId, rating: numericRating, review
        });


        // link this rating to course 
        const updatedCourseDetails = await Course.findByIdAndUpdate({ _id: courseId },
            {
                $push: {
                    ratingAndReviews: ratingReview._id
                }
            },
            { new: true })


        // console.log(updatedCourseDetails);
        //return response
        return res.status(200).json({
            success: true,
            data:ratingReview,
            message: "Rating and Review created Successfully",
        })
    }
    catch (error) {
        console.log('Error while creating rating and review');
        console.log(error);
        return res.status(500).json({
            success: false,
            error: error.message,
            message: 'Error while creating rating and review',
        })
    }
}




// ================ Get Average Rating ================
exports.getAverageRating = async (req, res) => {
    try {
            //get course ID
            const courseId = req.body.courseId;
            //calculate avg rating

            const result = await RatingAndReview.aggregate([
                {
                    $match:{
                        course: new mongoose.Types.ObjectId(courseId),
                    },
                },
                {
                    $group:{
                        _id:null,
                        averageRating: {
                            $avg: {
                                $convert: { input: "$rating", to: "double", onError: 0, onNull: 0 }
                            }
                        },
                    }
                }
            ])

            //return rating
            if(result.length > 0) {

                return res.status(200).json({
                    success:true,
                    averageRating: result[0].averageRating,
                })

            }
            
            //if no rating/Review exist
            return res.status(200).json({
                success:true,
                message:'Average Rating is 0, no ratings given till now',
                averageRating:0,
            })
    }
    catch(error) {
        console.log(error);
        return res.status(500).json({
            success:false,
            message:error.message,
        })
    }
}





// ================ Get All Rating And Reviews ================
exports.getAllRatingReview = async(req, res)=>{
    try{
        const allReviews = await RatingAndReview.find({})
        .sort({rating:'desc'})
        .populate({
            path:'user',
            select:'firstName lastName email image'
        })
        .populate({
            path:'course',
            select:'courseName'
        })
        .exec();

        return res.status(200).json({
            success:true,
            data:allReviews,
            message:"All reviews fetched successfully"
        });
    }
    catch(error){
        console.log('Error while fetching all ratings');
        console.log(error);
        return res.status(500).json({
            success: false,
            error: error.message,
            message: 'Error while fetching all ratings',
        })
    }
}
