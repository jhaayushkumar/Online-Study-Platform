/**
 * @file subSection.js
 * @description Lecture (SubSection) management controller for the StudyX platform
 * @module controllers/subSection
 * 
 * Manages course lectures within sections including creating new lectures
 * with video upload to Cloudinary, updating lecture details and videos,
 * and deleting lectures. Automatically calculates video duration.
 */

const Section = require('../models/section');
const SubSection = require('../models/subSection');
const Course = require('../models/course');
const CourseProgress = require('../models/courseProgress');
const { uploadImageToCloudinary } = require('../utils/imageUploader');
const { deleteResourceFromCloudinary } = require('../utils/imageUploader');

const getInstructorSection = async (sectionId, userId) => {
    const section = await Section.findById(sectionId);
    if (!section) return { section: null, course: null };

    const course = await Course.findOne({ courseContent: sectionId, instructor: userId });
    return { section, course };
};

// Helper function to convert seconds to MM:SS format
const formatDuration = (durationInSeconds) => {
    const minutes = Math.floor(durationInSeconds / 60);
    const seconds = Math.floor(durationInSeconds % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};



// ================ create SubSection ================
exports.createSubSection = async (req, res) => {
    try {
        // extract data
        const { title, description, sectionId } = req.body;

        // extract video file
        const videoFile = req.files?.video
        // console.log('videoFile ', videoFile)

        // validation
        if (!title || !description || !videoFile || !sectionId) {
            return res.status(400).json({
                success: false,
                message: 'All fields are required'
            })
        }

        const { section, course } = await getInstructorSection(sectionId, req.user.id);
        if (!section) return res.status(404).json({ success: false, message: 'Section not found' });
        if (!course) return res.status(403).json({ success: false, message: 'You can only edit your own courses' });

        // upload video to cloudinary
        const videoFileDetails = await uploadImageToCloudinary(videoFile, process.env.FOLDER_NAME);

        // create entry in DB
        const SubSectionDetails = await SubSection.create(
            { title, timeDuration: formatDuration(videoFileDetails.duration), description, videoUrl: videoFileDetails.secure_url });

        // link subsection id to section
        // Update the corresponding section with the newly created sub-section
        const updatedSection = await Section.findByIdAndUpdate(
            { _id: sectionId },
            { $addToSet: { subSection: SubSectionDetails._id } },
            { new: true }
        ).populate("subSection")

        // return response
        res.status(200).json({
            success: true,
            data: updatedSection,
            message: 'SubSection created successfully'
        });
    }
    catch (error) {
        console.log('Error while creating SubSection');
        console.log(error);
        res.status(500).json({
            success: false,
            error: error.message,
            message: 'Error while creating SubSection'
        })
    }
}



// ================ Update SubSection ================
exports.updateSubSection = async (req, res) => {
    try {
        const { sectionId, subSectionId, title, description } = req.body;

        // validation
        if (!subSectionId || !sectionId) {
            return res.status(400).json({
                success: false,
                message: 'subSection ID is required to update'
            });
        }

        const { section, course } = await getInstructorSection(sectionId, req.user.id);
        if (!section) return res.status(404).json({ success: false, message: 'Section not found' });
        if (!course) return res.status(403).json({ success: false, message: 'You can only edit your own courses' });
        if (!section.subSection.some((id) => id.toString() === subSectionId)) {
            return res.status(404).json({ success: false, message: 'Lecture not found in this section' });
        }

        // find in DB
        const subSection = await SubSection.findById(subSectionId);

        if (!subSection) {
            return res.status(404).json({
                success: false,
                message: "SubSection not found",
            })
        }

        // add data
        if (title) {
            subSection.title = title;
        }

        if (description) {
            subSection.description = description;
        }

        // upload video to cloudinary
        const replacementVideo = req.files?.videoFile || req.files?.video;
        let previousVideoUrl = null;
        if (replacementVideo) {
            const video = replacementVideo;
            const uploadDetails = await uploadImageToCloudinary(video, process.env.FOLDER_NAME);
            previousVideoUrl = subSection.videoUrl;
            subSection.videoUrl = uploadDetails.secure_url;
            subSection.timeDuration = formatDuration(uploadDetails.duration);
        }

        // save data to DB
        await subSection.save();
        if (previousVideoUrl) {
            try { await deleteResourceFromCloudinary(previousVideoUrl); }
            catch (cleanupError) { console.error('Could not remove replaced lecture video:', cleanupError); }
        }

        const updatedSection = await Section.findById(sectionId).populate("subSection")

        return res.json({
            success: true,
            data: updatedSection,
            message: "Section updated successfully",
        });
    }
    catch (error) {
        console.error('Error while updating the section')
        console.error(error)
        return res.status(500).json({
            success: false,
            error: error.message,
            message: "Error while updating the section",
        })
    }
}



// ================ Delete SubSection ================
exports.deleteSubSection = async (req, res) => {
    try {
        const { subSectionId, sectionId } = req.body
        if (!subSectionId || !sectionId) {
            return res.status(400).json({ success: false, message: 'Lecture and section IDs are required' });
        }

        const { section, course } = await getInstructorSection(sectionId, req.user.id);
        if (!section) return res.status(404).json({ success: false, message: 'Section not found' });
        if (!course) return res.status(403).json({ success: false, message: 'You can only edit your own courses' });
        if (!section.subSection.some((id) => id.toString() === subSectionId)) {
            return res.status(404).json({ success: false, message: 'Lecture not found in this section' });
        }

        const existingSubSection = await SubSection.findById(subSectionId);
        if (!existingSubSection) {
            return res.status(404).json({ success: false, message: 'Lecture not found' });
        }
        try { await deleteResourceFromCloudinary(existingSubSection.videoUrl); }
        catch (cleanupError) { console.error('Could not remove lecture video:', cleanupError); }

        await CourseProgress.updateMany(
            { courseID: course._id },
            { $pull: { completedVideos: subSectionId } }
        );

        await Section.findByIdAndUpdate(
            { _id: sectionId },
            {
                $pull: {
                    subSection: subSectionId,
                },
            }
        )

        // delete from DB
        const subSection = await SubSection.findByIdAndDelete({ _id: subSectionId })

        if (!subSection) {
            return res
                .status(404)
                .json({ success: false, message: "SubSection not found" })
        }

        const updatedSection = await Section.findById(sectionId).populate('subSection')

        // In frontned we have to take care - when subsection is deleted we are sending ,
        // only section data not full course details as we do in others 

        // success response
        return res.json({
            success: true,
            data: updatedSection,
            message: "SubSection deleted successfully",
        })
    } catch (error) {
        console.error(error)
        return res.status(500).json({
            success: false,

            error: error.message,
            message: "An error occurred while deleting the SubSection",
        })
    }
}
