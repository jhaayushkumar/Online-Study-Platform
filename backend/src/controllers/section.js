/**
 * @file section.js
 * @description Course section management controller for the StudyX platform
 * @module controllers/section
 * 
 * Manages course sections (chapters) including creating new sections,
 * updating section names, and deleting sections. Each section contains
 * multiple subsections (lectures) and belongs to a specific course.
 */

const Course = require('../models/course');
const Section = require('../models/section');
const SubSection = require('../models/subSection');
const CourseProgress = require('../models/courseProgress');
const { deleteResourceFromCloudinary } = require('../utils/imageUploader');

// ================ create Section ================
exports.createSection = async (req, res) => {
    try {
        // extract data 
        const { sectionName, courseId } = req.body;
        // console.log('sectionName, courseId = ', sectionName, ",  = ", courseId)

        // validation
        if (!sectionName || !courseId) {
            return res.status(400).json({
                success: false,
                message: 'All fields are required'
            })
        }

        const course = await Course.findById(courseId);
        if (!course) return res.status(404).json({ success: false, message: 'Course not found' });
        if (course.instructor.toString() !== req.user.id) {
            return res.status(403).json({ success: false, message: 'You can only edit your own courses' });
        }

        // create entry in DB
        const newSection = await Section.create({ sectionName });

        // link - section id to current course 
        await Course.findByIdAndUpdate(courseId, {
            $addToSet: { courseContent: newSection._id }
        });

        const updatedCourseDetails = await Course.findById(courseId)
            .populate({
                path: 'courseContent',
                populate: {
                    path: 'subSection'
                }

            })

        // above -- populate remaining 

        res.status(200).json({
            success: true,
            updatedCourseDetails,
            message: 'Section created successfully'
        })
    }

    catch (error) {
        console.log('Error while creating section');
        console.log(error);
        res.status(500).json({
            success: false,
            error: error.message,
            message: 'Error while creating section'
        })
    }
}


// ================ update Section ================
exports.updateSection = async (req, res) => {
    try {
        // extract data
        const { sectionName, sectionId, courseId } = req.body;

        // validation
        if (!sectionId || !courseId || !sectionName) {
            return res.status(400).json({
                success: false,
                message: 'All fields are required'
            });
        }

        const course = await Course.findById(courseId);
        if (!course) return res.status(404).json({ success: false, message: 'Course not found' });
        if (course.instructor.toString() !== req.user.id) {
            return res.status(403).json({ success: false, message: 'You can only edit your own courses' });
        }
        if (!course.courseContent.some((id) => id.toString() === sectionId)) {
            return res.status(404).json({ success: false, message: 'Section not found in this course' });
        }

        // update section name in DB
        await Section.findByIdAndUpdate(sectionId, { sectionName }, { new: true });

        const updatedCourseDetails = await Course.findById(courseId)
            .populate({
                path: 'courseContent',
                populate: {
                    path: 'subSection'
                }
            })

        res.status(200).json({
            success: true,
            data:updatedCourseDetails,
            message: 'Section updated successfully'
        });
    }
    catch (error) {
        console.log('Error while updating section');
        console.log(error);
        res.status(500).json({
            success: false,
            error: error.message,
            message: 'Error while updating section'
        })
    }
}



// ================ Delete Section ================
exports.deleteSection = async (req, res) => {
    try {
        const { sectionId, courseId } = req.body;
        if (!sectionId || !courseId) {
            return res.status(400).json({ success: false, message: 'Section and course IDs are required' });
        }

        const course = await Course.findById(courseId);
        if (!course) return res.status(404).json({ success: false, message: 'Course not found' });
        if (course.instructor.toString() !== req.user.id) {
            return res.status(403).json({ success: false, message: 'You can only edit your own courses' });
        }
        if (!course.courseContent.some((id) => id.toString() === sectionId)) {
            return res.status(404).json({ success: false, message: 'Section not found in this course' });
        }

        const section = await Section.findById(sectionId);
        await Course.findByIdAndUpdate(courseId, { $pull: { courseContent: sectionId } });
        if (section) {
            await CourseProgress.updateMany(
                { courseID: courseId },
                { $pull: { completedVideos: { $in: section.subSection } } }
            );
            for (const subSectionId of section.subSection) {
                const subSection = await SubSection.findById(subSectionId);
                if (subSection) {
                    try { await deleteResourceFromCloudinary(subSection.videoUrl); }
                    catch (cleanupError) { console.error('Could not remove lecture video:', cleanupError); }
                    await SubSection.findByIdAndDelete(subSectionId);
                }
            }
            await Section.findByIdAndDelete(sectionId);
        }

        const updatedCourseDetails = await Course.findById(courseId)
            .populate({
                path: 'courseContent',
                populate: {
                    path: 'subSection'
                }
            })

        res.status(200).json({
            success: true,
            data: updatedCourseDetails,
            message: 'Section deleted successfully'
        })
    }
    catch (error) {
        console.log('Error while deleting section');
        console.log(error);
        res.status(500).json({
            success: false,
            error: error.message,
            message: 'Error while deleting section'
        })
    }
}

