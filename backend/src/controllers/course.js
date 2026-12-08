/**
 * @file course.js
 * @description Course management controller for the StudyX platform
 * @module controllers/course
 * 
 * Handles all course-related operations including creating new courses,
 * fetching course details, editing course information, deleting courses,
 * and managing instructor courses. Integrates with Cloudinary for thumbnails.
 */

const Course = require('../models/course');
const User = require('../models/user');
const Category = require('../models/category');
const Section = require('../models/section')
const SubSection = require('../models/subSection')
const CourseProgress = require('../models/courseProgress')
const RatingAndReview = require('../models/ratingAndReview')
const mongoose = require('mongoose')

const { uploadImageToCloudinary, deleteResourceFromCloudinary } = require('../utils/imageUploader');
const { convertSecondsToDuration, convertDurationToSeconds } = require("../utils/secToDuration")

exports.createCourse = async (req, res) => {
    try {
        let { courseName, courseDescription, whatYouWillLearn, price, category, instructions: _instructions, status, tag: _tag } = req.body;

        const tag = JSON.parse(_tag)
        const instructions = JSON.parse(_instructions)

        const thumbnail = req.files?.thumbnailImage;

        if (!courseName || !courseDescription || !whatYouWillLearn || !price
            || !category || !thumbnail || !instructions.length || !tag.length) {
            return res.status(400).json({
                success: false,
                message: 'All Fileds are required'
            });
        }

        if (!status || status === undefined) {
            status = "Draft";
        }

        const instructorId = req.user.id;

        const categoryDetails = await Category.findById(category);
        if (!categoryDetails) {
            return res.status(401).json({
                success: false,
                message: 'Category Details not found'
            })
        }

        const thumbnailDetails = await uploadImageToCloudinary(thumbnail, process.env.FOLDER_NAME);

        const newCourse = await Course.create({
            courseName, courseDescription, instructor: instructorId, whatYouWillLearn, price, category: categoryDetails._id,
            tag, status, instructions, thumbnail: thumbnailDetails.secure_url, createdAt: Date.now(),
        });

        await User.findByIdAndUpdate(instructorId,
            { $push: { courses: newCourse._id } },
            { new: true }
        );

        await Category.findByIdAndUpdate(
            { _id: category },
            { $push: { courses: newCourse._id } },
            { new: true }
        );

        res.status(200).json({
            success: true,
            data: newCourse,
            message: 'New Course created successfully'
        })
    }
    catch (error) {
        console.log('Error while creating new course');
        console.log(error);
        res.status(500).json({
            success: false,
            error: error.message,
            message: 'Error while creating new course'
        })
    }
}


exports.getAllCourses = async (req, res) => {
    try {
        const allCourses = await Course.find({ status: 'Published' },
            {
                courseName: true, courseDescription: true, price: true, thumbnail: true, instructor: true,
                ratingAndReviews: true, studentsEnrolled: true
            })
            .populate({
                path: 'instructor',
                select: 'firstName lastName email image'
            })
            .exec();

        return res.status(200).json({
            success: true,
            data: allCourses,
            message: 'Data for all courses fetched successfully'
        });
    }
    catch (error) {
        console.log('Error while fetching data of all courses');
        console.log(error);
        res.status(500).json({
            success: false,
            error: error.message,
            message: 'Error while fetching data of all courses'
        })
    }
}

exports.getCourseDetails = async (req, res) => {
    try {
        const { courseId } = req.body;

        const courseDetails = await Course.findOne({ _id: courseId, status: 'Published' })
            .populate({
                path: "instructor",
                populate: { path: "additionalDetails" },
            })
            .populate("category")
            .populate("ratingAndReviews")
            .populate({
                path: "courseContent",
                populate: { path: "subSection", select: "-videoUrl" },
            })
            .exec()

        if (!courseDetails) {
            return res.status(400).json({
                success: false,
                message: `Could not find the course with ${courseId}`,
            });
        }

        let totalDurationInSeconds = 0
        courseDetails.courseContent.forEach((content) => {
            content.subSection.forEach((subSection) => {
                const timeDurationInSeconds = convertDurationToSeconds(subSection.timeDuration)
                totalDurationInSeconds += timeDurationInSeconds
            })
        })

        const totalDuration = convertSecondsToDuration(totalDurationInSeconds)

        return res.status(200).json({
            success: true,
            data: { courseDetails, totalDuration },
            message: 'Fetched course data successfully'
        })
    }
    catch (error) {
        console.log('Error while fetching course details');
        console.log(error);
        return res.status(500).json({
            success: false,
            error: error.message,
            message: 'Error while fetching course details',
        });
    }
}


exports.getFullCourseDetails = async (req, res) => {
    try {
        const { courseId } = req.body
        const userId = req.user.id

        const courseDetails = await Course.findOne({ _id: courseId })
            .populate({
                path: "instructor",
                populate: { path: "additionalDetails" },
            })
            .populate("category")
            .populate("ratingAndReviews")
            .populate({
                path: "courseContent",
                populate: { path: "subSection" },
            })
            .exec()

        let courseProgressCount = await CourseProgress.findOne({
            courseID: courseId,
            userId: userId,
        })

        if (!courseDetails) {
            return res.status(404).json({
                success: false,
                message: `Could not find course with id: ${courseId}`,
            })
        }

        const instructorId = courseDetails.instructor?._id?.toString() || courseDetails.instructor?.toString();
        const isCourseInstructor = instructorId === userId;
        const isEnrolledStudent = courseDetails.studentsEnrolled.some(
            (studentId) => studentId.toString() === userId
        );
        if (!isCourseInstructor && !isEnrolledStudent && req.user.accountType !== 'Admin') {
            return res.status(403).json({
                success: false,
                message: 'You must be enrolled in this course to view its lectures'
            });
        }

        let totalDurationInSeconds = 0
        courseDetails.courseContent.forEach((content) => {
            content.subSection.forEach((subSection) => {
                const timeDurationInSeconds = convertDurationToSeconds(subSection.timeDuration)
                totalDurationInSeconds += timeDurationInSeconds
            })
        })

        const totalDuration = convertSecondsToDuration(totalDurationInSeconds)

        return res.status(200).json({
            success: true,
            data: {
                courseDetails,
                totalDuration,
                completedVideos: courseProgressCount?.completedVideos ? courseProgressCount?.completedVideos : [],
            },
        })
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        })
    }
}

exports.editCourse = async (req, res) => {
    try {
        const { courseId } = req.body
        const updates = req.body
        const course = await Course.findById(courseId)

        if (!course) {
            return res.status(404).json({ error: "Course not found" })
        }

        if (course.instructor.toString() !== req.user.id) {
            return res.status(403).json({ success: false, message: 'You can only edit your own courses' });
        }

        let previousThumbnail = null;
        if (req.files?.thumbnailImage) {
            const thumbnail = req.files.thumbnailImage
            previousThumbnail = course.thumbnail;
            const thumbnailImage = await uploadImageToCloudinary(thumbnail, process.env.FOLDER_NAME)
            course.thumbnail = thumbnailImage.secure_url
        }

        const previousCategory = course.category?.toString();
        const editableFields = new Set([
            'courseName', 'courseDescription', 'whatYouWillLearn', 'price',
            'category', 'tag', 'instructions', 'status'
        ]);
        for (const [key, value] of Object.entries(updates)) {
            if (!editableFields.has(key)) continue;
            if (key === 'tag' || key === 'instructions') {
                course[key] = typeof value === 'string' ? JSON.parse(value) : value;
            } else {
                course[key] = value;
            }
        }

        if (course.category?.toString() !== previousCategory) {
            if (!mongoose.Types.ObjectId.isValid(String(course.category)) || !await Category.exists({ _id: course.category })) {
                return res.status(400).json({ success: false, message: 'Category not found' });
            }
        }

        course.updatedAt = Date.now();
        await course.save()
        if (course.category?.toString() !== previousCategory) {
            await Category.updateMany({ courses: courseId }, { $pull: { courses: courseId } });
            await Category.findByIdAndUpdate(course.category, { $addToSet: { courses: courseId } });
        }
        if (previousThumbnail) {
            try { await deleteResourceFromCloudinary(previousThumbnail); }
            catch (cleanupError) { console.error('Could not remove replaced course thumbnail:', cleanupError); }
        }

        const updatedCourse = await Course.findOne({ _id: courseId })
            .populate({
                path: "instructor",
                populate: { path: "additionalDetails" },
            })
            .populate("category")
            .populate("ratingAndReviews")
            .populate({
                path: "courseContent",
                populate: { path: "subSection" },
            })
            .exec()

        res.status(200).json({
            success: true,
            message: "Course updated successfully",
            data: updatedCourse,
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({
            success: false,
            message: "Error while updating course",
            error: error.message,
        })
    }
}


exports.getInstructorCourses = async (req, res) => {
    try {
        const instructorId = req.user.id
        const instructorCourses = await Course.find({ instructor: instructorId }).sort({ createdAt: -1 })

        res.status(200).json({
            success: true,
            data: instructorCourses,
            message: 'Courses made by Instructor fetched successfully'
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({
            success: false,
            message: "Failed to retrieve instructor courses",
            error: error.message,
        })
    }
}

exports.deleteCourse = async (req, res) => {
    try {
        const { courseId } = req.body

        const course = await Course.findById(courseId)
        if (!course) {
            return res.status(404).json({ message: "Course not found" })
        }

        if (course.instructor.toString() !== req.user.id) {
            return res.status(403).json({ success: false, message: 'You can only delete your own courses' });
        }

        const studentsEnrolled = course.studentsEnrolled
        for (const studentId of studentsEnrolled) {
            await User.findByIdAndUpdate(studentId, {
                $pull: { courses: courseId },
            })
        }

        const progressIds = await CourseProgress.find({ courseID: courseId }).distinct('_id');
        if (progressIds.length) {
            await User.updateMany(
                { courseProgress: { $in: progressIds } },
                { $pull: { courseProgress: { $in: progressIds } } }
            );
        }
        await CourseProgress.deleteMany({ courseID: courseId });
        await RatingAndReview.deleteMany({ _id: { $in: course.ratingAndReviews } });

        try { await deleteResourceFromCloudinary(course?.thumbnail); }
        catch (cleanupError) { console.error('Could not remove course thumbnail:', cleanupError); }

        const courseSections = course.courseContent
        for (const sectionId of courseSections) {
            const section = await Section.findById(sectionId)
            if (section) {
                const subSections = section.subSection
                for (const subSectionId of subSections) {
                    const subSection = await SubSection.findById(subSectionId)
                    if (subSection) {
                        try { await deleteResourceFromCloudinary(subSection.videoUrl); }
                        catch (cleanupError) { console.error('Could not remove lecture video:', cleanupError); }
                    }
                    await SubSection.findByIdAndDelete(subSectionId)
                }
            }
            await Section.findByIdAndDelete(sectionId)
        }

        await Course.findByIdAndDelete(courseId)
        await Category.updateMany({ courses: courseId }, { $pull: { courses: courseId } });
        await User.findByIdAndUpdate(course.instructor, { $pull: { courses: courseId } });

        return res.status(200).json({
            success: true,
            message: "Course deleted successfully",
        })

    } catch (error) {
        console.error(error)
        return res.status(500).json({
            success: false,
            message: "Error while Deleting course",
            error: error.message,
        })
    }
}
