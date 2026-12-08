/**
 * @file profile.js
 * @description User profile management controller for the StudyX platform
 * @module controllers/profile
 * 
 * Manages user profile operations including updating profile details,
 * uploading profile pictures to Cloudinary, deleting user accounts,
 * fetching enrolled courses with progress, and instructor dashboard data.
 */

const Profile = require('../models/profile');
const User = require('../models/user');
const CourseProgress = require('../models/courseProgress')
const Course = require('../models/course')
const RatingAndReview = require('../models/ratingAndReview')

const { uploadImageToCloudinary, deleteResourceFromCloudinary } = require('../utils/imageUploader');
const { convertSecondsToDuration, convertDurationToSeconds } = require('../utils/secToDuration')

exports.updateProfile = async (req, res) => {
    try {
        const { gender = '', dateOfBirth = "", about = "", contactNumber = '', firstName, lastName } = req.body;
        const userId = req.user.id;

        const userDetails = await User.findById(userId);
        const profileId = userDetails.additionalDetails;
        const profileDetails = await Profile.findById(profileId);

        userDetails.firstName = firstName;
        userDetails.lastName = lastName;
        await userDetails.save()

        profileDetails.gender = gender;
        profileDetails.dateOfBirth = dateOfBirth;
        profileDetails.about = about;
        profileDetails.contactNumber = contactNumber;

        await profileDetails.save();

        const updatedUserDetails = await User.findById(userId)
            .populate({
                path: 'additionalDetails'
            })

        res.status(200).json({
            success: true,
            updatedUserDetails,
            message: 'Profile updated successfully'
        });
    }
    catch (error) {
        console.log('Error while updating profile');
        console.log(error);
        res.status(500).json({
            success: false,
            error: error.message,
            message: 'Error while updating profile'
        })
    }
}


exports.deleteAccount = async (req, res) => {
    try {
        const userId = req.user.id;

        const userDetails = await User.findById(userId);
        if (!userDetails) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        await deleteResourceFromCloudinary(userDetails.image);

        const userEnrolledCoursesId = userDetails.courses

        for (const courseId of userEnrolledCoursesId) {
            await Course.findByIdAndUpdate(courseId, {
                $pull: { studentsEnrolled: userId }
            })
        }

        const userReviews = await RatingAndReview.find({ user: userId }).select('_id course');
        for (const review of userReviews) {
            await Course.findByIdAndUpdate(review.course, {
                $pull: { ratingAndReviews: review._id }
            });
        }
        await RatingAndReview.deleteMany({ user: userId });
        await CourseProgress.deleteMany({ userId });

        await Profile.findByIdAndDelete(userDetails.additionalDetails);
        await User.findByIdAndDelete(userId);

        res.status(200).json({
            success: true,
            message: 'Account deleted successfully'
        })
    }
    catch (error) {
        console.log('Error while updating profile');
        console.log(error);
        res.status(500).json({
            success: false,
            error: error.message,
            message: 'Error while deleting profile'
        })
    }
}

exports.getUserDetails = async (req, res) => {
    try {
        const userId = req.user.id;

        const userDetails = await User.findById(userId).populate('additionalDetails').exec();

        res.status(200).json({
            success: true,
            data: userDetails,
            message: 'User data fetched successfully'
        })
    }
    catch (error) {
        console.log('Error while fetching user details');
        console.log(error);
        res.status(500).json({
            success: false,
            error: error.message,
            message: 'Error while fetching user details'
        })
    }
}

exports.updateUserProfileImage = async (req, res) => {
    try {
        const profileImage = req.files?.profileImage || req.files?.displayPicture;
        const userId = req.user.id;

        if (!profileImage) {
            return res.status(400).json({
                success: false,
                message: 'No image file provided. Please select an image.'
            });
        }

        const image = await uploadImageToCloudinary(
            profileImage,
            process.env.FOLDER_NAME,
            1000,
            1000
        );

        if (!image || !image.secure_url) {
            return res.status(500).json({
                success: false,
                message: 'Failed to upload image to Cloudinary'
            });
        }

        const updatedUserDetails = await User.findByIdAndUpdate(
            userId,
            { image: image.secure_url },
            { new: true }
        ).populate('additionalDetails');

        res.status(200).json({
            success: true,
            message: `Image Updated successfully`,
            data: updatedUserDetails,
        })
    }
    catch (error) {
        console.log('Error while updating user profile image');
        console.log(error);
        return res.status(500).json({
            success: false,
            error: error.message,
            message: 'Error while updating user profile image',
        })
    }
}

exports.removeUserProfileImage = async (req, res) => {
    try {
        const userId = req.user.id;

        const userDetails = await User.findById(userId);
        if (!userDetails) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Optional: delete from cloudinary if it's not the default image
        if (userDetails.image && !userDetails.image.includes('api.dicebear.com')) {
            try {
                await deleteResourceFromCloudinary(userDetails.image);
            } catch (error) {
                console.log('Error deleting from cloudinary', error);
            }
        }

        const defaultImage = `https://api.dicebear.com/5.x/initials/svg?seed=${userDetails.firstName} ${userDetails.lastName}`;

        const updatedUserDetails = await User.findByIdAndUpdate(
            userId,
            { image: defaultImage },
            { new: true }
        ).populate('additionalDetails');

        res.status(200).json({
            success: true,
            message: 'Profile picture removed successfully',
            data: updatedUserDetails,
        });

    } catch (error) {
        console.log('Error while removing user profile image');
        console.log(error);
        return res.status(500).json({
            success: false,
            error: error.message,
            message: 'Error while removing user profile image',
        });
    }
}


exports.getEnrolledCourses = async (req, res) => {
    try {
        const userId = req.user.id
        let userDetails = await User.findOne({ _id: userId, })
            .populate({
                path: "courses",
                populate: {
                    path: "courseContent",
                    populate: {
                        path: "subSection",
                    },
                },
            })
            .exec()

        userDetails = userDetails.toObject()

        var SubsectionLength = 0
        for (var i = 0; i < userDetails.courses.length; i++) {
            let totalDurationInSeconds = 0
            SubsectionLength = 0
            for (var j = 0; j < userDetails.courses[i].courseContent.length; j++) {
                totalDurationInSeconds += userDetails.courses[i].courseContent[
                    j
                ].subSection.reduce((acc, curr) => acc + convertDurationToSeconds(curr.timeDuration), 0)

                userDetails.courses[i].totalDuration = convertSecondsToDuration(totalDurationInSeconds)
                SubsectionLength += userDetails.courses[i].courseContent[j].subSection.length
            }

            let courseProgressCount = await CourseProgress.findOne({
                courseID: userDetails.courses[i]._id,
                userId: userId,
            })

            courseProgressCount = courseProgressCount?.completedVideos.length

            if (SubsectionLength === 0) {
                userDetails.courses[i].progressPercentage = 100
            } else {
                const multiplier = Math.pow(10, 2)
                userDetails.courses[i].progressPercentage =
                    Math.round((courseProgressCount / SubsectionLength) * 100 * multiplier) / multiplier
            }
        }

        if (!userDetails) {
            return res.status(400).json({
                success: false,
                message: `Could not find user with id: ${userDetails}`,
            })
        }

        return res.status(200).json({
            success: true,
            data: userDetails.courses,
        })
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        })
    }
}

exports.instructorDashboard = async (req, res) => {
    try {
        const courseDetails = await Course.find({ instructor: req.user.id })

        const courseData = courseDetails.map((course) => {
            const totalStudentsEnrolled = course.studentsEnrolled.length
            const totalAmountGenerated = totalStudentsEnrolled * course.price

            const courseDataWithStats = {
                _id: course._id,
                courseName: course.courseName,
                courseDescription: course.courseDescription,
                totalStudentsEnrolled,
                totalAmountGenerated,
            }

            return courseDataWithStats
        })

        res.status(200).json(
            {
                courses: courseData,
                message: 'Instructor Dashboard Data fetched successfully'
            },

        )
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: "Server Error" })
    }
}
