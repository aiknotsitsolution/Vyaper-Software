export async function resizeImageForUpload(file, {
  maxWidth = 1000,
  maxHeight = 1000,
  maxDataUrlLength = 580_000,
} = {}) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a PNG, JPEG, or WebP image.");
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Choose an image smaller than 8 MB.");
  }
  if (typeof createImageBitmap !== "function") {
    throw new Error("Image resizing is not supported by this browser.");
  }

  const image = await createImageBitmap(file);
  try {
    let scale = Math.min(1, maxWidth / image.width, maxHeight / image.height);
    let quality = 0.82;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("The selected image could not be processed.");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/webp", quality);
      if (dataUrl.length <= maxDataUrlLength) return dataUrl;
      scale *= 0.75;
      quality *= 0.85;
    }
  } finally {
    image.close();
  }
  throw new Error("This image could not be compressed enough. Choose a smaller image.");
}
