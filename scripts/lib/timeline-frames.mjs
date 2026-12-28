export function computeSceneRanges(timeline) {
  let cursor = 0;
  const scenes = [];

  for (let i = 0; i < timeline.scenes.length; i++) {
    const scene = timeline.scenes[i];
    const startFrame = cursor;
    const endFrame = cursor + scene.durationFrames - 1;
    const midFrame = Math.floor((startFrame + endFrame) / 2);
    const transitionFrames = scene.transitionAfter?.durationFrames ?? 0;

    scenes.push({
      index: i,
      id: scene.id,
      type: scene.type,
      startFrame,
      endFrame,
      midFrame,
      durationFrames: scene.durationFrames,
      transitionFrames,
      scene,
    });

    cursor += scene.durationFrames - transitionFrames;
  }

  const lastEnd = scenes.length > 0 ? scenes[scenes.length - 1].endFrame + 1 : 0;
  return {
    totalFrames: Math.max(cursor, lastEnd),
    scenes,
  };
}

export function computeBeatGroups(timeline) {
  const {scenes} = computeSceneRanges(timeline);
  const groups = [];
  let current = null;

  for (const entry of scenes) {
    if (!current) {
      current = {
        sceneIds: [entry.id],
        startFrame: entry.startFrame,
        endFrame: entry.endFrame,
        scenes: [entry.scene],
      };
    } else {
      current.sceneIds.push(entry.id);
      current.endFrame = Math.max(current.endFrame, entry.endFrame);
      current.scenes.push(entry.scene);
    }

    if (!entry.scene.transitionAfter) {
      groups.push({
        id: current.sceneIds.join('__'),
        ...current,
      });
      current = null;
    }
  }

  if (current) {
    groups.push({
      id: current.sceneIds.join('__'),
      ...current,
    });
  }

  return groups;
}
