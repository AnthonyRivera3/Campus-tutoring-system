// Cloudinary stores PUBLIC campus profile photos; credentials stay on the server.
// Only the authenticated backend can upload or delete images.
const { v2: cloudinary } = require('cloudinary')
const { randomUUID } = require('node:crypto')

function isAvatarStorageConfigured() {
  return Boolean(process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET)
}

function configure() {
  if (!isAvatarStorageConfigured()) {
    throw new Error('Cloudinary avatar storage is not configured')
  }
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  })
}

async function uploadAvatar(buffer, userId) {
  configure()
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
      folder: 'campusconnect/avatars',
      public_id: `${userId}-${randomUUID()}`,
      overwrite: false,
      resource_type: 'image',
    }, (error, result) => {
      if (error) return reject(error)
      if (!result?.secure_url || !result?.public_id) {
        return reject(new Error('Cloudinary did not return an image reference'))
      }
      resolve({ avatar_url: result.secure_url, avatar_public_id: result.public_id })
    })
    stream.end(buffer)
  })
}

async function deleteAvatar(publicId) {
  if (!publicId) return
  configure()
  // publicId is read from our database, never supplied by the browser.
  await cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true })
}

module.exports = { isAvatarStorageConfigured, uploadAvatar, deleteAvatar }
