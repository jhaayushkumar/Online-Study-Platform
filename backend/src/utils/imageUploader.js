/**
 * @file imageUploader.js
 * @description Cloudinary upload utility for the StudyX platform
 * @module utils/imageUploader
 * 
 * Handles file uploads to Cloudinary cloud storage including images
 * and videos. Supports custom dimensions, quality settings, and
 * automatic resource type detection. Also provides delete functionality.
 */

const cloudinary = require('cloudinary').v2;

exports.uploadImageToCloudinary = async (file, folder, height, quality) => {
    try {
        const options = { folder };
        if (height) options.height = height;
        if (quality) options.quality = quality;

        // options.resourse_type = 'auto';
        options.resource_type = 'auto';
        return await cloudinary.uploader.upload(file.tempFilePath, options);
    }
    catch (error) {
        console.log("Error while uploading image");
        console.log(error);
    }
}



// Stored model fields contain Cloudinary URLs. The destroy API requires the
// resource's public ID and resource type, so derive both from Cloudinary URLs.
exports.deleteResourceFromCloudinary = async (url) => {
    if (!url) return;

    try {
        const parsedUrl = new URL(url);
        if (!parsedUrl.hostname.endsWith('cloudinary.com')) return;

        const segments = parsedUrl.pathname.split('/').filter(Boolean);
        const uploadIndex = segments.findIndex((segment, index) =>
            ['image', 'video', 'raw'].includes(segment) && segments[index + 1] === 'upload'
        );
        if (uploadIndex < 0) return;

        const resourceType = segments[uploadIndex];
        let resourcePath = segments.slice(uploadIndex + 2);
        const versionIndex = resourcePath.findIndex((segment) => /^v\d+$/.test(segment));
        if (versionIndex >= 0) {
            resourcePath = resourcePath.slice(versionIndex + 1);
        } else {
            resourcePath = resourcePath.filter((segment) => !/^[a-z]_[^/]+(?:,[^/]+)*$/.test(segment));
        }

        if (!resourcePath.length) return;
        if (resourceType !== 'raw') {
            const lastSegment = resourcePath[resourcePath.length - 1];
            resourcePath[resourcePath.length - 1] = lastSegment.replace(/\.[^.]+$/, '');
        }
        const publicId = resourcePath.map((segment) => decodeURIComponent(segment)).join('/');
        if (!publicId) return;

        const result = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
        console.log(`Deleted Cloudinary resource with public ID: ${publicId}`);
        return result;
    } catch (error) {
        console.error(`Error deleting Cloudinary resource ${url}:`, error);
        throw error;
    }
};
