/**
 * Lightweight pre-export checks for LectureCraft's script-to-video storyboard.
 * This validates editorial completeness and attribution metadata; it does not
 * claim to verify factual accuracy or the legal status of a media asset.
 */
export function inspectVideoScenes(input) {
  const scenes = Array.isArray(input) ? input : [];
  const errors = [];
  const warnings = [];
  let wordCount = 0;

  if (scenes.length < 3) errors.push("Create at least three scenes before exporting.");
  if (scenes.length > 24) warnings.push("The scene count exceeds the editor's 24-scene planning limit.");

  scenes.forEach((scene, index) => {
    const number = index + 1;
    const title = String(scene?.title || "").trim();
    const narration = String(scene?.narration || "").trim();
    const overlay = String(scene?.onScreenText || "").trim();
    const media = scene?.media;
    const layout = String(scene?.layout || "editorial");

    if (!["editorial", "flashcard", "comparison", "quiz", "mindmap"].includes(layout)) {
      warnings.push("Scene " + number + " has an unsupported visual layout; the editor will use Editorial.");
    }

    if (layout === "comparison" && !/(?:\\bvs\\.?\\b|\\bversus\\b|compared with|compared to|مقابل|بينما)/i.test(title + " " + narration)) {
      warnings.push("Scene " + number + " comparison uses narration-derived sides; review that the two sides are genuinely comparable.");
    }
    if (layout === "quiz" && !/[?؟]$/.test(title)) {
      warnings.push("Scene " + number + " quiz question is generated from its title; review the question and revealed explanation.");
    }
    if (layout === "mindmap" && narration.split(/(?<=[.!?؟])\\s+|[؛;]+/).filter(Boolean).length < 2) {
      warnings.push("Scene " + number + " mind map has limited source points; add more distinct ideas for useful branches.");
    }

    if (!title) errors.push("Scene " + number + " has no title.");
    if (narration.length < 10) errors.push("Scene " + number + " needs a meaningful narration segment.");
    if (narration.length > 650) warnings.push("Scene " + number + " narration exceeds the storyboard's 650-character target.");
    if (overlay.length > 90) warnings.push("Scene " + number + " on-screen text may be too long for a readable frame.");
    wordCount += narration ? narration.split(/\s+/).filter(Boolean).length : 0;

    if (!media) {
      warnings.push("Scene " + number + " has no selected stock media; the animated graphic fallback will be used.");
    } else if (!media.isGenerated) {
      if (!media.pageUrl) warnings.push("Scene " + number + " selected media has no source page link; verify attribution before publishing.");
      if (!media.author || !media.license) warnings.push("Scene " + number + " selected media is missing contributor or license metadata.");
    }
  });

  return {
    errors,
    warnings,
    sceneCount: scenes.length,
    wordCount,
    estimatedNarrationSeconds: wordCount ? Math.max(1, Math.round(wordCount / 145 * 60)) : 0
  };
}
