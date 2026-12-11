const STORAGE_KEY = "lecturecraft:script-video-draft:v1";

function isHttpUrl(value) {
  if (typeof value !== "string") return false;
  const normalized = value.trim().toLowerCase();
  return normalized.startsWith("https://") || normalized.startsWith("http://");
}

function portableMedia(media) {
  if (!media || typeof media !== "object" || media.isGenerated) return null;
  const url = typeof media.url === "string" ? media.url : "";
  if (!isHttpUrl(url)) return null;
  return {
    type: media.type === "video" ? "video" : "photo",
    url,
    previewUrl: isHttpUrl(media.previewUrl) ? media.previewUrl : url,
    pageUrl: isHttpUrl(media.pageUrl) ? media.pageUrl : "",
    provider: String(media.provider || "").slice(0, 80),
    author: String(media.author || "").slice(0, 160),
    license: String(media.license || "").slice(0, 100)
  };
}

/**
 * Explicitly saves the current script storyboard on this device.
 * Generated data-URL illustrations are intentionally excluded to avoid
 * filling browser storage; users can regenerate them after restoring.
 */
export function saveVideoDraft({ script, language, scenes }) {
  const sourceScenes = Array.isArray(scenes) ? scenes.slice(0, 24) : [];
  let omittedGeneratedImages = 0;
  const safeScenes = sourceScenes.map(scene => {
    if (scene?.media?.isGenerated) omittedGeneratedImages += 1;
    return {
      title: String(scene?.title || "").slice(0, 140),
      narration: String(scene?.narration || "").slice(0, 650),
      searchQuery: String(scene?.searchQuery || "").slice(0, 120),
      visualType: ["footage", "photo", "diagram", "title"].includes(scene?.visualType) ? scene.visualType : "diagram",
      layout: ["editorial", "flashcard", "comparison", "quiz", "mindmap"].includes(scene?.layout) ? scene.layout : "editorial",
      onScreenText: String(scene?.onScreenText || "").slice(0, 140),
      imagePrompt: String(scene?.imagePrompt || "").slice(0, 1800),
      media: portableMedia(scene?.media),
      candidates: []
    };
  });
  const draft = {
    version: 1,
    savedAt: Date.now(),
    script: String(script || "").slice(0, 18000),
    language: language === "ar" ? "ar" : "en",
    scenes: safeScenes
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    return { saved: true, omittedGeneratedImages };
  } catch {
    return { saved: false, omittedGeneratedImages, error: "This browser could not save the draft. Check available site storage." };
  }
}

export function loadVideoDraft() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw);
    if (!draft || draft.version !== 1 || !Array.isArray(draft.scenes) || draft.scenes.length < 1 || draft.scenes.length > 24) return null;
    return {
      script: String(draft.script || "").slice(0, 18000),
      language: draft.language === "ar" ? "ar" : "en",
      savedAt: Number.isFinite(draft.savedAt) ? draft.savedAt : null,
      scenes: draft.scenes.map(scene => ({
        title: String(scene?.title || "").slice(0, 140),
        narration: String(scene?.narration || "").slice(0, 650),
        searchQuery: String(scene?.searchQuery || "").slice(0, 120),
        visualType: ["footage", "photo", "diagram", "title"].includes(scene?.visualType) ? scene.visualType : "diagram",
        layout: ["editorial", "flashcard", "comparison", "quiz", "mindmap"].includes(scene?.layout) ? scene.layout : "editorial",
        onScreenText: String(scene?.onScreenText || "").slice(0, 140),
        imagePrompt: String(scene?.imagePrompt || "").slice(0, 1800),
        media: portableMedia(scene?.media),
        candidates: []
      }))
    };
  } catch {
    return null;
  }
}
