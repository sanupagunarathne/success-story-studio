export const formats = Object.freeze({
  "9:16": { width:1080, height:1920, resolution:"portrait" },
  "16:9": { width:1920, height:1080, resolution:"landscape" },
});

export function videoFormat(request = {}) {
  const ratio = request?.aspectRatio ?? "9:16";
  if (!request || typeof request !== "object" || Array.isArray(request) ||
      typeof ratio !== "string" || !Object.hasOwn(formats,ratio) ||
      (request.durationSeconds !== undefined &&
        !(Number.isFinite(request.durationSeconds) && request.durationSeconds >= 30 && request.durationSeconds <= 900))) {
    throw Object.assign(new Error("Use aspectRatio 9:16 or 16:9 and a production duration of 30–900 seconds"),{code:"INVALID_FORMAT"});
  }
  return { ...formats[ratio], aspectRatio:ratio };
}
